/*
 * Collaboration browser E2E suite (Playwright multi-context).
 *
 * Covers the collaboration UI end to end against the Vite dev server and API:
 * - Owner / Editor / Viewer list cards, role badges and share access entry points
 * - Invitation validation, duplicate/self guards, live badge updates, revoke,
 *   decline, re-invite and accept
 * - Owner-only member management vs read-only sharing views
 * - Viewer read-only workspace, Room View, cost planner and member directory
 * - Multi-context presence (viewing/editing) and live role changes
 * - Clean real-time sync from Workspace and Room View (autosave + manual save)
 * - Concurrent edit -> remote-update banner -> 409 conflict -> reload latest ->
 *   resave propagation
 * - Offline disconnect / reconnect catch-up
 * - Live member removal and ownership transfer
 * - Mobile responsiveness for list, workspace, share dialog and navigation
 * - Live floor-plan deletion notifies collaborators
 * - Logout/login auth regression, refresh session restoration, unauthenticated redirects
 *
 * Requirements: API server and frontend dev server running, Chrome installed,
 * and `playwright-core` available (resolved from PLAYWRIGHT_CORE_PATH,
 * local node_modules, or the opencode temp install). MongoDB is used only to
 * remove the throwaway records created by this run.
 *
 * Run: node tests/collaboration-e2e.cjs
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
const API_BASE = process.env.API_BASE_URL || "http://127.0.0.1:5000";
const MONGO_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/spacecraft";
const PASSWORD = "Passw0rd!123";
const DESKTOP = { width: 1440, height: 950 };
const MOBILE = { width: 390, height: 844 };

const suffix = `${Date.now()}-${Math.floor(Math.random() * 100000)}`;
const prefix = `collab-e2e-${suffix}-`;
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

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
  await page.goto(BASE + "/floor-plans", {
    waitUntil: "domcontentloaded",
  });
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

async function waitNotRealtimeConnected(page, timeout = 70000) {
  await page.waitForFunction(
    () => {
      const nodes = [...document.querySelectorAll('[data-testid="realtime-status"]')];
      return nodes.length > 0 && nodes.every((node) => node.getAttribute("data-status") !== "connected");
    },
    null,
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

async function waitPresenceAbsent(page, userId, timeout = 10000) {
  await page.waitForFunction(
    (targetId) =>
      ![...document.querySelectorAll('[data-testid="presence-member"]')].some(
        (entry) => entry.getAttribute("data-user-id") === targetId,
      ),
    String(userId),
    { timeout },
  );
}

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

async function waitRoomCount(page, count) {
  await page.waitForFunction(
    (expected) =>
      document.querySelector('[data-testid="floor-canvas"]')?.getAttribute("data-room-count") ===
      String(expected),
    count,
    { timeout: 15000 },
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

async function saveWorkspace(page, planId) {
  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === `/api/floor-plans/${planId}` &&
      response.request().method() === "PATCH",
    { timeout: 20000 },
  );
  await page.locator('[data-testid="save-floor-plan"]').click();
  const response = await responsePromise;
  assert.equal(response.status(), 200, "manual workspace save should return 200");
  await page.waitForFunction(
    () => document.querySelector('[data-testid="save-status"]')?.getAttribute("data-status") === "saved",
    null,
    { timeout: 15000 },
  );
  await delay(80);
  return response.json().catch(() => null);
}

async function waitWorkspaceSaved(page, timeout = 15000) {
  await page.waitForFunction(
    () => document.querySelector('[data-testid="save-status"]')?.getAttribute("data-status") === "saved",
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

async function waitInviteError(page, pattern, timeout = 10000) {
  await page.waitForFunction(
    (source) => {
      const node = document.querySelector('[data-testid="invite-error"]');
      if (!node) return false;
      return new RegExp(source, "i").test(node.textContent ?? "");
    },
    pattern.source,
    { timeout },
  );
}

async function waitInputValue(locator, expected, timeout = 15000) {
  await locator.page().waitForFunction(
    ({ testId, value }) => {
      const node = document.querySelector(`[data-testid="${testId}"]`);
      return Boolean(node) && node.value === value;
    },
    { testId: await locator.getAttribute("data-testid"), value: expected },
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

async function roomRowHasText(page, roomId, text, timeout = 12000) {
  await page.waitForFunction(
    ({ id, expected }) => {
      const row = document.querySelector(`[data-testid="room-row-${id}"]`);
      return Boolean(row && (row.textContent ?? "").includes(expected));
    },
    { id: roomId, expected: text },
    { timeout },
  );
}

(async () => {
  let browser;
  const contexts = [];
  const errorsByRole = {};
  const ownerId = { value: null };
  const planIdRef = { value: null };
  let ownerPlanName = `Collab Studio ${suffix}`;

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
    // 1. Accounts + owner plan, room, list page
    // -----------------------------------------------------------------------
    const ownerUser = await registerAndEnter(owner, "owner");
    const editorUser = await registerAndEnter(editor, "editor");
    const viewerUser = await registerAndEnter(viewer, "viewer");
    const outsiderUser = await registerAndEnter(outsider, "outsider");
    ownerId.value = ownerUser.id;
    pass(
      "registered four isolated browser accounts",
      `owner=${ownerUser.id.slice(-6)} editor=${editorUser.id.slice(-6)} viewer=${viewerUser.id.slice(-6)}`,
    );

    const planId = await createPlanThroughUi(owner, ownerPlanName);
    planIdRef.value = planId;
    await waitRealtime(owner);
    await addRoomThroughUi(owner, { name: "Living", type: "living", width: 4, length: 3.5 });
    await waitRoomCount(owner, 1);
    await owner.waitForSelector('[data-testid="room-inspector"]');
    await saveWorkspace(owner, planId);
    let planState = await apiPlan(owner, planId);
    const livingId = planState.floorPlan.rooms.find((room) => room.name === "Living")?.id;
    assert.ok(livingId, "Living room persisted");
    assert.equal(planState.floorPlan.revision, 1, "initial plan save bumps revision to 1");
    pass("owner created a floor plan and added/saved the Living room", `plan ${planId}`);

    await owner.locator('[data-testid="back-to-floor-plans"]').click();
    await owner.waitForSelector(`[data-testid="floor-plan-card-${planId}"]`);
    await waitRealtime(owner);
    assert.match(
      norm(await owner.locator('[data-testid="floor-plans-count"]').innerText()),
      /1 plan saved/i,
    );
    const ownerCard = owner.locator(`[data-testid="floor-plan-card-${planId}"]`);
    assert.equal(await ownerCard.getAttribute("data-role"), "owner");
    assert.equal(await ownerCard.getAttribute("data-shared"), "false");
    assert.equal(
      await ownerCard.locator('[data-testid="role-badge"]').getAttribute("data-role"),
      "owner",
    );
    assert.equal(await ownerCard.locator(`[data-testid="delete-floor-plan-${planId}"]`).count(), 1);
    assert.equal(await ownerCard.locator(`[data-testid="share-floor-plan-${planId}"]`).count(), 1);
    assert.equal(await ownerCard.locator(`[data-testid="floor-plan-owner-${planId}"]`).count(), 0);
    pass("owner list card shows Owner role, share entry and delete action, no shared label");

    // -----------------------------------------------------------------------
    // 2. Owner share dialog: validation, invitations, duplicates, revoke
    // -----------------------------------------------------------------------
    await openShareDialog(owner, owner.locator(`[data-testid="share-floor-plan-${planId}"]`));
    assert.match(norm(await owner.locator('[data-testid="share-your-access"]').innerText()), /Owner/i);
    assert.match(
      norm(await owner.locator('[data-testid="share-your-access"]').innerText()),
      /Full access/i,
    );
    let ownerRow = owner.locator(`[data-testid="share-member-row"][data-user-id="${ownerUser.id}"]`);
    await ownerRow.waitFor();
    assert.equal(await ownerRow.getAttribute("data-role"), "owner");
    assert.match(norm(await ownerRow.innerText()), new RegExp(NAMES.owner, "i"));
    assert.equal(await owner.locator('[data-testid="share-readonly-note"]').count(), 0);
    await owner.locator('[data-testid="pending-invitations-empty"]').waitFor();
    assert.match(norm(await owner.locator('[data-testid="share-dialog"]').innerText()), /Invitations expire after/i);
    pass("owner ShareDialog shows own access, owner membership, invite form and expiry policy");

    // Empty email (client-side validation).
    await owner.locator('[data-testid="send-invitation"]').click();
    await owner.waitForSelector('[data-testid="invite-email-error"]');
    assert.match(norm(await owner.locator('[data-testid="invite-email-error"]').innerText()), /Enter the email address/i);

    // Malformed email (backend validation surfaced inline).
    await submitInvite(owner, "not-an-email", "viewer");
    await owner.waitForFunction(() =>
      /valid email/i.test(
        document.querySelector('[data-testid="invite-email-error"]')?.textContent ?? "",
      ),
    );

    // Role descriptions update with selector.
    await owner.locator('[data-testid="invite-role-select"]').selectOption("viewer");
    assert.match(norm(await owner.locator('[data-testid="invite-role-description"]').innerText()), /View only/i);
    await owner.locator('[data-testid="invite-role-select"]').selectOption("editor");
    assert.match(norm(await owner.locator('[data-testid="invite-role-description"]').innerText()), /Can edit/i);

    // Unknown registered user.
    const unknownEmail = `${prefix}unknown@example.test`;
    await submitInvite(owner, unknownEmail, "editor");
    await waitInviteError(owner, /No registered SpaceCraft account/i);
    pass("ShareDialog validates empty, malformed and unregistered invite emails");

    // Invite editor.
    await submitInvite(owner, EMAILS.editor, "editor");
    await waitInviteSuccess(owner, EMAILS.editor);
    await waitPendingInvitation(owner, EMAILS.editor);
    const editorInvitationId = await pendingInvitationId(owner, EMAILS.editor);
    assert.ok(editorInvitationId, "editor invitation id");
    const pendingEditorText = norm(
      await owner.locator(`[data-testid="pending-invitation-${editorInvitationId}"]`).innerText(),
    );
    assert.match(pendingEditorText, new RegExp(EMAILS.editor.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    assert.match(pendingEditorText, /Editor/i);
    assert.match(pendingEditorText, /Expires in/i);

    // Invite viewer.
    await submitInvite(owner, EMAILS.viewer, "viewer");
    await waitInviteSuccess(owner, EMAILS.viewer);
    await waitPendingInvitation(owner, EMAILS.viewer);
    const viewerInvitationIdFirst = await pendingInvitationId(owner, EMAILS.viewer);
    assert.ok(viewerInvitationIdFirst && viewerInvitationIdFirst !== editorInvitationId);

    // Duplicate pending invitation.
    await submitInvite(owner, EMAILS.editor, "editor");
    await waitInviteError(owner, /pending invitation already exists/i);

    // Self-invite guard.
    await submitInvite(owner, EMAILS.owner, "editor");
    await waitInviteError(owner, /already own this floor plan/i);
    clearErrors(errorsByRole.owner); // expected 400/404/409 validation responses
    pass("ShareDialog sends invitations and blocks duplicate and self invitations");

    // Invite outsider, confirm live invite badge on outsider, then revoke.
    await submitInvite(owner, EMAILS.outsider, "viewer");
    await waitInviteSuccess(owner, EMAILS.outsider);
    await waitPendingInvitation(owner, EMAILS.outsider);
    const outsiderInvitationId = await pendingInvitationId(owner, EMAILS.outsider);
    await waitInvitationCount(outsider, 1);
    await owner.locator(`[data-testid="revoke-invitation-${outsiderInvitationId}"]`).click();
    await waitPendingInvitation(owner, EMAILS.outsider, { present: false });
    await owner.waitForSelector(
      `[data-testid="invitation-activity-${outsiderInvitationId}"][data-status="revoked"]`,
    );
    await waitInvitationCount(outsider, 0);
    assert.match(
      norm(await owner.locator(`[data-testid="invitation-activity-${outsiderInvitationId}"]`).innerText()),
      /Revoked/i,
    );
    pass("revoking a pending invitation clears owner pending list, logs activity and live-updates invitee badge");

    // Outsider auth regression: logout, login through UI, no plan access.
    await outsider.locator('button:visible', { hasText: "Log out" }).first().click();
    await outsider.waitForURL(BASE + "/");
    await outsider.goto(BASE + "/login", { waitUntil: "domcontentloaded" });
    await outsider.locator("#email").fill(EMAILS.outsider);
    await outsider.locator("#password").fill(PASSWORD);
    await outsider.locator('form[aria-label="Sign in"] button[type="submit"]').click();
    await outsider.waitForURL("**/dashboard");
    await outsider.waitForSelector('[data-testid="dashboard-open-floor-plans"]');
    await outsider.goto(BASE + "/floor-plans", { waitUntil: "domcontentloaded" });
    await outsider.waitForSelector('[data-testid="floor-plans-empty"]');
    await waitRealtime(outsider);
    pass("auth regression: logout and sign-in through the UI works for a fresh account");

    // Refresh/session restoration must rely on the HttpOnly session cookie.
    // Removing the JS-readable hint cookie simulates the production split origin.
    const restoredCookies = await outsider.context().cookies(BASE);
    assert.ok(
      restoredCookies.some((cookie) => cookie.name === "spacecraft_session" && cookie.httpOnly),
      "HttpOnly session cookie must remain present",
    );
    await outsider.evaluate(() => {
      document.cookie = "spacecraft_studio_hint=; Max-Age=0; Path=/";
    });
    const visibleAfterHintRemoval = await outsider.evaluate(() => document.cookie);
    assert.equal(visibleAfterHintRemoval.includes("spacecraft_studio_hint"), false);
    assert.equal(visibleAfterHintRemoval.includes("spacecraft_session"), false);
    const restoreMeStatuses = [];
    const onRestoreResponse = (response) => {
      if (response.url().includes("/api/auth/me")) restoreMeStatuses.push(response.status());
    };
    outsider.on("response", onRestoreResponse);
    await outsider.reload({ waitUntil: "domcontentloaded" });
    await outsider.waitForSelector('[data-testid="floor-plans-empty"]');
    await waitRealtime(outsider);
    outsider.off("response", onRestoreResponse);
    assert.equal(new URL(outsider.url()).pathname, "/floor-plans");
    assert.ok(
      restoreMeStatuses.includes(200),
      `refresh must verify the session via /api/auth/me, got ${restoreMeStatuses.join(",")}`,
    );
    pass("refresh restores the session from the HttpOnly cookie without a readable hint cookie");

    const anonymousSession = await makePage("anonymous");
    const anonymousPage = anonymousSession.page;
    const anonymousMeStatuses = [];
    anonymousPage.on("response", (response) => {
      if (response.url().includes("/api/auth/me")) anonymousMeStatuses.push(response.status());
    });
    await anonymousPage.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded" });
    await anonymousPage.waitForURL("**/login");
    await anonymousPage.locator('form[aria-label="Sign in"]').waitFor();
    assert.equal(new URL(anonymousPage.url()).pathname, "/login");
    assert.ok(
      anonymousMeStatuses.includes(401),
      "unauthenticated startup must verify the session through /api/auth/me",
    );
    pass("unauthenticated visitors are redirected from protected pages to sign-in");

    const expiredSession = await makePage("expired");
    const expiredPage = expiredSession.page;
    await expiredSession.context.addCookies([
      { name: "spacecraft_session", value: "invalid.session.token", url: BASE },
    ]);
    const expiredMeStatuses = [];
    expiredPage.on("response", (response) => {
      if (response.url().includes("/api/auth/me")) expiredMeStatuses.push(response.status());
    });
    await expiredPage.goto(BASE + "/dashboard", { waitUntil: "domcontentloaded" });
    await expiredPage.waitForURL("**/login");
    await expiredPage.locator('form[aria-label="Sign in"]').waitFor();
    assert.ok(expiredMeStatuses.includes(401));
    const cookiesAfterInvalid = await expiredSession.context.cookies(BASE);
    assert.equal(
      cookiesAfterInvalid.some((cookie) => cookie.name === "spacecraft_session"),
      false,
      "API must clear an invalid session cookie",
    );
    pass("expired or invalid sessions redirect to sign-in and clear the invalid cookie");

    // -----------------------------------------------------------------------
    // 3. Editor live invitation badge -> list isolation -> accept
    // -----------------------------------------------------------------------
    await waitInvitationCount(editor, 1);
    assert.match(norm(await editor.locator('[data-testid="invitations-count"]').innerText()), /^1$/);
    await editor.waitForSelector('[data-testid="floor-plans-empty"]');
    assert.equal(await editor.locator(`[data-testid="floor-plan-card-${planId}"]`).count(), 0);
    pass("pending invite updates the Editor badge live without exposing the plan while unaccepted");

    await editor.locator('[data-testid="open-invitations"]').click();
    await editor.waitForSelector('[data-testid="invitations-dialog"]');
    const editorInviteItem = editor.locator(`[data-testid="invitation-item-${editorInvitationId}"]`);
    await editorInviteItem.waitFor();
    const editorInviteText = norm(await editorInviteItem.innerText());
    assert.match(editorInviteText, new RegExp(ownerPlanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    assert.match(editorInviteText, new RegExp(NAMES.owner, "i"));
    assert.match(editorInviteText, /Editor/i);
    assert.match(editorInviteText, /Expires in/i);
    assert.match(editorInviteText, /Registration email required/i);
    assert.equal(await editorInviteItem.locator('[data-testid="role-badge"]').getAttribute("data-role"), "editor");
    pass("Invitations dialog shows plan, inviter, role, expiry and registration hint");

    await editor.locator(`[data-testid="invitation-accept-${editorInvitationId}"]`).click();
    await editor.waitForURL(`**/floor-plans/${planId}`);
    await editor.waitForSelector('[data-testid="floor-plan-workspace"]');
    await editor.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(editor);
    assert.equal(
      await editor.locator('[data-testid="floor-plan-workspace"]').getAttribute("data-access-role"),
      "editor",
    );
    assert.equal(
      await editor.locator('[data-testid="floor-plan-workspace"]').getAttribute("data-can-edit"),
      "true",
    );
    assert.equal(await editor.locator('[data-testid="floor-plan-name-input"]').count(), 1);
    assert.equal(await editor.locator('[data-testid="save-floor-plan"]').count(), 1);
    assert.equal(await editor.locator('[data-testid="workspace-view-only-badge"]').count(), 0);

    // Owner dialog live refreshes member list/invitation activity.
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${editorUser.id}"][data-role="editor"]`,
    );
    await owner.waitForSelector(
      `[data-testid="pending-invitation-${editorInvitationId}"]`,
      { state: "detached" },
    );
    await owner.waitForSelector(
      `[data-testid="invitation-activity-${editorInvitationId}"][data-status="accepted"]`,
    );
    pass("Editor accepted; open owner dialog refreshed member and invitation activity live");

    await closeShareDialog(owner);

    // Owner enters the shared workspace: presence shows in the cluster and in
    // the workspace ShareDialog.
    await owner.locator(`[data-testid="open-floor-plan-${planId}"]`).click();
    await owner.waitForSelector('[data-testid="floor-plan-workspace"]');
    await owner.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(owner);
    await waitPresence(owner, editorUser.id, "viewing");
    await waitPresence(editor, ownerUser.id, "viewing");
    await openShareDialog(owner, owner.locator('[data-testid="open-share-dialog"]'));
    await owner.waitForSelector(
      `[data-testid="share-member-presence-${editorUser.id}"][data-status="viewing"]`,
    );
    await owner.waitForSelector(
      `[data-testid="share-member-presence-${ownerUser.id}"][data-status="viewing"]`,
    );
    await closeShareDialog(owner);
    pass("owner workspace shows live presence for self and Editor in the cluster and ShareDialog");

    // Editor list card + read-only share view.
    await editor.locator('[data-testid="back-to-floor-plans"]').click();
    await editor.waitForSelector(`[data-testid="floor-plan-card-${planId}"]`);
    const editorCard = editor.locator(`[data-testid="floor-plan-card-${planId}"]`);
    assert.equal(await editorCard.getAttribute("data-role"), "editor");
    assert.equal(await editorCard.getAttribute("data-shared"), "true");
    assert.equal(
      await editorCard.locator('[data-testid="role-badge"]').getAttribute("data-role"),
      "editor",
    );
    assert.match(
      norm(await editorCard.locator(`[data-testid="floor-plan-owner-${planId}"]`).innerText()),
      new RegExp(`Shared by\\s+${NAMES.owner}`, "i"),
    );
    assert.equal(await editorCard.locator(`[data-testid="delete-floor-plan-${planId}"]`).count(), 0);
    assert.match(
      norm(await editorCard.locator(`[data-testid="open-floor-plan-${planId}"]`).innerText()),
      /Open plan/i,
    );
    assert.equal(await editorCard.locator(`[data-testid="share-floor-plan-${planId}"]`).count(), 1);

    await openShareDialog(editor, editor.locator(`[data-testid="share-floor-plan-${planId}"]`));
    await editor.locator('[data-testid="share-readonly-note"]').waitFor();
    assert.equal(await editor.locator('[data-testid="invite-email-input"]').count(), 0);
    assert.equal(await editor.locator('[data-testid="send-invitation"]').count(), 0);
    assert.equal(await editor.locator('[data-testid^="member-role-select-"]').count(), 0);
    assert.equal(
      await editor.locator('[data-testid="share-members-list"] [data-testid="share-member-row"]').count(),
      2,
    );
    assert.equal(await editor.locator('[data-testid^="pending-invitation-"]').count(), 0);
    assert.equal(await editor.locator('[data-testid^="invitation-activity-"]').count(), 0);
    const editorShareText = await editor.locator('[data-testid="share-dialog"]').innerText();
    assert.ok(!editorShareText.includes(EMAILS.owner), "editor directory must not expose owner email");
    assert.ok(!editorShareText.includes(EMAILS.editor), "editor directory must not expose editor email");
    await closeShareDialog(editor);
    await editor.locator(`[data-testid="open-floor-plan-${planId}"]`).click();
    await editor.waitForSelector('[data-testid="floor-plan-workspace"]');
    await waitRealtime(editor);
    pass("Editor card shows shared ownership, no delete, and ShareDialog is sanitized read-only");

    // -----------------------------------------------------------------------
    // 4. Viewer decline, live re-invite, accept and read-only workspace
    // -----------------------------------------------------------------------
    await openShareDialog(owner, owner.locator('[data-testid="open-share-dialog"]'));
    await waitPendingInvitation(owner, EMAILS.viewer);
    await waitInvitationCount(viewer, 1);
    await viewer.locator('[data-testid="open-invitations"]').click();
    await viewer.waitForSelector('[data-testid="invitations-dialog"]');
    const viewerInviteItemFirst = viewer.locator(
      `[data-testid="invitation-item-${viewerInvitationIdFirst}"]`,
    );
    await viewerInviteItemFirst.waitFor();
    const viewerInviteText = norm(await viewerInviteItemFirst.innerText());
    assert.match(viewerInviteText, new RegExp(ownerPlanName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"));
    assert.match(viewerInviteText, new RegExp(NAMES.owner, "i"));
    assert.match(viewerInviteText, /Viewer/i);
    assert.match(viewerInviteText, /Expires in/i);
    assert.equal(
      await viewerInviteItemFirst.locator('[data-testid="role-badge"]').getAttribute("data-role"),
      "viewer",
    );
    await viewer.locator(`[data-testid="invitation-decline-${viewerInvitationIdFirst}"]`).click();
    await viewer.waitForSelector('[data-testid="invitations-notice"]');
    assert.match(norm(await viewer.locator('[data-testid="invitations-notice"]').innerText()), /declined/i);
    await viewer.waitForSelector('[data-testid="invitations-empty"]');
    await waitInvitationCount(viewer, 0);

    await owner.waitForSelector(
      `[data-testid="pending-invitation-${viewerInvitationIdFirst}"]`,
      { state: "detached" },
    );
    await owner.waitForSelector(
      `[data-testid="invitation-activity-${viewerInvitationIdFirst}"][data-status="declined"]`,
    );
    await owner.locator('[data-testid="pending-invitations-empty"]').waitFor();
    pass("Viewer declined; invitee dialog cleared and owner activity updated live");

    // Re-invite while the viewer dialog stays open; new invite must arrive live.
    await submitInvite(owner, EMAILS.viewer, "viewer");
    await waitInviteSuccess(owner, EMAILS.viewer);
    await waitPendingInvitation(owner, EMAILS.viewer);
    const viewerInvitationIdSecond = await pendingInvitationId(owner, EMAILS.viewer);
    assert.ok(
      viewerInvitationIdSecond && viewerInvitationIdSecond !== viewerInvitationIdFirst,
      "re-invite creates a fresh pending invitation",
    );
    await viewer.waitForSelector(`[data-testid="invitation-item-${viewerInvitationIdSecond}"]`);
    // Dialog remains open with the new invitation item.
    assert.equal(
      await viewer.locator(`[data-testid="invitation-item-${viewerInvitationIdFirst}"]`).count(),
      0,
    );
    pass("re-invite live-delivered into the viewer's open Invitations dialog");

    await viewer.locator(`[data-testid="invitation-accept-${viewerInvitationIdSecond}"]`).click();
    await viewer.waitForURL(`**/floor-plans/${planId}`);
    await viewer.waitForSelector('[data-testid="floor-plan-workspace"]');
    await viewer.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(viewer);
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${viewerUser.id}"][data-role="viewer"]`,
    );
    await owner.waitForSelector(
      `[data-testid="invitation-activity-${viewerInvitationIdSecond}"][data-status="accepted"]`,
    );
    await owner.waitForSelector(
      `[data-testid="share-member-presence-${viewerUser.id}"][data-status="viewing"]`,
    );
    await waitPresence(viewer, ownerUser.id, "viewing");
    await waitPresence(viewer, editorUser.id, "viewing");
    await waitPresence(owner, viewerUser.id, "viewing");
    await waitPresence(editor, viewerUser.id, "viewing");
    pass("Viewer accepted; owner dialog and all three contexts show live presence");

    await closeShareDialog(owner);

    // Viewer list card + mobile list/share dialog.
    await viewer.locator('[data-testid="back-to-floor-plans"]').click();
    await viewer.waitForSelector(`[data-testid="floor-plan-card-${planId}"]`);
    const viewerCard = viewer.locator(`[data-testid="floor-plan-card-${planId}"]`);
    assert.equal(await viewerCard.getAttribute("data-role"), "viewer");
    assert.equal(await viewerCard.getAttribute("data-shared"), "true");
    assert.equal(
      await viewerCard.locator('[data-testid="role-badge"]').getAttribute("data-role"),
      "viewer",
    );
    assert.match(
      norm(await viewerCard.locator(`[data-testid="floor-plan-owner-${planId}"]`).innerText()),
      new RegExp(`Shared by\\s+${NAMES.owner}`, "i"),
    );
    assert.equal(await viewerCard.locator(`[data-testid="delete-floor-plan-${planId}"]`).count(), 0);
    assert.match(
      norm(await viewerCard.locator(`[data-testid="open-floor-plan-${planId}"]`).innerText()),
      /View plan/i,
    );

    await viewer.setViewportSize(MOBILE);
    await delay(250);
    await assertNoHorizontalOverflow(viewer, "viewer mobile list");
    await openShareDialog(viewer, viewer.locator(`[data-testid="share-floor-plan-${planId}"]`));
    const mobileViewerDialogBox = await viewer.locator('[data-testid="share-dialog"]').boundingBox();
    assert.ok(
      mobileViewerDialogBox && mobileViewerDialogBox.x >= -1 && mobileViewerDialogBox.width <= 390,
      `viewer mobile share dialog should fit viewport: ${JSON.stringify(mobileViewerDialogBox)}`,
    );
    await viewer.locator('[data-testid="share-readonly-note"]').waitFor();
    assert.equal(await viewer.locator('[data-testid="invite-email-input"]').count(), 0);
    await viewer.screenshot({
      path: path.join(__dirname, "collaboration-e2e-viewer-mobile-share.png"),
    });
    await closeShareDialog(viewer);
    await viewer.setViewportSize(DESKTOP);
    await delay(200);
    pass("viewer list card has 1-column mobile layout, no overflow and a fitting read-only share dialog");

    await viewer.locator(`[data-testid="open-floor-plan-${planId}"]`).click();
    await viewer.waitForSelector('[data-testid="floor-plan-workspace"]');
    await viewer.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(viewer);

    const viewerWorkspace = viewer.locator('[data-testid="floor-plan-workspace"]');
    assert.equal(await viewerWorkspace.getAttribute("data-access-role"), "viewer");
    assert.equal(await viewerWorkspace.getAttribute("data-can-edit"), "false");
    assert.equal(await viewer.locator('[data-testid="floor-plan-name-input"]').count(), 0);
    await viewer.locator('[data-testid="floor-plan-name-display"]').waitFor();
    assert.match(
      norm(await viewer.locator('[data-testid="workspace-view-only-badge"]').innerText()),
      /View only/i,
    );
    for (const testId of [
      "save-floor-plan",
      "save-status",
      "toolbar-add-room",
      "toggle-snap",
      "tool-draw",
    ]) {
      assert.equal(
        await viewer.locator(`[data-testid="${testId}"]`).count(),
        0,
        `viewer must not see ${testId}`,
      );
    }
    assert.equal(await viewer.locator('[data-testid="tool-select"]').count(), 1);
    assert.equal(await viewer.locator('[data-testid="tool-pan"]').count(), 1);
    assert.equal(
      await viewer.locator('[data-testid="floor-canvas"]').getAttribute("data-read-only"),
      "true",
    );
    await viewer.locator('[data-testid="rooms-view-only-note"]').waitFor();
    assert.equal(await viewer.locator('[data-testid="floor-unit-m"]').isDisabled(), true);
    assert.equal(await viewer.locator('[data-testid="open-add-room"]').count(), 0);
    pass("viewer workspace hides editing controls and shows read-only canvas/rooms notes");

    // Viewer can inspect room properties but controls are disabled.
    await selectRoomRow(viewer, livingId);
    assert.equal(await viewer.locator('[data-testid="room-name-input"]').isDisabled(), true);
    assert.equal(await viewer.locator('[data-testid="room-type-select"]').isDisabled(), true);
    assert.equal(await viewer.locator('[data-testid="open-add-room"]').count(), 0);
    await viewer.locator('[data-testid="inspector-view-only-note"]').waitFor();

    // Library is browsable but placement disabled.
    await viewer.locator('[data-testid="panel-tab-library"]').click();
    await viewer.waitForSelector('[data-testid="library-panel"][data-can-edit="false"]');
    await viewer.locator('[data-testid="library-view-only-note"]').waitFor();
    assert.equal(await viewer.locator('[data-testid="library-search"]').isEnabled(), true);
    const firstPlaceButton = viewer.locator('[data-testid^="add-builtin-"]').first();
    await firstPlaceButton.waitFor();
    assert.equal(await firstPlaceButton.isDisabled(), true);

    // Cost planner is visible but read-only (frozen audit IDs still present).
    await viewer.locator('[data-testid="panel-tab-cost"]').click();
    await viewer.waitForSelector('[data-testid="cost-total"]', { timeout: 20000 });
    await viewer.waitForFunction(() => !document.querySelector('[data-testid="cost-updating"]'), null, {
      timeout: 20000,
    });
    await viewer.locator('[data-testid="cost-view-only-note"]').waitFor();
    assert.equal(
      await viewer.locator('[data-testid="cost-planner"]').getAttribute("data-can-edit"),
      "false",
    );
    assert.equal(await viewer.locator('[data-testid="cost-budget-total"]').isDisabled(), true);
    assert.ok(norm(await viewer.locator('[data-testid="cost-total"]').innerText()).length > 0);
    assert.equal(await viewer.locator('[data-testid="cost-illustrative-note"]').count(), 1);
    pass("viewer can inspect rooms, library and cost planner while every edit control is disabled");

    // Mobile workspace drawers.
    await viewer.setViewportSize(MOBILE);
    await delay(250);
    await assertNoHorizontalOverflow(viewer, "viewer mobile workspace");
    await viewer.locator('[data-testid="open-left-panel"]').click();
    await viewer.waitForSelector('[data-testid="left-drawer"]');
    await viewer.locator('[data-testid="left-drawer"] [data-testid="panel-tab-rooms"]').click();
    await viewer.locator('[data-testid="left-drawer"] [data-testid="rooms-view-only-note"]').waitFor();
    await viewer.locator('[data-testid="close-left-drawer"]').click();
    await viewer.waitForSelector('[data-testid="left-drawer"]', { state: "detached" });
    await viewer.locator('[data-testid="open-right-panel"]').click();
    await viewer.waitForSelector('[data-testid="right-drawer"]');
    await viewer.locator('[data-testid="right-drawer"] [data-testid="cost-view-only-note"]').waitFor();
    await viewer.screenshot({
      path: path.join(__dirname, "collaboration-e2e-viewer-mobile-workspace.png"),
    });
    await viewer.locator('[data-testid="close-right-drawer"]').click();
    await viewer.waitForSelector('[data-testid="right-drawer"]', { state: "detached" });
    await viewer.setViewportSize(DESKTOP);
    await delay(250);
    pass("viewer workspace drawers fit mobile width with read-only notes and no overflow");

    // Viewer 3D whole-floor view still works and can be inspected.
    await viewer.locator('[data-testid="view-mode-3d-floor"]').click();
    await viewer.waitForSelector('[data-testid="view-3d-controls"]');
    await viewer.waitForSelector('[data-testid="floor-3d-view"][data-ready="true"]', {
      timeout: 45000,
    });
    await viewer.locator('[data-testid="toggle-cutaway"]').click();
    await viewer.locator('[data-testid="reset-3d-view"]').click();
    await viewer.screenshot({
      path: path.join(__dirname, "collaboration-e2e-viewer-3d-floor.png"),
    });
    await viewer.locator('[data-testid="view-mode-2d"]').click();
    await viewer.waitForSelector('[data-testid="floor-canvas"]');
    pass("viewer can switch to whole-floor 3D, toggle cutaway/reset and return to 2D");

    // Viewer Room View read-only route.
    await selectRoomRow(viewer, livingId);
    await viewer.locator('[data-testid="view-mode-3d-room"]').click();
    await viewer.waitForURL(`**/floor-plans/${planId}/rooms/${livingId}`);
    await viewer.waitForSelector('[data-testid="plan-room-editor"][data-can-edit="false"]');
    const viewerRoomEditor = viewer.locator('[data-testid="plan-room-editor"]');
    assert.equal(await viewerRoomEditor.getAttribute("data-access-role"), "viewer");
    await viewer.locator('[data-testid="editor-collaboration-bar"]').waitFor();
    assert.match(
      norm(await viewer.locator('[data-testid="editor-view-only-badge"]').innerText()),
      /View only/i,
    );
    assert.equal(await viewer.locator('[data-testid="save-room-view"]').count(), 0);
    assert.equal(await viewer.locator('[data-testid="save-room-view-mobile"]').count(), 0);
    assert.equal(await viewer.locator('[data-testid="room-toggle-snap"]').count(), 0);
    assert.equal(
      await viewer.locator('[data-testid="room-properties-panel"]').getAttribute("data-can-edit"),
      "false",
    );
    await viewer.locator('[data-testid="room-properties-view-only-note"]').waitFor();
    assert.equal(await viewer.locator('[data-testid="room-name-input"]').isDisabled(), true);
    assert.equal(await viewer.locator('[data-testid="room-type-select"]').isDisabled(), true);
    assert.equal(await viewer.locator('[data-testid="room-finish-flooring"]').isDisabled(), true);
    assert.equal(
      await viewer.locator('[data-testid="plan-room-canvas"]').getAttribute("data-read-only"),
      "true",
    );
    await viewer.locator('[data-testid="library-view-only-note"]').waitFor();
    const firstRoomPlaceButton = viewer.locator('[data-testid^="add-builtin-"]').first();
    await firstRoomPlaceButton.waitFor();
    assert.equal(await firstRoomPlaceButton.isDisabled(), true);

    await viewer.locator('[data-testid="open-share-dialog"]').click();
    await viewer.waitForSelector('[data-testid="share-dialog"]');
    await viewer.locator('[data-testid="share-your-access"]').waitFor();
    await viewer.locator('[data-testid="share-readonly-note"]').waitFor();
    assert.equal(await viewer.locator('[data-testid="invite-email-input"]').count(), 0);
    await closeShareDialog(viewer);

    await viewer.locator('[data-testid="editor-view-3d"]').click();
    await viewer.waitForSelector(
      `[data-testid="floor-3d-view"][data-view-mode="room"][data-room-id="${livingId}"][data-ready="true"]`,
      { timeout: 45000 },
    );
    await viewer.locator('[data-testid="room-view-3d-controls"]').waitFor();
    assert.equal(await viewer.locator('[data-testid="room-left-aside"]').count(), 0);
    assert.equal(await viewer.locator('[data-testid="room-right-aside"]').count(), 0);
    await viewer.locator('[data-testid="editor-view-2d"]').click();
    await viewer.locator('[data-testid="back-to-floor-plan"]').click();
    await viewer.waitForSelector('[data-testid="floor-plan-workspace"]');
    await viewer.waitForSelector('[data-testid="floor-canvas"]');
    await viewer.locator('[data-testid="panel-tab-rooms"]').click();
    await selectRoomRow(viewer, livingId);
    await viewer.locator('[data-testid="panel-tab-cost"]').click();
    await viewer.locator('[data-testid="cost-total"]').waitFor({ timeout: 20000 });
    pass("viewer Room View is read-only with disabled finishes/library, usable 3D preview and share info");

    // Direct API write attempt as Viewer is rejected by the backend.
    const viewerPatch = await viewer.evaluate(
      async ({ id, payload }) => {
        const csrf = (await (await fetch("/api/auth/csrf", { credentials: "include" })).json())
          .csrfToken;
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
      { id: planId, payload: { name: "Viewer Hack" } },
    );
    assert.equal(viewerPatch.status, 403, "viewer direct PATCH should be forbidden");
    assert.equal(viewerPatch.body.code, "INSUFFICIENT_ROLE");
    clearErrors(errorsByRole.viewer); // expected 403 response
    pass("direct backend write attempt as Viewer is rejected with 403 INSUFFICIENT_ROLE");

    // -----------------------------------------------------------------------
    // 5. Editor Room View autosave sync -> conflict flow -> clean sync
    // -----------------------------------------------------------------------
    await selectRoomRow(editor, livingId);
    await editor.locator('[data-testid="view-mode-3d-room"]').click();
    await editor.waitForURL(`**/floor-plans/${planId}/rooms/${livingId}`);
    await editor.waitForSelector('[data-testid="plan-room-editor"][data-access-role="editor"]');
    await editor.locator('[data-testid="editor-collaboration-bar"]').waitFor();
    assert.equal(await editor.locator('[data-testid="save-room-view"]').count(), 1);
    assert.equal(await editor.locator('[data-testid="editor-view-only-badge"]').count(), 0);
    assert.equal(await editor.locator('[data-testid="room-name-input"]').isEnabled(), true);

    await editor.locator('[data-testid="room-name-input"]').fill("Living Retreat");
    await editor.locator('[data-testid="room-name-input"]').press("Enter");
    await editor.waitForFunction(
      () => document.querySelector('[data-testid="editor-save-status"]')?.getAttribute("data-status") === "saved",
      null,
      { timeout: 15000 },
    );
    planState = await apiPlan(owner, planId);
    assert.equal(
      planState.floorPlan.rooms.find((room) => room.id === livingId)?.name,
      "Living Retreat",
    );
    await roomRowHasText(owner, livingId, "Living Retreat");
    await owner.waitForFunction(
      () => /updated this floor plan/i.test(document.querySelector('[data-testid="workspace-notice"]')?.textContent ?? ""),
      null,
      { timeout: 10000 },
    );
    pass("Room View autosave renamed Living to Living Retreat and synced live to owner's workspace");

    await editor.locator('[data-testid="back-to-floor-plan"]').click();
    await editor.waitForSelector('[data-testid="floor-plan-workspace"]');
    await editor.waitForSelector('[data-testid="floor-canvas"]');
    await waitRealtime(editor);
    await waitPresence(owner, editorUser.id, "viewing");
    await waitPresence(viewer, editorUser.id, "viewing");

    // Concurrent edit / revision conflict with deterministic PATCH hold.
    planState = await apiPlan(owner, planId);
    const revisionBeforeConflict = planState.floorPlan.revision;
    let resolveIntercepted;
    let releaseHeld;
    const intercepted = new Promise((resolve) => {
      resolveIntercepted = resolve;
    });
    const releasePromise = new Promise((resolve) => {
      releaseHeld = resolve;
    });
    const routeMatcher = (url) => url.pathname === `/api/floor-plans/${planId}`;
    const patchHandler = async (route) => {
      const request = route.request();
      if (request.method() !== "PATCH") return route.continue();
      resolveIntercepted(request.postDataJSON());
      await releasePromise;
      await route.continue();
    };
    await editor.route(routeMatcher, patchHandler);

    const editorNameInput = editor.locator('[data-testid="floor-plan-name-input"]');
    const ownerNameInput = owner.locator('[data-testid="floor-plan-name-input"]');
    await editorNameInput.fill("Editor Local Draft");
    await editorNameInput.press("Enter");
    const editorPayload = await intercepted;
    assert.equal(
      editorPayload.expectedRevision,
      revisionBeforeConflict,
      "editor PATCH carries the current server revision",
    );

    // Presence flips to editing while the editor has unsaved/saving work.
    await waitPresence(owner, editorUser.id, "editing");
    await owner.locator('[data-testid="open-share-dialog"]').click();
    await owner.waitForSelector('[data-testid="share-dialog"]');
    await owner.waitForSelector('[data-testid="share-your-access"]');
    await owner.waitForSelector(
      `[data-testid="share-member-presence-${editorUser.id}"][data-status="editing"]`,
    );
    await owner.waitForSelector(
      `[data-testid="share-member-presence-${viewerUser.id}"][data-status="viewing"]`,
    );
    pass("presence shows Editor as Editing now and Viewer as Viewing now in workspace and ShareDialog");
    await closeShareDialog(owner);

    // Owner saves a newer revision while editor's PATCH is held.
    await ownerNameInput.fill("Owner Live Update");
    await ownerNameInput.press("Enter");
    const ownerSaveResponsePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/floor-plans/${planId}` &&
        response.request().method() === "PATCH",
      { timeout: 15000 },
    );
    await owner.locator('[data-testid="save-floor-plan"]').click();
    const ownerSaveResponse = await ownerSaveResponsePromise;
    assert.equal(ownerSaveResponse.status(), 200);
    const ownerSaveBody = await ownerSaveResponse.json();
    const revisionAfterOwnerSave = ownerSaveBody.floorPlan.revision;
    assert.equal(revisionAfterOwnerSave, revisionBeforeConflict + 1);
    await waitWorkspaceSaved(owner, 15000);

    await editor.waitForSelector('[data-testid="remote-update-banner"]');
    assert.equal(
      await editor.locator('[data-testid="remote-update-banner"]').getAttribute("data-cause"),
      "remote-edit",
    );
    assert.match(
      norm(await editor.locator('[data-testid="remote-update-banner"]').innerText()),
      new RegExp(`${NAMES.owner} saved newer changes`, "i"),
    );
    assert.equal(await editorNameInput.inputValue(), "Editor Local Draft");
    pass("owner manual save while editor has draft raises remote-update banner without overwriting draft");

    // Release the stale editor PATCH -> 409 conflict.
    const conflictResponsePromise = editor.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/floor-plans/${planId}` &&
        response.request().method() === "PATCH" &&
        (response.request().postData() ?? "").includes("Editor Local Draft"),
      { timeout: 15000 },
    );
    releaseHeld();
    const conflictResponse = await conflictResponsePromise;
    assert.equal(conflictResponse.status(), 409, "stale editor PATCH should return 409");
    const conflictBody = await conflictResponse.json();
    assert.equal(conflictBody.code, "REVISION_CONFLICT");
    assert.equal(conflictBody.conflict.currentRevision, revisionAfterOwnerSave);
    await editor.unroute(routeMatcher, patchHandler);

    await editor.waitForSelector('[data-testid="conflict-banner"]');
    assert.equal(
      await editor.locator('[data-testid="conflict-banner"]').getAttribute("data-current-revision"),
      String(revisionAfterOwnerSave),
    );
    assert.match(
      norm(await editor.locator('[data-testid="conflict-banner"]').innerText()),
      new RegExp(`by ${NAMES.owner}`, "i"),
    );
    assert.match(
      norm(await editor.locator('[data-testid="conflict-banner"]').innerText()),
      /Reload latest version/i,
    );
    assert.equal(await editor.locator('[data-testid="remote-update-banner"]').count(), 0);
    planState = await apiPlan(owner, planId);
    assert.equal(planState.floorPlan.name, "Owner Live Update");
    assert.equal(planState.floorPlan.revision, revisionAfterOwnerSave);
    pass("stale save rejected with 409 REVISION_CONFLICT, conflict banner shown, remote record preserved");

    await editor.locator('[data-testid="conflict-reload-latest"]').click();
    await editor.waitForSelector('[data-testid="conflict-banner"]', { state: "detached" });
    await waitInputValue(editorNameInput, "Owner Live Update");
    await waitWorkspaceSaved(editor);
    pass("conflict reload pulls latest server version and restores clean save state");

    // Clean autosave from editor propagates to owner in real time.
    await editorNameInput.fill("Editor Synced Update");
    await editorNameInput.press("Enter");
    await waitWorkspaceSaved(editor, 15000);
    await waitInputValue(ownerNameInput, "Editor Synced Update");
    planState = await apiPlan(owner, planId);
    assert.equal(planState.floorPlan.name, "Editor Synced Update");
    assert.equal(planState.floorPlan.revision, revisionAfterOwnerSave + 1);
    await waitPresence(owner, editorUser.id, "viewing");
    await waitWorkspaceSaved(owner);
    pass("clean editor autosave synced reviewable changes live to the clean owner page");

    // -----------------------------------------------------------------------
    // 6. Live role change Editor -> Viewer -> Editor
    // -----------------------------------------------------------------------
    await owner.locator('[data-testid="open-share-dialog"]').click();
    await owner.waitForSelector('[data-testid="share-dialog"]');
    await owner.waitForSelector('[data-testid="share-your-access"]');
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${editorUser.id}"][data-role="editor"]`,
    );
    await owner
      .locator(`[data-testid="member-role-select-${editorUser.id}"]`)
      .selectOption("viewer");
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${editorUser.id}"][data-role="viewer"]`,
    );
    await editor.waitForFunction(
      () =>
        document.querySelector('[data-testid="floor-plan-workspace"]')?.getAttribute("data-access-role") ===
          "viewer" &&
        document.querySelector('[data-testid="floor-plan-workspace"]')?.getAttribute("data-can-edit") ===
          "false",
      null,
      { timeout: 15000 },
    );
    assert.equal(await editor.locator('[data-testid="save-floor-plan"]').count(), 0);
    await editor.locator('[data-testid="workspace-view-only-badge"]').waitFor();
    await waitPresence(owner, editorUser.id, "viewing");
    await owner.waitForFunction(
      (id) => {
        const node = [...document.querySelectorAll('[data-testid="presence-member"]')].find(
          (entry) => entry.getAttribute("data-user-id") === id,
        );
        return node?.getAttribute("data-role") === "viewer";
      },
      editorUser.id,
      { timeout: 10000 },
    );

    await owner
      .locator(`[data-testid="member-role-select-${editorUser.id}"]`)
      .selectOption("editor");
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${editorUser.id}"][data-role="editor"]`,
    );
    await editor.waitForFunction(
      () =>
        document.querySelector('[data-testid="floor-plan-workspace"]')?.getAttribute("data-access-role") ===
          "editor" &&
        document.querySelector('[data-testid="floor-plan-workspace"]')?.getAttribute("data-can-edit") ===
          "true",
      null,
      { timeout: 15000 },
    );
    await editor.locator('[data-testid="save-floor-plan"]').waitFor();
    await owner.waitForFunction(
      (id) => {
        const node = [...document.querySelectorAll('[data-testid="presence-member"]')].find(
          (entry) => entry.getAttribute("data-user-id") === id,
        );
        return node?.getAttribute("data-role") === "editor";
      },
      editorUser.id,
      { timeout: 10000 },
    );
    await closeShareDialog(owner);
    pass("live role changes demote Editor to read-only Viewer and restore Editor permissions");

    // -----------------------------------------------------------------------
    // 7. Offline disconnect / reconnect catch-up
    // -----------------------------------------------------------------------
    planState = await apiPlan(owner, planId);
    const revisionBeforeOffline = planState.floorPlan.revision;
    await editorSession.context.setOffline(true);
    await waitNotRealtimeConnected(editor, 70000);
    await waitPresenceAbsent(owner, editorUser.id, 20000);
    pass("offline context leaves real-time state and presence");

    await ownerNameInput.fill("Owner Offline Catchup");
    await ownerNameInput.press("Enter");
    const offlineSaveResponsePromise = owner.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === `/api/floor-plans/${planId}` &&
        response.request().method() === "PATCH",
      { timeout: 15000 },
    );
    await owner.locator('[data-testid="save-floor-plan"]').click();
    const offlineSaveResponse = await offlineSaveResponsePromise;
    assert.equal(offlineSaveResponse.status(), 200);
    await waitWorkspaceSaved(owner, 15000);
    planState = await apiPlan(owner, planId);
    assert.equal(planState.floorPlan.name, "Owner Offline Catchup");
    assert.equal(planState.floorPlan.revision, revisionBeforeOffline + 1);
    assert.notEqual(await editorNameInput.inputValue(), "Owner Offline Catchup");
    pass("owner saves new revision while editor is offline");

    await editorSession.context.setOffline(false);
    await waitRealtime(editor, "connected", 30000);
    await waitInputValue(editorNameInput, "Owner Offline Catchup", 20000);
    await waitWorkspaceSaved(editor, 15000);
    await waitPresence(owner, editorUser.id, "viewing");
    clearErrors(editorSession.errors);
    pass("reconnect join ack detects stale revision and reloads the latest plan automatically");

    // -----------------------------------------------------------------------
    // 8. Owner mobile share dialog
    // -----------------------------------------------------------------------
    await owner.setViewportSize(MOBILE);
    await delay(250);
    await assertNoHorizontalOverflow(owner, "owner mobile workspace");
    await owner.locator('[data-testid="open-share-dialog"]').click();
    await owner.waitForSelector('[data-testid="share-dialog"]');
    await owner.waitForSelector('[data-testid="share-your-access"]');
    const mobileOwnerDialogBox = await owner.locator('[data-testid="share-dialog"]').boundingBox();
    assert.ok(
      mobileOwnerDialogBox && mobileOwnerDialogBox.x >= -1 && mobileOwnerDialogBox.width <= 390,
      `owner mobile share dialog should fit viewport: ${JSON.stringify(mobileOwnerDialogBox)}`,
    );
    await owner.locator('[data-testid="invite-email-input"]').waitFor();
    await owner.locator('[data-testid="invite-role-select"]').waitFor();
    await owner.locator('[data-testid="send-invitation"]').waitFor();
    await owner.locator('[data-testid="share-member-row"]').first().waitFor();
    await owner.screenshot({
      path: path.join(__dirname, "collaboration-e2e-owner-mobile-share.png"),
    });
    await closeShareDialog(owner);
    await owner.setViewportSize(DESKTOP);
    await delay(250);
    pass("owner mobile workspace and ShareDialog fit 390px viewport with invite controls");

    // -----------------------------------------------------------------------
    // 9. Live member removal revokes viewer access
    // -----------------------------------------------------------------------
    await openShareDialog(owner, owner.locator('[data-testid="open-share-dialog"]'));
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${viewerUser.id}"][data-role="viewer"]`,
    );
    await owner.locator(`[data-testid="remove-member-${viewerUser.id}"]`).click();
    await owner.waitForSelector(`[data-testid="confirm-remove-panel-${viewerUser.id}"]`);
    await owner.locator(`[data-testid="confirm-remove-member-${viewerUser.id}"]`).click();
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${viewerUser.id}"]`,
      { state: "detached" },
    );
    await owner.waitForSelector('[data-testid="share-action-message"]');
    assert.match(
      norm(await owner.locator('[data-testid="share-action-message"]').innerText()),
      /Collaborator removed/i,
    );
    await viewer.waitForSelector('[data-testid="floor-plan-access-blocked"][data-reason="removed"]');
    assert.match(
      norm(await viewer.locator('[data-testid="floor-plan-access-blocked"]').innerText()),
      /access was removed/i,
    );
    await waitPresenceAbsent(owner, viewerUser.id, 10000);
    await closeShareDialog(owner);

    await viewer.locator('[data-testid="floor-plan-blocked-back"]').click();
    await viewer.waitForSelector('[data-testid="floor-plans-empty"]');
    assert.equal(await viewer.locator(`[data-testid="floor-plan-card-${planId}"]`).count(), 0);
    const removedAccess = await apiGetPlan(viewer, planId);
    assert.equal(removedAccess.status, 404, "removed member gets non-disclosing 404 on plan GET");
    clearErrors(errorsByRole.viewer); // expected 404 response
    pass("removing viewer evicts their socket, shows access blocked, clears list and rejects API access");

    // -----------------------------------------------------------------------
    // 10. Ownership transfer -> new owner deletes plan -> live deletion
    // -----------------------------------------------------------------------
    await openShareDialog(owner, owner.locator('[data-testid="open-share-dialog"]'));
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${editorUser.id}"][data-role="editor"]`,
    );
    await owner.locator(`[data-testid="transfer-ownership-${editorUser.id}"]`).click();
    await owner.waitForSelector(`[data-testid="confirm-transfer-panel-${editorUser.id}"]`);
    await owner.locator(`[data-testid="confirm-transfer-ownership-${editorUser.id}"]`).click();
    await owner.waitForSelector('[data-testid="share-action-message"]');
    assert.match(
      norm(await owner.locator('[data-testid="share-action-message"]').innerText()),
      /Ownership transferred/i,
    );
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${editorUser.id}"][data-role="owner"]`,
    );
    await owner.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${ownerUser.id}"][data-role="editor"]`,
    );
    await owner.locator('[data-testid="share-readonly-note"]').waitFor();
    assert.equal(await owner.locator('[data-testid="invite-email-input"]').count(), 0);
    assert.equal(
      await owner.locator('[data-testid="floor-plan-workspace"]').getAttribute("data-access-role"),
      "editor",
    );
    await editor.waitForFunction(
      () =>
        document.querySelector('[data-testid="floor-plan-workspace"]')?.getAttribute("data-access-role") ===
        "owner",
      null,
      { timeout: 15000 },
    );
    await waitPresence(owner, editorUser.id, "viewing");
    await owner.waitForFunction(
      (id) => {
        const node = [...document.querySelectorAll('[data-testid="presence-member"]')].find(
          (entry) => entry.getAttribute("data-user-id") === id,
        );
        return node?.getAttribute("data-role") === "owner";
      },
      editorUser.id,
      { timeout: 10000 },
    );
    await closeShareDialog(owner);

    // New owner can manage sharing.
    await openShareDialog(editor, editor.locator('[data-testid="open-share-dialog"]'));
    await editor.locator('[data-testid="invite-email-input"]').waitFor();
    await editor.waitForSelector(
      `[data-testid="share-member-row"][data-user-id="${ownerUser.id}"][data-role="editor"]`,
    );
    assert.equal(await editor.locator('[data-testid="share-readonly-note"]').count(), 0);
    await editor.locator(`[data-testid="remove-member-${ownerUser.id}"]`).waitFor();
    await closeShareDialog(editor);
    pass("ownership transfer swaps roles live, old owner becomes Editor and new owner gains controls");

    await editor.locator('[data-testid="back-to-floor-plans"]').click();
    await editor.waitForSelector(`[data-testid="floor-plan-card-${planId}"]`);
    const newOwnerCard = editor.locator(`[data-testid="floor-plan-card-${planId}"]`);
    assert.equal(await newOwnerCard.getAttribute("data-role"), "owner");
    assert.equal(await newOwnerCard.getAttribute("data-shared"), "false");
    await newOwnerCard.locator(`[data-testid="delete-floor-plan-${planId}"]`).waitFor();
    await editor.locator(`[data-testid="delete-floor-plan-${planId}"]`).click();
    await editor.waitForSelector('[data-testid="confirm-delete-floor-plan"]');
    await editor.locator('[data-testid="confirm-delete-floor-plan"]').click();
    await editor.waitForSelector(`[data-testid="floor-plan-card-${planId}"]`, { state: "detached" });
    await editor.waitForSelector('[data-testid="floor-plans-empty"]');

    // Old owner had the workspace open and is notified live.
    await owner.waitForSelector('[data-testid="floor-plan-access-blocked"][data-reason="deleted"]');
    assert.match(
      norm(await owner.locator('[data-testid="floor-plan-access-blocked"]').innerText()),
      /was deleted/i,
    );
    const deletedGet = await apiGetPlan(editor, planId);
    assert.equal(deletedGet.status, 404);
    clearErrors(errorsByRole.editor); // expected 404 response
    pass("new owner deleted the plan; old owner workspace was blocked live and API returns 404");

    // Final clean checks (allow harmless WebGL warnings from 3D views).
    assertClean(errorsByRole.owner, "owner", { allow: [/WebGL/i] });
    assertClean(errorsByRole.editor, "editor", {
      allow: [/WebGL/i, /ERR_INTERNET_DISCONNECTED/i, /WebSocket/i, /net::ERR_FAILED/i],
    });
    assertClean(errorsByRole.viewer, "viewer", { allow: [/WebGL/i] });
    const auth401 = /Failed to load resource: the server responded with a status of 401/i;
    assertClean(errorsByRole.outsider, "outsider", { allow: [auth401] });
    assertClean(errorsByRole.anonymous, "anonymous", { allow: [auth401] });
    assertClean(errorsByRole.expired, "expired", { allow: [auth401] });
    pass("no unexpected browser console or page errors across all contexts");

    // Persist a small run artifact for verification.
    fs.writeFileSync(
      path.join(__dirname, "collaboration-e2e.last-run.json"),
      JSON.stringify(
        {
          passed,
          suffix,
          planId,
          ownerId: ownerUser.id,
          editorId: editorUser.id,
          viewerId: viewerUser.id,
          outsiderId: outsiderUser.id,
          finishedAt: new Date().toISOString(),
        },
        null,
        2,
      ),
    );
    console.log(`\nALL ${passed} COLLABORATION E2E CHECKS PASSED`);
  } catch (error) {
    console.error("\nCOLLABORATION E2E FAILED:");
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
    // Scoped cleanup: remove only accounts/plans/invitations created by this run.
    try {
      await mongoose.connect(MONGO_URI);
      const db = mongoose.connection.db;
      const emailPattern = new RegExp(
        `^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`,
      );
      const users = await db
        .collection("users")
        .find({ email: { $regex: emailPattern } })
        .project({ _id: 1 })
        .toArray();
      const userIds = users.map((entry) => entry._id);
      const plans = userIds.length
        ? await db
            .collection("floorplans")
            .find({ user: { $in: userIds } })
            .project({ _id: 1 })
            .toArray()
        : [];
      const planIds = plans.map((entry) => entry._id);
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
        deletedInvitations.deletedCount
      ) {
        console.log(
          `CLEANUP  users=${deletedUsers.deletedCount} plans=${deletedPlans.deletedCount} invitations=${deletedInvitations.deletedCount}`,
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
