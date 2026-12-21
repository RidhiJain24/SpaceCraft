import { CollaborationInvitation } from "../models/CollaborationInvitation.js";

/**
 * Lazily transitions expired pending invitations. Called before any
 * invitation read/write so no background worker is required.
 */
export async function expirePendingInvitations(filter = {}, now = new Date()) {
  return CollaborationInvitation.updateMany(
    { ...filter, status: "pending", expiresAt: { $lte: now } },
    { $set: { status: "expired" } },
  );
}

export function serializeCollaborationInvitation(invitation, { includeEmail = false } = {}) {
  if (!invitation) return null;
  return {
    id: String(invitation._id),
    floorPlanId: String(invitation.floorPlan?._id ?? invitation.floorPlan),
    ...(includeEmail ? { email: invitation.email } : {}),
    role: invitation.role,
    status: invitation.status,
    invitedBy: invitation.inviter ? String(invitation.inviter._id ?? invitation.inviter) : null,
    createdAt: invitation.createdAt ?? null,
    expiresAt: invitation.expiresAt ?? null,
    respondedAt: invitation.respondedAt ?? null,
  };
}
