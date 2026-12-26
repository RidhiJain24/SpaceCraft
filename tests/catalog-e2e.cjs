/*
 * Expanded built-in catalogue E2E:
 * - 220 assets (211 furniture + 9 architecture) with complete metadata and
 *   paired 2D/3D coverage, matching frontend/backend prices and allow-lists
 * - all 160 expanded furniture pieces persist and render in the 2D workspace
 *   and the 3D floor view, and are priced by the authoritative estimator
 * - library browsing, search, metadata, placement, transforms, finish mapping,
 *   autosave/reload restoration and cost totals for expanded pieces
 *
 * Run as part of: node tests/run-e2e.cjs
 * Or directly:     node tests/catalog-e2e.cjs
 */
const assert = require("node:assert/strict");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const { runSuite } = require("./support/harness.cjs");
const app = require("./support/app.cjs");

const scope = app.createScope("catalog");

async function waitWorkspace(page, timeout = 30000) {
  await page.locator('[data-testid="floor-plan-workspace"]').waitFor({
    state: "visible",
    timeout,
  });
  await page.locator('[data-testid="floor-canvas"]').waitFor({ state: "visible", timeout });
}

async function waitSaved(page, timeout = 15000) {
  await page.waitForFunction(
    () =>
      document.querySelector('[data-testid="save-status"]')?.getAttribute("data-status") ===
      "saved",
    null,
    { timeout },
  );
}

async function waitPlanState(page, planId, predicate, label = "floor plan state") {
  const data = await app.savedPlanState(page, planId, predicate, label);
  return data.floorPlan;
}

runSuite({
  name: "catalog-e2e",
  async teardown() {
    try {
      const summary = await scope.cleanup();
      console.log(`cleanup catalog-e2e: ${JSON.stringify(summary)}`);
    } finally {
      await app.disconnectDb();
    }
  },
  allow: {
    console: [/WebGL/i, /status of 401.*\/api\/auth\/me/],
    responses: [/^401 GET .*\/api\/auth\/me$/],
  },
  testTimeoutMs: 120000,
  tests: [
    {
      name: "catalogue metadata, paired 2D/3D coverage, prices and backend allow-lists stay consistent",
      async fn(t) {
        await app.gotoApp(t.page, t.baseURL, "/");
        const summary = await t.page.evaluate(async () => {
          const catalog = await import("/src/editor/furnitureCatalog.js");
          const expandedMod = await import("/src/editor/catalog/expandedCatalog.js");
          const shapes = await import("/src/editor/components/ExpandedFurnitureShape.jsx");
          const models = await import("/src/editor3d/models/index.js");
          const constants3d = await import("/src/editor3d/constants.js");
          const fpConstants = await import("/src/floorplan/constants.js");

          const all = catalog.FURNITURE_CATALOG;
          const furniture = all.filter((entry) => entry.kind === "furniture");
          const architecture = all.filter((entry) => entry.kind === "architecture");
          const expanded = expandedMod.EXPANDED_FURNITURE;
          const legacy = furniture.filter((entry) => !expandedMod.EXPANDED_BY_ID[entry.id]);
          const finishKeys = catalog.FINISH_KEYS;
          const shapeFamilies = Object.keys(shapes.EXPANDED_2D_RENDERERS ?? {});
          const modelFamilies = Object.keys(models.EXPANDED_FAMILY_MODELS ?? {});
          const rates = fpConstants.DEFAULT_UNIT_RATES ?? {};
          const modelsMap = models.FURNITURE_MODELS ?? {};
          const heights = constants3d.FURNITURE_HEIGHTS ?? {};

          const issues = [];
          const ids = all.map((entry) => entry.id);
          const names = all.map((entry) => entry.name);
          for (const value of new Set(ids)) {
            if (ids.filter((entry) => entry === value).length > 1) {
              issues.push(`duplicate id ${value}`);
            }
          }
          for (const value of new Set(names)) {
            if (names.filter((entry) => entry === value).length > 1) {
              issues.push(`duplicate name ${value}`);
            }
          }

          for (const entry of all) {
            const tag = `asset ${entry.id}`;
            if (typeof entry.name !== "string" || !entry.name.trim()) issues.push(`${tag} name`);
            if (typeof entry.category !== "string" || !entry.category) issues.push(`${tag} category`);
            if (typeof entry.style !== "string" || !entry.style) issues.push(`${tag} style`);
            if (!Array.isArray(entry.tags) || entry.tags.length === 0) issues.push(`${tag} tags`);
            if (typeof entry.price !== "number" || !(entry.price > 0)) issues.push(`${tag} price`);
            if (!Array.isArray(entry.materials) || entry.materials.length === 0) {
              issues.push(`${tag} materials`);
            }
            if (!finishKeys.includes(entry.defaultFinish)) {
              issues.push(`${tag} defaultFinish ${entry.defaultFinish}`);
            }
            if (!Array.isArray(entry.finishOptions) || entry.finishOptions.length === 0) {
              issues.push(`${tag} finishOptions`);
            } else {
              if (!entry.finishOptions.includes(entry.defaultFinish)) {
                issues.push(`${tag} defaultFinish missing from finishOptions`);
              }
              for (const finish of entry.finishOptions) {
                if (!finishKeys.includes(finish)) issues.push(`${tag} unknown finish ${finish}`);
              }
            }
            if (typeof entry.defaultWidth !== "number" || !(entry.defaultWidth > 0)) {
              issues.push(`${tag} width`);
            }
            if (typeof entry.defaultHeight !== "number" || !(entry.defaultHeight > 0)) {
              issues.push(`${tag} depth`);
            }
            if (entry.kind === "furniture") {
              if (entry.defaultWidth < 0.2 || entry.defaultHeight < 0.2) {
                issues.push(`${tag} below 0.2 m editor footprint`);
              }
            }
          }

          const styles = new Set(expandedMod.ASSET_STYLES);
          const renderedStyles = new Set(expanded.map((entry) => entry.style));
          const shapeFamilySet = new Set(shapeFamilies);
          const modelFamilySet = new Set(modelFamilies);
          for (const entry of expanded) {
            const tag = `expanded ${entry.id}`;
            if (entry.kind !== "furniture") issues.push(`${tag} kind`);
            if (!styles.has(entry.style)) issues.push(`${tag} style ${entry.style}`);
            if (typeof entry.family !== "string") issues.push(`${tag} family`);
            if (!shapeFamilySet.has(entry.family)) issues.push(`${tag} missing 2D family`);
            if (!modelFamilySet.has(entry.family)) issues.push(`${tag} missing 3D family`);
            if (!entry.traits || typeof entry.traits !== "object") issues.push(`${tag} traits`);
            if (typeof entry.verticalHeight !== "number" || !(entry.verticalHeight > 0)) {
              issues.push(`${tag} verticalHeight`);
            }
            if (typeof entry.description !== "string" || entry.description.length <= 10) {
              issues.push(`${tag} description`);
            }
            if (!(entry.id in rates) || rates[entry.id] !== entry.price) {
              issues.push(`${tag} frontend rate`);
            }
          }

          for (const entry of furniture) {
            const tag = `furniture ${entry.id}`;
            if (!modelsMap[entry.id]) issues.push(`${tag} missing 3D model`);
            if (typeof heights[entry.id] !== "number" || !(heights[entry.id] > 0)) {
              issues.push(`${tag} missing 3D height`);
            }
            if (!(entry.id in rates) || rates[entry.id] !== entry.price) {
              issues.push(`${tag} frontend rate`);
            }
          }

          return {
            total: all.length,
            furniture: furniture.length,
            architecture: architecture.length,
            expanded: expanded.length,
            legacy: legacy.length,
            finishKeys,
            styles: [...styles],
            renderedStyles: [...renderedStyles],
            styleCounts: Object.fromEntries(
              [...renderedStyles]
                .sort()
                .map((style) => [style, expanded.filter((entry) => entry.style === style).length]),
            ),
            categoryCounts: Object.fromEntries(
              [...new Set(expanded.map((entry) => entry.category))]
                .sort()
                .map((category) => [
                  category,
                  expanded.filter((entry) => entry.category === category).length,
                ]),
            ),
            expandedFamilies: new Set(expanded.map((entry) => entry.family)).size,
            shapeFamilies: shapeFamilies.length,
            modelFamilies: modelFamilies.length,
            modelCount: Object.keys(modelsMap).length,
            heightCount: Object.keys(heights).length,
            rateCount: Object.keys(rates).length,
            issues,
            entries: all.map((entry) => ({
              id: entry.id,
              name: entry.name,
              kind: entry.kind,
              defaultFinish: entry.defaultFinish,
              price: entry.price,
            })),
          };
        });

        assert.equal(summary.total, 220);
        assert.equal(summary.furniture, 211);
        assert.equal(summary.architecture, 9);
        assert.equal(summary.expanded, 160);
        assert.equal(summary.legacy, 51);
        assert.deepEqual([...summary.finishKeys].sort(), [
          "brass",
          "charcoal",
          "clay",
          "linen",
          "oak",
          "olive",
          "walnut",
        ]);
        assert.deepEqual(summary.issues, []);
        assert.equal(summary.expandedFamilies, 25);
        assert.equal(summary.shapeFamilies, 25);
        assert.equal(summary.modelFamilies, 25);
        assert.equal(summary.modelCount, 211);
        assert.equal(summary.heightCount, 211);
        assert.equal(summary.rateCount, 211);
        assert.deepEqual(summary.renderedStyles.sort(), [...summary.styles].sort());
        assert.deepEqual(Object.keys(summary.categoryCounts).sort(), [
          "bathroom",
          "bedroom",
          "dining",
          "kitchen",
          "lighting",
          "living",
          "office",
          "storage",
        ]);
        for (const style of summary.styles) {
          assert.ok(summary.styleCounts[style] > 0, `${style} should have expanded assets`);
        }
        for (const category of Object.keys(summary.categoryCounts)) {
          assert.ok(
            summary.categoryCounts[category] > 0,
            `${category} should have expanded assets`,
          );
        }

        const backendEditor = await import(
          pathToFileURL(path.join(t.shared.root, "backend/src/utils/editorValidation.js")).href
        );
        const backendFloorPlan = await import(
          pathToFileURL(path.join(t.shared.root, "backend/src/utils/floorPlanValidation.js")).href
        );
        const backendCatalog = backendEditor.FURNITURE_CATALOG;
        const backendIds = Object.keys(backendCatalog);
        assert.equal(backendIds.length, 220);
        assert.deepEqual(
          backendIds.slice().sort(),
          summary.entries.map((entry) => entry.id).sort(),
        );
        for (const entry of summary.entries) {
          const backendEntry = backendCatalog[entry.id];
          assert.ok(backendEntry, `backend allow-list missing ${entry.id}`);
          assert.equal(backendEntry.name, entry.name, `backend name mismatch for ${entry.id}`);
          assert.equal(backendEntry.kind, entry.kind, `backend kind mismatch for ${entry.id}`);
          assert.equal(
            backendEntry.defaultFinish,
            entry.defaultFinish,
            `backend defaultFinish mismatch for ${entry.id}`,
          );
        }
        const backendRates = backendFloorPlan.DEFAULT_UNIT_RATES;
        for (const entry of summary.entries.filter((item) => item.kind === "furniture")) {
          assert.equal(
            backendRates[entry.id],
            entry.price,
            `backend rate mismatch for ${entry.id}`,
          );
        }
      },
    },
    {
      name: "all 160 expanded pieces persist with their 3D models and render in the 2D workspace and 3D floor view",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "render",
          name: "E2E Catalogue Renderer",
        });
        const { page } = user;
        try {
          const expanded = await page.evaluate(async () => {
            const mod = await import("/src/editor/catalog/expandedCatalog.js");
            return mod.EXPANDED_FURNITURE.map((entry) => ({
              id: entry.id,
              width: entry.defaultWidth,
              depth: entry.defaultHeight,
              finish: entry.defaultFinish,
              price: entry.price,
            }));
          });
          assert.equal(expanded.length, 160);
          const expectedFurnitureTotal = expanded.reduce((sum, entry) => sum + entry.price, 0);

          const rooms = [
            {
              id: "room-gallery-a",
              name: "Gallery A",
              type: "living",
              x: 0,
              y: 0,
              polygon: [
                { x: 0, y: 0 },
                { x: 30, y: 0 },
                { x: 30, y: 40 },
                { x: 0, y: 40 },
              ],
              flooringMaterialId: "engineered-oak",
              wallMaterialId: "warm-limewash",
              ceilingMaterialId: "matte-plaster",
              items: [],
            },
            {
              id: "room-gallery-b",
              name: "Gallery B",
              type: "living",
              x: 30,
              y: 0,
              polygon: [
                { x: 0, y: 0 },
                { x: 30, y: 0 },
                { x: 30, y: 40 },
                { x: 0, y: 40 },
              ],
              flooringMaterialId: "engineered-oak",
              wallMaterialId: "warm-limewash",
              ceilingMaterialId: "matte-plaster",
              items: [],
            },
          ];
          expanded.forEach((entry, index) => {
            const room = index < 80 ? rooms[0] : rooms[1];
            room.items.push({
              id: `item-exp-${index}`,
              kind: "builtin",
              type: entry.id,
              x: 15 + (index % 5) * 0.1,
              y: 20 + ((index % 7) - 3) * 0.05,
              width: entry.width,
              height: entry.depth,
              rotation: (index % 4) * 90,
              properties: { finish: entry.finish },
            });
          });

          const payload = {
            name: "Expanded Catalogue Gallery",
            unit: "m",
            width: 60,
            length: 40,
            rooms,
          };
          const created = await app.api.createFloorPlan(page, payload);
          const createdPlan = created.floorPlan;
          assert.ok(createdPlan?.id, "plan creation should return a floor plan");
          const planId = createdPlan.id;
          scope.rememberPlan(planId);
          assert.equal(createdPlan.rooms.length, 2);
          assert.equal(
            createdPlan.rooms.reduce((sum, room) => sum + room.items.length, 0),
            160,
          );

          const estimate = await app.api.estimateFloorPlan(page, payload);
          const itemCategories = ["furniture", "kitchen", "bathroom", "storage", "lighting"];
          const estimatedItemTotal = itemCategories.reduce(
            (sum, category) => sum + (estimate.estimate.categories[category] ?? 0),
            0,
          );
          assert.equal(
            estimatedItemTotal,
            expectedFurnitureTotal,
            "authoritative estimate should price every expanded asset at catalogue price",
          );
          assert.ok(estimate.estimate.total > expectedFurnitureTotal);

          await app.gotoApp(page, t.baseURL, `/floor-plans/${planId}`);
          await waitWorkspace(page);
          await page
            .locator('[data-testid="left-aside"] [data-testid="panel-tab-library"]')
            .click();
          const rows = page.locator('[data-testid="furniture-library-list"] > li');
          await rows.first().waitFor({ state: "visible", timeout: 30000 });
          await app.waitFor(async () => (await rows.count()) === 211, {
            label: "library to list all 211 furniture pieces",
            timeout: 30000,
          });

          // Let the 2D canvas finish its render pass for the 160 placed items.
          await app.delay(800);
          assert.equal(await page.locator('[data-testid="floor-canvas"]').count(), 1);

          await page.locator('[data-testid="view-mode-3d-floor"]').click();
          await page.locator('[data-testid="floor-3d-view"][data-ready="true"]').waitFor({
            state: "visible",
            timeout: 60000,
          });
          await page.locator('[data-testid="floor-3d-canvas"]').waitFor({
            state: "visible",
            timeout: 30000,
          });
          await app.delay(600);

          const reloaded = await app.api.getFloorPlan(page, planId);
          assert.equal(
            reloaded.floorPlan.rooms.reduce((sum, room) => sum + room.items.length, 0),
            160,
          );
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "expanded furniture library metadata, placement transforms, finishes, autosave reload and cost total work end to end",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "placement",
          name: "E2E Expanded Placement",
        });
        const { page } = user;
        try {
          const planId = await app.createFloorPlanViaUI(page, t.baseURL, scope, {
            name: "Expanded Library Plan",
            width: 12,
            length: 10,
          });
          await waitWorkspace(page);
          await app.addRoomViaWorkspace(page, {
            name: "Library Room",
            type: "living",
            width: 8,
            length: 7,
          });
          const initialPlan = await waitPlanState(
            page,
            planId,
            (plan) => plan.rooms?.length === 1,
            "library room saved",
          );
          await waitSaved(page);
          const roomId = initialPlan.rooms[0].id;
          await page.locator(`[data-testid="room-row-${roomId}"]`).click();
          await page
            .locator('[data-testid="left-aside"] [data-testid="panel-tab-library"]')
            .click();

          const rows = page.locator('[data-testid="furniture-library-list"] > li');
          await rows.first().waitFor({ state: "visible", timeout: 30000 });
          await app.waitFor(async () => (await rows.count()) === 211, {
            label: "211 library rows",
            timeout: 30000,
          });

          const search = page.locator('[data-testid="library-search"]');
          await search.fill("Bouclé Bar Stool");
          await app.waitFor(async () => (await rows.count()) === 1, {
            label: "Bouclé Bar Stool search result",
          });
          const stoolRowText = app.norm(await rows.first().innerText());
          assert.match(stoolRowText, /Bouclé Bar Stool/);
          assert.match(stoolRowText, /0\.44 \u00d7 0\.44 m/);
          assert.match(stoolRowText, /Luxury\s*\u00b7\s*\u20b918,000/);

          await page.locator('[data-testid="add-builtin-stool-boucle"]').click();
          const inspector = page.locator('[data-testid="item-inspector"]');
          await inspector.waitFor({ state: "visible" });
          assert.match(app.norm(await inspector.innerText()), /Bouclé Bar Stool/);
          assert.equal(await page.locator('[data-testid="item-width-input"]').inputValue(), "0.44");
          assert.equal(await page.locator('[data-testid="item-height-input"]').inputValue(), "0.44");
          assert.equal(await page.locator('[data-testid="item-finish-select"]').inputValue(), "linen");
          const stoolItemId = await inspector.getAttribute("data-item-id");
          assert.ok(stoolItemId);

          const xInput = page.locator('[data-testid="item-x-input"]');
          await xInput.fill("2");
          await xInput.press("Enter");
          const widthInput = page.locator('[data-testid="item-width-input"]');
          await widthInput.fill("0.6");
          await widthInput.press("Enter");
          const rotationInput = page.locator('[data-testid="item-rotation-input"]');
          await rotationInput.fill("45");
          await rotationInput.press("Enter");
          await page.locator('[data-testid="item-finish-select"]').selectOption("clay");
          assert.equal(await page.locator('[data-testid="item-height-input"]').inputValue(), "0.6");

          await search.fill("Arc Floor Lamp");
          await app.waitFor(async () => (await rows.count()) === 1, {
            label: "Arc Floor Lamp search result",
          });
          const lampRowText = app.norm(await rows.first().innerText());
          assert.match(lampRowText, /Arc Floor Lamp/);
          assert.match(lampRowText, /0\.9 \u00d7 0\.9 m/);
          assert.match(lampRowText, /Luxury\s*\u00b7\s*\u20b922,000/);
          await page.locator('[data-testid="add-builtin-floor-lamp-arc"]').click();
          await app.waitFor(
            async () => (await inspector.getAttribute("data-item-id")) !== stoolItemId,
            { label: "Arc Floor Lamp selected" },
          );
          assert.match(app.norm(await inspector.innerText()), /Arc Floor Lamp/);
          assert.equal(await page.locator('[data-testid="item-finish-select"]').inputValue(), "brass");
          await page.locator('[data-testid="item-finish-select"]').selectOption("charcoal");

          const persisted = await waitPlanState(
            page,
            planId,
            (plan) => {
              const items = plan.rooms?.[0]?.items ?? [];
              const stool = items.find((item) => item.type === "stool-boucle");
              const lamp = items.find((item) => item.type === "floor-lamp-arc");
              return Boolean(
                items.length === 2 &&
                  stool &&
                  lamp &&
                  Math.abs(stool.x - 2) < 0.011 &&
                  Math.abs(stool.width - 0.6) < 0.011 &&
                  Math.abs(stool.height - 0.6) < 0.011 &&
                  Math.abs(stool.rotation - 45) < 0.011 &&
                  stool.properties?.finish === "clay" &&
                  Math.abs(lamp.width - 0.9) < 0.011 &&
                  Math.abs(lamp.height - 0.9) < 0.011 &&
                  lamp.properties?.finish === "charcoal",
              );
            },
            "expanded furniture placement saved",
          );
          await waitSaved(page);
          const savedStool = persisted.rooms[0].items.find((item) => item.type === "stool-boucle");
          const savedLamp = persisted.rooms[0].items.find((item) => item.type === "floor-lamp-arc");
          assert.equal(savedStool.kind, "builtin");
          assert.equal(savedLamp.kind, "builtin");

          const costTab = page.locator('[data-testid="right-aside"] [data-testid="panel-tab-cost"]');
          await costTab.click();
          const cost = page.locator('[data-testid="right-aside"] [data-testid="cost-planner"]');
          await cost
            .locator('[data-testid="cost-summary"][data-scope="floor"]')
            .waitFor({ state: "visible", timeout: 15000 });
          const furnitureCost = cost.locator('[data-testid="cost-category-furniture"]');
          const lightingCost = cost.locator('[data-testid="cost-category-lighting"]');
          await app.waitFor(
            async () =>
              /\u20b918,000/.test(app.norm(await furnitureCost.innerText())) &&
              /\u20b922,000/.test(app.norm(await lightingCost.innerText())),
            { label: "cost breakdown to include both expanded pieces", timeout: 15000 },
          );
          assert.match(app.norm(await furnitureCost.innerText()), /\u20b918,000/);
          assert.match(app.norm(await lightingCost.innerText()), /\u20b922,000/);

          await page.reload({ waitUntil: "domcontentloaded" });
          await waitWorkspace(page);
          const afterReload = await app.api.getFloorPlan(page, planId);
          const reloadedItems = afterReload.floorPlan.rooms[0].items;
          assert.equal(reloadedItems.length, 2);
          assert.equal(
            reloadedItems.find((item) => item.type === "stool-boucle").properties.finish,
            "clay",
          );
          await page
            .locator('[data-testid="right-aside"] [data-testid="panel-tab-cost"]')
            .click();
          const costAfter = page.locator(
            '[data-testid="right-aside"] [data-testid="cost-planner"]',
          );
          await costAfter
            .locator('[data-testid="cost-summary"][data-scope="floor"]')
            .waitFor({ state: "visible", timeout: 15000 });
          const furnitureCostAfter = costAfter.locator('[data-testid="cost-category-furniture"]');
          const lightingCostAfter = costAfter.locator('[data-testid="cost-category-lighting"]');
          await app.waitFor(
            async () =>
              /\u20b918,000/.test(app.norm(await furnitureCostAfter.innerText())) &&
              /\u20b922,000/.test(app.norm(await lightingCostAfter.innerText())),
            { label: "reloaded cost breakdown to include both expanded pieces", timeout: 15000 },
          );
          assert.match(app.norm(await furnitureCostAfter.innerText()), /\u20b918,000/);
          assert.match(app.norm(await lightingCostAfter.innerText()), /\u20b922,000/);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
  ],
});
