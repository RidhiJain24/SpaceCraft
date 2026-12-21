import {
  Component,
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import { floorPlansApi, modelsApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { getClientId } from "../lib/realtime";
import EditorTopbar from "../editor/components/EditorTopbar";
import LayersPanel from "../editor/components/LayersPanel";
import {
  finalizeItemLabel,
  moveLayer,
  setItemLabelDraft,
  toggleItemFlag,
} from "../editor/layerUtils";
import { CloseIcon, CursorIcon, HistoryIcon, ShareIcon } from "../components/ui/Icons";
import Dialog from "../components/ui/Dialog";
import ConnectionStatusPill from "../components/collaboration/ConnectionStatusPill";
import InvitationsButton from "../components/collaboration/InvitationsButton";
import PresenceCluster from "../components/collaboration/PresenceCluster";
import RoleBadge from "../components/collaboration/RoleBadge";
import ShareDialog from "../components/collaboration/ShareDialog";
import VersionHistoryDialog from "../components/collaboration/VersionHistoryDialog";
import { usePlanRealtime } from "./usePlanRealtime";
import {
  DEFAULT_MATERIALS,
  MATERIAL_CATEGORIES,
  MATERIAL_CATEGORY_LABELS,
  PLAN_LIMITS,
  ROOM_TYPES,
  ROOM_TYPE_LABELS,
  formatNumber,
  unitLabel,
} from "./constants";
import {
  buildPlanPayload,
  polygonArea,
  validateLocalPlan,
} from "./geometry";
import {
  addCatalogItemToRoom,
  addCustomItemToRoom,
  deleteConnection,
  duplicateItemInRoom,
  hydratePlan,
  resizeRoomInPlan,
} from "./planUtils";
import LibraryPanel from "./LibraryPanel";
import SelectionInspector from "./SelectionInspector";
import PlanRoomCanvas from "./PlanRoomCanvas";
import {
  CommitInput,
  FP_BTN,
  FP_BTN_OUTLINE,
  FP_LABEL,
  FP_SELECT,
  InlineNote,
  NumberField,
  PanelHeading,
  SubHeading,
} from "./ui";

const Floor3D = lazy(() => import("./Floor3D"));

const AUTOSAVE_MS = 900;
const DESKTOP_QUERY = "(min-width: 1280px)";

function isDesktopViewport() {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
    return true;
  }
  return window.matchMedia(DESKTOP_QUERY).matches;
}

class Room3DBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    if (typeof console !== "undefined") {
      console.warn("Room 3D view could not render.", error);
    }
  }

  componentDidUpdate(previousProps) {
    if (this.state.failed && previousProps.resetKey !== this.props.resetKey) {
      this.setState({ failed: false });
    }
  }

  render() {
    if (this.state.failed) {
      return (
        <div
          className="flex h-full w-full flex-col items-center justify-center gap-5 bg-[#e9e0d2] px-6 text-center"
          role="alert"
          data-testid="room-3d-boundary"
        >
          <div className="max-w-md rounded-2xl border border-charcoal/10 bg-cream/95 px-6 py-7 shadow-[0_24px_60px_-36px_rgba(36,33,29,0.5)]">
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              3D view unavailable
            </p>
            <p className="mt-2 font-display text-[1.7rem] font-light leading-tight tracking-[-0.02em] text-charcoal">
              We couldn&rsquo;t render this room in 3D on this device.
            </p>
            <p className="mt-2 text-[0.82rem] leading-relaxed text-taupe">
              Your plan is safe. Return to the 2D room view or try loading the 3D preview again.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                data-testid="room-3d-boundary-retry"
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
                data-testid="room-3d-return-2d"
                className={FP_BTN_OUTLINE}
                onClick={this.props.onReturnTo2D}
              >
                Back to 2D room
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const FINISH_FIELDS = {
  flooring: "flooringMaterialId",
  wall: "wallMaterialId",
  ceiling: "ceilingMaterialId",
};

function RoomPropertiesPanel({
  plan,
  room,
  canEdit = true,
  onPatchRoom,
  onResizeRoom,
  onOpenLibrary,
}) {
  const unit = plan.unit ?? "m";
  const materials = plan.pricing?.materials ?? [];
  const items = room.items ?? [];
  const minEdge = PLAN_LIMITS.minRoomEdge[unit] ?? PLAN_LIMITS.minRoomEdge.m;
  const area = room.area ?? polygonArea(room.polygon ?? []);
  const cornerCount = room.polygon?.length ?? 0;

  return (
    <div
      className="flex flex-col gap-5"
      data-testid="room-properties-panel"
      data-can-edit={canEdit ? "true" : "false"}
    >
      <PanelHeading
        eyebrow="Room properties"
        title={room.name}
        action={
          <span
            data-testid="room-property-count"
            className="shrink-0 rounded-full border border-charcoal/10 bg-linen px-2.5 py-1 font-sans text-[0.68rem] font-semibold text-taupe"
          >
            {items.length} {items.length === 1 ? "object" : "objects"}
          </span>
        }
      />

      {!canEdit && (
        <InlineNote testId="room-properties-view-only-note">
          View only — room name, type, dimensions and finishes can&rsquo;t be changed with your
          current access.
        </InlineNote>
      )}

      <dl className="grid grid-cols-2 gap-2.5">
        {[
          ["Type", ROOM_TYPE_LABELS[room.type] ?? room.type],
          [
            "Dimensions",
            `${formatNumber(room.width)} \u00d7 ${formatNumber(room.length)} ${unitLabel(unit)}`,
          ],
          ["Floor area", `${formatNumber(area, 1)} ${unitLabel(unit)}\u00b2`],
          ["Boundary", `${cornerCount} corners`],
        ].map(([label, value]) => (
          <div key={label} className="min-w-0 rounded-xl border border-charcoal/8 bg-linen/70 p-3">
            <dt className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-taupe">
              {label}
            </dt>
            <dd className="mt-1.5 truncate font-display text-[1.05rem] leading-tight text-charcoal">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <CommitInput
        id="room-name"
        testId="room-name-input"
        label="Room name"
        value={room.name}
        maxLength={80}
        disabled={!canEdit}
        onCommit={(next) => onPatchRoom({ name: next.slice(0, 80) })}
      />

      <label className="block" htmlFor="room-type">
        <span className={FP_LABEL}>Room type</span>
        <select
          id="room-type"
          data-testid="room-type-select"
          disabled={!canEdit}
          className={`${FP_SELECT} mt-1.5`}
          value={room.type}
          onChange={(event) => onPatchRoom({ type: event.target.value })}
        >
          {ROOM_TYPES.map((entry) => (
            <option key={entry.id} value={entry.id}>
              {entry.label}
            </option>
          ))}
        </select>
      </label>

      <div>
        <SubHeading>Dimensions</SubHeading>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            id="room-width"
            testId="room-width-input"
            label={`Width (${unitLabel(unit)})`}
            value={room.width}
            min={minEdge}
            max={plan.width}
            disabled={!canEdit}
            onCommit={(value) => onResizeRoom(value, room.length)}
          />
          <NumberField
            id="room-length"
            testId="room-length-input"
            label={`Depth (${unitLabel(unit)})`}
            value={room.length}
            min={minEdge}
            max={plan.length}
            disabled={!canEdit}
            onCommit={(value) => onResizeRoom(room.width, value)}
          />
        </div>
        <p className="mt-2 text-[0.68rem] leading-relaxed text-taupe">
          Changes scale this room&rsquo;s boundary while keeping its shape. Objects and openings
          must still fit inside it.
        </p>
      </div>

      <div>
        <SubHeading>Finishes</SubHeading>
        <div className="mt-3 flex flex-col gap-3">
          {MATERIAL_CATEGORIES.map((category) => {
            const field = FINISH_FIELDS[category];
            let options = materials.filter((material) => material.category === category);
            if (options.length === 0) {
              options = DEFAULT_MATERIALS.filter((material) => material.category === category);
            }
            const selectedValue = room[field] ?? "";
            if (selectedValue && !options.some((material) => material.id === selectedValue)) {
              const fallback = [...materials, ...DEFAULT_MATERIALS].find(
                (material) => material.id === selectedValue,
              );
              options = [
                {
                  id: selectedValue,
                  name: fallback?.name ?? selectedValue,
                },
                ...options,
              ];
            }
            return (
              <label key={category} className="block" htmlFor={`room-finish-${category}`}>
                <span className={FP_LABEL}>{MATERIAL_CATEGORY_LABELS[category]}</span>
                <select
                  id={`room-finish-${category}`}
                  data-testid={`room-finish-${category}`}
                  disabled={!canEdit}
                  className={`${FP_SELECT} mt-1.5`}
                  value={selectedValue}
                  onChange={(event) => onPatchRoom({ [field]: event.target.value })}
                >
                  {options.map((material) => (
                    <option key={material.id} value={material.id}>
                      {material.name}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        className={`${FP_BTN_OUTLINE} w-full`}
        onClick={onOpenLibrary}
      >
        Browse furniture &amp; My Models
      </button>

      <InlineNote>
        Room edits belong to the complete floor plan, so they appear here, in the Room View 3D
        preview and in the full-floor 3D view.
      </InlineNote>
    </div>
  );
}

export default function PlanRoomEditor() {
  const { id, roomId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [notFound, setNotFound] = useState(false);
  const [reloadToken, setReloadToken] = useState(0);
  const [plan, setPlan] = useState(null);
  const [access, setAccess] = useState(null);
  const [conflict, setConflict] = useState(null);
  const [remoteUpdate, setRemoteUpdate] = useState(null);
  const [accessLost, setAccessLost] = useState(null);
  const [reloading, setReloading] = useState(false);
  const [reloadError, setReloadError] = useState("");
  const [shareOpen, setShareOpen] = useState(false);
  const [versionHistoryOpen, setVersionHistoryOpen] = useState(false);

  const [selectedItemId, setSelectedItemId] = useState(null);
  const [selectedConnectionId, setSelectedConnectionId] = useState(null);

  const [tool, setTool] = useState("select");
  const [snapEnabled, setSnapEnabled] = useState(true);
  const [viewMode, setViewMode] = useState("2d");
  const [cutaway, setCutaway] = useState(true);
  const [resetToken, setResetToken] = useState(0);

  const [libraryOpen, setLibraryOpen] = useState(false);
  const [layersOpen, setLayersOpen] = useState(false);
  const [propertiesOpen, setPropertiesOpen] = useState(false);

  const [notice, setNotice] = useState("");

  const [models, setModels] = useState([]);
  const [modelsLoading, setModelsLoading] = useState(true);
  const [modelsError, setModelsError] = useState("");
  const [modelsToken, setModelsToken] = useState(0);

  const [rev, setRev] = useState(0);
  const [savedRev, setSavedRev] = useState(0);
  const [saveStatus, setSaveStatus] = useState("saved");
  const [saveError, setSaveError] = useState("");
  const [exitBusy, setExitBusy] = useState(false);
  const [exitError, setExitError] = useState("");
  const [, setHistoryVersion] = useState(0);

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
  const pastRef = useRef([]);
  const futureRef = useRef([]);
  const serverRevisionRef = useRef(0);
  const accessRef = useRef(null);
  const canEditRef = useRef(false);
  const conflictRef = useRef(null);
  const accessLostRef = useRef(null);
  const reloadInFlightRef = useRef(false);
  const refreshAccessRef = useRef(null);
  const reloadLatestRef = useRef(null);

  const dirty = rev !== savedRev;
  const canEdit = Boolean(access?.canEdit);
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
    setSelectedItemId(null);
    setSelectedConnectionId(null);
    setTool("select");
    setSnapEnabled(true);
    setViewMode("2d");
    setCutaway(true);
    setResetToken(0);
    setLibraryOpen(false);
    setLayersOpen(false);
    setPropertiesOpen(false);
    setNotice("");
    setSaveError("");
    setSaveStatus("saved");
    latestSaveErrorRef.current = "";
    setExitError("");
    setExitBusy(false);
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
    pastRef.current = [];
    futureRef.current = [];
    setHistoryVersion((version) => version + 1);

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
        const targetRoom = (hydrated.rooms ?? []).find((room) => room.id === roomId);
        if (!targetRoom) {
          planRef.current = hydrated;
          setPlan(hydrated);
          setNotFound(true);
          setLoading(false);
          return;
        }
        planRef.current = hydrated;
        revRef.current = 0;
        savedRevRef.current = 0;
        setRev(0);
        setSavedRev(0);
        setPlan(hydrated);
        setSaveStatus("saved");
        setLoading(false);
      })
      .catch((error) => {
        if (cancelled) return;
        if (error?.status === 404 || error?.status === 400) {
          setNotFound(true);
        } else if (error?.status === 403) {
          const lost = {
            reason: "denied",
            title: "You don't have access to this floor plan",
            message:
              error?.message ||
              "Ask the floor plan owner for access, or return to your floor plans.",
          };
          accessLostRef.current = lost;
          setAccessLost(lost);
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
  }, [id, roomId, reloadToken]);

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
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return undefined;
    }
    const media = window.matchMedia(DESKTOP_QUERY);
    const handleChange = (event) => {
      if (event.matches) {
        setLibraryOpen(false);
        setLayersOpen(false);
        setPropertiesOpen(false);
      }
    };
    media.addEventListener?.("change", handleChange);
    return () => media.removeEventListener?.("change", handleChange);
  }, []);

  const room = useMemo(
    () => (plan?.rooms ?? []).find((entry) => entry.id === roomId) ?? null,
    [plan, roomId],
  );
  const selectedItem = useMemo(
    () => (room?.items ?? []).find((item) => item.id === selectedItemId) ?? null,
    [room, selectedItemId],
  );
  const selectedConnection = useMemo(
    () => (plan?.connections ?? []).find((entry) => entry.id === selectedConnectionId) ?? null,
    [plan, selectedConnectionId],
  );

  useEffect(() => {
    if (!plan || !room) return;
    const previousTitle = document.title;
    document.title = `${room.name} \u2014 ${plan.name} \u2014 SpaceCraft`;
    return () => {
      document.title = previousTitle;
    };
  }, [plan, room]);

  const blocker = useBlocker(
    useCallback(
      ({ currentLocation, nextLocation }) =>
        dirtyRef.current &&
        !accessLostRef.current &&
        (currentLocation.pathname !== nextLocation.pathname ||
          currentLocation.search !== nextLocation.search),
      [],
    ),
  );

  useEffect(() => {
    if (blocker.state !== "blocked") return;
    setExitError("");
    setExitBusy(false);
    // Pause the pending autosave while the exit dialog is open so "Leave without
    // saving" can't race with a background save; Stay reschedules it.
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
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

  useEffect(() => {
    if (!plan) return;
    const targetRoom = (plan.rooms ?? []).find((entry) => entry.id === roomId);
    const items = targetRoom?.items ?? [];
    if (selectedItemId && !items.some((item) => item.id === selectedItemId)) {
      setSelectedItemId(null);
    }
    if (
      selectedConnectionId &&
      !(plan.connections ?? []).some(
        (connection) =>
          connection.id === selectedConnectionId &&
          (connection.fromRoomId === roomId || connection.toRoomId === roomId),
      )
    ) {
      setSelectedConnectionId(null);
    }
  }, [plan, roomId, selectedItemId, selectedConnectionId]);

  useEffect(() => {
    if (!libraryOpen && !layersOpen && !propertiesOpen) return undefined;
    const handleKeyDown = (event) => {
      if (event.key !== "Escape") return;
      if (document.querySelector("dialog[open]")) return;
      setLibraryOpen(false);
      setLayersOpen(false);
      setPropertiesOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [libraryOpen, layersOpen, propertiesOpen]);

  const scheduleAutoSave = useCallback((delay = AUTOSAVE_MS) => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      saveNowRef.current?.("auto");
    }, delay);
  }, []);

  const saveNow = useCallback(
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
          if (mode === "manual" || manualPending) setNotice("Room changes saved.");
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
  saveNowRef.current = saveNow;

  const pruneSelection = useCallback(
    (nextPlan) => {
      const targetRoom = (nextPlan.rooms ?? []).find((entry) => entry.id === roomId);
      const items = targetRoom?.items ?? [];
      const connections = nextPlan.connections ?? [];
      setSelectedItemId((previous) =>
        previous && items.some((item) => item.id === previous) ? previous : null,
      );
      setSelectedConnectionId((previous) =>
        previous &&
        connections.some(
          (connection) =>
            connection.id === previous &&
            (connection.fromRoomId === roomId || connection.toRoomId === roomId),
        )
          ? previous
          : null,
      );
    },
    [roomId],
  );

  const commitPlan = useCallback(
    (candidate, options = {}) => {
      const current = planRef.current;
      if (!current || !candidate) return false;
      if (!canEditRef.current) {
        setNotice(
          "You have view-only access to this floor plan. Ask the owner for Editor access to make changes.",
        );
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

      pastRef.current.push(current);
      if (pastRef.current.length > 60) pastRef.current.shift();
      futureRef.current = [];
      setHistoryVersion((version) => version + 1);

      planRef.current = candidate;
      setPlan(candidate);
      const nextRev = revRef.current + 1;
      revRef.current = nextRev;
      setRev(nextRev);
      setSaveStatus("dirty");
      setSaveError("");

      if (options.selectItemId !== undefined) {
        setSelectedItemId(options.selectItemId);
        if (options.selectItemId) setSelectedConnectionId(null);
      }
      if (options.selectConnectionId !== undefined) {
        setSelectedConnectionId(options.selectConnectionId);
        if (options.selectConnectionId) setSelectedItemId(null);
      }
      if (options.selectItemId === undefined && options.selectConnectionId === undefined) {
        pruneSelection(candidate);
      } else if (options.selectItemId !== undefined && options.selectConnectionId === undefined) {
        setSelectedConnectionId((previous) =>
          previous &&
          (candidate.connections ?? []).some(
            (connection) =>
              connection.id === previous &&
              (connection.fromRoomId === roomId || connection.toRoomId === roomId),
          ) &&
          !options.selectItemId
            ? previous
            : null,
        );
      } else if (options.selectConnectionId !== undefined && options.selectItemId === undefined) {
        setSelectedItemId((previous) => {
          const targetRoom = (candidate.rooms ?? []).find((entry) => entry.id === roomId);
          return previous && (targetRoom?.items ?? []).some((item) => item.id === previous)
            ? previous
            : null;
        });
        if (options.selectConnectionId) setSelectedItemId(null);
      }

      scheduleAutoSave();
      return true;
    },
    [pruneSelection, roomId, scheduleAutoSave],
  );

  const applyHistoryPlan = useCallback(
    (nextPlan) => {
      if (
        !nextPlan ||
        !canEditRef.current ||
        accessLostRef.current ||
        conflictRef.current
      ) {
        return;
      }
      planRef.current = nextPlan;
      setPlan(nextPlan);
      const nextRev = revRef.current + 1;
      revRef.current = nextRev;
      setRev(nextRev);
      setSaveStatus("dirty");
      setSaveError("");
      pruneSelection(nextPlan);
      scheduleAutoSave();
    },
    [pruneSelection, scheduleAutoSave],
  );

  const undo = useCallback(() => {
    if (!canEditRef.current || accessLostRef.current || conflictRef.current) return;
    if (pastRef.current.length === 0) return;
    const current = planRef.current;
    const previous = pastRef.current.pop();
    futureRef.current.push(current);
    setHistoryVersion((version) => version + 1);
    applyHistoryPlan(previous);
  }, [applyHistoryPlan]);

  const redo = useCallback(() => {
    if (!canEditRef.current || accessLostRef.current || conflictRef.current) return;
    if (futureRef.current.length === 0) return;
    const current = planRef.current;
    const next = futureRef.current.pop();
    pastRef.current.push(current);
    setHistoryVersion((version) => version + 1);
    applyHistoryPlan(next);
  }, [applyHistoryPlan]);

  const handleSelectItem = useCallback((itemId) => {
    setSelectedItemId(itemId ?? null);
    if (itemId) setSelectedConnectionId(null);
  }, []);

  const handleSelectConnection = useCallback((connectionId) => {
    setSelectedConnectionId(connectionId ?? null);
    if (connectionId) setSelectedItemId(null);
  }, []);

  const handleClearSelection = useCallback(() => {
    setSelectedItemId(null);
    setSelectedConnectionId(null);
  }, []);

  const handle3DSelectItem = useCallback((_roomId, itemId) => {
    if (!itemId) {
      setSelectedItemId(null);
      return;
    }
    setSelectedItemId(itemId);
    setSelectedConnectionId(null);
  }, []);

  const handle3DSelectOpening = useCallback((connectionId) => {
    if (!connectionId) {
      setSelectedConnectionId(null);
      return;
    }
    setSelectedConnectionId(connectionId);
    setSelectedItemId(null);
  }, []);

  const closeDrawers = useCallback(() => {
    setLibraryOpen(false);
    setLayersOpen(false);
    setPropertiesOpen(false);
  }, []);

  const openLibrary = useCallback(() => {
    if (isDesktopViewport()) {
      closeDrawers();
      return;
    }
    setLayersOpen(false);
    setPropertiesOpen(false);
    setLibraryOpen(true);
  }, [closeDrawers]);

  const openLayers = useCallback(() => {
    if (isDesktopViewport()) {
      closeDrawers();
      return;
    }
    setLibraryOpen(false);
    setPropertiesOpen(false);
    setLayersOpen(true);
  }, [closeDrawers]);

  const openProperties = useCallback(() => {
    if (isDesktopViewport()) {
      closeDrawers();
      return;
    }
    setLibraryOpen(false);
    setLayersOpen(false);
    setPropertiesOpen(true);
  }, [closeDrawers]);

  const handleViewModeChange = useCallback((mode) => {
    if (mode !== "2d" && mode !== "3d") return;
    setLibraryOpen(false);
    setLayersOpen(false);
    setPropertiesOpen(false);
    if (mode === "3d") setNotice("");
    setViewMode(mode);
  }, []);

  const handleReturnTo2D = useCallback(() => {
    handleViewModeChange("2d");
  }, [handleViewModeChange]);

  const handleAddBuiltin = useCallback(
    (type) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      if (!current || !targetRoom) return;
      const result = addCatalogItemToRoom(targetRoom, type, current.unit);
      if (!result || result.error) {
        setNotice(result?.error || "That object can't be placed here.");
        return;
      }
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === targetRoom.id
            ? { ...entry, items: [...(entry.items ?? []), result.item] }
            : entry,
        ),
      };
      if (commitPlan(candidate, { selectItemId: result.item.id })) {
        setNotice(`Placed in ${targetRoom.name}.`);
      }
    },
    [commitPlan, roomId],
  );

  const handleAddCustom = useCallback(
    (model) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      if (!current || !targetRoom) return;
      const result = addCustomItemToRoom(targetRoom, model, current.unit);
      if (!result || result.error) {
        setNotice(result?.error || "That model can't be placed here.");
        return;
      }
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === targetRoom.id
            ? { ...entry, items: [...(entry.items ?? []), result.item] }
            : entry,
        ),
      };
      if (commitPlan(candidate, { selectItemId: result.item.id })) {
        setNotice(`${model?.name || "Model"} placed in ${targetRoom.name}.`);
      }
    },
    [commitPlan, roomId],
  );

  const handleDeleteConnection = useCallback(
    (connection) => {
      const current = planRef.current;
      if (!current || !connection?.id) return;
      const candidate = deleteConnection(current, connection.id);
      if (commitPlan(candidate, { selectConnectionId: null })) {
        setNotice("Opening removed.");
      }
    },
    [commitPlan],
  );

  const handleDeleteItem = useCallback(
    (itemId) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      const item = (targetRoom?.items ?? []).find((entry) => entry.id === itemId);
      if (!current || !targetRoom || !item) return;
      if (item.locked) {
        setNotice("Unlock this layer before deleting it.");
        return;
      }
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === roomId
            ? {
                ...entry,
                items: (entry.items ?? []).filter((existing) => existing.id !== itemId),
              }
            : entry,
        ),
      };
      if (commitPlan(candidate)) setNotice("Object removed.");
    },
    [commitPlan, roomId],
  );

  const handleDuplicateItem = useCallback(
    (itemId) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      const item = (targetRoom?.items ?? []).find((entry) => entry.id === itemId);
      if (!current || !targetRoom || !item) return;
      if (item.locked) {
        setNotice("Unlock this layer before duplicating it.");
        return;
      }
      const result = duplicateItemInRoom(targetRoom, item, current.unit);
      if (!result || result.error) {
        setNotice(result?.error || "This object can't be duplicated here.");
        return;
      }
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === roomId
            ? { ...entry, items: [...(entry.items ?? []), result.item] }
            : entry,
        ),
      };
      if (commitPlan(candidate, { selectItemId: result.item.id })) {
        setNotice("Object duplicated.");
      }
    },
    [commitPlan, roomId],
  );

  const handleRenameItem = useCallback(
    (itemId, value) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      if (!current || !targetRoom) return;
      const items = (targetRoom.items ?? []).map((item) =>
        item.id === itemId ? finalizeItemLabel(setItemLabelDraft(item, value)) : item,
      );
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === roomId ? { ...entry, items } : entry,
        ),
      };
      commitPlan(candidate);
    },
    [commitPlan, roomId],
  );

  const handleToggleItemFlag = useCallback(
    (itemId, flag) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      if (!current || !targetRoom) return;
      const items = (targetRoom.items ?? []).map((item) =>
        item.id === itemId ? toggleItemFlag(item, flag) : item,
      );
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === roomId ? { ...entry, items } : entry,
        ),
      };
      commitPlan(candidate);
    },
    [commitPlan, roomId],
  );

  const handleMoveLayer = useCallback(
    (itemId, action) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      if (!current || !targetRoom) return;
      const existing = targetRoom.items ?? [];
      const items = moveLayer(existing, itemId, action);
      if (items === existing) return;
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === roomId ? { ...entry, items } : entry,
        ),
      };
      commitPlan(candidate);
    },
    [commitPlan, roomId],
  );

  const handleRoomPatch = useCallback(
    (patch) => {
      const current = planRef.current;
      const targetRoom = (current?.rooms ?? []).find((entry) => entry.id === roomId);
      if (!current || !targetRoom) return false;
      const nextRoom = { ...targetRoom, ...patch };
      const candidate = {
        ...current,
        rooms: current.rooms.map((entry) =>
          entry.id === roomId ? nextRoom : entry,
        ),
      };
      if (!commitPlan(candidate)) return false;
      setNotice("Room updated.");
      return true;
    },
    [commitPlan, roomId],
  );

  const handleResizeRoom = useCallback(
    (nextWidth, nextLength) => {
      const current = planRef.current;
      if (!current) return false;
      const result = resizeRoomInPlan(current, roomId, nextWidth, nextLength);
      if (!result.plan) {
        setNotice(result.error || "That room size isn't valid for this boundary.");
        return false;
      }
      if (!commitPlan(result.plan)) return false;
      setNotice("Room dimensions updated.");
      return true;
    },
    [commitPlan, roomId],
  );

  const handleExit = useCallback(() => {
    if (!planRef.current) return;
    navigate(`/floor-plans/${id}`, { state: { selectedRoomId: roomId } });
  }, [id, navigate, roomId]);

  const handleRetrySave = useCallback(() => {
    saveNow("manual");
  }, [saveNow]);

  const handleStay = useCallback(() => {
    setExitError("");
    setExitBusy(false);
    blocker.reset?.();
    if (dirtyRef.current) scheduleAutoSave(120);
  }, [blocker, scheduleAutoSave]);

  const handleLeaveWithoutSaving = useCallback(() => {
    if (exitBusy) return;
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    pendingManualRef.current = false;
    saveRequestIdRef.current += 1;
    saveInFlightRef.current = false;
    dirtyRef.current = false;
    savedRevRef.current = revRef.current;
    setExitError("");
    blocker.proceed?.();
  }, [blocker, exitBusy]);

  const handleSaveAndLeave = useCallback(async () => {
    if (exitBusy) return;
    setExitBusy(true);
    setExitError("");
    if (saveInFlightRef.current) {
      pendingManualRef.current = true;
      await new Promise((resolve) => {
        const startedAt = Date.now();
        const poll = () => {
          if (!saveInFlightRef.current || Date.now() - startedAt > 15000) {
            resolve();
            return;
          }
          window.setTimeout(poll, 50);
        };
        window.setTimeout(poll, 50);
      });
    }
    if (!dirtyRef.current) {
      setExitBusy(false);
      dirtyRef.current = false;
      blocker.proceed?.();
      return;
    }
    const ok = await saveNow("manual");
    setExitBusy(false);
    if (ok) {
      dirtyRef.current = false;
      blocker.proceed?.();
    } else {
      setExitError(latestSaveErrorRef.current || "We couldn't save your changes yet.");
    }
  }, [blocker, exitBusy, saveNow]);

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
      setSaveStatus("saved");
      setSaveError("");
      latestSaveErrorRef.current = "";
      pastRef.current = [];
      futureRef.current = [];
      setHistoryVersion((version) => version + 1);
      pruneSelection(hydrated);
      if (!(hydrated.rooms ?? []).some((entry) => entry.id === roomId)) {
        setNotFound(true);
        return;
      }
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
  }, [pruneSelection, roomId]);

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
        setRemoteUpdate(null);
        pastRef.current = [];
        futureRef.current = [];
        setHistoryVersion((version) => version + 1);
        pruneSelection(hydrated);
        if (!(hydrated.rooms ?? []).some((entry) => entry.id === roomId)) {
          setNotFound(true);
        }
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
  }, [pruneSelection, roomId]);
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
      setSaveStatus("saved");
      setSaveError("");
      latestSaveErrorRef.current = "";
      setReloadError("");
      pastRef.current = [];
      futureRef.current = [];
      setHistoryVersion((version) => version + 1);
      pruneSelection(hydrated);
      if (!(hydrated.rooms ?? []).some((entry) => entry.id === roomId)) {
        setNotFound(true);
        return hydrated;
      }
      if (nextNotice) setNotice(nextNotice);
      return hydrated;
    },
    [pruneSelection, roomId],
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
          revRef.current !== savedRevRef.current || saveInFlightRef.current;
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
          setRemoteUpdate(null);
          pastRef.current = [];
          futureRef.current = [];
          setHistoryVersion((version) => version + 1);
          pruneSelection(hydrated);
          if (!(hydrated.rooms ?? []).some((entry) => entry.id === roomId)) {
            setNotFound(true);
            return;
          }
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
    [applyRestoredPlan, pruneSelection, roomId],
  );

  const { joined, joinError, presence } = usePlanRealtime({
    floorPlanId: id,
    enabled: Boolean(plan) && !loading && !notFound && !accessLost,
    presenceMode: dirty && canEdit ? "editing" : "viewing",
    onEvent: handleRealtimeEvent,
  });

  useEffect(() => {
    const handleKeyDown = (event) => {
      const target = event.target;
      const isEditable =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT");
      if (isEditable) return;
      if (document.querySelector("dialog[open]")) return;
      if (libraryOpen || layersOpen || propertiesOpen) return;
      if (viewMode === "3d") return;

      const key = event.key.toLowerCase();
      const modifier = event.ctrlKey || event.metaKey;

      if (!canEditRef.current) {
        if (event.key === "Escape" && (selectedItem || selectedConnection)) {
          setSelectedItemId(null);
          setSelectedConnectionId(null);
        }
        return;
      }
      if (accessLostRef.current || conflictRef.current) return;

      if (modifier && key === "z") {
        event.preventDefault();
        if (event.shiftKey) {
          if (futureRef.current.length > 0) redo();
        } else if (pastRef.current.length > 0) {
          undo();
        }
        return;
      }

      if (modifier && key === "y") {
        event.preventDefault();
        if (futureRef.current.length > 0) redo();
        return;
      }

      if (modifier && key === "d") {
        if (!selectedItem || selectedItem.locked) return;
        event.preventDefault();
        handleDuplicateItem(selectedItem.id);
        return;
      }

      if (event.key === "Delete" || event.key === "Backspace") {
        if (selectedItem) {
          if (selectedItem.locked) return;
          event.preventDefault();
          handleDeleteItem(selectedItem.id);
          return;
        }
        if (selectedConnection) {
          event.preventDefault();
          handleDeleteConnection(selectedConnection);
        }
        return;
      }

      if (event.key === "Escape" && (selectedItem || selectedConnection)) {
        setSelectedItemId(null);
        setSelectedConnectionId(null);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  if (loading || (!plan && !loadError && !notFound)) {
    return (
      <main
        id="main-content"
        className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-ivory px-6 text-center"
        aria-busy="true"
        data-testid="room-view-loading"
      >
        <span
          className="h-7 w-7 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
          aria-hidden="true"
        />
        <p className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-taupe">
          Preparing room view
        </p>
      </main>
    );
  }

  if (notFound) {
    return (
      <main
        id="main-content"
        className="flex min-h-dvh flex-col items-center justify-center bg-ivory px-6 py-20 text-center"
        data-testid="room-view-not-found"
      >
        <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
          Room unavailable
        </p>
        <h1 className="mt-4 max-w-2xl font-display text-[clamp(2.2rem,5vw,3.8rem)] font-light leading-[1.02] tracking-[-0.035em] text-charcoal">
          This room <span className="italic text-terracotta">isn&rsquo;t here.</span>
        </h1>
        <p className="mt-5 max-w-md text-[0.94rem] leading-[1.8] text-taupe">
          It may have been removed from the floor plan, or the link points to a room that no longer
          exists. Open the complete floor plan to choose another room.
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-testid="room-not-found-back-to-plan"
            onClick={() => navigate(`/floor-plans/${id}`)}
            className={FP_BTN}
          >
            Back to floor plan
          </button>
          <button
            type="button"
            data-testid="room-not-found-back-to-list"
            onClick={() => navigate("/floor-plans")}
            className={FP_BTN_OUTLINE}
          >
            All floor plans
          </button>
        </div>
      </main>
    );
  }

  if (accessLost) {
    return (
      <main
        id="main-content"
        className="flex min-h-dvh flex-col items-center justify-center bg-ivory px-6 py-20 text-center"
        data-testid="room-access-blocked"
        data-reason={accessLost.reason ?? "removed"}
      >
        <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
          Access changed
        </p>
        <h1 className="mt-4 max-w-2xl font-display text-[clamp(2.2rem,5vw,3.8rem)] font-light leading-[1.02] tracking-[-0.035em] text-charcoal">
          {accessLost.title}
        </h1>
        <p className="mt-5 max-w-md text-[0.94rem] leading-[1.8] text-taupe">
          {accessLost.message}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-testid="room-blocked-back"
            onClick={() => navigate("/floor-plans", { replace: true })}
            className={FP_BTN}
          >
            Back to floor plans
          </button>
        </div>
      </main>
    );
  }

  if (loadError || !plan || !room) {
    return (
      <main
        id="main-content"
        className="flex min-h-dvh flex-col items-center justify-center bg-ivory px-6 py-20 text-center"
        data-testid="room-view-load-error"
      >
        <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
          Studio connection
        </p>
        <h1 className="mt-4 max-w-xl font-display text-[clamp(2.2rem,5vw,3.8rem)] font-light leading-[1.02] tracking-[-0.035em] text-charcoal">
          We couldn&rsquo;t open this room.
        </h1>
        <p className="mt-5 max-w-md text-[0.94rem] leading-[1.8] text-taupe">
          {loadError || "Please try again in a moment."}
        </p>
        <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            data-testid="room-retry-load"
            onClick={() => setReloadToken((token) => token + 1)}
            className={FP_BTN}
          >
            Try again
          </button>
          <button
            type="button"
            onClick={() => navigate("/floor-plans")}
            className={FP_BTN_OUTLINE}
          >
            Back to floor plans
          </button>
        </div>
      </main>
    );
  }

  const items = room.items ?? [];
  const canUndo = pastRef.current.length > 0;
  const canRedo = futureRef.current.length > 0;
  const topbarStatus = saveStatus === "dirty" ? "unsaved" : saveStatus;

  const leftPanel = (showClose = false) => (
    <div className="relative flex h-full min-h-0 flex-col" data-testid="room-left-panel">
      <div className="editor-scroll min-h-0 flex-1 overflow-y-auto p-4">
        <LibraryPanel
          plan={plan}
          canEdit={canEdit}
          selectedRoom={room}
          models={models}
          modelsLoading={modelsLoading}
          modelsError={modelsError}
          onRetryModels={() => setModelsToken((token) => token + 1)}
          onAddBuiltin={handleAddBuiltin}
          onAddCustom={handleAddCustom}
          onOpenModelsTab={() => setLibraryOpen(false)}
        />
      </div>
      {showClose && (
        <button
          type="button"
          data-testid="close-room-left-drawer"
          aria-label="Close furniture library"
          onClick={closeDrawers}
          className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-charcoal/10 bg-cream text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
    </div>
  );

  const propertiesPanel = (showClose = false) => (
    <div className="relative flex h-full min-h-0 flex-col" data-testid="room-properties">
      {showClose && (
        <button
          type="button"
          data-testid="close-room-properties-drawer"
          aria-label="Close properties"
          onClick={closeDrawers}
          className="absolute right-2 top-2 z-10 flex h-9 w-9 items-center justify-center rounded-xl border border-charcoal/10 bg-cream text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
        >
          <CloseIcon className="h-4 w-4" />
        </button>
      )}
      <div className="editor-scroll min-h-0 flex-1 overflow-y-auto p-4">
        <div className="flex flex-col gap-6">
          {(selectedItem || selectedConnection) && (
            <div className="rounded-2xl border border-charcoal/10 bg-cream p-4 shadow-[0_14px_34px_-26px_rgba(39,34,29,0.4)]">
              <SelectionInspector
                plan={plan}
                canEdit={canEdit}
                selectedRoomId={room.id}
                selectedItemId={selectedItem?.id ?? null}
                selectedConnectionId={selectedConnection?.id ?? null}
                onCommitPlan={commitPlan}
                onSelectRoom={handleClearSelection}
                onSelectItem={handleSelectItem}
                onSelectConnection={handleSelectConnection}
                onNotice={setNotice}
                onOpenLibrary={openLibrary}
                onDeleteConnection={handleDeleteConnection}
              />
            </div>
          )}
          <div
            className={
              selectedItem || selectedConnection ? "border-t border-charcoal/10 pt-5" : ""
            }
          >
            <RoomPropertiesPanel
              plan={plan}
              room={room}
              canEdit={canEdit}
              onPatchRoom={handleRoomPatch}
              onResizeRoom={handleResizeRoom}
              onOpenLibrary={openLibrary}
            />
          </div>
        </div>
      </div>
    </div>
  );

  const layersProps = {
    items,
    canEdit,
    selectedId: selectedItemId,
    onSelect: handleSelectItem,
    onRename: handleRenameItem,
    onToggleHidden: (itemId) => handleToggleItemFlag(itemId, "hidden"),
    onToggleLocked: (itemId) => handleToggleItemFlag(itemId, "locked"),
    onMoveLayer: handleMoveLayer,
    onDelete: handleDeleteItem,
  };

  const collaborationControls = (
    <>
      <RoleBadge role={access?.role ?? "viewer"} />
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
    </>
  );

  return (
    <>
      <div
        className="flex h-dvh min-h-0 flex-col overflow-hidden bg-ivory"
        data-testid="plan-room-editor"
        data-floor-plan-id={plan.id}
        data-room-id={room.id}
        data-view-mode={viewMode}
        data-access-role={access?.role ?? "viewer"}
        data-can-edit={canEdit ? "true" : "false"}
      >
        <EditorTopbar
          designName={plan.name}
          room={{ ...room, unit: plan.unit }}
          status={topbarStatus}
          canEdit={canEdit}
          collaborationControls={collaborationControls}
          saveError={saveError}
          canUndo={canUndo}
          canRedo={canRedo}
          saving={saveStatus === "saving"}
          onUndo={undo}
          onRedo={redo}
          onSave={handleRetrySave}
          onExit={handleExit}
          onOpenLibrary={openLibrary}
          onOpenLayers={openLayers}
          onOpenProperties={openProperties}
          libraryOpen={libraryOpen}
          layersOpen={layersOpen}
          propertiesOpen={propertiesOpen}
          hasSelection={Boolean(selectedItem || selectedConnection)}
          layerCount={items.length}
          viewMode={viewMode}
          onViewModeChange={handleViewModeChange}
          backLabel="Back to floor plan"
          backAriaLabel="SpaceCraft \u2014 back to floor plan"
          exitLabel="Floor plan"
          exitAriaLabel="Back to floor plan"
          saveAriaLabel="Save room changes"
          backTestId="back-to-floor-plan"
          saveTestId="save-room-view"
        />

        {joinError && (
          <div
            role="status"
            data-testid="realtime-join-error"
            className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-[#b9893c]/30 bg-[#b9893c]/[0.08] px-3 py-2 sm:px-5"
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
            className="flex shrink-0 flex-col gap-2 border-b border-[#b9893c]/35 bg-[#b9893c]/[0.1] px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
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
            className="flex shrink-0 flex-col gap-2 border-b border-terracotta/25 bg-terracotta/[0.07] px-3 py-2.5 sm:flex-row sm:items-center sm:gap-4 sm:px-5"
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

        {canEdit && saveStatus === "error" && saveError && (
          <div
            role="alert"
            data-testid="room-save-error-bar"
            className="flex shrink-0 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-terracotta/25 bg-terracotta/[0.07] px-3 py-2 sm:px-5"
          >
            <p className="min-w-0 flex-1 basis-56 text-[0.76rem] leading-snug text-charcoal">
              <span className="font-semibold">Your latest changes aren&rsquo;t saved.</span>{" "}
              {saveError}
            </p>
            <button
              type="button"
              data-testid="room-retry-save"
              onClick={handleRetrySave}
              className="shrink-0 rounded-lg border border-terracotta/40 bg-cream px-3 py-1.5 font-sans text-[0.74rem] font-semibold text-terracotta transition-colors hover:bg-terracotta hover:text-ivory"
            >
              Retry save
            </button>
          </div>
        )}

        <div className="relative flex min-h-0 flex-1 overflow-hidden bg-cream">
          <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {viewMode === "2d" && (
            <aside
              className="hidden w-[20rem] shrink-0 flex-col border-r border-charcoal/10 bg-cream xl:flex"
              aria-label="Room furniture library"
              data-testid="room-left-aside"
            >
              {leftPanel()}
            </aside>
          )}

          <main
            id="main-content"
            className="relative flex min-h-0 min-w-0 flex-1 flex-col"
            aria-label="Room editor"
          >
            <div
              className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-charcoal/10 bg-cream px-3 py-2 sm:gap-2 sm:px-4"
              data-testid="room-toolbar"
            >
              {viewMode === "2d" ? (
                <>
                  <div
                    className="flex items-center gap-0.5 rounded-xl border border-charcoal/8 bg-linen p-0.5"
                    role="group"
                    aria-label="Room editing tools"
                  >
                    {[
                      { id: "select", label: "Select" },
                      { id: "pan", label: "Pan" },
                    ].map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        data-testid={`room-tool-${entry.id}`}
                        aria-pressed={tool === entry.id}
                        onClick={() => setTool(entry.id)}
                        className={`flex h-8 items-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.74rem] font-semibold transition-all duration-200 ${
                          tool === entry.id
                            ? "bg-espresso text-ivory shadow-[0_4px_10px_-6px_rgba(39,34,29,0.8)]"
                            : "text-taupe hover:bg-cream hover:text-charcoal"
                        }`}
                      >
                        {entry.id === "select" && <CursorIcon className="h-3.5 w-3.5" />}
                        <span>{entry.label}</span>
                      </button>
                    ))}
                  </div>

                  {canEdit && (
                    <button
                      type="button"
                      data-testid="room-toggle-snap"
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
                  )}

                  <span className="ms-auto hidden truncate pl-2 font-sans text-[0.74rem] font-medium text-taupe md:inline">
                    {canEdit ? "Editing" : "Viewing"}{" "}
                    <span className="font-semibold text-charcoal">{room.name}</span> &middot;{" "}
                    {items.length} {items.length === 1 ? "object" : "objects"}
                  </span>
                </>
              ) : (
                <div
                  className="flex w-full flex-wrap items-center gap-2"
                  data-testid="room-view-3d-controls"
                >
                  <button
                    type="button"
                    data-testid="room-toggle-cutaway"
                    aria-pressed={cutaway}
                    onClick={() => setCutaway((value) => !value)}
                    className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 font-sans text-[0.74rem] font-semibold transition-colors ${
                      cutaway
                        ? "border-charcoal/20 bg-parchment text-charcoal"
                        : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/25 hover:text-charcoal"
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${cutaway ? "bg-olive" : "bg-charcoal/25"}`}
                      aria-hidden="true"
                    />
                    {cutaway ? "Cutaway on" : "Cutaway off"}
                  </button>
                  <button
                    type="button"
                    data-testid="room-reset-3d-view"
                    onClick={() => setResetToken((token) => token + 1)}
                    className={`${FP_BTN_OUTLINE} h-8 rounded-lg px-2.5`}
                  >
                    Reset view
                  </button>
                  <span className="truncate font-sans text-[0.74rem] font-medium text-taupe">
                    {room.name} &middot; Room 3D preview
                  </span>
                </div>
              )}
            </div>

            <div
              className="relative min-h-0 flex-1 overflow-hidden bg-[#e9e0d2]"
              data-testid="room-stage"
            >
              <div
                className={`absolute inset-0 ${
                  viewMode === "3d" ? "invisible pointer-events-none" : ""
                }`}
                aria-hidden={viewMode === "3d" ? "true" : undefined}
                inert={viewMode === "3d" ? true : undefined}
                data-view-mode-panel="2d"
              >
                <PlanRoomCanvas
                  plan={plan}
                  room={room}
                  readOnly={!canEdit}
                  tool={tool}
                  snapEnabled={snapEnabled}
                  selectedItemId={selectedItemId}
                  selectedConnectionId={selectedConnectionId}
                  onSelectItem={handleSelectItem}
                  onSelectConnection={handleSelectConnection}
                  onClearSelection={handleClearSelection}
                  onCommitPlan={commitPlan}
                  onNotice={setNotice}
                />
              </div>

              {viewMode === "3d" && (
                <div className="absolute inset-0 z-20" data-view-mode-panel="3d">
                  <Room3DBoundary
                    resetKey={`${resetToken}:${room.id}`}
                    onRetry={() => setResetToken((token) => token + 1)}
                    onReturnTo2D={handleReturnTo2D}
                  >
                    <Suspense
                      fallback={
                        <div
                          data-testid="room-3d-suspense"
                          className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[#e9e0d2] px-6 text-center"
                        >
                          <span
                            className="h-6 w-6 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
                            aria-hidden="true"
                          />
                          <p className="font-sans text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-taupe">
                            Preparing room 3D preview
                          </p>
                        </div>
                      }
                    >
                      <Floor3D
                        key={`room-3d:${room.id}`}
                        plan={plan}
                        mode="room"
                        roomId={room.id}
                        selectedRoomId={room.id}
                        selectedItemId={selectedItemId}
                        selectedConnectionId={selectedConnectionId}
                        cutaway={cutaway}
                        resetToken={resetToken}
                        onSelectRoom={handleClearSelection}
                        onSelectItem={handle3DSelectItem}
                        onSelectOpening={handle3DSelectOpening}
                        onClearSelection={handleClearSelection}
                        onReady={() => {}}
                      />
                    </Suspense>
                  </Room3DBoundary>
                </div>
              )}

              {notice && viewMode === "2d" && (
                <div
                  role="status"
                  data-testid="room-view-notice"
                  className="pointer-events-none absolute left-1/2 top-4 z-30 w-max max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-full border border-ivory/15 bg-espresso/95 px-4 py-2.5 text-center font-sans text-[0.78rem] font-medium leading-snug text-ivory shadow-[0_18px_40px_-20px_rgba(36,33,29,0.6)] backdrop-blur-sm"
                >
                  {notice}
                </div>
              )}
            </div>
          </main>

          {viewMode === "2d" && (
            <aside
              className="hidden w-[21.5rem] shrink-0 flex-col border-l border-charcoal/10 bg-cream xl:flex"
              aria-label="Room properties and layers"
              data-testid="room-right-aside"
            >
              <div className="flex min-h-0 flex-1 flex-col border-b border-charcoal/10">
                {propertiesPanel()}
              </div>
              <div className="flex h-[min(38%,19rem)] min-h-[11.5rem] shrink-0 flex-col bg-cream">
                <LayersPanel {...layersProps} />
              </div>
            </aside>
          )}
          </div>

          {libraryOpen && (
            <div
              className="absolute inset-0 z-40 xl:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Furniture library"
              data-testid="room-left-drawer"
            >
              <button
                type="button"
                aria-label="Close furniture library"
                onClick={closeDrawers}
                className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
              />
              <div className="editor-drawer-left absolute inset-y-0 left-0 flex w-[min(22rem,92vw)] max-w-full flex-col border-r border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
                {leftPanel(true)}
              </div>
            </div>
          )}

          {layersOpen && (
            <div
              className="absolute inset-0 z-40 xl:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Layers"
              data-testid="room-layers-drawer"
            >
              <button
                type="button"
                aria-label="Close layers drawer"
                onClick={closeDrawers}
                className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
              />
              <div className="editor-drawer-right absolute inset-y-0 right-0 flex w-[min(23rem,92vw)] max-w-full flex-col border-l border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
                <LayersPanel {...layersProps} onClose={closeDrawers} />
              </div>
            </div>
          )}

          {propertiesOpen && (
            <div
              className="absolute inset-0 z-40 xl:hidden"
              role="dialog"
              aria-modal="true"
              aria-label="Properties"
              data-testid="room-properties-drawer"
            >
              <button
                type="button"
                aria-label="Close properties panel"
                onClick={closeDrawers}
                className="absolute inset-0 h-full w-full cursor-default bg-charcoal/45 backdrop-blur-[2px]"
              />
              <div className="editor-drawer-right absolute inset-y-0 right-0 flex w-[min(23rem,92vw)] max-w-full flex-col border-l border-charcoal/15 bg-cream shadow-[0_32px_80px_-32px_rgba(36,33,29,0.65)]">
                {propertiesPanel(true)}
              </div>
            </div>
          )}
        </div>
      </div>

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
          labelledBy="unsaved-room-title"
          dialogClassName="w-[calc(100%-1.5rem)] max-w-md"
          bodyClassName="relative p-6 sm:p-8"
        >
          <div data-testid="unsaved-room-dialog">
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              Unsaved changes
            </p>
            <h2
              id="unsaved-room-title"
              className="mt-3 pr-10 font-display text-[2rem] font-light leading-[1.06] tracking-[-0.03em] text-charcoal"
            >
              Save before leaving{" "}
              <span className="italic text-terracotta">{room.name}</span>?
            </h2>
            <p className="mt-3 text-sm leading-[1.75] text-taupe">
              Your latest changes to this room haven&rsquo;t been saved to{" "}
              <span className="font-semibold text-charcoal">{plan.name}</span> yet.
            </p>
            {exitError && (
              <p
                role="alert"
                data-testid="unsaved-room-error"
                className="mt-4 rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-3.5 py-2.5 text-sm leading-relaxed text-charcoal"
              >
                {exitError}
              </p>
            )}
            <div className="mt-7 flex flex-col gap-3">
              <button
                type="button"
                data-testid="unsaved-room-save-exit"
                disabled={exitBusy}
                onClick={handleSaveAndLeave}
                className={`${FP_BTN} w-full disabled:opacity-50`}
              >
                {exitBusy ? "Saving..." : "Save and leave"}
              </button>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  data-testid="unsaved-room-leave"
                  disabled={exitBusy}
                  onClick={handleLeaveWithoutSaving}
                  className={`${FP_BTN_OUTLINE} w-full disabled:opacity-50`}
                >
                  Leave without saving
                </button>
                <button
                  type="button"
                  data-testid="unsaved-room-stay"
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
