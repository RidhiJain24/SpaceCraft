import mongoose from "mongoose";

export const COLLABORATION_ROLES = Object.freeze(["owner", "editor", "viewer"]);
export const ASSIGNABLE_ROLES = Object.freeze(["editor", "viewer"]);
export const INVITATION_STATUSES = Object.freeze([
  "pending",
  "accepted",
  "declined",
  "revoked",
  "expired",
]);

const OBJECT_ID_PATTERN = /^[a-f0-9]{24}$/i;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

export function isObjectIdString(value) {
  return (
    typeof value === "string" &&
    OBJECT_ID_PATTERN.test(value) &&
    mongoose.isValidObjectId(value)
  );
}

export function idString(value) {
  if (!value) return null;
  if (typeof value === "object") {
    const raw = value._id ?? value.id;
    return raw ? String(raw) : null;
  }
  return String(value);
}

export function normalizeCollaborationEmail(value) {
  return typeof value === "string" ? value.trim().toLowerCase() : "";
}

export function isValidCollaborationEmail(value) {
  const email = normalizeCollaborationEmail(value);
  return (
    email.length > 0 &&
    email.length <= 254 &&
    EMAIL_PATTERN.test(email) &&
    !CONTROL_CHARS.test(email)
  );
}

export function isAssignableRole(role) {
  return typeof role === "string" && ASSIGNABLE_ROLES.includes(role);
}

export function resolvePlanRole(plan, userId) {
  const uid = idString(userId);
  if (!plan || !uid) return null;

  const ownerId = idString(plan.user);
  if (ownerId && ownerId === uid) return "owner";

  const collaborator = (plan.collaborators ?? []).find(
    (entry) => idString(entry.user) === uid,
  );
  if (!collaborator) return null;
  return collaborator.role === "editor" || collaborator.role === "viewer"
    ? collaborator.role
    : null;
}

export function roleCanEdit(role) {
  return role === "owner" || role === "editor";
}

export function roleCanManage(role) {
  return role === "owner";
}

export function accessPayload(role) {
  return {
    role,
    canEdit: roleCanEdit(role),
    canManage: roleCanManage(role),
    isOwner: role === "owner",
    isViewer: role === "viewer",
  };
}

export function planAccessFilter(userId) {
  return {
    $or: [
      { user: userId },
      { "collaborators.user": userId },
    ],
  };
}

export function planEditAccessFilter(userId) {
  return {
    $or: [
      { user: userId },
      {
        collaborators: {
          $elemMatch: { user: userId, role: "editor" },
        },
      },
    ],
  };
}
