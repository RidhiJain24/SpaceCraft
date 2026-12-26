import {
  ExpandedArmchair2D,
  ExpandedBed2D,
  ExpandedBench2D,
  ExpandedCoffeeTable2D,
  ExpandedDiningChair2D,
  ExpandedDiningTable2D,
  ExpandedDresser2D,
  ExpandedMediaUnit2D,
  ExpandedNightstand2D,
  ExpandedShelving2D,
  ExpandedSideTable2D,
  ExpandedSofa2D,
  ExpandedStool2D,
  ExpandedWardrobe2D,
} from "./expandedShapesLiving";
import {
  ExpandedAppliance2D,
  ExpandedBathFixture2D,
  ExpandedDecor2D,
  ExpandedDesk2D,
  ExpandedFilingStorage2D,
  ExpandedHallStorage2D,
  ExpandedKitchenIsland2D,
  ExpandedKitchenRun2D,
  ExpandedLighting2D,
  ExpandedOfficeChair2D,
  ExpandedRug2D,
} from "./expandedShapesHome";

export const EXPANDED_2D_RENDERERS = {
  sofa: ExpandedSofa2D,
  armchair: ExpandedArmchair2D,
  coffeeTable: ExpandedCoffeeTable2D,
  mediaUnit: ExpandedMediaUnit2D,
  shelving: ExpandedShelving2D,
  sideTable: ExpandedSideTable2D,
  bed: ExpandedBed2D,
  wardrobe: ExpandedWardrobe2D,
  nightstand: ExpandedNightstand2D,
  dresser: ExpandedDresser2D,
  diningTable: ExpandedDiningTable2D,
  diningChair: ExpandedDiningChair2D,
  bench: ExpandedBench2D,
  stool: ExpandedStool2D,
  kitchenRun: ExpandedKitchenRun2D,
  kitchenIsland: ExpandedKitchenIsland2D,
  appliance: ExpandedAppliance2D,
  bathFixture: ExpandedBathFixture2D,
  desk: ExpandedDesk2D,
  officeChair: ExpandedOfficeChair2D,
  filingStorage: ExpandedFilingStorage2D,
  hallStorage: ExpandedHallStorage2D,
  lighting: ExpandedLighting2D,
  rug: ExpandedRug2D,
  decor: ExpandedDecor2D,
};

export default function ExpandedFurnitureShape({ item, ...shapeProps }) {
  const Renderer = item?.family ? EXPANDED_2D_RENDERERS[item.family] : null;
  if (!Renderer) return null;
  return <Renderer {...shapeProps} t={item.traits ?? {}} item={item} />;
}
