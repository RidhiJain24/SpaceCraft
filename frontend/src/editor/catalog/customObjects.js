// Future custom-object registry. Built-in furniture and architectural elements
// stay in their own modules; user-created objects will be registered here later
// without changing the catalogue's public interface.
//
// No upload flow or creation UI is exposed in this enhancement. A registered
// definition is expected to provide the same stable fields as built-ins:
// id, name, category, kind ("custom"), source ("custom"), defaultWidth,
// defaultHeight, defaultRotation, defaultFinish, finishLabel and a renderer.

const CUSTOM_OBJECT_ID = /^[A-Za-z0-9_-]{8,64}$/;
const registry = new Map();

export const CUSTOM_OBJECTS = [];

export function registerCustomObject(definition) {
  if (!definition || typeof definition !== "object") {
    throw new TypeError("Custom object definition is required.");
  }
  if (!CUSTOM_OBJECT_ID.test(String(definition.id ?? ""))) {
    throw new TypeError("Custom object ids must be 8–64 letters, numbers, hyphens or underscores.");
  }
  if (registry.has(definition.id)) {
    throw new Error(`Custom object ${definition.id} is already registered.`);
  }

  const entry = {
    ...definition,
    kind: "custom",
    source: "custom",
    category: definition.category ?? "custom",
    defaultRotation: definition.defaultRotation ?? 0,
    defaultFinish: definition.defaultFinish ?? "linen",
    finishLabel: definition.finishLabel ?? "Finish",
    keywords: definition.keywords ?? [],
    renderLayer: definition.renderLayer ?? 2,
  };

  registry.set(entry.id, entry);
  CUSTOM_OBJECTS.push(entry);
  return entry;
}

export function unregisterCustomObject(id) {
  const index = CUSTOM_OBJECTS.findIndex((item) => item.id === id);
  if (index >= 0) CUSTOM_OBJECTS.splice(index, 1);
  return registry.delete(id);
}

export function getCustomObject(id) {
  return registry.get(id) ?? null;
}

export function listCustomObjects() {
  return [...registry.values()];
}
