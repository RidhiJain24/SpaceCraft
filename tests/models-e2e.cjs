/*
 * My Models (custom 3D model library) E2E:
 * - Empty state, client-side file validation and server-side file validation
 * - Upload failure recovery and retry
 * - Throttled upload progress, derived display names and the WebGL preview
 * - Search, rename validation/cancel, delete confirmation/cancel and reload
 *
 * Run as part of: node tests/run-e2e.cjs
 * Or directly:     node tests/models-e2e.cjs
 */
const assert = require("node:assert/strict");
const { runSuite } = require("./support/harness.cjs");
const app = require("./support/app.cjs");
const fixtures = require("./support/modelFixtures.cjs");

const scope = app.createScope("models");

function modelsLoading(page) {
  return page.locator('[data-testid="models-loading"]');
}

async function gotoModels(page, baseURL) {
  await app.gotoApp(page, baseURL, "/models");
  await modelsLoading(page).waitFor({ state: "detached", timeout: 20000 });
}

function uploadDialog(page) {
  return page.locator("dialog[open]");
}

async function openUploadDialog(page) {
  const trigger = page.locator('[data-testid="open-upload-dialog"]');
  if (await trigger.count()) {
    await trigger.click();
  } else {
    await page.getByRole("button", { name: "Upload your first model", exact: true }).click();
  }
  await page.locator("#upload-model-title").waitFor({ state: "visible" });
  return uploadDialog(page);
}

function fileSelection(page) {
  return page.locator('[data-testid="model-file-input"]');
}

async function chooseFile(page, file) {
  await fileSelection(page).setInputFiles(file);
}

function modelRow(page, name) {
  return page
    .locator('[data-testid="model-row"]')
    .filter({ has: page.locator('[data-testid="model-name"]', { hasText: name }) });
}

async function uploadThroughUi(page, { name, fileName, buffer, mimeType = "model/gltf-binary" }) {
  await chooseFile(page, { name: fileName, mimeType, buffer });
  await page.locator('[data-testid="upload-selected-file"]').waitFor({ state: "visible" });
  await page.locator("#model-upload-name").fill(name);
  await uploadDialog(page)
    .getByRole("button", { name: "Upload model", exact: true })
    .click();
  await page.locator('[data-testid="upload-success"]').waitFor({ state: "visible", timeout: 20000 });
}

runSuite({
  name: "models-e2e",
  async teardown() {
    try {
      const summary = await scope.cleanup();
      console.log(`cleanup models-e2e: ${JSON.stringify(summary)}`);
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
      name: "empty library rejects unsupported, empty, external-reference and corrupt model files",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "invalid",
          name: "E2E Model Validator",
        });
        const { page } = user;
        try {
          await gotoModels(page, t.baseURL);
          const empty = page.locator('[data-testid="models-empty"]');
          await empty.waitFor({ state: "visible" });
          const emptyText = app.norm(await empty.innerText());
          assert.match(emptyText, /starts here/);
          assert.match(emptyText, /\.glb/);
          assert.match(emptyText, /private to your studio/i);
          assert.match(app.norm(await page.locator('[data-testid="model-usage"]').innerText()), /No models yet/);

          const dialog = await openUploadDialog(page);

          // Client-side extension check: .obj never becomes a selected file.
          await chooseFile(page, {
            name: "unsupported.obj",
            mimeType: "model/obj",
            buffer: Buffer.from("o cube\n", "utf8"),
          });
          const fileError = page.locator('[data-testid="model-file-error"]');
          await fileError.waitFor({ state: "visible" });
          assert.match(
            app.norm(await fileError.innerText()),
            /Only \.glb and \.gltf model files are supported/,
          );
          assert.equal(await page.locator('[data-testid="upload-selected-file"]').count(), 0);
          assert.equal(
            await dialog.getByRole("button", { name: "Upload model", exact: true }).isDisabled(),
            true,
          );

          // Client-side empty-file check.
          await chooseFile(page, {
            name: "empty.glb",
            mimeType: "model/gltf-binary",
            buffer: Buffer.alloc(0),
          });
          await app.waitFor(
            async () =>
              /The selected model file is empty\./.test(app.norm(await fileError.innerText())),
            { label: "empty file validation message" },
          );
          assert.equal(await page.locator('[data-testid="upload-selected-file"]').count(), 0);

          // Server-side validation of an external .bin reference in a .gltf.
          t.allow({
            responses: [/^400 POST .*\/api\/models$/],
            console: [/Failed to load resource: the server responded with a status of 400/],
          });
          const external = fixtures.buildExternalResourceGltf();
          await chooseFile(page, {
            name: external.name,
            mimeType: external.mimeType,
            buffer: external.buffer,
          });
          await page.locator('[data-testid="upload-selected-file"]').waitFor({ state: "visible" });
          await page.locator("#model-upload-name").fill("Broken External");
          await dialog.getByRole("button", { name: "Upload model", exact: true }).click();
          const uploadError = page.locator('[data-testid="upload-error"]');
          await uploadError.waitFor({ state: "visible" });
          assert.match(
            app.norm(await uploadError.innerText()),
            /references an external file\. Custom models must be self-contained/,
          );
          await dialog
            .getByRole("button", { name: "Try upload again", exact: true })
            .waitFor({ state: "visible" });

          // Server-side validation of a corrupt GLB header. Choosing a new file
          // clears the previous server error and resets the submit button.
          await chooseFile(page, {
            name: "corrupt.glb",
            mimeType: "model/gltf-binary",
            buffer: fixtures.buildCorruptGlb(),
          });
          await page.locator('[data-testid="upload-selected-file"]').waitFor({ state: "visible" });
          await dialog
            .getByRole("button", { name: "Upload model", exact: true })
            .click();
          await uploadError.waitFor({ state: "visible" });
          assert.match(
            app.norm(await uploadError.innerText()),
            /missing the GLB binary header/,
          );
          await dialog
            .getByRole("button", { name: "Try upload again", exact: true })
            .waitFor({ state: "visible" });
          assert.equal(await page.locator('[data-testid="upload-selected-file"]').isVisible(), true);

          const list = await app.api.listModels(page);
          assert.deepEqual(list.models, []);
          assert.equal(list.usage.modelCount, 0);

          await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
          await uploadDialog(page).waitFor({ state: "detached" });
          await empty.waitFor({ state: "visible" });
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "failed upload keeps the file for retry, then succeeds and opens the 3D preview",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "retry",
          name: "E2E Model Retry",
        });
        const { page, context } = user;
        try {
          await gotoModels(page, t.baseURL);
          await page.locator('[data-testid="models-empty"]').waitFor({ state: "visible" });
          const dialog = await openUploadDialog(page);

          const glb = fixtures.buildTriangleGlb(0);
          await chooseFile(page, {
            name: "studio-stool.glb",
            mimeType: "model/gltf-binary",
            buffer: glb,
          });
          await page.locator('[data-testid="upload-selected-file"]').waitFor({ state: "visible" });
          await page.locator("#model-upload-name").fill("Studio Stool");

          let failUpload = true;
          const uploadRoute = `**/api/models`;
          await page.route(uploadRoute, async (route) => {
            if (route.request().method() === "POST" && failUpload) {
              failUpload = false;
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
            responses: [/^500 POST .*\/api\/models$/],
            console: [/status of 500/],
          });

          await dialog.getByRole("button", { name: "Upload model", exact: true }).click();
          const uploadError = page.locator('[data-testid="upload-error"]');
          await uploadError.waitFor({ state: "visible" });
          assert.match(
            app.norm(await uploadError.innerText()),
            /The studio hit a snag\. Please try again\./,
          );
          await dialog
            .getByRole("button", { name: "Try upload again", exact: true })
            .waitFor({ state: "visible" });
          assert.equal(await page.locator("#model-upload-name").inputValue(), "Studio Stool");
          assert.equal(await page.locator('[data-testid="upload-selected-file"]').isVisible(), true);

          // The failed attempt must not leave a model behind.
          assert.equal((await app.api.listModels(page)).models.length, 0);

          await page.unroute(uploadRoute);
          await dialog
            .getByRole("button", { name: "Try upload again", exact: true })
            .click();
          const success = page.locator('[data-testid="upload-success"]');
          await success.waitFor({ state: "visible", timeout: 20000 });
          const successText = app.norm(await success.innerText());
          assert.match(successText, /It\u2019s on your shelf\./);
          assert.match(successText, /Studio Stool/);
          assert.match(successText, /GLB/);

          // Open the preview straight from the success screen.
          await success.getByRole("button", { name: "Preview model", exact: true }).click();
          const previewTitle = page.locator("#model-preview-title");
          await previewTitle.waitFor({ state: "visible" });
          assert.equal(app.norm(await previewTitle.innerText()), "Studio Stool");
          const stage = page.locator('[data-testid="model-preview-stage"]');
          await stage.waitFor({ state: "visible" });
          const previewState = await app.waitFor(
            async () => {
              const state = await stage.getAttribute("data-preview-state");
              return ["ready", "error"].includes(state) ? state : null;
            },
            { label: "model preview to finish loading", timeout: 25000 },
          );
          assert.equal(previewState, "ready", "WebGL preview should load the triangle fixture");
          await page.locator('[data-testid="model-preview-canvas"]').waitFor({ state: "visible" });
          assert.match(
            app.norm(await page.locator('[data-testid="model-preview-meta"]').innerText()),
            /GLB/,
          );
          await page.getByRole("button", { name: "Reset view", exact: true }).click();
          assert.equal(
            await context.pages().length > 0 && (await page.locator("#model-preview-title").isVisible()),
            true,
          );
          await page.keyboard.press("Escape");
          await previewTitle.waitFor({ state: "detached" });

          // The uploaded model is listed and persisted through the API/reload.
          const row = modelRow(page, "Studio Stool");
          await row.waitFor({ state: "visible" });
          assert.equal(
            app.norm(await row.locator('[data-testid="model-filename"]').innerText()),
            "studio-stool.glb",
          );
          const modelId = await row.getAttribute("data-model-id");
          scope.rememberModel(modelId);
          const listed = await app.api.listModels(page);
          assert.equal(listed.models.length, 1);
          assert.equal(listed.models[0].id, modelId);
          assert.equal(listed.models[0].name, "Studio Stool");
          assert.equal(listed.models[0].format, "glb");
          const single = await app.api.getModel(page, modelId);
          assert.equal(single.model.name, "Studio Stool");

          await page.reload({ waitUntil: "domcontentloaded" });
          await modelsLoading(page).waitFor({ state: "detached", timeout: 20000 });
          await modelRow(page, "Studio Stool").waitFor({ state: "visible" });
          assert.equal(
            app.norm(await page.locator('[data-testid="model-usage"]').innerText()),
            "1 model \u00b7 648 B of 100 MB used",
          );
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "throttled upload reports live progress, derives the name from the filename and previews",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "progress",
          name: "E2E Model Progress",
        });
        const { page, context } = user;
        const cdp = await context.newCDPSession(page);
        try {
          await gotoModels(page, t.baseURL);
          const dialog = await openUploadDialog(page);
          const padded = fixtures.buildPaddedGlb(262144);
          assert.equal(padded.length, 262148);
          await chooseFile(page, {
            name: "padded-progress.glb",
            mimeType: "model/gltf-binary",
            buffer: padded,
          });
          await page.locator('[data-testid="upload-selected-file"]').waitFor({ state: "visible" });
          assert.match(
            app.norm(await page.locator('[data-testid="upload-selected-file"]').innerText()),
            /256 KB/,
          );

          await cdp.send("Network.enable");
          await cdp.send("Network.emulateNetworkConditions", {
            offline: false,
            latency: 20,
            downloadThroughput: -1,
            uploadThroughput: 40 * 1024,
            connectionType: "cellular3g",
          });

          await dialog
            .getByRole("button", { name: "Upload model", exact: true })
            .click();
          const progressbar = page.getByRole("progressbar", { name: "Model upload progress" });
          await progressbar.waitFor({ state: "visible", timeout: 10000 });
          const observed = [];
          const uploadDone = page
            .locator('[data-testid="upload-success"]')
            .waitFor({ state: "visible", timeout: 40000 });
          await app.waitFor(
            async () => {
              const value = Number(await progressbar.getAttribute("aria-valuenow"));
              if (Number.isFinite(value)) observed.push(value);
              return observed.some((entry) => entry > 0 && entry < 100);
            },
            { label: "intermediate upload progress", timeout: 30000, interval: 80 },
          );
          await uploadDone;
          assert.ok(
            observed.some((value) => value > 0 && value < 100),
            `expected a mid-upload percentage, saw ${observed.join(",")}`,
          );
          assert.equal(
            await page.locator('[data-testid="upload-progress"]').count(),
            0,
          );

          await cdp.send("Network.emulateNetworkConditions", {
            offline: false,
            latency: 0,
            downloadThroughput: -1,
            uploadThroughput: -1,
            connectionType: "none",
          });

          const success = page.locator('[data-testid="upload-success"]');
          const successText = app.norm(await success.innerText());
          assert.match(successText, /padded-progress is ready to preview/);
          assert.match(successText, /GLB/);
          assert.match(successText, /256 KB/);

          await success.getByRole("button", { name: "Preview model", exact: true }).click();
          const stage = page.locator('[data-testid="model-preview-stage"]');
          await stage.waitFor({ state: "visible" });
          const previewState = await app.waitFor(
            async () => {
              const state = await stage.getAttribute("data-preview-state");
              return ["ready", "error"].includes(state) ? state : null;
            },
            { label: "padded model preview", timeout: 25000 },
          );
          assert.equal(previewState, "ready");
          await page.locator('[data-testid="model-preview-canvas"]').waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Reset view", exact: true }).click();
          await page.keyboard.press("Escape");
          await page.locator("#model-preview-title").waitFor({ state: "detached" });

          const row = modelRow(page, "padded-progress");
          await row.waitFor({ state: "visible" });
          const modelId = await row.getAttribute("data-model-id");
          scope.rememberModel(modelId);
          const listed = await app.api.listModels(page);
          assert.equal(listed.models.length, 1);
          assert.equal(listed.models[0].name, "padded-progress");
          assert.equal(listed.models[0].format, "glb");
          assert.equal(listed.models[0].sizeBytes, 262148);
        } finally {
          try {
            await cdp.send("Network.emulateNetworkConditions", {
              offline: false,
              latency: 0,
              downloadThroughput: -1,
              uploadThroughput: -1,
              connectionType: "none",
            });
          } catch {
            // Context may already be closed after a failure.
          }
          try {
            await cdp.detach();
          } catch {
            // Ignore detach errors.
          }
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "search, rename validation, cancel and delete confirmation work on the model library",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "manage",
          name: "E2E Model Manager",
        });
        const { page } = user;
        try {
          await gotoModels(page, t.baseURL);
          await page.locator('[data-testid="models-empty"]').waitFor({ state: "visible" });
          const dialog = await openUploadDialog(page);
          const glb = fixtures.buildTriangleGlb(0);

          await uploadThroughUi(page, {
            name: "Oak Side Table",
            fileName: "oak-side-table.glb",
            buffer: glb,
          });
          await page.locator('[data-testid="upload-success"]').getByRole("button", {
            name: "Upload another",
            exact: true,
          }).click();
          await page.locator("#upload-model-title").waitFor({ state: "visible" });
          await uploadThroughUi(page, {
            name: "Mint Chair",
            fileName: "mint-chair.glb",
            buffer: glb,
          });
          await page.keyboard.press("Escape");
          await page.locator("dialog[open]").waitFor({ state: "detached" });

          const rows = page.locator('[data-testid="model-row"]');
          await app.waitFor(async () => (await rows.count()) === 2, {
            label: "two uploaded models",
          });
          const ids = {};
          for (const name of ["Oak Side Table", "Mint Chair"]) {
            const id = await modelRow(page, name).getAttribute("data-model-id");
            ids[name] = id;
            scope.rememberModel(id);
          }

          // Search filtering, empty results and both clear-search controls.
          const search = page.getByLabel("Search models by name", { exact: true });
          await search.fill("oak");
          await app.waitFor(
            async () =>
              (await page.locator('[data-testid="model-row"]').count()) === 1 &&
              (await modelRow(page, "Oak Side Table").isVisible()),
            { label: "filtered oak search" },
          );
          await search.fill("zzz");
          const noResults = page.locator('[data-testid="models-no-results"]');
          await noResults.waitFor({ state: "visible" });
          assert.match(app.norm(await noResults.innerText()), /No models match/);
          assert.match(app.norm(await noResults.innerText()), /zzz/);
          await noResults.getByRole("button", { name: "Clear search", exact: true }).click();
          await app.waitFor(async () => (await rows.count()) === 2, {
            label: "search cleared from empty state",
          });
          assert.equal(await search.inputValue(), "");
          await search.fill("mint");
          await app.waitFor(async () => (await rows.count()) === 1, {
            label: "mint search filter",
          });
          await page.getByRole("button", { name: "Clear search", exact: true }).click();
          await app.waitFor(async () => (await rows.count()) === 2, {
            label: "search cleared from input button",
          });

          // Rename validation, then successful rename.
          await page.getByRole("button", { name: "Rename Oak Side Table", exact: true }).click();
          await page.locator("#rename-model-title").waitFor({ state: "visible" });
          const renameInput = page.locator("#rename-model-name");
          assert.equal(await renameInput.inputValue(), "Oak Side Table");
          await renameInput.fill("   ");
          await page.getByRole("button", { name: "Save name", exact: true }).click();
          await page.getByText("Model name is required.", { exact: true }).waitFor({ state: "visible" });
          assert.equal(await page.locator("#rename-model-title").isVisible(), true);
          await renameInput.fill("Terrace Table");
          await page.getByRole("button", { name: "Save name", exact: true }).click();
          await page.locator("#rename-model-title").waitFor({ state: "detached" });
          await modelRow(page, "Terrace Table").waitFor({ state: "visible" });
          assert.equal(await modelRow(page, "Oak Side Table").count(), 0);
          assert.match(
            app.norm(await page.locator('[data-testid="model-library-notice"]').innerText()),
            /Model renamed\./,
          );
          assert.equal(
            (await app.api.getModel(page, ids["Oak Side Table"])).model.name,
            "Terrace Table",
          );

          // Cancel rename keeps the existing name.
          await page.getByRole("button", { name: "Rename Mint Chair", exact: true }).click();
          await page.locator("#rename-model-title").waitFor({ state: "visible" });
          await page.locator("#rename-model-name").fill("Discarded Name");
          await page.getByRole("button", { name: "Keep name", exact: true }).click();
          await page.locator("#rename-model-title").waitFor({ state: "detached" });
          await modelRow(page, "Mint Chair").waitFor({ state: "visible" });

          // Cancel delete keeps the model.
          await page.getByRole("button", { name: "Delete Mint Chair", exact: true }).click();
          await page.locator("#delete-model-title").waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Keep model", exact: true }).click();
          await page.locator("#delete-model-title").waitFor({ state: "detached" });
          assert.equal(await rows.count(), 2);

          // Confirm delete removes the row and its stored file.
          await page.getByRole("button", { name: "Delete Mint Chair", exact: true }).click();
          await page.locator("#delete-model-title").waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Delete model", exact: true }).click();
          await page.locator("#delete-model-title").waitFor({ state: "detached" });
          await app.waitFor(async () => (await rows.count()) === 1, {
            label: "deleted row removed",
          });
          assert.equal(await modelRow(page, "Mint Chair").count(), 0);
          assert.match(
            app.norm(await page.locator('[data-testid="model-library-notice"]').innerText()),
            /Model deleted\./,
          );
          t.allow({
            responses: [/^404 GET .*\/api\/models\//],
            console: [/status of 404/],
          });
          const deletedLookup = await app.apiRequest(page, "GET", `/api/models/${ids["Mint Chair"]}`);
          assert.equal(deletedLookup.status, 404);
          const listedAfterDelete = await app.api.listModels(page);
          assert.deepEqual(
            listedAfterDelete.models.map((model) => model.name),
            ["Terrace Table"],
          );

          // Reload keeps the remaining rename; deleting the last model restores empty.
          await page.reload({ waitUntil: "domcontentloaded" });
          await modelsLoading(page).waitFor({ state: "detached", timeout: 20000 });
          await modelRow(page, "Terrace Table").waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Delete Terrace Table", exact: true }).click();
          await page.locator("#delete-model-title").waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Delete model", exact: true }).click();
          await page.locator("#delete-model-title").waitFor({ state: "detached" });
          await page.locator('[data-testid="models-empty"]').waitFor({ state: "visible" });
          assert.equal(await rows.count(), 0);
          assert.match(app.norm(await page.locator('[data-testid="model-usage"]').innerText()), /No models yet/);
          assert.equal((await app.api.listModels(page)).models.length, 0);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
  ],
});
