import mongoose from "mongoose";
import {
  ARCHITECTURE_WALLS,
  FINISH_KEYS,
  ROOM_UNITS,
} from "../utils/editorValidation.js";

const roomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Room name is required."],
      trim: true,
      maxlength: [80, "Room name must be 80 characters or fewer."],
    },
    width: {
      type: Number,
      required: true,
      min: [0.1, "Room width must be positive."],
      max: [100, "Room width is too large."],
    },
    length: {
      type: Number,
      required: true,
      min: [0.1, "Room length must be positive."],
      max: [100, "Room length is too large."],
    },
    unit: {
      type: String,
      required: true,
      enum: {
        values: ROOM_UNITS,
        message: "Measurement unit must be metres or feet.",
      },
    },
  },
  { _id: false },
);

const furnitureItemSchema = new mongoose.Schema(
  {
    id: {
      type: String,
      required: true,
      trim: true,
      maxlength: 64,
    },
    type: {
      type: String,
      required: true,
      trim: true,
      maxlength: 48,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    label: {
      type: String,
      trim: true,
      maxlength: 80,
    },
    hidden: { type: Boolean },
    locked: { type: Boolean },
    x: { type: Number, required: true },
    y: { type: Number, required: true },
    width: { type: Number, required: true },
    height: { type: Number, required: true },
    rotation: { type: Number, required: true, default: 0 },
    wall: {
      type: String,
      enum: {
        values: ARCHITECTURE_WALLS,
        message: "Unknown wall.",
      },
    },
    properties: {
      finish: {
        type: String,
        enum: {
          values: FINISH_KEYS,
          message: "Unknown furniture finish.",
        },
        default: "linen",
      },
      swing: {
        type: String,
        enum: {
          values: ["in", "out"],
          message: "Unknown door swing direction.",
        },
      },
      hinge: {
        type: String,
        enum: {
          values: ["start", "end"],
          message: "Unknown hinge side.",
        },
      },
    },
  },
  { _id: false },
);

const designSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: [true, "Design name is required."],
      trim: true,
      maxlength: [80, "Design name must be 80 characters or fewer."],
    },
    room: {
      type: roomSchema,
      default: null,
    },
    furniture: {
      type: [furnitureItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

designSchema.index({ user: 1, updatedAt: -1 });

export const Design = mongoose.model("Design", designSchema);

export function serializeDesign(design) {
  const source = typeof design.toObject === "function" ? design.toObject() : design;
  const room = source.room
    ? {
        name: source.room.name,
        width: source.room.width,
        length: source.room.length,
        unit: source.room.unit,
      }
    : null;

  const furniture = Array.isArray(source.furniture)
    ? source.furniture.map((item) => {
        const properties = {
          finish: item.properties?.finish ?? "linen",
        };
        if (item.properties?.swing) properties.swing = item.properties.swing;
        if (item.properties?.hinge) properties.hinge = item.properties.hinge;

        const output = {
          id: item.id,
          type: item.type,
          name: item.name,
          x: item.x,
          y: item.y,
          width: item.width,
          height: item.height,
          rotation: item.rotation,
        };
        if (item.wall) output.wall = item.wall;
        output.properties = properties;
        if (item.label) output.label = item.label;
        if (item.hidden === true) output.hidden = true;
        if (item.locked === true) output.locked = true;
        return output;
      })
    : [];

  return {
    id: String(source._id ?? source.id),
    name: source.name,
    room,
    furniture,
    createdAt: source.createdAt,
    updatedAt: source.updatedAt,
  };
}
