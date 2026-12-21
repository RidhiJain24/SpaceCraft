import { FloorPlan } from "../models/FloorPlan.js";
import { FloorPlanVersion } from "../models/FloorPlanVersion.js";
import { env } from "../config/env.js";
import { isObjectIdString, planEditAccessFilter, resolvePlanRole, roleCanEdit } from "../utils/collaboration.js";
import { serializeFloorPlanForClient } from "../utils/floorPlanValidation.js";
import { COLLABORATION_EVENTS, collaborationEvents } from "../services/collaborationEvents.js";
import {
  createAutomaticSnapshot,
  createVersionSnapshot,
  findLatestVersion,
  findVersionByFingerprint,
  findVersionForPlan,
  fingerprintState,
  loadExistingModelIds,
  normalizeRestorableState,
  prunePlanVersions,
  serializeVersionPreview,
  serializeVersionSummary,
} from "../services/versionService.js";

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;
const CLIENT_ID_PATTERN = /^[A-Za-z0-9_-]{8,64}$/;
const VERSION_FILTERS = new Set(["manual", "automatic"]);

function invalidPlan(res) {
  return res.status(404).json({
    status: "error",
    code: "FLOOR_PLAN_NOT_FOUND",
    message: "Floor plan not found.",
  });
}

function invalidVersion(res) {
  return res.status(404).json({
    status: "error",
    code: "VERSION_NOT_FOUND",
    message: "Version not found.",
  });
}

function validationError(res, errors, message = "Please review the version details.") {
  return res.status(400).json({
    status: "error",
    code: "VALIDATION_ERROR",
    message,
    errors,
  });
}

function insufficientRole(res, message) {
  return res.status(403).json({
    status: "error",
    code: "INSUFFICIENT_ROLE",
    message,
  });
}

function conflictResponse(res, plan, expectedRevision) {
  const currentRevision = plan.revision ?? 0;
  const updatedBy = plan.lastEditedByName
    ? {
        id: plan.lastEditedBy ? String(plan.lastEditedBy) : null,
        name: plan.lastEditedByName,
      }
    : null;
  return res.status(409).json({
    status: "error",
    code: "REVISION_CONFLICT",
    message:
      "This floor plan was updated by someone else. Reload the latest version before restoring or saving a version.",
    conflict: {
      floorPlanId: String(plan._id),
      expectedRevision,
      currentRevision,
      updatedAt: plan.updatedAt ?? null,
      updatedBy,
    },
  });
}

function clientIdFromRequest(req) {
  const raw = req.get("x-client-id");
  return typeof raw === "string" && CLIENT_ID_PATTERN.test(raw) ? raw : null;
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function policyPayload() {
  return {
    autoRetentionMax: env.versionAutoRetentionMax,
    retentionMax: env.versionRetentionMax,
  };
}

function revisionClause(expectedRevision) {
  return expectedRevision === 0
    ? { $or: [{ revision: 0 }, { revision: { $exists: false } }] }
    : { revision: expectedRevision };
}

async function loadPlanForActor(id, userId) {
  if (!isObjectIdString(id)) return { state: "invalid" };
  const plan = await FloorPlan.findById(id).lean();
  if (!plan) return { state: "invalid" };
  const role = resolvePlanRole(plan, userId);
  if (!role) return { state: "invalid" };
  return { state: "ok", plan, role };
}

function parsePositiveInt(raw, fallback, { max = Number.MAX_SAFE_INTEGER } = {}) {
  if (raw === undefined || raw === null || raw === "") return fallback;
  const number = Number(raw);
  if (!Number.isInteger(number) || number < 1) return null;
  return Math.min(number, max);
}

export async function listFloorPlanVersions(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlan(res);
  const { plan, role } = loaded;

  const q = typeof req.query.q === "string" ? req.query.q.trim().slice(0, 80) : "";
  const source = typeof req.query.source === "string" ? req.query.source.trim() : "";
  if (source && !VERSION_FILTERS.has(source)) {
    return validationError(res, { source: "Choose manual or automatic versions." });
  }
  const limit = parsePositiveInt(req.query.limit, 50, { max: 100 });
  const page = parsePositiveInt(req.query.page, 1, { max: 100000 });
  if (limit === null) {
    return validationError(res, { limit: "Limit must be a positive integer." });
  }
  if (page === null) {
    return validationError(res, { page: "Page must be a positive integer." });
  }

  const filter = { floorPlan: id };
  if (source) filter.source = source;
  if (q) {
    const pattern = new RegExp(escapeRegex(q), "i");
    filter.$or = [
      { name: pattern },
      { description: pattern },
      { createdByName: pattern },
      { "summary.planName": pattern },
    ];
  }

  const [total, latest, rows] = await Promise.all([
    FloorPlanVersion.countDocuments(filter),
    findLatestVersion(id, { select: "versionNumber" }),
    FloorPlanVersion.find(filter)
      .select("-state -fingerprint")
      .sort({ versionNumber: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
  ]);

  const latestVersionNumber = latest?.versionNumber ?? null;
  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return res.status(200).json({
    status: "ok",
    versions: rows.map((row) =>
      serializeVersionSummary(row, { latestVersionNumber: latestVersionNumber ?? undefined }),
    ),
    total,
    page,
    limit,
    totalPages,
    hasMore: page * limit < total,
    latestVersionNumber,
    currentRevision: plan.revision ?? 0,
    policy: policyPayload(),
    access: {
      role,
      canEdit: roleCanEdit(role),
      canManageVersions: roleCanEdit(role),
    },
  });
}

export async function createFloorPlanVersion(req, res) {
  res.set("Cache-Control", "no-store");

  const { id } = req.params;
  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlan(res);
  const { plan, role } = loaded;
  if (!roleCanEdit(role)) {
    return insufficientRole(
      res,
      "Viewers can preview versions but can't save new versions. Ask the owner for editor access.",
    );
  }

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return validationError(res, { body: "Version details are required." });
  }

  const allowedFields = new Set(["name", "description", "expectedRevision"]);
  const unknownFields = Object.keys(req.body).filter((field) => !allowedFields.has(field));
  const errors = {};
  if (unknownFields.length > 0) {
    errors.body = "Version details contain unsupported fields.";
  }

  const rawName = typeof req.body.name === "string" ? req.body.name.trim() : "";
  if (!rawName) {
    errors.name = "Enter a name for this version.";
  } else if (rawName.length > 80) {
    errors.name = "Version name must be 80 characters or fewer.";
  } else if (CONTROL_CHARS.test(rawName)) {
    errors.name = "Version name contains unsupported characters.";
  }

  let description = "";
  if (req.body.description !== undefined) {
    if (typeof req.body.description !== "string") {
      errors.description = "Description must be text.";
    } else {
      description = req.body.description.trim();
      if (description.length > 500) {
        errors.description = "Description must be 500 characters or fewer.";
      } else if (CONTROL_CHARS.test(description)) {
        errors.description = "Description contains unsupported characters.";
      }
    }
  }

  let expectedRevision;
  const hasExpectedRevision = Object.prototype.hasOwnProperty.call(req.body, "expectedRevision");
  if (hasExpectedRevision) {
    if (!Number.isInteger(req.body.expectedRevision) || req.body.expectedRevision < 0) {
      errors.expectedRevision = "Expected revision must be a non-negative integer.";
    } else {
      expectedRevision = req.body.expectedRevision;
    }
  }

  if (Object.keys(errors).length > 0) {
    return validationError(res, errors);
  }

  const currentRevision = plan.revision ?? 0;
  if (expectedRevision !== undefined && expectedRevision !== currentRevision) {
    return conflictResponse(res, plan, expectedRevision);
  }

  const normalized = normalizeRestorableState(plan);
  if (!normalized.state) {
    return res.status(422).json({
      status: "error",
      code: "PLAN_STATE_INVALID",
      message: "The current floor plan state couldn't be captured. Reload the floor plan and try again.",
    });
  }

  const fingerprint = fingerprintState(normalized.state);
  const duplicate = await findVersionByFingerprint(id, fingerprint);
  if (duplicate) {
    return res.status(409).json({
      status: "error",
      code: "DUPLICATE_VERSION",
      message: `This exact floor plan state is already saved as version ${duplicate.versionNumber}: ${duplicate.name}.`,
      existingVersion: serializeVersionSummary(duplicate),
    });
  }

  const created = await createVersionSnapshot({
    planId: id,
    state: normalized.state,
    name: rawName,
    description,
    source: "manual",
    kind: "manual",
    revision: currentRevision,
    actorId: req.user._id,
    actorName: req.user.name,
    actorRole: role,
  });

  if (!created) {
    return res.status(422).json({
      status: "error",
      code: "PLAN_STATE_INVALID",
      message: "The current floor plan state couldn't be captured. Reload the floor plan and try again.",
    });
  }
  if (created.duplicate) {
    return res.status(409).json({
      status: "error",
      code: "DUPLICATE_VERSION",
      message: `This exact floor plan state is already saved as version ${created.versionNumber}: ${created.name}.`,
      existingVersion: serializeVersionSummary(created),
    });
  }

  await prunePlanVersions(id, {
    protectIds: [String(created._id)],
  }).catch((error) => {
    console.error("[versions] Retention cleanup failed:", error.message);
  });

  const latest = await findLatestVersion(id, { select: "versionNumber" });
  const summary = serializeVersionSummary(created, {
    latestVersionNumber: latest?.versionNumber,
  });

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_VERSION, {
    floorPlanId: id,
    change: "created",
    actor: { id: String(req.user._id), name: req.user.name },
    version: summary,
  });

  return res.status(201).json({
    status: "ok",
    message: `Version ${created.versionNumber} saved.`,
    version: summary,
    policy: policyPayload(),
  });
}

export async function getFloorPlanVersionPreview(req, res) {
  res.set("Cache-Control", "no-store");

  const { id, versionId } = req.params;
  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlan(res);
  const { plan, role } = loaded;

  if (!isObjectIdString(versionId)) return invalidVersion(res);
  const version = await findVersionForPlan(id, versionId);
  if (!version) return invalidVersion(res);

  const normalized = normalizeRestorableState(version.state);
  if (!normalized.state) {
    return res.status(422).json({
      status: "error",
      code: "VERSION_INVALID",
      message: "This saved version can't be previewed because its snapshot is invalid.",
    });
  }

  const existingModelIds = await loadExistingModelIds(normalized.state.rooms);
  const previewPlan = serializeVersionPreview(
    plan,
    { ...version, state: normalized.state },
    existingModelIds,
  );
  const latest = await findLatestVersion(id, { select: "versionNumber" });

  const currentNormalized = normalizeRestorableState(plan);
  const matchesCurrent =
    Boolean(currentNormalized.state) &&
    fingerprintState(currentNormalized.state) === version.fingerprint;

  let unavailableCustomModels = 0;
  for (const room of normalized.state.rooms ?? []) {
    for (const item of room.items ?? []) {
      if (item.kind === "custom" && !existingModelIds.has(String(item.modelId))) {
        unavailableCustomModels += 1;
      }
    }
  }

  return res.status(200).json({
    status: "ok",
    version: serializeVersionSummary(version, {
      latestVersionNumber: latest?.versionNumber,
    }),
    preview: {
      historical: true,
      readOnly: true,
      floorPlan: previewPlan,
      estimate: previewPlan.estimate,
      matchesCurrent,
      unavailableCustomModels,
    },
    currentRevision: plan.revision ?? 0,
    access: {
      role,
      canEdit: roleCanEdit(role),
      canManageVersions: roleCanEdit(role),
    },
  });
}

export async function restoreFloorPlanVersion(req, res) {
  res.set("Cache-Control", "no-store");

  const { id, versionId } = req.params;
  if (!isObjectIdString(id)) return invalidPlan(res);

  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return validationError(res, { body: "Restore details are required." });
  }
  const allowedFields = new Set(["expectedRevision", "confirm"]);
  const unknownFields = Object.keys(req.body).filter((field) => !allowedFields.has(field));
  const errors = {};
  if (unknownFields.length > 0) {
    errors.body = "Restore details contain unsupported fields.";
  }
  if (!Number.isInteger(req.body.expectedRevision) || req.body.expectedRevision < 0) {
    errors.expectedRevision = "Expected revision must be a non-negative integer.";
  }
  if (Object.keys(errors).length > 0) {
    return validationError(res, errors, "Please review the restore request.");
  }
  if (req.body.confirm !== true) {
    return res.status(400).json({
      status: "error",
      code: "CONFIRMATION_REQUIRED",
      message: "Confirm that you want to replace the current floor plan with this saved version.",
      errors: { confirm: "Restore confirmation is required." },
    });
  }

  const expectedRevision = req.body.expectedRevision;

  const plan = await FloorPlan.findById(id).lean();
  if (!plan) return invalidPlan(res);
  const role = resolvePlanRole(plan, req.user._id);
  if (!role) return invalidPlan(res);
  if (!roleCanEdit(role)) {
    return insufficientRole(
      res,
      "Viewers can preview versions but can't restore them. Ask the owner for editor access.",
    );
  }

  const currentRevision = plan.revision ?? 0;
  if (expectedRevision !== currentRevision) {
    return conflictResponse(res, plan, expectedRevision);
  }

  if (!isObjectIdString(versionId)) return invalidVersion(res);
  const version = await findVersionForPlan(id, versionId);
  if (!version) return invalidVersion(res);

  const normalizedVersion = normalizeRestorableState(version.state);
  if (!normalizedVersion.state) {
    return res.status(422).json({
      status: "error",
      code: "VERSION_INVALID",
      message: "This saved version can't be restored because its snapshot is invalid.",
    });
  }
  const restoredState = normalizedVersion.state;

  const currentNormalized = normalizeRestorableState(plan);
  if (!currentNormalized.state) {
    return res.status(422).json({
      status: "error",
      code: "PLAN_STATE_INVALID",
      message: "The current floor plan state couldn't be validated, so it can't be safely backed up.",
    });
  }

  // Recovery snapshot of the current state before anything is replaced.
  let recoveryResult;
  try {
    recoveryResult = await createAutomaticSnapshot({
      planId: id,
      state: currentNormalized.state,
      name: `Recovery before restoring v${version.versionNumber}`,
      description: `Automatic safety snapshot saved before ${req.user.name} restored version ${version.versionNumber} (${version.name}).`,
      kind: "recovery",
      revision: currentRevision,
      actorId: req.user._id,
      actorName: req.user.name,
      actorRole: role,
      prune: false,
    });
  } catch (error) {
    console.error("[versions] Recovery snapshot failed:", error.message);
    return res.status(500).json({
      status: "error",
      code: "RECOVERY_SNAPSHOT_FAILED",
      message: "A safety snapshot couldn't be saved, so the floor plan was not restored. Please try again.",
    });
  }
  const recoveryVersion = recoveryResult.version;

  const updated = await FloorPlan.findOneAndUpdate(
    {
      _id: id,
      $and: [planEditAccessFilter(req.user._id), revisionClause(expectedRevision)],
    },
    {
      $set: {
        name: restoredState.name,
        unit: restoredState.unit,
        width: restoredState.width,
        length: restoredState.length,
        rooms: restoredState.rooms,
        connections: restoredState.connections,
        pricing: restoredState.pricing,
        budget: restoredState.budget,
        lastEditedBy: req.user._id,
        lastEditedByName: req.user.name,
      },
      $inc: { revision: 1 },
    },
    { returnDocument: "after", runValidators: true },
  ).lean();

  if (!updated) {
    const latest = await FloorPlan.findById(id).lean();
    if (!latest) return invalidPlan(res);
    const latestRole = resolvePlanRole(latest, req.user._id);
    if (!latestRole) return invalidPlan(res);
    if (!roleCanEdit(latestRole)) {
      return insufficientRole(
        res,
        "Your access to this floor plan changed. Reload the page to view the latest permissions.",
      );
    }
    return conflictResponse(res, latest, expectedRevision);
  }

  await prunePlanVersions(id, {
    protectIds: [String(version._id), String(recoveryVersion._id)],
  }).catch((error) => {
    console.error("[versions] Retention cleanup failed:", error.message);
  });

  const existingModels = await loadExistingModelIds(restoredState.rooms);
  const serialized = serializeFloorPlanForClient(updated, existingModels);
  const latest = await findLatestVersion(id, { select: "versionNumber" });
  const latestVersionNumber = latest?.versionNumber;
  const restoredSummary = serializeVersionSummary(version, { latestVersionNumber });
  const recoverySummary = serializeVersionSummary(recoveryVersion, { latestVersionNumber });

  let unavailableCustomModels = 0;
  for (const room of restoredState.rooms ?? []) {
    for (const item of room.items ?? []) {
      if (item.kind === "custom" && !existingModels.has(String(item.modelId))) {
        unavailableCustomModels += 1;
      }
    }
  }

  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_RESTORED, {
    floorPlanId: id,
    revision: updated.revision,
    restoredAt: updated.updatedAt,
    updatedBy: { id: String(req.user._id), name: req.user.name, role },
    restoredBy: { id: String(req.user._id), name: req.user.name, role },
    version: restoredSummary,
    recoveryVersion: recoverySummary,
    recoverySnapshotCreated: recoveryResult.created,
    clientId: clientIdFromRequest(req),
    floorPlan: serialized,
    unavailableCustomModels,
  });

  return res.status(200).json({
    status: "ok",
    message: `Version ${version.versionNumber} restored.`,
    floorPlan: serialized,
    revision: updated.revision,
    restoredAt: updated.updatedAt,
    restoredVersion: restoredSummary,
    recoveryVersion: recoverySummary,
    recoverySnapshotCreated: recoveryResult.created,
    unavailableCustomModels,
  });
}

export async function deleteFloorPlanVersion(req, res) {
  res.set("Cache-Control", "no-store");

  const { id, versionId } = req.params;
  const loaded = await loadPlanForActor(id, req.user._id);
  if (loaded.state !== "ok") return invalidPlan(res);
  const { plan, role } = loaded;
  if (!roleCanEdit(role)) {
    return insufficientRole(
      res,
      "Viewers can preview versions but can't delete them. Ask the owner for editor access.",
    );
  }
  if (!isObjectIdString(versionId)) return invalidVersion(res);

  const version = await findVersionForPlan(id, versionId);
  if (!version) return invalidVersion(res);

  const latest = await findLatestVersion(id, { select: "versionNumber" });
  if (latest && version.versionNumber === latest.versionNumber) {
    return res.status(409).json({
      status: "error",
      code: "VERSION_PROTECTED",
      message: "The latest version is kept as the current checkpoint and can't be deleted.",
    });
  }

  const currentNormalized = normalizeRestorableState(plan);
  if (
    currentNormalized.state &&
    fingerprintState(currentNormalized.state) === version.fingerprint
  ) {
    return res.status(409).json({
      status: "error",
      code: "VERSION_PROTECTED",
      message: "This version matches the current floor plan state and can't be deleted.",
    });
  }

  const deleted = await FloorPlanVersion.findOneAndDelete({
    _id: versionId,
    floorPlan: id,
  }).lean();
  if (!deleted) return invalidVersion(res);

  const deletedSummary = serializeVersionSummary(version, {
    latestVersionNumber: latest?.versionNumber,
  });
  collaborationEvents.emit(COLLABORATION_EVENTS.PLAN_VERSION, {
    floorPlanId: id,
    change: "deleted",
    actor: { id: String(req.user._id), name: req.user.name },
    version: deletedSummary,
  });

  return res.status(200).json({
    status: "ok",
    message: "Version deleted.",
    deletedVersion: deletedSummary,
  });
}
