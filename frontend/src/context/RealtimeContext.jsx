import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { invitationsApi } from "../lib/api";
import {
  REALTIME_STATUS,
  connectRealtime,
  disconnectRealtime,
  getRealtimeSocket,
  getRealtimeStatus,
  subscribeRealtimeStatus,
} from "../lib/realtime";

const RealtimeContext = createContext(null);

export function RealtimeProvider({ children }) {
  const { status: authStatus } = useAuth();
  const authenticated = authStatus === "authenticated";

  const [connectionStatus, setConnectionStatus] = useState(() => getRealtimeStatus());
  const [invitations, setInvitations] = useState([]);
  const [invitationsLoading, setInvitationsLoading] = useState(false);
  const [invitationsError, setInvitationsError] = useState("");
  const [invitationsVersion, setInvitationsVersion] = useState(0);
  const [floorplansVersion, setFloorplansVersion] = useState(0);

  useEffect(() => subscribeRealtimeStatus(setConnectionStatus), []);

  const hasConnectedRef = useRef(false);
  useEffect(() => {
    if (!authenticated) {
      hasConnectedRef.current = false;
      return;
    }
    if (connectionStatus === REALTIME_STATUS.CONNECTED) {
      if (hasConnectedRef.current) {
        // Reconnected after a drop: catch up on anything missed.
        setInvitationsVersion((version) => version + 1);
        setFloorplansVersion((version) => version + 1);
      }
      hasConnectedRef.current = true;
    }
  }, [connectionStatus, authenticated]);

  useEffect(() => {
    if (!authenticated) {
      disconnectRealtime();
      setInvitations([]);
      setInvitationsError("");
      setInvitationsLoading(false);
      return undefined;
    }

    const socket = connectRealtime();
    const handleInvitationsChanged = () => {
      setInvitationsVersion((version) => version + 1);
    };
    const handleFloorplansChanged = () => {
      setFloorplansVersion((version) => version + 1);
    };
    const handleSessionExpired = () => {
      window.dispatchEvent(new CustomEvent("spacecraft:unauthorized"));
    };
    const handlePlanCollaboration = (payload) => {
      // Owner-side lists and badges can change after invites/removals/transfers.
      if (payload?.change === "ownership-transferred") {
        setFloorplansVersion((version) => version + 1);
      }
    };

    socket.on("invitations:changed", handleInvitationsChanged);
    socket.on("floorplans:changed", handleFloorplansChanged);
    socket.on("session:expired", handleSessionExpired);
    socket.on("collaboration:changed", handlePlanCollaboration);

    return () => {
      socket.off("invitations:changed", handleInvitationsChanged);
      socket.off("floorplans:changed", handleFloorplansChanged);
      socket.off("session:expired", handleSessionExpired);
      socket.off("collaboration:changed", handlePlanCollaboration);
    };
  }, [authenticated]);

  useEffect(() => {
    if (!authenticated) return undefined;
    let cancelled = false;
    setInvitationsLoading(true);
    setInvitationsError("");
    invitationsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        setInvitations(Array.isArray(data?.invitations) ? data.invitations : []);
        setInvitationsLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status !== 401) {
          setInvitationsError(
            error?.message || "We couldn't load your invitations just now.",
          );
        }
        setInvitationsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authenticated, invitationsVersion]);

  const refreshInvitations = useCallback(() => {
    setInvitationsVersion((version) => version + 1);
  }, []);

  const acceptInvitation = useCallback(async (invitationId) => {
    try {
      const data = await invitationsApi.accept(invitationId);
      setInvitations((current) => current.filter((entry) => entry.id !== invitationId));
      setInvitationsVersion((version) => version + 1);
      setFloorplansVersion((version) => version + 1);
      return data;
    } catch (error) {
      if ([404, 409, 410].includes(error?.status)) {
        setInvitationsVersion((version) => version + 1);
      }
      throw error;
    }
  }, []);

  const declineInvitation = useCallback(async (invitationId) => {
    try {
      const data = await invitationsApi.decline(invitationId);
      setInvitations((current) => current.filter((entry) => entry.id !== invitationId));
      setInvitationsVersion((version) => version + 1);
      return data;
    } catch (error) {
      if ([404, 409, 410].includes(error?.status)) {
        setInvitationsVersion((version) => version + 1);
      }
      throw error;
    }
  }, []);

  const socket = authenticated ? getRealtimeSocket() : null;

  const value = useMemo(
    () => ({
      socket,
      connectionStatus,
      invitations,
      invitationsCount: invitations.length,
      invitationsLoading,
      invitationsError,
      refreshInvitations,
      acceptInvitation,
      declineInvitation,
      floorplansVersion,
    }),
    [
      socket,
      connectionStatus,
      invitations,
      invitationsLoading,
      invitationsError,
      refreshInvitations,
      acceptInvitation,
      declineInvitation,
      floorplansVersion,
    ],
  );

  return <RealtimeContext.Provider value={value}>{children}</RealtimeContext.Provider>;
}

export function useRealtime() {
  const context = useContext(RealtimeContext);
  if (!context) {
    throw new Error("useRealtime must be used within a RealtimeProvider");
  }
  return context;
}
