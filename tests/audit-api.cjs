/*
 * Final audit regression suite: auth rate limits, security headers/CORS,
 * cross-user access (IDOR), CSRF/session handling and malformed requests.
 *
 * Requires the API server (default http://127.0.0.1:5000) and MongoDB to be
 * running. Creates uniquely-prefixed throwaway accounts and records, then
 * removes only those records in the finally block.
 *
 * Run: node tests/audit-api.cjs
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const mongoose = require(path.join(__dirname, "../backend/node_modules/mongoose"));

const BASE = process.env.API_BASE_URL || "http://127.0.0.1:5000";
const ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/spacecraft";
const SUFFIX = `${Date.now()}-${Math.floor(Math.random() * 10000)}`;
const EMAIL_PREFIX = `audit-it-${SUFFIX}`;
const PASSWORD = "Passw0rd!123";

let passed = 0;
function pass(label) {
  passed += 1;
  console.log(`PASS  ${label}`);
}

const createdUserIds = [];
const createdPlanIds = [];
const createdDesignIds = [];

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
        if (!value || /Max-Age=0/i.test(line) || /Expires=Thu, 01 Jan 1970/i.test(line)) {
          jar.delete(name);
        } else {
          jar.set(name, value);
        }
      }
    },
    async csrf(force = false) {
      if (!force && jar.has("spacecraft_csrf")) return jar.get("spacecraft_csrf");
      const response = await this.request("GET", "/api/auth/csrf", { csrf: false });
      assert.equal(response.status, 200, JSON.stringify(response.data));
      return response.data.csrfToken;
    },
    async request(method, pathName, { body, headers = {}, csrf = true, rawBody } = {}) {
      const finalHeaders = { Origin: ORIGIN, Accept: "application/json", ...headers };
      let payload;
      if (rawBody !== undefined) {
        payload = rawBody;
      } else if (body !== undefined) {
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
    body: { name, email, password: PASSWORD },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  session.user = response.data.user;
  session.email = email;
  session.registerResponse = response;
  createdUserIds.push(response.data.user.id);
  return session;
}

const ROOM_POLYGON = [
  { x: 0, y: 0 },
  { x: 4, y: 0 },
  { x: 4, y: 4 },
  { x: 0, y: 4 },
];

function minimalPlanPayload(name) {
  return {
    name,
    unit: "m",
    width: 4,
    length: 4,
    rooms: [
      {
        id: `room-audit-${SUFFIX}`,
        name: "Audit Room",
        type: "living",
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
  };
}

async function main() {
  // -------------------------------------------------------------------------
  // Security headers, CORS and malformed request handling
  // -------------------------------------------------------------------------
  const health = await fetch(`${BASE}/api/health`, { headers: { Origin: "https://evil.example" } });
  assert.equal(health.status, 200);
  assert.equal(health.headers.get("x-content-type-options"), "nosniff");
  assert.equal(health.headers.get("x-frame-options"), "DENY");
  assert.equal(health.headers.get("referrer-policy"), "no-referrer");
  assert.equal(health.headers.get("x-powered-by"), null);
  assert.equal(
    health.headers.get("access-control-allow-origin"),
    null,
    "untrusted origins must not receive CORS approval",
  );
  await health.text();

  const allowedOrigin = await fetch(`${BASE}/api/health`, { headers: { Origin: ORIGIN } });
  assert.equal(allowedOrigin.headers.get("access-control-allow-origin"), ORIGIN);
  assert.equal(allowedOrigin.headers.get("access-control-allow-credentials"), "true");
  await allowedOrigin.text();
  pass("security headers and strict CORS origin handling");

  const anon = makeSession();
  let response = await anon.request("POST", "/api/auth/login", {
    csrf: false,
    body: { email: "nobody@example.test", password: PASSWORD },
  });
  assert.equal(response.status, 403);
  assert.equal(response.data.code, "CSRF_INVALID");

  for (const protectedPath of [
    "/api/designs",
    "/api/floor-plans",
    "/api/models",
    "/api/invitations",
  ]) {
    response = await anon.request("GET", protectedPath);
    assert.equal(response.status, 401, `${protectedPath} must require authentication`);
  }
  pass("CSRF enforcement and unauthenticated route rejection");

  const malformed = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: {
      Origin: ORIGIN,
      Cookie: `spacecraft_csrf=${await anon.csrf()}`,
      "X-CSRF-Token": anon.jar.get("spacecraft_csrf"),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: "{not valid json",
  });
  const malformedBody = await malformed.json();
  assert.equal(malformed.status, 400);
  assert.match(malformedBody.message, /Invalid JSON/i);
  assert.equal(JSON.stringify(malformedBody).includes("SyntaxError"), false);

  const oversized = await fetch(`${BASE}/api/auth/login`, {
    method: "POST",
    headers: {
      Origin: ORIGIN,
      Cookie: `spacecraft_csrf=${await anon.csrf()}`,
      "X-CSRF-Token": anon.jar.get("spacecraft_csrf"),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ email: "a@b.test", password: "x".repeat(1100 * 1024) }),
  });
  const oversizedBody = await oversized.json();
  assert.equal(oversized.status, 413);
  assert.match(oversizedBody.message, /too large/i);

  response = await anon.request("GET", "/api/does-not-exist");
  assert.equal(response.status, 404);
  assert.equal(response.data.status, "error");

  const injection = await anon.request("POST", "/api/auth/login", {
    body: { email: { $ne: "" }, password: { $ne: "" } },
  });
  assert.equal(injection.status, 400);
  assert.equal(injection.data.code, "VALIDATION_ERROR");
  pass("malformed JSON, oversized payloads, invalid routes and operator injection are rejected");

  // -------------------------------------------------------------------------
  // Accounts, cookie security and session integrity
  // -------------------------------------------------------------------------
  const owner = await register(makeSession(), "Audit Owner", "owner");
  const outsider = await register(makeSession(), "Audit Outsider", "outsider");
  const loginTarget = await register(makeSession(), "Audit Login Target", "login-target");
  const loginOk = await register(makeSession(), "Audit Login Ok", "login-ok");

  const setCookieLines = owner.registerResponse.headers.getSetCookie();
  const sessionCookieLine = setCookieLines.find((line) => line.startsWith("spacecraft_session="));
  assert.ok(sessionCookieLine, "session cookie must be issued");
  assert.match(sessionCookieLine, /HttpOnly/i);
  assert.match(sessionCookieLine, /SameSite=Lax/i);
  assert.equal(setCookieLines.some((line) => /^spacecraft_session=.*;\s*Max-Age=/i.test(line)), true);
  for (const bodyText of [
    owner.registerResponse.text,
    JSON.stringify(owner.user),
  ]) {
    assert.equal(bodyText.includes("passwordHash"), false);
    assert.equal(bodyText.includes("$2"), false);
  }
  assert.equal(JSON.stringify(owner.user).includes(PASSWORD), false);
  pass("registration issues an httpOnly session cookie and exposes no credentials");

  response = await owner.request("GET", "/api/auth/me");
  assert.equal(response.status, 200);
  assert.equal(response.data.user.email, owner.email);

  // Duplicate registration is rejected without creating another account.
  const duplicate = await makeSession().request("POST", "/api/auth/register", {
    body: { name: "Audit Duplicate", email: owner.email, password: PASSWORD },
  });
  assert.equal(duplicate.status, 409);
  assert.equal(duplicate.data.code, "EMAIL_IN_USE");

  // Valid login works and rotates in a fresh session cookie.
  const freshLogin = makeSession();
  response = await freshLogin.request("POST", "/api/auth/login", {
    body: { email: loginOk.email, password: PASSWORD },
  });
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.equal(response.data.user.email, loginOk.email);
  assert.ok(freshLogin.jar.has("spacecraft_session"));
  pass("login succeeds with valid credentials and duplicate email registration is rejected");

  // Tampered session token is rejected and cleared.
  const tampered = makeSession();
  tampered.jar.set("spacecraft_session", `${owner.jar.get("spacecraft_session")}x`);
  tampered.jar.set("spacecraft_studio_hint", "1");
  response = await tampered.request("GET", "/api/auth/me");
  assert.equal(response.status, 401);
  assert.equal(response.data.code, "SESSION_INVALID");
  assert.equal(tampered.jar.has("spacecraft_session"), false);
  pass("tampered session cookies are rejected and cleared");

  // -------------------------------------------------------------------------
  // Cross-user ownership checks (IDOR)
  // -------------------------------------------------------------------------
  response = await owner.request("POST", "/api/designs", {
    body: { name: `Audit Design ${SUFFIX}` },
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const designId = response.data.design.id;
  createdDesignIds.push(designId);

  response = await owner.request("POST", "/api/floor-plans", {
    body: minimalPlanPayload(`Audit Plan ${SUFFIX}`),
  });
  assert.equal(response.status, 201, JSON.stringify(response.data));
  const plan = response.data.floorPlan;
  createdPlanIds.push(plan.id);

  response = await owner.request("GET", `/api/floor-plans/${plan.id}/versions`);
  assert.equal(response.status, 200, JSON.stringify(response.data));
  assert.ok(response.data.versions.length >= 1);
  const versionId = response.data.versions[0].id;

  for (const [method, url, body, expectedCode] of [
    ["GET", `/api/designs/${designId}`, undefined, "DESIGN_NOT_FOUND"],
    ["PATCH", `/api/designs/${designId}`, { name: "Hijacked" }, "DESIGN_NOT_FOUND"],
    ["DELETE", `/api/designs/${designId}`, undefined, "DESIGN_NOT_FOUND"],
    ["GET", `/api/floor-plans/${plan.id}`, undefined, "FLOOR_PLAN_NOT_FOUND"],
    [
      "PATCH",
      `/api/floor-plans/${plan.id}`,
      { expectedRevision: plan.revision ?? 0, name: "Hijacked" },
      "FLOOR_PLAN_NOT_FOUND",
    ],
    ["DELETE", `/api/floor-plans/${plan.id}`, undefined, "FLOOR_PLAN_NOT_FOUND"],
    ["GET", `/api/floor-plans/${plan.id}/versions`, undefined, "FLOOR_PLAN_NOT_FOUND"],
    [
      "GET",
      `/api/floor-plans/${plan.id}/versions/${versionId}`,
      undefined,
      "FLOOR_PLAN_NOT_FOUND",
    ],
    [
      "POST",
      `/api/floor-plans/${plan.id}/versions/${versionId}/restore`,
      { expectedRevision: plan.revision ?? 0, confirm: true },
      "FLOOR_PLAN_NOT_FOUND",
    ],
    [
      "POST",
      `/api/floor-plans/${plan.id}/collaborators/invite`,
      { email: outsider.email, role: "editor" },
      "FLOOR_PLAN_NOT_FOUND",
    ],
  ]) {
    response = await outsider.request(method, url, body === undefined ? {} : { body });
    assert.equal(response.status, 404, `${method} ${url} must not leak or mutate another user's data`);
    assert.equal(response.data.code, expectedCode);
  }

  response = await owner.request("GET", `/api/designs/${designId}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.design.name, `Audit Design ${SUFFIX}`);
  response = await owner.request("GET", `/api/floor-plans/${plan.id}`);
  assert.equal(response.status, 200);
  assert.equal(response.data.floorPlan.name, `Audit Plan ${SUFFIX}`);

  response = await outsider.request("GET", "/api/designs");
  assert.equal(response.status, 200);
  assert.equal(response.data.designs.length, 0);
  response = await outsider.request("GET", "/api/floor-plans");
  assert.equal(response.status, 200);
  assert.equal(response.data.floorPlans.length, 0);
  pass("cross-user designs, floor plans, versions and collaboration endpoints are owner-scoped");

  // -------------------------------------------------------------------------
  // Login rate limiting (brute-force / bcrypt CPU abuse)
  // -------------------------------------------------------------------------
  const brute = makeSession();
  for (let attempt = 1; attempt <= 10; attempt += 1) {
    response = await brute.request("POST", "/api/auth/login", {
      body: { email: loginTarget.email, password: `Wrong-${attempt}!` },
    });
    assert.equal(response.status, 401, `failed attempt ${attempt} should reach bcrypt`);
    assert.equal(response.data.code, "INVALID_CREDENTIALS");
    assert.equal(brute.jar.has("spacecraft_session"), false);
  }
  response = await brute.request("POST", "/api/auth/login", {
    body: { email: loginTarget.email, password: "Wrong-11!" },
  });
  assert.equal(response.status, 429);
  assert.equal(response.data.code, "RATE_LIMITED");
  assert.ok(Number(response.data.retryAfterSeconds) >= 1);
  assert.equal(response.headers.get("retry-after"), String(response.data.retryAfterSeconds));

  response = await brute.request("POST", "/api/auth/login", {
    body: { email: loginTarget.email, password: PASSWORD },
  });
  assert.equal(response.status, 429, "correct password must not bypass an active login limit");

  response = await brute.request("POST", "/api/auth/login", {
    body: { email: owner.email, password: "Wrong-other!" },
  });
  assert.equal(response.status, 401, "limits must be scoped per account, not shared globally");
  pass("login attempts are rate limited per account with Retry-After and isolated buckets");

  // -------------------------------------------------------------------------
  // Model upload rate limiting (per authenticated user)
  // -------------------------------------------------------------------------
  const uploadToken = await outsider.csrf();
  for (let attempt = 1; attempt <= 20; attempt += 1) {
    const form = new FormData();
    form.append("name", `Audit empty upload ${attempt}`);
    const upload = await fetch(`${BASE}/api/models`, {
      method: "POST",
      headers: {
        Origin: ORIGIN,
        Cookie: outsider.cookieHeader(),
        "X-CSRF-Token": uploadToken,
        Accept: "application/json",
      },
      body: form,
    });
    await upload.text();
    assert.equal(upload.status, 400, `upload attempt ${attempt} should be validated, not throttled`);
  }
  const limitedForm = new FormData();
  limitedForm.append("name", "Audit empty upload 21");
  const limitedUpload = await fetch(`${BASE}/api/models`, {
    method: "POST",
    headers: {
      Origin: ORIGIN,
      Cookie: outsider.cookieHeader(),
      "X-CSRF-Token": uploadToken,
      Accept: "application/json",
    },
    body: limitedForm,
  });
  const limitedBody = await limitedUpload.json();
  assert.equal(limitedUpload.status, 429);
  assert.equal(limitedBody.code, "RATE_LIMITED");
  assert.ok(limitedUpload.headers.get("retry-after"));
  pass("model upload endpoint is rate limited per user before parsing the body");

  // -------------------------------------------------------------------------
  // Logout clears both session cookies
  // -------------------------------------------------------------------------
  response = await outsider.request("POST", "/api/auth/logout");
  assert.equal(response.status, 200);
  assert.equal(outsider.jar.has("spacecraft_session"), false);
  assert.equal(outsider.jar.has("spacecraft_studio_hint"), false);
  response = await outsider.request("GET", "/api/auth/me");
  assert.equal(response.status, 401);
  pass("logout clears session cookies and revokes client access");
}

(async () => {
  let failure = null;
  try {
    await main();
  } catch (error) {
    failure = error;
    console.error("FAIL ", error?.stack || error);
  } finally {
    try {
      await mongoose.connect(MONGO_URI, { serverSelectionTimeoutMS: 5000 });
      const db = mongoose.connection.db;
      const userIds = createdUserIds.map((id) => new mongoose.Types.ObjectId(id));
      const emailRegex = new RegExp(
        `^${EMAIL_PREFIX.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}-`,
      );
      const scopedUsers = await db
        .collection("users")
        .find({ $or: [{ _id: { $in: userIds } }, { email: emailRegex }] })
        .project({ _id: 1 })
        .toArray();
      const scopedUserIds = scopedUsers.map((entry) => entry._id);
      const scopedPlanQuery = [
        { _id: { $in: createdPlanIds.map((id) => new mongoose.Types.ObjectId(id)) } },
        { user: { $in: scopedUserIds } },
        { "collaborators.user": { $in: scopedUserIds } },
      ];
      const scopedPlans = await db
        .collection("floorplans")
        .find({ $or: scopedPlanQuery })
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
      const deletedPlans = await db
        .collection("floorplans")
        .deleteMany({ _id: { $in: scopedPlanIds } });
      const deletedModels = await db.collection("custommodels").deleteMany({
        owner: { $in: scopedUserIds },
      });
      const deletedDesigns = await db.collection("designs").deleteMany({
        $or: [
          { _id: { $in: createdDesignIds.map((id) => new mongoose.Types.ObjectId(id)) } },
          { user: { $in: scopedUserIds } },
        ],
      });
      const deletedUsers = await db.collection("users").deleteMany({
        _id: { $in: scopedUserIds },
        email: emailRegex,
      });
      console.log(
        `CLEANUP users=${deletedUsers.deletedCount} designs=${deletedDesigns.deletedCount} plans=${deletedPlans.deletedCount} versions=${deletedVersions.deletedCount} invitations=${deletedInvites.deletedCount} models=${deletedModels.deletedCount}`,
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
    console.error("AUDIT API SUITE FAILED");
    process.exit(1);
  }
  console.log(`AUDIT API SUITE PASSED (${passed} checks)`);
  process.exit(0);
})();
