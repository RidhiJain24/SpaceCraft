import { EventEmitter } from "node:events";

/**
 * Internal bus connecting HTTP controllers with the Socket.IO gateway.
 * No request data or credentials are ever placed on this bus.
 */
export const collaborationEvents = new EventEmitter();
collaborationEvents.setMaxListeners(50);

export const COLLABORATION_EVENTS = Object.freeze({
  PLAN_UPDATED: "plan:updated",
  PLAN_RESTORED: "plan:restored",
  PLAN_VERSION: "plan:version",
  PLAN_COLLABORATION: "plan:collaboration",
  PLAN_DELETED: "plan:deleted",
});

export const COLLABORATION_CHANGE_TYPES = Object.freeze({
  INVITED: "invited",
  INVITATION_REVOKED: "invitation-revoked",
  INVITATION_ACCEPTED: "invitation-accepted",
  INVITATION_DECLINED: "invitation-declined",
  ROLE_CHANGED: "role-changed",
  MEMBER_REMOVED: "member-removed",
  OWNERSHIP_TRANSFERRED: "ownership-transferred",
});
