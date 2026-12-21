import { memo, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useAssets } from "./AssetContext";
import { ArchitectureElement3D } from "./Architecture3D";
import { FLOOR_THICKNESS, ROOM_HEIGHT, WALL_THICKNESS } from "./constants";
import {
  WALLS,
  buildBaseboardSegments,
  buildWallPieces,
  getElementOffsetMetres,
  getWallLengthMetres,
  getWallOpenings,
  isOpeningItem,
} from "./openingLayout";

const T = WALL_THICKNESS;
const WALL_COLOR = "#ebe2d5";
const FLOOR_COLOR = "#c9ad88";
const SEAM_COLOR = "#ad916d";
const TRIM_COLOR = "#f4efe6";
const BASEBOARD_H = 0.11;
const BASEBOARD_T = 0.024;
const PLANK_SPACING = 0.72;

function round4(value) {
  return Math.round((value + Number.EPSILON) * 10000) / 10000;
}

function buildWallLayout(wall, room, items, factor, widthM, roomLengthM) {
  const horizontal = wall === "top" || wall === "bottom";
  const lengthM = getWallLengthMetres(wall, room, factor);
  const openings = getWallOpenings(wall, room, items, factor, lengthM);
  const bounds = horizontal
    ? { start: -T, end: lengthM + T }
    : { start: 0, end: lengthM };
  const pieces = buildWallPieces(lengthM, openings, T, ROOM_HEIGHT, bounds);
  const baseboardBounds = horizontal
    ? { start: 0, end: lengthM }
    : { start: BASEBOARD_T, end: Math.max(BASEBOARD_T, lengthM - BASEBOARD_T) };
  const baseboards = buildBaseboardSegments(lengthM, openings, baseboardBounds);
  const elements = items
    .filter(
      (item) =>
        item &&
        item.wall === wall &&
        item.hidden !== true &&
        isOpeningItem(item) &&
        Number(item.width) > 0,
    )
    .map((item) => ({
      item,
      offsetM: getElementOffsetMetres(item, room, factor),
      widthM: Math.max(0.01, Number(item.width) * factor),
    }));

  const transforms = {
    top: { position: [0, 0, 0], rotationY: 0 },
    right: { position: [widthM, 0, 0], rotationY: -Math.PI / 2 },
    bottom: { position: [widthM, 0, roomLengthM], rotationY: Math.PI },
    left: { position: [0, 0, roomLengthM], rotationY: Math.PI / 2 },
  };

  return {
    wall,
    lengthM,
    bounds,
    openings,
    pieces,
    baseboards,
    elements,
    transform: transforms[wall],
  };
}

// Builds the room shell from real dimensions: floor slab, four walls with
// openings cut out of the wall geometry, baseboards and wall-attached door and
// window assemblies. Walls between the camera and the interior are hidden so
// the room reads as a walk-in dollhouse without changing their geometry.
export const Room3D = memo(function Room3D({
  room,
  items,
  factor,
  selectedId,
  onSelect,
}) {
  const assets = useAssets();
  const widthM = room.width * factor;
  const lengthM = room.length * factor;
  const wallRefs = useRef({});

  const walls = useMemo(
    () =>
      WALLS.map((wall) =>
        buildWallLayout(wall, room, items, factor, widthM, lengthM),
      ),
    [room, items, factor, widthM, lengthM],
  );

  const seams = useMemo(() => {
    if (widthM < 1.4) return [];
    const count = Math.floor(widthM / PLANK_SPACING);
    if (count < 1) return [];
    const spacing = widthM / (count + 1);
    return Array.from({ length: count }, (_, i) => round4(spacing * (i + 1)));
  }, [widthM]);

  const wallMaterial = assets.material(WALL_COLOR, { roughness: 0.94 });
  const floorMaterial = assets.material(FLOOR_COLOR, { roughness: 0.8 });
  const seamMaterial = assets.material(SEAM_COLOR, { roughness: 0.88 });
  const trimMaterial = assets.material(TRIM_COLOR, { roughness: 0.55 });
  const box = assets.geometry("box");

  useFrame((state) => {
    const { x, z } = state.camera.position;
    const near = {
      top: z < -0.04,
      right: x > widthM + 0.04,
      bottom: z > lengthM + 0.04,
      left: x < -0.04,
    };
    let changed = false;
    for (const wall of WALLS) {
      const node = wallRefs.current[wall];
      if (!node) continue;
      const hide = near[wall];
      const visible = !hide;
      if (node.visible !== visible) {
        node.visible = visible;
        changed = true;
      }
      if (node.userData.cutaway !== hide) {
        node.userData.cutaway = hide;
      }
    }
    // Near walls are hidden for the walk-in cutaway; refresh the (otherwise
    // static) shadow map only when the cutaway set changes.
    if (changed) state.gl.shadowMap.needsUpdate = true;
  });

  const handleDeselectClick = (event) => {
    if (event.delta <= 4) onSelect?.(null);
  };

  return (
    <group name="room-3d" userData={{ role: "room" }}>
      <group
        name="floor"
        userData={{
          role: "floor",
          widthM,
          lengthM,
          thicknessM: FLOOR_THICKNESS,
          topY: 0,
        }}
        onClick={handleDeselectClick}
      >
        <mesh
          name="floor-slab"
          geometry={box}
          material={floorMaterial}
          position={[widthM / 2, -FLOOR_THICKNESS / 2, lengthM / 2]}
          scale={[widthM, FLOOR_THICKNESS, lengthM]}
          receiveShadow
          castShadow={false}
          userData={{ role: "floor-slab" }}
        />
        {seams.map((x) => (
          <mesh
            key={x}
            name="floor-seam"
            geometry={box}
            material={seamMaterial}
            position={[x, 0.0012, lengthM / 2]}
            scale={[0.012, 0.0024, lengthM]}
            receiveShadow
            castShadow={false}
            userData={{ role: "floor-seam" }}
          />
        ))}
      </group>

      {walls.map((wall) => (
        <group
          key={wall.wall}
          ref={(node) => {
            if (node) wallRefs.current[wall.wall] = node;
            else delete wallRefs.current[wall.wall];
          }}
          name={`wall-${wall.wall}`}
          position={wall.transform.position}
          rotation={[0, wall.transform.rotationY, 0]}
          userData={{
            role: "wall",
            wall: wall.wall,
            lengthM: wall.lengthM,
            heightM: ROOM_HEIGHT,
            thicknessM: T,
            bounds: wall.bounds,
            pieces: wall.pieces.map((piece) => ({
              x0: round4(piece.x0),
              x1: round4(piece.x1),
              y0: round4(piece.y0),
              y1: round4(piece.y1),
            })),
            openings: wall.openings.map((opening) => ({
              id: opening.id,
              type: opening.type,
              center: round4(opening.center),
              width: round4(opening.width),
              start: round4(opening.start),
              end: round4(opening.end),
              sill: round4(opening.sill),
              top: round4(opening.top),
            })),
            cutaway: false,
          }}
          onClick={handleDeselectClick}
        >
          {wall.pieces.map((piece, index) => {
            const w = piece.x1 - piece.x0;
            const h = piece.y1 - piece.y0;
            if (w <= 0.0005 || h <= 0.0005) return null;
            return (
              <mesh
                key={`piece-${index}`}
                name="wall-piece"
                geometry={box}
                material={wallMaterial}
                position={[piece.x0 + w / 2, piece.y0 + h / 2, -T / 2]}
                scale={[w, h, T]}
                castShadow
                receiveShadow
                userData={{ role: "wall-piece" }}
              />
            );
          })}
          {wall.baseboards.map((segment, index) => {
            const w = segment.end - segment.start;
            if (w <= 0.004) return null;
            return (
              <mesh
                key={`baseboard-${index}`}
                name="baseboard"
                geometry={box}
                material={trimMaterial}
                position={[
                  segment.start + w / 2,
                  BASEBOARD_H / 2,
                  BASEBOARD_T / 2,
                ]}
                scale={[w, BASEBOARD_H, BASEBOARD_T]}
                castShadow={false}
                receiveShadow
                userData={{ role: "baseboard" }}
              />
            );
          })}
          {wall.elements.map(({ item, offsetM, widthM: elementWidth }) => (
            <ArchitectureElement3D
              key={item.id}
              item={item}
              offset={offsetM}
              width={elementWidth}
              selected={item.id === selectedId}
              onSelect={onSelect}
            />
          ))}
        </group>
      ))}
    </group>
  );
});
