import mongoose from "mongoose";
import { CollaborationInvitation } from "../models/CollaborationInvitation.js";
import { FloorPlan } from "../models/FloorPlan.js";
import { User } from "../models/User.js";
import {
  normalizeCollaborationEmail,
  resolvePlanRole,
} from "../utils/collaboration.js";
import {
  expirePendingInvitations,
  serializeCollaborationInvitation,
} from "../services/invitationService.js";
import {
  COLLABORATION_CHANGE_TYPES,
  COLLABORATION_EVENTS,
  collaborationEvents,
} from "../services/collaborationEvents.js";

function invitationError(res, statusCode, code, message) {
  return res.status(statusCode).json({
    status: "error",
    code,
    message,
  });
}

function invitationNotFound(res) {
  return invitationError(
    res,
    404,
    "INVITATION_NOT_FOUND",
    "Invitation not found.",
  );
}

function invitationExpired(res) {
  return invitationError(
    res,
    410,
    "INVITATION_EXPIRED",
    "This invitation has expired. Ask the floor plan owner to send a new one.",
  );
}

function invitationNotPending(res, status) {
  if (status === "accepted") {
    return invitationError(
      res,
      409,
      "INVITATION_NOT_PENDING",
      "This invitation has already been accepted.",
    );
  }
  if (status === "declined") {
    return invitationError(
      res,
      409,
      "INVITATION_NOT_PENDING",
      "This invitation has already been declined.",
    );
  }
  return invitationError(
    res,
    409,
    "INVITATION_NOT_PENDING",
    "This invitation is no longer pending.",
  );
}

export async function listMyInvitations(req, res) {
  res.set("Cache-Control", "no-store");

  const email = normalizeCollaborationEmail(req.user.email);
  const now = new Date();

  await CollaborationInvitation.updateMany(
    {
      invitee: req.user._id,
      email,
      status: "pending",
      expiresAt: { $lte: now },
    },
    { $set: { status: "expired" } },
  );

  const rows = await CollaborationInvitation.find({
    invitee: req.user._id,
    email,
    status: "pending",
    expiresAt: { $gt: now },
  })
    .sort({ createdAt: -1, _id: -1 })
    .lean();

  if (rows.length === 0) {
    return res.status(200).json({ status: "ok", invitations: [] });
  }

  const planIds = [...new Set(rows.map((row) => String(row.floorPlan)))];
  const inviterIds = [...new Set(rows.map((row) => String(row.inviter)))];
  const [plans, inviters] = await Promise.all([
    FloorPlan.find({ _id: { $in: planIds } })
      .select("name user collaborators")
      .lean(),
    User.find({ _id: { $in: inviterIds } })
      .select("name")
      .lean(),
  ]);
  const plansById = new Map(plans.map((plan) => [String(plan._id), plan]));
  const inviterNames = new Map(
    inviters.map((inviter) => [String(inviter._id), inviter.name]),
  );

  const invitations = [];
  for (const row of rows) {
    const plan = plansById.get(String(row.floorPlan));
    if (!plan) {
      // The floor plan disappeared before it could be accepted.
      await CollaborationInvitation.updateOne(
        { _id: row._id, status: "pending" },
        { $set: { status: "revoked", respondedAt: now } },
      );
      continue;
    }
    const alreadyOwner = String(plan.user) === String(req.user._id);
    const alreadyMember = (plan.collaborators ?? []).some(
      (entry) => String(entry.user) === String(req.user._id),
    );
    if (alreadyOwner || alreadyMember) {
      // Access was granted by another path; retire the stale invitation.
      await CollaborationInvitation.updateOne(
        { _id: row._id, status: "pending" },
        { $set: { status: "revoked", respondedAt: now } },
      );
      continue;
    }

    invitations.push({
      ...serializeCollaborationInvitation(row),
      floorPlanName: plan.name,
      inviter: {
        id: String(row.inviter),
        name: inviterNames.get(String(row.inviter)) ?? "Floor plan owner",
      },
    });
  }

  return res.status(200).json({
    status: "ok",
    invitations,
  });
}

export async function acceptInvitation(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invitationNotFound(res);

  const email = normalizeCollaborationEmail(req.user.email);
  const now = new Date();

  await CollaborationInvitation.updateOne(
    { _id: id, status: "pending", expiresAt: { $lte: now } },
    { $set: { status: "expired" } },
  );

  const invitation = await CollaborationInvitation.findById(id).lean();
  if (
    !invitation ||
    String(invitation.invitee) !== String(req.user._id) ||
    invitation.email !== email
  ) {
    return invitationNotFound(res);
  }
  if (invitation.status === "expired") return invitationExpired(res);
  if (invitation.status !== "pending") {
    return invitationNotPending(res, invitation.status);
  }

  const claimed = await CollaborationInvitation.findOneAndUpdate(
    {
      _id: id,
      invitee: req.user._id,
      email,
      status: "pending",
      expiresAt: { $gt: now },
    },
    {
      $set: {
        status: "accepted",
        respondedAt: now,
        acceptedBy: req.user._id,
      },
    },
    { returnDocument: "after" },
  ).lean();

  if (!claimed) {
    const latest = await CollaborationInvitation.findById(id).lean();
    if (!latest) return invitationNotFound(res);
    if (
      latest.status === "expired" ||
      (latest.status === "pending" && latest.expiresAt <= new Date())
    ) {
      await CollaborationInvitation.updateOne(
        { _id: id, status: "pending" },
        { $set: { status: "expired" } },
      );
      return invitationExpired(res);
    }
    return invitationNotPending(res, latest.status);
  }

  const planBefore = await FloorPlan.findById(claimed.floorPlan)
    .select("_id user collaborators")
    .lean();
  if (!planBefore) {
    await CollaborationInvitation.updateOne(
      { _id: claimed._id, status: "accepted" },
      { $set: { status: "revoked", respondedAt: new Date() } },
    );
    return invitationError(
      res,
      404,
      "FLOOR_PLAN_NOT_FOUND",
      "This floor plan is no longer available.",
    );
  }

  let planAfter = planBefore;
  if (String(planBefore.user) !== String(req.user._id)) {
    const addedAt = new Date();
    const updated = await FloorPlan.findOneAndUpdate(
      { _id: planBefore._id },
      [
        {
          $set: {
            collaborators: {
              $cond: [
                {
                  $in: [
                    req.user._id,
                    { $ifNull: ["$collaborators.user", []] },
                  ],
                },
                { $ifNull: ["$collaborators", []] },
                {
                  $concatArrays: [
                    { $ifNull: ["$collaborators", []] },
                    [
                      {
                        user: req.user._id,
                        role: claimed.role,
                        addedBy: claimed.inviter,
                        addedAt,
                      },
                    ],
                  ],
                },
              ],
            },
            updatedAt: addedAt,
          },
        },
      ],
      { returnDocument: "after", updatePipeline: true },
    )
      .select("_id name user collaborators revision")
      .lean();
    if (updated) planAfter = updated;
  }

  const role = resolvePlanRole(planAfter, req.user._id) ?? claimed.role;

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_COLLABORATION, {
    floorPlanId: String(planBefore._id),
    changeType: COLLABORATION_CHANGE_TYPES.INVITATION_ACCEPTED,
    userId: String(req.user._id),
    ownerId: String(planAfter.user ?? planBefore.user),
    role,
  });

  return res.status(200).json({
    status: "ok",
    message: "Invitation accepted.",
    invitation: serializeCollaborationInvitation(claimed),
    floorPlan: {
      id: String(planBefore._id),
      name: planAfter.name ?? planBefore.name ?? "Shared floor plan",
      role,
      revision: planAfter.revision ?? 0,
    },
  });
}

export async function declineInvitation(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invitationNotFound(res);

  const email = normalizeCollaborationEmail(req.user.email);
  const now = new Date();

  await CollaborationInvitation.updateOne(
    { _id: id, status: "pending", expiresAt: { $lte: now } },
    { $set: { status: "expired" } },
  );

  const invitation = await CollaborationInvitation.findById(id).lean();
  if (
    !invitation ||
    String(invitation.invitee) !== String(req.user._id) ||
    invitation.email !== email
  ) {
    return invitationNotFound(res);
  }
  if (invitation.status === "expired") return invitationExpired(res);
  if (invitation.status !== "pending") {
    return invitationNotPending(res, invitation.status);
  }

  const declined = await CollaborationInvitation.findOneAndUpdate(
    {
      _id: id,
      invitee: req.user._id,
      email,
      status: "pending",
      expiresAt: { $gt: now },
    },
    { $set: { status: "declined", respondedAt: now } },
    { returnDocument: "after" },
  ).lean();

  if (!declined) {
    const latest = await CollaborationInvitation.findById(id).lean();
    if (!latest) return invitationNotFound(res);
    if (
      latest.status === "expired" ||
      (latest.status === "pending" && latest.expiresAt <= new Date())
    ) {
      await CollaborationInvitation.updateOne(
        { _id: id, status: "pending" },
        { $set: { status: "expired" } },
      );
      return invitationExpired(res);
    }
    return invitationNotPending(res, latest.status);
  }

  const plan = await FloorPlan.findById(declined.floorPlan)
    .select("user")
    .lean();
  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_COLLABORATION, {
    floorPlanId: String(declined.floorPlan),
    changeType: COLLABORATION_CHANGE_TYPES.INVITATION_DECLINED,
    userId: String(req.user._id),
    ownerId: plan?.user ? String(plan.user) : "",
    invitationId: String(declined._id),
  });

  return res.status(200).json({
    status: "ok",
    message: "Invitation declined.",
    invitation: serializeCollaborationInvitation(declined),
  });
}

export { expirePendingInvitations };
