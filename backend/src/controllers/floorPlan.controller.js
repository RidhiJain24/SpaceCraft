import mongoose from "mongoose";
import { FloorPlan } from "../models/FloorPlan.js";
import { CustomModel } from "../models/CustomModel.js";
import { CollaborationInvitation } from "../models/CollaborationInvitation.js";
import { FloorPlanVersion } from "../models/FloorPlanVersion.js";
import { User } from "../models/User.js";
import {
  accessPayload,
  isAssignableRole,
  isObjectIdString,
  isValidCollaborationEmail,
  normalizeCollaborationEmail,
  planAccessFilter,
  planEditAccessFilter,
  resolvePlanRole,
  roleCanEdit,
} from "../utils/collaboration.js";
import { env } from "../config/env.js";
import {
  expirePendingInvitations,
  serializeCollaborationInvitation,
} from "../services/invitationService.js";
import {
  computeFloorEstimate,
  mergeBudget,
  mergePricing,
  serializeFloorPlanForClient,
  summarizeFloorPlan,
  validateFloorPlanPayload,
} from "../utils/floorPlanValidation.js";
import {
  COLLABORATION_CHANGE_TYPES,
  COLLABORATION_EVENTS,
  collaborationEvents,
} from "../services/collaborationEvents.js";
import {
  createAutomaticSnapshot,
  isStructuralChange,
  normalizeRestorableState,
  prunePlanVersions,
} from "../services/versionService.js";

const TOP_LEVEL_FIELDS = [
  "name",
  "unit",
  "width",
  "length",
  "rooms",
  "connections",
  "pricing",
  "budget",
];

const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;

function validationError(res, errors, message = "Please review the floor plan details.") {
  return res.status(400).json({
    status: "error",
    code: "VALIDATION_ERROR",
    message,
    errors,
  });
}

function invalidPlanId(res) {
  return res.status(404).json({
    status: "error",
    code: "FLOOR_PLAN_NOT_FOUND",
    message: "Floor plan not found.",
  });
}

function insufficientRole(res, message) {
  return res.status(403).json({
    status: "error",
    code: "INSUFFICIENT_ROLE",
    message,
  });
}

function collectCustomModelIds(rooms = []) {
  const ids = new Set();
  for (const room of rooms) {
    for (const item of room.items ?? []) {
      if (item.kind === "custom" && typeof item.modelId === "string") {
        ids.add(item.modelId.toLowerCase());
      }
    }
  }
  return ids;
}

async function findOwnedModelIds(userId, modelIds) {
  const unique = [...new Set([...modelIds].map((id) => String(id).toLowerCase()))];
  if (unique.length === 0) return new Set();
  const rows = await CustomModel.find({
    owner: userId,
    _id: { $in: unique },
  })
    .select("_id")
    .lean();
  return new Set(rows.map((row) => String(row._id).toLowerCase()));
}

function plainExisting(doc) {
  return typeof doc.toObject === "function" ? doc.toObject() : doc;
}

function existingCandidate(existing) {
  const candidate = {};
  for (const field of TOP_LEVEL_FIELDS) {
    if (existing[field] !== undefined) candidate[field] = existing[field];
  }
  return candidate;
}

// A model reference is available while the referenced model still exists.
// Write access (who may add a new reference) is enforced separately at save.
async function loadCustomModelAvailability(rooms) {
  const ids = [...collectCustomModelIds(rooms)];
  if (ids.length === 0) return new Set();
  const rows = await CustomModel.find({ _id: { $in: ids } })
    .select("_id")
    .lean();
  return new Set(rows.map((row) => String(row._id).toLowerCase()));
}

function clientIdFromRequest(req) {
  const raw = req.get("x-client-id");
  return typeof raw === "string" && CLIENT_ID_PATTERN.test(raw) ? raw : null;
}

function conflictResponse(res, plan, expectedRevision) {
  const currentRevision = plan.revision ?? 0;
  const updatedBy = plan.lastEditedByName
    ? {
        id: plan.lastEditedBy ? String(plan.lastEditedBy) : null,
        name: plan.lastEditedByName,
      }
    : null;
  return res.status(409).json({
    status: "error",
    code: "REVISION_CONFLICT",
    message:
      "This floor plan was updated by someone else. Reload the latest version before saving your changes.",
    conflict: {
      floorPlanId: String(plan._id),
      expectedRevision,
      currentRevision,
      updatedAt: plan.updatedAt ?? null,
      updatedBy,
    },
  });
}

export async function listFloorPlans(req, res) {
  res.set("Cache-Control", "no-store");

  const plans = await FloorPlan.find(planAccessFilter(req.user._id))
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  const sharedOwnerIds = [
    ...new Set(
      plans
        .map((plan) => resolvePlanRole(plan, req.user._id))
        .map((role, index) => (role === "owner" ? null : String(plans[index].user)))
        .filter(Boolean),
    ),
  ];
  const owners =
    sharedOwnerIds.length > 0
      ? await User.find({ _id: { $in: sharedOwnerIds } })
          .select("name")
          .lean()
      : [];
  const ownerNames = new Map(owners.map((owner) => [String(owner._id), owner.name]));

  return res.status(200).json({
    status: "ok",
    floorPlans: plans.map((plan) => {
      const role = resolvePlanRole(plan, req.user._id) ?? "viewer";
      const ownerId = String(plan.user);
      return {
        ...summarizeFloorPlan(plan),
        role,
        canEdit: roleCanEdit(role),
        canManage: role === "owner",
        ...(role !== "owner"
          ? {
              owner: {
                id: ownerId,
                name: ownerNames.get(ownerId) ?? "Floor plan owner",
              },
            }
          : {}),
      };
    }),
  });
}

export async function createFloorPlan(req, res) {
  res.set("Cache-Control", "no-store");

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return validationError(res, { body: "Floor plan data is required." });
  }

  const candidate = { ...req.body };
  if (candidate.unit === undefined) candidate.unit = "m";
  if (candidate.width === undefined) candidate.width = 12;
  if (candidate.length === undefined) candidate.length = 10;
  if (candidate.rooms === undefined) candidate.rooms = [];
  if (candidate.connections === undefined) candidate.connections = [];

  const { value, errors, customRefs } = validateFloorPlanPayload(candidate);
  if (Object.keys(errors).length > 0 || !value) {
    return validationError(res, errors);
  }

  if (customRefs.length > 0) {
    const owned = await findOwnedModelIds(
      req.user._id,
      customRefs.map((ref) => ref.modelId),
    );
    const unowned = customRefs.find(
      (ref) => !owned.has(String(ref.modelId).toLowerCase()),
    );
    if (unowned) {
      return validationError(res, {
        customModels:
          "One or more custom models are unavailable or don't belong to your account.",
      });
    }
  }

  const created = await FloorPlan.create({
    user: req.user._id,
    revision: 0,
    collaborators: [],
    ...value,
  });

  // Automatic initial checkpoint. The version index keeps history intact even
  // if this fails, so a snapshot error must not fail floor plan creation.
  try {
    const initial = normalizeRestorableState(created);
    if (initial.state) {
      await createAutomaticSnapshot({
        planId: created._id,
        state: initial.state,
        name: "Initial version",
        description: "Automatic snapshot of the newly created floor plan.",
        kind: "milestone",
        revision: 0,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: "owner",
      });
    }
  } catch (error) {
    console.error("[versions] Initial snapshot failed:", error.message);
  }

  const existingModels = await loadCustomModelAvailability(value.rooms);

  return res.status(201).json({
    status: "ok",
    message: "Floor plan created.",
    floorPlan: serializeFloorPlanForClient(created, existingModels),
  });
}

export async function getFloorPlan(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invalidPlanId(res);

  const plan = await FloorPlan.findById(id).lean();
  if (!plan) return invalidPlanId(res);

  const role = resolvePlanRole(plan, req.user._id);
  if (!role) return invalidPlanId(res);

  const ownerId = String(plan.user);
  let ownerName = req.user.name;
  if (role !== "owner") {
    const owner = await User.findById(plan.user).select("name").lean();
    ownerName = owner?.name ?? "Floor plan owner";
  }

  const existingModels = await loadCustomModelAvailability(plan.rooms);

  return res.status(200).json({
    status: "ok",
    floorPlan: serializeFloorPlanForClient(plan, existingModels),
    access: {
      ...accessPayload(role),
      owner: { id: ownerId, name: ownerName },
    },
  });
}

export async function updateFloorPlan(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invalidPlanId(res);

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return validationError(res, { body: "Floor plan data is required." });
  }

  const hasExpectedRevision = Object.prototype.hasOwnProperty.call(
    req.body,
    "expectedRevision",
  );
  let expectedRevision;
  if (hasExpectedRevision) {
    if (!Number.isInteger(req.body.expectedRevision) || req.body.expectedRevision < 0) {
      return validationError(res, {
        expectedRevision: "Expected revision must be a non-negative integer.",
      });
    }
    expectedRevision = req.body.expectedRevision;
  }

  const existing = await FloorPlan.findById(id);
  if (!existing) return invalidPlanId(res);

  const role = resolvePlanRole(existing, req.user._id);
  if (!role) return invalidPlanId(res);
  if (!roleCanEdit(role)) {
    return insufficientRole(
      res,
      "Viewers can only view this floor plan. Ask the owner for editor access to make changes.",
    );
  }

  const existingPlain = plainExisting(existing);
  const currentRevision = existingPlain.revision ?? 0;

  if (expectedRevision !== undefined && expectedRevision !== currentRevision) {
    return conflictResponse(res, existingPlain, expectedRevision);
  }

  const rawBody = { ...req.body };
  delete rawBody.expectedRevision;
  if (Object.keys(rawBody).length === 0) {
    return validationError(res, { body: "No changes were supplied." });
  }

  const previousRooms = existingPlain.rooms ?? [];
  const existingRefs = collectCustomModelIds(previousRooms);

  const candidate = existingCandidate(existingPlain);
  for (const [key, value] of Object.entries(rawBody)) {
    if (key === "pricing") {
      candidate.pricing = mergePricing(existingPlain.pricing, value);
    } else if (key === "budget") {
      candidate.budget = mergeBudget(existingPlain.budget, value);
    } else {
      candidate[key] = value;
    }
  }

  // Room budgets merged from the stored plan stay only while their room
  // still exists. Brand-new keys supplied by the client still go through
  // validation so unknown rooms are rejected.
  if (
    candidate.budget &&
    typeof candidate.budget === "object" &&
    candidate.budget.roomBudgets &&
    typeof candidate.budget.roomBudgets === "object" &&
    Array.isArray(candidate.rooms)
  ) {
    const roomIds = new Set(
      candidate.rooms
        .map((room) =>
          room && typeof room === "object" && typeof room.id === "string"
            ? room.id
            : null,
        )
        .filter(Boolean),
    );
    const incomingRoomBudgets =
      rawBody.budget &&
      typeof rawBody.budget === "object" &&
      rawBody.budget.roomBudgets &&
      typeof rawBody.budget.roomBudgets === "object"
        ? rawBody.budget.roomBudgets
        : {};
    const roomBudgets = {};
    for (const [roomId, amount] of Object.entries(candidate.budget.roomBudgets)) {
      if (roomIds.has(roomId) || Object.hasOwn(incomingRoomBudgets, roomId)) {
        roomBudgets[roomId] = amount;
      }
    }
    candidate.budget = { ...candidate.budget, roomBudgets };
  }

  const { value, errors, customRefs } = validateFloorPlanPayload(candidate);
  if (Object.keys(errors).length > 0 || !value) {
    return validationError(res, errors);
  }

  const newRefIds = new Set(
    customRefs
      .map((ref) => String(ref.modelId).toLowerCase())
      .filter((modelId) => !existingRefs.has(modelId)),
  );
  if (newRefIds.size > 0) {
    // Adding a new custom model reference to a shared plan still requires the
    // acting user to own that model. Existing references remain available while
    // the referenced model exists.
    const ownedNewRefs = await findOwnedModelIds(req.user._id, [...newRefIds]);
    const unowned = [...newRefIds].find((modelId) => !ownedNewRefs.has(modelId));
    if (unowned) {
      return validationError(res, {
        customModels:
          "One or more custom models are unavailable or don't belong to your account.",
      });
    }
  }

  const previousState = normalizeRestorableState(existingPlain).state;
  const structuralChange =
    Boolean(previousState) && isStructuralChange(previousState, value);
  let preChangeSnapshotId = null;
  if (structuralChange) {
    // Capture the layout before a major structural change so it can always be
    // restored. Deduplication makes this a no-op when the state is already
    // saved in history.
    try {
      const pre = await createAutomaticSnapshot({
        planId: id,
        state: previousState,
        name: "Before structural changes",
        description: `Automatic snapshot saved before ${req.user.name} changed the room layout.`,
        kind: "before-structural-change",
        revision: currentRevision,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: role,
        prune: false,
      });
      preChangeSnapshotId = String(pre.version._id);
    } catch (error) {
      console.error("[versions] Pre-change snapshot failed:", error.message);
    }
  }

  const accessClauses = [planEditAccessFilter(req.user._id)];
  if (expectedRevision !== undefined) {
    accessClauses.push(
      expectedRevision === 0
        ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] }
        : { revision: expectedRevision },
    );
  }

  const updated = await FloorPlan.findOneAndUpdate(
    { _id: id, $and: accessClauses },
    {
      $set: {
        name: value.name,
        unit: value.unit,
        width: value.width,
        length: value.length,
        rooms: value.rooms,
        connections: value.connections,
        pricing: value.pricing,
        budget: value.budget,
        lastEditedBy: req.user._id,
        lastEditedByName: req.user.name,
      },
      $inc: { revision: 1 },
    },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!updated) {
    const latest = await FloorPlan.findById(id).lean();
    if (!latest) return invalidPlanId(res);
    const latestRole = resolvePlanRole(latest, req.user._id);
    if (!latestRole) return invalidPlanId(res);
    if (!roleCanEdit(latestRole)) {
      return insufficientRole(
        res,
        "Your access to this floor plan changed. Reload the page to view the latest permissions.",
      );
    }
    return conflictResponse(
      res,
      latest,
      expectedRevision ?? currentRevision,
    );
  }

  if (structuralChange) {
    // Milestone snapshot after the structural change. Together with the
    // pre-change snapshot, deduplication means one new snapshot per layout
    // change — never one per autosave.
    try {
      const post = await createAutomaticSnapshot({
        planId: id,
        state: value,
        name: "Layout milestone",
        description: `Automatic snapshot saved after ${req.user.name} changed the room layout.`,
        kind: "milestone",
        revision: updated.revision,
        actorId: req.user._id,
        actorName: req.user.name,
        actorRole: role,
        prune: false,
      });
      const protectIds = [String(post.version._id)];
      if (preChangeSnapshotId) protectIds.push(preChangeSnapshotId);
      await prunePlanVersions(id, { protectIds });
    } catch (error) {
      console.error("[versions] Post-change snapshot failed:", error.message);
    }
  }

  const existingModels = await loadCustomModelAvailability(value.rooms);
  const serialized = serializeFloorPlanForClient(updated, existingModels);

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_UPDATED, {
    floorPlanId: id,
    revision: updated.revision,
    updatedAt: updated.updatedAt,
    updatedBy: { id: String(req.user._id), name: req.user.name },
    clientId: clientIdFromRequest(req),
    floorPlan: serialized,
  });

  return res.status(200).json({
    status: "ok",
    message: "Floor plan saved.",
    floorPlan: serialized,
  });
}

export async function deleteFloorPlan(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invalidPlanId(res);

  const plan = await FloorPlan.findById(id).select("user collaborators").lean();
  if (!plan) return invalidPlanId(res);

  const role = resolvePlanRole(plan, req.user._id);
  if (!role) return invalidPlanId(res);
  if (role !== "owner") {
    return insufficientRole(
      res,
      "Only the floor plan owner can delete this floor plan.",
    );
  }

  const deleted = await FloorPlan.findOneAndDelete({
    _id: id,
    user: req.user._id,
  });
  if (!deleted) return invalidPlanId(res);

  await CollaborationInvitation.deleteMany({ floorPlan: id });
  await FloorPlanVersion.deleteMany({ floorPlan: id }).catch((error) => {
    console.error("[versions] Failed to clean up versions for deleted plan:", error.message);
  });

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_DELETED, {
    floorPlanId: id,
    deletedBy: String(req.user._id),
  });

  return res.status(200).json({
    status: "ok",
    message: "Floor plan deleted.",
  });
}

export async function estimateFloorPlan(req, res) {
  res.set("Cache-Control", "no-store");

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return validationError(res, { body: "Floor plan data is required." });
  }

  const candidate = { ...req.body };
  if (candidate.unit === undefined) candidate.unit = "m";
  if (candidate.width === undefined) candidate.width = 12;
  if (candidate.length === undefined) candidate.length = 10;
  if (candidate.rooms === undefined) candidate.rooms = [];
  if (candidate.connections === undefined) candidate.connections = [];

  const { value, errors } = validateFloorPlanPayload(candidate);
  if (Object.keys(errors).length > 0 || !value) {
    return validationError(res, errors, "Please review the floor plan before estimating.");
  }

  const estimate = computeFloorEstimate(value);

  return res.status(200).json({
    status: "ok",
    estimate,
  });
}

function collaborationError(res, statusCode, code, message, errors) {
  return res.status(statusCode).json({
    status: "error",
    code,
    message,
    ...(errors ? { errors } : {}),
  });
}

function invalidInvitation(res) {
  return collaborationError(
    res,
    404,
    "INVITATION_NOT_FOUND",
    "Invitation not found.",
  );
}

async function loadPlanForActor(id, userId) {
  if (!isObjectIdString(id)) return { state: "invalid" };
  const plan = await FloorPlan.findById(id).lean();
  if (!plan) return { state: "invalid" };
  const role = resolvePlanRole(plan, userId);
  if (!role) return { state: "invalid" };
  return { state: "ok", plan, role };
}

export async function listFloorPlanCollaborators(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!isObjectIdString(id)) return invalidPlanId(res);

  await expirePendingInvitations({ floorPlan: id });

  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlanId(res);
  const { plan, role } = loaded;

  const isOwner = role === "owner";
  const collaboratorIds = (plan.collaborators ?? []).map((entry) =>
    String(entry.user),
  );
  const memberIds = [...new Set([String(plan.user), ...collaboratorIds])];
  const users = await User.find({ _id: { $in: memberIds } })
    .select("name email")
    .lean();
  const usersById = new Map(users.map((user) => [String(user._id), user]));
  const ownerUser = usersById.get(String(plan.user));
  const ownerName = ownerUser?.name ?? "Floor plan owner";

  const members = [
    {
      userId: String(plan.user),
      name: ownerName,
      role: "owner",
      isOwner: true,
      addedAt: plan.createdAt ?? null,
      ...(isOwner ? { email: ownerUser?.email ?? null } : {}),
    },
    ...(plan.collaborators ?? []).map((entry) => {
      const user = usersById.get(String(entry.user));
      return {
        userId: String(entry.user),
        name: user?.name ?? "Collaborator",
        role: entry.role,
        isOwner: false,
        addedAt: entry.addedAt ?? null,
        ...(isOwner ? { email: user?.email ?? null } : {}),
      };
    }),
  ];

  let invitations = [];
  if (isOwner) {
    const rows = await CollaborationInvitation.find({ floorPlan: id })
      .sort({ createdAt: -1 })
      .limit(25)
      .lean();
    invitations = rows.map((row) =>
      serializeCollaborationInvitation(row, { includeEmail: true }),
    );
  }

  return res.status(200).json({
    status: "ok",
    access: {
      ...accessPayload(role),
      owner: { id: String(plan.user), name: ownerName },
    },
    owner: { id: String(plan.user), name: ownerName },
    members,
    invitations,
    limits: isOwner
      ? {
          invitationTtlHours: env.invitationTtlHours,
          invitationRateLimitPerHour: env.invitationRateLimitPerHour,
        }
      : null,
  });
}

export async function inviteToFloorPlan(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!isObjectIdString(id)) return invalidPlanId(res);

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return collaborationError(
      res,
      400,
      "VALIDATION_ERROR",
      "Please review the invitation details.",
      { body: "Invitation details are required." },
    );
  }

  const allowedFields = new Set(["email", "role"]);
  const unknownFields = Object.keys(req.body).filter(
    (field) => !allowedFields.has(field),
  );
  const email = normalizeCollaborationEmail(req.body.email);
  const role = req.body.role;
  const errors = {};

  if (unknownFields.length > 0) {
    errors.body = "Invitation details contain unsupported fields.";
  }
  if (!isValidCollaborationEmail(email)) {
    errors.email = "Enter a valid email address.";
  }
  if (!isAssignableRole(role)) {
    errors.role = "Choose Editor or Viewer access.";
  }
  if (Object.keys(errors).length > 0) {
    return collaborationError(
      res,
      400,
      "VALIDATION_ERROR",
      "Please review the invitation details.",
      errors,
    );
  }

  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlanId(res);
  const { plan, role: actorRole } = loaded;
  if (actorRole !== "owner") {
    return insufficientRole(
      res,
      "Only the floor plan owner can invite collaborators.",
    );
  }

  const invitee = await User.findOne({ email }).select("name email").lean();
  if (!invitee) {
    return collaborationError(
      res,
      404,
      "USER_NOT_FOUND",
      "No registered SpaceCraft account uses that email address. Ask them to create an account first.",
    );
  }

  const inviteeId = String(invitee._id);
  if (inviteeId === String(plan.user)) {
    return collaborationError(
      res,
      409,
      "ALREADY_MEMBER",
      "You already own this floor plan.",
    );
  }
  const existingMember = (plan.collaborators ?? []).some(
    (entry) => String(entry.user) === inviteeId,
  );
  if (existingMember) {
    return collaborationError(
      res,
      409,
      "ALREADY_MEMBER",
      "That person already has access to this floor plan.",
    );
  }

  // Expire stale records first so the partial unique pending index and the
  // duplicate check only consider live invitations.
  await expirePendingInvitations({ floorPlan: id, email });

  const existingPending = await CollaborationInvitation.findOne({
    floorPlan: id,
    email,
    status: "pending",
  })
    .select("_id")
    .lean();
  if (existingPending) {
    return collaborationError(
      res,
      409,
      "INVITATION_EXISTS",
      "A pending invitation already exists for that email address.",
    );
  }

  let invitation;
  try {
    invitation = await CollaborationInvitation.create({
      floorPlan: plan._id,
      inviter: req.user._id,
      invitee: invitee._id,
      email,
      role,
      status: "pending",
      expiresAt: new Date(Date.now() + env.invitationTtlHours * 60 * 60 * 1000),
    });
  } catch (error) {
    if (error?.code === 11000) {
      return collaborationError(
        res,
        409,
        "INVITATION_EXISTS",
        "A pending invitation already exists for that email address.",
      );
    }
    throw error;
  }

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_COLLABORATION, {
    floorPlanId: id,
    changeType: COLLABORATION_CHANGE_TYPES.INVITED,
    inviteeId,
    ownerId: String(plan.user),
    role,
    invitationId: String(invitation._id),
  });

  return res.status(201).json({
    status: "ok",
    message: `Invitation sent to ${invitee.email}.`,
    invitation: serializeCollaborationInvitation(invitation, {
      includeEmail: true,
    }),
  });
}

export async function revokeFloorPlanInvitation(req, res) {
  res.set("Cache-Control", "no-store");

  const { id, invitationId } = req.params;
  if (!isObjectIdString(id)) return invalidPlanId(res);
  if (!isObjectIdString(invitationId)) return invalidInvitation(res);

  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlanId(res);
  if (loaded.role !== "owner") {
    return insufficientRole(
      res,
      "Only the floor plan owner can revoke invitations.",
    );
  }

  await expirePendingInvitations({ floorPlan: id, _id: invitationId });

  const invitation = await CollaborationInvitation.findOne({
    _id: invitationId,
    floorPlan: id,
  }).lean();
  if (!invitation) return invalidInvitation(res);
  if (invitation.status === "expired") {
    return collaborationError(
      res,
      409,
      "INVITATION_EXPIRED",
      "This invitation has already expired.",
    );
  }
  if (invitation.status !== "pending") {
    return collaborationError(
      res,
      409,
      "INVITATION_NOT_PENDING",
      "Only pending invitations can be revoked.",
    );
  }

  const revoked = await CollaborationInvitation.findOneAndUpdate(
    { _id: invitationId, floorPlan: id, status: "pending" },
    { $set: { status: "revoked", respondedAt: new Date() } },
    { returnDocument: "after" },
  ).lean();
  if (!revoked) {
    return collaborationError(
      res,
      409,
      "INVITATION_NOT_PENDING",
      "This invitation is no longer pending.",
    );
  }

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_COLLABORATION, {
    floorPlanId: id,
    changeType: COLLABORATION_CHANGE_TYPES.INVITATION_REVOKED,
    inviteeId: String(revoked.invitee),
    ownerId: String(loaded.plan.user),
    invitationId,
  });

  return res.status(200).json({
    status: "ok",
    message: "Invitation revoked.",
  });
}

export async function updateFloorPlanCollaborator(req, res) {
  res.set("Cache-Control", "no-store");

  const { id, userId } = req.params;
  if (!isObjectIdString(id)) return invalidPlanId(res);
  if (!isObjectIdString(userId)) {
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "Collaborator not found.",
    );
  }

  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlanId(res);
  const { plan, role: actorRole } = loaded;
  if (actorRole !== "owner") {
    return insufficientRole(
      res,
      "Only the floor plan owner can change collaborator roles.",
    );
  }

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return collaborationError(
      res,
      400,
      "VALIDATION_ERROR",
      "Please review the collaborator details.",
      { body: "Collaborator details are required." },
    );
  }
  const unknownFields = Object.keys(req.body).filter((key) => key !== "role");
  const role = req.body.role;
  const errors = {};
  if (unknownFields.length > 0) {
    errors.body = "Collaborator details contain unsupported fields.";
  }
  if (!isAssignableRole(role)) {
    errors.role = "Choose Editor or Viewer access.";
  }
  if (Object.keys(errors).length > 0) {
    return collaborationError(
      res,
      400,
      "VALIDATION_ERROR",
      "Please review the collaborator details.",
      errors,
    );
  }

  if (String(plan.user) === userId) {
    return collaborationError(
      res,
      400,
      "CANNOT_MODIFY_OWNER",
      "The owner's access can't be changed here. Transfer ownership first.",
    );
  }

  const member = (plan.collaborators ?? []).find(
    (entry) => String(entry.user) === userId,
  );
  if (!member) {
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "That collaborator is no longer on this floor plan.",
    );
  }
  if (member.role === role) {
    return res.status(200).json({
      status: "ok",
      message: "Collaborator role is unchanged.",
      member: { userId, role },
    });
  }

  const updated = await FloorPlan.findOneAndUpdate(
    {
      _id: id,
      user: req.user._id,
      collaborators: { $elemMatch: { user: userId } },
    },
    { $set: { "collaborators.$.role": role } },
    { returnDocument: "after", runValidators: true },
  )
    .select("user")
    .lean();
  if (!updated) {
    const latest = await loadPlanForActor(id, req.user._id);
    if (latest.state !== "ok") return invalidPlanId(res);
    if (latest.role !== "owner") {
      return insufficientRole(
        res,
        "Only the floor plan owner can change collaborator roles.",
      );
    }
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "That collaborator is no longer on this floor plan.",
    );
  }

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_COLLABORATION, {
    floorPlanId: id,
    changeType: COLLABORATION_CHANGE_TYPES.ROLE_CHANGED,
    userId,
    ownerId: String(req.user._id),
    role,
  });

  return res.status(200).json({
    status: "ok",
    message: `Collaborator access updated to ${role === "editor" ? "Editor" : "Viewer"}.`,
    member: { userId, role },
  });
}

export async function removeFloorPlanCollaborator(req, res) {
  res.set("Cache-Control", "no-store");

  const { id, userId } = req.params;
  if (!isObjectIdString(id)) return invalidPlanId(res);
  if (!isObjectIdString(userId)) {
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "Collaborator not found.",
    );
  }

  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlanId(res);
  const { plan, role: actorRole } = loaded;
  if (actorRole !== "owner") {
    return insufficientRole(
      res,
      "Only the floor plan owner can remove collaborators.",
    );
  }

  if (String(plan.user) === userId) {
    return collaborationError(
      res,
      400,
      "CANNOT_REMOVE_OWNER",
      "The owner can't be removed. Transfer ownership first.",
    );
  }

  const member = (plan.collaborators ?? []).find(
    (entry) => String(entry.user) === userId,
  );
  if (!member) {
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "That collaborator is no longer on this floor plan.",
    );
  }

  const updated = await FloorPlan.findOneAndUpdate(
    {
      _id: id,
      user: req.user._id,
      "collaborators.user": userId,
    },
    { $pull: { collaborators: { user: userId } } },
    { returnDocument: "after" },
  )
    .select("user")
    .lean();
  if (!updated) {
    const latest = await loadPlanForActor(id, req.user._id);
    if (latest.state !== "ok") return invalidPlanId(res);
    if (latest.role !== "owner") {
      return insufficientRole(
        res,
        "Only the floor plan owner can remove collaborators.",
      );
    }
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "That collaborator is no longer on this floor plan.",
    );
  }

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_COLLABORATION, {
    floorPlanId: id,
    changeType: COLLABORATION_CHANGE_TYPES.MEMBER_REMOVED,
    userId,
    ownerId: String(plan.user),
  });

  return res.status(200).json({
    status: "ok",
    message: "Collaborator removed.",
  });
}

export async function transferFloorPlanOwnership(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!isObjectIdString(id)) return invalidPlanId(res);

  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlanId(res);
  const { plan, role: actorRole } = loaded;
  if (actorRole !== "owner") {
    return insufficientRole(
      res,
      "Only the floor plan owner can transfer ownership.",
    );
  }
  const previousOwnerId = String(plan.user);

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return collaborationError(
      res,
      400,
      "VALIDATION_ERROR",
      "Please review the ownership transfer.",
      { body: "Choose a collaborator to transfer ownership to." },
    );
  }
  const unknownFields = Object.keys(req.body).filter((key) => key !== "userId");
  const newOwnerId =
    typeof req.body.userId === "string" ? req.body.userId.trim() : "";
  const errors = {};
  if (unknownFields.length > 0) {
    errors.body = "Ownership transfer contains unsupported fields.";
  }
  if (!isObjectIdString(newOwnerId)) {
    errors.userId = "Choose a collaborator to transfer ownership to.";
  }
  if (Object.keys(errors).length > 0) {
    return collaborationError(
      res,
      400,
      "VALIDATION_ERROR",
      "Please review the ownership transfer.",
      errors,
    );
  }

  if (newOwnerId === previousOwnerId) {
    return collaborationError(
      res,
      400,
      "CANNOT_TRANSFER_TO_SELF",
      "You already own this floor plan.",
    );
  }

  const member = (plan.collaborators ?? []).find(
    (entry) => String(entry.user) === newOwnerId,
  );
  if (!member) {
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "Ownership can only be transferred to an existing collaborator.",
    );
  }

  const previousOwnerObjectId = req.user._id;
  const newOwnerObjectId = member.user;
  const now = new Date();
  const updated = await FloorPlan.findOneAndUpdate(
    {
      _id: id,
      user: previousOwnerObjectId,
      "collaborators.user": newOwnerObjectId,
    },
    [
      {
        $set: {
          collaborators: {
            $concatArrays: [
              {
                $filter: {
                  input: { $ifNull: ["$collaborators", []] },
                  as: "member",
                  cond: { $ne: ["$$member.user", newOwnerObjectId] },
                },
              },
              [
                {
                  user: previousOwnerObjectId,
                  role: "editor",
                  addedBy: previousOwnerObjectId,
                  addedAt: now,
                },
              ],
            ],
          },
          user: newOwnerObjectId,
          lastEditedBy: previousOwnerObjectId,
          lastEditedByName: req.user.name,
          updatedAt: now,
        },
      },
    ],
    { returnDocument: "after", updatePipeline: true },
  )
    .select("user")
    .lean();

  if (!updated) {
    const latest = await loadPlanForActor(id, req.user._id);
    if (latest.state !== "ok") return invalidPlanId(res);
    if (latest.role !== "owner") {
      return insufficientRole(
        res,
        "Only the floor plan owner can transfer ownership.",
      );
    }
    return collaborationError(
      res,
      404,
      "COLLABORATOR_NOT_FOUND",
      "Ownership can only be transferred to an existing collaborator.",
    );
  }

  const newOwner = await User.findById(newOwnerObjectId)
    .select("name")
    .lean();

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_COLLABORATION, {
    floorPlanId: id,
    changeType: COLLABORATION_CHANGE_TYPES.OWNERSHIP_TRANSFERRED,
    previousOwnerId,
    newOwnerId,
  });

  return res.status(200).json({
    status: "ok",
    message: "Ownership transferred.",
    owner: {
      id: newOwnerId,
      name: newOwner?.name ?? "New owner",
    },
    access: accessPayload("editor"),
  });
}
