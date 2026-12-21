import { useCallback, useMemo, useRef, useState } from "react";
import Scene3D from "./Scene3D";
import { Viewer3DErrorCard } from "./Viewer3DBoundary";
import {
  FINISH_BY_ID,
  getFurniture,
  isArchitectureCatalogItem,
} from "../editor/furnitureCatalog";
import {
  getCatalogName,
  getDisplayName,
  getLayerTypeLabel,
} from "../editor/layerUtils";
import {
  formatMeasurement,
  formatNumber,
  metresToUnit,
} from "../editor/editorUtils";
import { getArchitectureOffset } from "../editor/architectureUtils";
import { getFurnitureHeight } from "./constants";
import {
  CloseIcon,
  CubeIcon,
  EyeOffIcon,
  FitIcon,
  LockIcon,
  MinusIcon,
  PlusIcon,
  ResetViewIcon,
} from "../components/ui/Icons";

const WALL_LABELS = {
  top: "Top wall",
  right: "Right wall",
  bottom: "Bottom wall",
  left: "Left wall",
};

function detectWebGL() {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return false;
  }
  if (!window.WebGLRenderingContext && !window.WebGL2RenderingContext) {
    return false;
  }
  try {
    const canvas = document.createElement("canvas");
    const context =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    if (!context) return false;
    const loseContext = context.getExtension("WEBGL_lose_context");
    if (loseContext) loseContext.loseContext();
    return true;
  } catch {
    return false;
  }
}

const TOOL_BUTTON =
  "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors duration-200 hover:bg-parchment hover:text-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent";

function SelectedInfoCard({ item, room, onClearSelection }) {
  const catalogItem = getFurniture(item.type);
  const isArchitecture = isArchitectureCatalogItem(catalogItem);
  const finishId = item.properties?.finish ?? catalogItem?.defaultFinish ?? "linen";
  const finish = FINISH_BY_ID[finishId] ?? FINISH_BY_ID.linen;
  const unit = room.unit;
  const hidden = item.hidden === true;
  const locked = item.locked === true;

  const rows = [];
  if (isArchitecture) {
    const offset = getArchitectureOffset(item, room);
    rows.push({
      label: "Wall",
      value: WALL_LABELS[item.wall] ?? item.wall,
      testId: "selection-wall",
    });
    rows.push({
      label: "Width",
      value: formatMeasurement(item.width, unit),
      testId: "selection-width",
    });
    rows.push({
      label: "Wall offset",
      value: formatMeasurement(offset, unit),
      testId: "selection-offset",
    });
    if (catalogItem?.allowsSwing) {
      rows.push({
        label: "Swing",
        value: item.properties?.swing === "out" ? "Outward" : "Inward",
        testId: "selection-swing",
      });
    }
    if (catalogItem?.allowsHinge) {
      rows.push({
        label: "Hinge",
        value: item.properties?.hinge === "end" ? "End" : "Start",
        testId: "selection-hinge",
      });
    }
    rows.push({
      label: "Finish",
      value: finish.name,
      testId: "selection-finish",
    });
  } else {
    const heightUnit = metresToUnit(getFurnitureHeight(item.type), unit);
    rows.push({
      label: "Plan size",
      value: `${formatMeasurement(item.width, unit)} × ${formatMeasurement(item.height, unit)}`,
      testId: "selection-size",
    });
    rows.push({
      label: "Position",
      value: `X ${formatMeasurement(item.x, unit)} · Y ${formatMeasurement(item.y, unit)}`,
      testId: "selection-position",
    });
    rows.push({
      label: "Rotation",
      value: `${formatNumber(item.rotation ?? 0, 1)}°`,
      testId: "selection-rotation",
    });
    rows.push({
      label: "Finish",
      value: finish.name,
      testId: "selection-finish",
    });
    rows.push({
      label: "Height (3D)",
      value: formatMeasurement(heightUnit, unit),
      testId: "selection-height",
    });
  }

  return (
    <div
      className="pointer-events-auto w-[min(19rem,calc(100vw-1.5rem))] overflow-hidden rounded-2xl border border-charcoal/10 bg-cream/95 shadow-[0_18px_44px_-28px_rgba(36,33,29,0.65)] backdrop-blur-sm"
      data-testid="viewer3d-selection-info"
      data-selected-id={item.id}
      data-selected-type={item.type}
      data-selected-hidden={hidden ? "true" : "false"}
      data-selected-locked={locked ? "true" : "false"}
    >
      <div className="flex items-start border-l-[3px] border-terracotta">
        <div className="min-w-0 flex-1 px-3.5 py-3">
          <p className="truncate font-display text-[1.05rem] font-medium leading-tight tracking-[-0.02em] text-charcoal">
            {getDisplayName(item)}
          </p>
          <p className="mt-1 truncate font-sans text-[0.7rem] font-medium text-taupe">
            {getCatalogName(item)} &middot; {getLayerTypeLabel(item)}
          </p>
        </div>
        <button
          type="button"
          onClick={onClearSelection}
          aria-label="Clear selection"
          title="Clear selection"
          className="mr-1.5 mt-1.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-terracotta"
        >
          <CloseIcon className="h-3.5 w-3.5" />
        </button>
      </div>

      {(hidden || locked) && (
        <div className="flex flex-wrap items-center gap-1.5 border-t border-charcoal/8 px-3 py-2">
          {hidden && (
            <span className="inline-flex items-center gap-1 rounded-full border border-charcoal/12 bg-linen px-2 py-0.5 font-sans text-[0.68rem] font-semibold text-taupe">
              <EyeOffIcon className="h-3 w-3" />
              Hidden
            </span>
          )}
          {locked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-espresso px-2 py-0.5 font-sans text-[0.68rem] font-semibold text-ivory">
              <LockIcon className="h-3 w-3" />
              Locked
            </span>
          )}
        </div>
      )}

      <dl className="grid grid-cols-2 gap-x-3 gap-y-2.5 border-t border-charcoal/8 px-3.5 py-3">
        {rows.map((row) => (
          <div key={row.label} className={row.testId === "selection-position" || row.testId === "selection-offset" ? "col-span-2" : ""}>
            <dt className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.1em] text-taupe/80">
              {row.label}
            </dt>
            <dd
              className="mt-0.5 font-sans text-[0.76rem] font-medium leading-snug text-charcoal"
              data-testid={row.testId}
            >
              {row.value}
            </dd>
          </div>
        ))}
      </dl>

      {hidden && (
        <p
          className="border-t border-charcoal/8 px-3.5 py-2 font-sans text-[0.72rem] leading-snug text-terracotta"
          data-testid="selection-hidden-note"
        >
          Hidden — not shown in 3D view.
        </p>
      )}

      <p className="border-t border-charcoal/8 bg-linen/50 px-3.5 py-2 text-[0.72rem] leading-snug text-taupe">
        3D view is read-only. Switch to 2D View to edit this piece.
      </p>
    </div>
  );
}

export default function Viewer3D({
  room,
  items,
  selectedId,
  onSelect,
  onReturnTo2D,
}) {
  const [webglSupported, setWebglSupported] = useState(() => detectWebGL());
  const [retryAttempts, setRetryAttempts] = useState(0);
  const [canvasKey, setCanvasKey] = useState(0);
  const [ready, setReady] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const commandRef = useRef(null);

  const selectedItem = useMemo(
    () => (items || []).find((item) => item.id === selectedId) ?? null,
    [items, selectedId],
  );

  const handleReady = useCallback(() => {
    setReady(true);
  }, []);

  const handleContextLost = useCallback(() => {
    setReady(false);
    setContextLost(true);
  }, []);

  const handleRetry = useCallback(() => {
    setRetryAttempts((count) => count + 1);
    const supported = detectWebGL();
    setWebglSupported(supported);
    if (supported) {
      setContextLost(false);
      setReady(false);
      setCanvasKey((key) => key + 1);
    }
  }, []);

  const runCommand = useCallback((name) => {
    const command = commandRef.current?.[name];
    if (typeof command === "function") command();
  }, []);

  const handleClearSelection = useCallback(() => {
    onSelect?.(null);
  }, [onSelect]);

  const isEmpty = !items || items.length === 0;
  let viewerState = "ready";
  if (!webglSupported) viewerState = "unsupported";
  else if (contextLost) viewerState = "context-lost";
  else if (!ready) viewerState = "loading";
  else if (isEmpty) viewerState = "empty";

  const showCanvas = webglSupported && !contextLost;
  const canControl = showCanvas && ready;

  return (
    <div
      className="relative h-full w-full overflow-hidden bg-[#e9e0d2] font-sans"
      data-viewer3d="true"
      data-viewer-state={viewerState}
      data-selected-id={selectedId ?? ""}
      data-room-unit={room.unit}
    >
      {showCanvas && (
        <div className="absolute inset-0" data-testid="viewer3d-canvas-host">
          <Scene3D
            key={canvasKey}
            room={room}
            items={items}
            selectedId={selectedId}
            onSelect={onSelect}
            commandRef={commandRef}
            onReady={handleReady}
            onContextLost={handleContextLost}
          />
        </div>
      )}

      {showCanvas && (
        <>
          <div className="pointer-events-none absolute left-3 top-3 z-20 flex max-w-[calc(100%-1.5rem)] flex-col items-start gap-2 sm:left-4 sm:top-4">
            {selectedItem ? (
              <SelectedInfoCard
                item={selectedItem}
                room={room}
                onClearSelection={handleClearSelection}
              />
            ) : (
              <div className="inline-flex items-center gap-2.5 rounded-xl border border-charcoal/10 bg-cream/95 px-3 py-2 shadow-[0_14px_34px_-26px_rgba(36,33,29,0.6)] backdrop-blur-sm">
                <CubeIcon className="h-4 w-4 shrink-0 text-terracotta" />
                <div>
                  <p className="font-display text-[1rem] font-medium leading-none tracking-[-0.02em] text-charcoal">
                    3D Preview
                  </p>
                  <p className="mt-1 font-sans text-[0.7rem] font-medium text-taupe">
                    Read-only &middot; edit in 2D View
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="pointer-events-none absolute bottom-[4.25rem] left-3 z-10 max-w-[calc(100%-1.5rem)] sm:bottom-4 sm:left-4 sm:max-w-[calc(100%-23rem)]">
            <div className="rounded-xl border border-charcoal/10 bg-cream/85 px-3 py-2 font-sans text-[0.72rem] leading-relaxed text-taupe backdrop-blur-sm">
              <p className="font-medium text-charcoal/80">
                <span className="hidden sm:inline">
                  Drag to orbit · Scroll to zoom · Right-drag to pan
                </span>
                <span className="sm:hidden">
                  Drag to orbit · Pinch to zoom · Two-finger pan
                </span>
              </p>
              <p className="mt-0.5 text-[0.7rem]">
                Walls between you and the room are cut away automatically.
              </p>
            </div>
          </div>

          <div
            role="group"
            aria-label="3D camera controls"
            className="absolute bottom-3 right-3 z-20 flex items-stretch gap-0.5 rounded-xl border border-charcoal/10 bg-cream/95 p-1 shadow-[0_16px_36px_-24px_rgba(36,33,29,0.55)] backdrop-blur-sm sm:bottom-4 sm:right-4"
          >
            <button
              type="button"
              aria-label="Zoom out"
              title="Zoom out"
              onClick={() => runCommand("zoomOut")}
              disabled={!canControl}
              className={TOOL_BUTTON}
            >
              <MinusIcon className="h-4 w-4" />
              <span className="hidden md:inline">Zoom out</span>
            </button>
            <button
              type="button"
              aria-label="Zoom in"
              title="Zoom in"
              onClick={() => runCommand("zoomIn")}
              disabled={!canControl}
              className={`${TOOL_BUTTON} border-l border-charcoal/8`}
            >
              <PlusIcon className="h-4 w-4" />
              <span className="hidden md:inline">Zoom in</span>
            </button>
            <span
              className="my-1.5 mx-0.5 w-px shrink-0 bg-charcoal/10"
              aria-hidden="true"
            />
            <button
              type="button"
              aria-label="Fit room"
              title="Fit room"
              onClick={() => runCommand("fit")}
              disabled={!canControl}
              className={TOOL_BUTTON}
            >
              <FitIcon className="h-4 w-4" />
              <span className="hidden md:inline">Fit room</span>
            </button>
            <button
              type="button"
              aria-label="Reset view"
              title="Reset view"
              onClick={() => runCommand("reset")}
              disabled={!canControl}
              className={`${TOOL_BUTTON} border-l border-charcoal/8`}
            >
              <ResetViewIcon className="h-4 w-4" />
              <span className="hidden md:inline">Reset view</span>
            </button>
          </div>
        </>
      )}

      {showCanvas && viewerState === "empty" && (
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-4">
          <div
            className="pointer-events-auto w-full max-w-[20rem] rounded-2xl border border-charcoal/10 bg-cream/95 p-6 text-center shadow-[0_24px_60px_-30px_rgba(36,33,29,0.5)] backdrop-blur-sm"
            data-testid="viewer3d-empty-state"
          >
            <span
              className="mx-auto mb-3 block h-1 w-9 rounded-full bg-terracotta"
              aria-hidden="true"
            />
            <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.16em] text-terracotta">
              Empty room
            </p>
            <h2 className="mt-2 font-display text-[1.65rem] font-normal leading-[1.08] tracking-[-0.025em] text-charcoal">
              Nothing here yet.
            </h2>
            <p className="mt-2.5 text-[0.84rem] leading-relaxed text-taupe">
              Add furniture, doors or windows in 2D View, then return here to
              preview the room in 3D.
            </p>
            <button
              type="button"
              onClick={onReturnTo2D}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-xl border border-espresso bg-espresso px-4 font-sans text-[0.78rem] font-semibold text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
            >
              Return to 2D View
            </button>
          </div>
        </div>
      )}

      {showCanvas && !ready && (
        <div
          className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center bg-[#e9e0d2]/75 p-4"
          data-testid="viewer3d-loading-overlay"
        >
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-3 rounded-2xl border border-charcoal/10 bg-cream/95 px-5 py-4 shadow-[0_20px_50px_-30px_rgba(36,33,29,0.5)]"
          >
            <span
              className="h-4 w-4 animate-spin rounded-full border-2 border-charcoal/15 border-t-terracotta"
              aria-hidden="true"
            />
            <p className="font-sans text-[0.78rem] font-semibold text-charcoal">
              Preparing 3D preview…
            </p>
          </div>
        </div>
      )}

      {!webglSupported && (
        <Viewer3DErrorCard
          badge="WebGL required"
          title="3D preview isn't available here"
          message={
            retryAttempts > 0
              ? "WebGL is still unavailable in this browser. Try enabling hardware acceleration or opening the editor in another browser."
              : "This browser couldn't start WebGL, which the 3D preview needs. Try enabling hardware acceleration or opening the editor in another browser."
          }
          onRetry={handleRetry}
          onReturnTo2D={onReturnTo2D}
          retryLabel="Try again"
          testId="viewer3d-unsupported-card"
        />
      )}

      {webglSupported && contextLost && (
        <Viewer3DErrorCard
          badge="Graphics paused"
          title="3D preview stopped responding"
          message="The graphics context was lost. Retry the preview or return to 2D View — your design is untouched."
          onRetry={handleRetry}
          onReturnTo2D={onReturnTo2D}
          retryLabel="Retry 3D preview"
          testId="viewer3d-context-lost-card"
        />
      )}
    </div>
  );
}
