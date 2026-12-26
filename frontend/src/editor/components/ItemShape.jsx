import { getFurniture } from "../furnitureCatalog";
import ArchitectureShape from "./ArchitectureShape";
import FurnitureShape from "./FurnitureShape";

// Single rendering entry point for placed objects. Built-in furniture and
// architectural elements dispatch by their catalogue `kind`; future custom
// objects can supply their own renderer through the registry without changing
// editor code.
export default function ItemShape({
  type,
  width,
  height,
  finish = "linen",
  swing = "in",
  hinge = "start",
  wallThickness = 5,
}) {
  const entry = getFurniture(type);
  if (!entry) return null;

  if (entry.kind === "architecture") {
    return (
      <ArchitectureShape
        type={type}
        width={width}
        height={height}
        finish={finish}
        swing={swing}
        hinge={hinge}
        wallThickness={wallThickness}
      />
    );
  }

  if (entry.kind === "custom" && typeof entry.renderer === "function") {
    const CustomRenderer = entry.renderer;
    return (
      <CustomRenderer
        type={type}
        width={width}
        height={height}
        finish={finish}
        definition={entry}
      />
    );
  }

  return <FurnitureShape type={type} width={width} height={height} finish={finish} item={entry} />;
}
