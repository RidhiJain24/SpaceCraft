import mongoose from "mongoose";
import {
  CONNECTION_TYPES,
  CURRENCIES,
  FLOOR_UNITS,
  MATERIAL_CATEGORIES,
  ROOM_TYPE_IDS,
} from "../utils/floorPlanValidation.js";

const pointSchema = new mongoose.Schema(
  {
    x: { type: Number, required: true },
    y: { type: Number, required: true },
  },
  { _id: false },
);

const itemSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 64 },
    kind: {
      type: String,
      required: true,
      enum: ["builtin", "custom"],
    },
    type: { type: String, trim: true, maxlength: 48 },
    modelId: {
      type: String,
      match: [/^[0-9a-f]{24}$/, "Custom model identifier is invalid."],
    },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    rotation: { type: Number, required: true, default: 0 },
    label: { type: String, trim: true, maxlength: 80 },
    hidden: { type: Boolean },
    locked: { type: Boolean },
    properties: {
      finish: { type: String, trim: true, maxlength: 48 },
    },
  },
  { _id: false },
);

const roomSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, maxlength: 80 },
    type: {
      type: String,
      required: true,
      enum: ROOM_TYPE_IDS,
    },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    polygon: {
      type: [pointSchema],
      required: true,
      validate: {
        validator: (points) => Array.isArray(points) && points.length >= 3,
        message: "A room boundary needs at least three points.",
      },
    },
    flooringMaterialId: { type: String, required: true, trim: true, maxlength: 64 },
    wallMaterialId: { type: String, required: true, trim: true, maxlength: 64 },
    ceilingMaterialId: { type: String, required: true, trim: true, maxlength: 64 },
    items: { type: [itemSchema], default: [] },
  },
  { _id: false },
);

const connectionSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 64 },
    type: { type: String, required: true, enum: CONNECTION_TYPES },
    fromRoomId: { type: String, required: true, trim: true, maxlength: 64 },
    toRoomId: { type: String, trim: true, maxlength: 64, default: null },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
  },
  { _id: false },
);

const materialSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, trim: true, maxlength: 64 },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    category: { type: String, required: true, enum: MATERIAL_CATEGORIES },
    rate: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const connectionRatesSchema = new mongoose.Schema(
  {
    door: { type: Number, min: 0, default: 0 },
    entrance: { type: Number, min: 0, default: 0 },
    passage: { type: Number, min: 0, default: 0 },
    window: { type: Number, min: 0, default: 0 },
  },
  { _id: false },
);

const pricingSchema = new mongoose.Schema(
  {
    currency: { type: String, required: true, enum: CURRENCIES, default: "INR" },
    laborMode: { type: String, required: true, enum: ["area", "fixed"], default: "area" },
    laborRatePerSqm: { type: Number, required: true, min: 0, default: 650 },
    laborFixed: { type: Number, required: true, min: 0, default: 0 },
    miscPercent: { type: Number, required: true, min: 0, max: 100, default: 5 },
    electricalRatePerSqm: { type: Number, required: true, min: 0, default: 180 },
    connectionRates: { type: connectionRatesSchema, required: true },
    materials: { type: [materialSchema], required: true },
    unitRates: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false },
);

const budgetSchema = new mongoose.Schema(
  {
    total: { type: Number, min: 0, default: 0 },
    roomBudgets: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { _id: false },
);

const collaboratorSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    role: {
      type: String,
      required: true,
      enum: ["editor", "viewer"],
    },
    addedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false },
);

const floorPlanSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    collaborators: {
      type: [collaboratorSchema],
      default: [],
    },
    revision: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    lastEditedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    lastEditedByName: {
      type: String,
      trim: true,
      maxlength: 80,
      default: null,
    },
    name: {
      type: String,
      required: [true, "Floor plan name is required."],
      trim: true,
      maxlength: [80, "Floor plan name must be 80 characters or fewer."],
    },
    unit: {
      type: String,
      required: true,
      enum: {
        values: FLOOR_UNITS,
        message: "Measurement unit must be metres or feet.",
      },
      default: "m",
    },
    width: { type: Number, required: true, min: 1 },
    length: { type: Number, required: true, min: 1 },
    rooms: { type: [roomSchema], default: [] },
    connections: { type: [connectionSchema], default: [] },
    pricing: { type: pricingSchema, required: true },
    budget: { type: budgetSchema, default: () => ({ total: 0, roomBudgets: {} }) },
  },
  { timestamps: true },
);

floorPlanSchema.index({ user: 1, updatedAt: -1 });
floorPlanSchema.index({ "collaborators.user": 1, updatedAt: -1 });

export const FloorPlan = mongoose.model("FloorPlan", floorPlanSchema);
