import crypto from "node:crypto";
import { env } from "../config/env.js";
import { CustomModel, serializeCustomModel } from "../models/CustomModel.js";
import { FloorPlan } from "../models/FloorPlan.js";
import { planAccessFilter } from "../utils/collaboration.js";
import {
  createStorageKey,
  modelStorage,
  ModelStorageError,
} from "../storage/modelStorage.js";
import {
  deriveModelName,
  ModelUploadError,
  validateModelName,
  validateUploadedModelFile,
} from "../utils/modelValidation.js";

const MODEL_ID_PATTERN = /^[0-9a-f]{24}$/i;
const userLocks = new Map();

function isValidModelId(id) {
  return typeof id === "string" && MODEL_ID_PATTERN.test(id);
}

function invalidModelId(res) {
  return res.status(404).json({
    status: "error",
    code: "MODEL_NOT_FOUND",
    message: "Model not found.",
  });
}

// A model is readable by its owner, or by a member of a floor plan that
// currently references it. Uploads/renames/deletes remain owner-only.
async function findReadableModel(userId, id) {
  const owned = await CustomModel.findOne({ _id: id, owner: userId }).lean();
  if (owned) return owned;

  const referenced = await FloorPlan.exists({
    $and: [
      {
        rooms: {
          $elemMatch: {
            items: {
              $elemMatch: { kind: "custom", modelId: String(id).toLowerCase() },
            },
          },
        },
      },
      planAccessFilter(userId),
    ],
  });
  if (!referenced) return null;
  return CustomModel.findOne({ _id: id }).lean();
}

function validationError(res, errors, message = "Please review the highlighted fields.") {
  return res.status(400).json({
    status: "error",
    code: "VALIDATION_ERROR",
    message,
    errors,
  });
}

function formatMegabytes(bytes) {
  const megabytes = bytes / (1024 * 1024);
  return Number.isInteger(megabytes) ? String(megabytes) : megabytes.toFixed(1);
}

function withUserModelLock(userId, task) {
  const key = String(userId);
  const previous = userLocks.get(key) ?? Promise.resolve();
  const run = previous.catch(() => {}).then(task);
  const guard = run.catch(() => {});
  userLocks.set(key, guard);

  return run.finally(() => {
    if (userLocks.get(key) === guard) userLocks.delete(key);
  });
}

async function readUsage(ownerId) {
  const rows = await CustomModel.aggregate([
    { $match: { owner: ownerId } },
    {
      $group: {
        _id: null,
        modelCount: { $sum: 1 },
        totalBytes: { $sum: "$sizeBytes" },
      },
    },
  ]);

  return {
    modelCount: rows[0]?.modelCount ?? 0,
    totalBytes: rows[0]?.totalBytes ?? 0,
  };
}

function limitsPayload() {
  return {
    maxModels: env.modelMaxPerUser,
    maxStorageBytes: env.modelStorageQuotaBytes,
    maxUploadBytes: env.modelUploadMaxBytes,
  };
}

export async function listModels(req, res) {
  res.set("Cache-Control", "no-store");

  const [models, usage] = await Promise.all([
    CustomModel.find({ owner: req.user._id })
      .sort({ createdAt: -1, _id: -1 })
      .lean(),
    readUsage(req.user._id),
  ]);

  return res.status(200).json({
    status: "ok",
    models: models.map(serializeCustomModel),
    usage,
    limits: limitsPayload(),
  });
}

export async function getModel(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!isValidModelId(id)) return invalidModelId(res);

  const model = await findReadableModel(req.user._id, id);
  if (!model) return invalidModelId(res);

  return res.status(200).json({
    status: "ok",
    model: serializeCustomModel(model),
  });
}

export async function createModel(req, res) {
  res.set("Cache-Control", "no-store");

  if (!req.file) {
    throw new ModelUploadError("Choose a .glb or .gltf model file to upload.", {
      status: 400,
      code: "MODEL_FILE_REQUIRED",
    });
  }

  const uploaded = validateUploadedModelFile(req.file, env.modelUploadMaxBytes);

  let name;
  const requestedName = req.body?.name;
  if (requestedName === undefined) {
    name = deriveModelName(uploaded.originalFilename);
  } else {
    if (typeof requestedName !== "string") {
      return validationError(res, { name: "Model name must be text." });
    }
    if (requestedName.trim() === "") {
      name = deriveModelName(uploaded.originalFilename);
    } else {
      const result = validateModelName(requestedName);
      if (result.error) return validationError(res, { name: result.error });
      name = result.name;
    }
  }

  const buffer = req.file.buffer;

  const created = await withUserModelLock(req.user._id, async () => {
    const [count, usage] = await Promise.all([
      CustomModel.countDocuments({ owner: req.user._id }),
      readUsage(req.user._id),
    ]);

    if (count >= env.modelMaxPerUser) {
      throw new ModelUploadError(
        `Your model library has reached its limit of ${env.modelMaxPerUser} models. Delete a model before uploading another.`,
        { status: 409, code: "MODEL_LIMIT_REACHED" },
      );
    }

    if (usage.totalBytes + uploaded.sizeBytes > env.modelStorageQuotaBytes) {
      throw new ModelUploadError(
        `This upload would exceed your ${formatMegabytes(env.modelStorageQuotaBytes)} MB model storage allowance. Delete a model to free space, or upload a smaller file.`,
        { status: 409, code: "MODEL_STORAGE_QUOTA_EXCEEDED" },
      );
    }

    const storageKey = createStorageKey(uploaded.format);

    await modelStorage.save({
      key: storageKey,
      buffer,
      contentType: uploaded.mimeType,
    });

    const checksumSha256 = crypto.createHash("sha256").update(buffer).digest("hex");

    try {
      return await CustomModel.create({
        owner: req.user._id,
        name,
        originalFilename: uploaded.originalFilename,
        format: uploaded.format,
        mimeType: uploaded.mimeType,
        sizeBytes: uploaded.sizeBytes,
        storageKey,
        storageProvider: modelStorage.provider,
        checksumSha256,
      });
    } catch (error) {
      await modelStorage.remove(storageKey).catch((cleanupError) => {
        console.error(
          "[models] Failed to remove a stored asset after a database error:",
          cleanupError,
        );
      });
      throw error;
    }
  });

  return res.status(201).json({
    status: "ok",
    message: "Model uploaded.",
    model: serializeCustomModel(created),
  });
}

export async function updateModel(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!isValidModelId(id)) return invalidModelId(res);

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return validationError(res, { body: "A model name is required." });
  }

  const suppliedFields = Object.keys(req.body);
  if (suppliedFields.length === 0) {
    return validationError(res, { body: "No changes were supplied." });
  }
  if (suppliedFields.some((field) => field !== "name")) {
    return validationError(res, {
      body: "Only the model name can be updated.",
    });
  }

  const result = validateModelName(req.body.name);
  if (result.error) {
    return validationError(res, { name: result.error });
  }

  const model = await CustomModel.findOneAndUpdate(
    { _id: id, owner: req.user._id },
    { $set: { name: result.name } },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!model) return invalidModelId(res);

  return res.status(200).json({
    status: "ok",
    message: "Model renamed.",
    model: serializeCustomModel(model),
  });
}

export async function deleteModel(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!isValidModelId(id)) return invalidModelId(res);

  const deleted = await withUserModelLock(req.user._id, async () => {
    const model = await CustomModel.findOne({
      _id: id,
      owner: req.user._id,
    }).lean();
    if (!model) return false;

    let backup = null;
    try {
      backup = await modelStorage.read(model.storageKey);
    } catch (error) {
      if (!(error instanceof ModelStorageError) || error.code !== "MODEL_FILE_MISSING") {
        throw error;
      }
    }

    await modelStorage.remove(model.storageKey);

    try {
      const removed = await CustomModel.findOneAndDelete({
        _id: model._id,
        owner: req.user._id,
      });
      if (!removed) return false;
    } catch (error) {
      if (backup) {
        await modelStorage
          .save({
            key: model.storageKey,
            buffer: backup,
            contentType: model.mimeType,
          })
          .catch((restoreError) => {
            console.error(
              "[models] Failed to restore a stored asset after a database error:",
              restoreError,
            );
          });
      }
      throw error;
    }

    return true;
  });

  if (!deleted) return invalidModelId(res);

  return res.status(200).json({
    status: "ok",
    message: "Model deleted.",
    id,
  });
}

export async function getModelFile(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!isValidModelId(id)) return invalidModelId(res);

  const model = await findReadableModel(req.user._id, id);
  if (!model) return invalidModelId(res);

  const buffer = await modelStorage.read(model.storageKey);
  const asciiFilename = model.originalFilename
    .replace(/[^\x20-\x7e]/g, "_")
    .replace(/["\\]/g, "_");

  res.set("Content-Type", model.mimeType);
  res.set("Content-Length", String(buffer.length));
  res.set(
    "Content-Disposition",
    `inline; filename="${asciiFilename}"; filename*=UTF-8''${encodeURIComponent(model.originalFilename)}`,
  );

  return res.status(200).send(buffer);
}
