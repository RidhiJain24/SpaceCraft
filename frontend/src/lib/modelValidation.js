import { formatBytes } from "./format";

const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;
const BIDI_CONTROLS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/;

export function normalizedModelName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function validateModelName(value) {
  const name = normalizedModelName(value);
  if (!name) return "Model name is required.";
  if (name.length > 80) return "Model name must be 80 characters or fewer.";
  if (CONTROL_CHARS.test(name) || BIDI_CONTROLS.test(name)) {
    return "Model name contains invalid characters.";
  }
  return null;
}

export function modelFormatFromFilename(filename = "") {
  const lower = String(filename).toLowerCase();
  if (lower.endsWith(".glb")) return "glb";
  if (lower.endsWith(".gltf")) return "gltf";
  return null;
}

export function validateSelectedModelFile(file, maxBytes = null) {
  if (!file) return "Choose a .glb or .gltf model file to upload.";
  if (!modelFormatFromFilename(file.name)) {
    return "Only .glb and .gltf model files are supported. Choose a self-contained file and try again.";
  }
  if (file.size === 0) return "The selected model file is empty.";
  if (maxBytes && file.size > maxBytes) {
    return `Model files must be ${formatBytes(maxBytes)} or smaller. Choose a smaller self-contained file.`;
  }
  return null;
}
