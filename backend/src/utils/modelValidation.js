const CONTROL_CHARS = /[\u0000-\u001F\u007F-\u009F]/;
const BIDI_CONTROLS = /[\u200E\u200F\u202A-\u202E\u2066-\u2069]/;
const BASE64_PATTERN = /^[A-Za-z0-9+/]+={0,2}$/;
const DATA_IMAGE_MIMES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/avif",
  "image/ktx2",
]);
const DATA_BUFFER_MIMES = new Set([
  "",
  "application/octet-stream",
  "application/gltf-buffer",
]);

export const MODEL_FORMATS = Object.freeze({
  glb: Object.freeze({
    extension: ".glb",
    mimeType: "model/gltf-binary",
    requestMimeTypes: Object.freeze(["model/gltf-binary", "application/octet-stream"]),
  }),
  gltf: Object.freeze({
    extension: ".gltf",
    mimeType: "model/gltf+json",
    requestMimeTypes: Object.freeze([
      "model/gltf+json",
      "application/json",
      "application/octet-stream",
    ]),
  }),
});

export const MODEL_STRUCTURE_LIMITS = Object.freeze({
  scenes: 64,
  nodes: 5000,
  meshes: 2000,
  primitivesPerMesh: 64,
  accessors: 5000,
  bufferViews: 2000,
  buffers: 16,
  materials: 1000,
  textures: 64,
  images: 32,
  samplers: 32,
  animations: 100,
  skins: 100,
  cameras: 16,
});

export class ModelUploadError extends Error {
  constructor(message, { status = 400, code = "INVALID_MODEL_FILE", errors } = {}) {
    super(message);
    this.name = "ModelUploadError";
    this.status = status;
    this.code = code;
    this.expose = true;
    if (errors) this.errors = errors;
  }
}

function invalid(message, code = "INVALID_MODEL_FILE") {
  throw new ModelUploadError(message, { status: 400, code });
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isIndex(value, length) {
  return Number.isInteger(value) && value >= 0 && value < length;
}

export function normalizeModelName(value) {
  return typeof value === "string" ? value.trim().replace(/\s+/g, " ") : "";
}

export function validateModelName(value) {
  const name = normalizeModelName(value);
  if (!name) return { name: "", error: "Model name is required." };
  if (name.length > 80) {
    return { name: "", error: "Model name must be 80 characters or fewer." };
  }
  if (CONTROL_CHARS.test(name) || BIDI_CONTROLS.test(name)) {
    return { name: "", error: "Model name contains invalid characters." };
  }
  return { name, error: null };
}

export function sanitizeOriginalFilename(value) {
  if (typeof value !== "string") return "";

  const withoutPath = value.replace(/\\/g, "/").split("/").pop() ?? "";
  let cleaned = withoutPath
    .replace(CONTROL_CHARS, "")
    .replace(BIDI_CONTROLS, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) return "";

  const lastDot = cleaned.lastIndexOf(".");
  if (lastDot <= 0) return cleaned.slice(0, 180);

  const extension = cleaned.slice(lastDot).toLowerCase();
  const stem = cleaned.slice(0, lastDot).trim();
  if (!stem) return "";

  const maxStemLength = Math.max(1, 180 - extension.length);
  return `${stem.slice(0, maxStemLength)}${extension}`;
}

export function deriveModelName(filename) {
  const lastDot = filename.lastIndexOf(".");
  const stem = lastDot > 0 ? filename.slice(0, lastDot) : filename;
  const readable = stem.replace(/[_]+/g, " ").trim().replace(/\s+/g, " ");
  const result = validateModelName(readable || "Untitled model");
  return result.error ? "Untitled model" : result.name;
}

function normalizeMimeType(value) {
  return typeof value === "string"
    ? value.split(";")[0].trim().toLowerCase()
    : "";
}

export function validateModelEnvelope(filename, mimetype) {
  const originalFilename = sanitizeOriginalFilename(filename);
  if (!originalFilename) {
    throw new ModelUploadError("Please choose a .glb or .gltf model file to upload.", {
      status: 400,
      code: "MODEL_FILE_REQUIRED",
    });
  }

  const lastDot = originalFilename.lastIndexOf(".");
  const extension = lastDot >= 0 ? originalFilename.slice(lastDot).toLowerCase() : "";
  const format =
    extension === ".glb" ? "glb" : extension === ".gltf" ? "gltf" : null;

  if (!format) {
    throw new ModelUploadError(
      "Only .glb and .gltf model files are supported. Choose a self-contained file and try again.",
      { status: 415, code: "UNSUPPORTED_MODEL_FORMAT" },
    );
  }

  const suppliedMime = normalizeMimeType(mimetype) || "application/octet-stream";
  const config = MODEL_FORMATS[format];
  if (!config.requestMimeTypes.includes(suppliedMime)) {
    throw new ModelUploadError(
      `The file type "${suppliedMime}" does not match a .${format} model. Choose a valid self-contained .${format} file.`,
      { status: 415, code: "UNSUPPORTED_MODEL_TYPE" },
    );
  }

  return {
    format,
    originalFilename,
    mimeType: config.mimeType,
    suppliedMime,
  };
}

function validateDataUri(uri, kind, label) {
  if (typeof uri !== "string" || !uri.trim()) {
    invalid(`${label} contains an empty resource reference.`);
  }
  if (CONTROL_CHARS.test(uri) || /\s/.test(uri) && !uri.startsWith("data:")) {
    invalid(`${label} contains an invalid resource reference.`);
  }
  if (!/^data:/i.test(uri)) {
    throw new ModelUploadError(
      `${label} references an external file. Custom models must be self-contained: embed buffers and images as data URIs, then upload again.`,
      { status: 400, code: "EXTERNAL_RESOURCE_NOT_ALLOWED" },
    );
  }

  const commaIndex = uri.indexOf(",");
  if (commaIndex === -1) {
    invalid(`${label} contains an invalid embedded data URI.`);
  }

  const metadata = uri.slice(5, commaIndex);
  const payload = uri.slice(commaIndex + 1);
  const metadataParts = metadata.split(";").map((part) => part.trim());
  const mimeType = (metadataParts[0] || "").toLowerCase();
  const isBase64 = metadataParts
    .slice(1)
    .some((part) => part.toLowerCase() === "base64");

  if (kind === "image") {
    if (!DATA_IMAGE_MIMES.has(mimeType)) {
      invalid(
        `${label} uses an unsupported embedded image type. Use a PNG, JPEG, WebP, AVIF or KTX2 data URI.`,
      );
    }
  } else if (!DATA_BUFFER_MIMES.has(mimeType)) {
    invalid(
      `${label} uses an unsupported embedded data type. Buffer data URIs must use application/octet-stream or application/gltf-buffer.`,
    );
  }

  if (!payload) {
    invalid(`${label} contains an empty embedded resource.`);
  }

  if (isBase64) {
    const compact = payload.replace(/\s+/g, "");
    if (
      !compact ||
      !BASE64_PATTERN.test(compact) ||
      compact.length % 4 === 1 ||
      (compact.includes("=") && compact.length % 4 !== 0)
    ) {
      invalid(`${label} contains malformed base64 data.`);
    }
    const decoded = Buffer.from(compact, "base64");
    if (decoded.length === 0) {
      invalid(`${label} contains an empty embedded resource.`);
    }
    return decoded;
  }

  let decodedText;
  try {
    decodedText = decodeURIComponent(payload);
  } catch {
    invalid(`${label} contains a malformed embedded data URI.`);
  }
  const decoded = Buffer.from(decodedText, "utf8");
  if (decoded.length === 0) {
    invalid(`${label} contains an empty embedded resource.`);
  }
  return decoded;
}

function readArray(document, key, maxItems) {
  const value = document[key];
  if (value === undefined) return [];
  if (!Array.isArray(value)) {
    invalid(`The model's "${key}" section must be an array.`);
  }
  if (value.length > maxItems) {
    throw new ModelUploadError(
      `This model is too complex to import safely (more than ${maxItems} ${key}). Simplify or export a lighter model and try again.`,
      { status: 400, code: "MODEL_TOO_COMPLEX" },
    );
  }
  value.forEach((item, index) => {
    if (!isPlainObject(item)) {
      invalid(`The model's "${key}" entry ${index} is invalid.`);
    }
  });
  return value;
}

function validateDocumentReferences(document, format, binChunk) {
  const limits = MODEL_STRUCTURE_LIMITS;

  const buffers = readArray(document, "buffers", limits.buffers);
  const bufferViews = readArray(document, "bufferViews", limits.bufferViews);
  const accessors = readArray(document, "accessors", limits.accessors);
  const images = readArray(document, "images", limits.images);
  const samplers = readArray(document, "samplers", limits.samplers);
  const textures = readArray(document, "textures", limits.textures);
  const materials = readArray(document, "materials", limits.materials);
  const meshes = readArray(document, "meshes", limits.meshes);
  const nodes = readArray(document, "nodes", limits.nodes);
  const scenes = readArray(document, "scenes", limits.scenes);
  const cameras = readArray(document, "cameras", limits.cameras);
  const skins = readArray(document, "skins", limits.skins);
  const animations = readArray(document, "animations", limits.animations);

  let usedGlbBuffer = false;
  buffers.forEach((buffer, index) => {
    if (!Number.isInteger(buffer.byteLength) || buffer.byteLength < 1) {
      invalid(`Buffer ${index} has an invalid byteLength.`);
    }

    if (buffer.uri !== undefined) {
      if (typeof buffer.uri !== "string") {
        invalid(`Buffer ${index} has an invalid URI.`);
      }
      const decoded = validateDataUri(buffer.uri, "buffer", `Buffer ${index}`);
      if (decoded.length < buffer.byteLength || decoded.length > buffer.byteLength + 3) {
        invalid(
          `Buffer ${index} contains ${decoded.length} bytes but declares a byteLength of ${buffer.byteLength}.`,
        );
      }
      return;
    }

    if (format !== "glb") {
      throw new ModelUploadError(
        `Buffer ${index} references an external or missing file. Custom models must be self-contained: embed buffers as data URIs, then upload again.`,
        { status: 400, code: "EXTERNAL_RESOURCE_NOT_ALLOWED" },
      );
    }

    if (usedGlbBuffer || index !== 0 || !binChunk) {
      invalid(`Buffer ${index} does not have an embedded binary chunk in this GLB file.`);
    }
    usedGlbBuffer = true;
    if (binChunk.length < buffer.byteLength || binChunk.length > buffer.byteLength + 3) {
      invalid("The GLB binary chunk length does not match its declared buffer byteLength.");
    }
  });

  bufferViews.forEach((view, index) => {
    if (!isIndex(view.buffer, buffers.length)) {
      invalid(`Buffer view ${index} refers to an unknown buffer.`);
    }
    const byteOffset = view.byteOffset ?? 0;
    if (!Number.isInteger(byteOffset) || byteOffset < 0) {
      invalid(`Buffer view ${index} has an invalid byteOffset.`);
    }
    if (!Number.isInteger(view.byteLength) || view.byteLength < 1) {
      invalid(`Buffer view ${index} has an invalid byteLength.`);
    }
    const buffer = buffers[view.buffer];
    if (byteOffset + view.byteLength > buffer.byteLength) {
      invalid(`Buffer view ${index} extends beyond its buffer.`);
    }
    if (
      view.byteStride !== undefined &&
      (!Number.isInteger(view.byteStride) ||
        view.byteStride < 4 ||
        view.byteStride > 252 ||
        view.byteStride % 4 !== 0)
    ) {
      invalid(`Buffer view ${index} has an invalid byteStride.`);
    }
  });

  const componentTypes = new Set([5120, 5121, 5122, 5123, 5125, 5126]);
  const accessorTypes = new Set(["SCALAR", "VEC2", "VEC3", "VEC4", "MAT2", "MAT3", "MAT4"]);
  accessors.forEach((accessor, index) => {
    if (!Number.isInteger(accessor.count) || accessor.count < 1) {
      invalid(`Accessor ${index} has an invalid count.`);
    }
    if (!componentTypes.has(accessor.componentType)) {
      invalid(`Accessor ${index} has an unsupported componentType.`);
    }
    if (!accessorTypes.has(accessor.type)) {
      invalid(`Accessor ${index} has an unsupported type.`);
    }
    if (accessor.bufferView !== undefined) {
      if (!isIndex(accessor.bufferView, bufferViews.length)) {
        invalid(`Accessor ${index} refers to an unknown buffer view.`);
      }
      const byteOffset = accessor.byteOffset ?? 0;
      if (!Number.isInteger(byteOffset) || byteOffset < 0) {
        invalid(`Accessor ${index} has an invalid byteOffset.`);
      }
    }
    if (accessor.sparse !== undefined) {
      if (!isPlainObject(accessor.sparse)) {
        invalid(`Accessor ${index} has an invalid sparse definition.`);
      }
      const sparse = accessor.sparse;
      if (
        !Number.isInteger(sparse.count) ||
        sparse.count < 1 ||
        sparse.count > accessor.count
      ) {
        invalid(`Accessor ${index} has an invalid sparse count.`);
      }
      for (const key of ["indices", "values"]) {
        const part = sparse[key];
        if (
          !isPlainObject(part) ||
          !isIndex(part.bufferView, bufferViews.length) ||
          (part.byteOffset !== undefined &&
            (!Number.isInteger(part.byteOffset) || part.byteOffset < 0))
        ) {
          invalid(`Accessor ${index} has an invalid sparse ${key} definition.`);
        }
      }
    }
  });

  images.forEach((image, index) => {
    if (image.uri !== undefined) {
      if (typeof image.uri !== "string") invalid(`Image ${index} has an invalid URI.`);
      validateDataUri(image.uri, "image", `Image ${index}`);
    } else if (image.bufferView !== undefined) {
      if (!isIndex(image.bufferView, bufferViews.length)) {
        invalid(`Image ${index} refers to an unknown buffer view.`);
      }
    } else {
      invalid(`Image ${index} does not contain embedded image data.`);
    }
  });

  samplers.forEach((sampler, index) => {
    if (sampler.magFilter !== undefined && ![9728, 9729].includes(sampler.magFilter)) {
      invalid(`Sampler ${index} has an invalid magFilter.`);
    }
    if (
      sampler.minFilter !== undefined &&
      ![9728, 9729, 9984, 9985, 9986, 9987].includes(sampler.minFilter)
    ) {
      invalid(`Sampler ${index} has an invalid minFilter.`);
    }
    if (
      sampler.wrapS !== undefined &&
      ![33071, 33648, 10497].includes(sampler.wrapS)
    ) {
      invalid(`Sampler ${index} has an invalid wrapS.`);
    }
    if (
      sampler.wrapT !== undefined &&
      ![33071, 33648, 10497].includes(sampler.wrapT)
    ) {
      invalid(`Sampler ${index} has an invalid wrapT.`);
    }
  });

  textures.forEach((texture, index) => {
    if (texture.source !== undefined && !isIndex(texture.source, images.length)) {
      invalid(`Texture ${index} refers to an unknown image.`);
    }
    if (texture.sampler !== undefined && !isIndex(texture.sampler, samplers.length)) {
      invalid(`Texture ${index} refers to an unknown sampler.`);
    }
  });

  meshes.forEach((mesh, meshIndex) => {
    if (!Array.isArray(mesh.primitives) || mesh.primitives.length === 0) {
      invalid(`Mesh ${meshIndex} must contain at least one primitive.`);
    }
    if (mesh.primitives.length > limits.primitivesPerMesh) {
      throw new ModelUploadError(
        `This model is too complex to import safely (mesh ${meshIndex} has too many primitives). Simplify or export a lighter model and try again.`,
        { status: 400, code: "MODEL_TOO_COMPLEX" },
      );
    }
    mesh.primitives.forEach((primitive, primitiveIndex) => {
      if (!isPlainObject(primitive) || !isPlainObject(primitive.attributes)) {
        invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} is missing its attributes.`);
      }
      const attributeNames = Object.keys(primitive.attributes);
      if (attributeNames.length === 0) {
        invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} has no attributes.`);
      }
      attributeNames.forEach((name) => {
        if (!isIndex(primitive.attributes[name], accessors.length)) {
          invalid(
            `Mesh ${meshIndex} primitive ${primitiveIndex} attribute "${name}" refers to an unknown accessor.`,
          );
        }
      });
      if (primitive.indices !== undefined && !isIndex(primitive.indices, accessors.length)) {
        invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} refers to unknown indices.`);
      }
      if (primitive.material !== undefined && !isIndex(primitive.material, materials.length)) {
        invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} refers to an unknown material.`);
      }
      if (
        primitive.mode !== undefined &&
        (!Number.isInteger(primitive.mode) || primitive.mode < 0 || primitive.mode > 6)
      ) {
        invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} has an invalid draw mode.`);
      }
      if (primitive.targets !== undefined) {
        if (!Array.isArray(primitive.targets)) {
          invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} has invalid morph targets.`);
        }
        primitive.targets.forEach((target) => {
          if (!isPlainObject(target)) {
            invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} has an invalid morph target.`);
          }
          Object.values(target).forEach((accessorIndex) => {
            if (!isIndex(accessorIndex, accessors.length)) {
              invalid(`Mesh ${meshIndex} primitive ${primitiveIndex} has an unknown morph target accessor.`);
            }
          });
        });
      }
    });
  });

  nodes.forEach((node, index) => {
    if (node.mesh !== undefined && !isIndex(node.mesh, meshes.length)) {
      invalid(`Node ${index} refers to an unknown mesh.`);
    }
    if (node.camera !== undefined && !isIndex(node.camera, cameras.length)) {
      invalid(`Node ${index} refers to an unknown camera.`);
    }
    if (node.skin !== undefined && !isIndex(node.skin, skins.length)) {
      invalid(`Node ${index} refers to an unknown skin.`);
    }
    if (node.children !== undefined) {
      if (!Array.isArray(node.children)) invalid(`Node ${index} has invalid children.`);
      node.children.forEach((child) => {
        if (!isIndex(child, nodes.length)) {
          invalid(`Node ${index} refers to an unknown child node.`);
        }
      });
    }
  });

  const visitState = new Map();
  function visitNode(index) {
    const state = visitState.get(index);
    if (state === 2) return;
    if (state === 1) invalid("The model's node hierarchy contains a cycle.");
    visitState.set(index, 1);
    (nodes[index].children ?? []).forEach(visitNode);
    visitState.set(index, 2);
  }
  nodes.forEach((_, index) => visitNode(index));

  scenes.forEach((scene, index) => {
    if (scene.nodes !== undefined) {
      if (!Array.isArray(scene.nodes)) invalid(`Scene ${index} has invalid nodes.`);
      scene.nodes.forEach((nodeIndex) => {
        if (!isIndex(nodeIndex, nodes.length)) {
          invalid(`Scene ${index} refers to an unknown node.`);
        }
      });
    }
  });
  if (document.scene !== undefined && !isIndex(document.scene, scenes.length)) {
    invalid("The model refers to an unknown default scene.");
  }

  skins.forEach((skin, index) => {
    if (!Array.isArray(skin.joints) || skin.joints.length === 0) {
      invalid(`Skin ${index} must contain joints.`);
    }
    skin.joints.forEach((joint) => {
      if (!isIndex(joint, nodes.length)) invalid(`Skin ${index} refers to an unknown joint.`);
    });
    if (skin.skeleton !== undefined && !isIndex(skin.skeleton, nodes.length)) {
      invalid(`Skin ${index} refers to an unknown skeleton node.`);
    }
    if (
      skin.inverseBindMatrices !== undefined &&
      !isIndex(skin.inverseBindMatrices, accessors.length)
    ) {
      invalid(`Skin ${index} refers to an unknown inverseBindMatrices accessor.`);
    }
  });

  animations.forEach((animation, index) => {
    if (!Array.isArray(animation.channels) || !Array.isArray(animation.samplers)) {
      invalid(`Animation ${index} is missing its channels or samplers.`);
    }
    animation.channels.forEach((channel) => {
      if (!isPlainObject(channel) || !isPlainObject(channel.target)) {
        invalid(`Animation ${index} has an invalid channel.`);
      }
      if (
        channel.target.node !== undefined &&
        !isIndex(channel.target.node, nodes.length)
      ) {
        invalid(`Animation ${index} refers to an unknown target node.`);
      }
      if (!isIndex(channel.sampler, animation.samplers.length)) {
        invalid(`Animation ${index} refers to an unknown sampler.`);
      }
    });
    animation.samplers.forEach((sampler) => {
      if (
        !isPlainObject(sampler) ||
        !isIndex(sampler.input, accessors.length) ||
        !isIndex(sampler.output, accessors.length)
      ) {
        invalid(`Animation ${index} has an invalid sampler.`);
      }
    });
  });
}

function validateGltfDocument(document, format, binChunk = null) {
  if (!isPlainObject(document)) {
    invalid("The model file must contain a JSON object.");
  }
  if (!isPlainObject(document.asset) || typeof document.asset.version !== "string") {
    invalid("The glTF file is missing its asset.version declaration.");
  }
  const version = document.asset.version.trim();
  if (version !== "2.0") {
    throw new ModelUploadError(
      `glTF asset version "${version || "unknown"}" is not supported. Export a self-contained glTF 2.0 model and try again.`,
      { status: 400, code: "UNSUPPORTED_MODEL_VERSION" },
    );
  }
  if (
    document.asset.minVersion !== undefined &&
    (typeof document.asset.minVersion !== "string" ||
      document.asset.minVersion.trim() !== "2.0")
  ) {
    throw new ModelUploadError(
      "This model requires a newer glTF version than 2.0. Export a glTF 2.0 model and try again.",
      { status: 400, code: "UNSUPPORTED_MODEL_VERSION" },
    );
  }

  validateDocumentReferences(document, format, binChunk);
}

function validateGlb(buffer) {
  const JSON_CHUNK_TYPE = 0x4e4f534a;
  const BIN_CHUNK_TYPE = 0x004e4942;

  if (buffer.length < 12) {
    invalid("This GLB file is too short to contain a valid header.");
  }
  if (buffer.toString("latin1", 0, 4) !== "glTF") {
    invalid("This file is missing the GLB binary header. Upload a valid .glb or .gltf file.");
  }

  const version = buffer.readUInt32LE(4);
  if (version !== 2) {
    throw new ModelUploadError(
      `GLB version ${version} is not supported. Export a GLB 2.0 model and try again.`,
      { status: 400, code: "UNSUPPORTED_MODEL_VERSION" },
    );
  }

  const declaredLength = buffer.readUInt32LE(8);
  if (declaredLength !== buffer.length) {
    invalid("This GLB file is truncated or its declared length does not match the file.");
  }

  let offset = 12;
  let jsonChunk = null;
  let binChunk = null;
  let chunkIndex = 0;

  while (offset < buffer.length) {
    if (offset + 8 > buffer.length) {
      invalid("This GLB file contains a truncated chunk header.");
    }
    const chunkLength = buffer.readUInt32LE(offset);
    const chunkType = buffer.readUInt32LE(offset + 4);
    offset += 8;

    if (chunkLength % 4 !== 0) {
      invalid("This GLB file contains an unaligned chunk.");
    }
    if (offset + chunkLength > buffer.length) {
      invalid("This GLB file contains a chunk that extends beyond the end of the file.");
    }
    const chunk = buffer.subarray(offset, offset + chunkLength);
    offset += chunkLength;

    if (chunkIndex === 0) {
      if (chunkType !== JSON_CHUNK_TYPE) {
        invalid("This GLB file must begin with a JSON chunk.");
      }
      if (chunkLength === 0) {
        invalid("This GLB file contains an empty JSON chunk.");
      }
      jsonChunk = chunk;
    } else if (chunkType === JSON_CHUNK_TYPE) {
      invalid("This GLB file contains more than one JSON chunk.");
    } else if (chunkType === BIN_CHUNK_TYPE) {
      if (binChunk) {
        invalid("This GLB file contains more than one binary chunk.");
      }
      binChunk = chunk;
    }
    chunkIndex += 1;
  }

  if (!jsonChunk) {
    invalid("This GLB file does not contain a JSON chunk.");
  }

  let jsonText;
  try {
    jsonText = new TextDecoder("utf-8", { fatal: true })
      .decode(jsonChunk)
      .replace(/[\u0000\u0020]+$/g, "");
  } catch {
    invalid("This GLB file contains a JSON chunk that is not valid UTF-8.");
  }

  let document;
  try {
    document = JSON.parse(jsonText);
  } catch {
    invalid("This GLB file contains malformed JSON metadata.");
  }

  validateGltfDocument(document, "glb", binChunk);
}

function validateGltf(buffer) {
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(buffer);
  } catch {
    invalid("This GLTF file is not valid UTF-8 text.");
  }
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);

  let document;
  try {
    document = JSON.parse(text);
  } catch {
    invalid("This GLTF file does not contain valid JSON.");
  }

  validateGltfDocument(document, "gltf");
}

export function validateUploadedModelFile(file, maxBytes) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw new ModelUploadError("Choose a .glb or .gltf model file to upload.", {
      status: 400,
      code: "MODEL_FILE_REQUIRED",
    });
  }

  const buffer = file.buffer;
  if (buffer.length === 0) {
    invalid("The selected model file is empty.");
  }
  if (buffer.length > maxBytes) {
    throw new ModelUploadError(
      `Model files must be ${Math.round(maxBytes / (1024 * 1024))} MB or smaller.`,
      { status: 413, code: "MODEL_TOO_LARGE" },
    );
  }

  const envelope = validateModelEnvelope(file.originalname, file.mimetype);

  if (envelope.format === "glb") {
    validateGlb(buffer);
  } else {
    validateGltf(buffer);
  }

  return {
    ...envelope,
    sizeBytes: buffer.length,
  };
}
