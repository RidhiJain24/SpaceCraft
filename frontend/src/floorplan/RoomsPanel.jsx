import { useMemo } from "react";
import { CopyIcon, PlusIcon, TrashIcon } from "../components/ui/Icons";
import {
  CONNECTION_SHORT_LABELS,
  FLOOR_LIMITS,
  FLOOR_UNITS,
  MATERIAL_CATEGORIES,
  MATERIAL_CATEGORY_LABELS,
  PLAN_LIMITS,
  ROOM_TYPES,
  ROOM_TYPE_FILLS,
  ROOM_TYPE_LABELS,
  formatMeasurement,
  formatNumber,
  unitLabel,
  unitName,
} from "./constants";
import {
  computeSharedWalls,
  edgeAngleDegrees,
  edgeLength,
  polygonArea,
  polygonPerimeter,
} from "./geometry";
import {
  addExteriorOpening,
  addInteriorOpening,
  addVertexAtEdgeMidpoint,
  deleteConnection,
  deleteRoomFromPlan,
  exteriorEdgesForRoom,
  removeVertexFromRoom,
  resizeRoomInPlan,
  updateConnectionWithValidation,
  updateRoomEdge,
  updateRoomVertexAbsolute,
} from "./planUtils";
import {
  CommitInput,
  FP_BTN,
  FP_BTN_DANGER,
  FP_BTN_OUTLINE,
  FP_BTN_QUIET,
  FP_INPUT,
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

export default function RoomsPanel({
  plan,
  canEdit = true,
  selectedRoomId,
  selectedConnectionId,
  selectedVertex,
  onSelectRoom,
  onSelectConnection,
  onSelectVertex,
  onCommitPlan,
  onAddRoom,
  onDuplicateRoom,
  onDeleteRoom,
  onUnitChange,
  onNotice,
}) {
  const rooms = plan.rooms ?? [];
  const room = rooms.find((entry) => entry.id === selectedRoomId) ?? null;
  const unit = plan.unit;
  const sharedWalls = useMemo(() => computeSharedWalls(rooms), [rooms]);
  const roomSharedWalls = useMemo(
    () => sharedWalls.filter((wall) => wall.roomA === room?.id || wall.roomB === room?.id),
    [sharedWalls, room?.id],
  );
  const exteriorEdges = useMemo(
    () => (room ? exteriorEdgesForRoom(plan, room) : []),
    [plan, room],
  );
  const roomConnections = useMemo(
    () =>
      (plan.connections ?? []).filter(
        (connection) => connection.fromRoomId === room?.id || connection.toRoomId === room?.id,
      ),
    [plan.connections, room?.id],
  );
  const materials = plan.pricing?.materials ?? [];
  const totalArea = rooms.reduce((sum, entry) => sum + polygonArea(entry.polygon), 0);
  const maxRoomsReached = rooms.length >= PLAN_LIMITS.maxRooms;

  const commitRoom = (nextRoom, options) =>
    onCommitPlan(
      {
        ...plan,
        rooms: rooms.map((entry) => (entry.id === nextRoom.id ? nextRoom : entry)),
      },
      options,
    );

  const commitRoomPatch = (patch, options) => {
    if (!room) return false;
    return commitRoom({ ...room, ...patch }, options);
  };

  const handleEdge = (edgeIndex, patch) => {
    if (!room) return;
    const nextRoom = updateRoomEdge(room, edgeIndex, patch);
    if (!nextRoom) {
      onNotice?.("That wall measurement would cross or collapse the room boundary.");
      return false;
    }
    return commitRoom(nextRoom);
  };

  const handleVertex = (vertexIndex, axis, value) => {
    if (!room) return false;
    const currentAbs = {
      x: round3(room.x + room.polygon[vertexIndex].x),
      y: round3(room.y + room.polygon[vertexIndex].y),
    };
    const absPoint = { ...currentAbs, [axis]: value };
    const nextRoom = updateRoomVertexAbsolute(room, vertexIndex, absPoint);
    if (!nextRoom) {
      onNotice?.("That corner would make the boundary cross itself or leave the floor.");
      return false;
    }
    return commitRoom(nextRoom, { keepVertex: { roomId: room.id, index: vertexIndex } });
  };

  const handleAddVertex = (edgeIndex) => {
    if (!room) return;
    const nextRoom = addVertexAtEdgeMidpoint(room, edgeIndex);
    if (!nextRoom) {
      onNotice?.(`A room can have at most ${PLAN_LIMITS.maxVerticesPerRoom} corners.`);
      return;
    }
    if (commitRoom(nextRoom, { keepVertex: { roomId: room.id, index: edgeIndex + 1 } })) {
      onNotice?.("Point added at the middle of the wall.");
    }
  };

  const handleRemoveVertex = (vertexIndex) => {
    if (!room) return;
    const nextRoom = removeVertexFromRoom(room, vertexIndex);
    if (!nextRoom) {
      onNotice?.("A room needs at least three corners, and the remaining boundary must stay simple.");
      return;
    }
    onSelectVertex?.(null);
    if (commitRoom(nextRoom)) onNotice?.("Corner removed.");
  };

  const handleAddInterior = (wall, type) => {
    const result = addInteriorOpening(plan, wall, type);
    if (result.error) {
      onNotice?.(result.error);
      return;
    }
    if (onCommitPlan(result.plan)) {
      onSelectConnection?.(result.connection.id);
      onSelectRoom?.(room.id);
      onSelectVertex?.(null);
    }
  };

  const handleAddExterior = (edgeIndex, type) => {
    const result = addExteriorOpening(plan, room.id, edgeIndex, type);
    if (result.error) {
      onNotice?.(result.error);
      return;
    }
    if (onCommitPlan(result.plan)) {
      onSelectConnection?.(result.connection.id);
      onSelectVertex?.(null);
    }
  };

  const handleDeleteConnection = (connectionId) => {
    if (onCommitPlan(deleteConnection(plan, connectionId))) {
      if (selectedConnectionId === connectionId) onSelectConnection?.(null);
      onNotice?.("Opening removed.");
    }
  };

  const handleConnectionType = (connection, nextType) => {
    const patch = { type: nextType };
    if (nextType === "entrance" || nextType === "window") {
      if (connection.fromRoomId !== room.id) {
        onNotice?.("Exterior openings can only be changed from the room they belong to.");
        return false;
      }
    }
    const result = updateConnectionWithValidation(plan, connection.id, patch);
    if (result.error) {
      onNotice?.(result.error);
      return false;
    }
    return onCommitPlan(result.plan);
  };

  const handleFloorDimension = (field, value) => {
    const limits = FLOOR_LIMITS[unit] ?? FLOOR_LIMITS.m;
    if (value < limits.min || value > limits.max) {
      onNotice?.(`Floor ${field} must be between ${limits.min} and ${limits.max} ${unitName(unit)}.`);
      return false;
    }
    return onCommitPlan({ ...plan, [field]: value });
  };

  return (
    <div className="flex flex-col gap-6" data-testid="rooms-panel" data-can-edit={canEdit ? "true" : "false"}>
      {!canEdit && (
        <InlineNote testId="rooms-view-only-note">
          View only — you can inspect rooms and openings, but only the owner or an Editor can make
          changes.
        </InlineNote>
      )}
      <section aria-labelledby="floor-shell-heading">
        <PanelHeading eyebrow="Floor shell" title="Floor & rooms" />
        <div className="mt-4 rounded-2xl border border-charcoal/8 bg-linen/70 p-4">
          <div className="flex items-center justify-between gap-3">
            <span className={FP_LABEL}>Floor unit</span>
            <div
              className="flex rounded-xl border border-charcoal/10 bg-cream p-0.5"
              role="group"
              aria-label="Floor measurement unit"
            >
              {FLOOR_UNITS.map((option) => (
                <button
                  key={option}
                  type="button"
                  data-testid={`floor-unit-${option}`}
                  aria-pressed={unit === option}
                  disabled={!canEdit}
                  onClick={() => onUnitChange(option)}
                  className={`h-8 rounded-lg px-3 font-sans text-[0.74rem] font-semibold transition-all ${
                    unit === option
                      ? "bg-espresso text-ivory shadow-sm"
                      : "text-taupe hover:text-charcoal"
                  }`}
                >
                  {unitLabel(option)}
                </button>
              ))}
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-3">
            <NumberField
              id="floor-width"
              testId="floor-width-input"
              label={`Width (${unitLabel(unit)})`}
              value={plan.width}
              min={FLOOR_LIMITS[unit].min}
              max={FLOOR_LIMITS[unit].max}
              disabled={!canEdit}
              onCommit={(value) => handleFloorDimension("width", value)}
            />
            <NumberField
              id="floor-length"
              testId="floor-length-input"
              label={`Length (${unitLabel(unit)})`}
              value={plan.length}
              min={FLOOR_LIMITS[unit].min}
              max={FLOOR_LIMITS[unit].max}
              disabled={!canEdit}
              onCommit={(value) => handleFloorDimension("length", value)}
            />
          </div>
          <p className="mt-3 font-sans text-[0.76rem] font-medium text-charcoal/80">
            {rooms.length} / {PLAN_LIMITS.maxRooms} rooms &middot; {formatNumber(totalArea, 1)}{" "}
            {unitLabel(unit)}&sup2; floor area
          </p>
          <p className="mt-1 text-[0.74rem] leading-relaxed text-taupe">
            Changing the unit converts the floor, rooms, furniture and openings. Cost rates stay per
            square metre.
          </p>
        </div>
      </section>

      <section aria-labelledby="room-list-heading">
        <SubHeading
          right={
            canEdit ? (
              <button
                type="button"
                data-testid="open-add-room"
                onClick={onAddRoom}
                disabled={maxRoomsReached}
                className={`${FP_BTN} h-8 px-3`}
              >
                <PlusIcon className="h-3.5 w-3.5" />
                Add room
              </button>
            ) : null
          }
        >
          <span id="room-list-heading">Rooms</span>
        </SubHeading>

        {rooms.length === 0 ? (
          <div className="mt-3 rounded-2xl border border-dashed border-charcoal/20 bg-linen/60 p-4">
            <p className="text-[0.82rem] leading-relaxed text-taupe">
              No rooms yet. Add a rectangular, square or L-shaped room, or draw a custom polygon on
              the floor.
            </p>
            {canEdit && (
              <button type="button" className={`${FP_BTN_OUTLINE} mt-3`} onClick={onAddRoom}>
                <PlusIcon className="h-3.5 w-3.5" />
                Add your first room
              </button>
            )}
          </div>
        ) : (
          <ul className="mt-3 space-y-2" data-testid="room-list">
            {rooms.map((entry) => {
              const active = entry.id === selectedRoomId;
              return (
                <li key={entry.id}>
                  <div
                    className={`flex items-stretch overflow-hidden rounded-xl border transition-all duration-200 ${
                      active
                        ? "border-espresso/50 bg-parchment/70 shadow-[0_6px_16px_-12px_rgba(39,34,29,0.45)]"
                        : "border-charcoal/10 bg-cream hover:border-charcoal/25 hover:bg-linen/50"
                    }`}
                  >
                    <button
                      type="button"
                      data-testid={`room-row-${entry.id}`}
                      data-room-name={entry.name}
                      aria-pressed={active}
                      onClick={() => {
                        onSelectRoom(entry.id);
                        onSelectConnection(null);
                        onSelectVertex(null);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 px-3 py-3 text-left"
                    >
                      <span
                        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-charcoal/15 shadow-inner"
                        style={{ background: ROOM_TYPE_FILLS[entry.type] ?? "#dccdb9" }}
                        aria-hidden="true"
                      >
                        <span className="h-2 w-2 rounded-full border border-charcoal/25 bg-cream/50" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-sans text-[0.86rem] font-semibold leading-tight text-charcoal">
                          {entry.name}
                        </span>
                        <span className="mt-1 block truncate font-sans text-[0.72rem] text-taupe">
                          {ROOM_TYPE_LABELS[entry.type] ?? "Room"} &middot;{" "}
                          {formatNumber(polygonArea(entry.polygon), 1)} {unitLabel(unit)}&sup2;
                        </span>
                      </span>
                    </button>
                    {canEdit && (
                      <div className="flex shrink-0 items-center gap-0.5 pr-1.5">
                        <button
                          type="button"
                          aria-label={`Duplicate ${entry.name}`}
                          title="Duplicate room"
                          data-testid={`duplicate-room-${entry.id}`}
                          onClick={() => onDuplicateRoom(entry.id)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-taupe transition-colors hover:bg-cream hover:text-charcoal"
                        >
                          <CopyIcon className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Delete ${entry.name}`}
                          title="Delete room"
                          data-testid={`delete-room-${entry.id}`}
                          onClick={() => onDeleteRoom(entry)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-taupe transition-colors hover:bg-terracotta/10 hover:text-terracotta"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {room && (
        <section
          aria-labelledby="room-inspector-heading"
          className="border-t border-charcoal/10 pt-5"
          data-testid="room-inspector"
          data-room-id={room.id}
        >
          <SubHeading>
            <span id="room-inspector-heading">Selected room</span>
          </SubHeading>

          <div className="mt-4 space-y-4">
            <div className="grid grid-cols-[1fr_auto] gap-3">
              <CommitInput
                id="room-name"
                testId="room-name-input"
                label="Room name"
                value={room.name}
                maxLength={80}
                disabled={!canEdit}
                onCommit={(next) => commitRoomPatch({ name: next })}
              />
              <label className="block" htmlFor="room-type">
                <span className={FP_LABEL}>Room type</span>
                <select
                  id="room-type"
                  data-testid="room-type-select"
                  disabled={!canEdit}
                  className={`${FP_SELECT} mt-1.5`}
                  value={room.type}
                  onChange={(event) => commitRoomPatch({ type: event.target.value })}
                >
                  {ROOM_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <NumberField
                id="room-x"
                testId="room-x-input"
                label={`Origin X (${unitLabel(unit)})`}
                value={room.x}
                min={0}
                max={plan.width}
                disabled={!canEdit}
                onCommit={(value) => commitRoomPatch({ x: value })}
              />
              <NumberField
                id="room-y"
                testId="room-y-input"
                label={`Origin Y (${unitLabel(unit)})`}
                value={room.y}
                min={0}
                max={plan.length}
                disabled={!canEdit}
                onCommit={(value) => commitRoomPatch({ y: value })}
              />
              <NumberField
                id="room-width"
                testId="room-width-input"
                label={`Width (${unitLabel(unit)})`}
                value={room.width}
                min={PLAN_LIMITS.minRoomEdge[unit]}
                max={plan.width}
                disabled={!canEdit}
                onCommit={(value) => {
                  const result = resizeRoomInPlan(plan, room.id, value, room.length);
                  if (!result.plan) {
                    onNotice?.(result.error || "That room width is not valid for this boundary.");
                    return false;
                  }
                  if (!onCommitPlan(result.plan)) {
                    onNotice?.("That width would cross another room, leave the floor or push furniture outside.");
                    return false;
                  }
                  return true;
                }}
              />
              <NumberField
                id="room-length"
                testId="room-length-input"
                label={`Length (${unitLabel(unit)})`}
                value={room.length}
                min={PLAN_LIMITS.minRoomEdge[unit]}
                max={plan.length}
                disabled={!canEdit}
                onCommit={(value) => {
                  const result = resizeRoomInPlan(plan, room.id, room.width, value);
                  if (!result.plan) {
                    onNotice?.(result.error || "That room length is not valid for this boundary.");
                    return false;
                  }
                  if (!onCommitPlan(result.plan)) {
                    onNotice?.("That length would cross another room, leave the floor or push furniture outside.");
                    return false;
                  }
                  return true;
                }}
              />
            </div>

            <p
              className="rounded-r-xl border-l-2 border-terracotta/40 bg-linen/80 px-3.5 py-2.5 text-[0.76rem] leading-relaxed text-taupe"
              data-testid="room-stats"
            >
              <span className="font-semibold text-charcoal">
                {formatNumber(polygonArea(room.polygon), 2)} {unitLabel(unit)}&sup2;
              </span>{" "}
              floor area &middot; {formatNumber(polygonPerimeter(room.polygon), 2)} {unitLabel(unit)}{" "}
              wall perimeter &middot; {room.polygon.length} corners
            </p>

            <div>
              <SubHeading>Room finishes</SubHeading>
              <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
                {MATERIAL_CATEGORIES.map((category) => {
                  const field = `${category}MaterialId`;
                  const options = materials.filter((material) => material.category === category);
                  return (
                    <label key={category} className="block" htmlFor={`room-finish-${category}`}>
                      <span className={FP_LABEL}>{MATERIAL_CATEGORY_LABELS[category]}</span>
                      <select
                        id={`room-finish-${category}`}
                        data-testid={`room-finish-${category}`}
                        disabled={!canEdit}
                        className={`${FP_SELECT} mt-1.5`}
                        value={room[field] ?? ""}
                        onChange={(event) => commitRoomPatch({ [field]: event.target.value })}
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

            <div>
              <SubHeading>Walls &amp; measurements</SubHeading>
              <p className="mt-2 text-[0.7rem] leading-relaxed text-taupe">
                {canEdit
                  ? "Edit any wall length or angle. Double-click a wall on the plan to add a corner."
                  : "Wall lengths and angles for this room."}
              </p>
              <div className="mt-3 space-y-2" data-testid="wall-list">
                {(room.polygon ?? []).map((point, edgeIndex) => {
                  const nextIndex = (edgeIndex + 1) % room.polygon.length;
                  const edgeSelectable =
                    selectedVertex?.roomId === room.id && selectedVertex?.index === edgeIndex;
                  return (
                    <div
                      key={`wall-row-${edgeIndex}`}
                      className={`rounded-xl border p-3 ${
                        edgeSelectable
                          ? "border-terracotta/50 bg-terracotta/[0.05]"
                          : "border-charcoal/10 bg-linen/45"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-sans text-[0.76rem] font-semibold text-charcoal">
                          Wall {edgeIndex + 1} &rarr; {nextIndex + 1}
                        </span>
                        {canEdit && (
                          <button
                            type="button"
                            onClick={() => handleAddVertex(edgeIndex)}
                            data-testid={`add-vertex-edge-${edgeIndex}`}
                            className="rounded-md px-1.5 py-0.5 font-sans text-[0.72rem] font-semibold text-terracotta transition-colors hover:bg-terracotta/10"
                          >
                            + Add point
                          </button>
                        )}
                      </div>
                      <div className="mt-2 grid grid-cols-2 gap-2">
                        <NumberField
                          id={`wall-length-${edgeIndex}`}
                          testId={`wall-length-${edgeIndex}`}
                          ariaLabel={`Wall ${edgeIndex + 1} length`}
                          value={round3(edgeLength(room, edgeIndex))}
                          min={PLAN_LIMITS.minRoomEdge[unit]}
                          step="any"
                          suffix={unitLabel(unit)}
                          disabled={!canEdit}
                          onCommit={(value) => handleEdge(edgeIndex, { length: value })}
                        />
                        <NumberField
                          id={`wall-angle-${edgeIndex}`}
                          testId={`wall-angle-${edgeIndex}`}
                          ariaLabel={`Wall ${edgeIndex + 1} angle`}
                          value={round3(edgeAngleDegrees(room, edgeIndex))}
                          step="any"
                          suffix="deg"
                          disabled={!canEdit}
                          onCommit={(value) => handleEdge(edgeIndex, { angle: value })}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <SubHeading>Corners</SubHeading>
              <p className="mt-2 text-[0.7rem] leading-relaxed text-taupe">
                {canEdit
                  ? "Drag handles on the plan, or type exact floor coordinates. Remove corners to simplify custom shapes."
                  : "Corner coordinates for this room."}
              </p>
              <div className="mt-3 space-y-2" data-testid="vertex-list">
                {(room.polygon ?? []).map((point, vertexIndex) => {
                  const absX = round3(room.x + point.x);
                  const absY = round3(room.y + point.y);
                  const active =
                    selectedVertex?.roomId === room.id && selectedVertex?.index === vertexIndex;
                  return (
                    <div
                      key={`vertex-row-${vertexIndex}`}
                      className={`flex items-end gap-2 rounded-xl border p-2.5 ${
                        active ? "border-terracotta/50 bg-terracotta/[0.05]" : "border-charcoal/10 bg-linen/40"
                      }`}
                    >
                      <span className="flex h-9 w-5 shrink-0 items-center justify-center font-sans text-[0.74rem] font-semibold text-taupe">
                        {vertexIndex + 1}
                      </span>
                      <NumberField
                        id={`vertex-x-${vertexIndex}`}
                        testId={`vertex-x-${vertexIndex}`}
                        ariaLabel={`Corner ${vertexIndex + 1} X`}
                        value={absX}
                        disabled={!canEdit}
                        onCommit={(value) => handleVertex(vertexIndex, "x", value)}
                        className="flex-1"
                      />
                      <NumberField
                        id={`vertex-y-${vertexIndex}`}
                        testId={`vertex-y-${vertexIndex}`}
                        ariaLabel={`Corner ${vertexIndex + 1} Y`}
                        value={absY}
                        disabled={!canEdit}
                        onCommit={(value) => handleVertex(vertexIndex, "y", value)}
                        className="flex-1"
                      />
                      {canEdit && (
                        <button
                          type="button"
                          disabled={room.polygon.length <= 3}
                          aria-label={`Remove corner ${vertexIndex + 1}`}
                          data-testid={`remove-vertex-${vertexIndex}`}
                          onClick={() => handleRemoveVertex(vertexIndex)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-charcoal/12 text-taupe transition-colors hover:border-terracotta hover:bg-terracotta hover:text-ivory disabled:cursor-not-allowed disabled:opacity-30"
                        >
                          <TrashIcon className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <SubHeading>Openings</SubHeading>
              <p className="mt-2 text-[0.7rem] leading-relaxed text-taupe">
                Openings cut real gaps in walls and appear as doors, entrances or windows in 3D.
              </p>

              {roomConnections.length > 0 ? (
                <ul className="mt-3 space-y-2" data-testid="room-openings">
                  {roomConnections.map((connection) => {
                    const other = rooms.find(
                      (entry) =>
                        entry.id ===
                        (connection.fromRoomId === room.id
                          ? connection.toRoomId
                          : connection.fromRoomId),
                    );
                    const active = connection.id === selectedConnectionId;
                    return (
                      <li
                        key={connection.id}
                        className={`rounded-xl border p-3 ${active ? "border-terracotta/50 bg-terracotta/[0.05]" : "border-charcoal/10 bg-linen/40"}`}
                        data-testid={`opening-row-${connection.id}`}
                        data-opening-type={connection.type}
                      >
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              onSelectConnection(connection.id);
                              onSelectVertex(null);
                            }}
                            className="min-w-0 flex-1 text-left"
                          >
                            <span className="block truncate font-sans text-[0.8rem] font-semibold text-charcoal">
                              {CONNECTION_SHORT_LABELS[connection.type] ?? connection.type}
                              {other ? ` \u00b7 ${other.name}` : ""}
                            </span>
                            <span className="mt-0.5 block font-sans text-[0.72rem] text-taupe">
                              {formatMeasurement(connection.width, unit)} wide
                            </span>
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              aria-label={`Delete ${CONNECTION_SHORT_LABELS[connection.type] ?? "opening"}`}
                              data-testid={`delete-opening-${connection.id}`}
                              onClick={() => handleDeleteConnection(connection.id)}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-taupe transition-colors hover:bg-terracotta/10 hover:text-terracotta"
                            >
                              <TrashIcon className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                        <label className="mt-2 block" htmlFor={`opening-type-${connection.id}`}>
                          <span className="sr-only">Opening type</span>
                          <select
                            id={`opening-type-${connection.id}`}
                            data-testid={`opening-type-${connection.id}`}
                            value={connection.type}
                            disabled={!canEdit}
                            onChange={(event) => handleConnectionType(connection, event.target.value)}
                            className={`${FP_SELECT} h-8 text-[0.76rem]`}
                          >
                            {(connection.type === "door" || connection.type === "passage") && (
                              <>
                                <option value="door">Interior door</option>
                                <option value="passage">Passage / archway</option>
                              </>
                            )}
                            {(connection.type === "entrance" || connection.type === "window") && (
                              <>
                                <option value="entrance">Main entrance</option>
                                <option value="window">Window</option>
                              </>
                            )}
                          </select>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-3 text-[0.72rem] italic text-taupe/80">No openings in this room yet.</p>
              )}

              <div className="mt-4">
                <SubHeading>Connect to a shared wall</SubHeading>
                {roomSharedWalls.length === 0 ? (
                  <p className="mt-2 text-[0.7rem] leading-relaxed text-taupe">
                    Move this room so it touches another room along a wall to add a connecting door or
                    passage.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2" data-testid="shared-wall-options">
                    {roomSharedWalls.map((wall) => {
                      const otherId = wall.roomA === room.id ? wall.roomB : wall.roomA;
                      const other = rooms.find((entry) => entry.id === otherId);
                      return (
                        <li key={wall.id} className="rounded-xl border border-charcoal/10 bg-linen/45 p-3">
                          <p className="font-sans text-[0.78rem] font-semibold text-charcoal">
                            Shared with {other?.name ?? "room"} &middot;{" "}
                            {formatNumber(wall.length, 2)} {unitLabel(unit)}
                          </p>
                          {canEdit ? (
                            <div className="mt-2 flex flex-wrap gap-2">
                              <button
                                type="button"
                                data-testid={`add-door-${wall.id}`}
                                onClick={() => handleAddInterior(wall, "door")}
                                className={`${FP_BTN_OUTLINE} h-8 px-3`}
                              >
                                + Door
                              </button>
                              <button
                                type="button"
                                data-testid={`add-passage-${wall.id}`}
                                onClick={() => handleAddInterior(wall, "passage")}
                                className={`${FP_BTN_OUTLINE} h-8 px-3`}
                              >
                                + Passage
                              </button>
                            </div>
                          ) : (
                            <p className="mt-1.5 text-[0.7rem] italic text-taupe/80">
                              Editing access is needed to add a door or passage here.
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="mt-4">
                <SubHeading>Exterior walls</SubHeading>
                {exteriorEdges.length === 0 ? (
                  <p className="mt-2 text-[0.7rem] leading-relaxed text-taupe">
                    No exterior wall on this room has enough free length for an entrance or window.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2" data-testid="exterior-wall-options">
                    {exteriorEdges.map((edge) => (
                      <li key={`exterior-${edge.edgeIndex}`} className="rounded-xl border border-charcoal/10 bg-linen/45 p-3">
                        <p className="font-sans text-[0.78rem] font-semibold text-charcoal">
                          Wall {edge.edgeIndex + 1} &rarr; {(edge.edgeIndex + 1) % room.polygon.length + 1}{" "}
                          &middot; {formatNumber(edge.freeLength, 2)} {unitLabel(unit)} free
                        </p>
                        {canEdit ? (
                          <div className="mt-2 flex flex-wrap gap-2">
                            <button
                              type="button"
                              data-testid={`add-entrance-edge-${edge.edgeIndex}`}
                              onClick={() => handleAddExterior(edge.edgeIndex, "entrance")}
                              className={`${FP_BTN_OUTLINE} h-8 px-3`}
                            >
                              + Entrance
                            </button>
                            <button
                              type="button"
                              data-testid={`add-window-edge-${edge.edgeIndex}`}
                              onClick={() => handleAddExterior(edge.edgeIndex, "window")}
                              className={`${FP_BTN_OUTLINE} h-8 px-3`}
                            >
                              + Window
                            </button>
                          </div>
                        ) : (
                          <p className="mt-1.5 text-[0.7rem] italic text-taupe/80">
                            Editing access is needed to add an entrance or window here.
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {canEdit && (
              <div className="flex flex-wrap items-center gap-2 border-t border-charcoal/10 pt-4">
                <button
                  type="button"
                  className={FP_BTN_OUTLINE}
                  data-testid="remove-selected-room"
                  onClick={() => onDeleteRoom?.(room)}
                >
                  Remove room
                </button>
                <span className="font-sans text-[0.76rem] leading-relaxed text-taupe">
                  Or use the delete button beside the room above.
                </span>
              </div>
            )}
          </div>
        </section>
      )}

      {!room && rooms.length > 0 && (
        <p className="rounded-xl border border-dashed border-charcoal/20 bg-linen/50 px-4 py-3 font-sans text-[0.8rem] leading-relaxed text-taupe">
          Select a room on the plan or in the list to {canEdit ? "edit" : "inspect"} its walls,
          finishes and openings.
        </p>
      )}
    </div>
  );
}
