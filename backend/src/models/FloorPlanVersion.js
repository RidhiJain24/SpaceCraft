import mongoose from "mongoose";

const versionSummarySchema = new mongoose.Schema(
  {
    planName: { type: String, trim: true, maxlength: 80, default: "" },
    roomCount: { type: Number, default: 0 },
    connectionCount: { type: Number, default: 0 },
    itemCount: { type: Number, default: 0 },
    totalArea: { type: Number, default: 0 },
    totalAreaSqm: { type: Number, default: 0 },
    currency: { type: String, default: "INR" },
    estimatedTotal: { type: Number, default: 0 },
    budgetTotal: { type: Number, default: 0 },
  },
  { _id: false },
);

const floorPlanVersionSchema = new mongoose.Schema(
  {
    floorPlan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FloorPlan",
      required: true,
      index: true,
    },
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    name: {
      type: String,
      required: [true, "Version name is required."],
      trim: true,
      maxlength: [80, "Version name must be 80 characters or fewer."],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, "Version description must be 500 characters or fewer."],
      default: "",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    createdByName: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    createdByRole: {
      type: String,
      required: true,
      enum: ["owner", "editor"],
    },
    source: {
      type: String,
      required: true,
      enum: ["manual", "automatic"],
    },
    kind: {
      type: String,
      required: true,
      enum: ["manual", "milestone", "before-structural-change", "recovery"],
    },
    revision: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    // Canonical validated restorable floor plan state (no transient UI state).
    state: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },
    fingerprint: {
      type: String,
      required: true,
      match: /^[0-9a-f]{64}$/,
    },
    summary: {
      type: versionSummarySchema,
      default: () => ({}),
    },
  },
  { timestamps: true },
);

floorPlanVersionSchema.index({ floorPlan: 1, versionNumber: -1 }, { unique: true });
floorPlanVersionSchema.index({ floorPlan: 1, fingerprint: 1 }, { unique: true });
floorPlanVersionSchema.index({ floorPlan: 1, createdAt: -1 });
floorPlanVersionSchema.index({ floorPlan: 1, source: 1, createdAt: -1 });

export const FloorPlanVersion = mongoose.model("FloorPlanVersion", floorPlanVersionSchema);
