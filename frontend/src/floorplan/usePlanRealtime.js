import { useEffect, useRef, useState } from "react";
import { useRealtime } from "../context/RealtimeContext";
import { emitRealtime, REALTIME_STATUS } from "../lib/realtime";

const FORWARDED_EVENTS = [
  "floorplan:updated",
  "floorplan:restored",
  "floorplan:versions-changed",
  "floorplan:deleted",
  "floorplan:access-changed",
  "floorplan:access-revoked",
  "collaboration:changed",
  "floorplan:error",
];

/**
 * Joins the authenticated Socket.IO room for one floor plan, tracks live
 * presence and forwards collaboration events to the active editor.
 */
export function usePlanRealtime({ floorPlanId, enabled = true, presenceMode = "viewing", onEvent }) {
  const { socket, connectionStatus } = useRealtime();
  const [joined, setJoined] = useState(false);
  const [joinError, setJoinError] = useState("");
  const [presence, setPresence] = useState([]);

  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;
  const planIdRef = useRef(floorPlanId);
  planIdRef.current = floorPlanId;
  const joinSeqRef = useRef(0);

  useEffect(() => {
    if (!socket || !enabled || !floorPlanId) {
      setJoined(false);
      setPresence([]);
      return undefined;
    }

    let cancelled = false;
    const seq = ++joinSeqRef.current;
    const targetId = floorPlanId;

    const join = async () => {
      if (!socket.connected) return;
      const ack = await emitRealtime(
        "floorplan:join",
        { floorPlanId: targetId },
        { socketRef: socket },
      );
      if (cancelled || seq !== joinSeqRef.current || String(planIdRef.current) !== String(targetId)) {
        return;
      }
      if (!ack?.ok) {
        setJoined(false);
        setPresence([]);
        const message = ack?.message || "Live collaboration couldn't join this floor plan.";
        setJoinError(message);
        if (ack?.code === "ACCESS_DENIED" || ack?.code === "INVALID_PAYLOAD") {
          onEventRef.current?.("floorplan:join-denied", {
            floorPlanId: targetId,
            code: ack.code,
            message,
          });
        } else {
          onEventRef.current?.("floorplan:join-failed", {
            floorPlanId: targetId,
            code: ack?.code ?? null,
            message,
          });
        }
        return;
      }
      setJoined(true);
      setJoinError("");
      if (Array.isArray(ack.presence)) setPresence(ack.presence);
      onEventRef.current?.("floorplan:joined", ack);
    };

    const handleConnect = () => {
      setJoinError("");
      join();
    };
    const handleDisconnect = () => {
      if (cancelled) return;
      setJoined(false);
      setPresence([]);
    };

    if (socket.connected) {
      join();
    } else {
      setJoined(false);
    }
    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);

    return () => {
      cancelled = true;
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      if (socket.connected) {
        emitRealtime("floorplan:leave", { floorPlanId: targetId }, { socketRef: socket, timeout: 1800 });
      }
      setJoined(false);
    };
  }, [socket, enabled, floorPlanId]);

  useEffect(() => {
    if (!socket) return undefined;

    const matches = (payload) =>
      String(payload?.floorPlanId ?? "") === String(planIdRef.current ?? "");

    const handlePresence = (payload) => {
      if (!matches(payload)) return;
      if (Array.isArray(payload?.presence)) setPresence(payload.presence);
    };

    const handlers = {
      "presence:update": handlePresence,
    };
    for (const eventName of FORWARDED_EVENTS) {
      handlers[eventName] = (payload) => {
        if (eventName !== "floorplan:error" && !matches(payload)) return;
        if (eventName === "floorplan:error" && payload?.floorPlanId && !matches(payload)) return;
        if (eventName === "floorplan:deleted" || eventName === "floorplan:access-revoked") {
          setJoined(false);
          setPresence([]);
        }
        onEventRef.current?.(eventName, payload);
      };
    }

    for (const [eventName, handler] of Object.entries(handlers)) {
      socket.on(eventName, handler);
    }
    return () => {
      for (const [eventName, handler] of Object.entries(handlers)) {
        socket.off(eventName, handler);
      }
    };
  }, [socket]);

  const editing = presenceMode === "editing";
  useEffect(() => {
    if (!socket || !joined || !floorPlanId) return undefined;
    let cancelled = false;
    emitRealtime(
      "floorplan:presence",
      { floorPlanId, mode: editing ? "editing" : "viewing" },
      { socketRef: socket, timeout: 5000 },
    ).then((ack) => {
      if (cancelled) return;
      if (ack?.ok && ack.restricted) {
        onEventRef.current?.("floorplan:presence-restricted", ack);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [socket, joined, floorPlanId, editing]);

  return {
    joined,
    joinError,
    presence,
    connected: connectionStatus === REALTIME_STATUS.CONNECTED,
  };
}
