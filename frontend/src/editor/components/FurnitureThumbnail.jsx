import { memo } from "react";
import { Group, Layer, Rect, Stage } from "react-konva";
import { getFurniture, isArchitectureCatalogItem } from "../furnitureCatalog";
import ArchitectureShape from "./ArchitectureShape";
import FurnitureShape from "./FurnitureShape";

const STAGE_WIDTH = 64;
const STAGE_HEIGHT = 48;

function ArchitectureThumbnail({ type, width, height, finish, wallThickness, swing, hinge }) {
  const wallY = 9;
  return (
    <>
      <Rect
        x={STAGE_WIDTH / 2 - width / 2 - wallThickness}
        y={wallY - wallThickness / 2}
        width={width + wallThickness * 2}
        height={wallThickness}
        fill="#3a342d"
      />
      <Group x={STAGE_WIDTH / 2} y={wallY}>
        <ArchitectureShape
          type={type}
          width={width}
          height={height}
          finish={finish}
          wallThickness={wallThickness}
          swing={swing}
          hinge={hinge}
        />
      </Group>
    </>
  );
}

function FurnitureThumbnail({ type, finish }) {
  const catalogItem = getFurniture(type);
  if (!catalogItem) return null;

  const isArchitecture = isArchitectureCatalogItem(catalogItem);
  const aspect = catalogItem.defaultWidth / catalogItem.defaultHeight;
  let width;
  let height;

  if (isArchitecture) {
    const maxWidth = 44;
    const maxHeight = 31;
    width = maxWidth;
    height = width / aspect;
    if (height > maxHeight) {
      height = maxHeight;
      width = height * aspect;
    }
  } else {
    const maxWidth = 48;
    const maxHeight = 34;
    width = maxWidth;
    height = width / aspect;
    if (height > maxHeight) {
      height = maxHeight;
      width = height * aspect;
    }
  }

  return (
    <div
      aria-hidden="true"
      className="shrink-0"
      style={{ width: STAGE_WIDTH, height: STAGE_HEIGHT, pointerEvents: "none" }}
    >
      <Stage width={STAGE_WIDTH} height={STAGE_HEIGHT} listening={false}>
        <Layer listening={false}>
          {isArchitecture ? (
            <ArchitectureThumbnail
              type={type}
              width={width}
              height={height}
              finish={finish ?? catalogItem.defaultFinish}
              wallThickness={4}
              swing={catalogItem.defaultSwing}
              hinge={catalogItem.defaultHinge}
            />
          ) : (
            <Group x={STAGE_WIDTH / 2} y={STAGE_HEIGHT / 2}>
              <FurnitureShape type={type} width={width} height={height} finish={finish} item={catalogItem} />
            </Group>
          )}
        </Layer>
      </Stage>
    </div>
  );
}

export default memo(FurnitureThumbnail);
