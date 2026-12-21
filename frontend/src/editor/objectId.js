// Stable identifiers for placed objects. Built-in catalogue items have fixed
// ids; placed instances (furniture, architectural elements and future custom
// objects) use UUID-style ids that satisfy the API identifier rules.
export function createObjectId() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  const random = Math.random().toString(36).slice(2, 12);
  return `piece-${Date.now().toString(36)}-${random}`;
}
