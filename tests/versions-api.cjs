/*
 * Version History & Restore backend integration suite (REST + Socket.IO).
 *
 * Requires the API server (default http://127.0.0.1:5000), MongoDB and the
 * default retention limits (20 automatic / 50 total) to be running. Creates
 * uniquely-prefixed throwaway accounts, floor plans, versions and one fake
 * custom model record, then removes only those records in the finally block.
 *
 * Run: node tests/versions-api.cjs
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const { io } = require(path.join(__dirname, "../frontend/node_modules/socket.io-client"));
const mongoose = require(path.join(__dirname, "../backend/node_modules/mongoose"));

const BASE = process.env.API_BASE_URL || "http://127.0.0.1:5000";
const ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/spacecraft";
const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const EMAIL_PREFIX = `versions-it-${SUFFIX}`;

let passed = 0;
function pass(label) {
  passed += 1;
  console.log(`PASS  ${label}`);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeSession() {
  const jar = new Map();
  return {
    jar,
    cookieHeader() {
      return [...jar.entries()].map(([name, value]) => `${name}=${value}`).join("; ");
    },
    absorb(response) {
      const cookies =
        typeof response.headers.getSetCookie === "function"
          ? response.headers.getSetCookie()
          : [];
      for (const line of cookies) {
        const [pair] = line.split(";");
        const index = pair.indexOf("=");
        const name = pair.slice(0, index).trim();
        const value = pair.slice(index + 1).trim();
        if (!value || /Max-Age=0/i.test(line)) jar.delete(name);
        else jar.set(name, value);
      }
    },
    async csrf(force = false) {
      if (!force && jar.has("spacecraft_csrf")) return jar.get("spacecraft_csrf");
      const response = await this.request("GET", "/api/auth/csrf", { csrf: false });
      assert.equal(response.status, 200, JSON.stringify(response.data));
      return response.data.csrfToken;
    },
    async request(method, pathName, { body, headers = {}, csrf = true } = {}) {
      const finalHeaders = { Origin: ORIGIN, Accept: "application/json", ...headers };
      let payload = body;
      if (body !== undefined) {
        finalHeaders["Content-Type"] = "application/json";
        payload = JSON.stringify(body);
      }
      if (csrf && method !== "GET") finalHeaders["X-CSRF-Token"] = await this.csrf();
      const cookie = this.cookieHeader();
      if (cookie) finalHeaders.Cookie = cookie;
      const response = await fetch(`${BASE}${pathName}`, {
        method,
        headers: finalHeaders,
        body: payload,
        redirect: "manual",
      });
      this.absorb(response);
      const text = await response.text();
      let data = null;
      try {
        data = JSON.parse(text);
      } catch {
        // Non-JSON responses are surfaced through text.
      }
      return { status: response.status, data, text, headers: response.headers };
    },
  };
}

async function register(session, name, prefix) {
  const email = `${EMAIL_PREFIX}-${prefix}@example.test`;
  const response = await session.request("POST", "/api/auth/register", {
    body: { name, email, password: "Passw0rd!123" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  session.user = response.data.user;
  session.email = email;
  return session;
}

function connectSocket(session, { origin = ORIGIN } = {}) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, {
      transports: ["websocket", "polling"],
      reconnection: false,
      forceNew: true,
      extraHeaders: {
        Cookie: session.cookieHeader(),
        Origin: origin,
      },
    });
    const timer = setTimeout(() => reject(new Error("socket connect timeout")), 5000);
    socket.once("connect", () => {
      clearTimeout(timer);
      resolve(socket);
    });
    socket.once("connect_error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

function emitAck(socket, event, payload, timeout = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`ack timeout for ${event}`)), timeout);
    socket.emit(event, payload, (response) => {
      clearTimeout(timer);
      resolve(response);
    });
  });
}

function waitForEvent(socket, event, predicate = () => true, timeout = 6000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timeout waiting for ${event}`));
    }, timeout);
    function handler(data) {
      if (!predicate(data)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(data);
    }
    socket.on(event, handler);
  });
}

const ROOM_POLYGON = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
  { x: 0, y: 4 },
];

function basePlanPayload(name = "Version Plan") {
  return {
    name,
    unit: "m",
    width: 10,
    length: 8,
    rooms: [
      {
        id: "room-living-1",
        name: "Living Room",
        type: "living",
        x: 0,
        y: 0,
        polygon: ROOM_POLYGON,
        flooringMaterialId: "engineered-oak",
        wallMaterialId: "warm-limewash",
        ceilingMaterialId: "matte-plaster",
        items: [
          {
            id: "item-sofa-1",
            kind: "builtin",
            type: "sofa",
            x: 2,
            y: 1.4,
            width: 2.2,
            height: 0.9,
            rotation: 0,
            label: "Linen sofa",
            hidden: false,
            locked: true,
            properties: { finish: "linen" },
          },
          {
            id: "item-table-1",
            kind: "builtin",
            type: "coffee-table",
            x: 2,
            y: 2.6,
            width: 1.1,
            height: 0.6,
            rotation: 0,
            properties: { finish: "oak" },
          },
        ],
      },
      {
        id: "room-bed-1",
        name: "Bedroom",
        type: "bedroom",
        x: 4,
        y: 0,
        polygon: ROOM_POLYGON,
        flooringMaterialId: "wool-carpet",
        wallMaterialId: "sage-emulsion",
        ceilingMaterialId: "gypsum-board",
        items: [
          {
            id: "item-bed-1",
            kind: "builtin",
            type: "bed",
            x: 2,
            y: 2,
            width: 1.8,
            height: 2.1,
            rotation: 0,
            properties: { finish: "clay" },
          },
        ],
      },
    ],
    connections: [
      {
        id: "open-door-1",
        type: "door",
        fromRoomId: "room-living-1",
        toRoomId: "room-bed-1",
        x: 4,
        y: 2,
        width: 1.1,
      },
      {
        id: "open-win-1",
        type: "window",
        fromRoomId: "room-living-1",
        toRoomId: null,
        x: 0,
        y: 1.5,
        width: 1.2,
      },
      {
        id: "open-entry-1",
        type: "entrance",
        fromRoomId: "room-bed-1",
        toRoomId: null,
        x: 8,
        y: 2,
        width: 1.1,
      },
    ],
    pricing: {
      currency: "INR",
      laborMode: "area",
      laborRatePerSqm: 950,
      miscPercent: 7,
      connectionRates: { door: 7500, window: 5200, entrance: 15000, passage: 3000 },
      unitRates: { sofa: 48000, bed: 42000 },
    },
    budget: {
      total: 850000,
      roomBudgets: { "room-living-1": 320000, "room-bed-1": 280000 },
    },
  };
}

function minimalPlanPayload(name = "Minimal Plan", extra = {}) {
  return {
    name,
    unit: "m",
    width: 6,
    length: 6,
    rooms: [
      {
        id: "room-studio-1",
        name: "Studio",
        type: "office",
        x: 0,
        y: 0,
        polygon: ROOM_POLYGON,
        flooringMaterialId: "engineered-oak",
        wallMaterialId: "warm-limewash",
        ceilingMaterialId: "matte-plaster",
        items: [],
      },
    ],
    connections: [],
    ...extra,
  };
}

// Maps a serialized floor plan to the restorable snapshot shape so snapshots,
// previews and restored plans can be compared field-for-field. Derived room
// dimensions and custom model availability are server-computed, not stored.
function restorableOf(plan) {
  return {
    name: plan.name,
    unit: plan.unit,
    width: plan.width,
    length: plan.length,
    rooms: (plan.rooms ?? []).map((room) => ({
      id: room.id,
      name: room.name,
      type: room.type,
      x: room.x,
      y: room.y,
      polygon: (room.polygon ?? []).map((point) => ({ x: point.x, y: point.y })),
      flooringMaterialId: room.flooringMaterialId,
      wallMaterialId: room.wallMaterialId,
      ceilingMaterialId: room.ceilingMaterialId,
      items: (room.items ?? []).map((item) => {
        const copy = { ...item };
        delete copy.modelAvailable;
        return copy;
      }),
    })),
    connections: (plan.connections ?? []).map((entry) => ({ ...entry })),
    pricing: plan.pricing,
    budget: plan.budget,
  };
}

function assertNoPrivateKeys(value, label) {
  const text = JSON.stringify(value);
  assert.ok(!text.includes("storageKey"), `${label} must not expose storageKey`);
  assert.ok(!text.includes("checksumSha256"), `${label} must not expose checksumSha256`);
  assert.ok(!text.includes("storageProvider"), `${label} must not expose storageProvider`);
  assert.ok(!text.includes("thumbnailKey"), `${label} must not expose thumbnailKey`);
}

const sockets = [];
const createdUserIds = [];
const createdPlanIds = [];
const createdModelIds = [];

async function createPlan(session, body) {
  const response = await session.request("POST", "/api/floor-plans", { body });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  createdPlanIds.push(response.data.floorPlan.id);
  return response.data.floorPlan;
}

async function inviteAndAccept(ownerSession, memberSession, planId, role) {
  const invite = await ownerSession.request("POST", `/api/floor-plans/${planId}/collaborators/invite`, {
    body: { email: memberSession.email, role },
  });
  assert.equal(invite.status, 201, JSON.stringify(invite.data));
  const accept = await memberSession.request(
    "POST",
    `/api/invitations/${invite.data.invitation.id}/accept`,
  );
  assert.equal(accept.status, 200, JSON.stringify(accept.data));
}

async function main() {
  // -------------------------------------------------------------------------
  // Unauthenticated + CSRF checks
  // -------------------------------------------------------------------------
  const anon = makeSession();
  let response = await anon.request("GET", "/api/floor-plans/000000000000000000000001/versions");
  assert.equal(response.status, 401);
  response = await anon.request("POST", "/api/floor-plans/000000000000000000000001/versions", {
    csrf: false,
    body: { name: "Anon" },
  });
  assert.equal(response.status, 401);
  pass("unauthenticated version endpoints reject access");

  // -------------------------------------------------------------------------
  // Accounts and plans
  // -------------------------------------------------------------------------
  const owner = await register(makeSession(), "Version Owner", "owner");
  const editor = await register(makeSession(), "Version Editor", "editor");
  const viewer = await register(makeSession(), "Version Viewer", "viewer");
  const outsider = await register(makeSession(), "Version Outsider", "outsider");
  const retentionOwner = await register(makeSession(), "Version Retention", "retention");
  createdUserIds.push(owner.user.id, editor.user.id, viewer.user.id, outsider.user.id, retentionOwner.user.id);

  const planA = await createPlan(owner, basePlanPayload(`Version Plan A ${SUFFIX}`));
  const planB = await createPlan(owner, minimalPlanPayload(`Version Plan B ${SUFFIX}`));
  const planBaseId = planA.id;

  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    csrf: false,
    headers: { "X-CSRF-Token": "forged-token" },
    body: { name: "Forged version" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "CSRF_INVALID");

  await inviteAndAccept(owner, editor, planBaseId, "editor");
  await inviteAndAccept(owner, viewer, planBaseId, "viewer");

  // -------------------------------------------------------------------------
  // Initial automatic snapshot + list metadata
  // -------------------------------------------------------------------------
  response = await viewer.request("GET", `/api/floor-plans/${planBaseId}/versions`);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.total, 1);
  assert.equal(response.data.versions.length, 1);
  assert.equal(response.data.latestVersionNumber, 1);
  assert.equal(response.data.currentRevision, 0);
  assert.deepEqual(response.data.policy, { autoRetentionMax: 20, retentionMax: 50 });
  assert.deepEqual(response.data.access, {
    role: "viewer",
    canEdit: false,
    canManageVersions: false,
  });
  const initialVersion = response.data.versions[0];
  assert.equal(initialVersion.versionNumber, 1);
  assert.equal(initialVersion.source, "automatic");
  assert.equal(initialVersion.kind, "milestone");
  assert.equal(initialVersion.name, "Initial version");
  assert.equal(initialVersion.floorPlanId, planBaseId);
  assert.equal(initialVersion.isLatest, true);
  assert.equal(initialVersion.revision, 0);
  assert.deepEqual(initialVersion.createdBy, {
    id: owner.user.id,
    name: "Version Owner",
    role: "owner",
  });
  assert.ok(initialVersion.createdAt);
  assert.equal(initialVersion.summary.roomCount, 2);
  assert.equal(initialVersion.summary.connectionCount, 3);
  assert.equal(initialVersion.summary.itemCount, 3);
  assert.ok(initialVersion.summary.estimatedTotal > 0);
  assert.equal(initialVersion.summary.budgetTotal, 850000);
  assert.equal(initialVersion.summary.currency, "INR");
  assert.ok(!("state" in initialVersion), "list must not expose snapshot state");
  assert.ok(!("fingerprint" in initialVersion), "list must not expose fingerprint");
  pass("initial automatic snapshot is created and listed with full metadata");

  // Search, source filter and pagination on the single initial version.
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?q=initial&source=automatic`,
  );
  assert.equal(response.status, 200);
  assert.equal(response.data.total, 1);
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?q=nomatch${SUFFIX}`,
  );
  assert.equal(response.data.total, 0);
  assert.equal(response.data.versions.length, 0);
  assert.equal(response.data.latestVersionNumber, 1);
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?source=bogus`,
  );
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  assert.ok(response.data.errors.source);
  response = await viewer.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=0`);
  assert.equal(response.status, 400);
  response = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=999`);
  assert.equal(response.status, 200);
  assert.equal(response.data.limit, 100);
  response = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?page=0`);
  assert.equal(response.status, 400);
  pass("version list search, source filter and pagination validation");

  // -------------------------------------------------------------------------
  // Unauthorized / cross-project access
  // -------------------------------------------------------------------------
  response = await outsider.request("GET", `/api/floor-plans/${planBaseId}/versions`);
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "FLOOR_PLAN_NOT_FOUND");
  response = await owner.request("GET", `/api/floor-plans/not-an-object-id/versions`);
  assert.equal(response.status, 404);
  response = await owner.request("GET", "/api/floor-plans/000000000000000000000099/versions");
  assert.equal(response.status, 404);
  response = await outsider.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions/${initialVersion.id}`,
  );
  assert.equal(response.status, 404);

  const planBVersions = await owner.request("GET", `/api/floor-plans/${planB.id}/versions`);
  assert.equal(planBVersions.status, 200);
  assert.equal(planBVersions.data.total, 1);
  const planBVersion = planBVersions.data.versions[0];

  // A version id from plan B must never resolve under plan A.
  response = await owner.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions/${planBVersion.id}`,
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "VERSION_NOT_FOUND");
  response = await owner.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${planBVersion.id}/restore`,
    { body: { expectedRevision: 0, confirm: true } },
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "VERSION_NOT_FOUND");
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${planBVersion.id}`,
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "VERSION_NOT_FOUND");
  response = await owner.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions/not-an-object-id`,
  );
  assert.equal(response.status, 404);
  pass("unauthorized and cross-project / cross-plan version access is rejected");

  // -------------------------------------------------------------------------
  // Manual version creation: validation, permissions, duplicates, conflicts
  // -------------------------------------------------------------------------
  response = await viewer.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Viewer version" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");
  response = await outsider.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Outsider version" },
  });
  assert.equal(response.status, 404);

  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "   " },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  assert.ok(response.data.errors.name);
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "x".repeat(81) },
  });
  assert.equal(response.status, 400);
  assert.ok(response.data.errors.name);
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Valid name", description: "d".repeat(501) },
  });
  assert.equal(response.status, 400);
  assert.ok(response.data.errors.description);
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Valid name", floorPlanId: planB.id, source: "automatic" },
  });
  assert.equal(response.status, 400);
  assert.ok(response.data.errors.body);
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Valid name", expectedRevision: -1 },
  });
  assert.equal(response.status, 400);
  assert.ok(response.data.errors.expectedRevision);
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Bad name\u0007control" },
  });
  assert.equal(response.status, 400);
  assert.ok(response.data.errors.name);

  // Duplicate of the initial state (still unchanged) returns the existing version.
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Duplicate of initial", expectedRevision: 0 },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "DUPLICATE_VERSION");
  assert.equal(response.data.existingVersion.versionNumber, 1);
  assert.equal(response.data.existingVersion.id, initialVersion.id);

  // Stale revision on manual creation is rejected with conflict details.
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Stale revision", expectedRevision: 4 },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "REVISION_CONFLICT");
  assert.equal(response.data.conflict.expectedRevision, 4);
  assert.equal(response.data.conflict.currentRevision, 0);
  pass("manual version validation, role checks, CSRF, duplicates and conflicts");

  // Non-structural edit: furniture finish/label/rotation, pricing overrides,
  // budget. No automatic snapshot should be added for this.
  const stateS1Patch = {
    expectedRevision: 0,
    rooms: [
      {
        ...basePlanPayload(`Version Plan A ${SUFFIX}`).rooms[0],
        wallMaterialId: "oak-panelling",
        items: [
          {
            id: "item-sofa-1",
            kind: "builtin",
            type: "sofa",
            x: 1.8,
            y: 1.5,
            width: 2.2,
            height: 0.9,
            rotation: 15,
            label: "Linen sofa by the window",
            hidden: true,
            locked: true,
            properties: { finish: "clay" },
          },
          {
            id: "item-table-1",
            kind: "builtin",
            type: "coffee-table",
            x: 1.8,
            y: 2.8,
            width: 1.1,
            height: 0.6,
            rotation: 15,
            properties: { finish: "walnut" },
          },
        ],
      },
      {
        ...basePlanPayload(`Version Plan A ${SUFFIX}`).rooms[1],
        flooringMaterialId: "terrazzo",
        items: [
          {
            id: "item-bed-1",
            kind: "builtin",
            type: "bed",
            x: 2,
            y: 2,
            width: 1.8,
            height: 2.1,
            rotation: 90,
            properties: { finish: "olive" },
          },
        ],
      },
    ],
    pricing: {
      unitRates: { sofa: 55500, bed: 47000, "coffee-table": 11000 },
      laborRatePerSqm: 1050,
      miscPercent: 9,
    },
    budget: {
      total: 925000,
      roomBudgets: { "room-living-1": 360000, "room-bed-1": 300000 },
    },
  };
  response = await editor.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: stateS1Patch,
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 1);
  let versionsAfterNonStructural = await owner.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions`,
  );
  assert.equal(
    versionsAfterNonStructural.data.total,
    1,
    "non-structural edits must not create automatic snapshots",
  );

  // Owner manual version v2 at revision 1.
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: {
      name: "  Living room refresh  ",
      description: "  Warm finishes, rotated furniture and updated unit rates.  ",
      expectedRevision: 1,
    },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  assert.equal(response.data.message, "Version 2 saved.");
  const manualV2 = response.data.version;
  assert.equal(manualV2.versionNumber, 2);
  assert.equal(manualV2.name, "Living room refresh");
  assert.equal(manualV2.description, "Warm finishes, rotated furniture and updated unit rates.");
  assert.equal(manualV2.source, "manual");
  assert.equal(manualV2.kind, "manual");
  assert.equal(manualV2.revision, 1);
  assert.equal(manualV2.isLatest, true);
  assert.deepEqual(manualV2.createdBy, {
    id: owner.user.id,
    name: "Version Owner",
    role: "owner",
  });
  assert.equal(manualV2.summary.estimatedTotal > 0, true);
  assert.notEqual(manualV2.summary.estimatedTotal, initialVersion.summary.estimatedTotal);

  // Duplicate manual creation of the same state (owner and editor).
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Same state again", expectedRevision: 1 },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "DUPLICATE_VERSION");
  assert.equal(response.data.existingVersion.versionNumber, 2);
  assert.equal(response.data.existingVersion.id, manualV2.id);
  response = await editor.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Editor duplicate", expectedRevision: 1 },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "DUPLICATE_VERSION");
  assert.equal(response.data.existingVersion.versionNumber, 2);

  // Editor non-structural edit (budget) then editor manual version v3.
  response = await editor.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: { expectedRevision: 1, budget: { total: 980000 } },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 2);
  response = await editor.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: { name: "Editor budget checkpoint", description: "", expectedRevision: 2 },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const manualV3 = response.data.version;
  assert.equal(manualV3.versionNumber, 3);
  assert.equal(manualV3.source, "manual");
  assert.equal(manualV3.revision, 2);
  assert.equal(manualV3.description, "");
  assert.deepEqual(manualV3.createdBy, {
    id: editor.user.id,
    name: "Version Editor",
    role: "editor",
  });
  pass("manual version creation captures persisted state with actual actor and role");

  // -------------------------------------------------------------------------
  // Automatic snapshots on structural changes (and only then)
  // -------------------------------------------------------------------------
  const studyRoom = {
    id: "room-study-1",
    name: "Study",
    type: "office",
    x: 4,
    y: 4,
    polygon: [
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 2 },
      { x: 0, y: 2 },
    ],
    flooringMaterialId: "engineered-oak",
    wallMaterialId: "warm-limewash",
    ceilingMaterialId: "matte-plaster",
    items: [],
  };

  // Structural change #1: add a room (editor). Pre-change state matches v3 so
  // it dedupes; post-change milestone v4 is created.
  response = await editor.request("GET", `/api/floor-plans/${planBaseId}`);
  const beforeStructural = response.data.floorPlan;
  response = await editor.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: {
      expectedRevision: 2,
      rooms: [...beforeStructural.rooms, studyRoom],
    },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 3);
  let list = await owner.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?limit=100`,
  );
  assert.equal(list.data.total, 4, "adding a room adds exactly one automatic milestone");
  let v4 = list.data.versions.find((entry) => entry.versionNumber === 4);
  assert.equal(v4.source, "automatic");
  assert.equal(v4.kind, "milestone");
  assert.equal(v4.name, "Layout milestone");
  assert.equal(v4.revision, 3);
  assert.deepEqual(v4.createdBy, {
    id: editor.user.id,
    name: "Version Editor",
    role: "editor",
  });
  assert.equal(v4.summary.roomCount, 3);
  assert.equal(v4.isLatest, true);
  assert.equal(
    list.data.versions.find((entry) => entry.versionNumber === 3).isLatest,
    false,
  );

  // Structural change #2: change a room type (office -> storage).
  response = await editor.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: {
      expectedRevision: 3,
      rooms: [...beforeStructural.rooms, { ...studyRoom, type: "storage" }],
    },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 4);
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(list.data.total, 5);
  const v5 = list.data.versions.find((entry) => entry.versionNumber === 5);
  assert.equal(v5.kind, "milestone");
  assert.equal(v5.source, "automatic");
  assert.equal(v5.revision, 4);

  // Non-structural autosaves: move furniture, change labels/finishes, budget.
  const roomsWithStorageStudy = [...beforeStructural.rooms, { ...studyRoom, type: "storage" }];
  const nonStructuralRoomEdit = roomsWithStorageStudy.map((room) =>
    room.id === "room-living-1"
      ? {
          ...room,
          items: room.items.map((item) =>
            item.id === "item-sofa-1"
              ? {
                  ...item,
                  x: 1.7,
                  y: 1.6,
                  label: "Sofa moved by autosave",
                  rotation: 0,
                  properties: { finish: "olive" },
                }
              : { ...item, rotation: 90 },
          ),
        }
      : room,
  );
  response = await editor.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: {
      expectedRevision: 4,
      rooms: nonStructuralRoomEdit,
      pricing: { unitRates: { sofa: 61000 }, electricalRatePerSqm: 210 },
      budget: { total: 1010000 },
    },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 5);
  response = await owner.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: { expectedRevision: 5, rooms: nonStructuralRoomEdit, budget: { total: 1025000 } },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 6);
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(
    list.data.total,
    5,
    "furniture moves, finish changes, pricing and budget edits never auto-snapshot",
  );

  // Failed updates must not create snapshots or mutate the plan.
  const planBeforeFailed = await owner.request("GET", `/api/floor-plans/${planBaseId}`);
  response = await owner.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: {
      expectedRevision: 4,
      rooms: beforeStructural.rooms,
    },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "REVISION_CONFLICT");
  response = await owner.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: {
      expectedRevision: 6,
      rooms: [...beforeStructural.rooms, { ...studyRoom, x: 5, y: 1 }],
    },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  const planAfterFailed = await owner.request("GET", `/api/floor-plans/${planBaseId}`);
  assert.equal(planAfterFailed.data.floorPlan.revision, 6);
  assert.deepEqual(
    restorableOf(planAfterFailed.data.floorPlan),
    restorableOf(planBeforeFailed.data.floorPlan),
  );
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(list.data.total, 5, "failed updates never create snapshots");

  // Structural change #3: remove the study room. The pre-change state S6 is
  // new in history (v6 "Before structural changes"), and the post-change
  // layout is v7 "Layout milestone".
  response = await owner.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: { expectedRevision: 6, rooms: nonStructuralRoomEdit.filter((room) => room.id !== "room-study-1") },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 7);
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(list.data.total, 7);
  assert.deepEqual(
    list.data.versions.map((entry) => entry.versionNumber),
    [7, 6, 5, 4, 3, 2, 1],
  );
  const v6 = list.data.versions.find((entry) => entry.versionNumber === 6);
  const v7 = list.data.versions.find((entry) => entry.versionNumber === 7);
  assert.equal(v6.source, "automatic");
  assert.equal(v6.kind, "before-structural-change");
  assert.equal(v6.name, "Before structural changes");
  assert.equal(v6.revision, 6);
  assert.equal(v6.summary.roomCount, 3);
  assert.deepEqual(v6.createdBy, { id: owner.user.id, name: "Version Owner", role: "owner" });
  assert.equal(v7.kind, "milestone");
  assert.equal(v7.name, "Layout milestone");
  assert.equal(v7.revision, 7);
  assert.equal(v7.summary.roomCount, 2);
  assert.equal(v7.isLatest, true);

  // Verify search across name/description/author/plan name and pagination.
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?q=refresh`,
  );
  assert.equal(response.data.total, 1);
  assert.equal(response.data.versions[0].versionNumber, 2);
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?q=Editor`,
  );
  assert.deepEqual(
    response.data.versions.map((entry) => entry.versionNumber).sort((a, b) => b - a),
    [5, 4, 3],
  );
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?source=manual`,
  );
  assert.deepEqual(
    response.data.versions.map((entry) => entry.versionNumber),
    [3, 2],
  );
  assert.equal(response.data.total, 2);
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?source=automatic&limit=2&page=1`,
  );
  assert.equal(response.data.total, 5);
  assert.equal(response.data.totalPages, 3);
  assert.equal(response.data.hasMore, true);
  assert.deepEqual(
    response.data.versions.map((entry) => entry.versionNumber),
    [7, 6],
  );
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?source=automatic&limit=2&page=3`,
  );
  assert.equal(response.data.hasMore, false);
  assert.deepEqual(
    response.data.versions.map((entry) => entry.versionNumber),
    [1],
  );
  pass("automatic snapshots fire on structural pre/post changes and dedupe milestones");

  // -------------------------------------------------------------------------
  // Read-only preview (no mutation)
  // -------------------------------------------------------------------------
  const previewBefore = await owner.request("GET", `/api/floor-plans/${planBaseId}`);
  const planBeforePreview = previewBefore.data.floorPlan;
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}`,
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.currentRevision, 7);
  assert.equal(response.data.version.id, manualV2.id);
  assert.equal(response.data.version.versionNumber, 2);
  assert.deepEqual(response.data.access, {
    role: "viewer",
    canEdit: false,
    canManageVersions: false,
  });
  assert.equal(response.data.preview.historical, true);
  assert.equal(response.data.preview.readOnly, true);
  assert.equal(response.data.preview.matchesCurrent, false);
  assert.equal(response.data.preview.unavailableCustomModels, 0);
  assert.equal(response.data.preview.floorPlan.revision, 1);
  assert.equal(response.data.preview.floorPlan.name, `Version Plan A ${SUFFIX}`);
  assert.equal(response.data.preview.floorPlan.revision, 1);
  assert.equal(response.data.preview.floorPlan.unit, "m");
  assert.equal(response.data.preview.floorPlan.width, 10);
  assert.equal(response.data.preview.floorPlan.length, 8);
  assert.equal(response.data.preview.floorPlan.rooms.length, 2);
  assert.equal(response.data.preview.floorPlan.connections.length, 3);
  assert.equal(response.data.preview.floorPlan.rooms[0].wallMaterialId, "oak-panelling");
  assert.equal(response.data.preview.floorPlan.rooms[1].flooringMaterialId, "terrazzo");
  const previewSofaV2 = response.data.preview.floorPlan.rooms[0].items.find(
    (item) => item.id === "item-sofa-1",
  );
  assert.equal(previewSofaV2.x, 1.8);
  assert.equal(previewSofaV2.rotation, 15);
  assert.equal(previewSofaV2.label, "Linen sofa by the window");
  assert.equal(previewSofaV2.hidden, true);
  assert.equal(previewSofaV2.locked, true);
  assert.equal(previewSofaV2.properties.finish, "clay");
  assert.equal(previewSofaV2.modelAvailable, undefined);
  const previewBedV2 = response.data.preview.floorPlan.rooms[1].items[0];
  assert.equal(previewBedV2.rotation, 90);
  assert.equal(previewBedV2.properties.finish, "olive");
  assert.equal(response.data.preview.floorPlan.pricing.unitRates.sofa, 55500);
  assert.equal(response.data.preview.floorPlan.pricing.unitRates["coffee-table"], 11000);
  assert.equal(response.data.preview.floorPlan.pricing.laborRatePerSqm, 1050);
  assert.equal(response.data.preview.floorPlan.pricing.miscPercent, 9);
  assert.equal(response.data.preview.floorPlan.budget.total, 925000);
  assert.equal(response.data.preview.floorPlan.budget.roomBudgets["room-living-1"], 360000);
  assert.equal(response.data.preview.estimate.total, manualV2.summary.estimatedTotal);
  assert.equal(response.data.preview.floorPlan.estimate.total, manualV2.summary.estimatedTotal);
  assert.ok(response.data.preview.floorPlan.sharedWalls.length >= 1);
  assert.equal(response.data.preview.floorPlan.revision, 1);
  assert.notEqual(
    response.data.preview.floorPlan.updatedAt,
    planBeforePreview.updatedAt,
  );
  assertNoPrivateKeys(response.data, "version preview");

  const previewAfter = await owner.request("GET", `/api/floor-plans/${planBaseId}`);
  assert.equal(previewAfter.data.floorPlan.revision, 7);
  assert.equal(previewAfter.data.floorPlan.updatedAt, planBeforePreview.updatedAt);
  assert.deepEqual(
    restorableOf(previewAfter.data.floorPlan),
    restorableOf(planBeforePreview),
  );

  // Preview of the latest version matches current state.
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions/${v7.id}`,
  );
  assert.equal(response.status, 200);
  assert.equal(response.data.preview.matchesCurrent, true);
  assert.equal(response.data.version.isLatest, true);
  assert.equal(response.data.preview.floorPlan.name, `Version Plan A ${SUFFIX}`);
  pass("read-only preview returns complete historical state without mutating the plan");

  // Save the expected serialized preview state of v2 + capture current S7.
  const v2SnapshotExpected = (
    await owner.request("GET", `/api/floor-plans/${planBaseId}/versions/${manualV2.id}`)
  ).data.preview.floorPlan;
  const currentS7 = (await owner.request("GET", `/api/floor-plans/${planBaseId}`)).data.floorPlan;
  const previewAfterEdit = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(previewAfterEdit.data.total, 7);

  // Non-structural edit after the milestone snapshots: the active state S8 is
  // not in history yet, so the restore must create a real recovery snapshot.
  response = await owner.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: { expectedRevision: 7, budget: { total: 1033000 } },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 8);
  const currentPreRestore = (await owner.request("GET", `/api/floor-plans/${planBaseId}`)).data
    .floorPlan;
  assert.equal(currentPreRestore.revision, 8);
  assert.notDeepEqual(restorableOf(currentPreRestore), restorableOf(currentS7));
  const listAfterEdit = await owner.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?limit=100`,
  );
  assert.equal(listAfterEdit.data.total, 7, "non-structural edit adds no snapshot");

  // -------------------------------------------------------------------------
  // Restore: validation, permissions, conflicts
  // -------------------------------------------------------------------------
  response = await owner.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { csrf: false, body: { expectedRevision: 8, confirm: true } },
  );
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "CSRF_INVALID");

  response = await viewer.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: 8, confirm: true } },
  );
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");
  response = await outsider.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: 8, confirm: true } },
  );
  assert.equal(response.status, 404);

  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: 8, confirm: false } },
  );
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "CONFIRMATION_REQUIRED");
  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: 8 } },
  );
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "CONFIRMATION_REQUIRED");
  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: 8, confirm: true, force: true } },
  );
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  assert.ok(response.data.errors.body);
  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: "8", confirm: true } },
  );
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  assert.ok(response.data.errors.expectedRevision);
  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/not-an-object-id/restore`,
    { body: { expectedRevision: 8, confirm: true } },
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "VERSION_NOT_FOUND");
  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: 7, confirm: true } },
  );
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "REVISION_CONFLICT");
  assert.equal(response.data.conflict.expectedRevision, 7);
  assert.equal(response.data.conflict.currentRevision, 8);
  assert.equal(response.data.conflict.updatedBy.name, "Version Owner");

  // Conflict must not create a recovery snapshot or mutate the plan.
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(list.data.total, 7);
  let planCheck = await owner.request("GET", `/api/floor-plans/${planBaseId}`);
  assert.equal(planCheck.data.floorPlan.revision, 8);
  pass("restore enforces role, confirmation, payload validation and revision conflict");

  // -------------------------------------------------------------------------
  // Successful restore as editor (with recovery snapshot)
  // -------------------------------------------------------------------------
  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    {
      body: { expectedRevision: 8, confirm: true },
      headers: { "X-Client-Id": "client-restore-0001" },
    },
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.message, "Version 2 restored.");
  assert.equal(response.data.revision, 9);
  assert.equal(response.data.restoredVersion.versionNumber, 2);
  assert.equal(response.data.restoredVersion.id, manualV2.id);
  assert.equal(response.data.recoverySnapshotCreated, true);
  assert.equal(response.data.unavailableCustomModels, 0);
  const recoveryV8 = response.data.recoveryVersion;
  assert.equal(recoveryV8.versionNumber, 8);
  assert.equal(recoveryV8.source, "automatic");
  assert.equal(recoveryV8.kind, "recovery");
  assert.equal(recoveryV8.name, "Recovery before restoring v2");
  assert.ok(recoveryV8.description.includes("Version Editor"));
  assert.ok(recoveryV8.description.includes("Living room refresh"));
  assert.equal(recoveryV8.revision, 8);
  assert.deepEqual(recoveryV8.createdBy, {
    id: editor.user.id,
    name: "Version Editor",
    role: "editor",
  });
  assert.equal(recoveryV8.summary.roomCount, 2);
  assert.equal(recoveryV8.summary.budgetTotal, 1033000);
  assert.ok(response.data.restoredAt);
  assert.equal(response.data.floorPlan.revision, 9);
  assert.ok(response.data.floorPlan.updatedAt);
  assertNoPrivateKeys(response.data, "restore response");

  // Restored active plan equals the v2 snapshot across all restorable fields.
  assert.deepEqual(
    restorableOf(response.data.floorPlan),
    restorableOf(v2SnapshotExpected),
  );
  assert.equal(response.data.floorPlan.estimate.total, v2SnapshotExpected.estimate.total);

  // Persisted state and incremented revision.
  planCheck = await owner.request("GET", `/api/floor-plans/${planBaseId}`);
  assert.equal(planCheck.data.floorPlan.revision, 9);
  assert.deepEqual(
    restorableOf(planCheck.data.floorPlan),
    restorableOf(v2SnapshotExpected),
  );

  // History preserved: old versions remain, new recovery snapshot latest.
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(list.data.total, 8);
  assert.equal(list.data.currentRevision, 9);
  assert.equal(list.data.latestVersionNumber, 8);
  assert.deepEqual(
    list.data.versions.map((entry) => entry.versionNumber),
    [8, 7, 6, 5, 4, 3, 2, 1],
  );
  assert.equal(list.data.versions[0].id, recoveryV8.id);
  assert.equal(list.data.versions[0].isLatest, true);
  assert.equal(list.data.versions[0].kind, "recovery");
  assert.equal(list.data.versions[0].source, "automatic");
  for (const kept of [manualV2, manualV3, v4, v5, v6, v7, initialVersion]) {
    assert.ok(
      list.data.versions.some((entry) => entry.id === kept.id),
      `version v${kept.versionNumber} must be preserved after restore`,
    );
  }

  // Recovery snapshot content equals the pre-restore current state S7.
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions/${recoveryV8.id}`,
  );
  assert.equal(response.status, 200);
  assert.equal(
    response.data.preview.matchesCurrent,
    false,
    "recovery snapshot holds the previous state, not the restored state",
  );
  assert.deepEqual(
    restorableOf(response.data.preview.floorPlan),
    restorableOf(currentPreRestore),
  );
  assert.equal(
    response.data.preview.floorPlan.estimate.total,
    currentPreRestore.estimate.total,
  );
  response = await viewer.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}`,
  );
  assert.equal(response.status, 200);
  assert.equal(response.data.preview.matchesCurrent, true);
  assert.equal(response.data.preview.floorPlan.pricing.unitRates.sofa, 55500);
  pass("restore replaces complete state, increments revision and preserves recovery snapshot");

  // Restoring the same unchanged state dedupes the recovery snapshot.
  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    { body: { expectedRevision: 9, confirm: true } },
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.revision, 10);
  assert.equal(response.data.recoverySnapshotCreated, false);
  assert.equal(response.data.recoveryVersion.versionNumber, 2);
  assert.equal(response.data.recoveryVersion.id, manualV2.id);
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(list.data.total, 8, "deduped recovery snapshot does not add a version");
  pass("recovery snapshot deduplicates identical state and still increments revision");

  // -------------------------------------------------------------------------
  // Delete protections + permissions
  // -------------------------------------------------------------------------
  response = await viewer.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${manualV3.id}`,
  );
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");
  response = await outsider.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${manualV3.id}`,
  );
  assert.equal(response.status, 404);
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${manualV3.id}`,
    { csrf: false, body: {} },
  );
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "CSRF_INVALID");

  // Latest version (recovery v8) is protected.
  response = await editor.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${recoveryV8.id}`,
  );
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "VERSION_PROTECTED");
  // Version matching current state (v2) is protected even though it is not latest.
  response = await editor.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}`,
  );
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "VERSION_PROTECTED");

  // Deleting an older non-current milestone succeeds.
  response = await editor.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${v5.id}`,
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.message, "Version deleted.");
  assert.equal(response.data.deletedVersion.versionNumber, 5);
  response = await editor.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${v5.id}`,
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "VERSION_NOT_FOUND");
  // Deleting an older manual version succeeds.
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${manualV3.id}`,
  );
  assert.equal(response.status, 200);
  list = await owner.request("GET", `/api/floor-plans/${planBaseId}/versions?limit=100`);
  assert.equal(list.data.total, 6);
  assert.deepEqual(
    list.data.versions.map((entry) => entry.versionNumber),
    [8, 7, 6, 4, 2, 1],
  );
  pass("delete versions enforces roles, CSRF and protects latest/current snapshots");

  // -------------------------------------------------------------------------
  // Socket.IO: live version + restore notifications
  // -------------------------------------------------------------------------
  await inviteAndAccept(owner, viewer, planB.id, "viewer");
  const ownerSock = await connectSocket(owner);
  const editorSock = await connectSocket(editor);
  const viewerSock = await connectSocket(viewer);
  const viewerPlanBSock = await connectSocket(viewer);
  const outsiderSock = await connectSocket(outsider);
  sockets.push(ownerSock, editorSock, viewerSock, viewerPlanBSock, outsiderSock);
  for (const [name, sock] of [
    ["owner", ownerSock],
    ["editor", editorSock],
    ["viewer", viewerSock],
  ]) {
    const ack = await emitAck(sock, "floorplan:join", { floorPlanId: planBaseId });
    assert.equal(ack.ok, true, `${name} socket should join: ${JSON.stringify(ack)}`);
  }
  const deniedAck = await emitAck(outsiderSock, "floorplan:join", {
    floorPlanId: planBaseId,
  });
  assert.equal(deniedAck.ok, false);
  assert.equal(deniedAck.code, "ACCESS_DENIED");

  // A member socket that only joined another plan must not receive plan A events.
  const planBJoin = await emitAck(viewerPlanBSock, "floorplan:join", {
    floorPlanId: planB.id,
  });
  assert.equal(planBJoin.ok, true);
  let planARestoredOnOtherPlan = false;
  const planBListener = () => {
    planARestoredOnOtherPlan = true;
  };
  viewerPlanBSock.on("floorplan:restored", planBListener);
  viewerPlanBSock.on("floorplan:versions-changed", planBListener);
  outsiderSock.on("floorplan:restored", planBListener);
  outsiderSock.on("floorplan:versions-changed", planBListener);

  // Create another manual version via a non-structural edit (revision 10 -> 11).
  response = await owner.request("PATCH", `/api/floor-plans/${planBaseId}`, {
    body: { expectedRevision: 10, budget: { total: 1111000 } },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 11);

  const viewerVersionsEvent = waitForEvent(
    viewerSock,
    "floorplan:versions-changed",
    (data) => data.change === "created" && data.version?.versionNumber === 9,
  );
  const editorVersionsEvent = waitForEvent(
    editorSock,
    "floorplan:versions-changed",
    (data) => data.change === "created" && data.version?.versionNumber === 9,
  );
  response = await owner.request("POST", `/api/floor-plans/${planBaseId}/versions`, {
    body: {
      name: "Socket checkpoint",
      description: "Created for live history notifications.",
      expectedRevision: 11,
    },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const socketV9 = response.data.version;
  assert.equal(socketV9.versionNumber, 9);
  const createdEvent = await viewerVersionsEvent;
  assert.equal(createdEvent.floorPlanId, planBaseId);
  assert.equal(createdEvent.actor.id, owner.user.id);
  assert.equal(createdEvent.actor.name, "Version Owner");
  assert.equal(createdEvent.version.id, socketV9.id);
  assert.equal(createdEvent.version.source, "manual");
  assert.equal(createdEvent.version.createdBy.name, "Version Owner");
  const createdEventEditor = await editorVersionsEvent;
  assert.equal(createdEventEditor.version.versionNumber, 9);

  // Delete event broadcast (recovery v8 is no longer latest because v9 is, but
  // v8 differs from current v9 state so it is deletable).
  const deleteWait = waitForEvent(
    viewerSock,
    "floorplan:versions-changed",
    (data) => data.change === "deleted" && data.version?.versionNumber === 8,
  );
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planBaseId}/versions/${recoveryV8.id}`,
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  const deletedEvent = await deleteWait;
  assert.equal(deletedEvent.floorPlanId, planBaseId);
  assert.equal(deletedEvent.actor.id, owner.user.id);
  assert.equal(deletedEvent.version.id, recoveryV8.id);

  // Restore v2 as editor with a client id; all plan members receive the event.
  const waitRestored = (sock) =>
    waitForEvent(
      sock,
      "floorplan:restored",
      (data) => data.floorPlanId === planBaseId && data.revision === 12,
    );
  const restoredOwner = waitRestored(ownerSock);
  const restoredEditor = waitRestored(editorSock);
  const restoredViewer = waitRestored(viewerSock);
  const waitRestoreVersionsChanged = waitForEvent(
    viewerSock,
    "floorplan:versions-changed",
    () => false,
    450,
  ).catch(() => null);

  response = await editor.request(
    "POST",
    `/api/floor-plans/${planBaseId}/versions/${manualV2.id}/restore`,
    {
      body: { expectedRevision: 11, confirm: true },
      headers: { "X-Client-Id": "client-restore-0001" },
    },
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.revision, 12);
  assert.equal(response.data.recoverySnapshotCreated, false);
  assert.equal(response.data.recoveryVersion.versionNumber, 9);
  const [evtOwner, evtEditor, evtViewer] = await Promise.all([
    restoredOwner,
    restoredEditor,
    restoredViewer,
  ]);
  for (const evt of [evtOwner, evtEditor, evtViewer]) {
    assert.equal(evt.floorPlanId, planBaseId);
    assert.equal(evt.revision, 12);
    assert.ok(evt.restoredAt);
    assert.deepEqual(evt.restoredBy, {
      id: editor.user.id,
      name: "Version Editor",
      role: "editor",
    });
    assert.equal(evt.version.id, manualV2.id);
    assert.equal(evt.version.versionNumber, 2);
    assert.equal(evt.recoveryVersion.versionNumber, 9);
    assert.equal(evt.recoverySnapshotCreated, false);
    assert.equal(evt.clientId, "client-restore-0001");
    assert.equal(evt.unavailableCustomModels, 0);
    assert.equal(evt.floorPlan.id, planBaseId);
    assert.equal(evt.floorPlan.revision, 12);
    assert.deepEqual(restorableOf(evt.floorPlan), restorableOf(v2SnapshotExpected));
  }
  const noVersionEvent = await waitRestoreVersionsChanged;
  assert.equal(noVersionEvent, null, "restore emits floorplan:restored, not a duplicate version event");
  await delay(250);
  assert.equal(
    planARestoredOnOtherPlan,
    false,
    "plan events never reach other-plan rooms or outsider sockets",
  );
  pass("Socket.IO broadcasts version changes and restore payloads to plan members only");

  // -------------------------------------------------------------------------
  // Custom model reference preservation + missing model handling
  // -------------------------------------------------------------------------
  if (mongoose.connection.readyState === 0) await mongoose.connect(MONGO_URI);
  const db = mongoose.connection.db;
  const modelInsert = await db.collection("custommodels").insertOne({
    owner: new mongoose.Types.ObjectId(owner.user.id),
    name: "Test Floor Lamp",
    originalFilename: `lamp-${SUFFIX}.glb`,
    format: "glb",
    mimeType: "model/gltf-binary",
    sizeBytes: 256,
    storageKey: `test-versions/${SUFFIX}/lamp.glb`,
    storageProvider: "local",
    checksumSha256: "b".repeat(64),
    thumbnailKey: `test-versions/${SUFFIX}/thumb.png`,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  const modelIdHex = String(modelInsert.insertedId);
  createdModelIds.push(modelInsert.insertedId);

  const customPlanPayload = minimalPlanPayload(`Custom Model Plan ${SUFFIX}`, {
    rooms: [
      {
        id: "room-lamp-1",
        name: "Lamp Room",
        type: "office",
        x: 0,
        y: 0,
        polygon: ROOM_POLYGON,
        flooringMaterialId: "engineered-oak",
        wallMaterialId: "warm-limewash",
        ceilingMaterialId: "matte-plaster",
        items: [
          {
            id: "item-custom-1",
            kind: "custom",
            modelId: modelIdHex,
            x: 2,
            y: 2,
            width: 1,
            height: 1,
            rotation: 15,
            label: "Corner lamp",
            locked: true,
          },
        ],
      },
    ],
  });
  const planC = await createPlan(owner, customPlanPayload);
  let customList = await owner.request("GET", `/api/floor-plans/${planC.id}/versions`);
  assert.equal(customList.status, 200);
  assert.equal(customList.data.total, 1);
  const customV1 = customList.data.versions[0];
  assert.equal(customV1.summary.roomCount, 1);

  response = await owner.request(
    "GET",
    `/api/floor-plans/${planC.id}/versions/${customV1.id}`,
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.preview.unavailableCustomModels, 0);
  let customItem = response.data.preview.floorPlan.rooms[0].items[0];
  assert.equal(customItem.kind, "custom");
  assert.equal(customItem.modelId, modelIdHex);
  assert.equal(customItem.modelAvailable, true);
  assert.equal(customItem.label, "Corner lamp");
  assert.equal(customItem.locked, true);
  assert.equal(customItem.rotation, 15);
  assertNoPrivateKeys(response.data, "custom model preview");

  // Remove the custom item from the active plan (non-structural, no snapshot).
  response = await owner.request("PATCH", `/api/floor-plans/${planC.id}`, {
    body: {
      expectedRevision: 0,
      rooms: [{ ...customPlanPayload.rooms[0], items: [] }],
    },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 1);
  customList = await owner.request("GET", `/api/floor-plans/${planC.id}/versions`);
  assert.equal(customList.data.total, 1);

  // Delete the model record from storage/DB, then preview and restore v1.
  await db.collection("custommodels").deleteOne({ _id: modelInsert.insertedId });
  response = await owner.request(
    "GET",
    `/api/floor-plans/${planC.id}/versions/${customV1.id}`,
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.preview.unavailableCustomModels, 1);
  customItem = response.data.preview.floorPlan.rooms[0].items[0];
  assert.equal(customItem.kind, "custom");
  assert.equal(customItem.modelId, modelIdHex);
  assert.equal(customItem.modelAvailable, false);
  assertNoPrivateKeys(response.data, "missing model preview");

  response = await owner.request(
    "POST",
    `/api/floor-plans/${planC.id}/versions/${customV1.id}/restore`,
    { body: { expectedRevision: 1, confirm: true } },
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.revision, 2);
  assert.equal(response.data.unavailableCustomModels, 1);
  assert.equal(response.data.recoverySnapshotCreated, true);
  assert.equal(response.data.recoveryVersion.kind, "recovery");
  assert.equal(response.data.recoveryVersion.versionNumber, 2);
  customItem = response.data.floorPlan.rooms[0].items[0];
  assert.equal(customItem.kind, "custom");
  assert.equal(customItem.modelId, modelIdHex);
  assert.equal(customItem.modelAvailable, false);
  assert.equal(customItem.label, "Corner lamp");
  assertNoPrivateKeys(response.data, "missing model restore");

  response = await owner.request("GET", `/api/floor-plans/${planC.id}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.floorPlan.revision, 2);
  assert.equal(response.data.floorPlan.rooms[0].items[0].modelId, modelIdHex);
  assert.equal(response.data.floorPlan.rooms[0].items[0].modelAvailable, false);
  assertNoPrivateKeys(response.data, "missing model plan");

  const planCVersions = await owner.request("GET", `/api/floor-plans/${planC.id}/versions`);
  assert.equal(planCVersions.data.total, 2);
  assert.equal(planCVersions.data.versions[0].kind, "recovery");
  pass("custom model references survive restore and missing models are flagged safely");

  // -------------------------------------------------------------------------
  // Plan deletion cleans up version history
  // -------------------------------------------------------------------------
  const versionsBeforeDelete = await owner.request(
    "GET",
    `/api/floor-plans/${planC.id}/versions`,
  );
  assert.ok(versionsBeforeDelete.data.total >= 2);
  response = await owner.request("DELETE", `/api/floor-plans/${planC.id}`);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  const orphanCount = await db
    .collection("floorplanversions")
    .countDocuments({ floorPlan: new mongoose.Types.ObjectId(planC.id) });
  assert.equal(orphanCount, 0, "deleting a floor plan removes its versions");
  response = await owner.request("GET", `/api/floor-plans/${planC.id}/versions`);
  assert.equal(response.status, 404);
  pass("deleting a floor plan cleans up all of its version snapshots");

  // -------------------------------------------------------------------------
  // Retention policy (default env: 20 automatic / 50 total)
  // -------------------------------------------------------------------------
  const retentionPlan = await createPlan(
    retentionOwner,
    minimalPlanPayload(`Retention Plan ${SUFFIX}`),
  );
  let retentionRevision = 0;
  let roomType = "office";
  // 26 structural changes (unique floor width each time) => 27 automatic
  // snapshots, pruned to 20 (v8..v27).
  for (let index = 0; index < 26; index += 1) {
    roomType = roomType === "office" ? "storage" : "office";
    const patch = await retentionOwner.request(
      "PATCH",
      `/api/floor-plans/${retentionPlan.id}`,
      {
        body: {
          expectedRevision: retentionRevision,
          width: 7 + index,
          rooms: [
            {
              ...minimalPlanPayload().rooms[0],
              type: roomType,
            },
          ],
        },
      },
    );
    assert.equal(patch.status, 200, JSON.stringify(patch.data));
    retentionRevision += 1;
  }
  let retentionList = await retentionOwner.request(
    "GET",
    `/api/floor-plans/${retentionPlan.id}/versions?limit=100`,
  );
  assert.equal(retentionList.status, 200);
  assert.equal(retentionList.data.total, 20, "automatic retention caps snapshots at 20");
  assert.ok(retentionList.data.versions.every((entry) => entry.source === "automatic"));
  assert.equal(retentionList.data.latestVersionNumber, 27);
  assert.equal(retentionList.data.versions[0].versionNumber, 27);
  assert.equal(retentionList.data.versions[0].isLatest, true);
  assert.equal(
    retentionList.data.versions.filter((entry) => entry.isLatest).length,
    1,
  );
  assert.equal(retentionList.data.versions[19].versionNumber, 8);
  assert.deepEqual(
    retentionList.data.versions.map((entry) => entry.versionNumber),
    Array.from({ length: 20 }, (_, index) => 27 - index),
  );

  // One more structural change trims the oldest automatic snapshot.
  roomType = roomType === "office" ? "storage" : "office";
  response = await retentionOwner.request(
    "PATCH",
    `/api/floor-plans/${retentionPlan.id}`,
    {
      body: {
        expectedRevision: retentionRevision,
        width: 33,
        rooms: [{ ...minimalPlanPayload().rooms[0], type: roomType }],
      },
    },
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  retentionRevision += 1;
  retentionList = await retentionOwner.request(
    "GET",
    `/api/floor-plans/${retentionPlan.id}/versions?limit=100`,
  );
  assert.equal(retentionList.data.total, 20);
  assert.equal(retentionList.data.latestVersionNumber, 28);
  assert.equal(retentionList.data.versions[0].versionNumber, 28);
  assert.equal(retentionList.data.versions[19].versionNumber, 9);
  const prunedAutoVersionId = retentionList.data.versions[19].id;

  // Latest automatic snapshot preview still reflects the active plan.
  response = await retentionOwner.request(
    "GET",
    `/api/floor-plans/${retentionPlan.id}/versions/${retentionList.data.versions[0].id}`,
  );
  assert.equal(response.status, 200);
  assert.equal(response.data.preview.matchesCurrent, true);

  // 52 manual versions (each preceded by a non-structural budget edit) pushes
  // the total past 50: automatic snapshots are pruned first, then the oldest
  // manual snapshots, while the latest snapshot always survives.
  let lastBudget = 1000;
  for (let index = 1; index <= 52; index += 1) {
    lastBudget += 100;
    const patch = await retentionOwner.request(
      "PATCH",
      `/api/floor-plans/${retentionPlan.id}`,
      {
        body: { expectedRevision: retentionRevision, budget: { total: lastBudget } },
      },
    );
    assert.equal(patch.status, 200, JSON.stringify(patch.data));
    retentionRevision += 1;
    const create = await retentionOwner.request(
      "POST",
      `/api/floor-plans/${retentionPlan.id}/versions`,
      {
        body: {
          name: `Retention manual ${String(index).padStart(2, "0")}`,
          expectedRevision: retentionRevision,
        },
      },
    );
    assert.equal(create.status, 201, JSON.stringify(create.data));
    assert.equal(create.data.version.versionNumber, 28 + index);
    assert.equal(create.data.version.source, "manual");
  }
  retentionList = await retentionOwner.request(
    "GET",
    `/api/floor-plans/${retentionPlan.id}/versions?limit=100`,
  );
  assert.equal(retentionList.data.total, 50, "total retention caps snapshots at 50");
  assert.equal(retentionList.data.latestVersionNumber, 80);
  assert.equal(retentionList.data.versions[0].versionNumber, 80);
  assert.equal(retentionList.data.versions[0].name, "Retention manual 52");
  assert.equal(retentionList.data.versions[0].isLatest, true);
  assert.equal(retentionList.data.versions[49].versionNumber, 31);
  assert.ok(
    retentionList.data.versions.every((entry) => entry.source === "manual"),
    "automatic snapshots are pruned before manual snapshots",
  );
  assert.equal(
    retentionList.data.versions.some((entry) => entry.versionNumber === 29 || entry.versionNumber === 30),
    false,
    "oldest manual snapshots are pruned once automatic snapshots are exhausted",
  );
  assert.equal(retentionList.data.totalPages, 1);
  assert.equal(retentionList.data.hasMore, false);

  response = await retentionOwner.request(
    "GET",
    `/api/floor-plans/${retentionPlan.id}/versions/${retentionList.data.versions[0].id}`,
  );
  assert.equal(response.status, 200);
  assert.equal(response.data.preview.matchesCurrent, true);
  assert.equal(response.data.preview.floorPlan.budget.total, lastBudget);
  const prunedPreview = await retentionOwner.request(
    "GET",
    `/api/floor-plans/${retentionPlan.id}/versions/${prunedAutoVersionId}`,
  );
  assert.equal(prunedPreview.status, 404);
  assert.equal(prunedPreview.data.code, "VERSION_NOT_FOUND");

  // The latest snapshot stays protected from deletion under retention pressure.
  response = await retentionOwner.request(
    "DELETE",
    `/api/floor-plans/${retentionPlan.id}/versions/${retentionList.data.versions[0].id}`,
  );
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "VERSION_PROTECTED");
  pass("retention prunes oldest automatic then manual snapshots and keeps the latest");

  // -------------------------------------------------------------------------
  // Final: deleting plan A cleans up all remaining versions
  // -------------------------------------------------------------------------
  const planAVersionsBefore = await owner.request(
    "GET",
    `/api/floor-plans/${planBaseId}/versions?limit=100`,
  );
  assert.ok(planAVersionsBefore.data.total >= 6);
  const ownerPlansBefore = await owner.request("GET", "/api/floor-plans");
  assert.equal(ownerPlansBefore.status, 200);
  sockets.forEach((socket) => socket.close());
  const deletedPlanA = await owner.request("DELETE", `/api/floor-plans/${planBaseId}`);
  assert.equal(deletedPlanA.status, 200, JSON.stringify(deletedPlanA.data));
  const leftoverVersions = await db
    .collection("floorplanversions")
    .countDocuments({ floorPlan: new mongoose.Types.ObjectId(planBaseId) });
  assert.equal(leftoverVersions, 0);
  pass("deleting plan A cascades version cleanup");
}

(async () => {
  let failure = null;
  try {
    await main();
  } catch (error) {
    failure = error;
    console.error("FAIL ", error?.stack || error);
  } finally {
    for (const socket of sockets) {
      try {
        socket.close();
      } catch {
        // ignore
      }
    }
    try {
      if (mongoose.connection.readyState === 0) await mongoose.connect(MONGO_URI);
      const db = mongoose.connection.db;
      const userIds = createdUserIds.map((id) => new mongoose.Types.ObjectId(id));
      const userEmailRegex = new RegExp(
        `^${EMAIL_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-`,
      );
      const scopedUsers = await db
        .collection("users")
        .find({ $or: [{ _id: { $in: userIds } }, { email: userEmailRegex }] })
        .project({ _id: 1 })
        .toArray();
      const scopedUserIds = scopedUsers.map((entry) => entry._id);
      const scopedPlans = await db
        .collection("floorplans")
        .find({
          $or: [
            { _id: { $in: createdPlanIds.map((id) => new mongoose.Types.ObjectId(id)) } },
            { user: { $in: scopedUserIds } },
            { "collaborators.user": { $in: scopedUserIds } },
          ],
        })
        .project({ _id: 1 })
        .toArray();
      const scopedPlanIds = scopedPlans.map((entry) => entry._id);
      const deletedVersions = await db.collection("floorplanversions").deleteMany({
        $or: [{ floorPlan: { $in: scopedPlanIds } }, { createdBy: { $in: scopedUserIds } }],
      });
      const deletedInvites = await db.collection("collaborationinvitations").deleteMany({
        $or: [
          { floorPlan: { $in: scopedPlanIds } },
          { inviter: { $in: scopedUserIds } },
          { invitee: { $in: scopedUserIds } },
        ],
      });
      const deletedPlans = await db.collection("floorplans").deleteMany({
        _id: { $in: scopedPlanIds },
      });
      const deletedModels = await db.collection("custommodels").deleteMany({
        $or: [
          { _id: { $in: createdModelIds } },
          { storageKey: { $regex: `^test-versions/${SUFFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/` } },
        ],
      });
      const deletedUsers = await db.collection("users").deleteMany({
        _id: { $in: scopedUserIds },
        email: userEmailRegex,
      });
      console.log(
        `CLEANUP users=${deletedUsers.deletedCount} plans=${deletedPlans.deletedCount} versions=${deletedVersions.deletedCount} invitations=${deletedInvites.deletedCount} models=${deletedModels.deletedCount}`,
      );
    } catch (cleanupError) {
      console.error("CLEANUP FAILED", cleanupError);
      if (!failure) failure = cleanupError;
    }
    try {
      await mongoose.disconnect();
    } catch {
      // ignore
    }
  }
  if (failure) {
    console.error("VERSION HISTORY API SUITE FAILED");
    process.exit(1);
  }
  console.log(`VERSION HISTORY API SUITE PASSED (${passed} checks)`);
  process.exit(0);
})();
