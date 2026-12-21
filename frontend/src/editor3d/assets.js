import * as THREE from "three";

// Reusable unit geometries and cached materials shared by every 3D object in a
// viewer instance. The cache is created per mounted viewer and disposed after
// unmount (deferred so React StrictMode's mount/cleanup/mount cycle reuses it).
const GEOMETRY_FACTORIES = {
  box: () => new THREE.BoxGeometry(1, 1, 1),
  cylinder: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 24),
  frustum: () => new THREE.CylinderGeometry(0.36, 0.5, 1, 24),
  sphere: () => new THREE.SphereGeometry(0.5, 20, 14),
  cone: () => new THREE.ConeGeometry(0.5, 1, 20),
};

export function createAssetCache() {
  const geometries = new Map();
  const materials = new Map();
  let pendingDispose = null;

  function geometry(name) {
    if (!geometries.has(name)) {
      const factory = GEOMETRY_FACTORIES[name] ?? GEOMETRY_FACTORIES.box;
      geometries.set(name, factory());
    }
    return geometries.get(name);
  }

  function material(color, options = {}) {
    const roughness = options.roughness ?? 0.82;
    const metalness = options.metalness ?? 0;
    const emissive = options.emissive ?? "";
    const emissiveIntensity = options.emissiveIntensity ?? 1;
    const opacity = options.opacity ?? 1;
    const transparent = options.transparent === true || opacity < 1;
    const depthWrite = options.depthWrite ?? !transparent;
    const doubleSide = options.doubleSide === true;
    const key = [
      color,
      roughness,
      metalness,
      emissive,
      emissiveIntensity,
      opacity,
      transparent,
      depthWrite,
      doubleSide,
    ].join("|");

    if (!materials.has(key)) {
      const params = {
        color,
        roughness,
        metalness,
        transparent,
        opacity,
        depthWrite,
      };
      if (emissive) {
        params.emissive = emissive;
        params.emissiveIntensity = emissiveIntensity;
      }
      if (doubleSide) params.side = THREE.DoubleSide;
      materials.set(key, new THREE.MeshStandardMaterial(params));
    }

    return materials.get(key);
  }

  function dispose() {
    if (pendingDispose !== null) {
      clearTimeout(pendingDispose);
      pendingDispose = null;
    }
    for (const entry of geometries.values()) entry.dispose();
    for (const entry of materials.values()) entry.dispose();
    geometries.clear();
    materials.clear();
  }

  function scheduleDispose() {
    if (pendingDispose !== null) return;
    pendingDispose = setTimeout(() => {
      pendingDispose = null;
      dispose();
    }, 0);
  }

  function cancelDispose() {
    if (pendingDispose !== null) {
      clearTimeout(pendingDispose);
      pendingDispose = null;
    }
  }

  return { geometry, material, dispose, scheduleDispose, cancelDispose };
}

const fallbackAssets = createAssetCache();

export function getSharedAssets() {
  return fallbackAssets;
}
