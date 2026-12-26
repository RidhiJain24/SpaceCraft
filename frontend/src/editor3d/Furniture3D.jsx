import { memo, useMemo } from "react";
import { Box } from "./primitives";
import { FURNITURE_MODELS, FallbackModel } from "./models";
import { ROOM_HEIGHT, getFurnitureHeight } from "./constants";
import {
  getFurniture,
  isArchitectureCatalogItem,
} from "../editor/furnitureCatalog";

const SELECT_COLOR = "#b05f3c";
const SELECT_OPTS = {
  roughness: 0.6,
  metalness: 0,
  emissive: "#b05f3c",
  emissiveIntensity: 0.5,
};

function SelectionFootprint({ W, D, surface }) {
  const t = 0.028;
  const pad = 0.05;
  const w = W + pad * 2;
  const d = D + pad * 2;
  return (
    <group userData={{ role: "selection-frame" }}>
      {[-1, 1].map((side) => (
        <Box
          key={`x:${side}`}
          s={[w + t, t, t]}
          p={[0, surface, side * (d / 2)]}
          c={SELECT_COLOR}
          o={SELECT_OPTS}
          cast={false}
          receive={false}
        />
      ))}
      {[-1, 1].map((side) => (
        <Box
          key={`z:${side}`}
          s={[t, t, d]}
          p={[side * (w / 2), surface, 0]}
          c={SELECT_COLOR}
          o={SELECT_OPTS}
          cast={false}
          receive={false}
        />
      ))}
    </group>
  );
}

export const FurnitureItem3D = memo(function FurnitureItem3D({
  item,
  factor,
  selected,
  onSelect,
  roomHeight,
}) {
  if (!item || item.hidden === true) return null;
  // Doors and windows are built by the wall assembly, never as furniture.
  if (isArchitectureCatalogItem(getFurniture(item.type))) return null;

  const Model = FURNITURE_MODELS[item.type];
  const W = Math.max(0.04, Number(item.width) * factor);
  const D = Math.max(0.04, Number(item.height) * factor);
  const H = getFurnitureHeight(item.type);
  const xM = Number(item.x) * factor;
  const zM = Number(item.y) * factor;
  const rotationDeg = Number(item.rotation) || 0;
  const rotationY = -(rotationDeg * Math.PI) / 180;
  const finishId = item.properties?.finish ?? "linen";
  const catalogItem = getFurniture(item.type);
  const isRug =
    item.type === "area-rug" ||
    item.type === "round-rug" ||
    catalogItem?.family === "rug" ||
    catalogItem?.renderLayer === 0;

  const handleClick = (event) => {
    if (event.delta > 4) return;
    event.stopPropagation();
    onSelect?.(item.id);
  };

  return (
    <group
      name={`furniture-${item.id}`}
      position={[xM, 0, zM]}
      rotation={[0, rotationY, 0]}
      onClick={handleClick}
      userData={{
        role: "furniture",
        id: item.id,
        type: item.type,
        modelKind: Model ? "detailed" : "simplified",
        modelName: Model ? item.type : "fallback",
        widthM: W,
        depthM: D,
        heightM: H,
        rotationDeg,
        finish: finishId,
        selected: Boolean(selected),
      }}
    >
      {Model ? (
        <Model
          W={W}
          D={D}
          H={H}
          finish={finishId}
          roomHeight={roomHeight}
        />
      ) : (
        <FallbackModel W={W} D={D} H={H} finish={finishId} />
      )}
      {selected && (
        <SelectionFootprint W={W} D={D} surface={isRug ? 0.032 : 0.022} />
      )}
    </group>
  );
});

export const FurnitureLayer = memo(function FurnitureLayer({
  items,
  factor,
  selectedId,
  onSelect,
}) {
  const visibleItems = useMemo(
    () =>
      (items || []).filter(
        (item) =>
          item &&
          item.hidden !== true &&
          !isArchitectureCatalogItem(getFurniture(item.type)),
      ),
    [items],
  );

  return (
    <group name="furniture-layer" userData={{ role: "furniture-layer" }}>
      {visibleItems.map((item) => (
        <FurnitureItem3D
          key={item.id}
          item={item}
          factor={factor}
          selected={item.id === selectedId}
          onSelect={onSelect}
          roomHeight={ROOM_HEIGHT}
        />
      ))}
    </group>
  );
});
