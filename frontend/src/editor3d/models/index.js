import { LIVING_BEDROOM_MODELS } from "./livingBedroom";
import { KITCHEN_DINING_MODELS } from "./kitchenDining";
import { OFFICE_BATH_STORAGE_MODELS } from "./officeBathStorage";
import { DECOR_MODELS, FallbackModel } from "./decor";

export const FURNITURE_MODELS = {
  ...LIVING_BEDROOM_MODELS,
  ...KITCHEN_DINING_MODELS,
  ...OFFICE_BATH_STORAGE_MODELS,
  ...DECOR_MODELS,
};

export { FallbackModel };
