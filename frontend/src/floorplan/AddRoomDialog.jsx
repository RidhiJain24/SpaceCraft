import { useMemo, useRef, useState } from "react";
import Dialog from "../components/ui/Dialog";
import Eyebrow from "../components/ui/Eyebrow";
import {
  PLAN_LIMITS,
  ROOM_TYPES,
  ROOM_TYPE_LABELS,
  formatMeasurement,
  formatNumber,
  unitLabel,
  unitName,
} from "./constants";
import { roomPreviewRect } from "./planUtils";
import {
  FP_BTN,
  FP_BTN_OUTLINE,
  FP_INPUT,
  FP_LABEL,
  FP_SELECT,
  InlineNote,
} from "./ui";

const SHAPES = [
  { id: "rectangle", label: "Rectangle" },
  { id: "square", label: "Square" },
  { id: "lshape", label: "L-shape" },
  { id: "custom", label: "Draw custom" },
];

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

function uniqueRoomName(plan) {
  const existing = new Set((plan.rooms ?? []).map((room) => room.name));
  let index = (plan.rooms ?? []).length + 1;
  let name = `Room ${index}`;
  while (existing.has(name)) {
    index += 1;
    name = `Room ${index}`;
  }
  return name;
}

function initialDimensions(plan, shape) {
  const unit = plan.unit ?? "m";
  const preferredW = unit === "ft" ? 12 : 4;
  const preferredL = unit === "ft" ? 10 : 3.5;
  const width = round3(Math.min(plan.width, preferredW));
  if (shape === "square") {
    const side = round3(Math.min(plan.width, plan.length, width));
    return { width: String(side), length: String(side) };
  }
  const length = round3(Math.min(plan.length, preferredL));
  return { width: String(width), length: String(length) };
}

export default function AddRoomDialog({
  plan,
  onClose,
  onCreate,
  onDrawCustom,
}) {
  const unit = plan.unit ?? "m";
  const nameRef = useRef(null);
  const [name, setName] = useState(() => uniqueRoomName(plan));
  const [type, setType] = useState("living");
  const [shape, setShape] = useState("rectangle");
  const initial = useMemo(() => initialDimensions(plan, "rectangle"), [plan]);
  const [width, setWidth] = useState(initial.width);
  const [length, setLength] = useState(initial.length);
  const [error, setError] = useState("");

  const minEdge = PLAN_LIMITS.minRoomEdge[unit] ?? PLAN_LIMITS.minRoomEdge.m;
  const parsedWidth = Number(width);
  const parsedLength = shape === "square" ? parsedWidth : Number(length);
  const dimensionsValid =
    Number.isFinite(parsedWidth) &&
    Number.isFinite(parsedLength) &&
    parsedWidth > 0 &&
    parsedLength > 0;

  const previewSpot = useMemo(() => {
    if (shape === "custom" || !dimensionsValid) return null;
    try {
      return roomPreviewRect(plan, shape, parsedWidth, parsedLength);
    } catch {
      return null;
    }
  }, [dimensionsValid, parsedLength, parsedWidth, plan, shape]);

  const handleShape = (nextShape) => {
    setError("");
    if (nextShape === shape) return;
    const currentWidth = parsedWidth;
    setShape(nextShape);
    if (nextShape === "square" && Number.isFinite(currentWidth) && currentWidth > 0) {
      const side = round3(Math.min(currentWidth, plan.width, plan.length));
      setWidth(String(side));
      setLength(String(side));
    } else if (shape === "square" && Number.isFinite(currentWidth) && currentWidth > 0) {
      setWidth(String(round3(Math.min(currentWidth, plan.width))));
      setLength(String(round3(Math.min(currentWidth, plan.length))));
    }
  };

  const validateBasics = () => {
    const trimmed = name.trim();
    if (!trimmed) return { error: "Give the room a name." };
    if (trimmed.length > 80) return { error: "Keep the room name to 80 characters or fewer." };
    return { name: trimmed };
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    setError("");
    const basics = validateBasics();
    if (basics.error) {
      setError(basics.error);
      return;
    }
    if (shape === "custom") {
      const result = onDrawCustom?.({ name: basics.name, type });
      if (typeof result === "string") setError(result);
      return;
    }
    if (!dimensionsValid) {
      setError("Enter valid room dimensions.");
      return;
    }
    if (parsedWidth < minEdge || parsedLength < minEdge) {
      setError(`Each side must be at least ${formatMeasurement(minEdge, unit)}.`);
      return;
    }
    if (parsedWidth > plan.width || parsedLength > plan.length) {
      setError(`A room must fit inside the ${formatNumber(plan.width, 2)} \u00d7 ${formatNumber(plan.length, 2)} ${unitLabel(unit)} floor.`);
      return;
    }
    const result = onCreate?.({
      name: basics.name,
      type,
      shape,
      width: round3(parsedWidth),
      length: round3(parsedLength),
    });
    if (typeof result === "string") setError(result);
  };

  return (
    <Dialog
      onClose={onClose}
      labelledBy="add-room-title"
      initialFocusRef={nameRef}
      dialogClassName="w-[calc(100%-1.5rem)] max-w-2xl"
      bodyClassName="relative p-5 sm:p-8"
    >
      <div data-testid="add-room-dialog">
        <Eyebrow>New room</Eyebrow>
        <h2
          id="add-room-title"
          className="mt-3 pr-10 font-display text-[1.85rem] font-light leading-[1.03] tracking-[-0.035em] text-charcoal sm:mt-4 sm:text-[2.1rem]"
        >
          Shape a <span className="italic text-terracotta">space.</span>
        </h2>
        <p className="mt-2.5 max-w-lg text-[0.86rem] leading-relaxed text-taupe sm:mt-3 sm:text-sm sm:leading-[1.75]">
          Place a rectangular, square or L-shaped room on the open floor, or draw a custom
          boundary corner by corner on the 2D plan.
        </p>

        <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4 sm:mt-6 sm:space-y-5">
          {error && (
            <div
              role="alert"
              data-testid="add-room-error"
              className="rounded-xl border border-terracotta/25 bg-terracotta/[0.07] px-4 py-3 text-sm leading-relaxed text-charcoal"
            >
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            <label className="block min-w-0" htmlFor="add-room-name">
              <span className={FP_LABEL}>Room name</span>
              <input
                ref={nameRef}
                id="add-room-name"
                data-testid="add-room-name"
                type="text"
                value={name}
                maxLength={80}
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
                className={`${FP_INPUT} mt-2`}
              />
            </label>
            <label className="block min-w-0" htmlFor="add-room-type">
              <span className={FP_LABEL}>Room type</span>
              <select
                id="add-room-type"
                data-testid="add-room-type"
                value={type}
                onChange={(event) => setType(event.target.value)}
                className={`${FP_SELECT} mt-2`}
              >
                {ROOM_TYPES.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {ROOM_TYPE_LABELS[entry.id] ?? entry.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div>
            <span className={FP_LABEL}>Boundary shape</span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {SHAPES.map((entry) => (
                <button
                  key={entry.id}
                  type="button"
                  data-testid={`add-room-shape-${entry.id}`}
                  aria-pressed={shape === entry.id}
                  onClick={() => handleShape(entry.id)}
                  className={`h-10 rounded-xl border px-2 font-sans text-[0.78rem] font-semibold transition-all duration-200 ${
                    shape === entry.id
                      ? "border-espresso bg-espresso text-ivory shadow-sm"
                      : "border-charcoal/14 bg-cream text-charcoal hover:border-charcoal/30 hover:bg-white"
                  }`}
                >
                  {entry.label}
                </button>
              ))}
            </div>
          </div>

          {shape === "custom" ? (
            <InlineNote tone="info" testId="add-room-custom-note">
              Custom rooms are drawn with the Draw tool: click each corner on the 2D plan, then
              press Enter or double-click to close the boundary.
            </InlineNote>
          ) : (
            <>
              <div className={`grid gap-3 sm:gap-4 ${shape === "square" ? "sm:max-w-[calc(50%-0.5rem)]" : "sm:grid-cols-2"}`}>
                <label className="block min-w-0" htmlFor="add-room-width">
                  <span className={FP_LABEL}>
                    {shape === "square" ? "Side length" : "Width"} ({unitLabel(unit)})
                  </span>
                  <input
                    id="add-room-width"
                    data-testid="add-room-width"
                    type="number"
                    inputMode="decimal"
                    step="any"
                    min={minEdge}
                    max={plan.width}
                    value={width}
                    onChange={(event) => {
                      const next = event.target.value;
                      setWidth(next);
                      if (shape === "square") setLength(next);
                    }}
                    className={`${FP_INPUT} mt-2 editor-number`}
                  />
                </label>
                {shape !== "square" && (
                  <label className="block min-w-0" htmlFor="add-room-length">
                    <span className={FP_LABEL}>Length ({unitLabel(unit)})</span>
                    <input
                      id="add-room-length"
                      data-testid="add-room-length"
                      type="number"
                      inputMode="decimal"
                      step="any"
                      min={minEdge}
                      max={plan.length}
                      value={length}
                      onChange={(event) => setLength(event.target.value)}
                      className={`${FP_INPUT} mt-2 editor-number`}
                    />
                  </label>
                )}
              </div>
              <div
                className="rounded-2xl border border-charcoal/10 bg-linen/70 px-4 py-2.5 sm:py-3.5"
                data-testid="add-room-preview"
              >
                {!dimensionsValid ? (
                  <p className="text-[0.8rem] leading-relaxed text-taupe">
                    Enter width and length to check placement.
                  </p>
                ) : previewSpot ? (
                  <>
                    <p className="font-sans text-[0.78rem] font-semibold text-charcoal">
                      Placement preview
                    </p>
                    <p className="mt-1.5 font-sans text-[0.8rem] leading-relaxed text-taupe">
                      Fits in open space at {formatNumber(previewSpot.x, 2)},{" "}
                      {formatNumber(previewSpot.y, 2)} {unitLabel(unit)} on this{" "}
                      {unitName(unit)} plan.
                    </p>
                  </>
                ) : (
                  <p className="text-[0.8rem] leading-relaxed text-[#9b4b2d]">
                    No open floor space fits this footprint right now. Try smaller dimensions,
                    move a room, or enlarge the floor in the Rooms panel.
                  </p>
                )}
              </div>
            </>
          )}

          <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-end sm:gap-3 sm:pt-2">
            <button
              type="button"
              data-testid="add-room-cancel"
              onClick={onClose}
              className="inline-flex min-h-10 items-center justify-center rounded-xl px-4 font-sans text-[0.82rem] font-semibold text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
            >
              Cancel
            </button>
            <button
              type="submit"
              data-testid="add-room-submit"
              className={shape === "custom" ? FP_BTN_OUTLINE : FP_BTN}
            >
              {shape === "custom" ? "Start drawing on 2D plan" : "Add room"}
            </button>
          </div>
        </form>
      </div>
    </Dialog>
  );
}
