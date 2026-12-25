/*
 * Shared helpers for the SpaceCraft E2E suites: throwaway account scopes,
 * Playwright UI flows and CSRF-aware in-page API calls.
 *
 * In-page API calls use same-origin "/api" so the Vite dev proxy forwards them
 * to the local backend together with the session cookie. This module is for
 * local/CI runs only; the production smoke suite uses read-only browser checks
 * and calls the API base URL directly from Node.
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const { cleanupScoped, databaseCounts, disconnectDb } = require("./db.cjs");
const {
  delay,
  trackExternalContext,
  deferExternalClose,
  installLocalHmrGuard,
} = require("./harness.cjs");

const DEFAULT_PASSWORD = "StudioPass123!";
const DESKTOP = { width: 1440, height: 950 };
const MOBILE = { width: 390, height: 844 };

function createScope(label = "e2e") {
  const token = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
  const prefix = `e2e-${label}-${token}-`;
  const scope = {
    label,
    token,
    prefix,
    password: DEFAULT_PASSWORD,
    emails: [],
    userIds: [],
    designIds: [],
    planIds: [],
    modelIds: [],
    email(name = "user") {
      const value = `${prefix}${name}@example.test`;
      if (!scope.emails.includes(value)) scope.emails.push(value);
      return value;
    },
    rememberUser(user) {
      const id = typeof user === "string" ? user : user?.id;
      if (id && !scope.userIds.includes(id)) scope.userIds.push(id);
    },
    rememberDesign(design) {
      const id = typeof design === "string" ? design : design?.id;
      if (id && !scope.designIds.includes(id)) scope.designIds.push(id);
    },
    rememberPlan(plan) {
      const id = typeof plan === "string" ? plan : plan?.id;
      if (id && !scope.planIds.includes(id)) scope.planIds.push(id);
    },
    rememberModel(model) {
      const id = typeof model === "string" ? model : model?.id;
      if (id && !scope.modelIds.includes(id)) scope.modelIds.push(id);
    },
    cleanup() {
      return cleanupScoped({
        emailPrefix: prefix,
        emails: scope.emails,
        userIds: scope.userIds,
        designIds: scope.designIds,
        planIds: scope.planIds,
        modelIds: scope.modelIds,
      });
    },
  };
  return scope;
}

function norm(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

async function waitFor(fn, { timeout = 15000, interval = 150, label = "condition" } = {}) {
  const start = Date.now();
  let lastError = null;
  while (Date.now() - start < timeout) {
    try {
      const value = await fn();
      if (value) return value;
    } catch (error) {
      lastError = error;
    }
    await delay(interval);
  }
  throw new Error(
    `Timed out after ${timeout}ms waiting for ${label}${lastError ? `: ${lastError.message}` : ""}`,
  );
}

async function gotoApp(page, baseURL, pathname = "/") {
  await page.goto(`${baseURL}${pathname}`, { waitUntil: "domcontentloaded" });
}

async function waitForPath(page, predicate, timeout = 15000) {
  await page.waitForURL((url) => predicate(new URL(url).pathname), { timeout });
}

function pathId(page, pattern) {
  const pathname = new URL(page.url()).pathname;
  const match = pathname.match(pattern);
  return match ? match[1] : null;
}

// ---------------------------------------------------------------------------
// In-page API helpers (local dev proxy; cookies + CSRF)
// ---------------------------------------------------------------------------
async function inPageFetch(page, method, apiPath, { body, headers = {} } = {}) {
  return page.evaluate(
    async ({ method, apiPath, body, headers, hasBody }) => {
      const response = await fetch(apiPath, {
        method,
        credentials: "include",
        headers: {
          ...(hasBody ? { "Content-Type": "application/json" } : {}),
          ...headers,
        },
        body: hasBody ? JSON.stringify(body) : undefined,
      });
      const text = await response.text();
      let data = null;
      try {
        data = text ? JSON.parse(text) : null;
      } catch {
        data = { raw: text };
      }
      return { status: response.status, ok: response.ok, data };
    },
    { method, apiPath, body, headers, hasBody: body !== undefined },
  );
}

async function apiRequest(page, method = "GET", apiPath = "/api/health", body) {
  const upper = String(method).toUpperCase();
  if (upper === "GET" || upper === "HEAD") {
    return inPageFetch(page, upper, apiPath);
  }
  const csrf = await inPageFetch(page, "GET", "/api/auth/csrf");
  const token = csrf.data?.csrfToken;
  assert.ok(token, `CSRF token missing (status ${csrf.status})`);
  return inPageFetch(page, upper, apiPath, {
    body,
    headers: { "X-CSRF-Token": token },
  });
}

async function apiData(page, method, apiPath, body) {
  const result = await apiRequest(page, method, apiPath, body);
  assert.ok(
    result.ok,
    `${method} ${apiPath} failed: ${result.status} ${JSON.stringify(result.data)}`,
  );
  return result.data;
}

const api = {
  me: (page) => apiData(page, "GET", "/api/auth/me"),
  createDesign: (page, payload) => apiData(page, "POST", "/api/designs", payload),
  listDesigns: (page) => apiData(page, "GET", "/api/designs"),
  getDesign: (page, id) => apiData(page, "GET", `/api/designs/${id}`),
  updateDesign: (page, id, patch) => apiData(page, "PATCH", `/api/designs/${id}`, patch),
  deleteDesign: (page, id) => apiData(page, "DELETE", `/api/designs/${id}`),
  createFloorPlan: (page, payload) => apiData(page, "POST", "/api/floor-plans", payload),
  listFloorPlans: (page) => apiData(page, "GET", "/api/floor-plans"),
  getFloorPlan: (page, id) => apiData(page, "GET", `/api/floor-plans/${id}`),
  updateFloorPlan: (page, id, patch) =>
    apiData(page, "PATCH", `/api/floor-plans/${id}`, patch),
  deleteFloorPlan: (page, id) => apiData(page, "DELETE", `/api/floor-plans/${id}`),
  estimateFloorPlan: (page, payload) =>
    apiData(page, "POST", "/api/floor-plans/estimate", payload),
  listModels: (page) => apiData(page, "GET", "/api/models"),
  getModel: (page, id) => apiData(page, "GET", `/api/models/${id}`),
  renameModel: (page, id, name) => apiData(page, "PATCH", `/api/models/${id}`, { name }),
  deleteModel: (page, id) => apiData(page, "DELETE", `/api/models/${id}`),
};

// ---------------------------------------------------------------------------
// Auth + dashboard UI flows
// ---------------------------------------------------------------------------
async function registerUI(page, baseURL, { name, email, password = DEFAULT_PASSWORD }) {
  await gotoApp(page, baseURL, "/register");
  await page.locator("#name").waitFor({ state: "visible" });
  await page.locator("#name").fill(name);
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator("#confirmPassword").fill(password);
  await page.locator('form[aria-label="Create account"] button[type="submit"]').click();
  await page.waitForURL((url) => new URL(url).pathname !== "/register", { timeout: 20000 });
  await page.locator("#welcome-title").waitFor({ state: "visible" });
}

async function loginUI(page, baseURL, { email, password = DEFAULT_PASSWORD, expectedPath }) {
  await gotoApp(page, baseURL, "/login");
  await page.locator("#email").waitFor({ state: "visible" });
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator('form[aria-label="Sign in"] button[type="submit"]').click();
  if (expectedPath) {
    await page.waitForURL((url) => new URL(url).pathname === expectedPath, { timeout: 20000 });
  } else {
    await page.waitForURL((url) => new URL(url).pathname !== "/login", { timeout: 20000 });
  }
}

async function logoutUI(page, { mobile = false } = {}) {
  if (mobile) {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page
      .locator("#dashboard-mobile-menu")
      .getByRole("button", { name: /Log out/ })
      .click();
  } else {
    await page.locator('header button:visible', { hasText: "Log out" }).first().click();
  }
  await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 20000 });
  await page.locator("#hero-title").waitFor({ state: "visible" });
}

/**
 * Creates a fresh throwaway account through the UI. The caller owns the
 * returned context and must close it (helper `closeUsers`).
 */
async function registerNewUser(browser, baseURL, scope, options = {}) {
  const {
    label = "user",
    name = "E2E Tester",
    password = scope.password,
    viewport = DESKTOP,
  } = options;
  const email = scope.email(label);
  const context = await browser.newContext({ viewport });
  await installLocalHmrGuard(context);
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(30000);
  // Track this throwaway context in the active harness check so its console
  // errors, failed requests, failure screenshot and trace are all captured.
  await trackExternalContext(context, page);
  await registerUI(page, baseURL, { name, email, password });
  const me = await api.me(page);
  scope.rememberUser(me.user);
  return { context, page, email, password, name, user: me.user, userId: me.user.id };
}

async function closeUsers(...users) {
  for (const user of users.flat()) {
    if (!user) continue;
    // Contexts tracked by the active harness check stay open until the check
    // finishes so failure screenshots and traces can still be captured. The
    // harness closes them afterwards, whether the check passed, failed or threw.
    if (deferExternalClose(user.context)) continue;
    try {
      await user.context?.close();
    } catch {
      // Ignore context close errors.
    }
  }
}

async function createDesignViaUI(page, scope, name) {
  await page
    .getByRole("button", { name: "Create New Design" })
    .first()
    .click();
  await page.locator("#create-design-title").waitFor({ state: "visible" });
  await page.locator("#design-name").fill(name);
  await page.locator('form button[type="submit"]', { hasText: "Create design" }).click();
  await page.waitForURL((url) => /^\/designs\/[a-f0-9]{24}$/i.test(new URL(url).pathname), {
    timeout: 15000,
  });
  const id = pathId(page, /^\/designs\/([a-f0-9]{24})$/i);
  scope.rememberDesign(id);
  return id;
}

function editorReady(page) {
  return page.locator('[data-testid="editor-topbar"]').waitFor({ state: "visible" });
}

async function createRoomViaSetup(page, { name, width, length, unit = "m" }) {
  await page.locator("#room-name").waitFor({ state: "visible" });
  if (unit === "ft") {
    await page.getByRole("button", { name: /^Feet\b/ }).click();
  } else {
    await page.getByRole("button", { name: /^Metres\b/ }).click();
  }
  await page.locator("#room-name").fill(name);
  await page.locator("#room-width").fill(String(width));
  await page.locator("#room-length").fill(String(length));
  await page.getByRole("button", { name: "Open the editor" }).click();
  await editorReady(page);
}

/** Registers a throwaway user with one design and a configured room. */
async function setupDesigner(browser, baseURL, scope, options = {}) {
  const {
    label = "designer",
    userName = "E2E Designer",
    designName = `Design ${label}`,
    roomName = "Studio Room",
    roomWidth = 6,
    roomLength = 5,
    unit = "m",
    viewport = DESKTOP,
  } = options;
  const user = await registerNewUser(browser, baseURL, scope, {
    label,
    name: userName,
    viewport,
  });
  // registerNewUser ends on /dashboard, which is where createDesignViaUI starts.
  const designId = await createDesignViaUI(user.page, scope, designName);
  await createRoomViaSetup(user.page, {
    name: roomName,
    width: roomWidth,
    length: roomLength,
    unit,
  });
  return { ...user, designId, designName, roomName };
}

/** Opens the edit view of an existing design (with room) from the dashboard. */
async function openDesign(page, baseURL, designId) {
  await gotoApp(page, baseURL, `/designs/${designId}`);
  await editorReady(page);
}

async function deleteDesignViaUI(page, name) {
  await page.getByRole("button", { name: `Delete ${name}`, exact: true }).click();
  await page.locator("#delete-design-title").waitFor({ state: "visible" });
  await page.getByRole("dialog").getByRole("button", { name: "Delete design", exact: true }).click();
  await page.locator("#delete-design-title").waitFor({ state: "hidden" });
}

async function closeDialog(page) {
  const dialog = page.locator("dialog[open]").last();
  if (await dialog.count()) {
    await page.keyboard.press("Escape");
    await page.locator("dialog[open]").waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  }
}

// ---------------------------------------------------------------------------
// Floor plan UI helpers
// ---------------------------------------------------------------------------
async function createFloorPlanViaUI(page, baseURL, scope, options = {}) {
  const { name, unit = "m", width = 12, length = 10 } = options;
  await gotoApp(page, baseURL, "/floor-plans");
  await page.locator('[data-testid="floor-plans-loading"]').waitFor({ state: "detached" });
  const openButton = page.locator('[data-testid="open-create-floor-plan"]');
  if (await openButton.count()) {
    await openButton.click();
  } else {
    await page.getByRole("button", { name: "Create your first floor plan" }).click();
  }
  await page.locator('[data-testid="create-floor-plan-name"]').waitFor({ state: "visible" });
  await page.locator('[data-testid="create-floor-plan-name"]').fill(name);
  if (unit === "ft") {
    await page.locator('[data-testid="create-unit-ft"]').click();
  }
  await page.locator('[data-testid="create-floor-plan-width"]').fill(String(width));
  await page.locator('[data-testid="create-floor-plan-length"]').fill(String(length));
  await page.locator('[data-testid="create-floor-plan-submit"]').click();
  await page.waitForURL((url) => /^\/floor-plans\/[a-f0-9]{24}$/i.test(new URL(url).pathname), {
    timeout: 20000,
  });
  const id = pathId(page, /^\/floor-plans\/([a-f0-9]{24})$/i);
  scope.rememberPlan(id);
  await page.locator('[data-testid="floor-plan-workspace"]').waitFor({ state: "visible" });
  return id;
}

async function addRoomViaWorkspace(page, options = {}) {
  const { name = "Living Room", type = "living", width = 4, length = 3 } = options;
  await page.locator('[data-testid="toolbar-add-room"]').click();
  await page.locator('[data-testid="add-room-dialog"]').waitFor({ state: "visible" });
  await page.locator('[data-testid="add-room-name"]').fill(name);
  await page.locator('[data-testid="add-room-type"]').selectOption(type);
  const widthInput = page.locator('[data-testid="add-room-width"]');
  await widthInput.fill(String(width));
  const lengthInput = page.locator('[data-testid="add-room-length"]');
  await lengthInput.fill(String(length));
  await page.locator('[data-testid="add-room-submit"]').click();
  await page.locator('[data-testid="add-room-dialog"]').waitFor({ state: "hidden" });
}

async function savedPlanState(page, planId, predicate, label = "floor plan state") {
  return waitFor(
    async () => {
      const data = await api.getFloorPlan(page, planId);
      return predicate(data.floorPlan) ? data : null;
    },
    { label, timeout: 10000 },
  );
}

async function uploadModelViaUI(page, { name, fixture, setName } = {}) {
  await page.locator('[data-testid="model-file-input"]').setInputFiles(fixture);
  await page.locator('[data-testid="upload-selected-file"]').waitFor({ state: "visible" });
  if (setName !== undefined) {
    await page.locator("#model-upload-name").fill(setName);
  }
  await page.locator('dialog[open]').getByRole("button", { name: /Upload model|Try upload again/ }).click();
  if (name) {
    await page.locator('[data-testid="upload-success"]').waitFor({ state: "visible", timeout: 20000 });
  }
}

function fileFixturesDir() {
  const dir = `${process.env.TEMP || process.env.TMPDIR || "/tmp"}/spacecraft-e2e-fixtures`;
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function writeFixtureFile(dir, filename, buffer) {
  const target = `${dir}/${filename}`;
  fs.writeFileSync(target, buffer);
  return target;
}

async function assertNoOverflow(page, label = "page") {
  const result = await page.evaluate(() => ({
    viewport: window.innerWidth,
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  assert.ok(
    result.doc <= result.viewport + 1 && result.body <= result.viewport + 1,
    `${label} overflows horizontally: viewport=${result.viewport} doc=${result.doc} body=${result.body}`,
  );
}

async function assertNoHorizontalOverflow(page, label = "page") {
  return assertNoOverflow(page, label);
}

module.exports = {
  DESKTOP,
  MOBILE,
  DEFAULT_PASSWORD,
  createScope,
  norm,
  delay,
  waitFor,
  gotoApp,
  waitForPath,
  pathId,
  inPageFetch,
  apiRequest,
  apiData,
  api,
  registerUI,
  loginUI,
  logoutUI,
  registerNewUser,
  closeUsers,
  createDesignViaUI,
  createRoomViaSetup,
  setupDesigner,
  openDesign,
  deleteDesignViaUI,
  closeDialog,
  editorReady,
  createFloorPlanViaUI,
  addRoomViaWorkspace,
  savedPlanState,
  uploadModelViaUI,
  fileFixturesDir,
  writeFixtureFile,
  assertNoOverflow,
  assertNoHorizontalOverflow,
  databaseCounts,
  disconnectDb,
};
