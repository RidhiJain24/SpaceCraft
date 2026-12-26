/*
 * 2D/3D Room Editor E2E: furniture + architecture editing through the
 * Properties/Layers panels, autosave, manual save + failure recovery, dirty
 * exit blocking, clear-room undo, 3D preview, keyboard shortcuts and mobile
 * drawers.
 *
 * Run as part of: node tests/run-e2e.cjs
 * Or directly:     node tests/editor-e2e.cjs
 */
const assert = require("node:assert/strict");
const { runSuite } = require("./support/harness.cjs");
const app = require("./support/app.cjs");

const scope = app.createScope("editor");

function assertClose(actual, expected, epsilon = 0.011, message = "") {
  assert.ok(
    Math.abs(Number(actual) - Number(expected)) <= epsilon,
    `${message || "value"} expected ${expected} (+/-${epsilon}) but received ${actual}`,
  );
}

function editorStatus(page) {
  return page.locator('[data-testid="editor-save-status"]');
}

async function waitForEditorStatus(page, status, timeout = 12000) {
  await app.waitFor(
    async () => (await editorStatus(page).getAttribute("data-status")) === status,
    { label: `editor save status "${status}"`, timeout },
  );
}

async function clickSave(page) {
  await page.getByRole("button", { name: "Save design", exact: true }).click();
}

async function waitForDesign(page, designId, predicate, label = "design state") {
  return app.waitFor(
    async () => {
      const data = await app.api.getDesign(page, designId);
      return predicate(data.design) ? data.design : null;
    },
    { label, timeout: 12000 },
  );
}

async function layerNames(page) {
  return page
    .locator('section[aria-label="Layers"] button[aria-label^="Select "]')
    .evaluateAll((elements) =>
      elements.map((element) =>
        (element.getAttribute("aria-label") || "").replace(/^Select /, ""),
      ),
    );
}

function layerItems(page) {
  return page.locator('section[aria-label="Layers"] li');
}

async function fillNumber(page, label, value) {
  const input = page.getByLabel(label, { exact: true });
  await input.fill(String(value));
  await input.press("Enter");
}

async function addFromLibrary(page, catalogName) {
  await page.getByRole("button", { name: `Add ${catalogName} to room`, exact: true }).click();
}

async function viewerState(page) {
  const root = page.locator('[data-viewer3d="true"]');
  await root.waitFor({ state: "visible", timeout: 15000 });
  return root.getAttribute("data-viewer-state");
}

async function waitForViewerSettled(page) {
  await app.waitFor(
    async () => {
      const state = await viewerState(page);
      return ["ready", "empty", "unsupported"].includes(state) ? state : null;
    },
    { label: "3D viewer to finish loading", timeout: 25000 },
  );
  return viewerState(page);
}

runSuite({
  name: "editor-e2e",
  async teardown() {
    try {
      const summary = await scope.cleanup();
      console.log(`cleanup editor-e2e: ${JSON.stringify(summary)}`);
    } finally {
      await app.disconnectDb();
    }
  },
  // The editor bootstrap probes /api/auth/me while logged out only on login
  // pages; editor checks always run authenticated. WebGL software fallback
  // warnings from headless Chrome are not app errors.
  // Anonymous visitors probe /api/auth/me and correctly get a 401; WebGL
  // implementations may log driver-specific warnings that are not app errors.
  allow: {
    console: [/WebGL/i, /status of 401.*\/api\/auth\/me/],
    responses: [/^401 GET .*\/api\/auth\/me$/],
  },
  tests: [
    {
      name: "2D editor adds a sofa and edits position, size, rotation and finish with validation",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "transform",
          designName: "Transform Studio",
        });
        const { page, designId } = user;
        try {
          await waitForEditorStatus(page, "saved");
          await page
            .getByRole("heading", { name: "Nothing selected", exact: true })
            .waitFor({ state: "visible" });
          await page.getByText("0 pieces placed", { exact: false }).waitFor({ state: "visible" });
          assert.deepEqual(await layerNames(page), []);

          await addFromLibrary(page, "Sofa");
          await page
            .getByRole("heading", { name: "Sofa", exact: true })
            .waitFor({ state: "visible" });
          assert.deepEqual(await layerNames(page), ["Sofa"]);
          await page.getByText("1 piece placed", { exact: false }).waitFor({ state: "visible" });
          assert.equal(await page.getByLabel("X", { exact: true }).inputValue(), "3");
          assert.equal(await page.getByLabel("Y", { exact: true }).inputValue(), "2.5");
          assert.equal(await page.getByLabel("Width", { exact: true }).inputValue(), "2.1");
          assert.equal(await page.getByLabel("Height", { exact: true }).inputValue(), "0.9");
          assert.equal(await page.getByLabel("Angle", { exact: true }).inputValue(), "0");

          // Invalid numbers are rejected inline without changing the piece.
          const xInput = page.getByLabel("X", { exact: true });
          await xInput.fill("999");
          await page
            .getByText("Use 1.05\u20134.95 m.", { exact: true })
            .waitFor({ state: "visible" });
          await xInput.fill("2.75");
          await xInput.press("Enter");

          await fillNumber(page, "Y", 1.75);
          await fillNumber(page, "Width", 1.9);
          await fillNumber(page, "Height", 0.8);
          await fillNumber(page, "Angle", 30);

          // The rotation slider reflects the numeric field and drives it too.
          const rotationRange = page.getByLabel("Rotation angle", { exact: true });
          assert.equal(await rotationRange.inputValue(), "30");
          await rotationRange.focus();
          await page.keyboard.press("ArrowRight");
          assert.equal(await page.getByLabel("Angle", { exact: true }).inputValue(), "31");
          await fillNumber(page, "Angle", 30);

          // Finish swatch.
          const clay = page.getByRole("button", { name: "Terracotta Clay", exact: true });
          await clay.click();
          assert.equal(await clay.getAttribute("aria-pressed"), "true");
          assert.equal(
            await page
              .getByRole("group", { name: "Upholstery options" })
              .getByRole("button", { pressed: true })
              .getAttribute("aria-label"),
            "Terracotta Clay",
          );

          const statusAfterEdit = await editorStatus(page).getAttribute("data-status");
          assert.ok(
            ["unsaved", "saving"].includes(statusAfterEdit),
            `expected dirty save status, received ${statusAfterEdit}`,
          );

          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          const saved = await waitForDesign(
            page,
            designId,
            (design) =>
              design.furniture.length === 1 &&
              design.furniture[0].properties?.finish === "clay" &&
              Math.abs(design.furniture[0].rotation - 30) < 0.01,
            "saved sofa transforms",
          );
          const sofa = saved.furniture[0];
          assert.equal(sofa.type, "sofa");
          assert.equal(sofa.name, "Sofa");
          assertClose(sofa.x, 2.75, 0.011, "sofa x");
          assertClose(sofa.y, 1.75, 0.011, "sofa y");
          assertClose(sofa.width, 1.9, 0.011, "sofa width");
          assertClose(sofa.height, 0.8, 0.011, "sofa height");
          assertClose(sofa.rotation, 30, 0.011, "sofa rotation");
          assert.deepEqual(sofa.properties, { finish: "clay" });
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "layers panel renames, hides, locks, reorders, duplicates and deletes pieces",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "layers",
          designName: "Layers Studio",
        });
        const { page, designId } = user;
        try {
          await addFromLibrary(page, "Sofa");
          await addFromLibrary(page, "Armchair");
          await addFromLibrary(page, "Coffee Table");
          assert.deepEqual(await layerNames(page), ["Coffee Table", "Armchair", "Sofa"]);
          assert.equal(await layerItems(page).count(), 3);

          // Rename the sofa through the Properties panel "Object name" field.
          await page.getByRole("button", { name: "Select Sofa", exact: true }).click();
          const objectName = page.getByLabel("Object name", { exact: true });
          await objectName.fill("Lounge Sofa");
          await objectName.press("Enter");
          assert.deepEqual(await layerNames(page), ["Coffee Table", "Armchair", "Lounge Sofa"]);

          // Rename the armchair through the Layers panel inline editor.
          await page.getByRole("button", { name: "Select Armchair", exact: true }).click();
          await page
            .getByRole("heading", { name: "Armchair", exact: true })
            .waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Rename Armchair", exact: true }).click();
          const renameInput = page.getByLabel("Layer name for Armchair", { exact: true });
          await renameInput.fill("Reading Chair");
          await renameInput.press("Enter");
          assert.deepEqual(await layerNames(page), [
            "Coffee Table",
            "Reading Chair",
            "Lounge Sofa",
          ]);
          assert.equal(await page.getByLabel("Object name", { exact: true }).inputValue(), "Reading Chair");

          // Hide and lock it.
          await page.getByRole("button", { name: "Hide Reading Chair", exact: true }).click();
          await page
            .getByRole("button", { name: "Show Reading Chair", exact: true })
            .waitFor({ state: "visible" });
          const readingRow = layerItems(page).filter({ hasText: "Reading Chair" });
          assert.match(app.norm(await readingRow.innerText()), /Hidden/);

          await page.getByRole("button", { name: "Lock Reading Chair", exact: true }).click();
          await page
            .getByRole("button", { name: "Unlock Reading Chair", exact: true })
            .waitFor({ state: "visible" });
          assert.match(app.norm(await readingRow.innerText()), /Locked/);
          assert.equal(
            await page.getByRole("button", { name: "Remove Reading Chair", exact: true }).isDisabled(),
            true,
          );
          await page
            .getByText("This layer is locked.", { exact: false })
            .waitFor({ state: "visible" });
          assert.equal(
            await page.getByRole("button", { name: "Duplicate", exact: true }).isDisabled(),
            true,
          );
          assert.equal(
            await page.getByRole("button", { name: "Delete", exact: true }).isDisabled(),
            true,
          );
          assert.equal(await page.getByLabel("X", { exact: true }).isDisabled(), true);

          // Unlock again from the Layers panel.
          await page.getByRole("button", { name: "Unlock Reading Chair", exact: true }).click();
          await page
            .getByRole("button", { name: "Lock Reading Chair", exact: true })
            .waitFor({ state: "visible" });
          assert.equal(
            await page.getByRole("button", { name: "Duplicate", exact: true }).isDisabled(),
            false,
          );

          // Delete a layer from the Layers panel.
          await page.getByRole("button", { name: "Remove Coffee Table", exact: true }).click();
          assert.deepEqual(await layerNames(page), ["Reading Chair", "Lounge Sofa"]);

          // Reorder: bring the sofa to the front of the stack.
          await page.getByRole("button", { name: "Bring Lounge Sofa to front", exact: true }).click();
          assert.deepEqual(await layerNames(page), ["Lounge Sofa", "Reading Chair"]);

          // Duplicate and delete the copy through the Properties panel.
          await page.getByRole("button", { name: "Select Lounge Sofa", exact: true }).click();
          await page.getByRole("button", { name: "Duplicate", exact: true }).click();
          assert.equal(await layerItems(page).count(), 3);
          await page.getByRole("button", { name: "Delete", exact: true }).click();
          assert.equal(await layerItems(page).count(), 2);
          await page
            .getByRole("heading", { name: "Nothing selected", exact: true })
            .waitFor({ state: "visible" });

          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          const saved = await waitForDesign(
            page,
            designId,
            (design) =>
              design.furniture.length === 2 &&
              design.furniture.map((item) => item.type).join(",") === "armchair,sofa",
            "saved layer state",
          );
          const [armchair, sofa] = saved.furniture;
          assert.equal(armchair.label, "Reading Chair");
          assert.equal(armchair.hidden, true);
          assert.notEqual(armchair.locked, true);
          assert.equal(sofa.label, "Lounge Sofa");
          assert.equal(sofa.hidden, undefined);
          assert.equal(saved.furniture.some((item) => item.type === "coffee-table"), false);

          // Reload restores names, visibility and layer order from the API.
          await page.reload({ waitUntil: "domcontentloaded" });
          await app.editorReady(page);
          assert.deepEqual(await layerNames(page), ["Lounge Sofa", "Reading Chair"]);
          await page
            .getByRole("button", { name: "Show Reading Chair", exact: true })
            .waitFor({ state: "visible" });
          await waitForEditorStatus(page, "saved");
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "autosave persists edits without pressing save and reload restores them; manual save also works",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "autosave",
          designName: "Autosave Studio",
        });
        const { page, designId } = user;
        try {
          await addFromLibrary(page, "Sofa");
          await fillNumber(page, "X", 2.25);
          await fillNumber(page, "Y", 2);
          await addFromLibrary(page, "Coffee Table");
          await page
            .getByRole("heading", { name: "Coffee Table", exact: true })
            .waitFor({ state: "visible" });
          await fillNumber(page, "X", 4.25);
          await fillNumber(page, "Y", 3.5);

          // No Save click: autosave fires after its debounce delay.
          const autosaved = await waitForDesign(
            page,
            designId,
            (design) => {
              if (design.furniture.length !== 2) return false;
              const sofa = design.furniture.find((item) => item.type === "sofa");
              const table = design.furniture.find((item) => item.type === "coffee-table");
              return (
                sofa &&
                table &&
                Math.abs(sofa.x - 2.25) < 0.011 &&
                Math.abs(sofa.y - 2) < 0.011 &&
                Math.abs(table.x - 4.25) < 0.011 &&
                Math.abs(table.y - 3.5) < 0.011
              );
            },
            "autosaved furniture",
          );
          assert.equal(autosaved.furniture.length, 2);
          await waitForEditorStatus(page, "saved");

          await page.reload({ waitUntil: "domcontentloaded" });
          await app.editorReady(page);
          await page
            .getByRole("heading", { name: "Nothing selected", exact: true })
            .waitFor({ state: "visible" });
          assert.deepEqual(await layerNames(page), ["Coffee Table", "Sofa"]);
          await page.getByRole("button", { name: "Select Sofa", exact: true }).click();
          await page.getByRole("heading", { name: "Sofa", exact: true }).waitFor({ state: "visible" });
          assert.equal(await page.getByLabel("X", { exact: true }).inputValue(), "2.25");
          assert.equal(await page.getByLabel("Y", { exact: true }).inputValue(), "2");

          // Manual save applies the latest resize and survives a second reload.
          await fillNumber(page, "Width", 1.8);
          await clickSave(page);
          const resized = await waitForDesign(
            page,
            designId,
            (design) => {
              const sofa = design.furniture.find((item) => item.type === "sofa");
              return sofa && Math.abs(sofa.width - 1.8) < 0.011;
            },
            "manually saved sofa width",
          );
          assertClose(
            resized.furniture.find((item) => item.type === "sofa").width,
            1.8,
            0.011,
            "saved width",
          );
          await waitForEditorStatus(page, "saved");

          await page.reload({ waitUntil: "domcontentloaded" });
          await app.editorReady(page);
          await page.getByRole("button", { name: "Select Sofa", exact: true }).click();
          assert.equal(await page.getByLabel("Width", { exact: true }).inputValue(), "1.8");
          await waitForEditorStatus(page, "saved");
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "architectural doors place on walls and update width, wall, swing, hinge and finish",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "door",
          designName: "Door Studio",
        });
        const { page, designId } = user;
        try {
          await addFromLibrary(page, "Single Door");
          await page
            .getByRole("heading", { name: "Single Door", exact: true })
            .waitFor({ state: "visible" });
          assert.deepEqual(await layerNames(page), ["Single Door"]);

          const alongWall = page.getByLabel("Along wall", { exact: true });
          const widthInput = page.getByLabel("Width", { exact: true });
          const derivedDepth = page.locator('output[aria-label="Derived depth"]');
          const wallSpan = page.locator('output[aria-label="Wall span"]');
          const wallGroup = page.getByRole("group", { name: "Wall placement", exact: true });
          const swingGroup = page.getByRole("group", { name: "Swing direction", exact: true });
          const hingeGroup = page.getByRole("group", { name: "Hinge side", exact: true });

          // New doors land centered on the first free wall.
          assert.equal(await alongWall.inputValue(), "3");
          assert.equal(await widthInput.inputValue(), "0.9");
          assert.equal(app.norm(await derivedDepth.innerText()), "0.9 m");
          assert.equal(app.norm(await wallSpan.innerText()), "2.55\u20133.45 m");
          assert.equal(
            await wallGroup.getByRole("button", { name: "Top wall", exact: true }).getAttribute("aria-pressed"),
            "true",
          );
          assert.equal(
            await swingGroup
              .getByRole("button", { name: "Swing inward", exact: true })
              .getAttribute("aria-pressed"),
            "true",
          );
          assert.equal(
            await hingeGroup
              .getByRole("button", { name: "Hinge at start", exact: true })
              .getAttribute("aria-pressed"),
            "true",
          );

          await fillNumber(page, "Along wall", 2);
          assert.equal(app.norm(await wallSpan.innerText()), "1.55\u20132.45 m");

          // Below-minimum opening widths are rejected with a range hint.
          await widthInput.fill("0.2");
          await page.getByText(/^Use 0\.6\u2013[0-9.]+ m\.$/).waitFor({ state: "visible" });
          await widthInput.fill("1.2");
          await widthInput.press("Enter");
          assert.equal(await widthInput.inputValue(), "1.2");
          assert.equal(app.norm(await derivedDepth.innerText()), "1.2 m");
          assert.equal(app.norm(await wallSpan.innerText()), "1.4\u20132.6 m");

          // Move to another wall; swing, hinge and finish then commit via Save.
          await wallGroup.getByRole("button", { name: "Right wall", exact: true }).click();
          await app.waitFor(
            async () =>
              (await wallGroup
                .getByRole("button", { name: "Right wall", exact: true })
                .getAttribute("aria-pressed")) === "true",
            { label: "door moved to right wall" },
          );
          assert.equal(
            await wallGroup.getByRole("button", { name: "Top wall", exact: true }).getAttribute("aria-pressed"),
            "false",
          );
          await swingGroup.getByRole("button", { name: "Swing outward", exact: true }).click();
          await hingeGroup.getByRole("button", { name: "Hinge at end", exact: true }).click();
          await page.getByRole("button", { name: "Walnut", exact: true }).click();
          assert.equal(
            await swingGroup
              .getByRole("button", { name: "Swing outward", exact: true })
              .getAttribute("aria-pressed"),
            "true",
          );
          assert.equal(
            await hingeGroup
              .getByRole("button", { name: "Hinge at end", exact: true })
              .getAttribute("aria-pressed"),
            "true",
          );

          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          const saved = await waitForDesign(
            page,
            designId,
            (design) =>
              design.furniture.length === 1 &&
              design.furniture[0].wall === "right" &&
              design.furniture[0].properties?.swing === "out",
            "saved door",
          );
          const door = saved.furniture[0];
          assert.equal(door.type, "door-single");
          assert.equal(door.wall, "right");
          assertClose(door.rotation, 90, 0.011, "door rotation");
          assertClose(door.x, 6, 0.011, "door x on right wall");
          assertClose(door.width, 1.2, 0.011, "door width");
          assertClose(door.height, 1.2, 0.011, "door height");
          assertClose(door.y, Number(await alongWall.inputValue()), 0.011, "door offset");
          assert.deepEqual(door.properties, { finish: "walnut", swing: "out", hinge: "end" });
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "failed save shows the error banner and Retry save persists the pending change",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "savefail",
          designName: "Save Failure Studio",
        });
        const { page, designId } = user;
        try {
          await addFromLibrary(page, "Sofa");
          let failNextPatch = true;
          const patchUrl = `**/api/designs/${designId}`;
          await page.route(patchUrl, async (route) => {
            if (route.request().method() === "PATCH" && failNextPatch) {
              failNextPatch = false;
              await route.fulfill({
                status: 500,
                contentType: "application/json",
                body: JSON.stringify({
                  status: "error",
                  code: "INTERNAL_ERROR",
                  message: "The studio hit a snag. Please try again.",
                }),
              });
              return;
            }
            await route.continue();
          });
          t.allow({
            responses: [new RegExp(`^500 PATCH .*/api/designs/${designId}$`)],
            console: [/status of 500/],
          });

          await clickSave(page);
          const banner = page
            .locator('[role="alert"]')
            .filter({ hasText: /latest changes aren.t saved/ });
          await banner.waitFor({ state: "visible", timeout: 10000 });
          const bannerText = app.norm(await banner.innerText());
          assert.match(bannerText, /Your latest changes aren.t saved\./);
          assert.match(bannerText, /The studio hit a snag\. Please try again\./);
          assert.equal(await editorStatus(page).getAttribute("data-status"), "error");
          assert.equal(app.norm(await editorStatus(page).innerText()), "Couldn't save");

          const afterFailure = (await app.api.getDesign(page, designId)).design;
          assert.equal(afterFailure.furniture.length, 0, "failed save must not persist furniture");
          await page.getByRole("button", { name: "Retry save", exact: true }).waitFor({ state: "visible" });

          await page.getByRole("button", { name: "Retry save", exact: true }).click();
          await app.waitFor(
            async () => (await banner.count()) === 0 || !(await banner.isVisible()),
            { label: "save error banner to clear", timeout: 10000 },
          );
          await waitForEditorStatus(page, "saved");
          const afterRetry = await waitForDesign(
            page,
            designId,
            (design) => design.furniture.length === 1 && design.furniture[0].type === "sofa",
            "furniture saved after retry",
          );
          assert.equal(afterRetry.furniture.length, 1);
          assert.equal(app.norm(await editorStatus(page).innerText()), "Saved");
          assert.equal(await banner.isVisible(), false);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "dirty exit offers stay, save-and-exit and leave-without-saving options",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "exit",
          designName: "Exit Studio",
        });
        const { page, designId } = user;
        try {
          const exitButton = () => page.getByRole("button", { name: "Exit", exact: true });
          const exitDialogTitle = page.locator("#unsaved-exit-title");
          const blockPatch = async (route) => {
            if (route.request().method() === "PATCH") {
              await route.abort("failed");
            } else {
              await route.continue();
            }
          };
          t.allow({
            requestFailures: [new RegExp(`/api/designs/${designId}$`)],
            console: [/Failed to load resource: net::ERR_FAILED/],
          });

          // Adding a piece makes the editor dirty; Exit is blocked by the dialog.
          // Block PATCH while this section runs so the faster autosave can never
          // turn the design clean before the second Exit is clicked.
          await page.route(`**/api/designs/${designId}`, blockPatch);
          await addFromLibrary(page, "Sofa");
          await exitButton().click();
          await exitDialogTitle.waitFor({ state: "visible" });
          assert.equal(
            await page
              .getByRole("dialog")
              .getByRole("button", { name: "Stay in editor", exact: true })
              .isVisible(),
            true,
          );
          assert.equal(new URL(page.url()).pathname, `/designs/${designId}`);

          await page
            .getByRole("dialog")
            .getByRole("button", { name: "Stay in editor", exact: true })
            .click();
          await exitDialogTitle.waitFor({ state: "hidden" });
          assert.equal(new URL(page.url()).pathname, `/designs/${designId}`);
          assert.deepEqual(await layerNames(page), ["Sofa"]);

          // Save & exit persists then returns to the dashboard. Unblock PATCH
          // first so the explicit save can succeed.
          await page.unroute(`**/api/designs/${designId}`, blockPatch);
          await exitButton().click();
          await exitDialogTitle.waitFor({ state: "visible" });
          await page
            .getByRole("dialog")
            .getByRole("button", { name: "Save & exit", exact: true })
            .click();
          await page.waitForURL((url) => new URL(url).pathname === "/dashboard", {
            timeout: 15000,
          });
          await page.locator("#welcome-title").waitFor({ state: "visible" });
          const savedAfterExit = (await app.api.getDesign(page, designId)).design;
          assert.deepEqual(
            savedAfterExit.furniture.map((item) => item.type),
            ["sofa"],
          );

          // Reopen, add another piece, then leave without saving. Saving is
          // blocked at the network layer so the unsaved piece can never land.
          await app.openDesign(page, t.baseURL, designId);
          await page.route(`**/api/designs/${designId}`, blockPatch);
          await addFromLibrary(page, "Armchair");
          await exitButton().click();
          await exitDialogTitle.waitFor({ state: "visible" });
          await page
            .getByRole("dialog")
            .getByRole("button", { name: "Leave without saving", exact: true })
            .click();
          await page.waitForURL((url) => new URL(url).pathname === "/dashboard", {
            timeout: 15000,
          });
          await page.unroute(`**/api/designs/${designId}`, blockPatch);

          const afterLeave = (await app.api.getDesign(page, designId)).design;
          assert.deepEqual(
            afterLeave.furniture.map((item) => item.type),
            ["sofa"],
            "leave without saving must discard the armchair",
          );

          // Reopening shows only the previously saved sofa; a clean Exit leaves
          // immediately without showing the unsaved dialog.
          await app.openDesign(page, t.baseURL, designId);
          assert.deepEqual(await layerNames(page), ["Sofa"]);
          await waitForEditorStatus(page, "saved");
          await exitButton().click();
          await page.waitForURL((url) => new URL(url).pathname === "/dashboard", {
            timeout: 15000,
          });
          assert.equal(await exitDialogTitle.count(), 0);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "clear room confirmation can be cancelled and confirmed, and Undo restores cleared pieces",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "clear",
          designName: "Clear Room Studio",
        });
        const { page, designId } = user;
        try {
          await addFromLibrary(page, "Sofa");
          await addFromLibrary(page, "Armchair");
          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          await waitForDesign(
            page,
            designId,
            (design) => design.furniture.length === 2,
            "two saved pieces",
          );

          const clearTrigger = () => page.getByRole("button", { name: "Clear room", exact: true });
          const clearTitle = page.locator("#clear-room-title");
          assert.equal(await layerItems(page).count(), 2);

          // Cancel keeps everything.
          await clearTrigger().click();
          await clearTitle.waitFor({ state: "visible" });
          await page
            .getByRole("dialog")
            .getByRole("button", { name: "Keep furniture", exact: true })
            .click();
          await clearTitle.waitFor({ state: "hidden" });
          assert.equal(await layerItems(page).count(), 2);

          // Confirm removes all pieces and clears selection.
          await clearTrigger().click();
          await clearTitle.waitFor({ state: "visible" });
          await page
            .getByRole("dialog")
            .getByRole("button", { name: "Clear room", exact: true })
            .click();
          await clearTitle.waitFor({ state: "hidden" });
          assert.equal(await layerItems(page).count(), 0);
          await page
            .getByRole("heading", { name: "Nothing selected", exact: true })
            .waitFor({ state: "visible" });
          await page.getByText("0 pieces placed", { exact: false }).waitFor({ state: "visible" });

          // Undo brings the cleared pieces straight back.
          await page.getByRole("button", { name: "Undo", exact: true }).click();
          assert.equal(await layerItems(page).count(), 2);
          assert.deepEqual(await layerNames(page), ["Armchair", "Sofa"]);

          // Clear for real and save the empty room.
          await clearTrigger().click();
          await clearTitle.waitFor({ state: "visible" });
          await page
            .getByRole("dialog")
            .getByRole("button", { name: "Clear room", exact: true })
            .click();
          await clearTitle.waitFor({ state: "hidden" });
          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          const saved = await waitForDesign(
            page,
            designId,
            (design) => design.furniture.length === 0,
            "cleared room saved",
          );
          assert.deepEqual(saved.furniture, []);
          assert.equal(await layerItems(page).count(), 0);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "3D preview handles an empty room and a furnished room, locks 2D editing and returns to 2D",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "view3d",
          designName: "3D Preview Studio",
        });
        const { page } = user;
        try {
          const panel2d = page.locator('[data-view-mode-panel="2d"]');
          const panel3d = page.locator('[data-view-mode-panel="3d"]');
          const view2d = page.locator('[data-testid="editor-view-2d"]');
          const view3d = page.locator('[data-testid="editor-view-3d"]');

          // Empty room: the 3D preview explains there is nothing placed yet.
          await view3d.click();
          await panel3d.waitFor({ state: "visible" });
          const emptyState = await waitForViewerSettled(page);
          assert.equal(await panel2d.evaluate((element) => element.inert), true);
          assert.equal(await panel2d.getAttribute("aria-hidden"), "true");
          if (emptyState === "empty") {
            const emptyCard = page.locator('[data-testid="viewer3d-empty-state"]');
            await emptyCard.waitFor({ state: "visible" });
            assert.match(app.norm(await emptyCard.innerText()), /Nothing here yet\./);
            await emptyCard.getByRole("button", { name: "Return to 2D View", exact: true }).click();
          } else {
            assert.equal(emptyState, "unsupported");
            await page
              .locator('[data-testid="viewer3d-unsupported-card"]')
              .getByRole("button", { name: "Return to 2D View", exact: true })
              .click();
          }
          await panel3d.waitFor({ state: "detached" });
          assert.equal(await panel2d.evaluate((element) => element.inert), false);
          assert.equal(await view2d.getAttribute("aria-pressed"), "true");

          // Furnished room: viewer reports ready, shows selection details and
          // exposes camera controls while edit controls are disabled.
          await addFromLibrary(page, "Sofa");
          await page.getByRole("heading", { name: "Sofa", exact: true }).waitFor({ state: "visible" });
          await view3d.click();
          await panel3d.waitFor({ state: "visible" });
          const furnishedState = await waitForViewerSettled(page);
          const viewer = page.locator('[data-viewer3d="true"]');
          assert.equal(await viewer.getAttribute("data-room-unit"), "m");
          assert.ok((await viewer.getAttribute("data-selected-id"))?.length > 0);
          assert.equal(await panel2d.evaluate((element) => element.inert), true);
          assert.equal(await view3d.getAttribute("aria-pressed"), "true");
          assert.equal(
            await page.getByRole("button", { name: "Undo", exact: true }).isDisabled(),
            true,
          );
          assert.equal(
            await page.getByRole("button", { name: "Redo", exact: true }).isDisabled(),
            true,
          );
          if (furnishedState === "ready") {
            await page.locator('[data-testid="viewer3d-canvas-host"]').waitFor({ state: "visible" });
            const selectionInfo = page.locator('[data-testid="viewer3d-selection-info"]');
            await selectionInfo.waitFor({ state: "visible" });
            assert.equal(await selectionInfo.getAttribute("data-selected-type"), "sofa");
            assert.match(app.norm(await selectionInfo.innerText()), /Sofa/);
            const cameraControls = page.getByRole("group", { name: "3D camera controls" });
            await cameraControls.waitFor({ state: "visible" });
            for (const label of ["Zoom out", "Zoom in", "Fit room", "Reset view"]) {
              assert.equal(
                await cameraControls.getByRole("button", { name: label, exact: true }).isEnabled(),
                true,
                `${label} should be enabled in 3D`,
              );
            }
            await cameraControls.getByRole("button", { name: "Zoom in", exact: true }).click();
          } else {
            assert.equal(furnishedState, "unsupported");
            await page.locator('[data-testid="viewer3d-unsupported-card"]').waitFor({ state: "visible" });
          }

          // Return to 2D: editing controls are re-enabled and selection is intact.
          await view2d.click();
          await panel3d.waitFor({ state: "detached" });
          assert.equal(await panel2d.evaluate((element) => element.inert), false);
          assert.equal(await view2d.getAttribute("aria-pressed"), "true");
          assert.equal(
            await page.getByRole("button", { name: "Undo", exact: true }).isEnabled(),
            true,
          );
          await page.getByRole("heading", { name: "Sofa", exact: true }).waitFor({ state: "visible" });
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "keyboard shortcuts undo, redo, duplicate, delete and clear selection in 2D",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "keys",
          designName: "Shortcut Studio",
        });
        const { page, designId } = user;
        try {
          await addFromLibrary(page, "Sofa");
          await page.getByRole("heading", { name: "Sofa", exact: true }).waitFor({ state: "visible" });
          assert.equal(await layerItems(page).count(), 1);

          // Ctrl+Z undoes the add, Ctrl+Shift+Z redoes it.
          await page.keyboard.press("Control+z");
          await app.waitFor(async () => (await layerItems(page).count()) === 0, {
            label: "undo to remove sofa",
          });
          await page
            .getByRole("heading", { name: "Nothing selected", exact: true })
            .waitFor({ state: "visible" });
          await page.keyboard.press("Control+Shift+z");
          await app.waitFor(async () => (await layerItems(page).count()) === 1, {
            label: "redo to restore sofa",
          });

          // Ctrl+Z then Ctrl+Y also redoes.
          await page.keyboard.press("Control+z");
          await app.waitFor(async () => (await layerItems(page).count()) === 0, {
            label: "second undo",
          });
          await page.keyboard.press("Control+y");
          await app.waitFor(async () => (await layerItems(page).count()) === 1, {
            label: "redo with Ctrl+Y",
          });

          // Ctrl+D duplicates the selected piece.
          await page.getByRole("button", { name: "Select Sofa", exact: true }).click();
          await page.getByRole("heading", { name: "Sofa", exact: true }).waitFor({ state: "visible" });
          await page.keyboard.press("Control+d");
          await app.waitFor(async () => (await layerItems(page).count()) === 2, {
            label: "duplicate sofa with Ctrl+D",
          });
          assert.deepEqual(await layerNames(page), ["Sofa", "Sofa"]);

          // Delete removes the selected duplicate.
          await page.keyboard.press("Delete");
          await app.waitFor(async () => (await layerItems(page).count()) === 1, {
            label: "delete selected duplicate",
          });
          await page
            .getByRole("heading", { name: "Nothing selected", exact: true })
            .waitFor({ state: "visible" });

          // Escape clears the current selection.
          await page.getByRole("button", { name: "Select Sofa", exact: true }).click();
          await page.getByRole("heading", { name: "Sofa", exact: true }).waitFor({ state: "visible" });
          await page.keyboard.press("Escape");
          await page
            .getByRole("heading", { name: "Nothing selected", exact: true })
            .waitFor({ state: "visible" });

          // Backspace deletes the selected piece; Ctrl+Z brings it back.
          await page.getByRole("button", { name: "Select Sofa", exact: true }).click();
          await page.getByRole("heading", { name: "Sofa", exact: true }).waitFor({ state: "visible" });
          await page.keyboard.press("Backspace");
          await app.waitFor(async () => (await layerItems(page).count()) === 0, {
            label: "delete selected sofa with Backspace",
          });
          await page.keyboard.press("Control+z");
          await app.waitFor(async () => (await layerItems(page).count()) === 1, {
            label: "undo Backspace delete",
          });

          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          const saved = await waitForDesign(
            page,
            designId,
            (design) => design.furniture.length === 1 && design.furniture[0].type === "sofa",
            "keyboard-edited room saved",
          );
          assert.equal(saved.furniture.length, 1);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "mobile editor uses library, layers and properties drawers and switches to 3D within the viewport",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "mobiled",
          designName: "Mobile Editor Studio",
          viewport: app.MOBILE,
        });
        const { page, designId } = user;
        try {
          await app.editorReady(page);
          await app.assertNoOverflow(page, "mobile editor");
          // Desktop inline library is hidden below the xl breakpoint.
          assert.equal(
            await page.getByPlaceholder("Search furniture, doors & windows").isVisible(),
            false,
          );

          const topbar = page.locator('[data-testid="editor-topbar"]');

          // Library drawer adds a piece and closes itself.
          await topbar.getByRole("button", { name: "Open furniture library", exact: true }).click();
          const libraryDrawer = page.getByRole("dialog", { name: "Furniture library" });
          await libraryDrawer.waitFor({ state: "visible" });
          await libraryDrawer
            .getByRole("button", { name: "Add Sofa to room", exact: true })
            .click();
          await libraryDrawer.waitFor({ state: "detached" });

          // Properties drawer edits the selected piece.
          await topbar.getByRole("button", { name: "Open properties panel", exact: true }).click();
          const propertiesDrawer = page.getByRole("dialog", { name: "Properties" });
          await propertiesDrawer.waitFor({ state: "visible" });
          await propertiesDrawer
            .getByRole("heading", { name: "Sofa", exact: true })
            .waitFor({ state: "visible" });
          const xInput = propertiesDrawer.getByLabel("X", { exact: true });
          await xInput.fill("2.5");
          await xInput.press("Enter");
          await propertiesDrawer
            .getByRole("button", { name: "Close properties panel" })
            .last()
            .click();
          await propertiesDrawer.waitFor({ state: "detached" });

          // Layers drawer lists the piece and closes with Escape.
          await topbar.getByRole("button", { name: "Open layers panel", exact: true }).click();
          const layersDrawer = page.getByRole("dialog", { name: "Layers" });
          await layersDrawer.waitFor({ state: "visible" });
          await layersDrawer
            .getByRole("button", { name: "Select Sofa", exact: true })
            .waitFor({ state: "visible" });
          await page.keyboard.press("Escape");
          await layersDrawer.waitFor({ state: "detached" });

          // Mobile view toggle switches to 3D and disables edit drawers.
          await page.locator('[data-testid="editor-mobile-view-3d"]').click();
          await page.locator('[data-view-mode-panel="3d"]').waitFor({ state: "visible" });
          const state = await waitForViewerSettled(page);
          assert.ok(["ready", "unsupported"].includes(state), `unexpected 3D state ${state}`);
          assert.equal(
            await page.locator('[data-view-mode-panel="2d"]').evaluate((element) => element.inert),
            true,
          );
          assert.equal(
            await topbar
              .getByRole("button", { name: "Open furniture library", exact: true })
              .isDisabled(),
            true,
          );
          await app.assertNoOverflow(page, "mobile 3D editor");

          await page.locator('[data-testid="editor-mobile-view-2d"]').click();
          await page.locator('[data-view-mode-panel="3d"]').waitFor({ state: "detached" });
          assert.equal(
            await page.locator('[data-view-mode-panel="2d"]').evaluate((element) => element.inert),
            false,
          );
          assert.equal(
            await topbar
              .getByRole("button", { name: "Open furniture library", exact: true })
              .isEnabled(),
            true,
          );

          // The edit made in the mobile properties drawer persisted.
          await clickSave(page);
          const saved = await waitForDesign(
            page,
            designId,
            (design) =>
              design.furniture.length === 1 &&
              Math.abs(design.furniture[0].x - 2.5) < 0.011,
            "mobile-edited sofa saved",
          );
          assertClose(saved.furniture[0].x, 2.5, 0.011, "mobile sofa x");
          await app.assertNoOverflow(page, "mobile 2D editor");
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "Escape cancels numeric, object name and layer rename edits without saving",
      async fn(t) {
        const user = await app.setupDesigner(t.browser, t.baseURL, scope, {
          label: "escape",
          designName: "Escape Studio",
        });
        const { page, designId } = user;
        try {
          await addFromLibrary(page, "Sofa");
          await page
            .getByRole("heading", { name: "Sofa", exact: true })
            .waitFor({ state: "visible" });
          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          const saved = await waitForDesign(
            page,
            designId,
            (design) => design.furniture.length === 1,
            "baseline sofa saved",
          );
          const baseItem = saved.furniture[0];

          const patchRequests = [];
          const detailRoute = new RegExp(`/api/designs/${designId}(\\?|$)`);
          const onRequest = (request) => {
            if (
              request.method() === "PATCH" &&
              detailRoute.test(new URL(request.url()).pathname)
            ) {
              patchRequests.push(request.url());
            }
          };
          page.on("request", onRequest);

          // Live numeric edits are reverted to the focus-start value on Escape.
          const xInput = page.getByLabel("X", { exact: true });
          await xInput.focus();
          await xInput.fill("2");
          assert.equal(await xInput.inputValue(), "2");
          await xInput.press("Escape");
          assert.equal(await xInput.inputValue(), "3");

          // Object name edits are live in the Layers panel, then fully reverted.
          const objectName = page.getByLabel("Object name", { exact: true });
          await objectName.focus();
          await objectName.fill("Temporary Name");
          assert.deepEqual(await layerNames(page), ["Temporary Name"]);
          await objectName.press("Escape");
          assert.equal(await objectName.inputValue(), "Sofa");
          assert.deepEqual(await layerNames(page), ["Sofa"]);

          // Layer inline rename cancels on Escape and keeps the previous name.
          await page.getByRole("button", { name: "Rename Sofa", exact: true }).click();
          const renameInput = page.getByLabel("Layer name for Sofa", { exact: true });
          await renameInput.waitFor({ state: "visible" });
          await renameInput.fill("Temporary Layer");
          await renameInput.press("Escape");
          await renameInput.waitFor({ state: "detached" });
          assert.deepEqual(await layerNames(page), ["Sofa"]);
          assert.equal(await objectName.inputValue(), "Sofa");

          // No history commit or autosave PATCH should result from cancellations.
          await waitForEditorStatus(page, "saved");
          await app.delay(2300);
          page.off("request", onRequest);
          assert.equal(
            patchRequests.length,
            0,
            `cancelled edits must not trigger PATCH requests: ${patchRequests.join(", ")}`,
          );
          assert.equal(await editorStatus(page).getAttribute("data-status"), "saved");
          const unchanged = await app.api.getDesign(page, designId);
          assert.equal(unchanged.design.furniture.length, 1);
          assert.equal(unchanged.design.furniture[0].label, undefined);
          assertClose(unchanged.design.furniture[0].x, baseItem.x, 0.011, "cancelled sofa x");

          // A valid edit still commits after cancelled interactions.
          await xInput.fill("2.5");
          await xInput.press("Enter");
          await clickSave(page);
          await waitForEditorStatus(page, "saved");
          const committed = await waitForDesign(
            page,
            designId,
            (design) =>
              design.furniture.length === 1 && Math.abs(design.furniture[0].x - 2.5) < 0.011,
            "post-cancel sofa x saved",
          );
          assertClose(committed.furniture[0].x, 2.5, 0.011, "post-cancel sofa x");
        } finally {
          await app.closeUsers(user);
        }
      },
    },
  ],
});
