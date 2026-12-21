import crypto from "node:crypto";
import { env } from "../config/env.js";
import { FloorPlanVersion } from "../models/FloorPlanVersion.js";
import { CustomModel } from "../models/CustomModel.js";
import {
  serializeFloorPlanForClient,
  summarizeFloorPlan,
  validateFloorPlanPayload,
} from "../utils/floorPlanValidation.js";

/**
 * The complete restorable floor plan state. These are the only fields captured
 * in a version snapshot and the only fields a restore writes back. Transient
 * client state (selection, camera, active view, panels, drafts) never enters a
 * snapshot because it never reaches the server payload.
 */
export const RESTORABLE_FIELDS = Object.freeze([
  "name",
  "unit",
  "width",
  "length",
  "rooms",
  "connections",
  "pricing",
  "budget",
]);

const MAX_VERSION_NUMBER_ATTEMPTS = 8;

export function toPlain(doc) {
  return typeof doc?.toObject === "function" ? doc.toObject() : doc;
}

/**
 * Runs a plan or snapshot state through the authoritative validator/normalizer
 * and returns the exact canonical restorable shape.
 */
export function normalizeRestorableState(input) {
  const source = toPlain(input);
  if (!source || typeof source !== "object") {
    return { state: null, errors: { body: "Floor plan state is required." } };
  }
  const candidate = {};
  for (const field of RESTORABLE_FIELDS) {
    if (source[field] !== undefined) candidate[field] = source[field];
  }
  const { value, errors, customRefs } = validateFloorPlanPayload(candidate);
  if (!value || Object.keys(errors).length > 0) {
    return { state: null, errors, customRefs: customRefs ?? [] };
  }
  return { state: value, errors: null, customRefs: customRefs ?? [] };
}

export function canonicalize(value) {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === "object") {
    const sorted = {};
    for (const key of Object.keys(value).sort()) {
      if (value[key] !== undefined) sorted[key] = canonicalize(value[key]);
    }
    return sorted;
  }
  return value;
}

export function fingerprintState(state) {
  return crypto
    .createHash("sha256")
    .update(JSON.stringify(canonicalize(state)))
    .digest("hex");
}

export function buildVersionSummary(state) {
  const summary = summarizeFloorPlan({ _id: "000000000000000000000000", ...state });
  return {
    planName: summary.name,
    roomCount: summary.roomCount,
    connectionCount: summary.connectionCount,
    itemCount: summary.itemCount,
    totalArea: summary.totalArea,
    totalAreaSqm: summary.totalAreaSqm,
    currency: summary.currency,
    estimatedTotal: summary.estimatedTotal,
    budgetTotal: summary.budgetTotal,
  };
}

function creatorIdOf(source) {
  const raw = source.createdBy?._id ?? source.createdBy;
  return raw ? String(raw) : null;
}

export function serializeVersionSummary(version, { latestVersionNumber } = {}) {
  const source = toPlain(version);
  if (!source) return null;
  return {
    id: String(source._id),
    floorPlanId: String(source.floorPlan?._id ?? source.floorPlan),
    versionNumber: source.versionNumber,
    name: source.name,
    description: source.description ?? "",
    source: source.source,
    kind: source.kind,
    revision: source.revision ?? 0,
    createdAt: source.createdAt ?? null,
    createdBy: {
      id: creatorIdOf(source),
      name: source.createdByName ?? "Unknown",
      role: source.createdByRole ?? null,
    },
    summary: {
      planName: source.summary?.planName ?? "",
      roomCount: source.summary?.roomCount ?? 0,
      connectionCount: source.summary?.connectionCount ?? 0,
      itemCount: source.summary?.itemCount ?? 0,
      totalArea: source.summary?.totalArea ?? 0,
      totalAreaSqm: source.summary?.totalAreaSqm ?? 0,
      currency: source.summary?.currency ?? "INR",
      estimatedTotal: source.summary?.estimatedTotal ?? 0,
      budgetTotal: source.summary?.budgetTotal ?? 0,
    },
    ...(typeof latestVersionNumber === "number"
      ? { isLatest: source.versionNumber === latestVersionNumber }
      : {}),
  };
}

export async function findLatestVersion(planId, { select } = {}) {
  let query = FloorPlanVersion.findOne({ floorPlan: planId }).sort({
    versionNumber: -1,
    _id: -1,
  });
  if (select) query = query.select(select);
  return query.lean();
}

export async function findVersionByFingerprint(planId, fingerprint) {
  return FloorPlanVersion.findOne({ floorPlan: planId, fingerprint })
    .sort({ versionNumber: -1, _id: -1 })
    .lean();
}

export function collectCustomModelIds(rooms = []) {
  const ids = new Set();
  for (const room of rooms ?? []) {
    for (const item of room?.items ?? []) {
      if (item?.kind === "custom" && typeof item.modelId === "string") {
        ids.add(item.modelId.toLowerCase());
      }
    }
  }
  return ids;
}

// Only exposes whether referenced custom models still exist. Private storage
// keys, checksums and ownership data never leave the server.
export async function loadExistingModelIds(rooms) {
  const ids = [...collectCustomModelIds(rooms)];
  if (ids.length === 0) return new Set();
  const rows = await CustomModel.find({ _id: { $in: ids } })
    .select("_id")
    .lean();
  return new Set(rows.map((row) => String(row._id).toLowerCase()));
}

/**
 * Allocates the next per-plan version number and inserts an immutable snapshot.
 * Retries on concurrent versionNumber allocation collisions.
 */
export async function createVersionSnapshot({
  planId,
  state,
  name,
  description = "",
  source,
  kind,
  revision,
  actorId,
  actorName,
  actorRole,
}) {
  const normalized = normalizeRestorableState(state);
  if (!normalized.state) return null;
  const canonicalState = normalized.state;
  const fingerprint = fingerprintState(canonicalState);
  const summary = buildVersionSummary(canonicalState);
  const trimmedDescription =
    typeof description === "string" ? description.trim().slice(0, 500) : "";

  let lastError = null;
  for (let attempt = 0; attempt < MAX_VERSION_NUMBER_ATTEMPTS; attempt += 1) {
    const latest = await FloorPlanVersion.findOne({ floorPlan: planId })
      .sort({ versionNumber: -1, _id: -1 })
      .select("versionNumber")
      .lean();
    const nextNumber = (latest?.versionNumber ?? 0) + 1;
    try {
      const created = await FloorPlanVersion.create({
        floorPlan: planId,
        versionNumber: nextNumber,
        name: String(name).trim().slice(0, 80),
        description: trimmedDescription,
        createdBy: actorId,
        createdByName: String(actorName || "Unknown").trim().slice(0, 80),
        createdByRole: actorRole === "owner" ? "owner" : "editor",
        source,
        kind,
        revision: Number.isInteger(revision) && revision >= 0 ? revision : 0,
        state: canonicalState,
        fingerprint,
        summary,
      });
      return created.toObject();
    } catch (error) {
      lastError = error;
      if (error?.code === 11000) {
        // A concurrent writer may have taken the next version number or saved
        // the same state first. Re-check fingerprint duplicates explicitly.
        const existing = await findVersionByFingerprint(planId, fingerprint);
        if (existing) return { ...existing, duplicate: true };
        continue;
      }
      throw error;
    }
  }
  throw lastError ?? new Error("Could not allocate a version number.");
}

/**
 * Creates an automatic snapshot unless an identical state snapshot already
 * exists for the plan. Returns the existing snapshot when deduplicated.
 */
export async function createAutomaticSnapshot({
  planId,
  state,
  name,
  description = "",
  kind,
  revision,
  actorId,
  actorName,
  actorRole,
  prune = true,
}) {
  const normalized = normalizeRestorableState(state);
  if (!normalized.state) {
    throw new Error("Automatic snapshot state is invalid.");
  }
  const fingerprint = fingerprintState(normalized.state);
  const existing = await findVersionByFingerprint(planId, fingerprint);
  if (existing) {
    return { version: existing, created: false, duplicate: true };
  }

  let version;
  try {
    version = await createVersionSnapshot({
      planId,
      state: normalized.state,
      name,
      description,
      source: "automatic",
      kind,
      revision,
      actorId,
      actorName,
      actorRole,
    });
  } catch (error) {
    if (error?.code === 11000) {
      const raced = await findVersionByFingerprint(planId, fingerprint);
      if (raced) return { version: raced, created: false, duplicate: true };
    }
    throw error;
  }

  if (!version) throw new Error("Automatic snapshot could not be created.");
  if (version.duplicate) {
    return { version, created: false, duplicate: true };
  }
  if (prune) {
    await prunePlanVersions(planId, { protectIds: [String(version._id)] }).catch(
      (error) => {
        console.error("[versions] Retention cleanup failed:", error.message);
      },
    );
  }
  return { version, created: true, duplicate: false };
}

export async function findVersionForPlan(planId, versionId) {
  return FloorPlanVersion.findOne({ _id: versionId, floorPlan: planId }).lean();
}

/**
 * Retention policy:
 *  - Keep the newest snapshot (by versionNumber) always.
 *  - Limit automatic snapshots to env.versionAutoRetentionMax, pruning oldest
 *    automatic snapshots first.
 *  - Limit total snapshots to env.versionRetentionMax, pruning oldest
 *    automatic snapshots before oldest manual snapshots.
 *  - Explicitly protected snapshots (e.g. a recovery snapshot just created)
 *    survive unless the hard total limit still requires pruning them, and the
 *    newest snapshot is never deleted.
 */
export async function prunePlanVersions(planId, { protectIds = [] } = {}) {
  const rows = await FloorPlanVersion.find({ floorPlan: planId })
    .select("_id versionNumber source")
    .sort({ versionNumber: -1, _id: -1 })
    .lean();
  if (rows.length === 0) return { deleted: 0, remaining: 0 };

  const latestId = String(rows[0]._id);
  const protectedSet = new Set([latestId, ...protectIds.map(String)]);
  const toDelete = new Set();

  const autos = rows.filter((row) => row.source === "automatic");
  const autoExcess = Math.max(0, autos.length - env.versionAutoRetentionMax);
  for (let index = autos.length - 1; index >= 0 && toDelete.size < autoExcess; index -= 1) {
    const id = String(autos[index]._id);
    if (!protectedSet.has(id)) toDelete.add(id);
  }
  // If protected rows blocked automatic pruning, allow pruning other
  // automatic rows except the newest overall.
  for (let index = autos.length - 1; index >= 0 && toDelete.size < autoExcess; index -= 1) {
    const id = String(autos[index]._id);
    if (id !== latestId) toDelete.add(id);
  }

  const totalNeed = Math.max(0, rows.length - env.versionRetentionMax);
  const oldestFirst = [
    ...rows.filter((row) => row.source === "automatic").reverse(),
    ...rows.filter((row) => row.source !== "automatic").reverse(),
  ];
  for (const row of oldestFirst) {
    if (toDelete.size >= totalNeed) break;
    const id = String(row._id);
    if (protectedSet.has(id)) continue;
    toDelete.add(id);
  }
  for (const row of oldestFirst) {
    if (toDelete.size >= totalNeed) break;
    const id = String(row._id);
    if (id === latestId) continue;
    toDelete.add(id);
  }

  if (toDelete.size > 0) {
    await FloorPlanVersion.deleteMany({
      _id: { $in: [...toDelete] },
      floorPlan: planId,
    });
  }
  return {
    deleted: toDelete.size,
    remaining: rows.length - toDelete.size,
  };
}

/**
 * Captures the exact fields that represent a structural change worth a
 * pre-change automatic snapshot: floor size/unit changes, rooms or openings
 * added/removed, or room types/opening types changed. Furniture moves, finishes
 * and polygon tweaks do not trigger per-autosave snapshots.
 */
function samePolygon(first = [], second = []) {
  if (first.length !== second.length) return false;
  for (let index = 0; index < first.length; index += 1) {
    if (first[index].x !== second[index].x || first[index].y !== second[index].y) {
      return false;
    }
  }
  return true;
}

function sameConnectionGeometry(first, second) {
  return (
    first.type === second.type &&
    first.fromRoomId === second.fromRoomId &&
    (first.toRoomId ?? null) === (second.toRoomId ?? null) &&
    first.x === second.x &&
    first.y === second.y &&
    first.width === second.width
  );
}

export function isStructuralChange(previousState, nextState) {
  if (!previousState || !nextState) return false;
  if (
    previousState.unit !== nextState.unit ||
    previousState.width !== nextState.width ||
    previousState.length !== nextState.length
  ) {
    return true;
  }
  const previousRooms = new Map((previousState.rooms ?? []).map((room) => [room.id, room]));
  const nextRooms = new Map((nextState.rooms ?? []).map((room) => [room.id, room]));
  if (previousRooms.size !== nextRooms.size) return true;
  for (const [id, room] of previousRooms) {
    const after = nextRooms.get(id);
    if (!after || after.type !== room.type) return true;
    if (room.x !== after.x || room.y !== after.y) return true;
    if (!samePolygon(room.polygon, after.polygon)) return true;
  }
  const previousConnections = new Map(
    (previousState.connections ?? []).map((connection) => [connection.id, connection]),
  );
  const nextConnections = new Map(
    (nextState.connections ?? []).map((connection) => [connection.id, connection]),
  );
  if (previousConnections.size !== nextConnections.size) return true;
  for (const [id, connection] of previousConnections) {
    const after = nextConnections.get(id);
    if (!after || !sameConnectionGeometry(connection, after)) return true;
  }
  return false;
}

export function serializeVersionPreview(plan, version, existingModelIds = null) {
  const state = version.state ?? {};
  const snapshot = {
    _id: plan._id ?? plan.id,
    revision: version.revision ?? 0,
    name: state.name,
    unit: state.unit,
    width: state.width,
    length: state.length,
    rooms: state.rooms ?? [],
    connections: state.connections ?? [],
    pricing: state.pricing,
    budget: state.budget,
    createdAt: version.createdAt,
    updatedAt: version.createdAt,
  };
  return serializeFloorPlanForClient(snapshot, existingModelIds);
}
