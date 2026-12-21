import { useState } from "react";
import { FINISHES, FURNITURE_BY_ID } from "../editor/furnitureCatalog";
import { modelsApi } from "../lib/api";
import { CopyIcon, TrashIcon } from "../components/ui/Icons";
import {
  CONNECTION_LABELS,
  CONNECTION_SHORT_LABELS,
  PLAN_LIMITS,
  formatMeasurement,
  formatNumber,
  unitLabel,
} from "./constants";
import { findOpeningOnPlan } from "./planUtils";
import {
  deleteConnection,
  duplicateItemInRoom,
  setOpeningAlong,
  updateConnectionWithValidation,
} from "./planUtils";
import {
  CommitInput,
  FP_BTN_DANGER,
  FP_BTN_OUTLINE,
  FP_LABEL,
  FP_SELECT,
  InlineNote,
  NumberField,
  PanelHeading,
  SubHeading,
} from "./ui";

function round3(value) {
  return Math.round(value * 1000) / 1000;
}

export default function SelectionInspector({
  plan,
  canEdit = true,
  selectedRoomId,
  selectedItemId,
  selectedConnectionId,
  onCommitPlan,
  onSelectRoom,
  onSelectItem,
  onSelectConnection,
  onNotice,
  onOpenLibrary,
  onDeleteConnection,
}) {
  const [lockAspect, setLockAspect] = useState(true);
  const rooms = plan.rooms ?? [];
  const unit = plan.unit;

  const connection = (plan.connections ?? []).find((entry) => entry.id === selectedConnectionId) ?? null;
  if (connection) {
    const opening = findOpeningOnPlan(plan, connection.id);
    const length = opening?.length ?? 0;
    const width = connection.width;
    const fromRoom = rooms.find((room) => room.id === connection.fromRoomId);
    const toRoom = rooms.find((room) => room.id === connection.toRoomId);
    const interior = connection.type === "door" || connection.type === "passage";
    const minWidth = PLAN_LIMITS.minOpeningWidth[unit];
    const maxWidth = Math.max(minWidth, Math.min(PLAN_LIMITS.maxOpeningWidth[unit], round3(length)));
    const along = opening?.geometry?.along ?? 0;
    const minAlong = Math.min(length / 2, width / 2);
    const maxAlong = Math.max(minAlong, length - width / 2);

    const applyOpening = (nextAlong, nextWidth) => {
      const result = setOpeningAlong(plan, connection.id, nextAlong, nextWidth);
      if (result.error) {
        onNotice?.(result.error);
        return false;
      }
      return onCommitPlan(result.plan);
    };

    const handleType = (nextType) => {
      const result = updateConnectionWithValidation(plan, connection.id, { type: nextType });
      if (result.error) {
        onNotice?.(result.error);
        return;
      }
      onCommitPlan(result.plan);
    };

    return (
      <div
        className="flex flex-col gap-5"
        data-testid="connection-inspector"
        data-can-edit={canEdit ? "true" : "false"}
      >
        {!canEdit && (
          <InlineNote testId="inspector-view-only-note">
            View only — opening size, type and position can&rsquo;t be changed with your current
            access.
          </InlineNote>
        )}
        <PanelHeading
          eyebrow="Opening"
          title={CONNECTION_LABELS[connection.type] ?? "Opening"}
          action={
            canEdit ? (
              <button
                type="button"
                aria-label="Delete opening"
                data-testid="inspector-delete-opening"
                onClick={() => onDeleteConnection(connection)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-charcoal/12 text-taupe transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory"
              >
                <TrashIcon className="h-4 w-4" />
              </button>
            ) : null
          }
        />

        <div className="rounded-2xl border border-charcoal/8 bg-linen/70 p-3.5 text-[0.8rem] leading-relaxed text-taupe">
          {interior ? (
            <>
              Connects{" "}
              <span className="font-semibold text-charcoal">{fromRoom?.name ?? "room"}</span> and{" "}
              <span className="font-semibold text-charcoal">{toRoom?.name ?? "room"}</span> across a
              shared wall.
            </>
          ) : (
            <>
              Sits on the exterior wall of{" "}
              <span className="font-semibold text-charcoal">{fromRoom?.name ?? "room"}</span>.
            </>
          )}
          {opening ? (
            <>
              {" "}
              Wall length {formatMeasurement(length, unit)}.
            </>
          ) : null}
        </div>

        <label className="block" htmlFor="opening-kind-select">
          <span className={FP_LABEL}>Opening type</span>
          <select
            id="opening-kind-select"
            data-testid="connection-type-select"
            disabled={!canEdit}
            className={`${FP_SELECT} mt-1.5`}
            value={connection.type}
            onChange={(event) => handleType(event.target.value)}
          >
            {interior ? (
              <>
                <option value="door">Interior door</option>
                <option value="passage">Passage / archway</option>
              </>
            ) : (
              <>
                <option value="entrance">Main entrance</option>
                <option value="window">Window</option>
              </>
            )}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <NumberField
            id="opening-width"
            testId="connection-width-input"
            label={`Width (${unitLabel(unit)})`}
            value={width}
            min={minWidth}
            max={maxWidth}
            step="any"
            disabled={!canEdit}
            onCommit={(value) => applyOpening(along, value)}
          />
          <NumberField
            id="opening-along"
            testId="connection-along-input"
            label="Distance from corner"
            value={round3(along)}
            min={round3(minAlong)}
            max={round3(maxAlong)}
            step="any"
            suffix={unitLabel(unit)}
            disabled={!canEdit}
            onCommit={(value) => applyOpening(value, width)}
          />
        </div>

        {length > width + 0.01 && (
          <label className="block" htmlFor="opening-position-range">
            <span className={FP_LABEL}>Slide along wall</span>
            <input
              id="opening-position-range"
              data-testid="connection-along-range"
              type="range"
              className="editor-range mt-2"
              disabled={!canEdit}
              min={round3(minAlong)}
              max={round3(maxAlong)}
              step={unit === "ft" ? 0.05 : 0.02}
              value={Math.min(maxAlong, Math.max(minAlong, along))}
              onChange={(event) => applyOpening(Number(event.target.value), width)}
            />
          </label>
        )}

        <InlineNote>
          Openings cannot overlap each other on the same wall. Exterior entrances and windows cannot
          sit on a wall shared with another room.
        </InlineNote>
      </div>
    );
  }

  const room = rooms.find((entry) => entry.id === selectedRoomId) ?? null;
  const item = room?.items?.find((entry) => entry.id === selectedItemId) ?? null;

  if (!room || !item) {
    const totalArea = rooms.reduce((sum, entry) => sum + (entry.area ?? 0), 0);
    const itemCount = rooms.reduce((sum, entry) => sum + (entry.items?.length ?? 0), 0);
    return (
      <div className="flex flex-col gap-5" data-testid="plan-overview">
        <PanelHeading eyebrow="Properties" title="Plan overview" />
        {!canEdit && (
          <InlineNote testId="inspector-view-only-note">
            View only — select rooms, openings and objects to inspect them. Editing needs the owner
            or an Editor role.
          </InlineNote>
        )}
        <dl className="grid grid-cols-2 gap-3">
          {[
            ["Rooms", rooms.length],
            ["Openings", (plan.connections ?? []).length],
            ["Objects placed", itemCount],
            ["Floor area", `${formatNumber(totalArea, 1)} ${unitLabel(unit)}\u00b2`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-charcoal/8 bg-linen/70 p-3.5">
              <dt className="font-sans text-[0.72rem] font-semibold text-taupe">{label}</dt>
              <dd className="mt-1.5 font-display text-[1.35rem] leading-none text-charcoal">{value}</dd>
            </div>
          ))}
        </dl>
        <InlineNote>
          Select furniture or an opening on the plan to {canEdit ? "adjust" : "inspect"} its size,
          position and rotation. Room walls and finishes live in the selected room panel.
        </InlineNote>
        <button type="button" className={FP_BTN_OUTLINE} onClick={onOpenLibrary}>
          {canEdit ? "Browse furniture & My Models" : "Browse furniture & My Models (view only)"}
        </button>
      </div>
    );
  }

  const minSize = PLAN_LIMITS.itemMinSize[unit];
  const isCustom = item.kind === "custom";
  const title =
    item.label ||
    (isCustom ? "Custom model" : FURNITURE_BY_ID[item.type]?.name) ||
    "Placed object";

  const commitItem = (patch) => {
    const candidate = {
      ...plan,
      rooms: rooms.map((entry) =>
        entry.id !== room.id
          ? entry
          : {
              ...entry,
              items: entry.items.map((existing) =>
                existing.id === item.id ? { ...existing, ...patch } : existing,
              ),
            },
      ),
    };
    return onCommitPlan(candidate);
  };

  const handleResize = (axis, value) => {
    const nextWidth = axis === "width" ? value : item.width;
    const nextHeight = axis === "height" ? value : item.height;
    let width = nextWidth;
    let height = nextHeight;
    if (lockAspect && item.width > 0) {
      if (axis === "width") height = round3((value * item.height) / item.width);
      else width = round3((value * item.width) / item.height);
    }
    if (width < minSize || height < minSize) {
      onNotice?.(`Objects must be at least ${formatMeasurement(minSize, unit)} wide and deep.`);
      return false;
    }
    return commitItem({ width, height });
  };

  const handleDuplicate = () => {
    const result = duplicateItemInRoom(room, item, unit);
    if (!result || result.error) {
      onNotice?.(result?.error ?? "This object can't be duplicated here.");
      return;
    }
    const candidate = {
      ...plan,
      rooms: rooms.map((entry) =>
        entry.id === room.id ? { ...entry, items: [...entry.items, result.item] } : entry,
      ),
    };
    if (onCommitPlan(candidate)) onSelectItem?.(result.item.id);
  };

  const handleDelete = () => {
    const candidate = {
      ...plan,
      rooms: rooms.map((entry) =>
        entry.id === room.id
          ? { ...entry, items: entry.items.filter((existing) => existing.id !== item.id) }
          : entry,
      ),
    };
    if (onCommitPlan(candidate)) onSelectItem?.(null);
  };

  return (
    <div
      className="flex flex-col gap-5"
      data-testid="item-inspector"
      data-item-id={item.id}
      data-can-edit={canEdit ? "true" : "false"}
    >
      <PanelHeading
        eyebrow={isCustom ? "Custom model" : "Furniture"}
        title={title}
        action={
          <span
            className={`rounded-full px-2.5 py-1 font-sans text-[0.7rem] font-semibold ${
              item.hidden
                ? "bg-charcoal/8 text-taupe"
                : "bg-olive/15 text-[#4f5743]"
            }`}
          >
            {item.hidden ? "Hidden" : "Visible"}
          </span>
        }
      />

      {!canEdit && (
        <InlineNote testId="inspector-view-only-note">
          View only — object position, size, finish and visibility can&rsquo;t be changed with your
          current access.
        </InlineNote>
      )}

      {isCustom && item.modelAvailable === false && (
        <InlineNote tone="error" testId="model-unavailable-notice">
          This model is no longer in your library, so it can&apos;t load in 3D. The placement and
          its transform stay saved. Remove it or re-upload the model to restore previews.
        </InlineNote>
      )}

      <CommitInput
        id="item-label"
        testId="item-label-input"
        label={isCustom ? "Instance name" : "Display label"}
        value={item.label ?? ""}
        placeholder={isCustom ? "Name this placement" : "Optional label"}
        maxLength={80}
        disabled={!canEdit}
        onCommit={(next) => {
          if (!commitItem({ label: next.slice(0, 80) })) return false;
          return true;
        }}
      />
      {isCustom && (
        <p className="-mt-2 text-[0.68rem] leading-relaxed text-taupe">
          Renaming this placed copy doesn&apos;t change the model&apos;s name in My Models.
        </p>
      )}

      <div>
        <SubHeading>Position &amp; rotation</SubHeading>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            id="item-x"
            testId="item-x-input"
            label={`X in room (${unitLabel(unit)})`}
            value={round3(item.x)}
            step="any"
            disabled={!canEdit}
            onCommit={(value) => commitItem({ x: value })}
          />
          <NumberField
            id="item-y"
            testId="item-y-input"
            label={`Y in room (${unitLabel(unit)})`}
            value={round3(item.y)}
            step="any"
            disabled={!canEdit}
            onCommit={(value) => commitItem({ y: value })}
          />
          <NumberField
            id="item-rotation"
            testId="item-rotation-input"
            label="Rotation"
            value={round3(item.rotation ?? 0)}
            step="any"
            suffix="deg"
            disabled={!canEdit}
            onCommit={(value) => commitItem({ rotation: round3(value) })}
          />
          <label className="flex items-end pb-2">
            <span className="flex cursor-pointer items-center gap-2 font-sans text-[0.68rem] leading-snug text-charcoal">
              <input
                type="checkbox"
                data-testid="item-lock-aspect"
                checked={lockAspect}
                disabled={!canEdit}
                onChange={(event) => setLockAspect(event.target.checked)}
                className="h-4 w-4 accent-[#24211d]"
              />
              Keep proportions
            </span>
          </label>
        </div>
      </div>

      <div>
        <SubHeading>Size</SubHeading>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <NumberField
            id="item-width"
            testId="item-width-input"
            label={`Width (${unitLabel(unit)})`}
            value={round3(item.width)}
            min={minSize}
            step="any"
            disabled={!canEdit}
            onCommit={(value) => handleResize("width", value)}
          />
          <NumberField
            id="item-height"
            testId="item-height-input"
            label={`Depth (${unitLabel(unit)})`}
            value={round3(item.height)}
            min={minSize}
            step="any"
            disabled={!canEdit}
            onCommit={(value) => handleResize("height", value)}
          />
        </div>
        {isCustom && (
          <p className="mt-2 text-[0.68rem] leading-relaxed text-taupe">
            The uploaded model is fitted to this footprint. Enable Keep proportions to resize its
            width and depth together.
          </p>
        )}
      </div>

      {!isCustom && (
        <label className="block" htmlFor="item-finish">
          <span className={FP_LABEL}>Finish</span>
          <select
            id="item-finish"
            data-testid="item-finish-select"
            disabled={!canEdit}
            className={`${FP_SELECT} mt-1.5`}
            value={item.properties?.finish ?? "linen"}
            onChange={(event) =>
              commitItem({ properties: { ...(item.properties ?? {}), finish: event.target.value } })
            }
          >
            {FINISHES.map((finish) => (
              <option key={finish.id} value={finish.id}>
                {finish.name}
              </option>
            ))}
          </select>
        </label>
      )}

      {isCustom && (
        <div className="rounded-2xl border border-charcoal/8 bg-linen/70 p-3.5">
          <p className={FP_LABEL}>Library model</p>
          <p className="mt-1.5 break-all font-sans text-[0.8rem] leading-relaxed text-charcoal">
            {item.label || "Custom model"}{" "}
            <span className="text-taupe">
              &middot; {item.modelAvailable === false ? "Unavailable" : "Available in My Models"}
            </span>
          </p>
          {canEdit && item.modelAvailable !== false && (
            <button
              type="button"
              className="mt-2 font-sans text-[0.76rem] font-semibold text-terracotta underline-offset-4 hover:underline"
              onClick={async () => {
                try {
                  await modelsApi.get(item.modelId);
                  onNotice?.("This model is still in your library. Use My Models to rename or replace it.");
                } catch (error) {
                  if (error?.status === 404) {
                    commitItem({ modelAvailable: false });
                    onNotice?.("This model is no longer in My Models.");
                  } else {
                    onNotice?.(error?.message || "We couldn't check that model just now.");
                  }
                }
              }}
            >
              Check library model
            </button>
          )}
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-charcoal/8 bg-linen/50 px-3 py-2.5 font-sans text-[0.76rem] text-charcoal transition-colors hover:border-charcoal/20">
          <input
            type="checkbox"
            data-testid="item-hidden-toggle"
            checked={item.hidden === true}
            disabled={!canEdit}
            onChange={(event) => commitItem({ hidden: event.target.checked || undefined })}
            className="h-4 w-4 accent-[#24211d]"
          />
          Hide in 2D &amp; 3D
        </label>
        <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-charcoal/8 bg-linen/50 px-3 py-2.5 font-sans text-[0.76rem] text-charcoal transition-colors hover:border-charcoal/20">
          <input
            type="checkbox"
            data-testid="item-locked-toggle"
            checked={item.locked === true}
            disabled={!canEdit}
            onChange={(event) => commitItem({ locked: event.target.checked || undefined })}
            className="h-4 w-4 accent-[#24211d]"
          />
          Lock position
        </label>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-charcoal/10 pt-4">
        {canEdit && (
          <>
            <button
              type="button"
              className={FP_BTN_OUTLINE}
              data-testid="duplicate-item"
              onClick={handleDuplicate}
            >
              <CopyIcon className="h-3.5 w-3.5" />
              Duplicate
            </button>
            <button
              type="button"
              className={FP_BTN_DANGER}
              data-testid="delete-item"
              onClick={handleDelete}
            >
              <TrashIcon className="h-3.5 w-3.5" />
              Remove
            </button>
          </>
        )}
        <button
          type="button"
          className="inline-flex h-8 items-center rounded-lg px-2.5 font-sans text-[0.76rem] font-semibold text-taupe transition-colors hover:bg-parchment hover:text-charcoal"
          onClick={() => {
            onSelectItem(null);
            onSelectConnection(null);
            if (room) onSelectRoom(room.id);
          }}
        >
          Back to room
        </button>
      </div>
    </div>
  );
}

export { deleteConnection };
