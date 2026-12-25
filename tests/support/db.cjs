/*
 * Scoped MongoDB cleanup for throwaway E2E data.
 *
 * Only records matching the caller's unique run prefix and/or the ids created
 * by that run are removed. Uploaded model files are removed from local storage
 * using the recorded storageKey because deleting the metadata row does not
 * delete the file.
 */
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const mongoose = require(path.join(ROOT, "backend", "node_modules", "mongoose"));

const DEFAULT_URI = "mongodb://127.0.0.1:27017/spacecraft";

function mongoUri() {
  return process.env.MONGODB_URI || DEFAULT_URI;
}

function modelStorageDir() {
  const configured = process.env.MODEL_STORAGE_LOCAL_DIR;
  if (configured) {
    return path.isAbsolute(configured)
      ? configured
      : path.resolve(ROOT, "backend", configured);
  }
  return path.join(ROOT, "backend", "storage", "models");
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function toObjectId(value) {
  if (!value) return null;
  if (value instanceof mongoose.Types.ObjectId) return value;
  if (!/^[a-f0-9]{24}$/i.test(String(value))) return null;
  return new mongoose.Types.ObjectId(String(value));
}

async function connectDb(uri = mongoUri()) {
  if (mongoose.connection.readyState === 1) return mongoose.connection;
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  return mongoose.connection;
}

async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

function safeStorageKey(key) {
  if (typeof key !== "string") return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(key)) return null;
  if (key.includes("..")) return null;
  return key;
}

/**
 * Remove all records created by a run.
 *
 * @param {object} scope
 * @param {string} [scope.emailPrefix] unique prefix shared by throwaway users
 * @param {string[]} [scope.emails] explicit throwaway emails
 * @param {string[]} [scope.userIds]
 * @param {string[]} [scope.designIds]
 * @param {string[]} [scope.planIds]
 * @param {string[]} [scope.modelIds]
 * @param {boolean} [scope.includePrefixedModels] also delete models owned by
 *   prefixed test users (default true when an email prefix is provided)
 * @param {string} [scope.uri]
 */
async function cleanupScoped(scope = {}) {
  const uri = scope.uri || mongoUri();
  await connectDb(uri);
  const db = mongoose.connection.db;
  const summary = {
    users: 0,
    designs: 0,
    plans: 0,
    versions: 0,
    invitations: 0,
    models: 0,
    modelFiles: 0,
  };

  const emailClauses = [];
  if (scope.emailPrefix) {
    emailClauses.push({
      email: {
        $regex: `^${escapeRegex(scope.emailPrefix)}`,
        $options: "i",
      },
    });
  }
  if (Array.isArray(scope.emails) && scope.emails.length) {
    emailClauses.push({ email: { $in: scope.emails } });
  }

  let users = [];
  if (emailClauses.length) {
    users = await db
      .collection("users")
      .find({ $or: emailClauses }, { projection: { _id: 1, email: 1 } })
      .toArray();
  }
  const userIds = new Set();
  for (const user of users) userIds.add(String(user._id));
  for (const id of scope.userIds || []) {
    const objectId = toObjectId(id);
    if (objectId) userIds.add(String(objectId));
  }
  const objectUserIds = [...userIds].map(toObjectId).filter(Boolean);

  // If explicit user ids were supplied without an email prefix, still include
  // those users in the delete set (they are caller-owned throwaway accounts).
  if (objectUserIds.length) {
    const found = await db
      .collection("users")
      .find({ _id: { $in: objectUserIds } }, { projection: { _id: 1 } })
      .toArray();
    for (const user of found) userIds.add(String(user._id));
  }
  const ownerIds = [...userIds].map(toObjectId).filter(Boolean);

  // Custom models + their private storage files.
  const modelClauses = [];
  if (ownerIds.length && scope.includePrefixedModels !== false) {
    modelClauses.push({ owner: { $in: ownerIds } });
  }
  const explicitModelIds = (scope.modelIds || []).map(toObjectId).filter(Boolean);
  if (explicitModelIds.length) modelClauses.push({ _id: { $in: explicitModelIds } });

  let models = [];
  if (modelClauses.length) {
    models = await db
      .collection("custommodels")
      .find({ $or: modelClauses }, { projection: { _id: 1, storageKey: 1 } })
      .toArray();
  }

  const storageDir = modelStorageDir();
  for (const model of models) {
    const key = safeStorageKey(model.storageKey);
    if (!key) continue;
    const filePath = path.join(storageDir, key);
    try {
      await fsp.unlink(filePath);
      summary.modelFiles += 1;
    } catch (error) {
      if (error.code !== "ENOENT") {
        throw new Error(`Failed to remove model file ${filePath}: ${error.message}`);
      }
    }
  }
  if (modelClauses.length) {
    summary.models = (
      await db.collection("custommodels").deleteMany({ $or: modelClauses })
    ).deletedCount;
  }

  // Floor plans owned by the test users, plus explicit plan ids.
  const planClauses = [];
  if (ownerIds.length) planClauses.push({ owner: { $in: ownerIds } });
  const explicitPlanIds = (scope.planIds || []).map(toObjectId).filter(Boolean);
  if (explicitPlanIds.length) planClauses.push({ _id: { $in: explicitPlanIds } });

  let planIds = explicitPlanIds;
  if (planClauses.length) {
    const plans = await db
      .collection("floorplans")
      .find({ $or: planClauses }, { projection: { _id: 1 } })
      .toArray();
    planIds = plans.map((plan) => plan._id);
  }

  const invitationClauses = [];
  if (ownerIds.length) {
    invitationClauses.push({ owner: { $in: ownerIds } });
    invitationClauses.push({ invitee: { $in: ownerIds } });
    invitationClauses.push({ invitedEmail: { $regex: `^${escapeRegex(scope.emailPrefix || "__no_prefix__")}`, $options: "i" } });
  }
  if (planIds.length) invitationClauses.push({ floorPlan: { $in: planIds } });
  if (invitationClauses.length) {
    summary.invitations = (
      await db.collection("collaborationinvitations").deleteMany({
        $or: invitationClauses,
      })
    ).deletedCount;
  }

  if (planIds.length) {
    summary.versions = (
      await db.collection("floorplanversions").deleteMany({
        floorPlan: { $in: planIds },
      })
    ).deletedCount;
  }

  if (planClauses.length) {
    summary.plans = (
      await db.collection("floorplans").deleteMany({ $or: planClauses })
    ).deletedCount;
  }

  // Designs owned by test users, plus explicit design ids.
  const designClauses = [];
  if (ownerIds.length) designClauses.push({ user: { $in: ownerIds } });
  const explicitDesignIds = (scope.designIds || []).map(toObjectId).filter(Boolean);
  if (explicitDesignIds.length) designClauses.push({ _id: { $in: explicitDesignIds } });
  if (designClauses.length) {
    summary.designs = (
      await db.collection("designs").deleteMany({ $or: designClauses })
    ).deletedCount;
  }

  if (objectUserIds.length) {
    summary.users = (
      await db.collection("users").deleteMany({ _id: { $in: objectUserIds } })
    ).deletedCount;
  }

  return summary;
}

/**
 * Baseline counts for the collections touched by the E2E suites.
 */
async function databaseCounts(uri = mongoUri()) {
  await connectDb(uri);
  const db = mongoose.connection.db;
  const names = [
    "users",
    "designs",
    "floorplans",
    "floorplanversions",
    "custommodels",
    "collaborationinvitations",
  ];
  const counts = {};
  for (const collection of names) {
    counts[collection] = await db.collection(collection).countDocuments();
  }
  const storageDir = modelStorageDir();
  let modelFiles = 0;
  try {
    modelFiles = (await fsp.readdir(storageDir)).filter((entry) =>
      /\.(glb|gltf)$/i.test(entry),
    ).length;
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  counts.modelFiles = modelFiles;
  return counts;
}

module.exports = {
  ROOT,
  mongoose,
  mongoUri,
  modelStorageDir,
  connectDb,
  disconnectDb,
  cleanupScoped,
  databaseCounts,
  toObjectId,
};
