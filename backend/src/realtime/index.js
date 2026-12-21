import { Server } from "socket.io";
import { env } from "../config/env.js";
import { User } from "../models/User.js";
import { FloorPlan } from "../models/FloorPlan.js";
import { SESSION_COOKIE, verifySessionToken } from "../utils/authTokens.js";
import {
  isObjectIdString,
  resolvePlanRole,
  roleCanEdit,
} from "../utils/collaboration.js";
import {
  COLLABORATION_CHANGE_TYPES,
  COLLABORATION_EVENTS,
  collaborationEvents,
} from "../services/collaborationEvents.js";

const LOOPBACK_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

function parseCookieHeader(header) {
  const cookies = {};
  if (typeof header !== "string" || !header) return cookies;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator === -1) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (!name) continue;
    try {
      cookies[name] = decodeURIComponent(value);
    } catch {
      cookies[name] = value;
    }
  }
  return cookies;
}

function isAllowedOrigin(origin) {
  if (!origin) return true;
  if (origin === env.clientOrigin) return true;
  // In local development the Vite server may be opened on 127.0.0.1 while
  // CLIENT_ORIGIN uses localhost. Allow the loopback counterpart only on the
  // same protocol and port; production remains locked to CLIENT_ORIGIN.
  if (env.isProduction) return false;
  try {
    const allowed = new URL(env.clientOrigin);
    const candidate = new URL(origin);
    return (
      candidate.protocol === allowed.protocol &&
      candidate.port === allowed.port &&
      LOOPBACK_HOSTS.has(candidate.hostname) &&
      LOOPBACK_HOSTS.has(allowed.hostname)
    );
  } catch {
    return false;
  }
}

function planRoom(planId) {
  return `plan:${planId}`;
}

function userRoom(userId) {
  return `user:${userId}`;
}

/**
 * Attaches the authenticated Socket.IO gateway to the existing HTTP server.
 * Returns the Socket.IO server so the process can close it gracefully.
 */
export function attachRealtime(httpServer) {
  const io = new Server(httpServer, {
    serveClient: false,
    cors: {
      origin(origin, callback) {
        callback(null, isAllowedOrigin(origin));
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
    allowRequest(request, callback) {
      const origin = request.headers?.origin;
      if (isAllowedOrigin(origin)) {
        callback(null, true);
        return;
      }
      callback("Origin not allowed.", false);
    },
  });

  // planId -> Map<userId, { userId, name, role, sockets: Map<socketId, { editing }> }>
  const planPresence = new Map();

  function presenceList(planId) {
    const entries = planPresence.get(planId);
    if (!entries) return [];
    return [...entries.values()]
      .map((entry) => ({
        userId: entry.userId,
        name: entry.name,
        role: entry.role,
        status: [...entry.sockets.values()].some((state) => state.editing)
          ? "editing"
          : "viewing",
      }))
      .sort((first, second) => first.name.localeCompare(second.name));
  }

  function broadcastPresence(planId) {
    io.to(planRoom(planId)).emit("presence:update", {
      floorPlanId: planId,
      presence: presenceList(planId),
    });
  }

  function ensurePresenceEntry(planId, user, role) {
    let entries = planPresence.get(planId);
    if (!entries) {
      entries = new Map();
      planPresence.set(planId, entries);
    }
    let entry = entries.get(user.id);
    if (!entry) {
      entry = { userId: user.id, name: user.name, role, sockets: new Map() };
      entries.set(user.id, entry);
    } else {
      entry.name = user.name;
      entry.role = role;
    }
    return entry;
  }

  function removeSocketFromPlan(socket, planId) {
    const userId = socket.data.user?.id;
    const state = socket.data.plans?.get(planId);
    socket.data.plans?.delete(planId);
    if (socket.connected) socket.leave(planRoom(planId));

    const entries = planPresence.get(planId);
    if (!entries || !userId) return;

    const entry = entries.get(userId);
    if (entry) {
      const registered = entry.sockets.get(socket.id);
      if (registered === state || !state) entry.sockets.delete(socket.id);
      if (entry.sockets.size === 0) entries.delete(userId);
    }
    if (entries.size === 0) planPresence.delete(planId);
    broadcastPresence(planId);
  }

  function evictUserFromPlan(planId, userId, reason) {
    const entries = planPresence.get(planId);
    if (entries) {
      entries.delete(userId);
      if (entries.size === 0) planPresence.delete(planId);
    }
    for (const socket of io.sockets.sockets.values()) {
      if (
        socket.data.user?.id === userId &&
        socket.data.plans?.has(planId)
      ) {
        socket.leave(planRoom(planId));
        socket.data.plans.delete(planId);
      }
    }
    io.to(userRoom(userId)).emit("floorplan:access-revoked", {
      floorPlanId: planId,
      reason,
    });
    broadcastPresence(planId);
  }

  function updatePresenceRole(planId, userId, role) {
    const entries = planPresence.get(planId);
    const entry = entries?.get(userId);
    if (!entry) return;
    entry.role = role;
    if (!roleCanEdit(role)) {
      for (const state of entry.sockets.values()) state.editing = false;
    }
    broadcastPresence(planId);
  }

  function clearPlanPresence(planId, { notifyLists = false } = {}) {
    const entries = planPresence.get(planId);
    const userIds = entries ? [...entries.keys()] : [];
    planPresence.delete(planId);
    for (const socket of io.sockets.sockets.values()) {
      if (socket.data.plans?.has(planId)) {
        socket.leave(planRoom(planId));
        socket.data.plans.delete(planId);
      }
    }
    if (notifyLists) {
      for (const userId of userIds) {
        io.to(userRoom(userId)).emit("floorplans:changed", {
          reason: "floor-plan-deleted",
        });
      }
    }
    return userIds;
  }

  function sessionExpired(socket, reply) {
    const data = {
      code: "SESSION_EXPIRED",
      message: "Your session has expired. Please log in again.",
    };
    if (typeof reply === "function") reply({ ok: false, ...data });
    socket.emit("session:expired", data);
    socket.disconnect(true);
  }

  function consumeBudget(socket, cost = 1, limit = 180, windowMs = 10000) {
    const now = Date.now();
    let budget = socket.data.budget;
    if (!budget || now >= budget.resetAt) {
      budget = { count: 0, resetAt: now + windowMs };
      socket.data.budget = budget;
    }
    budget.count += cost;
    return budget.count <= limit;
  }

  function parsePlanId(payload) {
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return "";
    }
    return typeof payload.floorPlanId === "string"
      ? payload.floorPlanId.trim().toLowerCase()
      : "";
  }

  io.use(async (socket, next) => {
    try {
      const cookies = parseCookieHeader(socket.handshake.headers?.cookie);
      const token = cookies[SESSION_COOKIE];
      if (!token) return next(new Error("UNAUTHENTICATED"));

      let payload;
      try {
        payload = verifySessionToken(token);
      } catch {
        return next(new Error("SESSION_INVALID"));
      }

      const user = await User.findById(payload.sub).select("name").lean();
      if (!user) return next(new Error("SESSION_INVALID"));

      socket.data.user = { id: String(user._id), name: user.name };
      socket.data.expiresAt =
        typeof payload.exp === "number" ? payload.exp * 1000 : null;
      socket.data.plans = new Map();
      socket.data.budget = null;
      return next();
    } catch (error) {
      if (error?.name === "CastError") return next(new Error("SESSION_INVALID"));
      console.error("[realtime] Socket authentication failed:", error.message);
      return next(new Error("UNAUTHENTICATED"));
    }
  });

  io.on("connection", (socket) => {
    const replyWith = (ack) => (data) => {
      if (typeof ack === "function") ack(data);
    };

    socket.join(userRoom(socket.data.user.id));

    const hasValidSession = () =>
      !socket.data.expiresAt || Date.now() < socket.data.expiresAt;

    socket.on("floorplan:join", async (payload, ack) => {
      const reply = replyWith(ack);
      try {
        if (!hasValidSession()) return sessionExpired(socket, reply);
        if (!consumeBudget(socket, 2)) {
          const data = {
            code: "RATE_LIMITED",
            message: "You're changing views too quickly. Please wait a moment.",
          };
          reply({ ok: false, ...data });
          return socket.emit("floorplan:error", data);
        }

        const planId = parsePlanId(payload);
        if (!isObjectIdString(planId)) {
          return reply({
            ok: false,
            code: "INVALID_PAYLOAD",
            message: "A valid floor plan is required.",
          });
        }

        const plan = await FloorPlan.findById(planId)
          .select("user collaborators name revision")
          .lean();
        const role = plan ? resolvePlanRole(plan, socket.data.user.id) : null;
        if (!plan || !role) {
          reply({
            ok: false,
            code: "ACCESS_DENIED",
            message: "You don't have access to this floor plan.",
          });
          socket.emit("floorplan:error", {
            floorPlanId: planId,
            code: "ACCESS_DENIED",
            message: "You don't have access to this floor plan.",
          });
          return;
        }

        for (const existingId of [...socket.data.plans.keys()]) {
          if (existingId !== planId) removeSocketFromPlan(socket, existingId);
        }

        const entry = ensurePresenceEntry(planId, socket.data.user, role);
        let state = socket.data.plans.get(planId);
        if (!state) {
          state = { editing: false };
          socket.data.plans.set(planId, state);
        }
        entry.sockets.set(socket.id, state);
        socket.join(planRoom(planId));
        broadcastPresence(planId);

        reply({
          ok: true,
          floorPlanId: planId,
          role,
          canEdit: roleCanEdit(role),
          revision: plan.revision ?? 0,
          presence: presenceList(planId),
        });
      } catch (error) {
        console.error("[realtime] floorplan:join failed:", error.message);
        reply({
          ok: false,
          code: "SERVER_ERROR",
          message: "Couldn't join the collaboration room. Please try again.",
        });
      }
    });

    socket.on("floorplan:leave", (payload, ack) => {
      const reply = replyWith(ack);
      if (!hasValidSession()) return sessionExpired(socket, reply);
      if (!consumeBudget(socket)) {
        return reply({ ok: false, code: "RATE_LIMITED" });
      }
      const planId = parsePlanId(payload);
      if (!isObjectIdString(planId)) {
        return reply({
          ok: false,
          code: "INVALID_PAYLOAD",
          message: "A valid floor plan is required.",
        });
      }
      if (socket.data.plans.has(planId)) removeSocketFromPlan(socket, planId);
      return reply({ ok: true, floorPlanId: planId });
    });

    socket.on("floorplan:presence", (payload, ack) => {
      const reply = replyWith(ack);
      if (!hasValidSession()) return sessionExpired(socket, reply);
      if (!consumeBudget(socket)) {
        return reply({
          ok: false,
          code: "RATE_LIMITED",
          message: "You're updating presence too quickly. Please wait a moment.",
        });
      }
      const planId = parsePlanId(payload);
      const mode = payload?.mode;
      if (
        !isObjectIdString(planId) ||
        (mode !== "viewing" && mode !== "editing")
      ) {
        return reply({
          ok: false,
          code: "INVALID_PAYLOAD",
          message: "A valid presence update is required.",
        });
      }

      const state = socket.data.plans.get(planId);
      const entry = planPresence.get(planId)?.get(socket.data.user.id);
      if (!state || !entry) {
        return reply({
          ok: false,
          code: "NOT_JOINED",
          message: "Join the floor plan before updating presence.",
        });
      }

      const wantsEditing = mode === "editing";
      const canEdit = roleCanEdit(entry.role);
      // Viewers can never advertise an editing presence, even if a modified
      // client sends an editing request.
      const editing = wantsEditing && canEdit;
      state.editing = editing;
      broadcastPresence(planId);

      return reply({
        ok: true,
        floorPlanId: planId,
        mode: editing ? "editing" : "viewing",
        restricted: wantsEditing && !canEdit,
      });
    });

    socket.on("disconnect", () => {
      if (!socket.data.plans) return;
      for (const planId of [...socket.data.plans.keys()]) {
        removeSocketFromPlan(socket, planId);
      }
    });
  });

  function handlePlanUpdated(payload) {
    const planId = String(payload?.floorPlanId ?? "");
    if (!planId) return;
    io.to(planRoom(planId)).emit("floorplan:updated", {
      floorPlanId: planId,
      revision: payload.revision,
      updatedAt: payload.updatedAt,
      updatedBy: payload.updatedBy ?? null,
      clientId: payload.clientId ?? null,
      floorPlan: payload.floorPlan,
    });
  }

  function handlePlanRestored(payload) {
    const planId = String(payload?.floorPlanId ?? "");
    if (!planId) return;
    io.to(planRoom(planId)).emit("floorplan:restored", {
      floorPlanId: planId,
      revision: payload.revision,
      restoredAt: payload.restoredAt,
      restoredBy: payload.restoredBy ?? null,
      version: payload.version ?? null,
      recoveryVersion: payload.recoveryVersion ?? null,
      recoverySnapshotCreated: Boolean(payload.recoverySnapshotCreated),
      clientId: payload.clientId ?? null,
      floorPlan: payload.floorPlan,
      unavailableCustomModels: payload.unavailableCustomModels ?? 0,
    });
  }

  function handlePlanVersion(payload) {
    const planId = String(payload?.floorPlanId ?? "");
    if (!planId) return;
    io.to(planRoom(planId)).emit("floorplan:versions-changed", {
      floorPlanId: planId,
      change: payload.change ?? "updated",
      actor: payload.actor ?? null,
      version: payload.version ?? null,
    });
  }

  function handlePlanDeleted(payload) {
    const planId = String(payload?.floorPlanId ?? "");
    if (!planId) return;
    io.to(planRoom(planId)).emit("floorplan:deleted", { floorPlanId: planId });
    clearPlanPresence(planId, { notifyLists: true });
    if (payload?.deletedBy) {
      io.to(userRoom(String(payload.deletedBy))).emit("floorplans:changed", {
        reason: "deleted",
      });
    }
  }

  function handlePlanCollaboration(payload) {
    const planId = String(payload?.floorPlanId ?? "");
    if (!planId) return;

    switch (payload.changeType) {
      case COLLABORATION_CHANGE_TYPES.INVITED: {
        const inviteeId = String(payload.inviteeId ?? "");
        if (inviteeId) {
          io.to(userRoom(inviteeId)).emit("invitations:changed", {
            reason: "new",
          });
        }
        io.to(planRoom(planId))
          .to(userRoom(String(payload.ownerId ?? "")))
          .emit("collaboration:changed", {
            floorPlanId: planId,
            change: "invited",
          });
        break;
      }
      case COLLABORATION_CHANGE_TYPES.INVITATION_REVOKED: {
        const inviteeId = String(payload.inviteeId ?? "");
        if (inviteeId) {
          io.to(userRoom(inviteeId)).emit("invitations:changed", {
            reason: "revoked",
          });
        }
        io.to(planRoom(planId))
          .to(userRoom(String(payload.ownerId ?? "")))
          .emit("collaboration:changed", {
            floorPlanId: planId,
            change: "invitation-revoked",
          });
        break;
      }
      case COLLABORATION_CHANGE_TYPES.INVITATION_ACCEPTED: {
        const userId = String(payload.userId ?? "");
        const ownerId = String(payload.ownerId ?? "");
        io.to(planRoom(planId))
          .to(userRoom(userId))
          .to(userRoom(ownerId))
          .emit("collaboration:changed", {
            floorPlanId: planId,
            change: "invitation-accepted",
          });
        if (userId) {
          io.to(userRoom(userId)).emit("floorplans:changed", {
            reason: "collaborator-joined",
          });
          io.to(userRoom(userId)).emit("invitations:changed", {
            reason: "accepted",
          });
        }
        if (ownerId) {
          io.to(userRoom(ownerId)).emit("floorplans:changed", {
            reason: "collaborator-joined",
          });
        }
        const entry = planPresence.get(planId)?.get(userId);
        if (entry && payload.role) {
          entry.role = payload.role;
          broadcastPresence(planId);
        }
        break;
      }
      case COLLABORATION_CHANGE_TYPES.INVITATION_DECLINED: {
        const userId = String(payload.userId ?? "");
        io.to(planRoom(planId))
          .to(userRoom(String(payload.ownerId ?? "")))
          .emit("collaboration:changed", {
            floorPlanId: planId,
            change: "invitation-declined",
          });
        if (userId) {
          io.to(userRoom(userId)).emit("invitations:changed", {
            reason: "declined",
          });
        }
        break;
      }
      case COLLABORATION_CHANGE_TYPES.ROLE_CHANGED: {
        const userId = String(payload.userId ?? "");
        const ownerId = String(payload.ownerId ?? "");
        if (userId && (payload.role === "editor" || payload.role === "viewer")) {
          updatePresenceRole(planId, userId, payload.role);
        }
        io.to(planRoom(planId))
          .to(userRoom(ownerId))
          .emit("collaboration:changed", {
            floorPlanId: planId,
            change: "role-changed",
            userId,
          });
        if (userId) {
          io.to(userRoom(userId)).emit("floorplan:access-changed", {
            floorPlanId: planId,
            change: "role-changed",
          });
          io.to(userRoom(userId))
            .to(userRoom(ownerId))
            .emit("floorplans:changed", { reason: "role-changed" });
        }
        break;
      }
      case COLLABORATION_CHANGE_TYPES.MEMBER_REMOVED: {
        const userId = String(payload.userId ?? "");
        const ownerId = String(payload.ownerId ?? "");
        if (userId) evictUserFromPlan(planId, userId, "removed");
        io.to(planRoom(planId))
          .to(userRoom(ownerId))
          .emit("collaboration:changed", {
            floorPlanId: planId,
            change: "member-removed",
          });
        if (userId) {
          io.to(userRoom(userId)).emit("floorplans:changed", {
            reason: "access-removed",
          });
        }
        break;
      }
      case COLLABORATION_CHANGE_TYPES.OWNERSHIP_TRANSFERRED: {
        const previousOwnerId = String(payload.previousOwnerId ?? "");
        const newOwnerId = String(payload.newOwnerId ?? "");
        if (previousOwnerId) {
          updatePresenceRole(planId, previousOwnerId, "editor");
        }
        if (newOwnerId) updatePresenceRole(planId, newOwnerId, "owner");
        const audience = io
          .to(planRoom(planId))
          .to(userRoom(previousOwnerId))
          .to(userRoom(newOwnerId));
        audience.emit("floorplan:access-changed", {
          floorPlanId: planId,
          change: "ownership-transferred",
        });
        audience.emit("collaboration:changed", {
          floorPlanId: planId,
          change: "ownership-transferred",
        });
        io.to(userRoom(previousOwnerId))
          .to(userRoom(newOwnerId))
          .emit("floorplans:changed", { reason: "ownership-transferred" });
        break;
      }
      default:
        break;
    }
  }

  const listeners = {
    [COLLABORATION_EVENTS.PLAN_UPDATED]: handlePlanUpdated,
    [COLLABORATION_EVENTS.PLAN_RESTORED]: handlePlanRestored,
    [COLLABORATION_EVENTS.PLAN_VERSION]: handlePlanVersion,
    [COLLABORATION_EVENTS.PLAN_DELETED]: handlePlanDeleted,
    [COLLABORATION_EVENTS.PLAN_COLLABORATION]: handlePlanCollaboration,
  };
  for (const [event, listener] of Object.entries(listeners)) {
    collaborationEvents.on(event, listener);
  }
  httpServer.once("close", () => {
    for (const [event, listener] of Object.entries(listeners)) {
      collaborationEvents.off(event, listener);
    }
  });

  return io;
}
