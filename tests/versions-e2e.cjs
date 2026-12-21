/*
 * Version History & Restore browser E2E suite (Playwright multi-context).
 *
 * Covers:
 * - Workspace history entry point, loading/error/retry, metadata and automatic snapshots
 * - Manual Save Version validation, duplicate handling and list refresh
 * - Historical read-only preview without mutating the active floor plan
 * - Viewer read-only history/preview and backend role enforcement
 * - Restore confirmation, revision conflict UI, recovery snapshot and history preservation
 * - Clean collaborator live refresh vs dirty draft protection on restore
 * - Delete confirmation, protected current/latest snapshots and live list updates
 * - Pagination (load older), search, source filter and filtered empty state
 * - Room View history entry point and restore flows (including missing room state)
 * - Mobile dialog/preview layout fit
 * - Regressions: sharing/invites/presence, floor planner save, Room View, 3D, Cost Planner
 *
 * Requirements: API server and frontend dev server running, Chrome installed,
 * and `playwright-core` available (resolved from PLAYWRIGHT_CORE_PATH, local
 * node_modules, or the opencode temp install). MongoDB is used only to remove
 * the throwaway records created by this run.
 *
 * Run: node tests/versions-e2e.cjs
 */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE_PATH,
    "playwright-core",
    path.join(__dirname, "..", "frontend", "node_modules", "playwright-core"),
    path.join(os.tmpdir(), "opencode", "pw", "node_modules", "playwright-core"),
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch {
      // Try the next resolution path.
    }
  }
  throw new Error(
    "playwright-core is required. Set PLAYWRIGHT_CORE_PATH or install playwright-core.",
  );
}

let chromium;
try {
  ({ chromium } = loadPlaywright());
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

const mongoose = require(path.join(__dirname, "..", "backend", "node_modules", "mongoose"));

const CHROME =
  process.env.CHROME_PATH || "C:/Program Files/Google/Chrome/Application/chrome.exe";
const BASE = (process.env.E2E_BASE_URL || "http://127.0.0.1:5173").replace(/\/+$/, "");
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/spacecraft";
const PASSWORD = "Passw0rd!123";
const DESKTOP = { width: 1440, height: 950 };
const MOBILE = { width: 390, height: 844 };

const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
const prefix = `versions-e2e-${suffix}-`;
const EMAILS = {
  owner: `${prefix}owner@example.test`,
  editor: `${prefix}editor@example.test`,
  viewer: `${prefix}viewer@example.test`,
  outsider: `${prefix}outsider@example.test`,
};
const NAMES = {
  owner: "Avery Owner",
  editor: "Emery Editor",
  viewer: "Vera Viewer",
  outsider: "Owen Outsider",
};

let passed = 0;
function pass(label, detail = "") {
  passed += 1;
  console.log(`PASS  ${label}${detail ? ` - ${detail}` : ""}`);
}

function norm(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function track(page) {
  const consoleErrors = [];
  const pageErrors = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  page.on("pageerror", (error) => pageErrors.push(error.stack || error.message));
  return { consoleErrors, pageErrors };
}

function assertClean(errors, label, { allow = [] } = {}) {
  assert.equal(
    errors.pageErrors.length,
    0,
    `${label}: page errors: ${errors.pageErrors.join(" | ")}`,
  );
  const unexpected = errors.consoleErrors.filter(
    (text) => !allow.some((pattern) => pattern.test(text)),
  );
  assert.equal(
    unexpected.length,
    0,
    `${label}: console errors: ${unexpected.join(" | ")}`,
  );
  errors.consoleErrors.length = 0;
  errors.pageErrors.length = 0;
}

function clearErrors(errors) {
  errors.consoleErrors.length = 0;
  errors.pageErrors.length = 0;
}

// ---------------------------------------------------------------------------
// Account / realtime helpers
// ---------------------------------------------------------------------------
async function registerInPage(page, profile) {
  await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
  const result = await page.evaluate(async (payload) => {
    const csrfResponse = await fetch("/api/auth/csrf", { credentials: "include" });
    const csrf = (await csrfResponse.json()).csrfToken;
    const response = await fetch("/api/auth/register", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrf,
      },
      body: JSON.stringify(payload),
    });
    return {
      status: response.status,
      body: await response.json().catch(() => null),
    };
  }, profile);
  assert.equal(
    result.status,
    201,
    `register failed for ${profile.email}: ${JSON.stringify(result.body)}`,
  );
  return result.body;
}

async function registerAndEnter(page, role) {
  const result = await registerInPage(page, {
    name: NAMES[role],
    email: EMAILS[role],
    password: PASSWORD,
  });
  await page.goto(BASE + "/floor-plans", { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-testid="floor-plans-empty"]');
  await waitRealtime(page);
  return result.user;
}

async function waitRealtime(page, status = "connected", timeout = 20000) {
  await page.waitForFunction(
    (expected) =>
      document.querySelector('[data-testid="realtime-status"]')?.getAttribute("data-status") ===
      expected,
    status,
    { timeout },
  );
}

async function waitPresence(page, userId, status = null, timeout = 10000) {
  await page.waitForFunction(
    ({ targetId, targetStatus }) => {
      const node = [...document.querySelectorAll('[data-testid="presence-member"]')].find(
        (entry) => entry.getAttribute("data-user-id") === targetId,
      );
      if (!node) return false;
      if (!targetStatus) return true;
      return node.getAttribute("data-status") === targetStatus;
    },
    { targetId: String(userId), targetStatus: status },
    { timeout },
  );
}

async function waitInputValue(locator, expected, timeout = 15000) {
  const testId = await locator.getAttribute("data-testid");
  await locator.page().waitForFunction(
    ({ targetTestId, value }) => {
      const node = document.querySelector(`[data-testid="${targetTestId}"]`);
      return Boolean(node) && node.value === value;
    },
    { targetTestId: testId, value: expected },
    { timeout },
  );
}

function assertNoHorizontalOverflow(page, label) {
  return page.evaluate(() => {
    const root = document.documentElement;
    return {
      scrollWidth: root.scrollWidth,
      innerWidth: window.innerWidth,
      bodyScrollWidth: document.body.scrollWidth,
    };
  }).then((metrics) => {
    assert.ok(
      metrics.scrollWidth <= metrics.innerWidth + 1,
      `${label}: horizontal overflow (${metrics.scrollWidth} > ${metrics.innerWidth})`,
    );
    return metrics;
  });
}

// ---------------------------------------------------------------------------
// API helpers (executed in the browser with the session cookie + CSRF)
// ---------------------------------------------------------------------------
async function apiGetPlan(page, planId) {
  return page.evaluate(async (id) => {
    const response = await fetch(`/api/floor-plans/${id}`, { credentials: "include" });
    return { status: response.status, body: await response.json().catch(() => null) };
  }, planId);
}

async function apiPlan(page, planId) {
  const response = await apiGetPlan(page, planId);
  assert.equal(response.status, 200, `GET plan ${planId} should return 200`);
  assert.ok(response.body?.floorPlan, "GET plan includes floorPlan");
  return response.body;
}

async function apiGetVersions(page, planId, search = "") {
  return page.evaluate(
    async ({ id, query }) => {
      const response = await fetch(`/api/floor-plans/${id}/versions${query}`, {
        credentials: "include",
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    },
    { id: planId, query: search },
  );
}

async function apiVersions(page, planId, search = "?limit=100") {
  const response = await apiGetVersions(page, planId, search);
  assert.equal(response.status, 200, `GET versions for ${planId} should return 200`);
  return response.body;
}

async function apiPatch(page, planId, body) {
  return page.evaluate(
    async ({ id, payload }) => {
      const csrfResponse = await fetch("/api/auth/csrf", { credentials: "include" });
      const csrf = (await csrfResponse.json()).csrfToken;
      const response = await fetch(`/api/floor-plans/${id}`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrf,
        },
        body: JSON.stringify(payload),
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    },
    { id: planId, payload: body },
  );
}

async function apiCreateVersion(page, planId, body) {
  return page.evaluate(
    async ({ id, payload }) => {
      const csrfResponse = await fetch("/api/auth/csrf", { credentials: "include" });
      const csrf = (await csrfResponse.json()).csrfToken;
      const response = await fetch(`/api/floor-plans/${id}/versions`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          "X-CSRF-Token": csrf,
        },
        body: JSON.stringify(payload),
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    },
    { id: planId, payload: body },
  );
}

async function bulkCreateManualVersions(page, planId, count = 22) {
  return page.evaluate(
    async ({ id, total }) => {
      const csrfResponse = await fetch("/api/auth/csrf", { credentials: "include" });
      const csrf = (await csrfResponse.json()).csrfToken;
      const headers = {
        "Content-Type": "application/json",
        "X-CSRF-Token": csrf,
      };
      const planResponse = await fetch(`/api/floor-plans/${id}`, { credentials: "include" });
      const planData = await planResponse.json();
      let revision = planData.floorPlan.revision;
      const created = [];
      for (let index = 1; index <= total; index += 1) {
        const label = String(index).padStart(2, "0");
        const patchResponse = await fetch(`/api/floor-plans/${id}`, {
          method: "PATCH",
          credentials: "include",
          headers,
          body: JSON.stringify({
            expectedRevision: revision,
            budget: { total: 600000 + index * 1000 },
          }),
        });
        const patchData = await patchResponse.json().catch(() => null);
        if (!patchResponse.ok) {
          throw new Error(
            `bulk PATCH ${index} failed (${patchResponse.status}): ${JSON.stringify(patchData)}`,
          );
        }
        revision = patchData.floorPlan.revision;
        const createResponse = await fetch(`/api/floor-plans/${id}/versions`, {
          method: "POST",
          credentials: "include",
          headers,
          body: JSON.stringify({
            name: `Checkpoint ${label}`,
            description: `Pagination checkpoint ${index}`,
            expectedRevision: revision,
          }),
        });
        const createData = await createResponse.json().catch(() => null);
        if (createResponse.status !== 201) {
          throw new Error(
            `bulk version ${index} failed (${createResponse.status}): ${JSON.stringify(createData)}`,
          );
        }
        created.push(createData.version);
      }
      return { created, finalRevision: revision };
    },
    { id: planId, total: count },
  );
}

// ---------------------------------------------------------------------------
// Floor plan UI helpers
// ---------------------------------------------------------------------------
async function createPlanThroughUi(page, name) {
  await page.locator('[data-testid="open-create-floor-plan"]').click();
  await page.waitForSelector('[data-testid="create-floor-plan-name"]');
  await page.locator('[data-testid="create-floor-plan-name"]').fill(name);
  await page.locator('[data-testid="create-floor-plan-width"]').fill("12");
  await page.locator('[data-testid="create-floor-plan-length"]').fill("10");
  await page.locator('[data-testid="create-floor-plan-submit"]').click();
  await page.waitForURL(/\/floor-plans\/[a-f0-9]{24}$/i);
  await page.waitForSelector('[data-testid="floor-plan-workspace"]');
  await page.waitForSelector('[data-testid="floor-canvas"]');
  const planId = new URL(page.url()).pathname.split("/").pop();
  assert.match(planId, /^[a-f0-9]{24}$/i);
  return planId;
}

async function waitRoomCount(page, count, timeout = 15000) {
  await page.waitForFunction(
    (expected) =>
      document.querySelector('[data-testid="floor-canvas"]')?.getAttribute("data-room-count") ===
      String(expected),
    count,
    { timeout },
  );
}

async function addRoomThroughUi(page, { name, type = "living", width = 4, length = 3.5 }) {
  await page.locator('[data-testid="toolbar-add-room"]').click();
  await page.waitForSelector('[data-testid="add-room-dialog"]');
  await page.locator('[data-testid="add-room-name"]').fill(name);
  await page.locator('[data-testid="add-room-type"]').selectOption(type);
  await page.locator('[data-testid="add-room-width"]').fill(String(width));
  await page.locator('[data-testid="add-room-length"]').fill(String(length));
  await page.locator('[data-testid="add-room-submit"]').click();
  await page.waitForSelector('[data-testid="add-room-dialog"]', { state: "detached" });
}

async function addRoomAndWait(page, planId, options) {
  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/floor-plans/${planId}` &&
      response.request().method() === "PATCH",
    { timeout: 25000 },
  );
  await addRoomThroughUi(page, options);
  const response = await responsePromise;
  assert.equal(response.status(), 200, `adding ${options.name} should save with 200`);
  await waitWorkspaceSaved(page, 20000);
  await delay(100);
  return response.json();
}

async function waitWorkspaceSaved(page, timeout = 15000) {
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="save-status"]')?.getAttribute("data-status") ===
      "saved",
    null,
    { timeout },
  );
}

async function selectRoomRow(page, roomId) {
  await page.locator('[data-testid="panel-tab-rooms"]').click();
  await page.waitForSelector(`[data-testid="room-row-${roomId}"]`);
  await page.locator(`[data-testid="room-row-${roomId}"]`).click();
  await page.waitForSelector(`[data-testid="room-inspector"][data-room-id="${roomId}"]`);
}

async function commitBudget(page, planId, amount) {
  await page.locator('[data-testid="panel-tab-cost"]').click();
  await page.waitForSelector('[data-testid="cost-budget-total"]');
  await page.waitForFunction(() => !document.querySelector('[data-testid="cost-updating"]'), null, {
    timeout: 20000,
  });
  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/floor-plans/${planId}` &&
      response.request().method() === "PATCH",
    { timeout: 25000 },
  );
  const input = page.locator('[data-testid="cost-budget-total"]');
  await input.fill(String(amount));
  await input.press("Enter");
  const response = await responsePromise;
  assert.equal(response.status(), 200, `budget ${amount} should save with 200`);
  const body = await response.json();
  assert.equal(body.floorPlan.budget.total, amount, "budget total persisted");
  await waitWorkspaceSaved(page, 20000);
  await delay(100);
  return body;
}

// ---------------------------------------------------------------------------
// Sharing / invitations helpers
// ---------------------------------------------------------------------------
async function openShareDialog(page, triggerLocator) {
  await triggerLocator.click();
  await page.waitForSelector('[data-testid="share-dialog"]');
  await page.waitForSelector('[data-testid="share-your-access"]');
}

async function closeShareDialog(page) {
  await page.locator('[data-testid="share-dialog-close"]').click();
  await page.waitForSelector('[data-testid="share-dialog"]', { state: "detached" });
}

async function waitInvitationCount(page, count, timeout = 10000) {
  await page.waitForFunction(
    (expected) =>
      document.querySelector('[data-testid="open-invitations"]')?.getAttribute("data-count") ===
      String(expected),
    count,
    { timeout },
  );
}

async function waitPendingInvitation(page, email, { present = true, timeout = 10000 } = {}) {
  await page.waitForFunction(
    ({ targetEmail, shouldExist }) => {
      const rows = [...document.querySelectorAll('[data-testid^="pending-invitation-"]')];
      const exists = rows.some((row) => (row.textContent ?? "").includes(targetEmail));
      return shouldExist ? exists : !exists;
    },
    { targetEmail: email, shouldExist: present },
    { timeout },
  );
}

async function pendingInvitationId(page, email) {
  return page
    .locator('[data-testid^="pending-invitation-"]')
    .filter({ hasText: email })
    .first()
    .getAttribute("data-invitation-id");
}

async function submitInvite(page, email, role) {
  await page.locator('[data-testid="invite-email-input"]').fill(email);
  await page.locator('[data-testid="invite-role-select"]').selectOption(role);
  await page.locator('[data-testid="send-invitation"]').click();
}

async function waitInviteSuccess(page, email, timeout = 10000) {
  await page.waitForFunction(
    (targetEmail) => {
      const node = document.querySelector('[data-testid="invite-success"]');
      return Boolean(node && (node.textContent ?? "").includes(targetEmail));
    },
    email,
    { timeout },
  );
}

async function acceptInvitationAndOpen(invitee, planId, invitationId, role) {
  await waitInvitationCount(invitee, 1);
  await invitee.locator('[data-testid="open-invitations"]').click();
  await invitee.waitForSelector('[data-testid="invitations-dialog"]');
  await invitee.locator(`[data-testid="invitation-accept-${invitationId}"]`).click();
  await invitee.waitForURL(`**/floor-plans/${planId}`);
  await invitee.waitForSelector('[data-testid="floor-plan-workspace"]');
  await invitee.waitForSelector('[data-testid="floor-canvas"]');
  await waitRealtime(invitee);
  assert.equal(
    await invitee.locator('[data-testid="floor-plan-workspace"]').getAttribute("data-access-role"),
    role,
    `accepted invite should open with role ${role}`,
  );
}

// ---------------------------------------------------------------------------
// Version history UI helpers
// ---------------------------------------------------------------------------
async function waitHistoryLoaded(page) {
  await page.waitForFunction(
    () => {
      const dialog = document.querySelector('[data-testid="version-history-dialog"]');
      if (!dialog) return false;
      if (dialog.querySelector('[data-testid="version-history-loading"]')) return false;
      if (dialog.querySelector('[data-testid="version-history-error"]')) return false;
      const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
      if (/Loading saved versions|Refreshing/i.test(countText)) return false;
      return Boolean(
        dialog.querySelector('[data-testid="version-list"]') ||
          dialog.querySelector('[data-testid="version-history-empty"]'),
      );
    },
    null,
    { timeout: 20000 },
  );
}

async function openHistory(page) {
  await page.locator('[data-testid="open-version-history"]').click();
  await page.waitForSelector('[data-testid="version-history-dialog"]');
  await waitHistoryLoaded(page);
}

async function closeHistory(page) {
  await page.locator('[data-testid="close-version-history"]').click();
  await page.waitForSelector('[data-testid="version-history-dialog"]', { state: "detached" });
}

async function waitPreviewLoaded(page) {
  await page.waitForSelector('[data-testid="version-preview-view"]');
  await page.waitForFunction(
    () => {
      const view = document.querySelector('[data-testid="version-preview-view"]');
      if (!view) return false;
      if (view.querySelector('[data-testid="version-preview-loading"]')) return false;
      if (view.querySelector('[data-testid="version-preview-error"]')) return true;
      return Boolean(
        view.querySelector('[data-testid="version-preview-canvas"] [data-testid="floor-canvas"]'),
      );
    },
    null,
    { timeout: 20000 },
  );
  assert.equal(
    await page.locator('[data-testid="version-preview-error"]').count(),
    0,
    "preview should load without an error state",
  );
}

async function openPreview(page, versionId) {
  await page.locator(`[data-testid="version-preview-${versionId}"]`).click();
  await waitPreviewLoaded(page);
}

async function backToHistory(page) {
  await page.locator('[data-testid="version-preview-back"]').click();
  await page.waitForSelector('[data-testid="version-preview-view"]', { state: "detached" });
  await page.waitForSelector('[data-testid="version-history-list-view"]');
  await waitHistoryLoaded(page);
}

async function searchHistoryForVersion(page, version) {
  const input = page.locator('[data-testid="version-search-input"]');
  await input.fill(version.name);
  await page.waitForFunction(
    ({ versionNumber, versionId }) => {
      const dialog = document.querySelector('[data-testid="version-history-dialog"]');
      if (!dialog) return false;
      const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
      const card = dialog.querySelector(`[data-testid="version-card-${versionNumber}"]`);
      const preview = dialog.querySelector(`[data-testid="version-preview-${versionId}"]`);
      return (
        Boolean(card) &&
        Boolean(preview) &&
        /matching/i.test(countText) &&
        !/Refreshing|Loading/i.test(countText)
      );
    },
    { versionNumber: version.versionNumber, versionId: version.id },
    { timeout: 12000 },
  );
}

async function saveVersionThroughUi(page, planId, { name, description = "" }) {
  await page.locator('[data-testid="open-save-version-form"]').click();
  await page.waitForSelector('[data-testid="version-save-form"]');
  await page.locator('[data-testid="version-name-input"]').fill(name);
  if (description) {
    await page.locator('[data-testid="version-description-input"]').fill(description);
  }
  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/floor-plans/${planId}/versions` &&
      response.request().method() === "POST",
    { timeout: 20000 },
  );
  await page.locator('[data-testid="version-save-submit"]').click();
  const response = await responsePromise;
  const body = await response.json().catch(() => null);
  assert.equal(response.status(), 201, `save version failed: ${JSON.stringify(body)}`);
  await page.waitForSelector('[data-testid="version-save-form"]', { state: "detached" });
  await page.waitForFunction(
    (expected) => {
      const flash = document.querySelector('[data-testid="version-flash-message"]');
      return Boolean(flash && (flash.textContent ?? "").includes(expected));
    },
    `Version ${body.version.versionNumber} saved.`,
    { timeout: 10000 },
  );
  await page.waitForSelector(`[data-testid="version-card-${body.version.versionNumber}"]`);
  return body;
}

async function startHeldPatch(page, planId, draftName, { inputTestId = "floor-plan-name-input" } = {}) {
  let resolveIntercepted;
  const intercepted = new Promise((resolve) => {
    resolveIntercepted = resolve;
  });
  let releaseHeld;
  const releasePromise = new Promise((resolve) => {
    releaseHeld = resolve;
  });
  const matcher = (url) => url.pathname === `/api/floor-plans/${planId}`;
  const handler = async (route) => {
    const request = route.request();
    if (request.method() !== "PATCH") return route.continue();
    resolveIntercepted(request.postDataJSON());
    await releasePromise;
    await route.continue();
  };
  await page.route(matcher, handler);
  const input = page.locator(`[data-testid="${inputTestId}"]`);
  await input.fill(draftName);
  await input.press("Enter");
  const payload = await intercepted;
  return {
    payload,
    matcher,
    handler,
    async releaseAndWait(status) {
      const responsePromise = page.waitForResponse(
        (response) =>
          new URL(response.url()).pathname === `/api/floor-plans/${planId}` &&
          response.request().method() === "PATCH" &&
          (response.request().postData() ?? "").includes(draftName),
        { timeout: 15000 },
      );
      releaseHeld();
      const response = await responsePromise;
      assert.equal(response.status(), status, `held PATCH should finish with ${status}`);
      await page.unroute(matcher, handler);
      await delay(250);
      return response;
    },
  };
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
(async () => {
  let browser;
  const contexts = [];
  const errorsByRole = {};
  const planIdRef = { value: null };
  const ownerPlanName = `Version History Studio ${suffix}`;

  async function makePage(role, contextOptions = {}) {
    const context = await browser.newContext({ viewport: DESKTOP, ...contextOptions });
    contexts.push(context);
    const page = await context.newPage();
    page.setDefaultTimeout(25000);
    errorsByRole[role] = track(page);
    return { context, page, errors: errorsByRole[role] };
  }

  try {
    browser = await chromium.launch({
      executablePath: CHROME,
      headless: true,
    });

    const ownerSession = await makePage("owner");
    const editorSession = await makePage("editor");
    const viewerSession = await makePage("viewer");
    const outsiderSession = await makePage("outsider");

    const owner = ownerSession.page;
    const editor = editorSession.page;
    const viewer = viewerSession.page;
    const outsider = outsiderSession.page;

    // -----------------------------------------------------------------------
    // 1. Accounts, plan creation and initial automatic snapshot
    // -----------------------------------------------------------------------
    const ownerUser = await registerAndEnter(owner, "owner");
    const editorUser = await registerAndEnter(editor, "editor");
    const viewerUser = await registerAndEnter(viewer, "viewer");
    const outsiderUser = await registerAndEnter(outsider, "outsider");
    pass(
      "registered four isolated browser accounts",
      `owner=${ownerUser.id.slice(-6)} editor=${editorUser.id.slice(-6)} viewer=${viewerUser.id.slice(-6)}`,
    );

    const planId = await createPlanThroughUi(owner, ownerPlanName);
    planIdRef.value = planId;
    await waitRealtime(owner);

    let versionsData = await apiVersions(owner, planId);
    assert.equal(versionsData.total, 1, "new plan starts with one automatic version");
    assert.equal(versionsData.versions[0].name, "Initial version");
    assert.equal(versionsData.versions[0].source, "automatic");
    assert.equal(versionsData.versions[0].kind, "milestone");
    assert.equal(versionsData.versions[0].revision, 0);

    await addRoomAndWait(owner, planId, {
      name: "Living",
      type: "living",
      width: 4,
      length: 3.5,
    });
    await waitRoomCount(owner, 1);
    const stateS1 = await apiPlan(owner, planId);
    const livingId = stateS1.floorPlan.rooms.find((room) => room.name === "Living")?.id;
    assert.ok(livingId, "Living room persisted");
    const revisionS1 = stateS1.floorPlan.revision;
    assert.ok(revisionS1 >= 1, "adding a room bumped the revision");
    versionsData = await apiVersions(owner, planId);
    assert.equal(
      versionsData.total,
      2,
      "structural change created one deduped post-change milestone (initial state was already v1)",
    );
    assert.ok(
      versionsData.versions.some(
        (version) => version.source === "automatic" && version.kind === "before-structural-change",
      ) === false,
      "pre-change state identical to v1 is deduplicated, not saved twice",
    );
    assert.ok(
      versionsData.versions.some(
        (version) => version.source === "automatic" && version.kind === "milestone" && version.revision === revisionS1,
      ),
      "post-change automatic milestone exists",
    );
    pass(
      "owner created plan, added Living room; initial + structural automatic snapshots recorded with dedupe",
      `plan ${planId}, revision ${revisionS1}`,
    );

    // -----------------------------------------------------------------------
    // 2. History dialog: loading, error/retry, metadata
    // -----------------------------------------------------------------------
    const historyListMatcher = (url) => url.pathname === `/api/floor-plans/${planId}/versions`;
    let releaseFirstList;
    const firstListGate = new Promise((resolve) => {
      releaseFirstList = resolve;
    });
    let markListRequested;
    const listRequested = new Promise((resolve) => {
      markListRequested = resolve;
    });
    const failFirstList = async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      markListRequested();
      await firstListGate;
      await route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({
          status: "error",
          code: "TEST_HISTORY_UNAVAILABLE",
          message: "Version history is temporarily unavailable.",
        }),
      });
    };
    await owner.route(historyListMatcher, failFirstList);
    await owner.locator('[data-testid="open-version-history"]').click();
    await owner.waitForSelector('[data-testid="version-history-dialog"]');
    await owner.waitForSelector('[data-testid="version-history-loading"]');
    await listRequested;
    releaseFirstList();
    await owner.waitForSelector('[data-testid="version-history-error"]');
    assert.match(
      norm(await owner.locator('[data-testid="version-history-error"]').innerText()),
      /Version history is temporarily unavailable/i,
    );
    await owner.unroute(historyListMatcher, failFirstList);
    clearErrors(errorsByRole.owner); // expected 500 from the error-state test

    // Hold the retry GET so the click's immediate state transition is verified
    // deterministically, before passing through to the real API.
    let releaseRetryList;
    const retryListGate = new Promise((resolve) => {
      releaseRetryList = resolve;
    });
    let markRetryListRequested;
    const retryListRequested = new Promise((resolve) => {
      markRetryListRequested = resolve;
    });
    const holdRetryList = async (route) => {
      if (route.request().method() !== "GET") return route.continue();
      markRetryListRequested();
      await retryListGate;
      await route.continue();
    };
    await owner.route(historyListMatcher, holdRetryList);

    const retryClickState = await owner.evaluate(async () => {
      document.querySelector('[data-testid="version-history-retry"]')?.click();
      // React flushes the click update in a microtask, before passive effects run.
      await Promise.resolve();
      const dialog = document.querySelector('[data-testid="version-history-dialog"]');
      return {
        errorVisible: Boolean(dialog?.querySelector('[data-testid="version-history-error"]')),
        loadingVisible: Boolean(dialog?.querySelector('[data-testid="version-history-loading"]')),
        cardCount: dialog?.querySelectorAll('[data-testid^="version-card-"]').length ?? -1,
      };
    });
    assert.equal(
      retryClickState.errorVisible,
      false,
      "retry immediately clears the stale history error panel",
    );
    assert.equal(retryClickState.loadingVisible, true, "retry immediately shows loading");
    assert.equal(retryClickState.cardCount, 0, "retry renders no cards before its request returns");

    await retryListRequested;
    const retryResponsePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/floor-plans/${planId}/versions` &&
        response.request().method() === "GET",
      { timeout: 15000 },
    );
    releaseRetryList();
    const retryResponse = await retryResponsePromise;
    assert.equal(retryResponse.status(), 200, "retry history request should succeed");
    const retryBody = await retryResponse.json();
    assert.equal(retryBody.total, 2, "retry response contains both persisted snapshots");
    await waitHistoryLoaded(owner);
    await owner.unroute(historyListMatcher, holdRetryList);

    const initialCards = await owner.locator('[data-testid^="version-card-"]').count();
    assert.equal(initialCards, 2, "history dialog lists two snapshots after retry");
    const card1Text = norm(
      await owner.locator('[data-testid="version-card-1"]').innerText(),
    );
    assert.match(card1Text, /Initial version/i);
    assert.match(card1Text, /Automatic/i);
    assert.match(card1Text, /Milestone/i);
    assert.match(card1Text, new RegExp(`by ${escapeRegExp(NAMES.owner)}`, "i"));
    assert.match(card1Text, /Owner/i);
    assert.match(card1Text, /revision\s+0/i);
    const latestAuto = versionsData.versions.find((version) => version.isLatest);
    const latestCardText = norm(
      await owner.locator(`[data-testid="version-card-${latestAuto.versionNumber}"]`).innerText(),
    );
    assert.match(latestCardText, /Layout milestone/i);
    assert.match(latestCardText, /Latest/i);
    assert.equal(
      await owner.locator(`[data-testid="version-latest-${latestAuto.versionNumber}"]`).count(),
      1,
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-retention-note"]').innerText()),
      /Retention:\s*up to 20 automatic\s*·\s*50 total/i,
    );
    pass("history dialog shows loading, error/retry, metadata, automatic source and retention policy");
    await closeHistory(owner);

    // A distinct non-structural state makes the manual snapshot differ from the latest automatic one.
    const budgetInitial = await commitBudget(owner, planId, 120000);
    const revisionForM1 = budgetInitial.floorPlan.revision;
    assert.equal(revisionForM1, revisionS1 + 1);

    // -----------------------------------------------------------------------
    // 3. Manual Save Version: validation, success, duplicate handling
    // -----------------------------------------------------------------------
    await openHistory(owner);
    await owner.locator('[data-testid="open-save-version-form"]').click();
    await owner.waitForSelector('[data-testid="version-save-form"]');
    await owner.locator('[data-testid="version-save-submit"]').click();
    await owner.waitForSelector('[data-testid="version-name-error"]');
    assert.match(
      norm(await owner.locator('[data-testid="version-name-error"]').innerText()),
      /Enter a name for this version/i,
    );
    await owner.locator('[data-testid="version-save-cancel"]').click();
    await owner.waitForSelector('[data-testid="version-save-form"]', { state: "detached" });

    const manualSave = await saveVersionThroughUi(owner, planId, {
      name: "Living room checkpoint",
      description: "First layout with sofa ready for review",
    });
    const manualM1 = manualSave.version;
    assert.equal(manualM1.versionNumber, latestAuto.versionNumber + 1);
    assert.equal(manualM1.source, "manual");
    assert.equal(manualM1.kind, "manual");
    assert.equal(manualM1.revision, revisionForM1);
    assert.equal(manualM1.createdBy.name, NAMES.owner);
    assert.equal(manualM1.createdBy.role, "owner");
    const m1CardText = norm(
      await owner.locator(`[data-testid="version-card-${manualM1.versionNumber}"]`).innerText(),
    );
    assert.match(m1CardText, /Living room checkpoint/i);
    assert.match(m1CardText, /First layout with sofa ready for review/i);
    assert.match(m1CardText, /Manual/i);
    assert.match(m1CardText, new RegExp(`by ${escapeRegExp(NAMES.owner)}`, "i"));
    assert.match(m1CardText, /1 rooms/i);
    assert.match(m1CardText, /Estimate/i);

    // Duplicate state through the UI -> 409 DUPLICATE_VERSION with existing preview.
    await owner.locator('[data-testid="open-save-version-form"]').click();
    await owner.waitForSelector('[data-testid="version-save-form"]');
    await owner.locator('[data-testid="version-name-input"]').fill("Duplicate checkpoint");
    const duplicateResponsePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/floor-plans/${planId}/versions` &&
        response.request().method() === "POST",
      { timeout: 15000 },
    );
    await owner.locator('[data-testid="version-save-submit"]').click();
    const duplicateResponse = await duplicateResponsePromise;
    assert.equal(duplicateResponse.status(), 409);
    const duplicateBody = await duplicateResponse.json();
    assert.equal(duplicateBody.code, "DUPLICATE_VERSION");
    await owner.waitForSelector('[data-testid="version-duplicate"]');
    const duplicateText = norm(await owner.locator('[data-testid="version-duplicate"]').innerText());
    assert.match(
      duplicateText,
      new RegExp(`v${manualM1.versionNumber}\\s*—\\s*Living room checkpoint`, "i"),
    );
    assert.match(duplicateText, /No duplicate snapshot was created/i);
    await owner.locator('[data-testid="version-duplicate-preview"]').click();
    await waitPreviewLoaded(owner);
    assert.equal(
      norm(await owner.locator('[data-testid="version-preview-number"]').innerText()),
      `v${manualM1.versionNumber}`,
    );
    await backToHistory(owner);
    await owner.locator('[data-testid="version-save-cancel"]').click();
    await owner.waitForSelector('[data-testid="version-save-form"]', { state: "detached" });
    clearErrors(errorsByRole.owner); // expected 409 resource log
    pass("manual Save Version validates name, captures persisted state/actor and handles duplicates");

    // -----------------------------------------------------------------------
    // 4. Historical preview: read-only, complete info, zero mutation
    // -----------------------------------------------------------------------
    const beforePreview = await apiPlan(owner, planId);
    await openPreview(owner, manualM1.id);
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-banner"]').innerText()),
      /Historical preview/i,
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-banner"]').innerText()),
      /Read-only/i,
    );
    assert.equal(
      norm(await owner.locator('[data-testid="version-preview-number"]').innerText()),
      `v${manualM1.versionNumber}`,
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-source"]').innerText()),
      /^Manual$/i,
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-match"]').innerText()),
      /Matches current plan/i,
    );
    assert.equal(
      await owner
        .locator('[data-testid="version-preview-canvas"] [data-testid="floor-canvas"]')
        .getAttribute("data-read-only"),
      "true",
      "preview canvas is read-only",
    );
    assert.ok(
      (await owner.locator(`[data-testid="version-preview-room-${livingId}"]`).count()) === 1,
      "preview lists the saved Living room",
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-rooms"]').innerText()),
      /Living/i,
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-rooms"]').innerText()),
      /Floor:\s*Engineered Oak/i,
    );
    const previewEstimateText = norm(
      await owner.locator('[data-testid="version-preview-estimate"]').innerText(),
    );
    assert.ok(previewEstimateText.length > 0 && /₹|INR/.test(previewEstimateText), "historical cost estimate shown");
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-stat-rooms"]').innerText()),
      /Rooms\s*1/i,
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-stat-openings"]').innerText()),
      /Openings\s*0/i,
    );
    const afterPreview = await apiPlan(owner, planId);
    assert.deepEqual(
      afterPreview.floorPlan,
      beforePreview.floorPlan,
      "preview must not mutate the active floor plan",
    );
    await backToHistory(owner);
    await closeHistory(owner);
    assert.equal(await owner.locator('[data-testid="floor-canvas"]').getAttribute("data-room-count"), "1");
    pass("preview shows read-only historical layout, finishes and cost estimate without mutation");

    // -----------------------------------------------------------------------
    // 5. Non-structural changes, M2, Study structural auto snapshots
    // -----------------------------------------------------------------------
    const budgetSaved1 = await commitBudget(owner, planId, 250000);
    assert.equal(budgetSaved1.floorPlan.revision, revisionForM1 + 1);
    versionsData = await apiVersions(owner, planId);
    assert.equal(
      versionsData.total,
      manualM1.versionNumber,
      "non-structural budget change creates no automatic version",
    );

    await openHistory(owner);
    const m2Save = await saveVersionThroughUi(owner, planId, {
      name: "Budget review checkpoint",
      description: "Budget set to 250000",
    });
    const manualM2 = m2Save.version;
    assert.equal(manualM2.versionNumber, manualM1.versionNumber + 1);
    assert.equal(manualM2.source, "manual");
    await closeHistory(owner);

    const budgetSavedMid = await commitBudget(owner, planId, 260000);
    const revisionMid = budgetSavedMid.floorPlan.revision;
    versionsData = await apiVersions(owner, planId);
    assert.equal(versionsData.total, manualM2.versionNumber);

    const studySave = await addRoomAndWait(owner, planId, {
      name: "Study",
      type: "office",
      width: 3,
      length: 2.5,
    });
    await waitRoomCount(owner, 2);
    const stateS3 = await apiPlan(owner, planId);
    const studyId = stateS3.floorPlan.rooms.find((room) => room.name === "Study")?.id;
    assert.ok(studyId, "Study room persisted");
    const revisionS3 = studySave.floorPlan.revision;
    assert.equal(revisionS3, revisionMid + 1);
    versionsData = await apiVersions(owner, planId);
    assert.equal(
      versionsData.total,
      manualM2.versionNumber + 2,
      "adding Study created new pre-change and post-change automatic snapshots",
    );
    assert.equal(versionsData.versions[0].kind, "milestone");
    assert.equal(versionsData.versions[0].revision, revisionS3);
    assert.equal(versionsData.versions[0].createdBy.name, NAMES.owner);
    assert.equal(versionsData.versions[1].kind, "before-structural-change");
    assert.equal(versionsData.versions[1].revision, revisionMid);
    assert.equal(versionsData.versions[1].source, "automatic");
    assert.match(versionsData.versions[1].name, /Before structural changes/i);
    await owner.locator('[data-testid="panel-tab-rooms"]').click();
    await owner.waitForSelector(`[data-testid="room-row-${studyId}"]`);
    pass(
      "non-structural budget edits made no snapshots; structural Study add created pre/post milestones",
    );

    const budgetSaved2 = await commitBudget(owner, planId, 310000);
    const revisionS4 = budgetSaved2.floorPlan.revision;
    assert.equal(revisionS4, revisionS3 + 1);
    versionsData = await apiVersions(owner, planId);
    assert.equal(
      versionsData.total,
      manualM2.versionNumber + 2,
      "second budget change creates no automatic version",
    );
    const totalAfterEditorCheckpointBase = versionsData.total;

    // -----------------------------------------------------------------------
    // 6. Invite Editor and Viewer; collaboration/presence regression
    // -----------------------------------------------------------------------
    await owner.locator('[data-testid="panel-tab-rooms"]').click();
    await openShareDialog(owner, owner.locator('[data-testid="open-share-dialog"]'));
    await submitInvite(owner, EMAILS.editor, "editor");
    await waitInviteSuccess(owner, EMAILS.editor);
    await waitPendingInvitation(owner, EMAILS.editor);
    const editorInvitationId = await pendingInvitationId(owner, EMAILS.editor);
    assert.ok(editorInvitationId, "editor invitation id");
    await acceptInvitationAndOpen(editor, planId, editorInvitationId, "editor");

    await submitInvite(owner, EMAILS.viewer, "viewer");
    await waitInviteSuccess(owner, EMAILS.viewer);
    await waitPendingInvitation(owner, EMAILS.viewer);
    const viewerInvitationId = await pendingInvitationId(owner, EMAILS.viewer);
    assert.ok(viewerInvitationId, "viewer invitation id");
    await acceptInvitationAndOpen(viewer, planId, viewerInvitationId, "viewer");

    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${editorUser.id}"][data-role="editor"]`,
    );
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${viewerUser.id}"][data-role="viewer"]`,
    );
    await closeShareDialog(owner);
    await waitPresence(owner, editorUser.id, "viewing");
    await waitPresence(owner, viewerUser.id, "viewing");
    assert.match(
      norm(await viewer.locator('[data-testid="floor-canvas"]').getAttribute("data-room-count")),
      /^2$/,
    );
    pass("owner invited Editor and Viewer through ShareDialog; invites accepted live with presence");

    // Collaborator 3D + Cost Planner regression check for the viewer.
    await viewer.locator('[data-testid="view-mode-3d-floor"]').click();
    await viewer.waitForSelector('[data-testid="floor-3d-view"][data-ready="true"]', {
      timeout: 45000,
    });
    await viewer.locator('[data-testid="view-mode-2d"]').click();
    await viewer.waitForSelector('[data-testid="floor-canvas"]');
    await viewer.locator('[data-testid="panel-tab-cost"]').click();
    await viewer.waitForSelector('[data-testid="cost-total"]', { timeout: 20000 });
    await viewer.locator('[data-testid="cost-view-only-note"]').waitFor();
    assert.equal(
      await viewer.locator('[data-testid="cost-budget-total"]').isDisabled(),
      true,
      "viewer cost planner remains read-only",
    );
    pass("regression: viewer whole-floor 3D preview and read-only Cost Planner still work");

    // -----------------------------------------------------------------------
    // 7. Viewer read-only history/preview + backend permission checks
    // -----------------------------------------------------------------------
    const beforeViewerPreview = await apiPlan(viewer, planId);
    await openHistory(viewer);
    assert.equal(await viewer.locator('[data-testid="open-save-version-form"]').count(), 0);
    assert.equal(await viewer.locator('[data-testid^="version-delete-"]').count(), 0);
    assert.match(
      norm(await viewer.locator('[data-testid="version-viewer-note"]').innerText()),
      /Viewer access: you can preview saved versions/i,
    );
    await openPreview(viewer, manualM1.id);
    assert.match(
      norm(await viewer.locator('[data-testid="version-preview-match"]').innerText()),
      /Differs from current plan/i,
    );
    assert.equal(await viewer.locator('[data-testid="version-restore-panel"]').count(), 0);
    assert.equal(await viewer.locator('[data-testid="version-restore-open"]').count(), 0);
    assert.match(
      norm(await viewer.locator('[data-testid="version-preview-viewer-note"]').innerText()),
      /Viewer access: you can preview saved versions\. Restoring requires Owner or Editor access/i,
    );
    await backToHistory(viewer);
    await closeHistory(viewer);
    const afterViewerPreview = await apiPlan(viewer, planId);
    assert.deepEqual(
      afterViewerPreview.floorPlan,
      beforeViewerPreview.floorPlan,
      "viewer preview must not mutate the plan",
    );

    const viewerCreate = await apiCreateVersion(viewer, planId, { name: "Viewer attempt" });
    assert.equal(viewerCreate.status, 403);
    assert.equal(viewerCreate.body.code, "INSUFFICIENT_ROLE");
    const outsiderVersions = await outsider.evaluate(async (id) => {
      const response = await fetch(`/api/floor-plans/${id}/versions`, {
        credentials: "include",
      });
      return { status: response.status, body: await response.json().catch(() => null) };
    }, planId);
    assert.equal(outsiderVersions.status, 404);
    clearErrors(errorsByRole.viewer); // expected 403 resource log
    clearErrors(errorsByRole.outsider); // expected 404 resource log
    pass("viewer can only browse/preview history; viewer write and outsider access are rejected");

    // -----------------------------------------------------------------------
    // 8. Editor can save a version; editor actor is recorded correctly
    // -----------------------------------------------------------------------
    await openHistory(editor);
    assert.equal(await editor.locator('[data-testid="open-save-version-form"]').count(), 1);
    assert.equal(await editor.locator('[data-testid="version-viewer-note"]').count(), 0);
    const editorSave = await saveVersionThroughUi(editor, planId, {
      name: "Editor checkpoint",
      description: "Saved by editor before restore tests",
    });
    const editorVersion = editorSave.version;
    assert.equal(editorVersion.versionNumber, totalAfterEditorCheckpointBase + 1);
    assert.equal(editorVersion.source, "manual");
    assert.equal(editorVersion.createdBy.name, NAMES.editor);
    assert.equal(editorVersion.createdBy.role, "editor");
    assert.equal(editorVersion.revision, revisionS4);
    assert.match(
      norm(await editor.locator(`[data-testid="version-card-${editorVersion.versionNumber}"]`).innerText()),
      /by\s+Emery Editor\s*·\s*Editor/i,
    );
    await closeHistory(editor);
    const totalBeforeConflict = (await apiVersions(owner, planId)).total;
    assert.equal(totalBeforeConflict, totalAfterEditorCheckpointBase + 1);
    pass("Editor saved a manual version with actual actor name and role recorded", `v${editorVersion.versionNumber}`);

    // -----------------------------------------------------------------------
    // 9. Restore revision conflict UI with unsaved owner draft
    // -----------------------------------------------------------------------
    const statePreConflict = await apiPlan(owner, planId);
    assert.equal(statePreConflict.floorPlan.revision, revisionS4);
    const ownerHold = await startHeldPatch(owner, planId, "Owner Pending Rename");
    assert.equal(ownerHold.payload.expectedRevision, revisionS4);
    await owner.waitForFunction(
      () =>
        ["dirty", "saving"].includes(
          document.querySelector('[data-testid="save-status"]')?.getAttribute("data-status") ?? "",
        ),
      null,
      { timeout: 10000 },
    );

    await openHistory(owner);
    await owner.locator('[data-testid="open-save-version-form"]').click();
    await owner.waitForSelector('[data-testid="version-unsaved-warning"]');
    assert.match(
      norm(await owner.locator('[data-testid="version-unsaved-warning"]').innerText()),
      /unsaved edits on this page/i,
    );
    await owner.locator('[data-testid="version-save-cancel"]').click();
    await owner.waitForSelector('[data-testid="version-save-form"]', { state: "detached" });

    await openPreview(owner, manualM1.id);
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-match"]').innerText()),
      /Differs from current plan/i,
    );
    await owner.locator('[data-testid="version-restore-open"]').click();
    await owner.waitForSelector('[data-testid="version-restore-confirm"]');
    assert.match(
      norm(await owner.locator('[data-testid="version-restore-confirm"]').innerText()),
      /unsaved edits on this page\. They will be discarded/i,
    );

    // Newer server revision arrives while owner's restore confirmation is open.
    const conflictPatch = await apiPatch(editor, planId, {
      expectedRevision: revisionS4,
      budget: { total: 333000 },
    });
    assert.equal(conflictPatch.status, 200, JSON.stringify(conflictPatch.body));
    const revisionConflictNewer = conflictPatch.body.floorPlan.revision;
    assert.equal(revisionConflictNewer, revisionS4 + 1);
    await owner.waitForSelector('[data-testid="remote-update-banner"][data-cause="remote-edit"]');

    const restoreConflictPromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/floor-plans/${planId}/versions/${manualM1.id}/restore` &&
        response.request().method() === "POST",
      { timeout: 15000 },
    );
    await owner.locator('[data-testid="version-restore-confirm-button"]').click();
    const restoreConflictResponse = await restoreConflictPromise;
    assert.equal(restoreConflictResponse.status(), 409);
    const restoreConflictBody = await restoreConflictResponse.json();
    assert.equal(restoreConflictBody.code, "REVISION_CONFLICT");
    await owner.waitForSelector('[data-testid="version-restore-error"]');
    const restoreConflictText = norm(
      await owner.locator('[data-testid="version-restore-error"]').innerText(),
    );
    assert.match(restoreConflictText, /Restore blocked\s*—\s*newer changes exist/i);
    assert.match(restoreConflictText, /updated by someone else/i);
    assert.match(restoreConflictText, new RegExp(`Latest server revision: r${revisionConflictNewer}`, "i"));
    assert.equal(
      await owner.locator('[data-testid="version-restore-reload-latest"]').count(),
      1,
    );
    assert.equal(await owner.locator('[data-testid="version-restore-refresh"]').count(), 1);

    const stateAfterConflictPatch = await apiPlan(owner, planId);
    assert.equal(stateAfterConflictPatch.floorPlan.revision, revisionConflictNewer);
    assert.equal(stateAfterConflictPatch.floorPlan.budget.total, 333000);
    assert.equal(stateAfterConflictPatch.floorPlan.rooms.length, 2);
    const versionsAfterConflict = await apiVersions(owner, planId);
    assert.equal(versionsAfterConflict.total, totalBeforeConflict, "conflict created no recovery snapshot");
    clearErrors(errorsByRole.owner); // expected 409 resource logs plus prior expected failure
    clearErrors(errorsByRole.editor);

    await owner.locator('[data-testid="version-restore-reload-latest"]').click();
    await owner.waitForSelector('[data-testid="version-history-dialog"]', { state: "detached" });
    await waitInputValue(owner.locator('[data-testid="floor-plan-name-input"]'), ownerPlanName);
    await waitWorkspaceSaved(owner);
    const heldOwnerResponse = await ownerHold.releaseAndWait(409);
    assert.equal(heldOwnerResponse.status(), 409);
    clearErrors(errorsByRole.owner); // expected stale PATCH 409
    assert.equal(await owner.locator('[data-testid="conflict-banner"]').count(), 0);
    assert.equal(await owner.locator('[data-testid="remote-update-banner"]').count(), 0);
    assert.equal(
      await owner.locator('[data-testid="floor-plan-name-input"]').inputValue(),
      ownerPlanName,
      "reloading latest after conflict discarded the stale local name draft",
    );
    pass("restore conflict blocks overwrite, shows newer revision UI, reloads latest safely");

    // -----------------------------------------------------------------------
    // 10. Actual restore: recovery snapshot, clean refresh, dirty protection
    // -----------------------------------------------------------------------
    const editorHold = await startHeldPatch(editor, planId, "Editor Unsaved Draft");
    await editor.waitForFunction(
      () =>
        ["dirty", "saving"].includes(
          document.querySelector('[data-testid="save-status"]')?.getAttribute("data-status") ?? "",
        ),
      null,
      { timeout: 10000 },
    );

    const versionsBeforeRestore = await apiVersions(owner, planId);
    const recoveryExpectedNumber = versionsBeforeRestore.latestVersionNumber + 1;
    const revisionBeforeRestore = revisionConflictNewer;
    await openHistory(owner);
    await openPreview(owner, manualM1.id);
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-stat-rooms"]').innerText()),
      /Rooms\s*1/i,
    );
    assert.equal(await owner.locator(`[data-testid="version-preview-room-${studyId}"]`).count(), 0);
    await owner.locator('[data-testid="version-restore-open"]').click();
    await owner.waitForSelector('[data-testid="version-restore-confirm"]');
    const restoreResponsePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/floor-plans/${planId}/versions/${manualM1.id}/restore` &&
        response.request().method() === "POST",
      { timeout: 20000 },
    );
    await owner.locator('[data-testid="version-restore-confirm-button"]').click();
    const restoreResponse = await restoreResponsePromise;
    const restoreBody = await restoreResponse.json();
    assert.equal(restoreResponse.status(), 200, JSON.stringify(restoreBody));
    assert.equal(restoreBody.restoredVersion.versionNumber, manualM1.versionNumber);
    assert.equal(restoreBody.recoveryVersion.versionNumber, recoveryExpectedNumber);
    assert.equal(restoreBody.recoverySnapshotCreated, true);
    assert.equal(restoreBody.revision, revisionBeforeRestore + 1);
    assert.equal(restoreBody.floorPlan.revision, revisionBeforeRestore + 1);
    assert.equal(restoreBody.floorPlan.rooms.length, 1);
    assert.equal(restoreBody.floorPlan.rooms[0].id, livingId);
    assert.equal(restoreBody.unavailableCustomModels, 0);
    await owner.waitForSelector('[data-testid="version-history-dialog"]', { state: "detached" });
    await waitRoomCount(owner, 1);
    await owner.waitForFunction(
      ({ expectedVersion, expectedRecovery }) => {
        const text = document.querySelector('[data-testid="workspace-notice"]')?.textContent ?? "";
        return (
          text.includes(`Version ${expectedVersion} restored.`) &&
          text.includes(`preserved as version ${expectedRecovery}.`)
        );
      },
      { expectedVersion: manualM1.versionNumber, expectedRecovery: recoveryExpectedNumber },
      { timeout: 10000 },
    );
    assert.equal(await owner.locator('[data-testid="save-status"]').getAttribute("data-status"), "saved");

    // Clean viewer is refreshed live and notified.
    await waitRoomCount(viewer, 1);
    await viewer.waitForFunction(
      ({ restoredBy, expectedVersion, expectedRecovery }) => {
        const text = document.querySelector('[data-testid="workspace-notice"]')?.textContent ?? "";
        return (
          text.includes(`${restoredBy} restored version ${expectedVersion}.`) &&
          text.includes(`Previous state preserved as version ${expectedRecovery}.`)
        );
      },
      {
        restoredBy: NAMES.owner,
        expectedVersion: manualM1.versionNumber,
        expectedRecovery: recoveryExpectedNumber,
      },
      { timeout: 10000 },
    );
    assert.equal(
      await viewer.locator('[data-testid="remote-update-banner"]').count(),
      0,
      "clean viewer must not get a dirty warning",
    );
    await viewer.locator('[data-testid="panel-tab-rooms"]').click();
    await viewer.waitForSelector(`[data-testid="room-row-${livingId}"]`);
    assert.equal(await viewer.locator(`[data-testid="room-row-${studyId}"]`).count(), 0);

    // Dirty editor is warned and its local input is preserved.
    await editor.waitForSelector('[data-testid="remote-update-banner"][data-cause="restored"]');
    const dirtyBannerText = norm(
      await editor.locator('[data-testid="remote-update-banner"]').innerText(),
    );
    assert.match(
      dirtyBannerText,
      new RegExp(
        `${escapeRegExp(NAMES.owner)} restored version ${manualM1.versionNumber} while you had unsaved edits\\.`,
        "i",
      ),
    );
    assert.match(dirtyBannerText, /unsaved local edits weren't overwritten/i);
    assert.match(dirtyBannerText, /Reload the latest version to sync/i);
    assert.equal(
      await editor.locator('[data-testid="floor-plan-name-input"]').inputValue(),
      "Editor Unsaved Draft",
      "restore event must not overwrite a dirty local draft",
    );
    assert.equal(
      await editor.locator('[data-testid="floor-canvas"]').getAttribute("data-room-count"),
      "2",
      "dirty editor keeps its local plan until it chooses to reload",
    );
    await editor.waitForFunction(
      ({ expectedVersion }) => {
        const text = document.querySelector('[data-testid="workspace-notice"]')?.textContent ?? "";
        return (
          text.includes(`restored version ${expectedVersion}.`) &&
          text.includes("Reload the latest version to sync.")
        );
      },
      { expectedVersion: manualM1.versionNumber },
      { timeout: 10000 },
    );
    const stateDuringDirty = await apiPlan(owner, planId);
    assert.equal(stateDuringDirty.floorPlan.rooms.length, 1);
    assert.equal(stateDuringDirty.floorPlan.rooms[0].id, livingId);

    await editor.locator('[data-testid="remote-update-reload"]').click();
    await editor.waitForSelector('[data-testid="remote-update-banner"]', { state: "detached" });
    await waitInputValue(editor.locator('[data-testid="floor-plan-name-input"]'), ownerPlanName);
    await waitRoomCount(editor, 1);
    await waitWorkspaceSaved(editor);
    const heldEditorResponse = await editorHold.releaseAndWait(409);
    assert.equal(heldEditorResponse.status(), 409);
    clearErrors(errorsByRole.editor); // expected stale PATCH 409
    assert.equal(await editor.locator('[data-testid="conflict-banner"]').count(), 0);
    assert.equal(await editor.locator('[data-testid="remote-update-banner"]').count(), 0);
    assert.equal(
      await editor.locator('[data-testid="floor-plan-name-input"]').inputValue(),
      ownerPlanName,
    );
    pass(
      "restore creates recovery snapshot, increments revision, refreshes clean clients and protects dirty drafts",
      `revision ${revisionBeforeRestore} -> ${restoreBody.revision}, recovery v${recoveryExpectedNumber}`,
    );

    // -----------------------------------------------------------------------
    // 11. Recovery snapshot preview + delete confirmation & protections
    // -----------------------------------------------------------------------
    await openHistory(owner);
    const recoveryCardText = norm(
      await owner
        .locator(`[data-testid="version-card-${recoveryExpectedNumber}"]`)
        .innerText(),
    );
    assert.match(
      recoveryCardText,
      new RegExp(`Recovery before restoring v${manualM1.versionNumber}`, "i"),
    );
    assert.match(recoveryCardText, /Automatic/i);
    assert.match(recoveryCardText, /Recovery/i);
    assert.match(recoveryCardText, /Latest/i);
    assert.equal(
      await owner.locator(`[data-testid="version-card-${manualM1.versionNumber}"]`).count(),
      1,
      "restored-from version remains in history",
    );
    assert.equal(
      await owner.locator(`[data-testid="version-delete-${restoreBody.recoveryVersion.id}"]`).count(),
      0,
      "latest version exposes no delete action",
    );
    await openPreview(owner, restoreBody.recoveryVersion.id);
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-match"]').innerText()),
      /Differs from current plan/i,
      "recovery snapshot preview shows the pre-restore state rather than current plan",
    );
    assert.equal(
      await owner.locator(`[data-testid="version-preview-room-${studyId}"]`).count(),
      1,
      "recovery snapshot retains the pre-restore Study room",
    );
    assert.match(
      norm(await owner.locator('[data-testid="version-preview-source"]').innerText()),
      /Automatic/i,
    );
    await backToHistory(owner);

    const versionsForDelete = await apiVersions(owner, planId);
    const deletable = versionsForDelete.versions.find(
      (version) =>
        version.source === "automatic" &&
        version.kind === "before-structural-change" &&
        !version.isLatest &&
        version.id !== manualM1.id &&
        version.id !== manualM2.id,
    );
    assert.ok(deletable, "a non-protected automatic version exists for deletion");
    await owner.locator(`[data-testid="version-delete-${deletable.id}"]`).click();
    await owner.waitForSelector(`[data-testid="version-delete-confirm-${deletable.id}"]`);
    assert.match(
      norm(await owner.locator(`[data-testid="version-delete-confirm-${deletable.id}"]`).innerText()),
      /can['’]t be recovered/i,
    );
    await owner.locator(`[data-testid="version-delete-cancel-${deletable.id}"]`).click();
    await owner.waitForSelector(`[data-testid="version-delete-confirm-${deletable.id}"]`, {
      state: "detached",
    });
    assert.equal(await owner.locator(`[data-testid="version-card-${deletable.versionNumber}"]`).count(), 1);

    await owner.locator(`[data-testid="version-delete-${deletable.id}"]`).click();
    const deleteResponsePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/floor-plans/${planId}/versions/${deletable.id}` &&
        response.request().method() === "DELETE",
      { timeout: 15000 },
    );
    await owner.locator(`[data-testid="version-delete-confirm-button-${deletable.id}"]`).click();
    const deleteResponse = await deleteResponsePromise;
    assert.equal(deleteResponse.status(), 200);
    await owner.waitForSelector(`[data-testid="version-card-${deletable.versionNumber}"]`, {
      state: "detached",
    });
    await owner.waitForFunction(() => {
      const flash = document.querySelector('[data-testid="version-flash-message"]');
      return Boolean(flash && /Version deleted\./i.test(flash.textContent ?? ""));
    });
    const versionsAfterDelete = await apiVersions(owner, planId);
    assert.ok(
      !versionsAfterDelete.versions.some((version) => version.id === deletable.id),
      "deleted version is gone from API history",
    );

    // Current-state version is protected by the backend (UI surfaces the error).
    await owner.locator(`[data-testid="version-delete-${manualM1.id}"]`).click();
    await owner.waitForSelector(`[data-testid="version-delete-confirm-${manualM1.id}"]`);
    const protectResponsePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/floor-plans/${planId}/versions/${manualM1.id}` &&
        response.request().method() === "DELETE",
      { timeout: 15000 },
    );
    await owner.locator(`[data-testid="version-delete-confirm-button-${manualM1.id}"]`).click();
    const protectResponse = await protectResponsePromise;
    assert.equal(protectResponse.status(), 409);
    const protectBody = await protectResponse.json();
    assert.equal(protectBody.code, "VERSION_PROTECTED");
    await owner.waitForSelector('[data-testid="version-delete-error"]');
    assert.match(
      norm(await owner.locator('[data-testid="version-delete-error"]').innerText()),
      /matches the current floor plan state and can't be deleted/i,
    );
    assert.equal(
      await owner.locator(`[data-testid="version-card-${manualM1.versionNumber}"]`).count(),
      1,
      "protected current-state version remains listed",
    );
    clearErrors(errorsByRole.owner); // expected 409 resource log
    await closeHistory(owner);
    pass("recovery snapshot previews correctly; delete confirms, removes old version and protects current/latest");

    // -----------------------------------------------------------------------
    // 12. Pagination, search/filter and filtered empty state
    // -----------------------------------------------------------------------
    const bulk = await bulkCreateManualVersions(owner, planId, 22);
    assert.equal(bulk.created.length, 22);
    const lastCheckpoint = bulk.created[bulk.created.length - 1];
    await delay(350);
    const afterBulkList = await apiVersions(owner, planId);
    const totalAfterBulk = afterBulkList.total;
    assert.ok(totalAfterBulk > 20, `expected >20 versions for pagination, got ${totalAfterBulk}`);
    assert.equal(afterBulkList.latestVersionNumber, lastCheckpoint.versionNumber);

    await openHistory(owner);
    let renderedCards = await owner.locator('[data-testid^="version-card-"]').count();
    assert.equal(renderedCards, 20, "first page renders 20 version cards");
    assert.equal(await owner.locator('[data-testid="version-load-more"]').count(), 1);
    assert.match(
      norm(await owner.locator('[data-testid="version-count"]').innerText()),
      new RegExp(`^${totalAfterBulk} saved versions`),
    );
    const latestCheckpointCard = owner.locator(
      `[data-testid="version-card-${lastCheckpoint.versionNumber}"]`,
    );
    await latestCheckpointCard.waitFor();
    assert.match(norm(await latestCheckpointCard.innerText()), /Checkpoint 22/);
    assert.match(norm(await latestCheckpointCard.innerText()), /Manual/i);
    assert.equal(
      await owner.locator(`[data-testid="version-latest-${lastCheckpoint.versionNumber}"]`).count(),
      1,
    );
    await owner.locator('[data-testid="version-load-more"]').click();
    await owner.waitForFunction(
      (expected) => {
        const dialog = document.querySelector('[data-testid="version-history-dialog"]');
        if (!dialog) return false;
        const cards = dialog.querySelectorAll('[data-testid^="version-card-"]').length;
        const more = dialog.querySelector('[data-testid="version-load-more"]');
        const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
        return cards === expected && !more && !/Loading older|Refreshing/i.test(countText);
      },
      totalAfterBulk,
      { timeout: 15000 },
    );
    assert.equal(
      await owner.locator(`[data-testid="version-card-${manualM1.versionNumber}"]`).count(),
      1,
      "older versions loaded via Load older versions",
    );

    // Search: matching query then clear.
    const searchInput = owner.locator('[data-testid="version-search-input"]');
    await searchInput.fill("Checkpoint 22");
    await owner.waitForFunction(
      (expectedTotal) => {
        const dialog = document.querySelector('[data-testid="version-history-dialog"]');
        if (!dialog) return false;
        const cards = dialog.querySelectorAll('[data-testid^="version-card-"]');
        const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
        return (
          cards.length === 1 &&
          /1 saved version matching/i.test(countText) &&
          countText.includes("Checkpoint 22")
        );
      },
      totalAfterBulk,
      { timeout: 10000 },
    );
    assert.equal(await owner.locator('[data-testid="version-load-more"]').count(), 0);
    await owner.locator('[data-testid="version-search-clear"]').click();
    await owner.waitForFunction(
      (message) => {
        const input = document.querySelector('[data-testid="version-search-input"]');
        return Boolean(input) && input.value === "";
      },
      null,
      { timeout: 5000 },
    );
    await owner.waitForFunction(
      () => {
        const dialog = document.querySelector('[data-testid="version-history-dialog"]');
        if (!dialog) return false;
        const cards = dialog.querySelectorAll('[data-testid^="version-card-"]').length;
        const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
        return (
          cards === 20 &&
          !/Refreshing|Loading/i.test(countText) &&
          Boolean(dialog.querySelector('[data-testid="version-load-more"]'))
        );
      },
      null,
      { timeout: 10000 },
    );

    // Search with no matches -> filtered empty state.
    await searchInput.fill("NoSuchVersion-xyz");
    await owner.waitForSelector('[data-testid="version-history-empty"]');
    assert.match(
      norm(await owner.locator('[data-testid="version-history-empty"]').innerText()),
      /No versions match these filters/i,
    );
    await owner.locator('[data-testid="version-empty-clear"]').click();
    await owner.waitForFunction(
      () => {
        const dialog = document.querySelector('[data-testid="version-history-dialog"]');
        if (!dialog) return false;
        const input = dialog.querySelector('[data-testid="version-search-input"]');
        const cards = dialog.querySelectorAll('[data-testid^="version-card-"]').length;
        const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
        return (
          Boolean(input) &&
          input.value === "" &&
          cards === 20 &&
          !/Refreshing|Loading/i.test(countText)
        );
      },
      null,
      { timeout: 10000 },
    );

    // Source filter: automatic only, then manual only, then all.
    const automaticApi = await apiVersions(owner, planId, "?source=automatic&limit=100");
    await owner.locator('[data-testid="version-filter-automatic"]').click();
    await owner.waitForFunction(
      (expectedCount) => {
        const dialog = document.querySelector('[data-testid="version-history-dialog"]');
        if (!dialog) return false;
        const active = dialog
          .querySelector('[data-testid="version-filter-automatic"]')
          ?.getAttribute("aria-pressed");
        const cards = [...dialog.querySelectorAll('[data-testid^="version-card-"]')];
        const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
        if (active !== "true" || /Refreshing|Loading/i.test(countText)) return false;
        if (cards.length !== expectedCount) return false;
        return cards.every((card) => /Automatic/i.test(card.textContent ?? ""));
      },
      automaticApi.total,
      { timeout: 10000 },
    );
    assert.equal(await owner.locator('[data-testid="version-load-more"]').count(), 0);
    assert.equal(
      await owner.locator(`[data-testid="version-card-${lastCheckpoint.versionNumber}"]`).count(),
      0,
      "manual checkpoint hidden by automatic filter",
    );
    await owner.locator('[data-testid="version-filter-manual"]').click();
    await owner.waitForFunction(() => {
      const dialog = document.querySelector('[data-testid="version-history-dialog"]');
      if (!dialog) return false;
      const active = dialog
        .querySelector('[data-testid="version-filter-manual"]')
        ?.getAttribute("aria-pressed");
      const cards = [...dialog.querySelectorAll('[data-testid^="version-card-"]')];
      const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
      if (active !== "true" || cards.length !== 20 || /Refreshing|Loading/i.test(countText)) {
        return false;
      }
      return cards.every((card) => /Manual/i.test(card.textContent ?? ""));
    }, null, { timeout: 10000 });
    assert.equal(
      await owner.locator(`[data-testid="version-card-${lastCheckpoint.versionNumber}"]`).count(),
      1,
    );
    await owner.locator('[data-testid="version-filter-all"]').click();
    await owner.waitForFunction(
      (expectedTotal) => {
        const dialog = document.querySelector('[data-testid="version-history-dialog"]');
        if (!dialog) return false;
        const active = dialog
          .querySelector('[data-testid="version-filter-all"]')
          ?.getAttribute("aria-pressed");
        const cards = dialog.querySelectorAll('[data-testid^="version-card-"]').length;
        const countText = dialog.querySelector('[data-testid="version-count"]')?.textContent ?? "";
        return (
          active === "true" &&
          cards === 20 &&
          countText.includes(`${expectedTotal} saved versions`) &&
          !/Refreshing|Loading/i.test(countText)
        );
      },
      totalAfterBulk,
      { timeout: 10000 },
    );
    await closeHistory(owner);
    pass(
      "pagination loads older versions; search, filtered empty state and source filters work",
      `${totalAfterBulk} versions`,
    );

    // -----------------------------------------------------------------------
    // 13. Studio (new room) -> Room View restore removes active room
    // -----------------------------------------------------------------------
    const studioSave = await addRoomAndWait(owner, planId, {
      name: "Studio",
      type: "office",
      width: 3,
      length: 2.5,
    });
    await waitRoomCount(owner, 2);
    const stateWithStudio = await apiPlan(owner, planId);
    const studioId = stateWithStudio.floorPlan.rooms.find((room) => room.name === "Studio")?.id;
    assert.ok(studioId, "Studio room persisted");
    assert.equal(studioSave.floorPlan.revision, stateWithStudio.floorPlan.revision);

    // Reload Editor and Viewer to the current plan so later observer checks are deterministic.
    await editor.goto(`${BASE}/floor-plans/${planId}`, { waitUntil: "domcontentloaded" });
    await editor.waitForSelector('[data-testid="floor-plan-workspace"][data-access-role="editor"]');
    await editor.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(editor);
    await waitRoomCount(editor, 2);
    await viewer.goto(`${BASE}/floor-plans/${planId}`, { waitUntil: "domcontentloaded" });
    await viewer.waitForSelector('[data-testid="floor-plan-workspace"][data-access-role="viewer"]');
    await viewer.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(viewer);
    await waitRoomCount(viewer, 2);

    await selectRoomRow(owner, studioId);
    await owner.locator('[data-testid="view-mode-3d-room"]').click();
    await owner.waitForURL(`**/floor-plans/${planId}/rooms/${studioId}`);
    await owner.waitForSelector(
      `[data-testid="plan-room-editor"][data-room-id="${studioId}"][data-access-role="owner"]`,
    );
    await owner.waitForSelector('[data-testid="editor-collaboration-bar"]');
    await waitRealtime(owner);
    await openHistory(owner);
    assert.equal(await owner.locator('[data-testid="version-preview-view"]').count(), 0);
    await searchHistoryForVersion(owner, manualM1);
    await openPreview(owner, manualM1.id);
    assert.equal(
      await owner.locator(`[data-testid="version-preview-room-${livingId}"]`).count(),
      1,
    );
    assert.equal(
      await owner.locator(`[data-testid="version-preview-room-${studioId}"]`).count(),
      0,
      "target version predates the Studio room",
    );
    await owner.locator('[data-testid="version-restore-open"]').click();
    await owner.waitForSelector('[data-testid="version-restore-confirm"]');
    await owner.waitForSelector('[data-testid="version-restore-confirm-button"]');
    const roomViewRestorePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/floor-plans/${planId}/versions/${manualM1.id}/restore` &&
        response.request().method() === "POST",
      { timeout: 20000 },
    );
    await owner.locator('[data-testid="version-restore-confirm-button"]').click();
    const roomViewRestoreResponse = await roomViewRestorePromise;
    const roomViewRestoreBody = await roomViewRestoreResponse.json();
    assert.equal(roomViewRestoreResponse.status(), 200, JSON.stringify(roomViewRestoreBody));
    assert.equal(roomViewRestoreBody.restoredVersion.versionNumber, manualM1.versionNumber);
    assert.equal(roomViewRestoreBody.floorPlan.rooms.length, 1);
    await owner.waitForSelector('[data-testid="version-history-dialog"]', { state: "detached" });
    await owner.waitForSelector('[data-testid="room-view-not-found"]');
    assert.match(
      norm(await owner.locator('[data-testid="room-view-not-found"]').innerText()),
      /isn['’]t here/i,
    );
    const stateAfterRoomRestore = await apiPlan(owner, planId);
    assert.equal(stateAfterRoomRestore.floorPlan.rooms.length, 1);
    assert.equal(stateAfterRoomRestore.floorPlan.rooms[0].id, livingId);
    assert.equal(stateAfterRoomRestore.floorPlan.revision, roomViewRestoreBody.revision);
    await waitRoomCount(viewer, 1);
    await waitRoomCount(editor, 1);
    clearErrors(errorsByRole.owner);
    clearErrors(errorsByRole.viewer);
    clearErrors(errorsByRole.editor);
    await owner.locator('[data-testid="room-not-found-back-to-plan"]').click();
    await owner.waitForSelector('[data-testid="floor-plan-workspace"]');
    await owner.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(owner);
    await waitRoomCount(owner, 1);
    pass("Room View history restore removes a missing room safely and returns to floor plan cleanly");

    // -----------------------------------------------------------------------
    // 14. Editor restores a version inside Room View (room still exists)
    // -----------------------------------------------------------------------
    await editor.waitForSelector('[data-testid="floor-plan-workspace"]');
    await editor.locator('[data-testid="panel-tab-rooms"]').click();
    await selectRoomRow(editor, livingId);
    await editor.locator('[data-testid="view-mode-3d-room"]').click();
    await editor.waitForURL(`**/floor-plans/${planId}/rooms/${livingId}`);
    await editor.waitForSelector(
      `[data-testid="plan-room-editor"][data-room-id="${livingId}"][data-access-role="editor"]`,
    );
    await editor.waitForSelector('[data-testid="editor-collaboration-bar"]');
    await waitRealtime(editor);
    await openHistory(editor);
    assert.equal(await editor.locator('[data-testid="open-save-version-form"]').count(), 1);
    await searchHistoryForVersion(editor, manualM2);
    await openPreview(editor, manualM2.id);
    assert.equal(await editor.locator('[data-testid="version-restore-panel"]').count(), 1);
    assert.equal(
      await editor.locator(`[data-testid="version-preview-room-${livingId}"]`).count(),
      1,
    );
    await editor.locator('[data-testid="version-restore-open"]').click();
    await editor.waitForSelector('[data-testid="version-restore-confirm"]');
    const editorRoomRestorePromise = editor.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/floor-plans/${planId}/versions/${manualM2.id}/restore` &&
        response.request().method() === "POST",
      { timeout: 20000 },
    );
    await editor.locator('[data-testid="version-restore-confirm-button"]').click();
    const editorRoomRestoreResponse = await editorRoomRestorePromise;
    const editorRoomRestoreBody = await editorRoomRestoreResponse.json();
    assert.equal(editorRoomRestoreResponse.status(), 200, JSON.stringify(editorRoomRestoreBody));
    assert.equal(editorRoomRestoreBody.restoredVersion.versionNumber, manualM2.versionNumber);
    assert.equal(editorRoomRestoreBody.floorPlan.rooms.length, 1);
    assert.equal(editorRoomRestoreBody.floorPlan.rooms[0].id, livingId);
    assert.equal(editorRoomRestoreBody.floorPlan.budget.total, 250000);
    await editor.waitForSelector('[data-testid="version-history-dialog"]', { state: "detached" });
    await editor.waitForSelector('[data-testid="plan-room-editor"]');
    assert.equal(await editor.locator('[data-testid="room-view-not-found"]').count(), 0);
    await editor.waitForFunction(
      ({ expectedVersion, expectedRecovery }) => {
        const text = document.querySelector('[data-testid="room-view-notice"]')?.textContent ?? "";
        return (
          text.includes(`Version ${expectedVersion} restored.`) &&
          text.includes(`preserved as version ${expectedRecovery}.`)
        );
      },
      {
        expectedVersion: manualM2.versionNumber,
        expectedRecovery: editorRoomRestoreBody.recoveryVersion.versionNumber,
      },
      { timeout: 10000 },
    );
    assert.equal(
      await editor.locator('[data-testid="room-name-input"]').inputValue(),
      "Living",
    );
    assert.equal(
      await editor.locator('[data-testid="plan-room-editor"]').getAttribute("data-can-edit"),
      "true",
    );

    const finalEditorState = await apiPlan(editor, planId);
    assert.equal(finalEditorState.floorPlan.budget.total, 250000);
    assert.equal(finalEditorState.floorPlan.rooms.length, 1);
    assert.equal(finalEditorState.floorPlan.revision, editorRoomRestoreBody.revision);

    // Clean viewer workspace receives the editor's restore notification live.
    await viewer.waitForFunction(
      ({ restoredBy, expectedVersion, expectedRecovery }) => {
        const text = document.querySelector('[data-testid="workspace-notice"]')?.textContent ?? "";
        return (
          text.includes(`${restoredBy} restored version ${expectedVersion}.`) &&
          text.includes(`Previous state preserved as version ${expectedRecovery}.`)
        );
      },
      {
        restoredBy: NAMES.editor,
        expectedVersion: manualM2.versionNumber,
        expectedRecovery: editorRoomRestoreBody.recoveryVersion.versionNumber,
      },
      { timeout: 10000 },
    );
    await waitRoomCount(viewer, 1);
    assert.equal(await viewer.locator('[data-testid="remote-update-banner"]').count(), 0);
    pass(
      "Editor restored version inside Room View; room stays open, recovery notice shown, viewer notified live",
      `revision ${editorRoomRestoreBody.revision}`,
    );

    // -----------------------------------------------------------------------
    // 15. Mobile history dialog and preview fit
    // -----------------------------------------------------------------------
    await owner.locator('[data-testid="panel-tab-rooms"]').click();
    await owner.setViewportSize(MOBILE);
    await delay(300);
    await assertNoHorizontalOverflow(owner, "owner mobile workspace with history button");
    await openHistory(owner);
    const mobileDialogMetrics = await owner.evaluate(() => {
      const dialog = document.querySelector('[data-testid="version-history-dialog"]');
      if (!dialog) return null;
      const rect = dialog.getBoundingClientRect();
      const list = dialog.querySelector('[data-testid="version-history-list-view"]');
      const card = dialog.querySelector('[data-testid^="version-card-"]');
      return {
        left: rect.left,
        right: rect.right,
        width: rect.width,
        innerWidth: window.innerWidth,
        dialogScrollWidth: dialog.scrollWidth,
        dialogClientWidth: dialog.clientWidth,
        listScrollWidth: list?.scrollWidth ?? 0,
        listClientWidth: list?.clientWidth ?? 0,
        cardRight: card ? card.getBoundingClientRect().right : 0,
      };
    });
    assert.ok(mobileDialogMetrics, "mobile history dialog exists");
    assert.ok(
      mobileDialogMetrics.left >= -1 && mobileDialogMetrics.right <= MOBILE.width + 1,
      `mobile history dialog should fit viewport: ${JSON.stringify(mobileDialogMetrics)}`,
    );
    assert.ok(
      mobileDialogMetrics.dialogScrollWidth <= mobileDialogMetrics.dialogClientWidth + 1,
      `mobile history dialog content overflows horizontally: ${JSON.stringify(mobileDialogMetrics)}`,
    );
    assert.ok(
      mobileDialogMetrics.listScrollWidth <= mobileDialogMetrics.listClientWidth + 1,
      `mobile history list overflows horizontally: ${JSON.stringify(mobileDialogMetrics)}`,
    );
    assert.ok(
      mobileDialogMetrics.cardRight <= MOBILE.width + 1,
      `mobile history card overflows viewport: ${JSON.stringify(mobileDialogMetrics)}`,
    );
    await owner.screenshot({
      path: path.join(__dirname, "versions-e2e-mobile-history.png"),
    });

    await owner.locator('[data-testid^="version-preview-"]').first().click();
    await waitPreviewLoaded(owner);
    const mobilePreviewMetrics = await owner.evaluate(() => {
      const dialog = document.querySelector('[data-testid="version-history-dialog"]');
      const view = document.querySelector('[data-testid="version-preview-view"]');
      if (!dialog || !view) return null;
      const rect = dialog.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        width: rect.width,
        innerWidth: window.innerWidth,
        viewScrollWidth: view.scrollWidth,
        viewClientWidth: view.clientWidth,
      };
    });
    assert.ok(mobilePreviewMetrics, "mobile preview exists");
    assert.ok(
      mobilePreviewMetrics.left >= -1 && mobilePreviewMetrics.right <= MOBILE.width + 1,
      `mobile preview dialog should fit viewport: ${JSON.stringify(mobilePreviewMetrics)}`,
    );
    assert.ok(
      mobilePreviewMetrics.viewScrollWidth <= mobilePreviewMetrics.viewClientWidth + 1,
      `mobile preview content overflows horizontally: ${JSON.stringify(mobilePreviewMetrics)}`,
    );
    await owner.locator('[data-testid="version-preview-back"]').click();
    await owner.waitForSelector('[data-testid="version-preview-view"]', { state: "detached" });
    await owner.waitForSelector('[data-testid="version-history-list-view"]');
    await owner.screenshot({
      path: path.join(__dirname, "versions-e2e-mobile-history-list.png"),
    });
    await closeHistory(owner);
    await owner.setViewportSize(DESKTOP);
    await delay(250);
    await assertNoHorizontalOverflow(owner, "owner desktop restored");
    pass("mobile history list and preview fit 390px viewport without horizontal overflow");

    // -----------------------------------------------------------------------
    // 16. Final error checks + artifact
    // -----------------------------------------------------------------------
    assertClean(errorsByRole.owner, "owner", { allow: [/WebGL/i] });
    assertClean(errorsByRole.editor, "editor", { allow: [/WebGL/i] });
    assertClean(errorsByRole.viewer, "viewer", { allow: [/WebGL/i] });
    assertClean(errorsByRole.outsider, "outsider");
    pass("no unexpected browser console or page errors across all contexts");

    fs.writeFileSync(
      path.join(__dirname, "versions-e2e.last-run.json"),
      JSON.stringify(
        {
          passed,
          suffix,
          planId,
          ownerId: ownerUser.id,
          editorId: editorUser.id,
          viewerId: viewerUser.id,
          outsiderId: outsiderUser.id,
          livingId,
          studyId,
          manualM1: manualM1.versionNumber,
          manualM2: manualM2.versionNumber,
          finalRevision: finalEditorState.floorPlan.revision,
          finalTotalVersions: (await apiVersions(owner, planId)).total,
          finishedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
    console.log(`\nALL ${passed} VERSION HISTORY E2E CHECKS PASSED`);
  } catch (error) {
    console.error("\nVERSION HISTORY E2E FAILED:");
    console.error(error?.stack || error);
    for (const [role, errors] of Object.entries(errorsByRole)) {
      if (errors.consoleErrors.length) {
        console.error(`[${role}] console errors:`, errors.consoleErrors.join(" | "));
      }
      if (errors.pageErrors.length) {
        console.error(`[${role}] page errors:`, errors.pageErrors.join(" | "));
      }
    }
    process.exitCode = 1;
  } finally {
    for (const context of contexts) {
      try {
        await context.close();
      } catch {
        // Ignore close failures.
      }
    }
    if (browser) {
      try {
        await browser.close();
      } catch {
        // Ignore close failures.
      }
    }
    // Scoped cleanup: remove only accounts/plans/versions/invitations created by this run.
    try {
      await mongoose.connect(MONGO_URI);
      const db = mongoose.connection.db;
      const emailPattern = new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`);
      const users = await db
        .collection("users")
        .find({ email: { $regex: emailPattern } })
        .project({ _id: 1 })
        .toArray();
      const userIds = users.map((entry) => entry._id);
      const plans = userIds.length
        ? await db
            .collection("floorplans")
            .find({ $or: [{ user: { $in: userIds } }, { collaborators: { $in: userIds } }] })
            .project({ _id: 1 })
            .toArray()
        : [];
      const planIds = plans.map((entry) => entry._id);
      const versionClauses = [];
      if (planIds.length) versionClauses.push({ floorPlan: { $in: planIds } });
      if (userIds.length) versionClauses.push({ createdBy: { $in: userIds } });
      const deletedVersions = versionClauses.length
        ? await db.collection("floorplanversions").deleteMany({ $or: versionClauses })
        : { deletedCount: 0 };
      const invitationClauses = [];
      if (planIds.length) invitationClauses.push({ floorPlan: { $in: planIds } });
      if (userIds.length) {
        invitationClauses.push({ invitee: { $in: userIds } });
        invitationClauses.push({ inviter: { $in: userIds } });
      }
      invitationClauses.push({ email: { $regex: emailPattern } });
      const deletedInvitations = await db
        .collection("collaborationinvitations")
        .deleteMany({ $or: invitationClauses });
      const planClauses = [];
      if (planIds.length) planClauses.push({ _id: { $in: planIds } });
      if (userIds.length) planClauses.push({ user: { $in: userIds } });
      const deletedPlans = planClauses.length
        ? await db.collection("floorplans").deleteMany({ $or: planClauses })
        : { deletedCount: 0 };
      const deletedUsers = userIds.length
        ? await db.collection("users").deleteMany({ _id: { $in: userIds } })
        : { deletedCount: 0 };
      if (
        deletedUsers.deletedCount ||
        deletedPlans.deletedCount ||
        deletedInvitations.deletedCount ||
        deletedVersions.deletedCount
      ) {
        console.log(
          `CLEANUP  users=${deletedUsers.deletedCount} plans=${deletedPlans.deletedCount} versions=${deletedVersions.deletedCount} invitations=${deletedInvitations.deletedCount}`,
        );
      }
    } catch (cleanupError) {
      console.error("CLEANUP ERROR:", cleanupError?.stack || cleanupError);
    } finally {
      try {
        await mongoose.disconnect();
      } catch {
        // Ignore disconnect failures.
      }
    }
  }
})();
