/*
 * Floor plan E2E:
 * - List empty state, create dialog validation, unit switching and persisted cards
 * - Card share dialog and delete confirmation (cancel + confirm)
 * - Workspace room dialog validation, plan/room rename, duplicate, delete and reload
 * - Failed autosave banner with retry and manual save
 * - Unsaved-changes exit dialog: stay, leave without saving, save and leave
 * - Cost planner estimates, budgets, room scope, alternatives and reload
 * - 3D floor view empty state, rendered room mesh, cutaway and reset
 * - Viewer invite/accept flow with read-only workspace and shared list card
 * - Mobile drawers for rooms/library and inspector/cost without overflow
 * - Not-found page and load-error retry recovery
 *
 * Run as part of: node tests/run-e2e.cjs
 * Or directly:     node tests/floorplan-e2e.cjs
 */
const assert = require("node:assert/strict");
const { runSuite } = require("./support/harness.cjs");
const app = require("./support/app.cjs");

const scope = app.createScope("floorplan");

function waitSaved(page, timeout = 15000) {
  return page.waitForFunction(
    () =>
      document.querySelector('[data-testid="save-status"]')?.getAttribute("data-status") ===
      "saved",
    null,
    { timeout },
  );
}

async function waitWorkspace(page, { timeout = 20000 } = {}) {
  await page.locator('[data-testid="floor-plan-workspace"]').waitFor({
    state: "visible",
    timeout,
  });
  await page.locator('[data-testid="floor-canvas"]').waitFor({ state: "visible", timeout });
}

async function openFloorPlanList(page, baseURL) {
  await app.gotoApp(page, baseURL, "/floor-plans");
  await page
    .locator('[data-testid="floor-plans-loading"]')
    .waitFor({ state: "detached", timeout: 20000 });
}

async function planState(page, planId) {
  const data = await app.api.getFloorPlan(page, planId);
  return data.floorPlan;
}

async function waitPlanState(page, planId, predicate, label = "floor plan state") {
  const data = await app.savedPlanState(page, planId, predicate, label);
  return data.floorPlan;
}

function roomByName(plan, name) {
  return (plan.rooms ?? []).find((room) => room.name === name) ?? null;
}

async function metaText(page) {
  return app.norm(await page.locator('[data-testid="floor-plan-meta"]').innerText());
}

function moneyNumber(text) {
  const digits = String(text).replace(/[^\d.]/g, "");
  assert.ok(digits.length > 0, `No numeric amount found in "${text}"`);
  return Number(digits);
}

async function openAddRoomDialog(page) {
  await page.locator('[data-testid="toolbar-add-room"]').click();
  await page.locator('[data-testid="add-room-dialog"]').waitFor({ state: "visible" });
}

async function submitAddRoom(page) {
  await page.locator('[data-testid="add-room-submit"]').click();
}

async function inviteToPlan(ownerPage, email, role) {
  await ownerPage.locator('[data-testid="open-share-dialog"]').click();
  await ownerPage.locator('[data-testid="share-dialog"]').waitFor({ state: "visible" });
  await ownerPage.locator('[data-testid="invite-email-input"]').fill(email);
  await ownerPage.locator('[data-testid="invite-role-select"]').selectOption(role);
  await ownerPage.locator('[data-testid="send-invitation"]').click();
  await ownerPage.waitForFunction(
    (targetEmail) => {
      const node = document.querySelector('[data-testid="invite-success"]');
      return Boolean(node && (node.textContent ?? "").includes(targetEmail));
    },
    email,
    { timeout: 10000 },
  );
  const pendingRow = ownerPage
    .locator('[data-testid^="pending-invitation-"]')
    .filter({ hasText: email })
    .first();
  await pendingRow.waitFor({ state: "visible", timeout: 10000 });
  const invitationId = await pendingRow.getAttribute("data-invitation-id");
  assert.ok(invitationId, "pending invitation row should expose data-invitation-id");
  return invitationId;
}

runSuite({
  name: "floorplan-e2e",
  async teardown() {
    try {
      const summary = await scope.cleanup();
      console.log(`cleanup floorplan-e2e: ${JSON.stringify(summary)}`);
    } finally {
      await app.disconnectDb();
    }
  },
  // Anonymous visitors probe /api/auth/me and correctly get a 401; WebGL
  // implementations may log driver-specific warnings that are not app errors.
  allow: {
    console: [/WebGL/i, /status of 401.*\/api\/auth\/me/],
    responses: [/^401 GET .*\/api\/auth\/me$/],
  },
  tests: [
    {
      name: "floor plan list empty state, create dialog validation, unit switch and persisted card",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "create",
          name: "E2E Plan Creator",
        });
        const { page } = user;
        try {
          await openFloorPlanList(page, t.baseURL);
          const empty = page.locator('[data-testid="floor-plans-empty"]');
          await empty.waitFor({ state: "visible" });
          assert.match(app.norm(await empty.innerText()), /Your first layout starts here/);
          assert.equal(
            app.norm(await page.locator('[data-testid="floor-plans-count"]').innerText()),
            "No floor plans yet",
          );

          await page.locator('[data-testid="open-create-floor-plan"]').click();
          await page.locator("#create-floor-plan-title").waitFor({ state: "visible" });
          const dialog = page.locator("dialog[open]");
          const nameInput = page.locator('[data-testid="create-floor-plan-name"]');
          const widthInput = page.locator('[data-testid="create-floor-plan-width"]');
          const lengthInput = page.locator('[data-testid="create-floor-plan-length"]');

          // Blank name is rejected before any request is sent.
          await page.locator('[data-testid="create-floor-plan-submit"]').click();
          await page.waitForFunction(
            () =>
              document
                .querySelector('[data-testid="create-floor-plan-name"]')
                ?.getAttribute("aria-invalid") === "true",
          );
          assert.match(app.norm(await dialog.innerText()), /Give your floor plan a name\./);

          // Out-of-range dimensions surface inline bounds messages.
          await nameInput.fill("Feet Studio");
          await widthInput.fill("0.2");
          await lengthInput.fill("999");
          await page.locator('[data-testid="create-floor-plan-submit"]').click();
          const boundsText = app.norm(await dialog.innerText());
          assert.match(boundsText, /Enter a width between 1 and 60 metres\./);
          assert.match(boundsText, /Enter a length between 1 and 60 metres\./);

          // Switching to feet swaps in feet defaults and labels.
          await page.locator('[data-testid="create-unit-ft"]').click();
          assert.equal(await widthInput.inputValue(), "40");
          assert.equal(await lengthInput.inputValue(), "32");
          assert.match(app.norm(await dialog.innerText()), /Floor width \(ft\)/);
          await widthInput.fill("30");
          await lengthInput.fill("24");
          await page.locator('[data-testid="create-floor-plan-submit"]').click();
          await page.waitForURL((url) =>
            /^\/floor-plans\/[a-f0-9]{24}$/i.test(new URL(url).pathname),
          );
          const planId = app.pathId(page, /^\/floor-plans\/([a-f0-9]{24})$/i);
          scope.rememberPlan(planId);
          await waitWorkspace(page);
          assert.equal(await metaText(page), "30 \u00d7 24 ft \u00b7 0 rooms");
          const state = await planState(page, planId);
          assert.equal(state.name, "Feet Studio");
          assert.equal(state.unit, "ft");
          assert.equal(state.width, 30);
          assert.equal(state.length, 24);
          assert.equal(state.rooms.length, 0);

          // The saved plan appears as a card in the list.
          await page.locator('[data-testid="back-to-floor-plans"]').click();
          await page.waitForURL((url) => new URL(url).pathname === "/floor-plans");
          await page
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached" });
          const card = page.locator(`[data-testid="floor-plan-card-${planId}"]`);
          await card.waitFor({ state: "visible" });
          assert.equal(await card.getAttribute("data-floor-plan-name"), "Feet Studio");
          assert.equal(await card.getAttribute("data-role"), "owner");
          assert.equal(await card.getAttribute("data-shared"), "false");
          const cardText = app.norm(await card.innerText());
          assert.match(cardText, /Feet Studio/);
          assert.match(cardText, /30 \u00d7 24 ft overall floor/);
          assert.match(
            app.norm(await card.locator('[data-testid="plan-card-estimate"]').innerText()),
            /\u20b9/,
          );
          assert.equal(
            app.norm(await page.locator('[data-testid="floor-plans-count"]').innerText()),
            "1 plan saved",
          );

          // Reload keeps the card and its values.
          await page.reload({ waitUntil: "domcontentloaded" });
          await page
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached", timeout: 20000 });
          const reloadedCard = page.locator(`[data-testid="floor-plan-card-${planId}"]`);
          await reloadedCard.waitFor({ state: "visible" });
          assert.match(app.norm(await reloadedCard.innerText()), /Feet Studio/);
          assert.match(app.norm(await reloadedCard.innerText()), /30 \u00d7 24 ft/);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "floor plan list share dialog and delete confirmation cancel and persist",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "list",
          name: "E2E List Owner",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Gallery Plan",
            width: 14,
            length: 9,
          });
          await waitWorkspace(page);
          await page.locator('[data-testid="back-to-floor-plans"]').click();
          await page.waitForURL((url) => new URL(url).pathname === "/floor-plans");
          await page
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached" });
          const card = page.locator(`[data-testid="floor-plan-card-${planId}"]`);
          await card.waitFor({ state: "visible" });
          assert.equal(
            app.norm(await page.locator('[data-testid="floor-plans-count"]').innerText()),
            "1 plan saved",
          );
          assert.match(app.norm(await card.innerText()), /14 \u00d7 9 m overall floor/);
          assert.equal(
            app.norm(await card.locator(`[data-testid="open-floor-plan-${planId}"]`).innerText()),
            "Open plan",
          );

          // Owner share dialog opens from the card and can invite.
          await page.locator(`[data-testid="share-floor-plan-${planId}"]`).click();
          await page.locator('[data-testid="share-dialog"]').waitFor({ state: "visible" });
          const accessText = app.norm(
            await page.locator('[data-testid="share-your-access"]').innerText(),
          );
          assert.match(accessText, /Your access/i);
          assert.match(accessText, /Owner/i);
          await page.locator('[data-testid="invite-email-input"]').waitFor({ state: "visible" });
          await page.locator('[data-testid="share-dialog-close"]').click();
          await page.locator('[data-testid="share-dialog"]').waitFor({ state: "detached" });

          // Cancel delete keeps the plan.
          await page.locator(`[data-testid="delete-floor-plan-${planId}"]`).click();
          await page.locator("#delete-floor-plan-title").waitFor({ state: "visible" });
          assert.match(
            app.norm(await page.locator("#delete-floor-plan-title").innerText()),
            /Delete Gallery Plan\?/,
          );
          await page.getByRole("button", { name: "Keep plan", exact: true }).click();
          await page.locator("#delete-floor-plan-title").waitFor({ state: "detached" });
          await card.waitFor({ state: "visible" });

          // Confirming delete removes the plan and shows the empty state.
          await page.locator(`[data-testid="delete-floor-plan-${planId}"]`).click();
          await page.locator("#delete-floor-plan-title").waitFor({ state: "visible" });
          await page.locator('[data-testid="confirm-delete-floor-plan"]').click();
          await card.waitFor({ state: "detached", timeout: 15000 });
          await page.locator('[data-testid="floor-plans-empty"]').waitFor({ state: "visible" });
          assert.equal(
            app.norm(await page.locator('[data-testid="floor-plans-count"]').innerText()),
            "No floor plans yet",
          );
          await page
            .getByRole("status")
            .filter({ hasText: "Floor plan deleted." })
            .first()
            .waitFor({ state: "visible" });
          const list = await app.api.listFloorPlans(page);
          assert.equal(list.floorPlans.length, 0);

          // Deletion persists across reload.
          await page.reload({ waitUntil: "domcontentloaded" });
          await page
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached" });
          await page.locator('[data-testid="floor-plans-empty"]').waitFor({ state: "visible" });
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "workspace room dialog validation, plan and room rename, duplicate, delete and reload",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "rooms",
          name: "E2E Room Planner",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Suite Floor",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          assert.equal(await metaText(page), "12 \u00d7 10 m \u00b7 0 rooms");

          await openAddRoomDialog(page);
          const nameField = page.locator('[data-testid="add-room-name"]');
          const widthField = page.locator('[data-testid="add-room-width"]');
          const lengthField = page.locator('[data-testid="add-room-length"]');
          const addError = page.locator('[data-testid="add-room-error"]');

          // Blank room name.
          await nameField.fill("");
          await submitAddRoom(page);
          await addError.waitFor({ state: "visible" });
          assert.match(app.norm(await addError.innerText()), /Give the room a name\./);

          // Too-small side.
          await nameField.fill("Living Room");
          await widthField.fill("0.1");
          await lengthField.fill("3");
          await submitAddRoom(page);
          await page.waitForFunction(
            () =>
              /Each side must be at least 0\.3 m\./.test(
                document.querySelector('[data-testid="add-room-error"]')?.textContent ?? "",
              ),
          );

          // Larger than the floor.
          await widthField.fill("15");
          await lengthField.fill("3");
          await submitAddRoom(page);
          await page.waitForFunction(
            () =>
              /A room must fit inside the 12 \u00d7 10 m floor\./.test(
                document.querySelector('[data-testid="add-room-error"]')?.textContent ?? "",
              ),
          );

          // Square shape hides the length field and previews placement.
          await page.locator('[data-testid="add-room-shape-square"]').click();
          assert.equal(await lengthField.count(), 0);
          assert.equal(await addError.count(), 0);
          await widthField.fill("3");
          const previewText = app.norm(
            await page.locator('[data-testid="add-room-preview"]').innerText(),
          );
          assert.match(previewText, /Placement preview/);
          assert.match(previewText, /Fits in open space at/);

          // Custom shape shows the drawing note and changes submit label.
          await page.locator('[data-testid="add-room-shape-custom"]').click();
          await page.locator('[data-testid="add-room-custom-note"]').waitFor({ state: "visible" });
          assert.equal(
            app.norm(await page.locator('[data-testid="add-room-submit"]').innerText()),
            "Start drawing on 2D plan",
          );

          // Add a valid rectangular room.
          await page.locator('[data-testid="add-room-shape-rectangle"]').click();
          await nameField.fill("Living Room");
          await page.locator('[data-testid="add-room-type"]').selectOption("living");
          await widthField.fill("4");
          await lengthField.fill("3");
          await submitAddRoom(page);
          await page.locator('[data-testid="add-room-dialog"]').waitFor({ state: "hidden" });
          const notice = page.locator('[data-testid="workspace-notice"]');
          await notice.waitFor({ state: "visible" });
          assert.match(app.norm(await notice.innerText()), /Living Room added\./);
          const afterFirst = await waitPlanState(
            page,
            planId,
            (p) => p.rooms?.length === 1,
            "first room saved",
          );
          await waitSaved(page);
          assert.equal(await metaText(page), "12 \u00d7 10 m \u00b7 1 room");
          const living = afterFirst.rooms[0];
          assert.equal(living.name, "Living Room");

          // Add a second room through the shared helper.
          await app.addRoomViaWorkspace(page, {
            name: "Kitchen",
            type: "kitchen",
            width: 3,
            length: 3,
          });
          const afterSecond = await waitPlanState(
            page,
            planId,
            (p) => p.rooms?.length === 2,
            "second room saved",
          );
          await waitSaved(page);
          const kitchen = roomByName(afterSecond, "Kitchen");
          assert.ok(kitchen, "Kitchen room should be saved");
          assert.match(await metaText(page), /2 rooms$/);

          // A blank plan name is rejected and restored; a real rename commits on Enter.
          const nameInput = page.locator('[data-testid="floor-plan-name-input"]');
          await nameInput.click();
          await nameInput.fill("");
          await nameInput.press("Enter");
          assert.equal(await nameInput.inputValue(), "Suite Floor");
          assert.equal((await planState(page, planId)).name, "Suite Floor");

          await nameInput.click();
          await nameInput.fill("Renamed Floor");
          await nameInput.press("Enter");
          await waitPlanState(page, planId, (p) => p.name === "Renamed Floor", "plan rename saved");
          await waitSaved(page);

          // Room rename from the inspector.
          await page.locator(`[data-testid="room-row-${living.id}"]`).click();
          await page
            .locator(`[data-testid="room-inspector"][data-room-id="${living.id}"]`)
            .waitFor({ state: "visible" });
          const roomNameField = page.locator('[data-testid="room-name-input"]');
          await roomNameField.fill("Lounge");
          await roomNameField.press("Enter");
          await waitPlanState(
            page,
            planId,
            (p) => roomByName(p, "Lounge") !== null,
            "room rename saved",
          );
          await waitSaved(page);
          assert.equal(
            await page.locator(`[data-testid="room-row-${living.id}"]`).getAttribute("data-room-name"),
            "Lounge",
          );

          // Duplicate the selected room into open floor space.
          await page.locator(`[data-testid="duplicate-room-${living.id}"]`).click();
          const afterDuplicate = await waitPlanState(
            page,
            planId,
            (p) => p.rooms?.length === 3,
            "duplicated room saved",
          );
          await waitSaved(page);
          const copy = roomByName(afterDuplicate, "Lounge copy");
          assert.ok(copy, "Duplicated room should be named 'Lounge copy'");
          assert.match(app.norm(await notice.innerText()), /Duplicated as Lounge copy\./);
          await page.locator(`[data-testid="room-row-${copy.id}"]`).waitFor({ state: "visible" });

          // Delete the duplicate.
          await page.locator(`[data-testid="delete-room-${copy.id}"]`).click();
          const afterDelete = await waitPlanState(
            page,
            planId,
            (p) => p.rooms?.length === 2 && !roomByName(p, "Lounge copy"),
            "room deletion saved",
          );
          await waitSaved(page);
          assert.match(app.norm(await notice.innerText()), /Lounge copy removed\./);
          assert.equal(await page.locator(`[data-testid="room-row-${copy.id}"]`).count(), 0);
          assert.ok(roomByName(afterDelete, "Lounge"));
          assert.ok(roomByName(afterDelete, "Kitchen"));

          // Reload keeps plan name, rooms and the room rename.
          await page.reload({ waitUntil: "domcontentloaded" });
          await waitWorkspace(page);
          assert.equal(await page.locator('[data-testid="floor-plan-name-input"]').inputValue(), "Renamed Floor");
          assert.match(await metaText(page), /2 rooms$/);
          await page.locator(`[data-testid="room-row-${living.id}"]`).waitFor({ state: "visible" });
          await page.locator(`[data-testid="room-row-${kitchen.id}"]`).waitFor({ state: "visible" });
          assert.equal(
            await page.locator(`[data-testid="room-row-${living.id}"]`).getAttribute("data-room-name"),
            "Lounge",
          );
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "failed autosave banner, retry save and manual save persist changes",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "save",
          name: "E2E Save Tester",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Save Retry Plan",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          await app.addRoomViaWorkspace(page, {
            name: "Studio",
            type: "living",
            width: 3,
            length: 3,
          });
          await waitPlanState(page, planId, (p) => p.rooms?.length === 1, "initial room saved");
          await waitSaved(page);

          let failSaves = 1;
          const detailRoute = new RegExp(`/api/floor-plans/${planId}(\\?|$)`);
          await page.route(detailRoute, async (route) => {
            const req = route.request();
            if (req.method() === "PATCH" && failSaves > 0) {
              failSaves -= 1;
              await route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                  status: "error",
                  code: "SAVE_FAILED",
                  message: "Simulated save outage.",
                }),
              });
              return;
            }
            await route.continue();
          });
          t.allow({
            responses: [/^500 PATCH .*\/api\/floor-plans\//],
            console: [/Failed to load resource: the server responded with a status of 500/],
          });

          const nameInput = page.locator('[data-testid="floor-plan-name-input"]');
          await nameInput.click();
          await nameInput.fill("Retry Renamed");
          await nameInput.press("Enter");
          const errorBar = page.locator('[data-testid="save-error-bar"]');
          await errorBar.waitFor({ state: "visible", timeout: 15000 });
          const errorText = app.norm(await errorBar.innerText());
          assert.match(errorText, /Your latest changes aren.t saved\./);
          assert.match(errorText, /Simulated save outage\./);
          assert.equal(
            await page.locator('[data-testid="save-status"]').getAttribute("data-status"),
            "error",
          );
          assert.equal(
            app.norm(await page.locator('[data-testid="save-status"]').innerText()),
            "Save failed",
          );
          assert.equal((await planState(page, planId)).name, "Save Retry Plan");

          // Retry succeeds and clears the error banner.
          await page.locator('[data-testid="retry-save"]').click();
          await waitPlanState(
            page,
            planId,
            (p) => p.name === "Retry Renamed",
            "retry save persisted rename",
          );
          await waitSaved(page);
          await errorBar.waitFor({ state: "detached" });

          // Manual save button works before the autosave debounce fires.
          await nameInput.click();
          await nameInput.fill("Manual Save Name");
          await page.locator('[data-testid="save-floor-plan"]').click();
          await waitPlanState(
            page,
            planId,
            (p) => p.name === "Manual Save Name",
            "manual save persisted rename",
          );
          await waitSaved(page);
          const savedNotice = page.locator('[data-testid="workspace-notice"]');
          await savedNotice.waitFor({ state: "visible", timeout: 5000 });
          assert.match(app.norm(await savedNotice.innerText()), /Floor plan saved\./);
          await page.unroute(detailRoute);

          // Reload confirms the manual save persisted.
          await page.reload({ waitUntil: "domcontentloaded" });
          await waitWorkspace(page);
          assert.equal(await nameInput.inputValue(), "Manual Save Name");
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "unsaved changes exit dialog supports stay, leave without saving and save and leave",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "exit",
          name: "E2E Exit Tester",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Exit Guard Plan",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          await app.addRoomViaWorkspace(page, {
            name: "Hall",
            type: "corridor",
            width: 3,
            length: 3,
          });
          await waitPlanState(page, planId, (p) => p.rooms?.length === 1, "initial room saved");
          await waitSaved(page);

          // Make autosaves fail so the local draft stays dirty deterministically.
          const detailRoute = new RegExp(`/api/floor-plans/${planId}(\\?|$)`);
          await page.route(detailRoute, (route) => {
            if (route.request().method() === "PATCH") {
              return route.fulfill({
                status: 503,
                contentType: "application/json",
                body: JSON.stringify({
                  status: "error",
                  code: "SAVE_FAILED",
                  message: "Simulated outage.",
                }),
              });
            }
            return route.continue();
          });
          t.allow({
            responses: [/^503 PATCH .*\/api\/floor-plans\//],
            console: [/Failed to load resource: the server responded with a status of 503/],
          });

          const nameInput = page.locator('[data-testid="floor-plan-name-input"]');
          await nameInput.click();
          await nameInput.fill("Stayed Change");
          await nameInput.press("Enter");
          await page.locator('[data-testid="save-error-bar"]').waitFor({
            state: "visible",
            timeout: 15000,
          });

          // Stay here closes the dialog and keeps the draft on the page.
          const dialog = page.locator('[data-testid="unsaved-plan-dialog"]');
          await page.locator('[data-testid="back-to-floor-plans"]').click();
          await dialog.waitFor({ state: "visible" });
          assert.match(app.norm(await dialog.innerText()), /Save before leaving Stayed Change\?/);
          assert.match(app.norm(await dialog.innerText()), /Unsaved changes/i);
          assert.equal(
            app.norm(await page.locator('[data-testid="unsaved-save-exit"]').innerText()),
            "Save and leave",
          );
          assert.equal(
            app.norm(await page.locator('[data-testid="unsaved-leave"]').innerText()),
            "Leave without saving",
          );
          assert.equal(
            app.norm(await page.locator('[data-testid="unsaved-stay"]').innerText()),
            "Stay here",
          );
          await page.locator('[data-testid="unsaved-stay"]').click();
          await dialog.waitFor({ state: "detached" });
          assert.equal(new URL(page.url()).pathname, `/floor-plans/${planId}`);
          await page.locator('[data-testid="floor-plan-workspace"]').waitFor({ state: "visible" });
          assert.equal(await nameInput.inputValue(), "Stayed Change");

          // Leave without saving discards the draft; the server keeps the old name.
          await page.locator('[data-testid="back-to-floor-plans"]').click();
          await dialog.waitFor({ state: "visible" });
          await page.locator('[data-testid="unsaved-leave"]').click();
          await page.waitForURL((url) => new URL(url).pathname === "/floor-plans");
          await page
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached" });
          assert.equal((await planState(page, planId)).name, "Exit Guard Plan");

          // Reopen with working saves and choose Save and leave.
          await page.unroute(detailRoute);
          const card = page.locator(`[data-testid="floor-plan-card-${planId}"]`);
          await card.waitFor({ state: "visible" });
          await page.locator(`[data-testid="open-floor-plan-${planId}"]`).click();
          await waitWorkspace(page);
          const reopenedName = page.locator('[data-testid="floor-plan-name-input"]');
          await reopenedName.click();
          await reopenedName.fill("Saved On Exit");
          await reopenedName.press("Enter");
          await page.locator('[data-testid="back-to-floor-plans"]').click();
          await dialog.waitFor({ state: "visible" });
          await page.locator('[data-testid="unsaved-save-exit"]').click();
          await page.waitForURL((url) => new URL(url).pathname === "/floor-plans", {
            timeout: 20000,
          });
          await page
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached" });
          const savedPlan = await waitPlanState(
            page,
            planId,
            (p) => p.name === "Saved On Exit",
            "save and leave persisted",
          );
          assert.equal(savedPlan.name, "Saved On Exit");
          const updatedCard = page.locator(`[data-testid="floor-plan-card-${planId}"]`);
          await updatedCard.waitFor({ state: "visible" });
          assert.match(app.norm(await updatedCard.innerText()), /Saved On Exit/);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "cost planner estimates, budgets, per-room scope, alternatives and reload persistence",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "cost",
          name: "E2E Cost Planner",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Cost Planner Floor",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          const aside = page.locator('[data-testid="right-aside"]');
          await aside.locator('[data-testid="panel-tab-cost"]').click();
          const cost = aside.locator('[data-testid="cost-planner"]');
          await cost.waitFor({ state: "visible" });
          assert.equal(await cost.getAttribute("data-can-edit"), "true");

          // Empty state before any room exists.
          const empty = cost.locator('[data-testid="cost-empty"]');
          await empty.waitFor({ state: "visible" });
          assert.match(app.norm(await empty.innerText()), /No rooms to estimate yet\./);
          assert.equal(await cost.locator('[data-testid="cost-scope-room"]').isDisabled(), true);

          // Add two rooms; the estimate recalculates automatically.
          await app.addRoomViaWorkspace(page, {
            name: "Living Room",
            type: "living",
            width: 4,
            length: 3,
          });
          await waitPlanState(page, planId, (p) => p.rooms?.length === 1, "living room saved");
          await waitSaved(page);
          await app.addRoomViaWorkspace(page, {
            name: "Kitchen",
            type: "kitchen",
            width: 3,
            length: 3,
          });
          const planTwo = await waitPlanState(
            page,
            planId,
            (p) => p.rooms?.length === 2,
            "kitchen saved",
          );
          await waitSaved(page);
          const living = roomByName(planTwo, "Living Room");
          const kitchen = roomByName(planTwo, "Kitchen");
          assert.ok(living && kitchen);

          const floorSummary = cost.locator('[data-testid="cost-summary"][data-scope="floor"]');
          await floorSummary.waitFor({ state: "visible", timeout: 15000 });
          await empty.waitFor({ state: "detached" });
          const totalText = app.norm(await cost.locator('[data-testid="cost-total"]').innerText());
          assert.match(totalText, /\u20b9/);
          assert.ok(moneyNumber(totalText) > 0);
          assert.equal(
            app.norm(await cost.locator('[data-testid="cost-category-total"]').innerText()),
            totalText,
          );
          await cost.locator('[data-testid="cost-subtotal"]').waitFor({ state: "visible" });
          for (const category of ["flooring", "walls", "ceiling", "labour", "miscellaneous"]) {
            await cost.locator(`[data-testid="cost-category-${category}"]`).waitFor({
              state: "visible",
            });
          }
          assert.equal(await cost.locator('[data-testid^="cost-room-row-"]').count(), 2);
          assert.match(
            app.norm(await cost.locator('[data-testid="cost-illustrative-note"]').innerText()),
            /illustrative planning defaults/i,
          );

          // Overall budget: over-budget alert, then within-budget confirmation.
          const totalBudget = cost.locator('[data-testid="cost-budget-total"]');
          assert.equal(await totalBudget.inputValue(), "0");
          assert.match(
            app.norm(await cost.locator('[data-testid="cost-budget-unset"]').innerText()),
            /No budget set yet/,
          );
          await totalBudget.fill("100");
          await totalBudget.press("Enter");
          const overBudget = cost.locator('[data-testid="cost-over-budget"]');
          await overBudget.waitFor({ state: "visible" });
          assert.match(app.norm(await overBudget.innerText()), /Over budget by \u20b9/);
          await waitPlanState(page, planId, (p) => p.budget?.total === 100, "small budget saved");
          await waitSaved(page);
          await totalBudget.fill("9999999");
          await totalBudget.press("Enter");
          const budgetOk = cost.locator('[data-testid="cost-budget-ok"]');
          await budgetOk.waitFor({ state: "visible" });
          assert.match(app.norm(await budgetOk.innerText()), /remaining of .* budget\./);
          await waitPlanState(
            page,
            planId,
            (p) => p.budget?.total === 9999999,
            "large budget saved",
          );
          await waitSaved(page);

          // Room scope through the breakdown row.
          await cost.locator(`[data-testid="cost-room-row-${living.id}"]`).click();
          const roomSummary = cost.locator('[data-testid="cost-summary"][data-scope="room"]');
          await roomSummary.waitFor({ state: "visible" });
          assert.equal(
            await cost.locator('[data-testid="cost-room-select"]').inputValue(),
            living.id,
          );
          await cost.locator('[data-testid="cost-perimeter"]').waitFor({ state: "visible" });
          await cost.locator('[data-testid="cost-wall-area"]').waitFor({ state: "visible" });
          assert.equal(await cost.locator('[data-testid="cost-room-breakdown"]').count(), 0);
          const roomBudget = cost.locator('[data-testid="cost-budget-room"]');
          await roomBudget.waitFor({ state: "visible" });
          await roomBudget.fill("100");
          await roomBudget.press("Enter");
          await cost.locator('[data-testid="cost-over-budget"]').waitFor({ state: "visible" });
          await waitPlanState(
            page,
            planId,
            (p) => p.budget?.roomBudgets?.[living.id] === 100,
            "room budget saved",
          );
          await waitSaved(page);

          // Back on floor scope, the room budget chip shows the overrun.
          await cost.locator('[data-testid="cost-scope-floor"]').click();
          await floorSummary.waitFor({ state: "visible" });
          const chip = cost.locator(`[data-testid="cost-room-budget-chip-${living.id}"]`);
          await chip.waitFor({ state: "visible" });
          assert.match(app.norm(await chip.innerText()), /^Over by \u20b9/);

          // Apply a lower-cost flooring alternative; total drops and change saves.
          const altButton = cost.locator(
            `[data-testid="apply-alternative-flooring-${living.id}-polished-concrete"]`,
          );
          await altButton.waitFor({ state: "visible" });
          const beforeApply = moneyNumber(
            app.norm(await cost.locator('[data-testid="cost-total"]').innerText()),
          );
          await altButton.click();
          const afterApplyPlan = await waitPlanState(
            page,
            planId,
            (p) =>
              p.rooms?.find((room) => room.id === living.id)?.flooringMaterialId ===
              "polished-concrete",
            "alternative flooring saved",
          );
          await waitSaved(page);
          assert.equal(
            afterApplyPlan.rooms.find((room) => room.id === living.id).flooringMaterialId,
            "polished-concrete",
          );
          assert.match(
            app.norm(await page.locator('[data-testid="workspace-notice"]').innerText()),
            /Flooring in Living Room switched to Polished Concrete\./,
          );
          await app.waitFor(
            async () => {
              const text = app.norm(await cost.locator('[data-testid="cost-total"]').innerText());
              return moneyNumber(text) < beforeApply ? moneyNumber(text) : null;
            },
            { label: "total decreased after applying alternative" },
          );
          const postApplyTotal = app.norm(
            await cost.locator('[data-testid="cost-total"]').innerText(),
          );
          await cost.locator('[data-testid="cost-alternative-note"]').waitFor({ state: "visible" });

          // Reload keeps budget, room chip, applied finish and total.
          await page.reload({ waitUntil: "domcontentloaded" });
          await waitWorkspace(page);
          await page.locator('[data-testid="right-aside"] [data-testid="panel-tab-cost"]').click();
          const costAfter = page.locator('[data-testid="right-aside"] [data-testid="cost-planner"]');
          await costAfter
            .locator('[data-testid="cost-summary"][data-scope="floor"]')
            .waitFor({ state: "visible", timeout: 15000 });
          assert.equal(
            await costAfter.locator('[data-testid="cost-budget-total"]').inputValue(),
            "9999999",
          );
          await costAfter
            .locator(`[data-testid="cost-room-budget-chip-${living.id}"]`)
            .waitFor({ state: "visible" });
          assert.equal(
            app.norm(await costAfter.locator('[data-testid="cost-total"]').innerText()),
            postApplyTotal,
          );
          await costAfter.locator('[data-testid="cost-scope-room"]').click();
          await costAfter
            .locator('[data-testid="cost-summary"][data-scope="room"]')
            .waitFor({ state: "visible" });
          const optionValues = await costAfter
            .locator('[data-testid="cost-room-select"] option')
            .evaluateAll((options) => options.map((option) => option.value));
          assert.deepEqual(optionValues.slice().sort(), [living.id, kitchen.id].sort());
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "3D floor view handles empty plan and renders a room with cutaway and reset controls",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "three",
          name: "E2E 3D Viewer",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "3D Floor Plan",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          const workspace = page.locator('[data-testid="floor-plan-workspace"]');

          // Empty plan shows the 3D empty state instead of a canvas.
          await page.locator('[data-testid="view-mode-3d-floor"]').click();
          await page.waitForFunction(
            () =>
              document
                .querySelector('[data-testid="floor-plan-workspace"]')
                ?.getAttribute("data-view-mode") === "3d-floor",
          );
          const view3d = page.locator('[data-testid="floor-3d-view"]');
          await view3d.waitFor({ state: "visible", timeout: 20000 });
          const empty3d = page.locator('[data-testid="floor-3d-empty"]');
          await empty3d.waitFor({ state: "visible" });
          assert.match(app.norm(await empty3d.innerText()), /Your floor is waiting for rooms\./);
          assert.equal(await page.locator('[data-testid="floor-3d-canvas"]').count(), 0);

          await page.locator('[data-testid="view-mode-2d"]').click();
          await page.waitForFunction(
            () =>
              document
                .querySelector('[data-testid="floor-plan-workspace"]')
                ?.getAttribute("data-view-mode") === "2d",
          );
          await page.locator('[data-testid="floor-canvas"]').waitFor({ state: "visible" });

          await app.addRoomViaWorkspace(page, {
            name: "Studio",
            type: "living",
            width: 4,
            length: 3,
          });
          await waitPlanState(page, planId, (p) => p.rooms?.length === 1, "room saved before 3D");
          await waitSaved(page);

          await page.locator('[data-testid="view-mode-3d-floor"]').click();
          await page.locator('[data-testid="floor-3d-view"][data-ready="true"]').waitFor({
            state: "visible",
            timeout: 30000,
          });
          const readyView = page.locator('[data-testid="floor-3d-view"]');
          assert.equal(await readyView.getAttribute("data-view-mode"), "floor");
          assert.equal(await readyView.getAttribute("data-cutaway"), "on");
          await page.locator('[data-testid="floor-3d-canvas"]').waitFor({ state: "visible" });
          assert.equal(await page.locator('[data-testid="floor-3d-empty"]').count(), 0);
          await page.locator('[data-testid="view-3d-controls"]').waitFor({ state: "visible" });
          for (const id of ["floor-3d-zoom-out", "floor-3d-zoom-in", "floor-3d-fit", "floor-3d-reset"]) {
            assert.equal(await page.locator(`[data-testid="${id}"]`).count(), 1, `${id} should exist`);
          }

          const cutaway = page.locator('[data-testid="toggle-cutaway"]');
          assert.equal(app.norm(await cutaway.innerText()), "Cutaway on");
          await cutaway.click();
          await page.waitForFunction(
            () =>
              document
                .querySelector('[data-testid="floor-3d-view"]')
                ?.getAttribute("data-cutaway") === "off",
          );
          assert.equal(app.norm(await cutaway.innerText()), "Cutaway off");

          await page.locator('[data-testid="reset-3d-view"]').click();
          await page.locator('[data-testid="floor-3d-view"][data-ready="true"]').waitFor({
            state: "visible",
            timeout: 30000,
          });
          assert.equal(await workspace.getAttribute("data-view-mode"), "3d-floor");

          await page.locator('[data-testid="view-mode-2d"]').click();
          await page.waitForFunction(
            () =>
              document
                .querySelector('[data-testid="floor-plan-workspace"]')
                ?.getAttribute("data-view-mode") === "2d",
          );
          await page.locator('[data-testid="floor-canvas"]').waitFor({ state: "visible" });
          assert.equal(await page.locator('[data-testid="floor-3d-view"]').count(), 0);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "shared viewer receives invite, opens read-only workspace and shared list card",
      async fn(t) {
        const owner = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "owner",
          name: "E2E Floor Owner",
        });
        const viewer = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "viewer",
          name: "E2E Floor Viewer",
        });
        try {
          const ownerPage = owner.page;
          const viewerPage = viewer.page;
          const planId = await app.createFloorPlanViaUI(ownerPage, t.baseURL, scope, {
            name: "Shared Studio Floor",
            width: 10,
            length: 8,
          });
          await waitWorkspace(ownerPage);
          await app.addRoomViaWorkspace(ownerPage, {
            name: "Shared Living",
            type: "living",
            width: 4,
            length: 3,
          });
          const plan = await waitPlanState(
            ownerPage,
            planId,
            (p) => p.rooms?.length === 1,
            "shared plan room saved",
          );
          await waitSaved(ownerPage);
          const roomId = plan.rooms[0].id;

          const invitationId = await inviteToPlan(ownerPage, viewer.email, "viewer");
          await ownerPage.locator('[data-testid="share-dialog-close"]').click();
          await ownerPage.locator('[data-testid="share-dialog"]').waitFor({ state: "detached" });

          // Viewer sees the pending invite on the floor plans page and accepts it.
          await app.gotoApp(viewerPage, t.baseURL, "/floor-plans");
          await viewerPage
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached", timeout: 20000 });
          await viewerPage.waitForFunction(
            () =>
              document.querySelector('[data-testid="open-invitations"]')?.getAttribute("data-count") ===
              "1",
            null,
            { timeout: 20000 },
          );
          await viewerPage.locator('[data-testid="open-invitations"]').click();
          await viewerPage.locator('[data-testid="invitations-dialog"]').waitFor({ state: "visible" });
          const item = viewerPage.locator(`[data-testid="invitation-item-${invitationId}"]`);
          await item.waitFor({ state: "visible", timeout: 10000 });
          const itemText = app.norm(await item.innerText());
          assert.match(itemText, /Shared Studio Floor/);
          assert.match(itemText, /E2E Floor Owner/);
          assert.match(itemText, /Viewer/i);
          assert.match(itemText, /Expires in/i);
          await viewerPage.locator(`[data-testid="invitation-accept-${invitationId}"]`).click();
          await viewerPage.waitForURL(`**/floor-plans/${planId}`, { timeout: 20000 });
          await waitWorkspace(viewerPage);
          const viewerWorkspace = viewerPage.locator('[data-testid="floor-plan-workspace"]');
          await viewerPage.waitForFunction(
            () =>
              document
                .querySelector('[data-testid="floor-plan-workspace"]')
                ?.getAttribute("data-access-role") === "viewer",
          );
          assert.equal(await viewerWorkspace.getAttribute("data-can-edit"), "false");

          // View-only topbar hides editing controls.
          assert.equal(await viewerPage.locator('[data-testid="floor-plan-name-input"]').count(), 0);
          assert.equal(
            app.norm(await viewerPage.locator('[data-testid="floor-plan-name-display"]').innerText()),
            "Shared Studio Floor",
          );
          assert.match(
            app.norm(await viewerPage.locator('[data-testid="workspace-view-only-badge"]').innerText()),
            /^View only$/i,
          );
          for (const testId of [
            "save-floor-plan",
            "save-status",
            "toolbar-add-room",
            "toggle-snap",
            "tool-draw",
            "open-add-room",
          ]) {
            assert.equal(
              await viewerPage.locator(`[data-testid="${testId}"]`).count(),
              0,
              `${testId} should be hidden for viewers`,
            );
          }
          assert.equal(await viewerPage.locator('[data-testid="tool-select"]').count(), 1);
          assert.equal(await viewerPage.locator('[data-testid="tool-pan"]').count(), 1);
          assert.equal(
            await viewerPage.locator('[data-testid="floor-canvas"]').getAttribute("data-read-only"),
            "true",
          );

          // Rooms panel is read-only: no add/duplicate/delete and inspector disabled.
          const roomsPanel = viewerPage.locator(
            '[data-testid="left-aside"] [data-testid="rooms-panel"]',
          );
          assert.equal(await roomsPanel.getAttribute("data-can-edit"), "false");
          await viewerPage.locator('[data-testid="rooms-view-only-note"]').waitFor({ state: "visible" });
          assert.equal(await viewerPage.locator('[data-testid^="duplicate-room-"]').count(), 0);
          assert.equal(await viewerPage.locator('[data-testid^="delete-room-"]').count(), 0);
          await viewerPage.locator(`[data-testid="room-row-${roomId}"]`).click();
          await viewerPage
            .locator(`[data-testid="room-inspector"][data-room-id="${roomId}"]`)
            .waitFor({ state: "visible" });
          assert.equal(await viewerPage.locator('[data-testid="room-name-input"]').isDisabled(), true);
          assert.equal(await viewerPage.locator('[data-testid="room-type-select"]').isDisabled(), true);
          await viewerPage.locator('[data-testid="inspector-view-only-note"]').waitFor({ state: "visible" });

          // Library is browsable but placement is disabled.
          await viewerPage
            .locator('[data-testid="left-aside"] [data-testid="panel-tab-library"]')
            .click();
          const libraryPanel = viewerPage.locator('[data-testid="library-panel"]');
          await libraryPanel.waitFor({ state: "visible" });
          assert.equal(await libraryPanel.getAttribute("data-can-edit"), "false");
          await viewerPage.locator('[data-testid="library-view-only-note"]').waitFor({ state: "visible" });
          const addSofa = viewerPage.locator('[data-testid="add-builtin-sofa"]');
          await addSofa.waitFor({ state: "visible" });
          assert.equal(await addSofa.isDisabled(), true);

          // Cost planner is read-only: no applying alternatives or editing budgets.
          const rightAside = viewerPage.locator('[data-testid="right-aside"]');
          await rightAside.locator('[data-testid="panel-tab-cost"]').click();
          const cost = rightAside.locator('[data-testid="cost-planner"]');
          await cost
            .locator('[data-testid="cost-summary"][data-scope="floor"]')
            .waitFor({ state: "visible", timeout: 15000 });
          assert.equal(await cost.getAttribute("data-can-edit"), "false");
          await cost.locator('[data-testid="cost-view-only-note"]').waitFor({ state: "visible" });
          assert.match(
            app.norm(await cost.locator('[data-testid="cost-view-only-note"]').innerText()),
            /View only/,
          );
          assert.equal(await cost.locator('[data-testid="cost-budget-total"]').isDisabled(), true);
          assert.ok((await cost.locator('[data-testid="cost-alternative-row"]').count()) > 0);
          assert.equal(await cost.locator('[data-testid^="apply-alternative-"]').count(), 0);

          // The shared plan appears on the viewer's list with a read-only card.
          await viewerPage.locator('[data-testid="back-to-floor-plans"]').click();
          await viewerPage.waitForURL((url) => new URL(url).pathname === "/floor-plans");
          await viewerPage
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached" });
          const card = viewerPage.locator(`[data-testid="floor-plan-card-${planId}"]`);
          await card.waitFor({ state: "visible" });
          assert.equal(await card.getAttribute("data-role"), "viewer");
          assert.equal(await card.getAttribute("data-shared"), "true");
          assert.match(
            app.norm(
              await viewerPage.locator(`[data-testid="floor-plan-owner-${planId}"]`).innerText(),
            ),
            /E2E Floor Owner/,
          );
          assert.equal(
            await viewerPage.locator(`[data-testid="delete-floor-plan-${planId}"]`).count(),
            0,
          );
          assert.match(
            app.norm(await card.locator(`[data-testid="open-floor-plan-${planId}"]`).innerText()),
            /View plan/,
          );
          await viewerPage.locator(`[data-testid="share-floor-plan-${planId}"]`).click();
          await viewerPage.locator('[data-testid="share-dialog"]').waitFor({ state: "visible" });
          const accessText = app.norm(
            await viewerPage.locator('[data-testid="share-your-access"]').innerText(),
          );
          assert.match(accessText, /Your access/i);
          assert.match(accessText, /Viewer/i);
          assert.equal(await viewerPage.locator('[data-testid="invite-email-input"]').count(), 0);
          assert.equal(await viewerPage.locator('[data-testid="send-invitation"]').count(), 0);
        } finally {
          await app.closeUsers(owner, viewer);
        }
      },
    },
    {
      name: "mobile workspace drawers expose rooms, library and cost planner without overflow",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "mobile",
          name: "E2E Mobile Planner",
          viewport: app.MOBILE,
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Mobile Floor",
            width: 10,
            length: 8,
          });
          await waitWorkspace(page);
          assert.equal(await page.locator('[data-testid="left-aside"]').count(), 0);
          assert.equal(await page.locator('[data-testid="right-aside"]').count(), 0);
          await app.assertNoOverflow(page, "mobile floor plan workspace");

          await app.addRoomViaWorkspace(page, {
            name: "Mobile Living",
            type: "living",
            width: 4,
            length: 3,
          });
          const plan = await waitPlanState(
            page,
            planId,
            (p) => p.rooms?.length === 1,
            "mobile room saved",
          );
          await waitSaved(page);
          const roomId = plan.rooms[0].id;

          // Left drawer: rooms list then library tab, closed with its header button.
          await page.locator('[data-testid="open-left-panel"]').click();
          const leftDrawer = page.locator('[data-testid="left-drawer"]');
          await leftDrawer.waitFor({ state: "visible" });
          assert.equal(await leftDrawer.getAttribute("role"), "dialog");
          assert.equal(await leftDrawer.getAttribute("aria-label"), "Rooms and library");
          await leftDrawer.locator(`[data-testid="room-row-${roomId}"]`).waitFor({ state: "visible" });
          await leftDrawer.locator('[data-testid="panel-tab-library"]').click();
          const library = leftDrawer.locator('[data-testid="library-panel"]');
          await library.waitFor({ state: "visible" });
          assert.equal(await library.getAttribute("data-can-edit"), "true");
          await leftDrawer.locator('[data-testid="close-left-drawer"]').click();
          await leftDrawer.waitFor({ state: "detached" });
          await app.assertNoOverflow(page, "mobile workspace after left drawer");

          // Right drawer: inspector then cost planner.
          await page.locator('[data-testid="open-right-panel"]').click();
          const rightDrawer = page.locator('[data-testid="right-drawer"]');
          await rightDrawer.waitFor({ state: "visible" });
          assert.equal(await rightDrawer.getAttribute("role"), "dialog");
          assert.equal(await rightDrawer.getAttribute("aria-label"), "Inspector and cost planner");
          assert.equal(
            await rightDrawer.locator('[data-testid="panel-tab-inspector"]').getAttribute("aria-selected"),
            "true",
          );
          await rightDrawer.locator('[data-testid="panel-tab-cost"]').click();
          await rightDrawer
            .locator('[data-testid="cost-summary"][data-scope="floor"]')
            .waitFor({ state: "visible", timeout: 15000 });
          assert.match(
            app.norm(await rightDrawer.locator('[data-testid="cost-total"]').innerText()),
            /\u20b9/,
          );
          await rightDrawer.locator('[data-testid="close-right-drawer"]').click();
          await rightDrawer.waitFor({ state: "detached" });
          await app.assertNoOverflow(page, "mobile workspace after right drawer");

          // Reload keeps the room and the workspace layout.
          await page.reload({ waitUntil: "domcontentloaded" });
          await waitWorkspace(page);
          await page.locator('[data-testid="open-left-panel"]').click();
          await page.locator('[data-testid="left-drawer"]').waitFor({ state: "visible" });
          await page
            .locator(`[data-testid="left-drawer"] [data-testid="room-row-${roomId}"]`)
            .waitFor({ state: "visible" });
          await page.locator('[data-testid="close-left-drawer"]').click();
          await page.locator('[data-testid="left-drawer"]').waitFor({ state: "detached" });
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "not-found page and load-error retry recover the workspace",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "recovery",
          name: "E2E Recovery Tester",
        });
        const { page } = user;
        try {
          t.allow({
            responses: [/^404 GET .*\/api\/floor-plans\//],
            console: [/Failed to load resource: the server responded with a status of 404/],
          });
          await app.gotoApp(page, t.baseURL, "/floor-plans/0123456789abcdef01234567");
          const notFound = page.locator('[data-testid="floor-plan-not-found"]');
          await notFound.waitFor({ state: "visible", timeout: 20000 });
          const notFoundText = app.norm(await notFound.innerText());
          assert.match(notFoundText, /This floor plan/);
          assert.match(notFoundText, /isn.t here/i);
          await page.locator('[data-testid="floor-plan-back-to-list"]').click();
          await page.waitForURL((url) => new URL(url).pathname === "/floor-plans");
          await page
            .locator('[data-testid="floor-plans-loading"]')
            .waitFor({ state: "detached" });
          await page.locator('[data-testid="floor-plans-empty"]').waitFor({ state: "visible" });

          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Load Recovery Plan",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          let failLoad = true;
          const detailRoute = new RegExp(`/api/floor-plans/${planId}(\\?|$)`);
          await page.route(detailRoute, async (route) => {
            if (route.request().method() === "GET" && failLoad) {
              await route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                  status: "error",
                  code: "SERVER_ERROR",
                  message: "Simulated load failure.",
                }),
              });
              return;
            }
            await route.continue();
          });
          t.allow({
            responses: [/^500 GET .*\/api\/floor-plans\//],
            console: [/Failed to load resource: the server responded with a status of 500/],
          });
          await page.reload({ waitUntil: "domcontentloaded" });
          const loadError = page.locator('[data-testid="floor-plan-load-error"]');
          await loadError.waitFor({ state: "visible", timeout: 20000 });
          const loadErrorText = app.norm(await loadError.innerText());
          assert.match(loadErrorText, /We couldn.t open this floor plan\./);
          assert.match(loadErrorText, /Simulated load failure\./);
          failLoad = false;
          await page.unroute(detailRoute);
          await page.locator('[data-testid="floor-plan-retry-load"]').click();
          await waitWorkspace(page);
          assert.equal(await page.locator('[data-testid="floor-plan-load-error"]').count(), 0);
          assert.equal(
            await page.locator('[data-testid="floor-plan-workspace"]').getAttribute("data-floor-plan-id"),
            planId,
          );
          await waitSaved(page);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "Escape cancels plan, room, item label and numeric edits without saving",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "escape",
          name: "E2E Escape Tester",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Escape Plan",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          await app.addRoomViaWorkspace(page, {
            name: "Escape Room",
            type: "living",
            width: 4,
            length: 3,
          });
          const initialPlan = await waitPlanState(
            page,
            planId,
            (plan) => plan.rooms?.length === 1,
            "escape room saved",
          );
          await waitSaved(page);
          const roomId = initialPlan.rooms[0].id;

          // Place a piece so the item inspector fields are available.
          await page.locator(`[data-testid="room-row-${roomId}"]`).click();
          await page
            .locator('[data-testid="left-aside"] [data-testid="panel-tab-library"]')
            .click();
          await page.locator('[data-testid="library-search"]').fill("Arc Floor Lamp");
          const addButton = page.locator('[data-testid="add-builtin-floor-lamp-arc"]');
          await addButton.waitFor({ state: "visible" });
          await addButton.click();
          const inspector = page.locator('[data-testid="item-inspector"]');
          await inspector.waitFor({ state: "visible" });
          const itemId = await inspector.getAttribute("data-item-id");
          assert.ok(itemId, "placed item should expose an id");
          const addedPlan = await waitPlanState(
            page,
            planId,
            (plan) => plan.rooms?.[0]?.items?.length === 1,
            "escape item saved",
          );
          await waitSaved(page);
          const baseItem = addedPlan.rooms[0].items[0];

          const patchRequests = [];
          const detailRoute = new RegExp(`/api/floor-plans/${planId}(\\?|$)`);
          const onRequest = (request) => {
            if (
              request.method() === "PATCH" &&
              detailRoute.test(new URL(request.url()).pathname)
            ) {
              patchRequests.push(request.url());
            }
          };
          page.on("request", onRequest);

          // Item label and numeric fields restore the saved values on Escape.
          const labelInput = page.locator('[data-testid="item-label-input"]');
          await labelInput.fill("Should Not Save");
          await labelInput.press("Escape");
          assert.equal(await labelInput.inputValue(), "");

          const xInput = page.locator('[data-testid="item-x-input"]');
          const initialX = await xInput.inputValue();
          await xInput.fill(initialX === "2" ? "2.5" : "2");
          await xInput.press("Escape");
          assert.equal(await xInput.inputValue(), initialX);

          const widthInput = page.locator('[data-testid="item-width-input"]');
          const initialWidth = await widthInput.inputValue();
          await widthInput.fill("1.2");
          await widthInput.press("Escape");
          assert.equal(await widthInput.inputValue(), initialWidth);

          // Plan name input restores the saved name on Escape.
          const planName = page.locator('[data-testid="floor-plan-name-input"]');
          await planName.fill("Should Not Save Plan");
          await planName.press("Escape");
          assert.equal(await planName.inputValue(), "Escape Plan");

          // Room name (CommitInput) and room width (NumberField) also cancel.
          await page.locator('[data-testid="left-aside"] [data-testid="panel-tab-rooms"]').click();
          await page.locator(`[data-testid="room-row-${roomId}"]`).click();
          await page
            .locator(`[data-testid="room-inspector"][data-room-id="${roomId}"]`)
            .waitFor({ state: "visible" });
          const roomName = page.locator('[data-testid="room-name-input"]');
          await roomName.fill("Should Not Save Room");
          await roomName.press("Escape");
          assert.equal(await roomName.inputValue(), "Escape Room");

          const roomWidth = page.locator('[data-testid="room-width-input"]');
          const initialRoomWidth = await roomWidth.inputValue();
          await roomWidth.fill("5");
          await roomWidth.press("Escape");
          assert.equal(await roomWidth.inputValue(), initialRoomWidth);

          // Wait past the autosave debounce: no PATCH should have been sent.
          await app.delay(1300);
          page.off("request", onRequest);
          assert.equal(
            patchRequests.length,
            0,
            `cancelled edits must not trigger PATCH requests: ${patchRequests.join(", ")}`,
          );
          assert.equal(
            await page.locator('[data-testid="save-status"]').getAttribute("data-status"),
            "saved",
          );
          const unchanged = await planState(page, planId);
          assert.equal(unchanged.name, "Escape Plan");
          const unchangedRoom = unchanged.rooms.find((room) => room.id === roomId);
          assert.equal(unchangedRoom.name, "Escape Room");
          assert.equal(unchangedRoom.width, initialPlan.rooms[0].width);
          const unchangedItem = unchangedRoom.items.find((item) => item.id === itemId);
          assert.equal(unchangedItem.label, undefined);
          assert.equal(unchangedItem.x, baseItem.x);
          assert.equal(unchangedItem.width, baseItem.width);

          // Editing still commits normally after a cancelled edit.
          await roomName.fill("Escape Room Renamed");
          await roomName.press("Enter");
          const renamedPlan = await waitPlanState(
            page,
            planId,
            (plan) => plan.rooms?.find((room) => room.id === roomId)?.name === "Escape Room Renamed",
            "post-cancel room rename saved",
          );
          await waitSaved(page);
          assert.equal(
            renamedPlan.rooms.find((room) => room.id === roomId).name,
            "Escape Room Renamed",
          );
        } finally {
          await app.closeUsers(user);
        }
      },
    },
  ],
});
