/*
 * Programmatic glTF/GLB fixtures for My Models E2E tests.
 *
 * Valid fixtures pass backend/src/utils/modelValidation.js and load in
 * three.js GLTFLoader; invalid fixtures exercise specific validation errors.
 */
const GLB_MAGIC = 0x46546c67; // "glTF"
const JSON_CHUNK = 0x4e4f534a; // "JSON"
const BIN_CHUNK = 0x004e4942; // "BIN\0"

function pad4(buffer, padByte = 0) {
  const remainder = buffer.length % 4;
  if (remainder === 0) return buffer;
  return Buffer.concat([buffer, Buffer.alloc(4 - remainder, padByte)]);
}

function triangleGeometry() {
  // One triangle with positions and indices. 36 + 6 bytes before alignment.
  const positions = new Float32Array([
    0, 0, 0,
    1, 0, 0,
    0, 1, 0,
  ]);
  const indices = new Uint16Array([0, 1, 2]);
  return {
    positions: Buffer.from(positions.buffer),
    indices: Buffer.from(indices.buffer),
  };
}

function buildGltfDocument(binLength, totalBufferLength = binLength) {
  return {
    asset: { version: "2.0", generator: "SpaceCraft E2E Fixtures" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ name: "E2E Triangle", mesh: 0 }],
    meshes: [
      {
        name: "E2E Triangle",
        primitives: [
          {
            attributes: { POSITION: 0 },
            indices: 1,
            mode: 4,
          },
        ],
      },
    ],
    buffers: [{ byteLength: totalBufferLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: 36, target: 34962 },
      { buffer: 0, byteOffset: 36, byteLength: 6, target: 34963 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: 3,
        type: "VEC3",
        min: [0, 0, 0],
        max: [1, 1, 0],
      },
      {
        bufferView: 1,
        componentType: 5123,
        count: 3,
        type: "SCALAR",
      },
    ],
  };
}

function buildTriangleBin(extraBytes = 0) {
  const { positions, indices } = triangleGeometry();
  const core = Buffer.concat([positions, indices]); // 42 bytes
  if (extraBytes <= 0) return pad4(core);
  // Extra bytes keep the binary buffer valid: they are simply unreferenced
  // padding beyond the triangle data.
  const targetLength = core.length + extraBytes;
  const padded = Buffer.concat([core, Buffer.alloc(extraBytes)]);
  return pad4(padded, 0x00);
}

function packGlb(document, binBuffer) {
  const jsonBuffer = pad4(Buffer.from(JSON.stringify(document), "utf8"), 0x20);
  const binPadded = binBuffer ? pad4(binBuffer, 0x00) : null;
  const chunks = [];
  const pushChunk = (data, type) => {
    const header = Buffer.alloc(8);
    header.writeUInt32LE(data.length, 0);
    header.writeUInt32LE(type, 4);
    chunks.push(header, data);
  };
  pushChunk(jsonBuffer, JSON_CHUNK);
  if (binPadded) pushChunk(binPadded, BIN_CHUNK);
  const body = Buffer.concat(chunks);
  const header = Buffer.alloc(12);
  header.writeUInt32LE(GLB_MAGIC, 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(12 + body.length, 8);
  return Buffer.concat([header, body]);
}

/**
 * Minimal self-contained binary glTF (.glb), one triangle mesh.
 * @param {number} extraBytes optional unreferenced padding to increase size
 */
function buildTriangleGlb(extraBytes = 0) {
  const bin = buildTriangleBin(extraBytes);
  // buffer.byteLength must match the BIN chunk within tolerance. Include the
  // three mandatory alignment padding bytes after the 42-byte payload when
  // extraBytes=0 so the declared buffer length equals the chunk length.
  const declaredLength = extraBytes > 0 ? 42 + extraBytes : bin.length;
  const document = buildGltfDocument(bin.length, declaredLength);
  return packGlb(document, bin);
}

/**
 * Minimal self-contained JSON glTF (.gltf) with an embedded buffer data URI.
 * @param {number} extraBytes optional unreferenced padding to increase size
 */
function buildTriangleGltf(extraBytes = 0, name = "triangle.gltf") {
  const bin = buildTriangleBin(extraBytes);
  const declaredLength = extraBytes > 0 ? 42 + extraBytes : bin.length;
  const document = buildGltfDocument(bin.length, declaredLength);
  document.buffers[0].uri = `data:application/octet-stream;base64,${bin.toString("base64")}`;
  return {
    name,
    mimeType: "model/gltf+json",
    buffer: Buffer.from(JSON.stringify(document, null, 2), "utf8"),
  };
}

/**
 * ~256 KiB GLB used for throttled upload progress assertions.
 */
function buildPaddedGlb(targetBytes = 262144) {
  const base = buildTriangleGlb(0);
  if (targetBytes <= base.length) return base;
  // 42 bytes payload + extra; GLB overhead is constant.
  const extra = targetBytes - base.length;
  return buildTriangleGlb(extra);
}

/**
 * .gltf document that references an external .bin file (must be rejected).
 */
function buildExternalResourceGltf() {
  const document = buildGltfDocument(42, 42);
  document.buffers[0].uri = "triangle.bin";
  return {
    name: "external-resource.gltf",
    mimeType: "model/gltf+json",
    buffer: Buffer.from(JSON.stringify(document, null, 2), "utf8"),
  };
}

/**
 * Corrupt GLB with a bad magic header.
 */
function buildCorruptGlb() {
  const buffer = Buffer.from(buildTriangleGlb(0));
  buffer.write("NOPE", 0, "latin1");
  return buffer;
}

function fixture(name, mimeType, buffer) {
  return { name, mimeType, buffer };
}

module.exports = {
  buildTriangleGlb,
  buildTriangleGltf,
  buildPaddedGlb,
  buildExternalResourceGltf,
  buildCorruptGlb,
  fixture,
};
