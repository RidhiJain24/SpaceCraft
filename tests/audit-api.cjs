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
const fs = require("node:fs/promises");
const net = require("node:net");
const crypto = require("node:crypto");
const { spawn } = require("node:child_process");
const mongoose = require(path.join(__dirname, "../backend/node_modules/mongoose"));

const BASE = process.env.API_BASE_URL || "http://127.0.0.1:5000";
const ORIGIN = process.env.CLIENT_ORIGIN || "http://localhost:5173";
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/spacecraft";
const PRODUCTION_FRONTEND_ORIGIN = "https://spacecraft-frontend.onrender.com";
const PRODUCTION_API_ORIGIN = "https://spacecraft-dmy4.onrender.com";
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

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close((error) => (error ? reject(error) : resolve(port)));
    });
  });
}

function productionEnv(port, overrides = {}) {
  const env = {
    ...process.env,
    NODE_ENV: "production",
    PORT: String(port),
    MONGODB_URI: MONGO_URI,
    CLIENT_ORIGIN: PRODUCTION_FRONTEND_ORIGIN,
    JWT_SECRET: crypto.randomBytes(32).toString("hex"),
    TRUST_PROXY: "1",
    ...overrides,
  };
  if (!("COOKIE_SAMESITE" in overrides)) delete env.COOKIE_SAMESITE;
  if (!("COOKIE_SECURE" in overrides)) delete env.COOKIE_SECURE;
  if (!("SERVE_FRONTEND" in overrides)) delete env.SERVE_FRONTEND;
  if (!("FRONTEND_DIST_DIR" in overrides)) delete env.FRONTEND_DIST_DIR;
  delete env.DOTENV_CONFIG_PATH;
  return env;
}

async function stopChild(child) {
  if (child.exitCode !== null || child.signalCode !== null) return;
  await new Promise((resolve) => {
    const timer = setTimeout(() => {
      if (child.exitCode === null && child.signalCode === null) child.kill("SIGKILL");
    }, 3000);
    child.once("exit", () => {
      clearTimeout(timer);
      resolve();
    });
    child.kill();
  });
}

async function withProductionServer(callback) {
  const port = await getFreePort();
  const child = spawn(process.execPath, [path.join(__dirname, "../backend/src/server.js")], {
    cwd: __dirname,
    env: productionEnv(port),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => {
    stdout += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    const deadline = Date.now() + 30000;
    let ready = false;
    let lastError = null;
    while (Date.now() < deadline) {
      if (child.exitCode !== null) {
        throw new Error(`production API exited early (${child.exitCode})\n${stdout}\n${stderr}`);
      }
      try {
        const response = await fetch(`${base}/api/health`);
        await response.text();
        if (response.status === 200) {
          ready = true;
          break;
        }
        lastError = new Error(`health returned ${response.status}`);
      } catch (error) {
        lastError = error;
      }
      await delay(100);
    }
    if (!ready) {
      throw new Error(
        `production API did not become healthy: ${lastError?.message}\n${stdout}\n${stderr}`,
      );
    }
    return await callback(base);
  } finally {
    await stopChild(child);
  }
}

async function assertProductionStartupRejected(overrides, pattern, label) {
  const port = await getFreePort();
  const child = spawn(process.execPath, [path.join(__dirname, "../backend/src/server.js")], {
    cwd: __dirname,
    env: productionEnv(port, overrides),
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  child.stdout.on("data", (chunk) => {
    output += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    output += chunk.toString();
  });
  const result = await new Promise((resolve) => {
    const timer = setTimeout(() => {
      child.kill("SIGKILL");
      resolve({ code: null, timedOut: true });
    }, 30000);
    child.once("exit", (code) => {
      clearTimeout(timer);
      resolve({ code, timedOut: false });
    });
  });
  assert.equal(result.timedOut, false, `${label}\n${output}`);
  assert.notEqual(result.code, 0, `${label}\n${output}`);
  assert.match(output, pattern);
}

async function assertProductionStartupRejections() {
  await assertProductionStartupRejected(
    { COOKIE_SAMESITE: "lax" },
    /COOKIE_SAMESITE must be "none" when NODE_ENV=production/,
    "production API should reject SameSite=Lax",
  );
  await assertProductionStartupRejected(
    { CLIENT_ORIGIN: "http://app.example.com" },
    /CLIENT_ORIGIN must use https:\/\/ when NODE_ENV=production/,
    "production API should reject a non-loopback HTTP origin",
  );
  await assertProductionStartupRejected(
    { SERVE_FRONTEND: "true", FRONTEND_DIST_DIR: path.join(__dirname, "missing-dist") },
    /SERVE_FRONTEND requires a built frontend/,
    "production API should reject SERVE_FRONTEND without a built frontend",
  );
}

async function verifyFrontendAuthRequests() {
  const sourcePath = path.join(__dirname, "../frontend/src/lib/api.js");
  const source = await fs.readFile(sourcePath, "utf8");
  assert.match(source, /import\.meta\.env\.VITE_API_BASE_URL/);
  const instrumented = source.replace(
    "import.meta.env.VITE_API_BASE_URL",
    JSON.stringify(PRODUCTION_API_ORIGIN),
  );
  assert.notEqual(instrumented, source);
  const moduleUrl = `data:text/javascript;base64,${Buffer.from(instrumented, "utf8").toString("base64")}`;
  const { authApi } = await import(moduleUrl);

  const token = "c".repeat(64);
  const calls = [];
  const originalFetch = global.fetch;
  global.fetch = async (url, options = {}) => {
    calls.push({ url: String(url), options });
    if (calls.length === 1) {
      return new Response(JSON.stringify({ csrfToken: token }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    if (calls.length === 2) {
      return new Response(
        JSON.stringify({
          status: "ok",
          user: { id: "frontend-user", email: "frontend@example.test" },
        }),
        { status: 201, headers: { "Content-Type": "application/json" } },
      );
    }
    return new Response(
      JSON.stringify({
        status: "ok",
        user: { id: "frontend-user", email: "frontend@example.test" },
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };
  try {
    const result = await authApi.register({
      name: "Frontend Credentials",
      email: "frontend@example.test",
      password: PASSWORD,
    });
    assert.equal(result.user.email, "frontend@example.test");
    const restored = await authApi.me();
    assert.equal(restored.user.email, "frontend@example.test");
  } finally {
    global.fetch = originalFetch;
  }

  assert.equal(calls.length, 3);
  assert.equal(calls[0].url, `${PRODUCTION_API_ORIGIN}/api/auth/csrf`);
  assert.equal(calls[0].options.method, "GET");
  assert.equal(calls[0].options.credentials, "include");
  assert.equal(calls[1].url, `${PRODUCTION_API_ORIGIN}/api/auth/register`);
  assert.equal(calls[1].options.method, "POST");
  assert.equal(calls[1].options.credentials, "include");
  assert.equal(calls[1].options.headers.Accept, "application/json");
  assert.equal(calls[1].options.headers["Content-Type"], "application/json");
  assert.equal(calls[1].options.headers["X-CSRF-Token"], token);
  assert.equal(calls[2].url, `${PRODUCTION_API_ORIGIN}/api/auth/me`);
  assert.equal(calls[2].options.method, "GET");
  assert.equal(calls[2].options.credentials, "include");
  assert.equal(calls[2].options.headers.Accept, "application/json");
  assert.equal(calls[2].options.headers["X-CSRF-Token"], undefined);
  assert.notEqual(
    new URL(calls[1].url).origin,
    PRODUCTION_FRONTEND_ORIGIN,
    "production registration must be exercised cross-origin",
  );
  assert.notEqual(
    new URL(calls[2].url).origin,
    PRODUCTION_FRONTEND_ORIGIN,
    "production session restoration must be exercised cross-origin",
  );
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

  await verifyFrontendAuthRequests();
  pass("frontend CSRF bootstrap, registration and session restore use cross-origin credentials and matching tokens");

  await assertProductionStartupRejections();
  await withProductionServer(async (productionBase) => {
    const csrfResponse = await fetch(`${productionBase}/api/auth/csrf`, {
      headers: { Origin: PRODUCTION_FRONTEND_ORIGIN, Accept: "application/json" },
    });
    const csrfBody = await csrfResponse.json();
    assert.equal(csrfResponse.status, 200, JSON.stringify(csrfBody));
    assert.equal(csrfResponse.headers.get("access-control-allow-origin"), PRODUCTION_FRONTEND_ORIGIN);
    assert.equal(csrfResponse.headers.get("access-control-allow-credentials"), "true");
    assert.equal(csrfResponse.headers.get("x-content-type-options"), "nosniff");

    const csrfCookieLine = csrfResponse.headers
      .getSetCookie()
      .find((line) => line.startsWith("spacecraft_csrf="));
    assert.ok(csrfCookieLine, "production CSRF cookie must be issued");
    assert.match(csrfCookieLine, /;\s*Path=\//i);
    assert.match(csrfCookieLine, /;\s*SameSite=None/i);
    assert.match(csrfCookieLine, /;\s*Secure(?:;|$)/i);
    assert.equal(/;\s*Domain=/i.test(csrfCookieLine), false, "CSRF cookie must stay host-only");
    assert.equal(/;\s*HttpOnly(?:;|$)/i.test(csrfCookieLine), false);
    const csrfCookieValue = csrfCookieLine.slice("spacecraft_csrf=".length).split(";")[0];
    assert.equal(csrfCookieValue, csrfBody.csrfToken);

    const preflight = await fetch(`${productionBase}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: PRODUCTION_FRONTEND_ORIGIN,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-csrf-token",
      },
    });
    await preflight.text();
    assert.equal(preflight.status, 204);
    assert.equal(preflight.headers.get("access-control-allow-origin"), PRODUCTION_FRONTEND_ORIGIN);
    assert.equal(preflight.headers.get("access-control-allow-credentials"), "true");
    assert.match(preflight.headers.get("access-control-allow-methods") || "", /\bPOST\b/);
    assert.match(preflight.headers.get("access-control-allow-headers") || "", /X-CSRF-Token/i);

    const deniedPreflight = await fetch(`${productionBase}/api/auth/register`, {
      method: "OPTIONS",
      headers: {
        Origin: "https://evil.example",
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "content-type,x-csrf-token",
      },
    });
    await deniedPreflight.text();
    assert.equal(deniedPreflight.headers.get("access-control-allow-origin"), null);
    assert.equal(deniedPreflight.headers.get("access-control-allow-credentials"), null);
    pass("production issues host-only SameSite=None Secure cookies with strict credentialed CORS");

    const registrationPath = `${productionBase}/api/auth/register`;
    const email = `${EMAIL_PREFIX}-prod-render@example.test`;
    const registrationBody = { name: "Audit Production", email, password: PASSWORD };
    const rejectedAttempts = [
      {},
      { Cookie: `spacecraft_csrf=${csrfCookieValue}` },
      {
        Cookie: `spacecraft_csrf=${csrfCookieValue}`,
        "X-CSRF-Token": "not-a-valid-token",
      },
      {
        Cookie: `spacecraft_csrf=${csrfCookieValue}`,
        "X-CSRF-Token": "b".repeat(64),
      },
    ];
    for (const extraHeaders of rejectedAttempts) {
      const rejected = await fetch(registrationPath, {
        method: "POST",
        headers: {
          Origin: PRODUCTION_FRONTEND_ORIGIN,
          Accept: "application/json",
          "Content-Type": "application/json",
          ...extraHeaders,
        },
        body: JSON.stringify(registrationBody),
      });
      const rejectedBody = await rejected.json();
      assert.equal(rejected.status, 403, JSON.stringify(rejectedBody));
      assert.equal(rejectedBody.code, "CSRF_INVALID");
    }

    const registerResponse = await fetch(registrationPath, {
      method: "POST",
      headers: {
        Origin: PRODUCTION_FRONTEND_ORIGIN,
        Accept: "application/json",
        "Content-Type": "application/json",
        Cookie: `spacecraft_csrf=${csrfCookieValue}`,
        "X-CSRF-Token": csrfBody.csrfToken,
      },
      body: JSON.stringify(registrationBody),
    });
    const registerBody = await registerResponse.json();
    assert.equal(registerResponse.status, 201, JSON.stringify(registerBody));
    assert.equal(registerResponse.headers.get("access-control-allow-origin"), PRODUCTION_FRONTEND_ORIGIN);
    assert.equal(registerResponse.headers.get("access-control-allow-credentials"), "true");
    createdUserIds.push(registerBody.user.id);

    const setCookieLines = registerResponse.headers.getSetCookie();
    const sessionCookieLine = setCookieLines.find((line) =>
      line.startsWith("spacecraft_session="),
    );
    assert.ok(sessionCookieLine, "production registration must issue a session cookie");
    assert.match(sessionCookieLine, /;\s*Path=\//i);
    assert.match(sessionCookieLine, /;\s*HttpOnly/i);
    assert.match(sessionCookieLine, /;\s*SameSite=None/i);
    assert.match(sessionCookieLine, /;\s*Secure(?:;|$)/i);
    assert.equal(/;\s*Domain=/i.test(sessionCookieLine), false, "session cookie must stay host-only");
    const sessionCookieValue = sessionCookieLine
      .slice("spacecraft_session=".length)
      .split(";")[0];

    const meResponse = await fetch(`${productionBase}/api/auth/me`, {
      headers: {
        Origin: PRODUCTION_FRONTEND_ORIGIN,
        Accept: "application/json",
        Cookie: `spacecraft_session=${sessionCookieValue}`,
      },
    });
    const meBody = await meResponse.json();
    assert.equal(meResponse.status, 200, JSON.stringify(meBody));
    assert.equal(meBody.user.email, email);
    assert.equal(meResponse.headers.get("access-control-allow-origin"), PRODUCTION_FRONTEND_ORIGIN);
    assert.equal(meResponse.headers.get("access-control-allow-credentials"), "true");

    const anonymousMe = await fetch(`${productionBase}/api/auth/me`, {
      headers: { Origin: PRODUCTION_FRONTEND_ORIGIN, Accept: "application/json" },
    });
    const anonymousMeBody = await anonymousMe.json();
    assert.equal(anonymousMe.status, 401);
    assert.equal(anonymousMeBody.code, "UNAUTHENTICATED");
    pass("production registration rejects missing or mismatched CSRF and session restore works with matching cookie/header");
  });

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
