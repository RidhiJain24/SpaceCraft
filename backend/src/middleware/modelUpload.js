import multer from "multer";
import { env } from "../config/env.js";
import {
  ModelUploadError,
  validateModelEnvelope,
} from "../utils/modelValidation.js";

const MAX_FIELD_BYTES = 8 * 1024;
const MAX_FIELDS = 3;
const MAX_PARTS = 6;

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: env.modelUploadMaxBytes,
    files: 1,
    fields: MAX_FIELDS,
    fieldSize: MAX_FIELD_BYTES,
    parts: MAX_PARTS,
  },
  fileFilter(req, file, callback) {
    try {
      validateModelEnvelope(file.originalname, file.mimetype);
      callback(null, true);
    } catch (error) {
      callback(error);
    }
  },
});

function formatMegabytes(bytes) {
  const megabytes = bytes / (1024 * 1024);
  return Number.isInteger(megabytes) ? String(megabytes) : megabytes.toFixed(1);
}

function mapUploadError(error) {
  if (error instanceof ModelUploadError) return error;

  if (error instanceof multer.MulterError) {
    if (error.code === "LIMIT_FILE_SIZE") {
      return new ModelUploadError(
        `Model files must be ${formatMegabytes(env.modelUploadMaxBytes)} MB or smaller. Choose a smaller self-contained .glb or .gltf file.`,
        { status: 413, code: "MODEL_TOO_LARGE" },
      );
    }
    return new ModelUploadError(
      "Upload one model file in the \"model\" field, with an optional name field.",
      { status: 400, code: "INVALID_UPLOAD" },
    );
  }

  if (
    error instanceof Error &&
    /multipart|boundary|unexpected end/i.test(error.message ?? "")
  ) {
    return new ModelUploadError(
      "We couldn't read that upload. Choose the model file again and retry.",
      { status: 400, code: "INVALID_UPLOAD" },
    );
  }

  return error;
}

export function uploadModelFile(req, res, next) {
  upload.single("model")(req, res, (error) => {
    if (!error) {
      next();
      return;
    }
    next(mapUploadError(error));
  });
}
