import mongoose from "mongoose";
import { MODEL_FORMATS } from "../utils/modelValidation.js";

const customModelSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Model name is required."],
      trim: true,
      maxlength: [80, "Model name must be 80 characters or fewer."],
    },
    originalFilename: {
      type: String,
      required: true,
      trim: true,
      maxlength: 180,
    },
    format: {
      type: String,
      required: true,
      enum: Object.keys(MODEL_FORMATS),
    },
    mimeType: {
      type: String,
      required: true,
      enum: Object.values(MODEL_FORMATS).map((config) => config.mimeType),
    },
    sizeBytes: {
      type: Number,
      required: true,
      min: 1,
    },
    storageKey: {
      type: String,
      required: true,
      unique: true,
    },
    storageProvider: {
      type: String,
      required: true,
      enum: ["local", "s3"],
    },
    checksumSha256: {
      type: String,
      required: true,
      match: /^[0-9a-f]{64}$/,
    },
    thumbnailKey: {
      type: String,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

customModelSchema.index({ owner: 1, createdAt: -1 });

export const CustomModel = mongoose.model("CustomModel", customModelSchema);

export function serializeCustomModel(model) {
  const source = typeof model.toObject === "function" ? model.toObject() : model;
  const id = String(source._id ?? source.id);

  return {
    id,
    name: source.name,
    originalFilename: source.originalFilename,
    format: source.format,
    mimeType: source.mimeType,
    sizeBytes: source.sizeBytes,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
    fileUrl: `/api/models/${id}/file`,
  };
}
