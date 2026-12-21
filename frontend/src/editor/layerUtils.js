import { getCategoryName, getFurniture, getRenderLayer } from "./furnitureCatalog";
import { cleanObjectLabel, getCustomLabel } from "./editorUtils";

// Stacking order is the item array order: index 0 is the back/bottom layer and
// the last item is the front/top layer. The Layers panel presents the list in
// reverse so the topmost object appears first, like a design tool.

export function getCatalogEntry(item) {
  return item ? getFurniture(item.type) : null;
}

export function getDisplayName(item) {
  const catalog = getCatalogEntry(item);
  return getCustomLabel(item, catalog) || catalog?.name || item?.name || "Object";
}

export function getCatalogName(item) {
  const catalog = getCatalogEntry(item);
  return catalog?.name || item?.name || "Object";
}

export function getLayerTypeLabel(item) {
  const catalog = getCatalogEntry(item);
  if (!catalog) return "Object";
  return getCategoryName(catalog.category);
}

export function setItemLabelDraft(item, rawValue) {
  const value = typeof rawValue === "string" ? rawValue.slice(0, 80) : "";
  const next = { ...item };
  if (value) next.label = value;
  else delete next.label;
  return next;
}

export function finalizeItemLabel(item) {
  const catalog = getCatalogEntry(item);
  const value = cleanObjectLabel(item.label);
  const next = { ...item };
  if (value && value !== catalog?.name) next.label = value;
  else delete next.label;
  return next;
}

export function setItemFlag(item, flag, enabled) {
  const next = { ...item };
  if (enabled) next[flag] = true;
  else delete next[flag];
  return next;
}

export function toggleItemFlag(item, flag) {
  return setItemFlag(item, flag, item?.[flag] !== true);
}

export function getLayerIndex(items, id) {
  return items.findIndex((item) => item.id === id);
}

export function canMoveLayer(items, id, action) {
  const index = getLayerIndex(items, id);
  if (index < 0 || items.length < 2) return false;
  if (action === "front") return index < items.length - 1;
  if (action === "back") return index > 0;
  if (action === "forward") return index < items.length - 1;
  if (action === "backward") return index > 0;
  return false;
}

export function moveLayer(items, id, action) {
  const index = getLayerIndex(items, id);
  if (index < 0 || !canMoveLayer(items, id, action)) return items;

  let target = index;
  if (action === "front") target = items.length - 1;
  else if (action === "back") target = 0;
  else if (action === "forward") target = index + 1;
  else if (action === "backward") target = index - 1;

  if (target === index) return items;
  const next = items.slice();
  const [moved] = next.splice(index, 1);
  next.splice(target, 0, moved);
  return next;
}

// New pieces keep their natural layer when placed: rugs start on the floor
// layer beneath everything, architectural elements sit below loose furniture,
// and furniture is placed on top of the existing furniture stack. Explicit
// layer commands still let any object move anywhere in the stack afterwards.
export function insertLayerItem(items, nextItem) {
  const layer = getRenderLayer(nextItem);
  if (layer < 1) {
    const index = items.findIndex((item) => getRenderLayer(item) >= 1);
    if (index === -1) return [...items, nextItem];
    return [...items.slice(0, index), nextItem, ...items.slice(index)];
  }

  if (layer < 2) {
    const index = items.findIndex((item) => getRenderLayer(item) >= 2);
    if (index === -1) return [...items, nextItem];
    return [...items.slice(0, index), nextItem, ...items.slice(index)];
  }

  return [...items, nextItem];
}
