import mongoose from "mongoose";
import { Design, serializeDesign } from "../models/Design.js";
import {
  validateFurnitureList,
  validateRoomConfig,
} from "../utils/editorValidation.js";
import { validateDesignInput } from "../utils/validators.js";

const UPDATABLE_FIELDS = new Set(["name", "room", "furniture"]);

function invalidDesignId(res) {
  return res.status(404).json({
    status: "error",
    code: "DESIGN_NOT_FOUND",
    message: "Design not found.",
  });
}

function validationError(res, errors, message = "Please review the highlighted fields.") {
  return res.status(400).json({
    status: "error",
    code: "VALIDATION_ERROR",
    message,
    errors,
  });
}

function plainRoom(room) {
  if (!room) return null;
  return {
    name: room.name,
    width: room.width,
    length: room.length,
    unit: room.unit,
  };
}

function plainFurniture(furniture = []) {
  return furniture.map((item) =>
    typeof item.toObject === "function" ? item.toObject() : item,
  );
}

export async function listDesigns(req, res) {
  res.set("Cache-Control", "no-store");

  const designs = await Design.find({ user: req.user._id })
    .sort({ updatedAt: -1, _id: -1 })
    .lean();

  return res.status(200).json({
    status: "ok",
    designs: designs.map(serializeDesign),
  });
}

export async function createDesign(req, res) {
  res.set("Cache-Control", "no-store");

  const { values, errors } = validateDesignInput(req.body);
  if (Object.keys(errors).length > 0) {
    return validationError(res, errors);
  }

  const design = await Design.create({
    user: req.user._id,
    name: values.name,
  });

  return res.status(201).json({
    status: "ok",
    message: "Design created.",
    design: serializeDesign(design),
  });
}

export async function getDesign(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invalidDesignId(res);

  const design = await Design.findOne({ _id: id, user: req.user._id }).lean();
  if (!design) return invalidDesignId(res);

  return res.status(200).json({
    status: "ok",
    design: serializeDesign(design),
  });
}

export async function updateDesign(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invalidDesignId(res);

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return validationError(res, { body: "Editor data is required." });
  }

  const suppliedFields = Object.keys(req.body);
  if (suppliedFields.length === 0) {
    return validationError(res, { body: "No changes were supplied." });
  }

  const unknownFields = suppliedFields.filter((field) => !UPDATABLE_FIELDS.has(field));
  if (unknownFields.length > 0) {
    return validationError(res, { body: "The request contains unsupported fields." });
  }

  const design = await Design.findOne({ _id: id, user: req.user._id });
  if (!design) return invalidDesignId(res);

  const errors = {};
  const hasName = Object.hasOwn(req.body, "name");
  const hasRoom = Object.hasOwn(req.body, "room");
  const hasFurniture = Object.hasOwn(req.body, "furniture");

  let nextName = design.name;
  let nextRoom = plainRoom(design.room);
  let nextFurniture = plainFurniture(design.furniture);

  if (hasName) {
    const nameResult = validateDesignInput({ name: req.body.name });
    if (Object.keys(nameResult.errors).length > 0) {
      Object.assign(errors, nameResult.errors);
    } else {
      nextName = nameResult.values.name;
    }
  }

  if (hasRoom) {
    const roomResult = validateRoomConfig(req.body.room);
    if (Object.keys(roomResult.errors).length > 0) {
      Object.assign(errors, roomResult.errors);
    } else {
      nextRoom = roomResult.value;
    }
  }

  if (hasFurniture) {
    if (!nextRoom) {
      errors.furniture = "Set up the room before saving furniture.";
    } else {
      const furnitureResult = validateFurnitureList(req.body.furniture, nextRoom);
      if (furnitureResult.error) {
        errors.furniture = furnitureResult.error;
      } else {
        nextFurniture = furnitureResult.value;
      }
    }
  } else if (hasRoom && nextRoom && nextFurniture.length > 0) {
    const furnitureResult = validateFurnitureList(nextFurniture, nextRoom);
    if (furnitureResult.error) {
      errors.room =
        "The existing furniture would no longer fit inside these room dimensions.";
    }
  }

  if (Object.keys(errors).length > 0) {
    return validationError(res, errors, "Please review the room and furniture details.");
  }

  if (hasName) design.name = nextName;
  if (hasRoom) design.room = nextRoom;
  if (hasFurniture) design.furniture = nextFurniture;

  await design.save();

  return res.status(200).json({
    status: "ok",
    message: "Design saved.",
    design: serializeDesign(design),
  });
}

export async function deleteDesign(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  if (!mongoose.isValidObjectId(id)) return invalidDesignId(res);

  const deleted = await Design.findOneAndDelete({ _id: id, user: req.user._id });
  if (!deleted) return invalidDesignId(res);

  return res.status(200).json({
    status: "ok",
    message: "Design deleted.",
  });
}
