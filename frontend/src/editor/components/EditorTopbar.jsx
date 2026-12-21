import { formatRoomSize } from "../editorUtils";
import BrandMark from "../../components/ui/BrandMark";
import {
  CubeIcon,
  LayersIcon,
  LibraryIcon,
  RedoIcon,
  SaveIcon,
  SlidersIcon,
  UndoIcon,
} from "../../components/ui/Icons";

const STATUS_META = {
  saved: { label: "Saved", dot: "bg-olive", text: "text-taupe" },
  saving: { label: "Saving…", dot: "bg-terracotta animate-pulse", text: "text-taupe" },
  unsaved: { label: "Unsaved", dot: "bg-terracotta", text: "text-charcoal" },
  error: { label: "Couldn't save", dot: "bg-terracotta", text: "text-terracotta" },
};

const DRAWER_BUTTON_BASE =
  "inline-flex h-9 items-center justify-center gap-2 rounded-xl border px-2.5 font-sans text-[0.74rem] font-semibold transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-35";
const DRAWER_BUTTON_ACTIVE =
  "border-espresso bg-espresso text-ivory shadow-[0_6px_14px_-10px_rgba(47,40,34,0.85)]";
const DRAWER_BUTTON_IDLE =
  "border-charcoal/12 bg-cream text-charcoal hover:border-charcoal/30 hover:bg-parchment/60";

export default function EditorTopbar({
  designName,
  room,
  status,
  saveError,
  canEdit = true,
  collaborationControls = null,
  canUndo,
  canRedo,
  saving,
  onUndo,
  onRedo,
  onSave,
  onExit,
  onOpenLibrary,
  onOpenLayers,
  onOpenProperties,
  libraryOpen,
  layersOpen,
  propertiesOpen,
  hasSelection,
  layerCount = 0,
  viewMode = "2d",
  onViewModeChange,
  backLabel = "Back to dashboard",
  backAriaLabel = "SpaceCraft \u2014 back to dashboard",
  exitLabel = "Exit",
  exitAriaLabel,
  saveAriaLabel = "Save design",
  backTestId,
  saveTestId,
}) {
  const meta = STATUS_META[status] ?? STATUS_META.saved;
  const undoDisabled = !canUndo || !canEdit;
  const redoDisabled = !canRedo || !canEdit;
  const is3D = viewMode === "3d";
  const editDisabled = is3D;
  const editTitle = (label, shortcut) =>
    is3D ? "Switch to 2D View to edit" : shortcut ? `${label} (${shortcut})` : label;
  const editButtonClass = is3D
    ? "cursor-not-allowed opacity-35"
    : "";
  const selectView = (mode) => {
    if (mode !== viewMode) onViewModeChange?.(mode);
  };
  const iconButton =
    "flex h-9 w-9 items-center justify-center rounded-xl border border-transparent text-charcoal transition-all duration-200 hover:border-charcoal/12 hover:bg-parchment/70 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:text-charcoal/25 disabled:hover:border-transparent disabled:hover:bg-transparent";
  const viewSegment = (active) =>
    `inline-flex h-8 items-center gap-1.5 rounded-lg px-3 font-sans text-[0.74rem] font-semibold transition-all duration-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta ${
      active
        ? "bg-espresso text-ivory shadow-[0_4px_10px_-6px_rgba(39,34,29,0.8)]"
        : "text-taupe hover:bg-cream hover:text-charcoal"
    }`;

  return (
    <header
      data-testid="editor-topbar"
      className="relative z-30 shrink-0 border-b border-charcoal/10 bg-cream"
    >
      <div className="flex min-h-[3.5rem] items-center gap-2 px-3 py-2 sm:min-h-[4rem] sm:gap-3 sm:px-4 xl:px-5">
        <button
          type="button"
          onClick={onExit}
          title={backLabel}
          aria-label={backAriaLabel}
          data-testid={backTestId}
          className="flex shrink-0 items-center gap-2.5 rounded-xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta"
        >
          <BrandMark className="h-8 w-8 sm:h-9 sm:w-9" />
          <span className="hidden font-display text-[1.25rem] font-medium tracking-[-0.03em] text-charcoal lg:inline">
            SpaceCraft
          </span>
        </button>

        <span className="hidden h-7 w-px shrink-0 bg-charcoal/10 sm:block" aria-hidden="true" />

        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[1.02rem] font-medium leading-tight tracking-[-0.02em] text-charcoal sm:text-[1.15rem]">
            {designName}
          </p>
          <p className="mt-0.5 hidden truncate font-sans text-[0.72rem] font-medium text-taupe sm:block">
            {room.name} &middot; {formatRoomSize(room)}
          </p>
        </div>

        <div
          role="group"
          aria-label="View mode"
          className="hidden shrink-0 items-center gap-0.5 rounded-xl border border-charcoal/8 bg-linen p-0.5 md:flex"
        >
          <button
            type="button"
            data-testid="editor-view-2d"
            onClick={() => selectView("2d")}
            aria-pressed={!is3D}
            title="2D floor plan editor"
            className={viewSegment(!is3D)}
          >
            2D View
          </button>
          <button
            type="button"
            data-testid="editor-view-3d"
            onClick={() => selectView("3d")}
            aria-pressed={is3D}
            title="Interactive 3D preview"
            className={viewSegment(is3D)}
          >
            <CubeIcon className="h-3.5 w-3.5" />
            3D View
          </button>
        </div>

        {canEdit ? (
          <span
            role="status"
            aria-live="polite"
            data-testid="editor-save-status"
            data-status={status}
            title={status === "error" ? saveError : undefined}
            className={`hidden shrink-0 items-center gap-1.5 rounded-full bg-linen px-2.5 py-1.5 font-sans text-[0.72rem] font-medium sm:inline-flex ${meta.text}`}
          >
            <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${meta.dot}`} aria-hidden="true" />
            {meta.label}
          </span>
        ) : (
          <span
            data-testid="editor-view-only-badge"
            title="You can view this floor plan, but not edit it with your current access."
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-charcoal/15 bg-linen px-2.5 py-1.5 font-sans text-[0.68rem] font-semibold uppercase tracking-[0.08em] text-taupe"
          >
            View only
          </span>
        )}

        <div className="hidden items-center gap-1 md:flex">
          <button
            type="button"
            onClick={onOpenLibrary}
            disabled={editDisabled}
            aria-label="Open furniture library"
            aria-expanded={libraryOpen}
            title={editTitle("Furniture library")}
            className={`${DRAWER_BUTTON_BASE} xl:hidden ${
              libraryOpen ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
            } ${editButtonClass}`}
          >
            <LibraryIcon className="h-4 w-4" />
            <span className="hidden lg:inline">Library</span>
          </button>
          <button
            type="button"
            onClick={onOpenLayers}
            disabled={editDisabled}
            aria-label="Open layers panel"
            aria-expanded={layersOpen}
            title={editTitle("Layers")}
            className={`${DRAWER_BUTTON_BASE} relative xl:hidden ${
              layersOpen ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
            } ${editButtonClass}`}
          >
            <LayersIcon className="h-4 w-4" />
            <span className="hidden lg:inline">Layers</span>
            {layerCount > 0 && (
              <span
                className={`hidden font-sans text-[0.68rem] font-semibold tabular-nums lg:inline ${
                  layersOpen ? "text-ivory/70" : "text-taupe"
                }`}
                aria-hidden="true"
              >
                {layerCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenProperties}
            disabled={editDisabled}
            aria-label="Open properties panel"
            aria-expanded={propertiesOpen}
            title={editTitle("Properties")}
            className={`${DRAWER_BUTTON_BASE} relative xl:hidden ${
              propertiesOpen ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
            } ${editButtonClass}`}
          >
            <SlidersIcon className="h-4 w-4" />
            <span className="hidden lg:inline">Properties</span>
            {hasSelection && (
              <span
                className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${
                  propertiesOpen ? "bg-ivory" : "bg-terracotta"
                }`}
                aria-hidden="true"
              />
            )}
          </button>

          {canEdit && (
            <>
              <span className="mx-1 h-6 w-px bg-charcoal/10" aria-hidden="true" />

              <button
                type="button"
                onClick={onUndo}
                disabled={undoDisabled || editDisabled}
                aria-label="Undo"
                title={editTitle("Undo", "Ctrl+Z")}
                className={iconButton}
              >
                <UndoIcon className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={onRedo}
                disabled={redoDisabled || editDisabled}
                aria-label="Redo"
                title={editTitle("Redo", "Ctrl+Shift+Z")}
                className={iconButton}
              >
                <RedoIcon className="h-4 w-4" />
              </button>

              <span className="mx-1 h-6 w-px bg-charcoal/10" aria-hidden="true" />

              <button
                type="button"
                data-testid={saveTestId}
                onClick={onSave}
                disabled={saving}
                aria-label={saveAriaLabel}
                className="inline-flex h-9 items-center gap-2 rounded-xl border border-espresso bg-espresso px-3.5 font-sans text-[0.76rem] font-semibold text-ivory shadow-[0_8px_18px_-12px_rgba(47,40,34,0.75)] transition-all duration-200 hover:border-terracotta hover:bg-terracotta focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta disabled:cursor-not-allowed disabled:opacity-55"
              >
                {saving ? (
                  <span
                    className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
                    aria-hidden="true"
                  />
                ) : (
                  <SaveIcon className="h-3.5 w-3.5" />
                )}
                <span>{saving ? "Saving…" : "Save"}</span>
              </button>
            </>
          )}

          <button
            type="button"
            onClick={onExit}
            aria-label={exitAriaLabel}
            className={`${canEdit ? "ml-1 " : ""}inline-flex h-9 items-center rounded-xl border border-charcoal/15 bg-cream px-3.5 font-sans text-[0.76rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/35 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta`}
          >
            {exitLabel}
          </button>
        </div>

        <button
          type="button"
          onClick={onExit}
          aria-label={exitAriaLabel}
          className="inline-flex h-9 shrink-0 items-center rounded-xl border border-charcoal/15 bg-cream px-3 font-sans text-[0.74rem] font-semibold text-charcoal transition-colors duration-200 hover:border-charcoal/35 hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-terracotta md:hidden"
        >
          {exitLabel}
        </button>
      </div>

      <div
        role="group"
        aria-label="View mode"
        className="flex items-center gap-2 border-t border-charcoal/10 px-3 py-1.5 md:hidden"
      >
        <span className="shrink-0 px-1 font-sans text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-taupe">
          View
        </span>
        <button
          type="button"
          data-testid="editor-mobile-view-2d"
          onClick={() => selectView("2d")}
          aria-pressed={!is3D}
          className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 font-sans text-[0.74rem] font-semibold transition-all duration-200 ${
            !is3D ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
          }`}
        >
          2D View
        </button>
        <button
          type="button"
          data-testid="editor-mobile-view-3d"
          onClick={() => selectView("3d")}
          aria-pressed={is3D}
          className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-2 font-sans text-[0.74rem] font-semibold transition-all duration-200 ${
            is3D ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
          }`}
        >
          <CubeIcon className="h-3.5 w-3.5 shrink-0" />
          3D View
        </button>
      </div>

      <div className="flex items-center gap-1 border-t border-charcoal/10 px-2.5 py-1.5 md:hidden">
        <button
          type="button"
          onClick={onOpenLibrary}
          disabled={editDisabled}
          aria-label="Open furniture library"
          aria-expanded={libraryOpen}
          title={editTitle("Library")}
          className={`inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-1.5 font-sans text-[0.72rem] font-semibold transition-all duration-200 ${
            libraryOpen ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
          } ${editButtonClass}`}
        >
          <LibraryIcon className="h-4 w-4 shrink-0" />
          <span className="hidden min-[480px]:inline">Library</span>
        </button>
        <button
          type="button"
          onClick={onOpenLayers}
          disabled={editDisabled}
          aria-label="Open layers panel"
          aria-expanded={layersOpen}
          title={editTitle("Layers")}
          className={`relative inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-1.5 font-sans text-[0.72rem] font-semibold transition-all duration-200 ${
            layersOpen ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
          } ${editButtonClass}`}
        >
          <LayersIcon className="h-4 w-4 shrink-0" />
          <span className="hidden min-[480px]:inline">Layers</span>
          {layerCount > 0 && (
            <span
              className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${layersOpen ? "bg-ivory" : "bg-terracotta"}`}
              aria-hidden="true"
            />
          )}
        </button>
        <button
          type="button"
          onClick={onOpenProperties}
          disabled={editDisabled}
          aria-label="Open properties panel"
          aria-expanded={propertiesOpen}
          title={editTitle("Properties")}
          className={`relative inline-flex h-9 min-w-0 flex-1 items-center justify-center gap-1.5 rounded-xl border px-1.5 font-sans text-[0.72rem] font-semibold transition-all duration-200 ${
            propertiesOpen ? DRAWER_BUTTON_ACTIVE : DRAWER_BUTTON_IDLE
          } ${editButtonClass}`}
        >
          <SlidersIcon className="h-4 w-4 shrink-0" />
          <span className="hidden min-[480px]:inline">Properties</span>
          {hasSelection && (
            <span
              className={`absolute right-1 top-1 h-1.5 w-1.5 rounded-full ${
                propertiesOpen ? "bg-ivory" : "bg-terracotta"
              }`}
              aria-hidden="true"
            />
          )}
        </button>

        {canEdit && (
          <>
            <span className="mx-0.5 h-6 w-px shrink-0 bg-charcoal/10" aria-hidden="true" />

            <button
              type="button"
              onClick={onUndo}
              disabled={undoDisabled || editDisabled}
              aria-label="Undo"
              title={editTitle("Undo", "Ctrl+Z")}
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-charcoal transition-colors duration-200 hover:bg-parchment/70 disabled:cursor-not-allowed disabled:text-charcoal/25 disabled:hover:bg-transparent"
            >
              <UndoIcon className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRedo}
              disabled={redoDisabled || editDisabled}
              aria-label="Redo"
              title={editTitle("Redo", "Ctrl+Shift+Z")}
              className="flex h-9 w-8 shrink-0 items-center justify-center rounded-lg text-charcoal transition-colors duration-200 hover:bg-parchment/70 disabled:cursor-not-allowed disabled:text-charcoal/25 disabled:hover:bg-transparent"
            >
              <RedoIcon className="h-4 w-4" />
            </button>

            <button
              type="button"
              data-testid={saveTestId ? `${saveTestId}-mobile` : undefined}
              onClick={onSave}
              disabled={saving}
              aria-label={saveAriaLabel}
              className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-espresso bg-espresso px-2.5 font-sans text-[0.72rem] font-semibold text-ivory transition-colors duration-200 hover:border-terracotta hover:bg-terracotta disabled:cursor-not-allowed disabled:opacity-55"
            >
              {saving ? (
                <span
                  className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent"
                  aria-hidden="true"
                />
              ) : (
                <SaveIcon className="h-3.5 w-3.5" />
              )}
              <span>Save</span>
            </button>
          </>
        )}
      </div>

      {collaborationControls && (
        <div
          data-testid="editor-collaboration-bar"
          className="flex flex-wrap items-center justify-end gap-1.5 border-t border-charcoal/10 bg-cream px-2.5 py-1.5 sm:gap-2 sm:px-4"
        >
          {collaborationControls}
        </div>
      )}
    </header>
  );
}
