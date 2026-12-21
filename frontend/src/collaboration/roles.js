export const ROLE_LABELS = Object.freeze({
  owner: "Owner",
  editor: "Editor",
  viewer: "Viewer",
});

export const ROLE_SHORT_DESCRIPTIONS = Object.freeze({
  owner: "Full access",
  editor: "Can edit",
  viewer: "View only",
});

export const ROLE_DESCRIPTIONS = Object.freeze({
  owner:
    "Full access. Can edit the plan, invite and manage people, transfer ownership and delete this floor plan.",
  editor:
    "Can edit rooms, furniture, architecture, 3D views and costs. Can't manage members or delete the floor plan.",
  viewer:
    "View only. Can explore the 2D plan, 3D views and cost planner, but can't make or save changes.",
});

export const ROLE_BADGE_CLASSES = Object.freeze({
  owner: "border-terracotta/30 bg-terracotta/10 text-terracotta",
  editor: "border-olive/35 bg-olive/10 text-[#55603f]",
  viewer: "border-charcoal/15 bg-linen text-taupe",
});

export const INVITATION_STATUS_LABELS = Object.freeze({
  pending: "Pending",
  accepted: "Accepted",
  declined: "Declined",
  revoked: "Revoked",
  expired: "Expired",
});

export const INVITATION_STATUS_CLASSES = Object.freeze({
  pending: "border-[#b9893c]/35 bg-[#b9893c]/10 text-[#8a6526]",
  accepted: "border-olive/35 bg-olive/10 text-[#55603f]",
  declined: "border-charcoal/15 bg-linen text-taupe",
  revoked: "border-charcoal/15 bg-linen text-taupe",
  expired: "border-terracotta/25 bg-terracotta/[0.07] text-terracotta",
});

export function roleLabel(role) {
  return ROLE_LABELS[role] ?? "Viewer";
}

export function roleDescription(role) {
  return ROLE_DESCRIPTIONS[role] ?? ROLE_DESCRIPTIONS.viewer;
}

export function roleBadgeClass(role) {
  return ROLE_BADGE_CLASSES[role] ?? ROLE_BADGE_CLASSES.viewer;
}

export function invitationStatusLabel(status) {
  return INVITATION_STATUS_LABELS[status] ?? "Unknown";
}

export function invitationStatusClass(status) {
  return INVITATION_STATUS_CLASSES[status] ?? INVITATION_STATUS_CLASSES.declined;
}

export function formatInvitationExpiry(value) {
  if (!value) return "No expiry date";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "No expiry date";
  const diffMs = date.getTime() - Date.now();
  if (diffMs <= 0) return "Expired";
  const hours = Math.round(diffMs / (60 * 60 * 1000));
  if (hours < 1) return "Expires in under an hour";
  if (hours < 24) return `Expires in ${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(hours / 24);
  return `Expires in ${days} ${days === 1 ? "day" : "days"}`;
}

export function formatDateTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}
