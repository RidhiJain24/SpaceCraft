/*
 * Collaboration backend integration suite (REST + Socket.IO).
 *
 * Requires the API server (default http://127.0.0.1:5000) and MongoDB to be
 * running. Creates uniquely-prefixed throwaway accounts, floor plans and
 * invitations, then removes only those records in the finally block.
 *
 * Run: node tests/collaboration-api.cjs
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const { io } = require(path.join(__dirname, "../frontend/node_modules/socket.io-client"));
const mongoose = require(path.join(__dirname, "../backend/node_modules/mongoose"));

const BASE = process.env.API_BASE_URL || "http://127.0.0.1:5000";
const ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/spacecraft";
const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const EMAIL_PREFIX = `collab-it-${SUFFIX}`;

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

function connectSocket(session, { origin = ORIGIN, cookie, transports } = {}) {
  return new Promise((resolve, reject) => {
    const socket = io(BASE, {
      transports: transports || ["websocket", "polling"],
      reconnection: false,
      forceNew: true,
      extraHeaders: {
        ...(cookie !== null ? { Cookie: cookie ?? session?.cookieHeader() ?? "" } : {}),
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

async function socketRefused(options) {
  return new Promise((resolve) => {
    const socket = io(BASE, {
      transports: options?.transports || ["websocket", "polling"],
      reconnection: false,
      forceNew: true,
      extraHeaders: {
        ...(options?.cookie !== null ? { Cookie: options?.cookie ?? "" } : {}),
        ...(options?.origin ? { Origin: options.origin } : {}),
      },
    });
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      socket.close();
      resolve(result);
    };
    const timer = setTimeout(() => finish({ connected: false, reason: "timeout" }), 1800);
    socket.once("connect", () => finish({ connected: true }));
    socket.once("connect_error", (error) =>
      finish({ connected: false, reason: String(error?.message || error) }),
    );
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

function waitForEvent(socket, event, predicate = () => true, timeout = 5000) {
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

const sockets = [];
const createdUserIds = [];
const createdPlanIds = [];

async function main() {
  // -------------------------------------------------------------------------
  // Unauthenticated REST + CSRF checks
  // -------------------------------------------------------------------------
  const anon = makeSession();
  let response = await anon.request("GET", "/api/floor-plans");
  assert.equal(response.status, 401);
  response = await anon.request("GET", "/api/invitations");
  assert.equal(response.status, 401);
  pass("unauthenticated collaboration endpoints reject access");

  // -------------------------------------------------------------------------
  // Accounts and plans
  // -------------------------------------------------------------------------
  const owner = await register(makeSession(), "Collab Owner", "owner");
  const editor = await register(makeSession(), "Collab Editor", "editor");
  const viewer = await register(makeSession(), "Collab Viewer", "viewer");
  const outsider = await register(makeSession(), "Collab Outsider", "outsider");
  const expiredUser = await register(makeSession(), "Collab Expired", "expired");
  const rateOwner = await register(makeSession(), "Collab Rate", "rate");
  const users = [owner, editor, viewer, outsider, expiredUser, rateOwner];
  for (const user of users) createdUserIds.push(user.user.id);
  pass("registered six throwaway accounts");

  // CSRF is enforced on collaboration mutations.
  response = await owner.request("POST", "/api/floor-plans", {
    csrf: false,
    body: { name: "No CSRF", unit: "m", width: 12, length: 10, rooms: [], connections: [] },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "CSRF_INVALID");

  response = await owner.request("POST", "/api/floor-plans", {
    body: { name: "Collab Plan A", unit: "m", width: 12, length: 10, rooms: [], connections: [] },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const planA = response.data.floorPlan;
  createdPlanIds.push(planA.id);
  assert.equal(planA.revision, 0);

  response = await owner.request("POST", "/api/floor-plans", {
    body: { name: "Collab Plan B", unit: "m", width: 12, length: 10, rooms: [], connections: [] },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const planB = response.data.floorPlan;
  createdPlanIds.push(planB.id);

  response = await rateOwner.request("POST", "/api/floor-plans", {
    body: { name: "Collab Rate Plan", unit: "m", width: 12, length: 10, rooms: [], connections: [] },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const planC = response.data.floorPlan;
  createdPlanIds.push(planC.id);

  response = await owner.request("PATCH", `/api/floor-plans/${planA.id}`, {
    csrf: false,
    headers: { "X-CSRF-Token": "forged-token" },
    body: { expectedRevision: 0, name: "Forged" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "CSRF_INVALID");
  pass("CSRF protects floor plan and collaboration mutations");

  // Listing shape for owner vs non-member.
  response = await owner.request("GET", "/api/floor-plans");
  assert.equal(response.status, 200);
  const ownerPlans = response.data.floorPlans;
  assert.equal(ownerPlans.length, 2);
  for (const item of ownerPlans) {
    assert.equal(item.role, "owner");
    assert.equal(item.canEdit, true);
    assert.equal(item.canManage, true);
    assert.equal(item.owner, undefined, "owner cards should not embed an owner object");
  }
  response = await editor.request("GET", "/api/floor-plans");
  assert.equal(response.data.floorPlans.length, 0);
  response = await owner.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.access.role, "owner");
  assert.equal(response.data.access.canManage, true);
  assert.equal(response.data.access.isOwner, true);
  assert.equal(response.data.access.owner.id, owner.user.id);
  assert.equal(response.data.floorPlan.revision, 0);
  assert.equal(response.data.floorPlan.name, "Collab Plan A");
  pass("plan creation, listing and owner access payloads");

  // -------------------------------------------------------------------------
  // Invitation validation
  // -------------------------------------------------------------------------
  const inviteUrl = (planId) => `/api/floor-plans/${planId}/collaborators/invite`;

  response = await owner.request("POST", inviteUrl(planA.id), {
    csrf: false,
    body: { email: editor.email, role: "editor" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "CSRF_INVALID");

  response = await owner.request("POST", inviteUrl("not-an-object-id"), {
    body: { email: editor.email, role: "editor" },
  });
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "FLOOR_PLAN_NOT_FOUND");

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: "not-an-email", role: "editor" },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  assert.ok(response.data.errors.email);

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: editor.email, role: "owner" },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  assert.ok(response.data.errors.role);

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: editor.email, role: "admin" },
  });
  assert.equal(response.status, 400);
  assert.ok(response.data.errors.role);

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: editor.email, role: "editor", floorPlanId: planB.id, userId: outsider.user.id },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  assert.ok(response.data.errors.body);

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: "missing.body" },
  });
  assert.equal(response.status, 400);

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: `${EMAIL_PREFIX}-nobody@example.test`, role: "viewer" },
  });
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "USER_NOT_FOUND");

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: owner.email, role: "editor" },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "ALREADY_MEMBER");
  pass("invite payload validation, unknown user and self-invite handling");

  // -------------------------------------------------------------------------
  // Create invitations (pending)
  // -------------------------------------------------------------------------
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: editor.email.toUpperCase(), role: "editor" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const invEditorA = response.data.invitation;
  assert.equal(invEditorA.status, "pending");
  assert.equal(invEditorA.role, "editor");
  assert.equal(invEditorA.floorPlanId, planA.id);
  assert.ok(invEditorA.expiresAt && new Date(invEditorA.expiresAt) > new Date());
  assert.ok(!("token" in invEditorA), "invitations must not expose raw tokens");
  assert.equal(invEditorA.email, editor.email.toLowerCase());

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: editor.email, role: "viewer" },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "INVITATION_EXISTS");

  response = await owner.request("POST", inviteUrl(planB.id), {
    body: { email: editor.email, role: "editor" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const invEditorB = response.data.invitation;

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: viewer.email, role: "viewer" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const invViewerDeclined = response.data.invitation;
  pass("owner creates invitations with normalized email, role and expiry");

  // Inbox shape.
  response = await editor.request("GET", "/api/invitations");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.equal(response.data.invitations.length, 2);
  const inboxPlanNames = response.data.invitations.map((entry) => entry.floorPlanName).sort();
  assert.deepEqual(inboxPlanNames, ["Collab Plan A", "Collab Plan B"]);
  for (const entry of response.data.invitations) {
    assert.equal(entry.inviter.name, "Collab Owner");
    assert.equal(entry.status, "pending");
    assert.ok(!("token" in entry));
    assert.ok(!("email" in entry), "inbox entries should not echo email");
  }
  response = await viewer.request("GET", "/api/invitations");
  assert.equal(response.data.invitations.length, 1);
  response = await outsider.request("GET", "/api/invitations");
  assert.equal(response.data.invitations.length, 0);
  pass("invitation inbox lists only the signed-in user's pending invitations");

  // Cross-account and cross-plan attempts.
  response = await outsider.request("POST", `/api/invitations/${invEditorA.id}/accept`);
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "INVITATION_NOT_FOUND");
  response = await viewer.request("POST", `/api/invitations/${invEditorA.id}/decline`);
  assert.equal(response.status, 404);
  response = await outsider.request("POST", `/api/invitations/not-an-id/accept`);
  assert.equal(response.status, 404);

  // Cross-plan revoke attempt: using planA's URL with planB's invitation id.
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planA.id}/collaborators/invitations/${invEditorB.id}`,
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "INVITATION_NOT_FOUND");
  response = await editor.request("GET", "/api/invitations");
  assert.equal(response.data.invitations.length, 2, "cross-plan revoke must not touch plan B invite");
  pass("invitations are bound to invitee and floor plan (tamper attempts rejected)");

  // -------------------------------------------------------------------------
  // Accept / decline / re-invite lifecycle
  // -------------------------------------------------------------------------
  response = await editor.request("POST", `/api/invitations/${invEditorA.id}/accept`);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.invitation.status, "accepted");
  assert.equal(response.data.floorPlan.id, planA.id);
  assert.equal(response.data.floorPlan.role, "editor");
  assert.equal(response.data.floorPlan.revision, 0);
  response = await editor.request("POST", `/api/invitations/${invEditorA.id}/accept`);
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "INVITATION_NOT_PENDING");
  response = await editor.request("POST", `/api/invitations/${invEditorA.id}/decline`);
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "INVITATION_NOT_PENDING");

  response = await viewer.request("POST", `/api/invitations/${invViewerDeclined.id}/decline`);
  assert.equal(response.status, 200);
  assert.equal(response.data.invitation.status, "declined");
  response = await viewer.request("POST", `/api/invitations/${invViewerDeclined.id}/accept`);
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "INVITATION_NOT_PENDING");
  response = await viewer.request("GET", "/api/invitations");
  assert.equal(response.data.invitations.length, 0);

  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: viewer.email, role: "viewer" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const invViewer = response.data.invitation;
  assert.notEqual(invViewer.id, invViewerDeclined.id);
  response = await viewer.request("POST", `/api/invitations/${invViewer.id}/accept`);
  assert.equal(response.status, 200);
  assert.equal(response.data.floorPlan.role, "viewer");
  response = await viewer.request("GET", "/api/invitations");
  assert.equal(response.data.invitations.length, 0);

  // Already a member.
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: editor.email, role: "viewer" },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "ALREADY_MEMBER");
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: viewer.email, role: "editor" },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "ALREADY_MEMBER");

  // Listings now include shared plans with role + owner metadata.
  response = await editor.request("GET", "/api/floor-plans");
  assert.equal(response.data.floorPlans.length, 1);
  assert.equal(response.data.floorPlans[0].id, planA.id);
  assert.equal(response.data.floorPlans[0].role, "editor");
  assert.equal(response.data.floorPlans[0].canEdit, true);
  assert.equal(response.data.floorPlans[0].canManage, false);
  assert.equal(response.data.floorPlans[0].owner.id, owner.user.id);
  assert.equal(response.data.floorPlans[0].owner.name, "Collab Owner");
  response = await viewer.request("GET", "/api/floor-plans");
  assert.equal(response.data.floorPlans[0].role, "viewer");
  assert.equal(response.data.floorPlans[0].canEdit, false);
  assert.equal(response.data.floorPlans[0].canManage, false);
  pass("accept/decline/re-invite lifecycle and shared listing metadata");

  // -------------------------------------------------------------------------
  // Access payloads and role enforcement
  // -------------------------------------------------------------------------
  response = await editor.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.access.role, "editor");
  assert.equal(response.data.access.canEdit, true);
  assert.equal(response.data.access.canManage, false);
  assert.equal(response.data.access.isOwner, false);
  assert.equal(response.data.access.isViewer, false);

  response = await viewer.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.access.role, "viewer");
  assert.equal(response.data.access.canEdit, false);
  assert.equal(response.data.access.canManage, false);
  assert.equal(response.data.access.isViewer, true);

  response = await outsider.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "FLOOR_PLAN_NOT_FOUND");
  response = await outsider.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 0, name: "Outsider Hack" },
  });
  assert.equal(response.status, 404);
  response = await outsider.request("DELETE", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 404);
  response = await outsider.request("GET", `/api/floor-plans/${planA.id}/collaborators`);
  assert.equal(response.status, 404);
  response = await outsider.request("POST", inviteUrl(planA.id), {
    body: { email: expiredUser.email, role: "viewer" },
  });
  assert.equal(response.status, 404);
  response = await outsider.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${viewer.user.id}`,
    { body: { role: "editor" } },
  );
  assert.equal(response.status, 404);
  response = await outsider.request(
    "DELETE",
    `/api/floor-plans/${planA.id}/collaborators/${viewer.user.id}`,
  );
  assert.equal(response.status, 404);
  response = await outsider.request("POST", `/api/floor-plans/${planA.id}/collaborators/transfer`, {
    body: { userId: outsider.user.id },
  });
  assert.equal(response.status, 404);
  pass("outsider cannot read or mutate another owner's floor plan");

  response = await viewer.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 0, name: "Viewer Edit" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");
  response = await viewer.request("DELETE", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");
  response = await editor.request("DELETE", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");

  const manageCalls = [
    ["POST", inviteUrl(planA.id), { email: expiredUser.email, role: "viewer" }],
    ["PATCH", `/api/floor-plans/${planA.id}/collaborators/${viewer.user.id}`, { role: "editor" }],
    ["DELETE", `/api/floor-plans/${planA.id}/collaborators/${viewer.user.id}`, undefined],
    ["POST", `/api/floor-plans/${planA.id}/collaborators/transfer`, { userId: editor.user.id }],
    [
      "DELETE",
      `/api/floor-plans/${planA.id}/collaborators/invitations/${invEditorB.id}`,
      undefined,
    ],
  ];
  for (const actor of [editor, viewer]) {
    for (const [method, url, body] of manageCalls) {
      response = await actor.request(method, url, body ? { body } : {});
      assert.equal(response.status, 403, `${method} ${url} should be owner-only`);
      assert.equal(response.data.code, "INSUFFICIENT_ROLE");
    }
  }
  pass("viewer read-only enforcement and editor management restrictions");

  // Owner-only management validation.
  response = await owner.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${owner.user.id}`,
    { body: { role: "viewer" } },
  );
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "CANNOT_MODIFY_OWNER");
  response = await owner.request("DELETE", `/api/floor-plans/${planA.id}/collaborators/${owner.user.id}`);
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "CANNOT_REMOVE_OWNER");
  response = await owner.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${editor.user.id}`,
    { body: { role: "owner" } },
  );
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");
  response = await owner.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${editor.user.id}`,
    { body: { role: "editor", extra: true } },
  );
  assert.equal(response.status, 400);
  response = await owner.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${outsider.user.id}`,
    { body: { role: "viewer" } },
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "COLLABORATOR_NOT_FOUND");
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planA.id}/collaborators/${outsider.user.id}`,
  );
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "COLLABORATOR_NOT_FOUND");
  response = await owner.request("POST", `/api/floor-plans/${planA.id}/collaborators/transfer`, {
    body: { userId: owner.user.id },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "CANNOT_TRANSFER_TO_SELF");
  response = await owner.request("POST", `/api/floor-plans/${planA.id}/collaborators/transfer`, {
    body: { userId: outsider.user.id },
  });
  assert.equal(response.status, 404);
  assert.equal(response.data.code, "COLLABORATOR_NOT_FOUND");
  response = await owner.request("POST", `/api/floor-plans/${planA.id}/collaborators/transfer`, {
    body: { userId: "bogus" },
  });
  assert.equal(response.status, 400);
  pass("owner-only member management and ownership transfer validation");

  // Collaborator directory sanitization.
  response = await owner.request("GET", `/api/floor-plans/${planA.id}/collaborators`);
  assert.equal(response.status, 200);
  assert.equal(response.data.owner.id, owner.user.id);
  assert.equal(response.data.members.length, 3);
  const ownerRow = response.data.members.find((member) => member.userId === owner.user.id);
  assert.equal(ownerRow.isOwner, true);
  assert.equal(ownerRow.email, owner.email);
  assert.ok(response.data.members.every((member) => member.email));
  assert.ok(response.data.limits && response.data.limits.invitationTtlHours > 0);
  const directoryText = response.text;
  assert.ok(!directoryText.includes("passwordHash"), "no credential leaks");

  for (const actor of [editor, viewer]) {
    response = await actor.request("GET", `/api/floor-plans/${planA.id}/collaborators`);
    assert.equal(response.status, 200);
    assert.equal(response.data.members.length, 3);
    assert.ok(!response.text.includes("@example.test"), "non-owners must not see emails");
    assert.ok(response.data.members.every((member) => !("email" in member)));
    assert.deepEqual(response.data.invitations, []);
    assert.equal(response.data.limits, null);
  }
  pass("collaborator directory hides emails and invitations from non-owners");

  // -------------------------------------------------------------------------
  // Revision handling and validation
  // -------------------------------------------------------------------------
  response = await owner.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 0, name: "Collab Plan A" },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 1);

  // Tampered payload fields are rejected and never change ownership/revision.
  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: {
      expectedRevision: 1,
      name: "Tampered",
      user: outsider.user.id,
      revision: 99,
      collaborators: [{ user: outsider.user.id, role: "owner" }],
    },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "VALIDATION_ERROR");

  for (const badRevision of [-1, "1", 1.5, null]) {
    response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
      body: { expectedRevision: badRevision, name: "Bad Rev" },
    });
    assert.equal(response.status, 400, `expectedRevision=${JSON.stringify(badRevision)}`);
  }
  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 1 },
  });
  assert.equal(response.status, 400);

  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 0, name: "Stale Update" },
  });
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "REVISION_CONFLICT");
  assert.equal(response.data.conflict.expectedRevision, 0);
  assert.equal(response.data.conflict.currentRevision, 1);
  assert.equal(response.data.conflict.floorPlanId, planA.id);
  assert.ok(response.data.conflict.updatedAt);
  assert.equal(response.data.conflict.updatedBy.name, "Collab Owner");

  response = await editor.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.data.floorPlan.revision, 1);
  assert.equal(response.data.floorPlan.name, "Collab Plan A");
  pass("revision conflict (409), validation errors and payload tamper rejection");

  // Editor can edit with the current revision.
  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    headers: { "X-Client-Id": "editor-client-abc123" },
    body: { expectedRevision: 1, name: "Collab Plan A Edited" },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 2);
  assert.equal(response.data.floorPlan.name, "Collab Plan A Edited");

  // Legacy caller without expectedRevision still works while authorized.
  response = await owner.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { name: "Collab Plan A Legacy" },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 3);

  // Concurrent updates from the same base revision: exactly one wins.
  const [raceOne, raceTwo] = await Promise.all([
    owner.request("PATCH", `/api/floor-plans/${planA.id}`, {
      body: { expectedRevision: 3, name: "Race Owner" },
    }),
    editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
      body: { expectedRevision: 3, name: "Race Editor" },
    }),
  ]);
  assert.deepEqual([raceOne.status, raceTwo.status].sort(), [200, 409]);
  const raceWinner = raceOne.status === 200 ? raceOne : raceTwo;
  const raceLoser = raceOne.status === 200 ? raceTwo : raceOne;
  assert.equal(raceWinner.data.floorPlan.revision, 4);
  assert.equal(raceLoser.data.code, "REVISION_CONFLICT");
  assert.equal(raceLoser.data.conflict.currentRevision, 4);
  response = await owner.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.data.floorPlan.revision, 4);
  assert.equal(response.data.floorPlan.name, raceWinner.data.floorPlan.name);
  pass("revision increments, legacy PATCH and atomic concurrent updates");

  // Unauthenticated / tampered socket handshakes.
  const unauthResult = await socketRefused({ origin: ORIGIN });
  assert.equal(unauthResult.connected, false);
  const badCookieResult = await socketRefused({ origin: ORIGIN, cookie: "spacecraft_session=forged" });
  assert.equal(badCookieResult.connected, false);
  const badOriginResult = await socketRefused({
    origin: "http://evil.example",
    cookie: owner.cookieHeader(),
  });
  assert.equal(badOriginResult.connected, false);
  pass("socket handshake rejects unauthenticated, forged-session and cross-origin clients");

  // -------------------------------------------------------------------------
  // Socket rooms, presence and broadcast events
  // -------------------------------------------------------------------------
  const ownerSock = await connectSocket(owner);
  const editorSock = await connectSocket(editor);
  const viewerSock = await connectSocket(viewer);
  const outsiderSock = await connectSocket(outsider);
  sockets.push(ownerSock, editorSock, viewerSock, outsiderSock);

  let outsiderLeak = false;
  outsiderSock.on("floorplan:updated", () => {
    outsiderLeak = true;
  });

  let ack = await emitAck(ownerSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, true, JSON.stringify(ack));
  assert.equal(ack.role, "owner");
  assert.equal(ack.canEdit, true);
  assert.equal(ack.revision, 4);
  assert.equal(ack.presence.length, 1);
  assert.equal(ack.presence[0].userId, owner.user.id);
  assert.equal(ack.presence[0].name, "Collab Owner");
  assert.equal(ack.presence[0].role, "owner");
  assert.equal(ack.presence[0].status, "viewing");
  assert.ok(!JSON.stringify(ack.presence).includes("@example.test"));
  assert.ok(!JSON.stringify(ack.presence).includes("email"));

  // Invalid payloads and denied joins.
  ack = await emitAck(ownerSock, "floorplan:join", { floorPlanId: "not-an-id" });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "INVALID_PAYLOAD");
  ack = await emitAck(ownerSock, "floorplan:join", null);
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "INVALID_PAYLOAD");
  const denied = waitForEvent(outsiderSock, "floorplan:error", (data) => data.code === "ACCESS_DENIED");
  ack = await emitAck(outsiderSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "ACCESS_DENIED");
  await denied;
  ack = await emitAck(outsiderSock, "floorplan:join", { floorPlanId: "000000000000000000000000" });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "ACCESS_DENIED");
  pass("socket join validates payloads and denies non-members");

  // Presence broadcasts as members join.
  const presenceTwo = waitForEvent(ownerSock, "presence:update", (data) => data.presence.length === 2);
  ack = await emitAck(editorSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, true);
  assert.equal(ack.role, "editor");
  assert.equal(ack.canEdit, true);
  assert.equal(ack.revision, 4);
  let presence = await presenceTwo;
  assert.equal(presence.floorPlanId, planA.id);
  assert.ok(!JSON.stringify(presence).includes("@example.test"));

  const presenceThree = waitForEvent(ownerSock, "presence:update", (data) => data.presence.length === 3);
  ack = await emitAck(viewerSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, true);
  assert.equal(ack.role, "viewer");
  assert.equal(ack.canEdit, false);
  await presenceThree;
  pass("authorized sockets join and presence updates are broadcast without emails");

  // Presence mode validation, clamping and editing status.
  ack = await emitAck(viewerSock, "floorplan:presence", { floorPlanId: planA.id, mode: "editing" });
  assert.equal(ack.ok, true, JSON.stringify(ack));
  assert.equal(ack.mode, "viewing");
  assert.equal(ack.restricted, true);

  ack = await emitAck(viewerSock, "floorplan:presence", { floorPlanId: planA.id, mode: "dancing" });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "INVALID_PAYLOAD");

  ack = await emitAck(editorSock, "floorplan:presence", { floorPlanId: planB.id, mode: "viewing" });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "NOT_JOINED");

  const editingPresence = waitForEvent(
    ownerSock,
    "presence:update",
    (data) =>
      data.presence.find((entry) => entry.userId === editor.user.id)?.status === "editing" &&
      data.presence.find((entry) => entry.userId === viewer.user.id)?.status === "viewing",
  );
  ack = await emitAck(editorSock, "floorplan:presence", { floorPlanId: planA.id, mode: "editing" });
  assert.equal(ack.ok, true);
  assert.equal(ack.mode, "editing");
  assert.equal(ack.restricted, false);
  await editingPresence;

  const viewingPresence = waitForEvent(
    ownerSock,
    "presence:update",
    (data) =>
      data.presence.find((entry) => entry.userId === editor.user.id)?.status === "viewing",
  );
  ack = await emitAck(editorSock, "floorplan:presence", { floorPlanId: planA.id, mode: "viewing" });
  assert.equal(ack.mode, "viewing");
  await viewingPresence;
  pass("presence shows viewing/editing and clamps viewers to viewing");

  // Leave / rejoin updates presence.
  const afterLeave = waitForEvent(ownerSock, "presence:update", (data) => data.presence.length === 2);
  ack = await emitAck(editorSock, "floorplan:leave", { floorPlanId: planA.id });
  assert.equal(ack.ok, true);
  const leftPresence = await afterLeave;
  assert.ok(!leftPresence.presence.some((entry) => entry.userId === editor.user.id));
  ack = await emitAck(editorSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, true);

  // Realtime floor plan update fan-out with client id echo.
  const updatedOwner = waitForEvent(ownerSock, "floorplan:updated", (data) => data.revision === 5);
  const updatedEditor = waitForEvent(editorSock, "floorplan:updated", (data) => data.revision === 5);
  const updatedViewer = waitForEvent(viewerSock, "floorplan:updated", (data) => data.revision === 5);
  response = await owner.request("PATCH", `/api/floor-plans/${planA.id}`, {
    headers: { "X-Client-Id": "owner-sock-test-123" },
    body: { expectedRevision: 4, name: "Collab Plan A Live" },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  const [evtOwner, evtEditor, evtViewer] = await Promise.all([updatedOwner, updatedEditor, updatedViewer]);
  for (const evt of [evtOwner, evtEditor, evtViewer]) {
    assert.equal(evt.floorPlanId, planA.id);
    assert.equal(evt.revision, 5);
    assert.equal(evt.clientId, "owner-sock-test-123");
    assert.equal(evt.updatedBy.id, owner.user.id);
    assert.equal(evt.updatedBy.name, "Collab Owner");
    assert.equal(evt.floorPlan.name, "Collab Plan A Live");
    assert.equal(evt.floorPlan.revision, 5);
  }

  // Invalid client id header is dropped instead of echoed.
  const updatedEditor2 = waitForEvent(editorSock, "floorplan:updated", (data) => data.revision === 6);
  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    headers: { "X-Client-Id": "x" },
    body: { expectedRevision: 5, name: "Collab Plan A Live 2" },
  });
  assert.equal(response.status, 200);
  const evt2 = await updatedEditor2;
  assert.equal(evt2.clientId, null);
  assert.equal(evt2.updatedBy.name, "Collab Editor");

  await delay(250);
  assert.equal(outsiderLeak, false, "outsider must never receive plan updates");
  pass("floorplan:updated reaches only room members with client id echo and safe header handling");

  // -------------------------------------------------------------------------
  // Live role change and member removal
  // -------------------------------------------------------------------------
  const roleChangedEvent = waitForEvent(
    editorSock,
    "floorplan:access-changed",
    (data) => data.floorPlanId === planA.id && data.change === "role-changed",
  );
  const rolePresence = waitForEvent(
    ownerSock,
    "presence:update",
    (data) =>
      data.presence.find((entry) => entry.userId === editor.user.id)?.role === "viewer" &&
      data.presence.find((entry) => entry.userId === editor.user.id)?.status === "viewing",
  );
  response = await owner.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${editor.user.id}`,
    { body: { role: "viewer" } },
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  await roleChangedEvent;
  await rolePresence;

  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 6, name: "Demoted Edit" },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");
  ack = await emitAck(editorSock, "floorplan:presence", { floorPlanId: planA.id, mode: "editing" });
  assert.equal(ack.mode, "viewing");
  assert.equal(ack.restricted, true);

  // Restore editor and verify editing works again.
  const restoredEvent = waitForEvent(editorSock, "floorplan:access-changed");
  response = await owner.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${editor.user.id}`,
    { body: { role: "editor" } },
  );
  assert.equal(response.status, 200);
  await restoredEvent;
  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 6, name: "Collab Plan A Restored" },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 7);
  pass("role changes update presence live and immediately gate editing");

  // Member removal evicts socket and blocks access.
  const revokedEvent = waitForEvent(viewerSock, "floorplan:access-revoked");
  const afterRemoval = waitForEvent(ownerSock, "presence:update", (data) => data.presence.length === 2);
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planA.id}/collaborators/${viewer.user.id}`,
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  const revoked = await revokedEvent;
  assert.equal(revoked.floorPlanId, planA.id);
  assert.equal(revoked.reason, "removed");
  const removalPresence = await afterRemoval;
  assert.ok(!removalPresence.presence.some((entry) => entry.userId === viewer.user.id));

  response = await viewer.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 404);
  response = await viewer.request("GET", "/api/floor-plans");
  assert.equal(response.data.floorPlans.length, 0);
  ack = await emitAck(viewerSock, "floorplan:presence", { floorPlanId: planA.id, mode: "viewing" });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "NOT_JOINED");
  ack = await emitAck(viewerSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "ACCESS_DENIED");

  let viewerLeak = false;
  viewerSock.on("floorplan:updated", () => {
    viewerLeak = true;
  });
  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 7, name: "Collab Plan A After Removal" },
  });
  assert.equal(response.status, 200);
  await delay(250);
  assert.equal(viewerLeak, false, "removed member must stop receiving updates");
  pass("removing a member evicts their socket and cuts off future broadcasts");

  // -------------------------------------------------------------------------
  // Invitation events: invited, revoked, declined, accepted
  // -------------------------------------------------------------------------
  const outsiderInvited = waitForEvent(outsiderSock, "invitations:changed");
  const ownerSawInvited = waitForEvent(editorSock, "collaboration:changed", (data) => data.change === "invited");
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: outsider.email, role: "editor" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const invOutsiderA = response.data.invitation;
  await outsiderInvited;
  await ownerSawInvited;

  const outsiderRevoked = waitForEvent(outsiderSock, "invitations:changed", (data) => data.reason === "revoked");
  const ownerSawRevoked = waitForEvent(
    editorSock,
    "collaboration:changed",
    (data) => data.change === "invitation-revoked",
  );
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planA.id}/collaborators/invitations/${invOutsiderA.id}`,
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  await outsiderRevoked;
  await ownerSawRevoked;
  response = await outsider.request("POST", `/api/invitations/${invOutsiderA.id}/accept`);
  assert.equal(response.status, 409);
  assert.equal(response.data.code, "INVITATION_NOT_PENDING");
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planA.id}/collaborators/invitations/${invOutsiderA.id}`,
  );
  assert.equal(response.status, 409);
  pass("invite and revoke emit targeted realtime notifications");

  // Re-invite and accept outsider (viewer), then outsider joins live.
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: outsider.email, role: "viewer" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const invOutsiderA2 = response.data.invitation;
  const acceptedEvent = waitForEvent(
    ownerSock,
    "collaboration:changed",
    (data) => data.change === "invitation-accepted" && data.floorPlanId === planA.id,
  );
  const outsiderAccepted = waitForEvent(outsiderSock, "invitations:changed", (data) => data.reason === "accepted");
  const outsiderPlanJoinedList = waitForEvent(outsiderSock, "floorplans:changed");
  response = await outsider.request("POST", `/api/invitations/${invOutsiderA2.id}/accept`);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.role, "viewer");
  await acceptedEvent;
  await outsiderAccepted;
  await outsiderPlanJoinedList;

  const presenceOutsider = waitForEvent(ownerSock, "presence:update", (data) => data.presence.length === 3);
  ack = await emitAck(outsiderSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, true);
  assert.equal(ack.role, "viewer");
  await presenceOutsider;
  pass("accepting an invitation grants access and announces the new member live");

  // Decline planB invite -> owner receives collaboration:changed and editor inbox clears.
  const ownerSawDeclined = waitForEvent(
    ownerSock,
    "collaboration:changed",
    (data) => data.change === "invitation-declined" && data.floorPlanId === planB.id,
  );
  const editorInviteCleared = waitForEvent(
    editorSock,
    "invitations:changed",
    (data) => data.reason === "declined",
  );
  response = await editor.request("POST", `/api/invitations/${invEditorB.id}/decline`);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.invitation.status, "declined");
  await ownerSawDeclined;
  await editorInviteCleared;
  response = await editor.request("GET", "/api/invitations");
  assert.equal(response.data.invitations.length, 0);
  pass("declining an invitation notifies owner and invitee lists");

  // -------------------------------------------------------------------------
  // Invitation expiry and re-invite after expiry
  // -------------------------------------------------------------------------
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: expiredUser.email, role: "viewer" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const invExpired = response.data.invitation;
  await mongoose.connect(MONGO_URI);
  await mongoose.connection.db.collection("collaborationinvitations").updateOne(
    { _id: new mongoose.Types.ObjectId(invExpired.id) },
    { $set: { expiresAt: new Date(Date.now() - 60_000) } },
  );
  response = await expiredUser.request("GET", "/api/invitations");
  assert.equal(response.status, 200);
  assert.equal(response.data.invitations.length, 0, "expired invitations are hidden from inbox");
  const expiredRecord = await mongoose.connection.db
    .collection("collaborationinvitations")
    .findOne({ _id: new mongoose.Types.ObjectId(invExpired.id) });
  assert.equal(expiredRecord.status, "expired");
  response = await expiredUser.request("POST", `/api/invitations/${invExpired.id}/accept`);
  assert.equal(response.status, 410);
  assert.equal(response.data.code, "INVITATION_EXPIRED");
  response = await expiredUser.request("POST", `/api/invitations/${invExpired.id}/decline`);
  assert.equal(response.status, 410);
  assert.equal(response.data.code, "INVITATION_EXPIRED");

  response = await owner.request("GET", `/api/floor-plans/${planA.id}/collaborators`);
  const expiredInActivity = response.data.invitations.find((entry) => entry.id === invExpired.id);
  assert.ok(expiredInActivity);
  assert.equal(expiredInActivity.status, "expired");
  assert.equal(expiredInActivity.email, expiredUser.email);

  // Expired invitations do not block a new invite.
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: expiredUser.email, role: "viewer" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  assert.notEqual(response.data.invitation.id, invExpired.id);

  // Keep a pending invitation on plan B to verify ownership transfer and
  // deletion on plan A stay isolated to the targeted plan.
  response = await owner.request("POST", inviteUrl(planB.id), {
    body: { email: expiredUser.email, role: "viewer" },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  pass("expired invitations are lazily transitioned, rejected with 410 and can be re-sent");

  // Cross-plan revoke attempt with live invitations from another plan still 404.
  response = await owner.request(
    "DELETE",
    `/api/floor-plans/${planB.id}/collaborators/invitations/${invExpired.id}`,
  );
  assert.equal(response.status, 404);

  // Invitation creation rate limit (hourly window per user).
  let lastStatus = 0;
  let rateLimitedBody = null;
  for (let attempt = 0; attempt < 31; attempt += 1) {
    const attemptResponse = await rateOwner.request("POST", inviteUrl(planC.id), {
      body: { email: "not-an-email", role: "viewer" },
    });
    lastStatus = attemptResponse.status;
    if (lastStatus === 429) {
      rateLimitedBody = attemptResponse.data;
      break;
    }
    assert.equal(lastStatus, 400);
  }
  assert.equal(lastStatus, 429);
  assert.equal(rateLimitedBody.code, "RATE_LIMITED");
  assert.ok(rateLimitedBody.retryAfterSeconds > 0);
  pass("invitation endpoint enforces its hourly rate limit with 429 + Retry-After metadata");

  // -------------------------------------------------------------------------
  // Ownership transfer and post-transfer permissions
  // -------------------------------------------------------------------------
  const ownerTransferred = waitForEvent(
    ownerSock,
    "floorplan:access-changed",
    (data) => data.change === "ownership-transferred" && data.floorPlanId === planA.id,
  );
  const editorBecameOwner = waitForEvent(
    editorSock,
    "floorplan:access-changed",
    (data) => data.change === "ownership-transferred" && data.floorPlanId === planA.id,
  );
  const ownerCollab = waitForEvent(
    ownerSock,
    "collaboration:changed",
    (data) => data.change === "ownership-transferred",
  );
  const editorCollab = waitForEvent(
    editorSock,
    "collaboration:changed",
    (data) => data.change === "ownership-transferred",
  );
  const ownerFloorplansChanged = waitForEvent(ownerSock, "floorplans:changed");
  const editorFloorplansChanged = waitForEvent(editorSock, "floorplans:changed");
  const presenceAfterTransfer = waitForEvent(
    ownerSock,
    "presence:update",
    (data) =>
      data.presence.find((entry) => entry.userId === editor.user.id)?.role === "owner" &&
      data.presence.find((entry) => entry.userId === owner.user.id)?.role === "editor",
  );
  response = await owner.request("POST", `/api/floor-plans/${planA.id}/collaborators/transfer`, {
    body: { userId: editor.user.id },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.owner.id, editor.user.id);
  assert.equal(response.data.owner.name, "Collab Editor");
  assert.equal(response.data.access.role, "editor");
  await Promise.all([
    ownerTransferred,
    editorBecameOwner,
    ownerCollab,
    editorCollab,
    ownerFloorplansChanged,
    editorFloorplansChanged,
    presenceAfterTransfer,
  ]);

  response = await owner.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.access.role, "editor");
  assert.equal(response.data.access.canEdit, true);
  assert.equal(response.data.access.canManage, false);
  response = await editor.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.access.role, "owner");
  assert.equal(response.data.access.canManage, true);
  assert.equal(response.data.access.owner.name, "Collab Editor");

  response = await owner.request("DELETE", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "INSUFFICIENT_ROLE");
  response = await owner.request("POST", inviteUrl(planA.id), {
    body: { email: expiredUser.email, role: "viewer" },
  });
  assert.equal(response.status, 403);
  response = await owner.request("PATCH", `/api/floor-plans/${planA.id}/collaborators/${outsider.user.id}`, {
    body: { role: "editor" },
  });
  assert.equal(response.status, 403);
  response = await owner.request("POST", `/api/floor-plans/${planA.id}/collaborators/transfer`, {
    body: { userId: outsider.user.id },
  });
  assert.equal(response.status, 403);

  response = await editor.request("PATCH", `/api/floor-plans/${planA.id}/collaborators/${editor.user.id}`, {
    body: { role: "viewer" },
  });
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "CANNOT_MODIFY_OWNER");
  response = await editor.request("DELETE", `/api/floor-plans/${planA.id}/collaborators/${editor.user.id}`);
  assert.equal(response.status, 400);
  assert.equal(response.data.code, "CANNOT_REMOVE_OWNER");

  // New owner can manage roles; old owner stays an editor.
  response = await editor.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${outsider.user.id}`,
    { body: { role: "editor" } },
  );
  assert.equal(response.status, 200, JSON.stringify(response.data));
  response = await outsider.request("GET", `/api/floor-plans/${planA.id}`);
  assert.equal(response.data.access.role, "editor");
  response = await editor.request(
    "PATCH",
    `/api/floor-plans/${planA.id}/collaborators/${outsider.user.id}`,
    { body: { role: "viewer" } },
  );
  assert.equal(response.status, 200);
  // Old owner (now editor) can still edit.
  response = await owner.request("PATCH", `/api/floor-plans/${planA.id}`, {
    body: { expectedRevision: 8, name: "Collab Plan A New Owner" },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.floorPlan.revision, 9);
  pass("ownership transfer swaps roles, updates presence live and enforces new permissions");

  // PlanB is still owned by the original owner.
  response = await owner.request("GET", `/api/floor-plans/${planB.id}`);
  assert.equal(response.data.access.role, "owner");
  pass("ownership transfer only affects the targeted floor plan");

  // -------------------------------------------------------------------------
  // Deletion + live events + invitation cleanup
  // -------------------------------------------------------------------------
  const deletedOwner = waitForEvent(
    ownerSock,
    "floorplan:deleted",
    (data) => data.floorPlanId === planA.id,
  );
  const deletedEditor = waitForEvent(
    editorSock,
    "floorplan:deleted",
    (data) => data.floorPlanId === planA.id,
  );
  const deletedOutsider = waitForEvent(
    outsiderSock,
    "floorplan:deleted",
    (data) => data.floorPlanId === planA.id,
  );
  const newOwnerListChanged = waitForEvent(editorSock, "floorplans:changed", (data) => data.reason === "deleted");
  response = await editor.request("DELETE", `/api/floor-plans/${planA.id}`);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  await Promise.all([deletedOwner, deletedEditor, deletedOutsider, newOwnerListChanged]);
  createdPlanIds.splice(createdPlanIds.indexOf(planA.id), 1);

  for (const actor of [owner, editor, outsider]) {
    response = await actor.request("GET", `/api/floor-plans/${planA.id}`);
    assert.equal(response.status, 404);
  }
  ack = await emitAck(ownerSock, "floorplan:join", { floorPlanId: planA.id });
  assert.equal(ack.ok, false);
  assert.equal(ack.code, "ACCESS_DENIED");
  const remainingInvites = await mongoose.connection.db
    .collection("collaborationinvitations")
    .countDocuments({ floorPlan: new mongoose.Types.ObjectId(planA.id) });
  assert.equal(remainingInvites, 0, "deleting a floor plan removes its invitations");
  pass("deleting a floor plan broadcasts to members and cleans up invitations");

  // Pending invite on planB from original owner still usable after transfer of planA.
  response = await expiredUser.request("GET", "/api/invitations");
  assert.equal(response.data.invitations.length, 1);
  assert.equal(response.data.invitations[0].floorPlanId, planB.id);
  pass("unrelated plans keep their own invitation and ownership state");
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
      const planIds = createdPlanIds.map((id) => new mongoose.Types.ObjectId(id));
      const userEmailRegex = new RegExp(`^${EMAIL_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-`);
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
            { _id: { $in: planIds } },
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
      const deletedUsers = await db.collection("users").deleteMany({
        _id: { $in: scopedUserIds },
        email: userEmailRegex,
      });
      console.log(
        `CLEANUP users=${deletedUsers.deletedCount} plans=${deletedPlans.deletedCount} versions=${deletedVersions.deletedCount} invitations=${deletedInvites.deletedCount}`,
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
    console.error("COLLABORATION API SUITE FAILED");
    process.exit(1);
  }
  console.log(`COLLABORATION API SUITE PASSED (${passed} checks)`);
  process.exit(0);
})();
