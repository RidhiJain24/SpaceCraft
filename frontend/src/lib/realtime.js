import { io } from "socket.io-client";

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? "").replace(/\/+$/, "");

export const REALTIME_STATUS = Object.freeze({
  DISCONNECTED: "disconnected",
  CONNECTING: "connecting",
  CONNECTED: "connected",
  RECONNECTING: "reconnecting",
  OFFLINE: "offline",
});

let socket = null;
let status = REALTIME_STATUS.DISCONNECTED;
const statusListeners = new Set();

function setStatus(next) {
  if (status === next) return;
  status = next;
  for (const listener of statusListeners) {
    try {
      listener(status);
    } catch {
      // Listener failures must never break the shared connection.
    }
  }
}

export function getRealtimeStatus() {
  return status;
}

export function subscribeRealtimeStatus(listener) {
  if (typeof listener !== "function") return () => {};
  statusListeners.add(listener);
  listener(status);
  return () => {
    statusListeners.delete(listener);
  };
}

export function getRealtimeSocket() {
  if (socket) return socket;

  socket = io(API_BASE_URL || undefined, {
    path: "/socket.io",
    withCredentials: true,
    autoConnect: false,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 900,
    reconnectionDelayMax: 8000,
    randomizationFactor: 0.4,
    timeout: 12000,
  });

  socket.on("connect", () => {
    setStatus(REALTIME_STATUS.CONNECTED);
  });

  socket.on("disconnect", (reason) => {
    if (reason === "io client disconnect") {
      setStatus(REALTIME_STATUS.DISCONNECTED);
    } else {
      setStatus(REALTIME_STATUS.RECONNECTING);
    }
  });

  socket.on("connect_error", (error) => {
    const message = String(error?.message ?? "");
    if (message === "UNAUTHENTICATED" || message === "SESSION_INVALID") {
      setStatus(REALTIME_STATUS.OFFLINE);
      return;
    }
    setStatus(
      socket?.active ? REALTIME_STATUS.RECONNECTING : REALTIME_STATUS.OFFLINE,
    );
  });

  socket.io.on("reconnect_attempt", () => {
    if (status !== REALTIME_STATUS.CONNECTED) {
      setStatus(REALTIME_STATUS.RECONNECTING);
    }
  });
  socket.io.on("reconnect_error", () => {
    setStatus(REALTIME_STATUS.RECONNECTING);
  });
  socket.io.on("reconnect_failed", () => {
    setStatus(REALTIME_STATUS.OFFLINE);
  });

  return socket;
}

export function connectRealtime() {
  const instance = getRealtimeSocket();
  if (instance.connected) {
    setStatus(REALTIME_STATUS.CONNECTED);
    return instance;
  }
  if (!instance.active) {
    setStatus(REALTIME_STATUS.CONNECTING);
    instance.connect();
  }
  return instance;
}

export function disconnectRealtime() {
  if (socket) {
    socket.disconnect();
  }
  setStatus(REALTIME_STATUS.DISCONNECTED);
}

/**
 * Emits an event that expects an acknowledgement. Resolves with a structured
 * failure when the socket is offline or the acknowledgement times out.
 */
export function emitRealtime(event, payload, { timeout = 7000, socketRef = null } = {}) {
  const instance = socketRef ?? socket;
  return new Promise((resolve) => {
    if (!instance || !instance.connected) {
      resolve({
        ok: false,
        code: "DISCONNECTED",
        message: "Live collaboration is offline. Trying to reconnect…",
      });
      return;
    }

    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      resolve({
        ok: false,
        code: "TIMEOUT",
        message: "The collaboration service took too long to respond. Please try again.",
      });
    }, timeout);

    const done = (ack) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ack ?? { ok: false, code: "NO_ACK", message: "No response from the collaboration service." });
    };

    try {
      instance.emit(event, payload, done);
    } catch {
      done({ ok: false, code: "EMIT_FAILED", message: "Couldn't send that live update." });
    }
  });
}

let clientId = null;

/**
 * Stable-per-tab identifier sent with saves so the originating editor can
 * ignore its own broadcast and avoid overwriting newer local input.
 */
export function getClientId() {
  if (clientId) return clientId;
  let random = "";
  try {
    const bytes = new Uint8Array(12);
    window.crypto.getRandomValues(bytes);
    random = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  } catch {
    random = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
  }
  clientId = `c_${random}`.replace(/[^A-Za-z0-9_-]/g, "").slice(0, 48);
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(clientId)) {
    clientId = `c_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;
  }
  return clientId;
}
