import { useEffect, useId, useRef, useState } from "react";
import {
  ARCHITECTURE_MIN_WIDTH,
  ARCHITECTURE_WALLS,
  ARCHITECTURE_WALL_LABELS,
  ARCHITECTURE_WALL_STARTS,
  FINISHES,
  FINISH_BY_ID,
  FURNITURE_MIN_SIZE,
  getCategoryName,
  getFurniture,
  isArchitectureCatalogItem,
} from "../furnitureCatalog";
import {
  getArchitectureMaxWidth,
  getArchitectureOffset,
  getArchitectureOffsetBounds,
  getWallLength,
} from "../architectureUtils";
import {
  canRotateInRoom,
  formatNumber,
  formatRoomSize,
  getMaxFurnitureDimension,
  getRotatedHalfExtents,
  normalizeRotation,
  roundTo,
  unitLabel,
} from "../editorUtils";
import { canMoveLayer, getDisplayName } from "../layerUtils";
import {
  ChevronDownIcon,
  ChevronUpIcon,
  ChevronsDownIcon,
  ChevronsUpIcon,
  CloseIcon,
  CopyIcon,
  EyeIcon,
  EyeOffIcon,
  LockIcon,
  TrashIcon,
  UnlockIcon,
} from "../../components/ui/Icons";

function NumberField({
  id,
  label,
  value,
  min,
  max,
  step,
  unit,
  onBegin,
  onEnd,
  onLive,
  validate = null,
  disabled = false,
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const errorId = `${fieldId}-error`;
  const [draft, setDraft] = useState(() => formatNumber(value, 2));
  const [focused, setFocused] = useState(false);
  const [error, setError] = useState("");
  const editStartRef = useRef(value);

  useEffect(() => {
    if (!focused) {
      setDraft(formatNumber(value, 2));
      setError("");
    }
  }, [value, focused]);

  const validateDraft = (raw) => {
    const trimmed = String(raw).trim();
    if (!trimmed) return { error: "Enter a value." };

    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) return { error: "Enter a number." };

    const low = roundTo(Math.min(min, max), 2);
    const high = roundTo(Math.max(min, max), 2);
    if (parsed < min - 1e-6 || parsed > max + 1e-6) {
      return {
        error: `Use ${formatNumber(low)}–${formatNumber(high)}${unit === "°" ? "°" : ` ${unit}`}.`,
      };
    }

    if (validate) {
      const customError = validate(parsed);
      if (customError) return { error: customError };
    }

    return { value: parsed, error: null };
  };

  const handleChange = (event) => {
    const raw = event.target.value;
    setDraft(raw);
    const result = validateDraft(raw);
    if (result.error) {
      setError(result.error);
      return;
    }
    setError("");
    onLive(result.value);
  };

  const handleFocus = () => {
    editStartRef.current = value;
    setFocused(true);
    setError("");
    onBegin();
  };

  const handleBlur = () => {
    setFocused(false);
    setError("");
    onEnd();
  };

  const handleKeyDown = (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      const original = editStartRef.current;
      setDraft(formatNumber(original, 2));
      setError("");
      onLive(original);
      event.currentTarget.blur();
    }
  };

  return (
    <div className="min-w-0">
      <label
        htmlFor={fieldId}
        className="block font-sans text-[0.72rem] font-semibold text-charcoal/65"
      >
        {label}
      </label>
      <div className="relative mt-1.5">
        <input
          id={fieldId}
          type="number"
          inputMode="decimal"
          value={draft}
          step={step}
          min={min}
          max={max}
          disabled={disabled}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`editor-number h-9 w-full rounded-lg border px-3 pr-9 font-sans text-[0.82rem] font-medium tabular-nums text-charcoal shadow-[inset_0_1px_2px_rgba(39,34,29,0.03)] transition-all duration-200 focus:outline-none ${
            disabled
              ? "cursor-not-allowed border-charcoal/10 bg-linen/70 text-taupe"
              : error
                ? "border-terracotta bg-cream focus:ring-4 focus:ring-terracotta/10"
                : "border-charcoal/14 bg-cream hover:border-charcoal/25 focus:border-terracotta focus:ring-4 focus:ring-terracotta/10"
          }`}
        />
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 font-sans text-[0.68rem] font-semibold text-taupe">
          {unit}
        </span>
      </div>
      {error && (
        <p id={errorId} className="mt-1.5 text-[0.72rem] leading-snug text-terracotta">
          {error}
        </p>
      )}
    </div>
  );
}

function NameField({
  id,
  value,
  placeholder = "Object name",
  disabled = false,
  onBegin,
  onEnd,
  onLive,
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const [draft, setDraft] = useState(value ?? "");
  const [focused, setFocused] = useState(false);
  const editStartRef = useRef(value ?? "");

  useEffect(() => {
    if (!focused) setDraft(value ?? "");
  }, [value, focused]);

  return (
    <div className="min-w-0">
      <label
        htmlFor={fieldId}
        className="block font-sans text-[0.72rem] font-semibold text-charcoal/65"
      >
        Object name
      </label>
      <input
        id={fieldId}
        type="text"
        maxLength={80}
        autoComplete="off"
        spellCheck={false}
        value={draft}
        disabled={disabled}
        placeholder={placeholder}
        onFocus={() => {
          editStartRef.current = value ?? "";
          setFocused(true);
          onBegin();
        }}
        onBlur={() => {
          setFocused(false);
          onEnd();
        }}
        onChange={(event) => {
          const next = event.target.value;
          setDraft(next);
          onLive(next);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            event.currentTarget.blur();
          } else if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            const original = editStartRef.current;
            setDraft(original);
            onLive(original);
            event.currentTarget.blur();
          }
        }}
        className={`mt-1.5 h-9 w-full rounded-lg border px-3 font-sans text-[0.82rem] font-medium text-charcoal shadow-[inset_0_1px_2px_rgba(39,34,29,0.03)] transition-all duration-200 focus:outline-none ${
          disabled
            ? "cursor-not-allowed border-charcoal/10 bg-linen/70 text-taupe"
            : "border-charcoal/14 bg-cream hover:border-charcoal/25 focus:border-terracotta focus:ring-4 focus:ring-terracotta/10"
        }`}
      />
    </div>
  );
}

function SectionLabel({ children }) {
  return (
    <p className="font-sans text-[0.68rem] font-semibold uppercase tracking-[0.12em] text-taupe">
      {children}
    </p>
  );
}

function RoomSummary({ room, itemCount, onClearRoom }) {
  return (
    <div className="border-t border-charcoal/10 px-4 py-5">
      <SectionLabel>Room</SectionLabel>
      <p className="mt-2 break-words font-display text-[1.25rem] font-normal leading-tight tracking-[-0.02em] text-charcoal">
        {room.name}
      </p>
      <p className="mt-1.5 font-sans text-[0.76rem] font-medium text-taupe">
        {formatRoomSize(room)}
      </p>
      <p className="mt-1 font-sans text-[0.76rem] text-taupe/85">
        {itemCount} {itemCount === 1 ? "piece" : "pieces"} placed
      </p>
      {itemCount > 0 && (
        <button
          type="button"
          onClick={onClearRoom}
          className="mt-4 inline-flex h-8 items-center gap-2 rounded-lg border border-terracotta/25 bg-cream px-3 font-sans text-[0.74rem] font-semibold text-terracotta transition-colors duration-200 hover:border-terracotta hover:bg-terracotta hover:text-ivory"
        >
          <TrashIcon className="h-3.5 w-3.5" />
          Clear room
        </button>
      )}
    </div>
  );
}

export default function PropertiesPanel({
  selectedItem,
  room,
  items = [],
  itemCount,
  onBeginEdit,
  onEndEdit,
  onPositionChange,
  onSizeChange,
  onRotationChange,
  onFinishChange,
  onWallChange,
  onOffsetChange,
  onSwingChange,
  onHingeChange,
  onNameChange,
  onNameEnd,
  onToggleHidden,
  onToggleLocked,
  onMoveLayer,
  onDuplicate,
  onDelete,
  onClearRoom,
  onClose = null,
}) {
  const unit = room.unit;
  const catalogItem = selectedItem ? getFurniture(selectedItem.type) : null;
  const rotationRangeId = useId();

  return (
    <div className="flex h-full min-h-0 flex-col bg-cream">
      {!selectedItem || !catalogItem ? (
        <>
          <div className="flex items-start justify-between gap-3 border-b border-charcoal/8 px-4 pb-4 pt-4">
            <div>
              <p className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.15em] text-terracotta">
                Properties
              </p>
              <h2 className="mt-1 font-display text-[1.55rem] font-normal leading-none tracking-[-0.025em] text-charcoal">
                Nothing selected
              </h2>
            </div>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close properties panel"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-charcoal/10 text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal"
              >
                <CloseIcon className="h-4 w-4" />
              </button>
            )}
          </div>

          <div className="editor-scroll min-h-0 flex-1 overflow-y-auto">
            <div className="px-4 py-4">
              <div className="rounded-2xl border border-dashed border-charcoal/20 bg-linen/60 p-4">
                <p className="font-display text-[1.25rem] font-normal leading-tight tracking-[-0.02em] text-charcoal">
                  Select a piece to <span className="italic text-terracotta">shape it.</span>
                </p>
                <p className="mt-2 text-[0.8rem] leading-relaxed text-taupe">
                  Choose furniture on the floor plan to adjust its position, size, rotation and
                  finish.
                </p>
              </div>

              <div className="mt-5 space-y-3">
                {[
                  ["Move", "Drag a piece across the floor plan."],
                  ["Resize", "Drag any terracotta corner handle."],
                  ["Rotate", "Drag the handle above the piece. Hold Shift to snap."],
                ].map(([title, description], index) => (
                  <div key={title} className="flex gap-3">
                    <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-charcoal/12 bg-cream font-sans text-[0.68rem] font-semibold text-taupe">
                      {index + 1}
                    </span>
                    <p className="text-[0.78rem] leading-relaxed text-taupe">
                      <span className="font-semibold text-charcoal">{title}.</span> {description}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            <RoomSummary room={room} itemCount={itemCount} onClearRoom={onClearRoom} />
          </div>
        </>
      ) : (
        <SelectedItemPanel
          key={`${selectedItem.id}-header`}
          selectedItem={selectedItem}
          catalogItem={catalogItem}
          room={room}
          items={items}
          unit={unit}
          itemCount={itemCount}
          rotationRangeId={rotationRangeId}
          onBeginEdit={onBeginEdit}
          onEndEdit={onEndEdit}
          onPositionChange={onPositionChange}
          onSizeChange={onSizeChange}
          onRotationChange={onRotationChange}
          onFinishChange={onFinishChange}
          onWallChange={onWallChange}
          onOffsetChange={onOffsetChange}
          onSwingChange={onSwingChange}
          onHingeChange={onHingeChange}
          onNameChange={onNameChange}
          onNameEnd={onNameEnd}
          onToggleHidden={onToggleHidden}
          onToggleLocked={onToggleLocked}
          onMoveLayer={onMoveLayer}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
          onClearRoom={onClearRoom}
          onClose={onClose}
        />
      )}
    </div>
  );
}

function SelectedItemPanel({
  selectedItem,
  catalogItem,
  room,
  items,
  unit,
  itemCount,
  rotationRangeId,
  onBeginEdit,
  onEndEdit,
  onPositionChange,
  onSizeChange,
  onRotationChange,
  onFinishChange,
  onWallChange,
  onOffsetChange,
  onSwingChange,
  onHingeChange,
  onNameChange,
  onNameEnd,
  onToggleHidden,
  onToggleLocked,
  onMoveLayer,
  onDuplicate,
  onDelete,
  onClearRoom,
  onClose,
}) {
  const headingId = useId();
  const architecture = isArchitectureCatalogItem(catalogItem);
  const displayName = getDisplayName(selectedItem);
  const hidden = selectedItem.hidden === true;
  const locked = selectedItem.locked === true;
  const canBringToFront = canMoveLayer(items, selectedItem.id, "front");
  const canBringForward = canMoveLayer(items, selectedItem.id, "forward");
  const canSendBackward = canMoveLayer(items, selectedItem.id, "backward");
  const canSendToBack = canMoveLayer(items, selectedItem.id, "back");
  const extents = getRotatedHalfExtents(
    selectedItem.width,
    selectedItem.height,
    selectedItem.rotation,
  );
  const minSize = FURNITURE_MIN_SIZE[unit] ?? FURNITURE_MIN_SIZE.m;
  const maxWidth = getMaxFurnitureDimension(selectedItem, "width", room);
  const maxHeight = getMaxFurnitureDimension(selectedItem, "height", room);
  const activeFinish = FINISH_BY_ID[selectedItem.properties?.finish] ?? FINISH_BY_ID.linen;
  const shortUnit = unitLabel(unit);
  const architectureMinWidth = ARCHITECTURE_MIN_WIDTH[unit] ?? ARCHITECTURE_MIN_WIDTH.m;
  const architectureMaxWidth = architecture
    ? Math.max(selectedItem.width, getArchitectureMaxWidth(selectedItem, room, items))
    : 0;
  const wallLength = architecture ? getWallLength(selectedItem.wall, room) : 0;
  const offset = architecture ? getArchitectureOffset(selectedItem, room) : 0;
  const offsetBounds = architecture
    ? getArchitectureOffsetBounds(selectedItem, room, items)
    : { min: 0, max: 0 };

  const xMin = extents.halfWidth;
  const xMax = Math.max(xMin, room.width - extents.halfWidth);
  const yMin = extents.halfHeight;
  const yMax = Math.max(yMin, room.length - extents.halfHeight);

  return (
    <>
      <div className="flex items-start justify-between gap-3 border-b border-charcoal/8 px-4 pb-4 pt-4">
        <div className="min-w-0">
          <p className="font-sans text-[0.66rem] font-semibold uppercase tracking-[0.15em] text-terracotta">
            {architecture ? "Selected element" : "Selected piece"}
          </p>
          <h2 className="mt-1 break-words font-display text-[1.55rem] font-normal leading-[1.04] tracking-[-0.025em] text-charcoal">
            {catalogItem.name}
          </h2>
          <p className="mt-1.5 font-sans text-[0.74rem] leading-snug text-taupe">
            {getCategoryName(catalogItem.category)} &middot; {catalogItem.description}
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close properties panel"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-charcoal/10 text-taupe transition-colors duration-200 hover:bg-parchment hover:text-charcoal"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="border-b border-charcoal/8 px-4 py-3.5">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onDuplicate}
            disabled={locked}
            title={locked ? "Unlock the layer to duplicate" : "Duplicate selected piece (Ctrl+D)"}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-charcoal/12 bg-cream px-3 font-sans text-[0.74rem] font-semibold text-charcoal transition-all duration-200 hover:border-charcoal/30 hover:bg-white disabled:cursor-not-allowed disabled:border-charcoal/8 disabled:text-charcoal/30 disabled:hover:bg-cream"
          >
            <CopyIcon className="h-3.5 w-3.5" />
            Duplicate
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={locked}
            title={locked ? "Unlock the layer to delete" : "Delete selected piece (Delete)"}
            className="inline-flex h-9 items-center justify-center gap-2 rounded-xl border border-terracotta/25 bg-cream px-3 font-sans text-[0.74rem] font-semibold text-terracotta transition-all duration-200 hover:border-terracotta hover:bg-terracotta hover:text-ivory disabled:cursor-not-allowed disabled:border-charcoal/8 disabled:text-charcoal/25 disabled:hover:bg-cream"
          >
            <TrashIcon className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
        {locked && (
          <p className="mt-3 flex items-start gap-2 rounded-xl border border-charcoal/10 bg-linen/70 px-3 py-2.5 text-[0.76rem] leading-relaxed text-taupe">
            <LockIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-charcoal" />
            <span>
              This layer is locked. Unlock it below or in the Layers panel to move, resize or
              restyle it.
            </span>
          </p>
        )}
      </div>

      <div className="editor-scroll min-h-0 flex-1 overflow-y-auto">
        <div className="space-y-6 px-4 py-4">
          <section aria-labelledby={`${headingId}-object`}>
            <h3 id={`${headingId}-object`}>
              <SectionLabel>Object</SectionLabel>
            </h3>
            <div className="mt-2.5">
              <NameField
                id={`${headingId}-name`}
                value={displayName}
                placeholder={catalogItem.name}
                onBegin={onBeginEdit}
                onEnd={() => onNameEnd(selectedItem.id)}
                onLive={(value) => onNameChange(selectedItem.id, value)}
              />
            </div>

            <p className="mt-3.5 font-sans text-[0.72rem] font-semibold text-charcoal/65">
              Visibility &amp; lock
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onToggleHidden(selectedItem.id)}
                title={hidden ? "Show this layer on the plan" : "Hide this layer from the plan"}
                className={`inline-flex h-9 items-center justify-center gap-2 rounded-xl border px-3 font-sans text-[0.74rem] font-semibold transition-colors duration-200 ${
                  hidden
                    ? "border-espresso bg-espresso text-ivory hover:border-terracotta hover:bg-terracotta"
                    : "border-charcoal/12 bg-cream text-charcoal hover:border-charcoal/30 hover:bg-white"
                }`}
              >
                {hidden ? (
                  <EyeOffIcon className="h-3.5 w-3.5" />
                ) : (
                  <EyeIcon className="h-3.5 w-3.5" />
                )}
                {hidden ? "Show" : "Hide"}
              </button>
              <button
                type="button"
                onClick={() => onToggleLocked(selectedItem.id)}
                title={locked ? "Unlock this layer for editing" : "Lock this layer against edits"}
                className={`inline-flex h-9 items-center justify-center gap-2 rounded-xl border px-3 font-sans text-[0.74rem] font-semibold transition-colors duration-200 ${
                  locked
                    ? "border-espresso bg-espresso text-ivory hover:border-terracotta hover:bg-terracotta"
                    : "border-charcoal/12 bg-cream text-charcoal hover:border-charcoal/30 hover:bg-white"
                }`}
              >
                {locked ? (
                  <LockIcon className="h-3.5 w-3.5" />
                ) : (
                  <UnlockIcon className="h-3.5 w-3.5" />
                )}
                {locked ? "Unlock" : "Lock"}
              </button>
            </div>

            <p className="mt-3.5 font-sans text-[0.72rem] font-semibold text-charcoal/65">
              Layer order
            </p>
            <div className="mt-1.5 grid grid-cols-2 gap-1.5">
              {[
                ["front", "Bring to front", ChevronsUpIcon, canBringToFront],
                ["forward", "Bring forward", ChevronUpIcon, canBringForward],
                ["backward", "Send backward", ChevronDownIcon, canSendBackward],
                ["back", "Send to back", ChevronsDownIcon, canSendToBack],
              ].map(([action, label, IconComponent, enabled]) => (
                <button
                  key={action}
                  type="button"
                  onClick={() => onMoveLayer(selectedItem.id, action)}
                  disabled={!enabled}
                  title={label}
                  className="inline-flex h-8 items-center justify-center gap-1.5 rounded-lg border border-charcoal/10 bg-cream px-2 font-sans text-[0.7rem] font-medium text-charcoal transition-colors duration-200 hover:border-charcoal/25 hover:bg-white disabled:cursor-not-allowed disabled:border-charcoal/8 disabled:text-charcoal/25 disabled:hover:bg-cream"
                >
                  <IconComponent className="h-3.5 w-3.5 shrink-0" />
                  {label}
                </button>
              ))}
            </div>
          </section>

          {architecture ? (
            <>
              <section aria-labelledby={`${headingId}-wall`}>
                <h3 id={`${headingId}-wall`}>
                  <SectionLabel>Wall</SectionLabel>
                </h3>
                <div
                  className="mt-2.5 grid grid-cols-2 gap-1.5"
                  role="group"
                  aria-label="Wall placement"
                >
                  {ARCHITECTURE_WALLS.map((wall) => {
                    const isActive = selectedItem.wall === wall;
                    return (
                      <button
                        key={wall}
                        type="button"
                        onClick={() => onWallChange(wall)}
                        disabled={locked}
                        aria-pressed={isActive}
                        aria-label={ARCHITECTURE_WALL_LABELS[wall]}
                        className={`h-9 rounded-lg border px-2.5 font-sans text-[0.76rem] font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${
                          isActive
                            ? "border-espresso bg-espresso text-ivory shadow-sm"
                            : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/30 hover:text-charcoal"
                        }`}
                      >
                        {ARCHITECTURE_WALL_LABELS[wall]}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[0.74rem] leading-relaxed text-taupe">
                  Attached to the {selectedItem.wall} wall and rotated to match it. Switching
                  walls moves the element to the nearest free position.
                </p>
              </section>

              <section aria-labelledby={`${headingId}-position`} className="border-t border-charcoal/10 pt-5">
                <h3 id={`${headingId}-position`}>
                  <SectionLabel>Position along wall</SectionLabel>
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-3">
                  <NumberField
                    label="Along wall"
                    value={offset}
                    min={offsetBounds.min}
                    max={offsetBounds.max}
                    step={0.05}
                    unit={shortUnit}
                    disabled={locked}
                    onBegin={onBeginEdit}
                    onEnd={onEndEdit}
                    onLive={onOffsetChange}
                  />
                  <div className="min-w-0">
                    <span className="block font-sans text-[0.72rem] font-semibold text-charcoal/65">
                      Depth
                    </span>
                    <output
                      aria-label="Derived depth"
                      className="mt-1.5 flex h-9 items-center rounded-lg border border-charcoal/10 bg-linen/70 px-3 font-sans text-[0.82rem] font-medium tabular-nums text-taupe"
                    >
                      {formatNumber(selectedItem.height, 2)} {shortUnit}
                    </output>
                  </div>
                </div>
                <p className="mt-2 text-[0.74rem] leading-relaxed text-taupe">
                  {ARCHITECTURE_MIN_WIDTH[unit]}–{formatNumber(wallLength, 2)} {shortUnit} wall,
                  measured from the {ARCHITECTURE_WALL_STARTS[selectedItem.wall]}. Depth is derived
                  from the width or element type.
                </p>
              </section>

              <section aria-labelledby={`${headingId}-size`} className="border-t border-charcoal/10 pt-5">
                <h3 id={`${headingId}-size`}>
                  <SectionLabel>Opening width</SectionLabel>
                </h3>
                <div className="mt-2.5 grid grid-cols-2 gap-3">
                  <NumberField
                    label="Width"
                    value={selectedItem.width}
                    min={architectureMinWidth}
                    max={architectureMaxWidth}
                    step={0.05}
                    unit={shortUnit}
                    disabled={locked}
                    onBegin={onBeginEdit}
                    onEnd={onEndEdit}
                    onLive={(value) => onSizeChange("width", value)}
                  />
                  <div className="min-w-0">
                    <span className="block font-sans text-[0.72rem] font-semibold text-charcoal/65">
                      Wall span
                    </span>
                    <output
                      aria-label="Wall span"
                      className="mt-1.5 flex h-9 items-center rounded-lg border border-charcoal/10 bg-linen/70 px-3 font-sans text-[0.82rem] font-medium tabular-nums text-taupe"
                    >
                      {formatNumber(offset - selectedItem.width / 2, 2)}–
                      {formatNumber(offset + selectedItem.width / 2, 2)} {shortUnit}
                    </output>
                  </div>
                </div>
                <p className="mt-2 text-[0.74rem] leading-relaxed text-taupe">
                  Drag either terracotta side handle on the plan to resize symmetrically. Openings
                  cannot overlap each other or leave the wall.
                </p>
              </section>

              {(catalogItem.allowsSwing || catalogItem.allowsHinge) && (
                <section aria-labelledby={`${headingId}-swing`} className="border-t border-charcoal/10 pt-5">
                  <h3 id={`${headingId}-swing`}>
                    <SectionLabel>Swing &amp; hinge</SectionLabel>
                  </h3>
                  {catalogItem.allowsSwing && (
                    <div
                      className="mt-2.5 grid grid-cols-2 gap-1.5"
                      role="group"
                      aria-label="Swing direction"
                    >
                      {[
                        ["in", "Swing inward", "Inward"],
                        ["out", "Swing outward", "Outward"],
                      ].map(([value, ariaLabel, text]) => {
                        const isActive = (selectedItem.properties?.swing ?? "in") === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => onSwingChange(value)}
                            disabled={locked}
                            aria-pressed={isActive}
                            aria-label={ariaLabel}
                            className={`h-9 rounded-lg border px-2.5 font-sans text-[0.76rem] font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${
                              isActive
                                ? "border-espresso bg-espresso text-ivory shadow-sm"
                                : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/30 hover:text-charcoal"
                            }`}
                          >
                            {text}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {catalogItem.allowsHinge && (
                    <div
                      className="mt-3 grid grid-cols-2 gap-1.5"
                      role="group"
                      aria-label="Hinge side"
                    >
                      {[
                        ["start", "Hinge at start", "Start side"],
                        ["end", "Hinge at end", "End side"],
                      ].map(([value, ariaLabel, text]) => {
                        const isActive = (selectedItem.properties?.hinge ?? "start") === value;
                        return (
                          <button
                            key={value}
                            type="button"
                            onClick={() => onHingeChange(value)}
                            disabled={locked}
                            aria-pressed={isActive}
                            aria-label={ariaLabel}
                            className={`h-9 rounded-lg border px-2.5 font-sans text-[0.76rem] font-semibold transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-45 ${
                              isActive
                                ? "border-espresso bg-espresso text-ivory shadow-sm"
                                : "border-charcoal/12 bg-cream text-taupe hover:border-charcoal/30 hover:text-charcoal"
                            }`}
                          >
                            {text}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <p className="mt-2 text-[0.74rem] leading-relaxed text-taupe">
                    Inward swings into the room, outward swings outside. The hinge start sits
                    toward the {ARCHITECTURE_WALL_STARTS[selectedItem.wall]}.
                  </p>
                </section>
              )}
            </>
          ) : (
            <>
          <section aria-labelledby={`${headingId}-position`}>
            <h3 id={`${headingId}-position`}>
              <SectionLabel>Position</SectionLabel>
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <NumberField
                label="X"
                value={selectedItem.x}
                min={xMin}
                max={xMax}
                step={0.05}
                unit={shortUnit}
                disabled={locked}
                onBegin={onBeginEdit}
                onEnd={onEndEdit}
                onLive={(value) => onPositionChange("x", value)}
              />
              <NumberField
                label="Y"
                value={selectedItem.y}
                min={yMin}
                max={yMax}
                step={0.05}
                unit={shortUnit}
                disabled={locked}
                onBegin={onBeginEdit}
                onEnd={onEndEdit}
                onLive={(value) => onPositionChange("y", value)}
              />
            </div>
            <p className="mt-2 text-[0.74rem] leading-relaxed text-taupe">
              Measured from the top-left corner of the room to the piece&rsquo;s centre.
            </p>
          </section>

          <section aria-labelledby={`${headingId}-size`} className="border-t border-charcoal/10 pt-5">
            <h3 id={`${headingId}-size`}>
              <SectionLabel>Size</SectionLabel>
            </h3>
            <div className="mt-2.5 grid grid-cols-2 gap-3">
              <NumberField
                label="Width"
                value={selectedItem.width}
                min={minSize}
                max={maxWidth}
                step={0.05}
                unit={shortUnit}
                disabled={locked}
                onBegin={onBeginEdit}
                onEnd={onEndEdit}
                onLive={(value) => onSizeChange("width", value)}
              />
              <NumberField
                label="Height"
                value={selectedItem.height}
                min={minSize}
                max={maxHeight}
                step={0.05}
                unit={shortUnit}
                disabled={locked}
                onBegin={onBeginEdit}
                onEnd={onEndEdit}
                onLive={(value) => onSizeChange("height", value)}
              />
            </div>
          </section>

          <section aria-labelledby={`${headingId}-rotation`} className="border-t border-charcoal/10 pt-5">
            <h3 id={`${headingId}-rotation`}>
              <SectionLabel>Rotation</SectionLabel>
            </h3>
            <div className="mt-2.5 flex items-end gap-3">
              <div className="min-w-0 flex-1 pb-2">
                <label htmlFor={rotationRangeId} className="sr-only">
                  Rotation angle
                </label>
                <input
                  id={rotationRangeId}
                  type="range"
                  min={0}
                  max={359}
                  step={1}
                  value={Math.min(359, Math.round(selectedItem.rotation))}
                  disabled={locked}
                  onPointerDown={onBeginEdit}
                  onPointerUp={onEndEdit}
                  onPointerCancel={onEndEdit}
                  onKeyDown={(event) => {
                    if (event.key.startsWith("Arrow") || event.key === "Home" || event.key === "End") {
                      onBeginEdit();
                    }
                  }}
                  onKeyUp={onEndEdit}
                  onBlur={onEndEdit}
                  onChange={(event) => onRotationChange(normalizeRotation(Number(event.target.value)))}
                  className="editor-range w-full accent-[#b05f3c]"
                />
              </div>
              <div className="w-[5.4rem] shrink-0">
                <NumberField
                  label="Angle"
                  value={selectedItem.rotation}
                  min={0}
                  max={360}
                  step={1}
                  unit="°"
                  disabled={locked}
                  onBegin={onBeginEdit}
                  onEnd={onEndEdit}
                  onLive={onRotationChange}
                  validate={(value) =>
                    canRotateInRoom(selectedItem, normalizeRotation(value), room)
                      ? null
                      : "This piece can’t fit at that angle."
                  }
                />
              </div>
            </div>
            <p className="mt-2 text-[0.68rem] leading-relaxed text-taupe/85">
              On the canvas, hold Shift while dragging the top handle to snap to 15°.
            </p>
          </section>
            </>
          )}

          <section aria-labelledby={`${headingId}-finish`} className="border-t border-charcoal/10 pt-5">
            <h3 id={`${headingId}-finish`}>
              <SectionLabel>{catalogItem.finishLabel}</SectionLabel>
            </h3>
            <div
              className="mt-3 flex flex-wrap gap-1"
              role="group"
              aria-label={`${catalogItem.finishLabel} options`}
            >
              {FINISHES.map((finish) => {
                const isActive = activeFinish.id === finish.id;
                return (
                  <button
                    key={finish.id}
                    type="button"
                    onClick={() => onFinishChange(finish.id)}
                    disabled={locked}
                    aria-label={finish.name}
                    aria-pressed={isActive}
                    title={finish.name}
                    className={`flex h-9 w-9 items-center justify-center rounded-full border-2 transition-all duration-200 disabled:cursor-not-allowed disabled:opacity-40 ${
                      isActive
                        ? "border-espresso bg-cream shadow-[0_4px_10px_-6px_rgba(39,34,29,0.5)]"
                        : "border-transparent hover:border-charcoal/20"
                    }`}
                  >
                    <span
                      className="h-6 w-6 rounded-full border border-charcoal/15"
                      style={{
                        background:
                          finish.secondary && finish.secondary !== finish.primary
                            ? `linear-gradient(135deg, ${finish.primary} 58%, ${finish.secondary} 58%)`
                            : finish.primary,
                      }}
                    />
                  </button>
                );
              })}
            </div>
            <p className="mt-2 font-sans text-[0.76rem] font-medium text-taupe">
              {activeFinish.name}
            </p>
          </section>
        </div>

        <RoomSummary room={room} itemCount={itemCount} onClearRoom={onClearRoom} />
      </div>
    </>
  );
}
