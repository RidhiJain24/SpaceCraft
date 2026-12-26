import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useBlocker, useLocation, useNavigate, useParams } from "react-router-dom";
import { floorPlansApi, modelsApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { getClientId } from "../lib/realtime";
import DashboardNavbar from "../components/dashboard/DashboardNavbar";
import StudioFooter from "../components/layout/StudioFooter";
import Button from "../components/ui/Button";
import Eyebrow from "../components/ui/Eyebrow";
import Dialog from "../components/ui/Dialog";
import {
  ArrowLeftIcon,
  CloseIcon,
  CubeIcon,
  CursorIcon,
  HistoryIcon,
  LibraryIcon,
  PlusIcon,
  SaveIcon,
  ShareIcon,
  SlidersIcon,
  WallIcon,
} from "../components/ui/Icons";
import ConnectionStatusPill from "../components/collaboration/ConnectionStatusPill";
import InvitationsButton from "../components/collaboration/InvitationsButton";
import PresenceCluster from "../components/collaboration/PresenceCluster";
import RoleBadge from "../components/collaboration/RoleBadge";
import ShareDialog from "../components/collaboration/ShareDialog";
import VersionHistoryDialog from "../components/collaboration/VersionHistoryDialog";
import { usePlanRealtime } from "./usePlanRealtime";
import {
  PLAN_LIMITS,
  formatMeasurement,
  formatNumber,
  unitLabel,
  unitName,
} from "./constants";
import { buildPlanPayload, validateLocalPlan } from "./geometry";
import {
  addCatalogItemToRoom,
  addCustomItemToRoom,
  addVertexAtEdgeMidpoint,
  buildRoomFromDialog,
  convertPlanToUnit,
  createRoom,
  deleteConnection,
  deleteRoomFromPlan,
  draftPolygonFeedback,
  duplicateRoomInPlan,
  hydratePlan,
} from "./planUtils";
import FloorCanvas from "./FloorCanvas";
import RoomsPanel from "./RoomsPanel";
import SelectionInspector from "./SelectionInspector";
import LibraryPanel from "./LibraryPanel";
import CostPricingSettings from "./CostPricingSettings";
import CostPlanner from "./CostPlanner";
import AddRoomDialog from "./AddRoomDialog";
import { FP_BTN, FP_BTN_OUTLINE, InlineNote } from "./ui";

const Floor3D = lazy(() => import("./Floor3D"));

const AUTOSAVE_MS = 900;
const DESKTOP_QUERY = "(min-width: 1280px)";
const VIEW_MODES = [
  { id: "2d", label: "2D Plan" },
  { id: "3d-floor", label: "3D Floor" },
];

function isDesktopViewport() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_QUERY).matches;
}

class View3DBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    if (typeof console !== "undefined") {
      console.warn("Floor 3D view could not render.", error);
    }
  }

  componentDidUpdate(previousProps) {
    if (
      this.state.failed &&
      previousProps.resetKey !== this.props.resetKey
    ) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (this.state.failed) {
      return (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[#e9e0d2] px-6 text-center"
          role="alert"
          data-testid="floor-3d-boundary"
        >
          <div>
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.14em] text-terracotta">
              3D view unavailable
            </p>
            <p className="mt-2 max-w-md font-display text-[1.7rem] font-light leading-tight tracking-[-0.02em] text-charcoal">
              We couldn&rsquo;t render the floor in 3D on this device.
            </p>
            <p className="mt-2 text-[0.78rem] leading-relaxed text-taupe">
              Your plan is safe. Return to the 2D plan or try loading the 3D view again.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              data-testid="floor-3d-boundary-retry"
              className={FP_BTN}
              onClick={() => {
                this.setState({ failed: false });
                this.props.onRetry?.();
              }}
            >
              Try again
            </button>
            <button
              type="button"
              data-testid="floor-3d-return-2d"
              className={FP_BTN_OUTLINE}
              onClick={this.props.onReturnTo2D}
            >
              Back to 2D plan
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function FloorPlanWorkspace() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [plan, setPlan] = useState(null);
  const [nameDraft, setNameDraft] = useState("");
  const [access, setAccess] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [remoteUpdate, setRemoteUpdate] = useState(null);
  const [accessLost, setAccessLost] = useState(null);
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false);

  const [selectedRoomId, setSelectedRoomId] = useState(null);
  const [selectedItemId, setSelectedItemId] = useState(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState(null);
  const [selectedVertex, setSelectedVertex] = useState(null);

  const [tool, setTool] = useState("select");
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [viewMode, setViewMode] = useState("2d");
  const [cutaway, setCutaway] = useState(true);
  const [resetToken, setResetToken] = useState(0);

  const [leftTab, setLeftTab] = useState("rooms");
  const [rightTab, setRightTab] = useState("inspector");
  const [isDesktop, setIsDesktop] = useState(() => isDesktopViewport());
  const [leftDrawerOpen, setLeftDrawerOpen] = useState(false);
  const [rightDrawerOpen, setRightDrawerOpen] = useState(false);
  const [addRoomOpen, setAddRoomOpen] = useState(false);
  const [pendingRoomMeta, setPendingRoomMeta] = useState(null);

  const [notice, setNotice] = useState("");

  const [models, setModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState("");
  const [modelsToken, setModelsToken] = useState(0);

  const [rev, setRev] = useState(0);
  const [savedRev, setSavedRev] = useState(0);
  const [saveStatus, setSaveStatus] = useState("saved");
  const [saveError, setSaveError] = useState("");
  const [lastSavedAt, setLastSavedAt] = useState(null);
  const [exitBusy, setExitBusy] = useState(false);
  const [exitError, setExitError] = useState("");

  const planRef = useRef(null);
  const activeIdRef = useRef(id);
  const aliveRef = useRef(true);
  const revRef = useRef(0);
  const savedRevRef = useRef(0);
  const dirtyRef = useRef(false);
  const timerRef = useRef(null);
  const saveInFlightRef = useRef(false);
  const saveRequestIdRef = useRef(0);
  const pendingManualRef = useRef(false);
  const latestSaveErrorRef = useRef("");
  const saveNowRef = useRef(null);
  const nameEditingRef = useRef(false);
  const nameDraftRef = useRef("");
  const nameCancelRef = useRef(false);
  const replaceNameDraft = (value) => {
    nameDraftRef.current = value;
    setNameDraft(value);
  };
  const serverRevisionRef = useRef(0);
  const accessRef = useRef(null);
  const canEditRef = useRef(false);
  const conflictRef = useRef(null);
  const accessLostRef = useRef(null);
  const reloadInFlightRef = useRef(false);
  const refreshAccessRef = useRef(null);
  const reloadLatestRef = useRef(null);
  const savePromiseRef = useRef(null);

  const dirty = rev !== savedRev;
  const canEdit = Boolean(access?.canEdit);
  const isViewer = Boolean(access) && !canEdit;
  dirtyRef.current = dirty;
  canEditRef.current = canEdit;
  accessRef.current = access;
  conflictRef.current = conflict;
  accessLostRef.current = accessLost;

  useEffect(() => {
    aliveRef.current = true;
    return () => {
      aliveRef.current = false;
      activeIdRef.current = null;
      saveRequestIdRef.current += 1;
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    activeIdRef.current = id;
    saveRequestIdRef.current += 1;
    saveInFlightRef.current = false;
    pendingManualRef.current = false;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }

    setLoading(true);
    setLoadError("");
    setNotFound(false);
    setPlan(null);
    planRef.current = null;
    setSelectedRoomId(null);
    setSelectedItemId(null);
    setSelectedConnectionId(null);
    setSelectedVertex(null);
    setTool("select");
    setViewMode("2d");
    setCutaway(true);
    setResetToken(0);
    setLeftTab("rooms");
    setRightTab("inspector");
    setLeftDrawerOpen(false);
    setRightDrawerOpen(false);
    setAddRoomOpen(false);
    setPendingRoomMeta(null);
    setNotice("");
    setSaveError("");
    latestSaveErrorRef.current = "";
    setExitError("");
    setAccess(null);
    accessRef.current = null;
    setConflict(null);
    conflictRef.current = null;
    setRemoteUpdate(null);
    setAccessLost(null);
    accessLostRef.current = null;
    setReloading(false);
    setReloadError("");
    reloadInFlightRef.current = false;
    setShareOpen(false);
    setVersionHistoryOpen(false);
    serverRevisionRef.current = 0;

    floorPlansApi
      .get(id)
      .then((data) => {
        if (cancelled) return;
        const raw = data?.floorPlan;
        if (!raw) {
          const error = new Error("Floor plan not found.");
          error.status = 404;
          throw error;
        }
        const nextAccess = data?.access ?? {
          role: "viewer",
          canEdit: false,
          canManage: false,
          isOwner: false,
          isViewer: true,
        };
        accessRef.current = nextAccess;
        setAccess(nextAccess);
        serverRevisionRef.current = raw.revision ?? 0;
        const hydrated = hydratePlan(raw);
        const requestedRoomId =
          location.state?.selectedRoomId ??
          new URLSearchParams(location.search ?? "").get("room");
        const initialRoom = (hydrated.rooms ?? []).find(
          (room) => room.id === requestedRoomId,
        );
        planRef.current = hydrated;
        revRef.current = 0;
        savedRevRef.current = 0;
        setRev(0);
        setSavedRev(0);
        setPlan(hydrated);
        replaceNameDraft(hydrated.name ?? "");
        if (initialRoom) setSelectedRoomId(initialRoom.id);
        setSaveStatus("saved");
        setLastSavedAt(hydrated.updatedAt ?? null);
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status === 404 || error?.status === 400) {
          setNotFound(true);
        } else if (error?.status !== 401) {
          setLoadError(
            error?.message || "We couldn't open this floor plan just now. Please try again.",
          );
        }
        setLoading(false);
      });

    return () => {
      cancelled = true;
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [id, reloadToken]);

  useEffect(() => {
    let cancelled = false;
    setModelsLoading(true);
    setModelsError("");
    modelsApi
      .list()
      .then((data) => {
        if (cancelled) return;
        setModels(Array.isArray(data?.models) ? data.models : []);
        setModelsLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status !== 401) {
          setModelsError(error?.message || "We couldn't load your models just now.");
        }
        setModelsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [modelsToken]);

  useEffect(() => {
    if (!notice) return undefined;
    const timer = window.setTimeout(() => setNotice(""), 4600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    if (nameEditingRef.current) return;
    if (plan?.name !== undefined) replaceNameDraft(plan.name ?? "");
  }, [plan?.name]);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }
    const media = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (event) => {
      setIsDesktop(event.matches);
      if (event.matches) {
        setLeftDrawerOpen(false);
        setRightDrawerOpen(false);
      }
    };
    media.addEventListener?.("change", handleChange);
    return () => media.removeEventListener?.("change", handleChange);
  }, []);

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) =>
        dirtyRef.current &&
        (currentLocation.pathname !== nextLocation.pathname ||
          currentLocation.search !== nextLocation.search),
      [],
    ),
  );

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    setExitError("");
    setExitBusy(false);
  }, [blocker.state]);

  useEffect(() => {
    const handleBeforeUnload = (event) => {
      if (!dirtyRef.current) return;
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  const scheduleAutoSave = useCallback((delay = AUTOSAVE_MS) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      saveNowRef.current?.("auto");
    }, delay);
  }, []);

  const performSave = useCallback(
    async (mode = "auto") => {
      const current = planRef.current;
      const saveId = id;
      if (!current) return false;
      if (!canEditRef.current) {
        if (mode === "manual") {
          setNotice("You have view-only access to this floor plan.");
        }
        return false;
      }
      if (accessLostRef.current) return false;
      if (conflictRef.current) {
        const message =
          "This floor plan has a newer version. Reload the latest version before saving.";
        if (mode === "manual") setNotice(message);
        return false;
      }
      const validation = validateLocalPlan(current);
      if (!validation.valid) {
        const message =
          validation.errors[0]?.message ||
          "Fix the highlighted floor plan issue before saving.";
        latestSaveErrorRef.current = message;
        setSaveStatus("error");
        setSaveError(message);
        if (mode === "manual") setNotice(message);
        return false;
      }
      if (saveInFlightRef.current) {
        if (mode === "manual") pendingManualRef.current = true;
        return false;
      }
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      const reqId = ++saveRequestIdRef.current;
      saveInFlightRef.current = true;
      const revAtStart = revRef.current;
      setSaveStatus("saving");
      setSaveError("");
      latestSaveErrorRef.current = "";
      try {
        const payload = {
          ...buildPlanPayload(current),
          expectedRevision: serverRevisionRef.current,
        };
        const data = await floorPlansApi.update(saveId, payload, {
          headers: { "X-Client-Id": getClientId() },
        });
        if (
          reqId !== saveRequestIdRef.current ||
          activeIdRef.current !== saveId ||
          !aliveRef.current
        ) {
          return false;
        }
        savedRevRef.current = revAtStart;
        setSavedRev(revAtStart);
        const returned = data?.floorPlan;
        serverRevisionRef.current = returned?.revision ?? serverRevisionRef.current + 1;
        setLastSavedAt(returned?.updatedAt ?? new Date().toISOString());
        setRemoteUpdate(null);
        setConflict(null);
        conflictRef.current = null;
        if (returned && revRef.current === revAtStart && planRef.current === current) {
          const updatedPlan = {
            ...current,
            revision: returned.revision ?? serverRevisionRef.current,
            updatedAt: returned.updatedAt ?? current.updatedAt,
          };
          planRef.current = updatedPlan;
          setPlan(updatedPlan);
        }
        const manualPending = pendingManualRef.current;
        pendingManualRef.current = false;
        if (revRef.current === revAtStart) {
          setSaveStatus("saved");
          if (mode === "manual" || manualPending) setNotice("Floor plan saved.");
        } else {
          setSaveStatus("dirty");
          scheduleAutoSave(120);
        }
        return true;
      } catch (error) {
        if (
          reqId !== saveRequestIdRef.current ||
          activeIdRef.current !== saveId ||
          !aliveRef.current
        ) {
          return false;
        }
        pendingManualRef.current = false;
        if (error?.code === "REVISION_CONFLICT") {
          const info = error.conflict ?? {};
          const message =
            error.message ||
            "This floor plan was updated by someone else. Reload the latest version before saving.";
          const entry = {
            expectedRevision: info.expectedRevision ?? serverRevisionRef.current,
            currentRevision: info.currentRevision ?? null,
            updatedAt: info.updatedAt ?? null,
            updatedBy: info.updatedBy ?? null,
            message,
          };
          conflictRef.current = entry;
          setConflict(entry);
          setRemoteUpdate(null);
          latestSaveErrorRef.current = message;
          setSaveStatus("conflict");
          setSaveError(message);
          if (mode === "manual") setNotice(message);
          return false;
        }
        if (error?.code === "FLOOR_PLAN_NOT_FOUND" || error?.status === 404) {
          const lost = {
            reason: "deleted",
            title: "This floor plan is no longer available",
            message:
              error?.message ||
              "It may have been deleted by its owner. Return to your floor plans to continue.",
          };
          accessLostRef.current = lost;
          setAccessLost(lost);
          return false;
        }
        if (error?.code === "INSUFFICIENT_ROLE") {
          latestSaveErrorRef.current =
            error?.message || "Your access to this floor plan changed.";
          setSaveStatus("error");
          setSaveError(latestSaveErrorRef.current);
          if (mode === "manual") setNotice(latestSaveErrorRef.current);
          refreshAccessRef.current?.();
          return false;
        }
        const message =
          error?.message || "We couldn't save your changes just now. Please try again.";
        latestSaveErrorRef.current = message;
        setSaveStatus("error");
        setSaveError(message);
        if (mode === "manual") setNotice(message);
        return false;
      } finally {
        if (saveRequestIdRef.current === reqId) {
          saveInFlightRef.current = false;
        }
      }
    },
    [id, scheduleAutoSave],
  );

  const saveNow = useCallback(
    (mode = "auto") => {
      if (saveInFlightRef.current) {
        if (mode === "manual") pendingManualRef.current = true;
        return Promise.resolve(false);
      }
      const promise = performSave(mode);
      savePromiseRef.current = promise;
      const clear = () => {
        if (savePromiseRef.current === promise) savePromiseRef.current = null;
      };
      promise.then(clear, clear);
      return promise;
    },
    [performSave],
  );
  saveNowRef.current = saveNow;

  const commitPlan = useCallback(
    (candidate, options = {}) => {
      const current = planRef.current;
      if (!current || !candidate) return false;
      if (!canEditRef.current) {
        setNotice("You have view-only access to this floor plan. Ask the owner for Editor access to make changes.");
        return false;
      }
      if (accessLostRef.current) return false;
      if (conflictRef.current) {
        setNotice("Reload the latest version before making more changes to this floor plan.");
        return false;
      }
      const validation = validateLocalPlan(candidate);
      if (!validation.valid) {
        const message =
          validation.errors[0]?.message || "That change isn't valid on this floor plan.";
        setNotice(message);
        return false;
      }
      planRef.current = candidate;
      setPlan(candidate);
      const nextRev = revRef.current + 1;
      revRef.current = nextRev;
      setRev(nextRev);
      setSaveStatus("dirty");
      setSaveError("");
      const rooms = candidate.rooms ?? [];
      const connections = candidate.connections ?? [];

      if (options.keepVertex) {
        setSelectedRoomId(options.keepVertex.roomId);
        setSelectedVertex(options.keepVertex);
        setSelectedItemId(null);
        setSelectedConnectionId(null);
      } else {
        setSelectedRoomId((previous) =>
          previous && rooms.some((room) => room.id === previous) ? previous : null,
        );
        setSelectedItemId((previous) => {
          if (!previous) return null;
          return rooms.some((room) => (room.items ?? []).some((item) => item.id === previous))
            ? previous
            : null;
        });
        setSelectedConnectionId((previous) =>
          previous && connections.some((connection) => connection.id === previous)
            ? previous
            : null,
        );
        setSelectedVertex((previous) => {
          if (!previous) return null;
          const room = rooms.find((entry) => entry.id === previous.roomId);
          if (!room || previous.index < 0 || previous.index >= (room.polygon?.length ?? 0)) {
            return null;
          }
          return previous;
        });
      }
      scheduleAutoSave();
      return true;
    },
    [scheduleAutoSave],
  );

  const clearSelection = useCallback(() => {
    setSelectedRoomId(null);
    setSelectedItemId(null);
    setSelectedConnectionId(null);
    setSelectedVertex(null);
  }, []);

  const handleCanvasSelectRoom = useCallback((roomId) => {
    setSelectedRoomId(roomId ?? null);
    if (!roomId) return;
    setSelectedItemId(null);
    setSelectedConnectionId(null);
    setSelectedVertex(null);
  }, []);

  const handlePanelSelectRoom = useCallback((roomId) => {
    setSelectedRoomId(roomId ?? null);
    setSelectedItemId(null);
  }, []);

  const handleSelectItem = useCallback((itemId) => {
    if (!itemId) {
      setSelectedItemId(null);
      return;
    }
    const room = (planRef.current?.rooms ?? []).find((entry) =>
      (entry.items ?? []).some((item) => item.id === itemId),
    );
    if (room) setSelectedRoomId(room.id);
    setSelectedItemId(itemId);
    setSelectedConnectionId(null);
    setSelectedVertex(null);
  }, []);

  const handleSelectConnection = useCallback((connectionId) => {
    setSelectedConnectionId(connectionId ?? null);
    setSelectedVertex(null);
    if (connectionId) setSelectedItemId(null);
  }, []);

  const handleSelectVertex = useCallback((vertex) => {
    setSelectedVertex(vertex ?? null);
    if (vertex?.roomId) setSelectedRoomId(vertex.roomId);
    if (vertex) {
      setSelectedItemId(null);
      setSelectedConnectionId(null);
    }
  }, []);

  const handle3DSelectRoom = useCallback((roomId) => {
    setSelectedRoomId(roomId ?? null);
    setSelectedItemId(null);
    setSelectedConnectionId(null);
    setSelectedVertex(null);
  }, []);

  const handle3DSelectItem = useCallback((roomId, itemId) => {
    if (!itemId) {
      setSelectedItemId(null);
      return;
    }
    if (roomId) setSelectedRoomId(roomId);
    setSelectedItemId(itemId);
    setSelectedConnectionId(null);
    setSelectedVertex(null);
  }, []);

  const handle3DSelectOpening = useCallback((connectionId, roomId) => {
    if (!connectionId) {
      setSelectedConnectionId(null);
      return;
    }
    const connection = (planRef.current?.connections ?? []).find(
      (entry) => entry.id === connectionId,
    );
    setSelectedConnectionId(connectionId);
    setSelectedRoomId(roomId ?? connection?.fromRoomId ?? null);
    setSelectedItemId(null);
    setSelectedVertex(null);
  }, []);

  const handleDeleteConnection = useCallback(
    (connection) => {
      const current = planRef.current;
      if (!current || !connection?.id) return;
      if (commitPlan(deleteConnection(current, connection.id))) {
        setNotice("Opening removed.");
      }
    },
    [commitPlan],
  );

  const handleDuplicateRoom = useCallback(
    (roomId) => {
      const current = planRef.current;
      if (!current) return;
      const result = duplicateRoomInPlan(current, roomId);
      if (!result || result.error) {
        setNotice(result?.error || "This room can't be duplicated right now.");
        return;
      }
      const candidate = {
        ...current,
        rooms: [...(current.rooms ?? []), result.room],
      };
      if (commitPlan(candidate)) {
        setSelectedRoomId(result.room.id);
        setSelectedItemId(null);
        setSelectedConnectionId(null);
        setSelectedVertex(null);
        setNotice(`Duplicated as ${result.room.name}.`);
      }
    },
    [commitPlan],
  );

  const handleDeleteRoom = useCallback(
    (roomOrId) => {
      const current = planRef.current;
      const roomId = typeof roomOrId === "string" ? roomOrId : roomOrId?.id;
      if (!current || !roomId) return;
      const room = (current.rooms ?? []).find((entry) => entry.id === roomId);
      if (!room) return;
      const candidate = deleteRoomFromPlan(current, roomId);
      if (commitPlan(candidate)) {
        setNotice(`${room.name} removed.`);
      }
    },
    [commitPlan],
  );

  const handleUnitChange = useCallback(
    (nextUnit) => {
      const current = planRef.current;
      if (!current || current.unit === nextUnit) return;
      const candidate = convertPlanToUnit(current, nextUnit);
      if (commitPlan(candidate)) {
        setSelectedVertex(null);
        setNotice(
          `Measurements now in ${unitName(nextUnit)}. Stored rates and budgets are unchanged.`,
        );
      }
    },
    [commitPlan],
  );

  const handleAddVertex = useCallback(
    (roomId, edgeIndex) => {
      const current = planRef.current;
      const room = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      if (!current || !room) return;
      const nextRoom = addVertexAtEdgeMidpoint(room, edgeIndex);
      if (!nextRoom) {
        setNotice(
          `A room can have at most ${PLAN_LIMITS.maxVerticesPerRoom} corners.`,
        );
        return;
      }
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) => (entry.id === roomId ? nextRoom : entry)),
      };
      if (commitPlan(candidate)) {
        setSelectedVertex({ roomId, index: edgeIndex + 1 });
        setSelectedItemId(null);
        setSelectedConnectionId(null);
      }
    },
    [commitPlan],
  );

  const handleCreatePolygon = useCallback(
    (points) => {
      const current = planRef.current;
      if (!current) return false;
      const feedback = draftPolygonFeedback(points, current, current.rooms ?? []);
      if (!feedback.valid) {
        setNotice(feedback.message || "That room boundary isn't valid.");
        return false;
      }
      const rooms = current.rooms ?? [];
      if (rooms.length >= PLAN_LIMITS.maxRooms) {
        setNotice(`A floor plan can hold at most ${PLAN_LIMITS.maxRooms} rooms.`);
        return false;
      }
      const name = (pendingRoomMeta?.name || `Room ${rooms.length + 1}`).trim().slice(0, 80);
      const type = pendingRoomMeta?.type || "living";
      const room = createRoom({
        name,
        type,
        polygon: points,
        existingIds: rooms.map((entry) => entry.id),
      });
      if (!room) {
        setNotice("We couldn't build a room from those corners.");
        return false;
      }
      const candidate = { ...current, rooms: [...rooms, room] };
      const validation = validateLocalPlan(candidate);
      if (!validation.valid) {
        setNotice(validation.errors[0]?.message || "That room isn't valid there.");
        return false;
      }
      if (!commitPlan(candidate)) return false;
      setPendingRoomMeta(null);
      setTool("select");
      setSelectedRoomId(room.id);
      setSelectedItemId(null);
      setSelectedConnectionId(null);
      setSelectedVertex(null);
      setNotice(`${room.name} added.`);
      return true;
    },
    [commitPlan, pendingRoomMeta],
  );

  const handleCancelDrawing = useCallback(() => {
    setPendingRoomMeta(null);
    setTool("select");
  }, []);

  const handleAddRoomOpen = useCallback(() => {
    if (!canEditRef.current) {
      setNotice("You have view-only access to this floor plan.");
      return;
    }
    const rooms = planRef.current?.rooms ?? [];
    if (rooms.length >= PLAN_LIMITS.maxRooms) {
      setNotice(`A floor plan can hold at most ${PLAN_LIMITS.maxRooms} rooms.`);
      return;
    }
    setAddRoomOpen(true);
  }, []);

  const handleCreateRoom = useCallback(
    (options) => {
      const current = planRef.current;
      if (!current) return "The floor plan isn't ready yet.";
      const result = buildRoomFromDialog(current, options);
      if (!result || result.error) {
        return result?.error || "We couldn't place that room.";
      }
      const candidate = {
        ...current,
        rooms: [...(current.rooms ?? []), result.room],
      };
      const validation = validateLocalPlan(candidate);
      if (!validation.valid) {
        return validation.errors[0]?.message || "That room isn't valid there.";
      }
      if (!commitPlan(candidate)) return "That room isn't valid there.";
      setSelectedRoomId(result.room.id);
      setSelectedItemId(null);
      setSelectedConnectionId(null);
      setSelectedVertex(null);
      setAddRoomOpen(false);
      if (!isDesktop && typeof window !== "undefined") {
        // Keep the plan visible while still letting the new room be inspected.
        setLeftDrawerOpen(false);
        setRightDrawerOpen(false);
      }
      setNotice(`${result.room.name} added.`);
      return null;
    },
    [commitPlan, isDesktop],
  );

  const handleDrawCustom = useCallback(
    ({ name, type }) => {
      setPendingRoomMeta({ name, type });
      setAddRoomOpen(false);
      setViewMode("2d");
      setTool("draw");
      setSelectedItemId(null);
      setSelectedConnectionId(null);
      setSelectedVertex(null);
      setLeftDrawerOpen(false);
      setRightDrawerOpen(false);
      setNotice("Click the 2D floor to place corners. Press Enter or double-click to close.");
      return null;
    },
    [],
  );

  const handleAddBuiltin = useCallback(
    (type) => {
      const current = planRef.current;
      const room = (current?.rooms ?? []).find((entry) => entry.id === selectedRoomId);
      if (!current || !room) {
        setNotice("Select a room on the plan before placing furniture.");
        return;
      }
      const result = addCatalogItemToRoom(room, type, current.unit);
      if (!result || result.error) {
        setNotice(result?.error || "That object can't be placed here.");
        return;
      }
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === room.id
            ? { ...entry, items: [...(entry.items ?? []), result.item] }
            : entry,
        ),
      };
      if (commitPlan(candidate)) {
        setSelectedRoomId(room.id);
        setSelectedItemId(result.item.id);
        setSelectedConnectionId(null);
        setSelectedVertex(null);
        setNotice(`Placed in ${room.name}.`);
      }
    },
    [commitPlan, selectedRoomId],
  );

  const handleAddCustom = useCallback(
    (model) => {
      const current = planRef.current;
      const room = (current?.rooms ?? []).find((entry) => entry.id === selectedRoomId);
      if (!current || !room) {
        setNotice("Select a room on the plan before placing a model.");
        return;
      }
      const result = addCustomItemToRoom(room, model, current.unit);
      if (!result || result.error) {
        setNotice(result?.error || "That model can't be placed here.");
        return;
      }
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === room.id
            ? { ...entry, items: [...(entry.items ?? []), result.item] }
            : entry,
        ),
      };
      if (commitPlan(candidate)) {
        setSelectedRoomId(room.id);
        setSelectedItemId(result.item.id);
        setSelectedConnectionId(null);
        setSelectedVertex(null);
        setNotice(`${model?.name || "Model"} placed in ${room.name}.`);
      }
    },
    [commitPlan, selectedRoomId],
  );

  const handleViewMode = useCallback(
    (nextMode) => {
      if (nextMode !== "2d" && nextMode !== "3d-floor") return;
      if (nextMode === viewMode) return;
      if (tool === "draw") {
        setPendingRoomMeta(null);
        setTool("select");
      }
      setViewMode(nextMode);
    },
    [tool, viewMode],
  );

  const handleOpenRoomView = useCallback(
    async (roomId = null) => {
      const current = planRef.current;
      const rooms = current?.rooms ?? [];
      if (!current || rooms.length === 0) {
        setNotice("Add a room before opening the room view.");
        return;
      }
      const targetId =
        (roomId && rooms.some((room) => room.id === roomId) ? roomId : null) ??
        (selectedRoomId && rooms.some((room) => room.id === selectedRoomId)
          ? selectedRoomId
          : null) ??
        rooms[0].id;
      if (tool === "draw") {
        setPendingRoomMeta(null);
        setTool("select");
      }
      const hasUnsavedEdits = () => revRef.current !== savedRevRef.current;
      if (canEditRef.current && (hasUnsavedEdits() || saveInFlightRef.current)) {
        if (accessLostRef.current) return;
        if (conflictRef.current) {
          setNotice("Reload the latest version before opening Room View.");
          return;
        }
        // Room View loads the saved plan, so flush pending autosave first
        // rather than trapping the click behind the unsaved-changes dialog.
        if (saveInFlightRef.current && savePromiseRef.current) {
          await savePromiseRef.current;
        }
        for (let attempt = 0; attempt < 2 && hasUnsavedEdits(); attempt += 1) {
          const ok = await saveNow("auto");
          if (!ok) {
            if (!conflictRef.current && latestSaveErrorRef.current) {
              setNotice(latestSaveErrorRef.current);
            }
            return;
          }
        }
        if (hasUnsavedEdits()) {
          setNotice("Still saving your latest changes. Try Room View again in a moment.");
          return;
        }
        if (conflictRef.current || accessLostRef.current) return;
        // Let the route change through before React re-renders the derived
        // dirty flag; the server already holds this exact revision.
        dirtyRef.current = false;
      }
      navigate(`/floor-plans/${current.id}/rooms/${targetId}`);
    },
    [navigate, saveNow, selectedRoomId, tool],
  );

  const openLibrary = useCallback(() => {
    setLeftTab("library");
    if (!isDesktop) {
      setRightDrawerOpen(false);
      setLeftDrawerOpen(true);
    }
  }, [isDesktop]);

  const commitName = useCallback(() => {
    const current = planRef.current;
    if (!current) return;
    const resetToSaved = () => {
      const saved = current.name ?? "";
      nameDraftRef.current = saved;
      setNameDraft(saved);
    };
    if (nameCancelRef.current) {
      nameCancelRef.current = false;
      resetToSaved();
      return;
    }
    if (!canEditRef.current) {
      resetToSaved();
      return;
    }
    const raw = nameDraftRef.current ?? "";
    const next = raw.trim().slice(0, 80);
    if (!next) {
      resetToSaved();
      return;
    }
    if (next === current.name) {
      if (raw !== current.name) resetToSaved();
      return;
    }
    if (!commitPlan({ ...current, name: next })) {
      resetToSaved();
    }
  }, [commitPlan]);

  const handleStay = useCallback(() => {
    blocker.reset?.();
  }, [blocker]);

  const handleLeaveWithoutSaving = useCallback(() => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingManualRef.current = false;
    saveRequestIdRef.current += 1;
    saveInFlightRef.current = false;
    dirtyRef.current = false;
    savedRevRef.current = revRef.current;
    blocker.proceed?.();
  }, [blocker]);

  const handleSaveAndLeave = useCallback(async () => {
    if (exitBusy) return;
    setExitBusy(true);
    setExitError("");
    const ok = await saveNow("manual");
    setExitBusy(false);
    if (ok) {
      dirtyRef.current = false;
      blocker.proceed?.();
    } else {
      setExitError(latestSaveErrorRef.current || "We couldn't save your changes yet.");
    }
  }, [blocker, exitBusy, saveNow]);

  const pruneSelectionForPlan = useCallback((nextPlan) => {
    const rooms = nextPlan?.rooms ?? [];
    const connections = nextPlan?.connections ?? [];
    setSelectedRoomId((previous) =>
      previous && rooms.some((room) => room.id === previous) ? previous : null,
    );
    setSelectedItemId((previous) => {
      if (!previous) return null;
      return rooms.some((room) => (room.items ?? []).some((item) => item.id === previous))
        ? previous
        : null;
    });
    setSelectedConnectionId((previous) =>
      previous && connections.some((connection) => connection.id === previous)
        ? previous
        : null,
    );
    setSelectedVertex((previous) => {
      if (!previous) return null;
      const room = rooms.find((entry) => entry.id === previous.roomId);
      if (!room || previous.index < 0 || previous.index >= (room.polygon?.length ?? 0)) {
        return null;
      }
      return previous;
    });
  }, []);

  const reloadLatest = useCallback(async () => {
    if (reloadInFlightRef.current) return;
    const targetId = activeIdRef.current;
    if (!targetId) return;
    reloadInFlightRef.current = true;
    setReloading(true);
    setReloadError("");
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingManualRef.current = false;
    saveRequestIdRef.current += 1;
    saveInFlightRef.current = false;
    try {
      const data = await floorPlansApi.get(targetId);
      if (activeIdRef.current !== targetId || !aliveRef.current) return;
      const raw = data?.floorPlan;
      if (!raw) {
        const error = new Error("This floor plan is no longer available.");
        error.status = 404;
        throw error;
      }
      const hydrated = hydratePlan(raw);
      const nextAccess = data?.access;
      if (nextAccess) {
        accessRef.current = nextAccess;
        setAccess(nextAccess);
      }
      planRef.current = hydrated;
      revRef.current = 0;
      savedRevRef.current = 0;
      setRev(0);
      setSavedRev(0);
      serverRevisionRef.current = raw.revision ?? 0;
      conflictRef.current = null;
      setConflict(null);
      setRemoteUpdate(null);
      setPlan(hydrated);
      replaceNameDraft(hydrated.name ?? "");
      setSaveStatus("saved");
      setSaveError("");
      latestSaveErrorRef.current = "";
      setLastSavedAt(raw.updatedAt ?? null);
      pruneSelectionForPlan(hydrated);
      setNotice("Loaded the latest version of this floor plan.");
    } catch (error) {
      if (error?.status === 401 || activeIdRef.current !== targetId) return;
      if (error?.status === 403 || error?.status === 404) {
        const lost = {
          reason: "removed",
          title: "This floor plan is no longer available",
          message:
            error?.message ||
            "It may have been deleted or your access may have been removed. Return to your floor plans to continue.",
        };
        accessLostRef.current = lost;
        setAccessLost(lost);
        return;
      }
      setReloadError(
        error?.message || "We couldn't reload the latest version. Please try again.",
      );
    } finally {
      if (activeIdRef.current === targetId) {
        reloadInFlightRef.current = false;
        setReloading(false);
      }
    }
  }, [pruneSelectionForPlan]);

  reloadLatestRef.current = reloadLatest;

  const refreshAccess = useCallback(async () => {
    const targetId = activeIdRef.current;
    if (!targetId) return;
    try {
      const data = await floorPlansApi.get(targetId);
      if (activeIdRef.current !== targetId || !aliveRef.current) return;
      const nextAccess = data?.access;
      const previousRole = accessRef.current?.role ?? null;
      if (nextAccess) {
        accessRef.current = nextAccess;
        setAccess(nextAccess);
        if (previousRole && nextAccess.role !== previousRole) {
          setNotice(
            nextAccess.role === "viewer"
              ? "Your access changed to Viewer. This floor plan is now read-only."
              : nextAccess.role === "editor"
                ? "Your access changed to Editor. You can edit this floor plan."
                : "You are now the owner of this floor plan.",
          );
        }
      }
      const raw = data?.floorPlan;
      if (!raw) return;
      const clean = !dirtyRef.current && !saveInFlightRef.current && !conflictRef.current;
      if (clean) {
        const hydrated = hydratePlan(raw);
        planRef.current = hydrated;
        revRef.current = 0;
        savedRevRef.current = 0;
        setRev(0);
        setSavedRev(0);
        serverRevisionRef.current = raw.revision ?? 0;
        setPlan(hydrated);
        setSaveStatus("saved");
        setSaveError("");
        latestSaveErrorRef.current = "";
        setLastSavedAt(raw.updatedAt ?? null);
        setRemoteUpdate(null);
        pruneSelectionForPlan(hydrated);
      } else if (nextAccess && !nextAccess.canEdit) {
        if (timerRef.current) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        pendingManualRef.current = false;
        setRemoteUpdate({
          cause: "access",
          revision: raw.revision ?? null,
          updatedAt: raw.updatedAt ?? null,
          updatedBy: null,
        });
      }
    } catch (error) {
      if (error?.status === 401 || activeIdRef.current !== targetId) return;
      if (error?.status === 403 || error?.status === 404) {
        const lost = {
          reason: "removed",
          title: "You no longer have access to this floor plan",
          message:
            "The floor plan owner removed your access, or it was deleted. Return to your floor plans to continue.",
        };
        accessLostRef.current = lost;
        setAccessLost(lost);
      }
    }
  }, [pruneSelectionForPlan]);
  refreshAccessRef.current = refreshAccess;

  const applyRestoredPlan = useCallback(
    (raw, { revision, restoredAt, notice: nextNotice } = {}) => {
      if (!raw) return null;
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      pendingManualRef.current = false;
      saveRequestIdRef.current += 1;
      saveInFlightRef.current = false;
      const hydrated = hydratePlan(raw);
      planRef.current = hydrated;
      revRef.current = 0;
      savedRevRef.current = 0;
      setRev(0);
      setSavedRev(0);
      serverRevisionRef.current = revision ?? raw.revision ?? serverRevisionRef.current;
      conflictRef.current = null;
      setConflict(null);
      setRemoteUpdate(null);
      setPlan(hydrated);
      replaceNameDraft(hydrated.name ?? "");
      setSaveStatus("saved");
      setSaveError("");
      latestSaveErrorRef.current = "";
      setLastSavedAt(restoredAt ?? raw.updatedAt ?? new Date().toISOString());
      setReloadError("");
      pruneSelectionForPlan(hydrated);
      if (nextNotice) setNotice(nextNotice);
      return hydrated;
    },
    [pruneSelectionForPlan],
  );

  const handleVersionRestored = useCallback(
    (data) => {
      if (!data?.floorPlan) return;
      const versionNumber = data.restoredVersion?.versionNumber;
      const recoveryNumber = data.recoveryVersion?.versionNumber;
      const unavailable = data.unavailableCustomModels ?? 0;
      let message = versionNumber
        ? `Version ${versionNumber} restored.`
        : "Saved version restored.";
      if (recoveryNumber) {
        message += ` The previous state was preserved as version ${recoveryNumber}.`;
      }
      if (unavailable > 0) {
        message += ` ${unavailable} custom model ${
          unavailable === 1 ? "reference is" : "references are"
        } unavailable and shown as placeholders.`;
      }
      applyRestoredPlan(data.floorPlan, {
        revision: data.revision,
        restoredAt: data.restoredAt,
        notice: message,
      });
    },
    [applyRestoredPlan],
  );

  const handleRealtimeEvent = useCallback(
    (event, payload) => {
      if (event === "floorplan:joined") {
        // On first join this only seeds presence. After a reconnect the ack
        // carries the latest revision and role, so catch up on anything missed
        // while the socket was offline.
        if (!payload?.ok) return;
        const remoteRevision =
          typeof payload.revision === "number" ? payload.revision : null;
        const roleChanged = Boolean(
          payload.role &&
            accessRef.current?.role &&
            payload.role !== accessRef.current.role,
        );
        const stale =
          remoteRevision !== null &&
          remoteRevision !== serverRevisionRef.current;
        if (!roleChanged && !stale) return;
        const hasDraft =
          revRef.current !== savedRevRef.current || saveInFlightRef.current;
        if (!hasDraft && !conflictRef.current) {
          if (roleChanged) refreshAccessRef.current?.();
          else reloadLatestRef.current?.();
          return;
        }
        if (stale && !conflictRef.current) {
          if (payload.canEdit === false) {
            refreshAccessRef.current?.();
            return;
          }
          setRemoteUpdate({
            cause: "remote-edit",
            revision: remoteRevision,
            updatedAt: null,
            updatedBy: null,
          });
          setNotice(
            "Newer changes were saved while you were offline. Reload the latest version to sync.",
          );
        }
        if (roleChanged) refreshAccessRef.current?.();
        return;
      }

      if (event === "floorplan:restored") {
        if (!payload) return;
        if (String(payload.floorPlanId) !== String(activeIdRef.current)) return;
        const incomingClientId = payload.clientId ?? null;
        if (incomingClientId && incomingClientId === getClientId()) return;
        const restoredBy = payload.restoredBy?.name || "Someone";
        const versionNumber = payload.version?.versionNumber;
        const versionLabel = versionNumber ? `version ${versionNumber}` : "a saved version";
        const hasDraft =
          revRef.current !== savedRevRef.current ||
          saveInFlightRef.current ||
          Boolean(conflictRef.current);
        if (!hasDraft) {
          const raw = payload.floorPlan;
          if (!raw) {
            refreshAccessRef.current?.();
            return;
          }
          let message = `${restoredBy} restored ${versionLabel}.`;
          if (payload.recoveryVersion?.versionNumber) {
            message += ` Previous state preserved as version ${payload.recoveryVersion.versionNumber}.`;
          }
          if (payload.unavailableCustomModels > 0) {
            const count = payload.unavailableCustomModels;
            message += ` ${count} custom ${count === 1 ? "model is" : "models are"} unavailable and shown as placeholders.`;
          }
          applyRestoredPlan(raw, {
            revision: payload.revision ?? raw.revision,
            restoredAt: payload.restoredAt ?? raw.updatedAt,
            notice: message,
          });
        } else {
          if (timerRef.current) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
          }
          pendingManualRef.current = false;
          setRemoteUpdate({
            cause: "restored",
            revision: payload.revision ?? null,
            updatedAt: payload.restoredAt ?? null,
            updatedBy: payload.restoredBy ?? null,
            versionNumber: versionNumber ?? null,
            recoveryVersionNumber: payload.recoveryVersion?.versionNumber ?? null,
          });
          setNotice(`${restoredBy} restored ${versionLabel}. Reload the latest version to sync.`);
        }
        return;
      }

      if (event === "floorplan:updated") {
        if (!payload) return;
        if (String(payload.floorPlanId) !== String(activeIdRef.current)) return;
        const incomingClientId = payload.clientId ?? null;
        if (incomingClientId && incomingClientId === getClientId()) return;
        if (conflictRef.current) return;
        const updatedBy = payload.updatedBy?.name || "Someone";
        const hasDraft =
          revRef.current !== savedRevRef.current ||
          saveInFlightRef.current;
        if (!hasDraft) {
          const raw = payload.floorPlan;
          if (!raw) {
            refreshAccessRef.current?.();
            return;
          }
          const hydrated = hydratePlan(raw);
          planRef.current = hydrated;
          revRef.current = 0;
          savedRevRef.current = 0;
          setRev(0);
          setSavedRev(0);
          serverRevisionRef.current =
            payload.revision ?? raw.revision ?? serverRevisionRef.current;
          setPlan(hydrated);
          setSaveStatus("saved");
          setSaveError("");
          latestSaveErrorRef.current = "";
          setLastSavedAt(payload.updatedAt ?? raw.updatedAt ?? null);
          setRemoteUpdate(null);
          pruneSelectionForPlan(hydrated);
          setNotice(`${updatedBy} updated this floor plan.`);
        } else {
          setRemoteUpdate({
            cause: "remote-edit",
            revision: payload.revision ?? null,
            updatedAt: payload.updatedAt ?? null,
            updatedBy: payload.updatedBy ?? null,
          });
          setNotice(`${updatedBy} saved newer changes. Reload the latest version to sync.`);
        }
        return;
      }

      if (event === "floorplan:deleted") {
        if (String(payload?.floorPlanId ?? "") !== String(activeIdRef.current)) return;
        if (timerRef.current) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        pendingManualRef.current = false;
        saveRequestIdRef.current += 1;
        saveInFlightRef.current = false;
        const lost = {
          reason: "deleted",
          title: "This floor plan was deleted",
          message:
            "The floor plan owner deleted this floor plan, so it is no longer available. Return to your floor plans to continue.",
        };
        accessLostRef.current = lost;
        setAccessLost(lost);
        return;
      }

      if (event === "floorplan:access-changed") {
        refreshAccessRef.current?.();
        return;
      }

      if (event === "floorplan:access-revoked") {
        if (timerRef.current) {
          window.clearTimeout(timerRef.current);
          timerRef.current = null;
        }
        pendingManualRef.current = false;
        saveRequestIdRef.current += 1;
        saveInFlightRef.current = false;
        const lost = {
          reason: "removed",
          title: "Your access was removed",
          message:
            payload?.reason === "deleted"
              ? "This floor plan is no longer available."
              : "The floor plan owner removed your access to this floor plan. Return to your floor plans to continue.",
        };
        accessLostRef.current = lost;
        setAccessLost(lost);
        return;
      }

      if (event === "collaboration:changed") {
        if (payload?.change === "ownership-transferred") {
          refreshAccessRef.current?.();
        }
        return;
      }

      if (event === "floorplan:join-denied") {
        const lost = {
          reason: "denied",
          title: "You don't have access to this floor plan",
          message:
            payload?.message ||
            "Ask the floor plan owner for access, or return to your floor plans.",
        };
        accessLostRef.current = lost;
        setAccessLost(lost);
        return;
      }

      if (event === "floorplan:error") {
        if (payload?.code === "ACCESS_DENIED") {
          const lost = {
            reason: "denied",
            title: "You don't have access to this floor plan",
            message:
              payload?.message ||
              "Ask the floor plan owner for access, or return to your floor plans.",
          };
          accessLostRef.current = lost;
          setAccessLost(lost);
        }
      }
    },
    [applyRestoredPlan, pruneSelectionForPlan],
  );

  const { joined, joinError, presence } = usePlanRealtime({
    floorPlanId: id,
    enabled: Boolean(plan) && !loading && !notFound && !accessLost,
    presenceMode: dirty && canEdit ? "editing" : "viewing",
    onEvent: handleRealtimeEvent,
  });

  const selectedRoom =
    plan?.rooms?.find((room) => room.id === selectedRoomId) ?? null;

  const leftPanel = (showClose = false) => {
    if (!plan) return null;
    return (
      <div className="flex h-full min-h-0 flex-col bg-cream" data-testid="left-panel">
        <div className="flex shrink-0 items-center gap-2 border-b border-charcoal/8 bg-cream px-3 py-2.5">
          <div
            className="flex min-w-0 flex-1 rounded-xl bg-linen p-1"
            role="tablist"
            aria-label="Rooms and library"
          >
            {[
              ["rooms", "Rooms"],
              ["library", "Library"],
            ].map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={leftTab === tabId}
                data-testid={`panel-tab-${tabId}`}
                onClick={() => setLeftTab(tabId)}
                className={`h-9 flex-1 rounded-lg px-3 font-sans text-[0.78rem] font-semibold transition-all duration-200 ${
                  leftTab === tabId
                    ? "bg-cream text-charcoal shadow-[0_1px_2px_rgba(39,34,29,0.08)]"
                    : "text-taupe hover:text-charcoal"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {showClose && (
            <button
              type="button"
              data-testid="close-left-drawer"
              aria-label="Close rooms and library"
              onClick={() => setLeftDrawerOpen(false)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="editor-scroll min-h-0 flex-1 overflow-y-auto p-4">
          {leftTab === "rooms" ? (
            <RoomsPanel
              plan={plan}
              canEdit={canEdit}
              selectedRoomId={selectedRoomId}
              selectedConnectionId={selectedConnectionId}
              selectedVertex={selectedVertex}
              onSelectRoom={handlePanelSelectRoom}
              onSelectConnection={handleSelectConnection}
              onSelectVertex={handleSelectVertex}
              onCommitPlan={commitPlan}
              onAddRoom={handleAddRoomOpen}
              onDuplicateRoom={handleDuplicateRoom}
              onDeleteRoom={handleDeleteRoom}
              onUnitChange={handleUnitChange}
              onNotice={setNotice}
            />
          ) : (
            <LibraryPanel
              plan={plan}
              canEdit={canEdit}
              selectedRoom={selectedRoom}
              models={models}
              modelsLoading={modelsLoading}
              modelsError={modelsError}
              onRetryModels={() => setModelsToken((token) => token + 1)}
              onAddBuiltin={handleAddBuiltin}
              onAddCustom={handleAddCustom}
              onOpenModelsTab={() => setLeftDrawerOpen(false)}
            />
          )}
        </div>
      </div>
    );
  };

  const rightPanel = (showClose = false) => {
    if (!plan) return null;
    return (
      <div className="flex h-full min-h-0 flex-col bg-cream" data-testid="right-panel">
        <div className="flex shrink-0 items-center gap-2 border-b border-charcoal/8 bg-cream px-3 py-2.5">
          <div
            className="flex min-w-0 flex-1 rounded-xl bg-linen p-1"
            role="tablist"
            aria-label="Inspector and costs"
          >
            {[
              ["inspector", "Inspector"],
              ["cost", "Cost Planner"],
            ].map(([tabId, label]) => (
              <button
                key={tabId}
                type="button"
                role="tab"
                aria-selected={rightTab === tabId}
                data-testid={`panel-tab-${tabId}`}
                onClick={() => setRightTab(tabId)}
                className={`h-9 flex-1 rounded-lg px-3 font-sans text-[0.78rem] font-semibold transition-all duration-200 ${
                  rightTab === tabId
                    ? "bg-cream text-charcoal shadow-[0_1px_2px_rgba(39,34,29,0.08)]"
                    : "text-taupe hover:text-charcoal"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {showClose && (
            <button
              type="button"
              data-testid="close-right-drawer"
              aria-label="Close inspector and costs"
              onClick={() => setRightDrawerOpen(false)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="editor-scroll min-h-0 flex-1 overflow-y-auto p-4">
          {rightTab === "inspector" ? (
            <SelectionInspector
              plan={plan}
              canEdit={canEdit}
              selectedRoomId={selectedRoomId}
              selectedItemId={selectedItemId}
              selectedConnectionId={selectedConnectionId}
              onCommitPlan={commitPlan}
              onSelectRoom={handlePanelSelectRoom}
              onSelectItem={handleSelectItem}
              onSelectConnection={handleSelectConnection}
              onNotice={setNotice}
              onOpenLibrary={openLibrary}
              onDeleteConnection={handleDeleteConnection}
            />
          ) : (
            <div className="flex flex-col gap-7">
              <CostPlanner
                plan={plan}
                canEdit={canEdit}
                selectedRoomId={selectedRoomId}
                onCommitPlan={commitPlan}
                onNotice={setNotice}
              />
              <div className="border-t border-charcoal/10 pt-6">
                <CostPricingSettings
                  plan={plan}
                  canEdit={canEdit}
                  onCommitPlan={commitPlan}
                  onNotice={setNotice}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    );
  };

  if (loading || (!plan && !loadError && !notFound)) {
    return (
      <>
        <DashboardNavbar />
        <main
          id="main-content"
          className="min-h-[calc(100svh-4.5rem)] bg-ivory"
          aria-busy="true"
          data-testid="floor-plan-loading"
        >
          <div className="mx-auto max-w-[90rem] px-6 py-10 sm:px-8 lg:px-10">
            <div className="h-4 w-28 animate-pulse rounded-full bg-parchment" />
            <div className="mt-5 h-11 w-72 max-w-full animate-pulse rounded-xl bg-parchment" />
            <div className="mt-8 grid gap-4 lg:grid-cols-[18rem_1fr_20rem]">
              <div className="h-[28rem] animate-pulse rounded-2xl border border-charcoal/10 bg-parchment/60" />
              <div className="h-[28rem] animate-pulse rounded-2xl border border-charcoal/10 bg-parchment/40" />
              <div className="h-[28rem] animate-pulse rounded-2xl border border-charcoal/10 bg-parchment/60" />
            </div>
          </div>
        </main>
      </>
    );
  }

  if (notFound) {
    return (
      <>
        <a href="#main-content" className="skip-link">
          Skip to content
        </a>
        <DashboardNavbar />
        <main
          id="main-content"
          className="flex min-h-[calc(100svh-5rem)] flex-col items-center justify-center bg-ivory px-6 py-20 text-center"
          data-testid="floor-plan-not-found"
        >
          <Eyebrow>Floor plan unavailable</Eyebrow>
          <h1 className="mt-6 max-w-2xl font-display text-[clamp(2.4rem,6vw,4.4rem)] font-light leading-[0.98] tracking-[-0.04em] text-charcoal">
            This floor plan <span className="italic text-terracotta">isn&rsquo;t here.</span>
          </h1>
          <p className="mt-5 max-w-md text-[0.94rem] leading-[1.8] text-taupe">
            It may have been removed, or it belongs to another studio. Your saved floor plans
            are waiting back in the list.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              data-testid="floor-plan-back-to-list"
              onClick={() => navigate("/floor-plans")}
              className={FP_BTN}
            >
              Back to floor plans
            </button>
            <button
              type="button"
              onClick={() => navigate("/dashboard")}
              className={FP_BTN_OUTLINE}
            >
              Go to dashboard
            </button>
          </div>
        </main>
        <StudioFooter />
      </>
    );
  }

  if (loadError || !plan) {
    return (
      <>
        <DashboardNavbar />
        <main
          id="main-content"
          className="flex min-h-[calc(100svh-5rem)] flex-col items-center justify-center bg-ivory px-6 py-20 text-center"
          data-testid="floor-plan-load-error"
        >
          <Eyebrow>Studio connection</Eyebrow>
          <h1 className="mt-6 max-w-xl font-display text-[clamp(2.2rem,5vw,3.8rem)] font-light leading-[1] tracking-[-0.035em] text-charcoal">
            We couldn&rsquo;t open this floor plan.
          </h1>
          <p className="mt-5 max-w-md text-[0.94rem] leading-[1.8] text-taupe">
            {loadError || "Please try again in a moment."}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              data-testid="floor-plan-retry-load"
              onClick={() => setReloadToken((token) => token + 1)}
            >
              Try again
            </Button>
            <button
              type="button"
              onClick={() => navigate("/floor-plans")}
              className={FP_BTN_OUTLINE}
            >
              Back to floor plans
            </button>
          </div>
        </main>
        <StudioFooter />
      </>
    );
  }

  const rooms = plan.rooms ?? [];
  const saveStatusLabel =
    saveStatus === "saved"
      ? "Saved"
      : saveStatus === "saving"
        ? "Saving..."
        : saveStatus === "error"
          ? "Save failed"
          : "Unsaved changes";
  const handleSetTool = (nextTool) => {
    if (nextTool === "draw" && !canEditRef.current) {
      setNotice("You have view-only access to this floor plan.");
      return;
    }
    if (nextTool === "draw" && viewMode !== "2d") {
      setViewMode("2d");
    }
    if (nextTool !== "draw") setPendingRoomMeta(null);
    setTool(nextTool);
    setLeftDrawerOpen(false);
    setRightDrawerOpen(false);
    if (nextTool === "draw") {
      setNotice("Click corners on the 2D plan. Press Enter or double-click to close the room.");
    }
  };

  if (accessLost) {
    return (
      <>
        <DashboardNavbar />
        <main
          id="main-content"
          className="flex min-h-[calc(100svh-5rem)] flex-col items-center justify-center bg-ivory px-6 py-20 text-center"
          data-testid="floor-plan-access-blocked"
          data-reason={accessLost.reason ?? "removed"}
        >
          <Eyebrow>Access changed</Eyebrow>
          <h1 className="mt-6 max-w-2xl font-display text-[clamp(2.2rem,5vw,3.8rem)] font-light leading-[1.02] tracking-[-0.035em] text-charcoal">
            {accessLost.title}
          </h1>
          <p className="mt-5 max-w-md text-[0.94rem] leading-[1.8] text-taupe">
            {accessLost.message}
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Button
              data-testid="floor-plan-blocked-back"
              onClick={() => navigate("/floor-plans", { replace: true })}
            >
              Back to floor plans
            </Button>
          </div>
        </main>
        <StudioFooter />
      </>
    );
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <div
        className="flex h-dvh min-h-0 flex-col overflow-hidden bg-ivory"
        data-testid="floor-plan-workspace"
        data-floor-plan-id={plan.id}
        data-view-mode={viewMode}
        data-access-role={access?.role ?? "viewer"}
        data-can-edit={canEdit ? "true" : "false"}
      >
        <header
          className="flex min-h-[4rem] shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-charcoal/10 bg-cream px-3 py-2 sm:flex-nowrap sm:px-4"
          data-testid="workspace-topbar"
        >
          <button
            type="button"
            aria-label="Back to floor plans"
            title="Back to floor plans"
            data-testid="back-to-floor-plans"
            onClick={() => navigate("/floor-plans")}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-charcoal/12 bg-cream text-charcoal transition-colors hover:border-espresso hover:bg-espresso hover:text-ivory"
          >
            <ArrowLeftIcon className="h-4 w-4" />
          </button>

          <div className="min-w-0 flex-1 sm:max-w-[21rem]">
            {canEdit ? (
              <input
                type="text"
                data-testid="floor-plan-name-input"
                aria-label="Floor plan name"
                value={nameDraft}
                maxLength={80}
                autoComplete="off"
                onFocus={() => {
                  nameEditingRef.current = true;
                  nameCancelRef.current = false;
                }}
                onChange={(event) => {
                  nameCancelRef.current = false;
                  replaceNameDraft(event.target.value);
                }}
                onBlur={() => {
                  nameEditingRef.current = false;
                  commitName();
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
                  } else if (event.key === "Escape") {
                    event.preventDefault();
                    nameCancelRef.current = true;
                    replaceNameDraft(planRef.current?.name ?? "");
                    event.currentTarget.blur();
                  }
                }}
                className="h-8 w-full rounded-lg border border-transparent bg-transparent px-1.5 font-display text-[1.14rem] font-normal leading-tight tracking-[-0.02em] text-charcoal outline-none transition-all duration-200 hover:border-charcoal/10 focus:border-terracotta/35 focus:bg-ivory focus:ring-4 focus:ring-terracotta/10"
              />
            ) : (
              <div className="flex min-w-0 items-center gap-2 px-1.5">
                <h1
                  data-testid="floor-plan-name-display"
                  className="truncate font-display text-[1.14rem] font-normal leading-tight tracking-[-0.02em] text-charcoal"
                >
                  {plan.name}
                </h1>
                <span
                  data-testid="workspace-view-only-badge"
                  className="inline-flex shrink-0 items-center rounded-full border border-charcoal/15 bg-linen px-2 py-0.5 font-sans text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-taupe"
                >
                  View only
                </span>
              </div>
            )}
            <p
              className="mt-0.5 truncate px-1.5 font-sans text-[0.72rem] font-medium text-taupe"
              data-testid="floor-plan-meta"
            >
              {formatNumber(plan.width, 2)} &times; {formatNumber(plan.length, 2)}{" "}
              {unitLabel(plan.unit)} &middot; {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
            </p>
          </div>

          <div className="ms-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
            <RoleBadge role={access?.role ?? "viewer"} className="hidden sm:inline-flex" />
            <PresenceCluster
              presence={presence}
              currentUserId={user?.id}
              joined={joined}
              showCount={false}
              className="hidden md:flex"
            />
            <ConnectionStatusPill showLabel={false} className="sm:hidden" />
            <ConnectionStatusPill showLabel className="hidden sm:inline-flex" />
            <InvitationsButton compact />
            {plan && (
              <button
                type="button"
                data-testid="open-version-history"
                aria-label="Open version history"
                title="Version history"
                onClick={() => setVersionHistoryOpen(true)}
                className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-2.5`}
              >
                <HistoryIcon className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">History</span>
              </button>
            )}
            {plan && (
              <button
                type="button"
                data-testid="open-share-dialog"
                aria-label="Share and manage access"
                title="Share and manage access"
                onClick={() => setShareOpen(true)}
                className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-2.5`}
              >
                <ShareIcon className="h-3.5 w-3.5" />
                <span className="hidden lg:inline">Share</span>
              </button>
            )}
            {canEdit && (
              <>
                <span
                  data-testid="save-status"
                  data-status={saveStatus}
                  role="status"
                  className="flex h-8 shrink-0 items-center gap-1.5 rounded-full bg-linen px-2.5 font-sans text-[0.72rem] font-medium text-taupe"
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      saveStatus === "saved"
                        ? "bg-[#6f7a5d]"
                        : saveStatus === "error"
                          ? "bg-terracotta"
                          : "bg-[#b9893c]"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{saveStatusLabel}</span>
                </span>
                <button
                  type="button"
                  data-testid="save-floor-plan"
                  onClick={() => saveNow("manual")}
                  disabled={saveStatus === "saving" || Boolean(conflict)}
                  className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-3`}
                  aria-label={saveStatus === "saving" ? "Saving floor plan" : "Save floor plan"}
                >
                  <SaveIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">
                    {saveStatus === "saving" ? "Saving" : "Save"}
                  </span>
                </button>
              </>
            )}
          </div>
        </header>

        {joinError && (
          <div
            role="status"
            data-testid="realtime-join-error"
            className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[#b9893c]/30 bg-[#b9893c]/[0.08] px-3 py-2 sm:px-4"
          >
            <p className="min-w-0 flex-1 basis-56 text-[0.78rem] leading-snug text-charcoal">
              <span className="font-semibold">Live collaboration is limited.</span> {joinError}
            </p>
          </div>
        )}

        {conflict && (
          <div
            role="alert"
            data-testid="conflict-banner"
            data-current-revision={conflict.currentRevision ?? ""}
            className="flex shrink-0 flex-col gap-2 border-b border-[#b9893c]/35 bg-[#b9893c]/[0.1] px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:px-4"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[0.82rem] font-semibold leading-snug text-charcoal">
                A newer version of this floor plan was saved
                {conflict.updatedBy?.name ? ` by ${conflict.updatedBy.name}` : " by someone else"}.
              </p>
              <p className="mt-0.5 text-[0.76rem] leading-snug text-taupe">
                Your local changes weren&rsquo;t saved to avoid overwriting them. Reload the latest
                version to continue editing — reloading replaces unsaved edits on this page.
              </p>
              {reloadError && (
                <p
                  role="alert"
                  data-testid="reload-latest-error"
                  className="mt-1.5 text-[0.74rem] font-medium text-terracotta"
                >
                  {reloadError}
                </p>
              )}
            </div>
            <button
              type="button"
              data-testid="conflict-reload-latest"
              onClick={reloadLatest}
              disabled={reloading}
              className={`${FP_BTN} h-8 shrink-0 rounded-lg px-3.5`}
            >
              {reloading ? "Reloading…" : "Reload latest version"}
            </button>
          </div>
        )}

        {remoteUpdate && !conflict && (
          <div
            role="status"
            data-testid="remote-update-banner"
            data-cause={remoteUpdate.cause ?? "remote-edit"}
            className="flex shrink-0 flex-col gap-2 border-b border-terracotta/25 bg-terracotta/[0.07] px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:px-4"
          >
            <div className="min-w-0 flex-1">
              <p className="text-[0.82rem] font-semibold leading-snug text-charcoal">
                {remoteUpdate.cause === "access"
                  ? "Your access changed while you had unsaved edits."
                  : remoteUpdate.cause === "restored"
                    ? `${
                        remoteUpdate.updatedBy?.name || "Someone"
                      } restored ${
                        remoteUpdate.versionNumber
                          ? `version ${remoteUpdate.versionNumber}`
                          : "a saved version"
                      } while you had unsaved edits.`
                    : `${
                        remoteUpdate.updatedBy?.name
                          ? `${remoteUpdate.updatedBy.name} saved`
                          : "Someone saved"
                      } newer changes while you had unsaved edits.`}
              </p>
              <p className="mt-0.5 text-[0.76rem] leading-snug text-taupe">
                {remoteUpdate.cause === "restored"
                  ? "Reload the latest version to sync. Your unsaved local edits weren't overwritten and the previous server state was preserved in history. Reloading replaces unsaved edits on this page."
                  : "Reload the latest version to sync before saving. Reloading replaces unsaved edits on this page."}
              </p>
              {reloadError && (
                <p
                  role="alert"
                  data-testid="reload-latest-error"
                  className="mt-1.5 text-[0.74rem] font-medium text-terracotta"
                >
                  {reloadError}
                </p>
              )}
            </div>
            <button
              type="button"
              data-testid="remote-update-reload"
              onClick={reloadLatest}
              disabled={reloading}
              className={`${FP_BTN} h-8 shrink-0 rounded-lg px-3.5`}
            >
              {reloading ? "Reloading…" : "Reload latest version"}
            </button>
          </div>
        )}

        {saveStatus === "error" && saveError && (
          <div
            role="alert"
            data-testid="save-error-bar"
            className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-terracotta/25 bg-terracotta/[0.07] px-3 py-2 sm:px-4"
          >
            <p className="min-w-0 flex-1 basis-56 text-[0.78rem] leading-snug text-charcoal">
              <span className="font-semibold">Your latest changes aren&rsquo;t saved.</span>{" "}
              {saveError}
            </p>
            <button
              type="button"
              data-testid="retry-save"
              onClick={() => saveNow("manual")}
              className="shrink-0 rounded-lg border border-terracotta/40 bg-cream px-3 py-1.5 font-sans text-[0.74rem] font-semibold text-terracotta transition-colors hover:bg-terracotta hover:text-ivory"
            >
              Retry save
            </button>
          </div>
        )}

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {isDesktop && (
            <aside
              className="hidden w-[18.25rem] shrink-0 flex-col border-r border-charcoal/10 bg-cream xl:flex"
              aria-label="Rooms and library"
              data-testid="left-aside"
            >
              {leftPanel()}
            </aside>
          )}

          <main
            id="main-content"
            className="relative flex min-h-0 min-w-0 flex-1 flex-col"
            aria-label="Floor plan editor"
          >
            <div
              className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-charcoal/10 bg-cream px-3 py-2 sm:gap-2 sm:px-4"
              data-testid="workspace-toolbar"
            >
              {!isDesktop && (
                <button
                  type="button"
                  data-testid="open-left-panel"
                  aria-label="Open rooms and library"
                  onClick={() => {
                    setRightDrawerOpen(false);
                    setLeftDrawerOpen(true);
                  }}
                  className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-2.5`}
                >
                  <LibraryIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Rooms</span>
                </button>
              )}

              <div
                className="flex items-center gap-0.5 rounded-xl border border-charcoal/8 bg-linen p-0.5"
                role="group"
                aria-label="Floor plan tools"
              >
                {(canEdit
                  ? [
                      { id: "select", label: "Select" },
                      { id: "pan", label: "Pan" },
                      { id: "draw", label: "Draw" },
                    ]
                  : [
                      { id: "select", label: "Select" },
                      { id: "pan", label: "Pan" },
                    ]
                ).map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    data-testid={`tool-${entry.id}`}
                    aria-pressed={tool === entry.id}
                    onClick={() => handleSetTool(entry.id)}
                    className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.74rem] font-semibold transition-all duration-200 ${
                      tool === entry.id
                        ? "bg-espresso text-ivory shadow-[0_4px_10px_-6px_rgba(39,34,29,0.8)]"
                        : "text-taupe hover:bg-cream hover:text-charcoal"
                    }`}
                  >
                    {entry.id === "select" && <CursorIcon className="h-3.5 w-3.5" />}
                    {entry.id === "draw" && <WallIcon className="h-3.5 w-3.5" />}
                    <span>{entry.label}</span>
                  </button>
                ))}
              </div>

              {canEdit && (
                <>
                  <button
                    type="button"
                    data-testid="toggle-snap"
                    aria-pressed={snapEnabled}
                    onClick={() => setSnapEnabled((value) => !value)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-sans text-[0.74rem] font-semibold transition-colors ${
                      snapEnabled
                        ? "border-charcoal/20 bg-parchment text-charcoal"
                        : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/25 hover:text-charcoal"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${snapEnabled ? "bg-olive" : "bg-charcoal/25"}`}
                      aria-hidden="true"
                    />
                    Snap {snapEnabled ? "on" : "off"}
                  </button>

                  <button
                    type="button"
                    data-testid="toolbar-add-room"
                    onClick={handleAddRoomOpen}
                    className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-espresso bg-espresso px-3 font-sans text-[0.74rem] font-semibold text-ivory shadow-[0_6px_14px_-8px_rgba(47,40,34,0.8)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta"
                  >
                    <PlusIcon className="h-3.5 w-3.5" />
                    <span>Add room</span>
                  </button>
                </>
              )}

              <div
                className="ms-auto flex items-center gap-0.5 rounded-xl border border-charcoal/8 bg-linen p-0.5"
                role="group"
                aria-label="Plan view mode"
              >
                {VIEW_MODES.map((entry) => (
                  <button
                    key={entry.id}
                    type="button"
                    data-testid={`view-mode-${entry.id}`}
                    aria-pressed={viewMode === entry.id}
                    onClick={() => handleViewMode(entry.id)}
                    className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.74rem] font-semibold transition-all duration-200 ${
                      viewMode === entry.id
                        ? "bg-espresso text-ivory shadow-[0_4px_10px_-6px_rgba(39,34,29,0.8)]"
                        : "text-taupe hover:bg-cream hover:text-charcoal"
                    }`}
                  >
                    {entry.id === "2d" ? (
                      <WallIcon className="h-3.5 w-3.5" />
                    ) : (
                      <CubeIcon className="h-3.5 w-3.5" />
                    )}
                    <span className="hidden sm:inline">{entry.label}</span>
                    <span className="sm:hidden">{entry.id === "2d" ? "2D" : "3D"}</span>
                  </button>
                ))}
                <button
                  type="button"
                  data-testid="view-mode-3d-room"
                  title="Open the selected room in the editable Room View"
                  onClick={() => handleOpenRoomView(selectedRoomId)}
                  className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.74rem] font-semibold text-terracotta transition-colors hover:bg-cream hover:text-charcoal"
                >
                  <CubeIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Room View</span>
                  <span className="sm:hidden">Room</span>
                </button>
              </div>

              {!isDesktop && (
                <button
                  type="button"
                  data-testid="open-right-panel"
                  aria-label="Open inspector and cost planner"
                  onClick={() => {
                    setLeftDrawerOpen(false);
                    setRightDrawerOpen(true);
                  }}
                  className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-2.5`}
                >
                  <SlidersIcon className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Inspector</span>
                </button>
              )}

              {viewMode !== "2d" && (
                <div
                  className="flex w-full flex-wrap items-center gap-2 border-t border-charcoal/10 pt-2"
                  data-testid="view-3d-controls"
                >
                  <button
                    type="button"
                    data-testid="toggle-cutaway"
                    aria-pressed={cutaway}
                    onClick={() => setCutaway((value) => !value)}
                    className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-2.5`}
                  >
                    {cutaway ? "Cutaway on" : "Cutaway off"}
                  </button>
                  <button
                    type="button"
                    data-testid="reset-3d-view"
                    onClick={() => setResetToken((token) => token + 1)}
                    className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-2.5`}
                  >
                    Reset view
                  </button>
                  <span className="truncate font-sans text-[0.74rem] font-medium text-taupe">
                    Whole floor
                  </span>
                </div>
              )}
            </div>

            <div
              className="relative min-h-0 flex-1 overflow-hidden bg-[#e9e0d2]"
              data-testid="workspace-stage"
            >
              {viewMode === "2d" ? (
                <FloorCanvas
                  plan={plan}
                  readOnly={!canEdit}
                  tool={tool}
                  snapEnabled={snapEnabled}
                  selectedRoomId={selectedRoomId}
                  selectedItemId={selectedItemId}
                  selectedConnectionId={selectedConnectionId}
                  selectedVertex={selectedVertex}
                  onSelectRoom={handleCanvasSelectRoom}
                  onSelectItem={handleSelectItem}
                  onSelectConnection={handleSelectConnection}
                  onSelectVertex={handleSelectVertex}
                  onCommitPlan={commitPlan}
                  onAddVertex={handleAddVertex}
                  onCreatePolygon={handleCreatePolygon}
                  onCancelDrawing={handleCancelDrawing}
                  onNotice={setNotice}
                  drawingName={pendingRoomMeta?.name || "custom room"}
                />
              ) : (
                <View3DBoundary
                  resetKey={`${resetToken}:${viewMode}`}
                  onRetry={() => setResetToken((token) => token + 1)}
                  onReturnTo2D={() => setViewMode("2d")}
                >
                  <Suspense
                    fallback={
                      <div
                        data-testid="floor-3d-suspense"
                        className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#e9e0d2] px-6 text-center"
                      >
                        <span
                          className="h-6 w-6 animate-spin rounded-full border-2 border-charcoal/20 border-t-terracotta"
                          aria-hidden="true"
                        />
                        <p className="font-sans text-[0.72rem] font-medium text-taupe">
                          Preparing 3D floor view
                        </p>
                      </div>
                    }
                  >
                    <Floor3D
                      key={`3d-floor:${selectedRoomId ?? "none"}`}
                      plan={plan}
                      mode="floor"
                      roomId={null}
                      selectedRoomId={selectedRoomId}
                      selectedItemId={selectedItemId}
                      selectedConnectionId={selectedConnectionId}
                      cutaway={cutaway}
                      resetToken={resetToken}
                      onSelectRoom={handle3DSelectRoom}
                      onSelectItem={handle3DSelectItem}
                      onSelectOpening={handle3DSelectOpening}
                      onClearSelection={clearSelection}
                      onReady={() => {}}
                    />
                  </Suspense>
                </View3DBoundary>
              )}

              {notice && (
                <div
                  role="status"
                  data-testid="workspace-notice"
                  className="pointer-events-none absolute left-1/2 top-4 z-30 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full border border-ivory/15 bg-espresso/95 px-4 py-2.5 text-center font-sans text-[0.78rem] font-medium leading-snug text-ivory shadow-[0_18px_40px_-20px_rgba(36,33,29,0.6)] backdrop-blur-sm"
                >
                  {notice}
                </div>
              )}
            </div>
          </main>

          {isDesktop && (
            <aside
              className="hidden w-[21.5rem] shrink-0 flex-col border-l border-charcoal/10 bg-cream xl:flex"
              aria-label="Inspector and cost planner"
              data-testid="right-aside"
            >
              {rightPanel()}
            </aside>
          )}

          {!isDesktop && leftDrawerOpen && (
            <div
              className="absolute inset-0 z-40 flex"
              role="dialog"
              aria-modal="true"
              aria-label="Rooms and library"
              data-testid="left-drawer"
            >
              <button
                type="button"
                aria-label="Close rooms and library"
                onClick={() => setLeftDrawerOpen(false)}
                className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
              />
              <div className="editor-drawer-left relative z-10 flex h-full w-[min(23rem,92vw)] max-w-full flex-col border-r border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
                {leftPanel(true)}
              </div>
            </div>
          )}

          {!isDesktop && rightDrawerOpen && (
            <div
              className="absolute inset-0 z-40 flex justify-end"
              role="dialog"
              aria-modal="true"
              aria-label="Inspector and cost planner"
              data-testid="right-drawer"
            >
              <button
                type="button"
                aria-label="Close inspector and costs"
                onClick={() => setRightDrawerOpen(false)}
                className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
              />
              <div className="editor-drawer-right relative z-10 flex h-full w-[min(23.5rem,92vw)] max-w-full flex-col border-l border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
                {rightPanel(true)}
              </div>
            </div>
          )}
        </div>
      </div>

      {addRoomOpen && plan && canEdit && (
        <AddRoomDialog
          plan={plan}
          onClose={() => setAddRoomOpen(false)}
          onCreate={handleCreateRoom}
          onDrawCustom={handleDrawCustom}
        />
      )}

      {shareOpen && plan && (
        <ShareDialog
          key={plan.id}
          floorPlanId={plan.id}
          floorPlanName={plan.name}
          presence={presence}
          onClose={() => setShareOpen(false)}
          onAccessChanged={refreshAccess}
        />
      )}

      {versionHistoryOpen && plan && (
        <VersionHistoryDialog
          key={plan.id}
          floorPlanId={plan.id}
          floorPlanName={plan.name}
          canEdit={canEdit}
          hasUnsavedDraft={dirty || saveStatus === "saving"}
          expectedRevision={serverRevisionRef.current}
          getExpectedRevision={() => serverRevisionRef.current}
          onClose={() => setVersionHistoryOpen(false)}
          onRestored={handleVersionRestored}
          onReloadLatest={reloadLatest}
        />
      )}

      {blocker.state === "blocked" && (
        <Dialog
          onClose={handleStay}
          disableClose={exitBusy}
          labelledBy="unsaved-plan-title"
          dialogClassName="w-[calc(100%-1.5rem)] max-w-md"
          bodyClassName="relative p-6 sm:p-8"
        >
          <div data-testid="unsaved-plan-dialog">
            <Eyebrow>Unsaved changes</Eyebrow>
            <h2
              id="unsaved-plan-title"
              className="mt-4 pr-10 font-display text-[2rem] font-light leading-[1.04] tracking-[-0.03em] text-charcoal"
            >
              Save before leaving{" "}
              <span className="italic text-terracotta">{plan.name}</span>?
            </h2>
            <p className="mt-3 text-sm leading-[1.75] text-taupe">
              Your latest room, opening and cost changes haven&rsquo;t been saved to this floor
              plan yet.
            </p>
            {exitError && (
              <p
                role="alert"
                data-testid="unsaved-plan-error"
                className="mt-4 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-3.5 py-2.5 text-sm leading-relaxed text-charcoal"
              >
                {exitError}
              </p>
            )}
            <div className="mt-7 flex flex-col gap-3">
              <button
                type="button"
                data-testid="unsaved-save-exit"
                disabled={exitBusy}
                onClick={handleSaveAndLeave}
                className={`${FP_BTN} w-full disabled:opacity-50`}
              >
                {exitBusy ? "Saving..." : "Save and leave"}
              </button>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="unsaved-leave"
                  disabled={exitBusy}
                  onClick={handleLeaveWithoutSaving}
                  className={`${FP_BTN_OUTLINE} w-full disabled:opacity-50`}
                >
                  Leave without saving
                </button>
                <button
                  type="button"
                  data-testid="unsaved-stay"
                  disabled={exitBusy}
                  onClick={handleStay}
                  className={`${FP_BTN_OUTLINE} w-full disabled:opacity-50`}
                >
                  Stay here
                </button>
              </div>
            </div>
          </div>
        </Dialog>
      )}
    </>
  );
}

