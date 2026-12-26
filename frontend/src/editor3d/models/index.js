import { createElement } from "react";
import { LIVING_BEDROOM_MODELS } from "./livingBedroom";
import { KITCHEN_DINING_MODELS } from "./kitchenDining";
import { OFFICE_BATH_STORAGE_MODELS } from "./officeBathStorage";
import { DECOR_MODELS, FallbackModel } from "./decor";
import {
  ExpandedSofa3D,
  ExpandedArmchair3D,
  ExpandedCoffeeTable3D,
  ExpandedMediaUnit3D,
  ExpandedShelving3D,
  ExpandedSideTable3D,
  ExpandedBed3D,
  ExpandedWardrobe3D,
  ExpandedNightstand3D,
  ExpandedDresser3D,
} from "./expandedLiving";
import {
  ExpandedDiningTable3D,
  ExpandedDiningChair3D,
  ExpandedBench3D,
  ExpandedStool3D,
} from "./expandedDining";
import {
  ExpandedKitchenRun3D,
  ExpandedKitchenIsland3D,
  ExpandedAppliance3D,
  ExpandedBathFixture3D,
  ExpandedHallStorage3D,
} from "./expandedKitchenBath";
import {
  ExpandedDesk3D,
  ExpandedOfficeChair3D,
  ExpandedFilingStorage3D,
} from "./expandedOffice";
import {
  ExpandedLighting3D,
  ExpandedRug3D,
  ExpandedDecor3D,
} from "./expandedDecor";
import { EXPANDED_FURNITURE } from "../../editor/catalog/expandedCatalog";

// One procedural 3D model per expanded catalogue family. Every wrapper passes
// the catalogue row's traits so geometry, 2D silhouette and metadata agree.
export const EXPANDED_FAMILY_MODELS = {
  sofa: ExpandedSofa3D,
  armchair: ExpandedArmchair3D,
  coffeeTable: ExpandedCoffeeTable3D,
  mediaUnit: ExpandedMediaUnit3D,
  shelving: ExpandedShelving3D,
  sideTable: ExpandedSideTable3D,
  bed: ExpandedBed3D,
  wardrobe: ExpandedWardrobe3D,
  nightstand: ExpandedNightstand3D,
  dresser: ExpandedDresser3D,
  diningTable: ExpandedDiningTable3D,
  diningChair: ExpandedDiningChair3D,
  bench: ExpandedBench3D,
  stool: ExpandedStool3D,
  kitchenRun: ExpandedKitchenRun3D,
  kitchenIsland: ExpandedKitchenIsland3D,
  appliance: ExpandedAppliance3D,
  bathFixture: ExpandedBathFixture3D,
  hallStorage: ExpandedHallStorage3D,
  desk: ExpandedDesk3D,
  officeChair: ExpandedOfficeChair3D,
  filingStorage: ExpandedFilingStorage3D,
  lighting: ExpandedLighting3D,
  rug: ExpandedRug3D,
  decor: ExpandedDecor3D,
};

function makeExpandedModel(Component, traits) {
  function ExpandedCatalogModel(props) {
    return createElement(Component, { ...props, t: traits });
  }
  ExpandedCatalogModel.displayName = Component.name.replace(/3D$/, "Model");
  return ExpandedCatalogModel;
}

export const EXPANDED_MODELS = Object.fromEntries(
  EXPANDED_FURNITURE.map((item) => {
    const Component = EXPANDED_FAMILY_MODELS[item.family];
    if (!Component) {
      throw new Error(`Missing 3D model for expanded family "${item.family}" (${item.id})`);
    }
    const traits =
      item.id === "fireplace-electric"
        ? { ...item.traits, kind: "fireplace" }
        : item.traits;
    return [item.id, makeExpandedModel(Component, traits)];
  }),
);

export const FURNITURE_MODELS = {
  ...LIVING_BEDROOM_MODELS,
  ...KITCHEN_DINING_MODELS,
  ...OFFICE_BATH_STORAGE_MODELS,
  ...DECOR_MODELS,
  ...EXPANDED_MODELS,
};

export { FallbackModel };
