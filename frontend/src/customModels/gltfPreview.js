import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const PREVIEW_TARGET_SIZE = 2.4;

export class ModelPreviewError extends Error {
  constructor(message, code = "PREVIEW_ERROR") {
    super(message);
    this.name = "ModelPreviewError";
    this.code = code;
  }
}

function toUint8Array(buffer) {
  if (buffer instanceof Uint8Array) return buffer;
  if (buffer instanceof ArrayBuffer) return new Uint8Array(buffer);
  if (ArrayBuffer.isView(buffer)) {
    return new Uint8Array(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  }
  throw new ModelPreviewError("The model data could not be read.", "INVALID_MODEL_DATA");
}

function parseJsonBytes(bytes, label) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new ModelPreviewError(`${label} is not valid UTF-8 text.`, "INVALID_MODEL_FILE");
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  try {
    return JSON.parse(text);
  } catch {
    throw new ModelPreviewError(`${label} is not valid JSON.`, "INVALID_MODEL_FILE");
  }
}

function extractDocument(buffer, format) {
  const bytes = toUint8Array(buffer);

  if (format === "gltf") {
    return parseJsonBytes(bytes, "This GLTF file");
  }

  if (bytes.byteLength < 20) {
    throw new ModelPreviewError("This GLB file is too short to preview.", "INVALID_MODEL_FILE");
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(...bytes.subarray(0, 4));
  if (magic !== "glTF") {
    throw new ModelPreviewError("This file does not have a valid GLB header.", "INVALID_MODEL_FILE");
  }
  if (view.getUint32(4, true) !== 2) {
    throw new ModelPreviewError("Only GLB version 2 files can be previewed.", "UNSUPPORTED_MODEL_VERSION");
  }
  if (view.getUint32(8, true) !== bytes.byteLength) {
    throw new ModelPreviewError("This GLB file is incomplete or has an invalid length.", "INVALID_MODEL_FILE");
  }
  if (view.getUint32(12 + 4, true) !== 0x4e4f534a) {
    throw new ModelPreviewError("This GLB file is missing its JSON chunk.", "INVALID_MODEL_FILE");
  }
  const jsonLength = view.getUint32(12, true);
  if (jsonLength === 0 || 20 + jsonLength > bytes.byteLength) {
    throw new ModelPreviewError("This GLB file contains a damaged JSON chunk.", "INVALID_MODEL_FILE");
  }
  const jsonBytes = bytes.subarray(20, 20 + jsonLength);
  const text = new TextDecoder("utf-8", { fatal: true })
    .decode(jsonBytes)
    .replace(/[\u0000\u0020]+$/g, "");
  try {
    return JSON.parse(text);
  } catch {
    throw new ModelPreviewError("This GLB file contains malformed JSON metadata.", "INVALID_MODEL_FILE");
  }
}

function assertSelfContained(document) {
  if (!document || typeof document !== "object" || Array.isArray(document)) {
    throw new ModelPreviewError("The model file does not contain a valid glTF document.", "INVALID_MODEL_FILE");
  }
  if (document.asset?.version !== "2.0") {
    throw new ModelPreviewError(
      "Only self-contained glTF 2.0 models can be previewed.",
      "UNSUPPORTED_MODEL_VERSION",
    );
  }

  for (const section of ["buffers", "images"]) {
    const entries = document[section];
    if (!Array.isArray(entries)) continue;
    for (const entry of entries) {
      if (entry && typeof entry.uri === "string" && !/^data:/i.test(entry.uri)) {
        throw new ModelPreviewError(
          "This model references an external file, which previews do not load. Upload a self-contained .glb or .gltf model.",
          "EXTERNAL_RESOURCE_NOT_ALLOWED",
        );
      }
    }
  }
}

function disposeObject(root) {
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();

  root.traverse((object) => {
    if (object.geometry) geometries.add(object.geometry);
    const objectMaterials = Array.isArray(object.material)
      ? object.material
      : object.material
        ? [object.material]
        : [];
    for (const material of objectMaterials) {
      if (!material) continue;
      materials.add(material);
      for (const value of Object.values(material)) {
        if (value?.isTexture) textures.add(value);
      }
    }
  });

  for (const texture of textures) texture.dispose();
  for (const material of materials) material.dispose();
  for (const geometry of geometries) geometry.dispose();
}

export function describePreviewError(error) {
  if (error instanceof ModelPreviewError) return error.message;
  const raw = String(error?.message ?? "");

  if (/DRACOLoader|KHR_draco_mesh_compression/i.test(raw)) {
    return "This model uses Draco mesh compression, which isn't supported in preview yet. Export it without Draco compression and upload it again.";
  }
  if (/MeshoptDecoder|EXT_meshopt_compression/i.test(raw)) {
    return "This model uses meshopt compression, which isn't supported in preview yet. Export it without meshopt compression and upload it again.";
  }
  if (/KTX2Loader|KTX2/i.test(raw)) {
    return "This model uses KTX2 textures, which aren't supported in preview yet. Export it with PNG or JPEG textures and upload it again.";
  }
  if (/external resources/i.test(raw)) {
    return "This model references an external file, which previews do not load. Upload a self-contained .glb or .gltf model.";
  }
  return "We couldn't prepare this model for preview. It may be malformed or use features the previewer doesn't support.";
}

export async function loadPreviewModel(buffer, format) {
  const arrayBuffer =
    buffer instanceof ArrayBuffer
      ? buffer
      : ArrayBuffer.isView(buffer)
        ? buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength)
        : null;
  if (!arrayBuffer) {
    throw new ModelPreviewError("The model data could not be read.", "INVALID_MODEL_DATA");
  }

  const document = extractDocument(arrayBuffer, format);
  assertSelfContained(document);

  let gltf;
  try {
    const manager = new THREE.LoadingManager();
    manager.setURLModifier((url) => {
      if (/^(data:|blob:)/i.test(url)) return url;
      throw new ModelPreviewError(
        "This model references an external file, which previews do not load.",
        "EXTERNAL_RESOURCE_NOT_ALLOWED",
      );
    });
    const loader = new GLTFLoader(manager);
    gltf = await new Promise((resolve, reject) => {
      loader.parse(arrayBuffer, "", resolve, reject);
    });
  } catch (error) {
    if (error instanceof ModelPreviewError) throw error;
    throw new ModelPreviewError(describePreviewError(error), "MODEL_PARSE_FAILED");
  }

  const scene = gltf.scene ?? gltf.scenes?.[0];
  if (!scene) {
    throw new ModelPreviewError("This model doesn't contain a scene to preview.", "EMPTY_MODEL");
  }

  scene.updateMatrixWorld(true);
  const initialBox = new THREE.Box3().setFromObject(scene);
  const initialSize = initialBox.getSize(new THREE.Vector3());

  let meshCount = 0;
  let triangleCount = 0;
  scene.traverse((object) => {
    if (!object.isMesh) return;
    meshCount += 1;
    object.castShadow = true;
    object.receiveShadow = true;
    const geometry = object.geometry;
    const elementCount = geometry?.index
      ? geometry.index.count
      : geometry?.attributes?.position?.count ?? 0;
    triangleCount += Math.floor(elementCount / 3);
  });

  if (
    meshCount === 0 ||
    initialBox.isEmpty() ||
    !Number.isFinite(initialSize.x) ||
    !Number.isFinite(initialSize.y) ||
    !Number.isFinite(initialSize.z) ||
    Math.max(initialSize.x, initialSize.y, initialSize.z) <= 0
  ) {
    disposeObject(scene);
    throw new ModelPreviewError(
      "This model doesn't contain any visible 3D geometry to preview.",
      "EMPTY_MODEL",
    );
  }

  const initialCenter = initialBox.getCenter(new THREE.Vector3());
  const maxDimension = Math.max(initialSize.x, initialSize.y, initialSize.z);
  const normalizedScale = PREVIEW_TARGET_SIZE / maxDimension;

  const root = new THREE.Group();
  root.name = "preview-model-root";
  const pivot = new THREE.Group();
  pivot.name = "preview-model-pivot";
  root.add(pivot);

  scene.position.sub(initialCenter);
  pivot.add(scene);
  pivot.scale.setScalar(normalizedScale);
  pivot.position.y = (initialSize.y * normalizedScale) / 2;

  root.updateMatrixWorld(true);
  const finalBox = new THREE.Box3().setFromObject(root);
  const finalSize = finalBox.getSize(new THREE.Vector3());
  const finalCenter = finalBox.getCenter(new THREE.Vector3());

  const metrics = {
    meshCount,
    triangleCount,
    animationCount: Array.isArray(gltf.animations) ? gltf.animations.length : 0,
    sourceSize: {
      width: initialSize.x,
      height: initialSize.y,
      depth: initialSize.z,
    },
    bounds: {
      width: finalSize.x,
      height: finalSize.y,
      depth: finalSize.z,
      center: [finalCenter.x, finalCenter.y, finalCenter.z],
      floorY: finalBox.min.y,
    },
    radius: 0.5 * Math.hypot(finalSize.x, finalSize.y, finalSize.z),
  };

  return {
    scene: root,
    metrics,
    dispose() {
      disposeObject(root);
    },
  };
}
