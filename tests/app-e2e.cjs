/*
 * App-level E2E: public pages, registration/login/logout, session persistence,
 * protected routes, dashboard design CRUD, room setup, responsive layouts,
 * accessibility basics and failed-API recovery.
 *
 * Run as part of: node tests/run-e2e.cjs
 * Or directly:     node tests/app-e2e.cjs
 */
const assert = require("node:assert/strict");
const { runSuite } = require("./support/harness.cjs");
const app = require("./support/app.cjs");

const scope = app.createScope("app");

runSuite({
  name: "app-e2e",
  setup(shared) {
    shared.scope = scope;
  },
  async teardown() {
    try {
      const summary = await scope.cleanup();
      console.log(`cleanup app-e2e: ${JSON.stringify(summary)}`);
    } finally {
      await app.disconnectDb();
    }
  },
  // Anonymous visitors probe /api/auth/me and correctly get a 401; this is the
  // app's normal logged-out bootstrap, not an unexpected failure.
  allow: {
    responses: [/^401 GET .*\/api\/auth\/me$/],
    console: [/status of 401.*\/api\/auth\/me/],
  },
  tests: [
    {
      name: "landing page, landmarks and 404 fallback render without errors",
      async fn(t) {
        const { page, baseURL } = t;
        await app.gotoApp(page, baseURL, "/");
        await page.locator("#hero-title").waitFor({ state: "visible" });
        assert.match(app.norm(await page.locator("#hero-title").innerText()), /The room,\s*before it/i);
        assert.equal(await page.locator("main#main-content").count(), 1);
        assert.equal(await page.locator("header").count() >= 1, true);
        assert.equal(await page.locator("footer").count() >= 1, true);
        const header = page.locator("header").first();
        await header.getByRole("link", { name: "Log in", exact: true }).waitFor();
        await header.getByRole("link", { name: "Get Started", exact: true }).waitFor();
        // Skip link is the first tab stop.
        await page.evaluate(() => document.body.focus());
        await page.keyboard.press("Tab");
        const focused = await page.evaluate(() => ({
          text: document.activeElement?.textContent?.trim(),
          href: document.activeElement?.getAttribute("href"),
        }));
        assert.equal(focused.text, "Skip to content");
        assert.equal(focused.href, "#main-content");
        await app.assertNoOverflow(page, "landing page");

        await app.gotoApp(page, baseURL, "/this-page-does-not-exist");
        await page.getByRole("heading", { level: 1 }).waitFor({ state: "visible" });
        const heading = app.norm(await page.getByRole("heading", { level: 1 }).innerText());
        assert.match(heading, /This room doesn.t exist\./);
        assert.match(app.norm(await page.locator("main").innerText()), /404/);
        await app.assertNoOverflow(page, "404 page");
        await page.getByRole("link", { name: "Back to home", exact: true }).click();
        await page.waitForURL((url) => new URL(url).pathname === "/");
        await page.locator("#hero-title").waitFor({ state: "visible" });
      },
    },
    {
      name: "registration form validates fields before creating an account",
      async fn(t) {
        const { page, baseURL } = t;
        let registerRequests = 0;
        page.on("request", (request) => {
          if (/\/api\/auth\/register/.test(request.url())) registerRequests += 1;
        });
        await app.gotoApp(page, baseURL, "/register");
        await page.locator("#name").waitFor({ state: "visible" });
        await page.locator('form[aria-label="Create account"] button[type="submit"]').click();
        for (const message of [
          "Full name is required.",
          "Email is required.",
          "Password is required.",
          "Please confirm your password.",
        ]) {
          await page.getByText(message, { exact: true }).waitFor({ state: "visible" });
        }
        await page.locator("#name").fill("A");
        await page.locator("#email").fill("not-an-email");
        await page.locator("#password").fill("short");
        await page.locator("#confirmPassword").fill("different");
        await page.locator('form[aria-label="Create account"] button[type="submit"]').click();
        for (const message of [
          "Full name must be between 2 and 80 characters.",
          "Enter a valid email address.",
          "Password must be at least 8 characters.",
          "Passwords do not match.",
        ]) {
          await page.getByText(message, { exact: true }).waitFor({ state: "visible" });
        }
        await app.assertNoOverflow(page, "register page");
        assert.equal(registerRequests, 0, "invalid registration must not call the API");
        assert.equal(new URL(page.url()).pathname, "/register");
        await page.getByRole("link", { name: "Sign in", exact: true }).waitFor();
      },
    },
    {
      name: "registration creates a session, profile menu works, session survives reload and logout clears it",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "session",
          name: "Riley Session",
        });
        const { page } = user;
        try {
          const welcome = app.norm(await page.locator("#welcome-title").innerText());
          assert.match(welcome, /Welcome in,\s*Riley Session\./);
          const me = await app.api.me(page);
          assert.equal(me.user.email, user.email);

          await page.getByRole("button", { name: "Profile menu for Riley Session" }).click();
          const panel = page.locator("#profile-panel");
          await panel.waitFor({ state: "visible" });
          assert.match(app.norm(await panel.innerText()), new RegExp(user.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
          assert.match(app.norm(await panel.innerText()), /In the studio since/);

          await page.reload({ waitUntil: "domcontentloaded" });
          await page.locator("#welcome-title").waitFor({ state: "visible" });
          assert.match(app.norm(await page.locator("#welcome-title").innerText()), /Riley Session/);

          await app.logoutUI(page);
          assert.equal(new URL(page.url()).pathname, "/");
          await page.locator("#hero-title").waitFor({ state: "visible" });

          t.allow({
            responses: [/^401 GET .*\/api\/auth\/me$/],
            console: [/status of 401/],
          });
          const afterLogout = await app.apiRequest(page, "GET", "/api/auth/me");
          assert.equal(afterLogout.status, 401);

          await app.gotoApp(page, t.baseURL, "/dashboard");
          await app.waitForPath(page, (pathname) => pathname === "/login");
          await page.getByRole("heading", { level: 1 }).waitFor({ state: "visible" });
          assert.match(app.norm(await page.getByRole("heading", { level: 1 }).innerText()), /Welcome back/);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "login validates input, rejects wrong credentials and returns to the protected destination",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "login",
          name: "Morgan Login",
        });
        const { page } = user;
        try {
          await app.logoutUI(page);
          await app.gotoApp(page, t.baseURL, "/models");
          await app.waitForPath(page, (pathname) => pathname === "/login");
          await page.locator("#email").waitFor({ state: "visible" });

          await page.locator('form[aria-label="Sign in"] button[type="submit"]').click();
          await page.getByText("Email is required.", { exact: true }).waitFor();
          await page.getByText("Password is required.", { exact: true }).waitFor();

          await page.locator("#email").fill(user.email);
          await page.locator("#password").fill("WrongPass999!");
          t.allow({
            responses: [/^401 POST .*\/api\/auth\/login$/],
            console: [/status of 401/],
          });
          await page.locator('form[aria-label="Sign in"] button[type="submit"]').click();
          const alert = page.locator('[role="alert"]').first();
          await alert.waitFor({ state: "visible" });
          assert.match(app.norm(await alert.innerText()), /Email or password is incorrect\./);
          assert.equal(new URL(page.url()).pathname, "/login");

          await page.locator("#password").fill(user.password);
          await page.locator('form[aria-label="Sign in"] button[type="submit"]').click();
          await page.waitForURL((url) => new URL(url).pathname === "/models", { timeout: 20000 });
          await page.locator('[data-testid="models-empty"]').waitFor({ state: "visible" });
          assert.match(app.norm(await page.getByRole("heading", { level: 1 }).innerText()), /My Models/);
          const me = await app.api.me(page);
          assert.equal(me.user.email, user.email);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "duplicate registration is rejected and the register link preserves the return path",
      async fn(t) {
        const existing = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "existing",
          name: "Existing Account",
        });
        try {
          await app.logoutUI(existing.page);
        } finally {
          await app.closeUsers(existing);
        }
        const { page } = t;
        await app.gotoApp(page, t.baseURL, "/register");
        await page.locator("#name").waitFor({ state: "visible" });
        await page.locator("#name").fill("Duplicate Account");
        await page.locator("#email").fill(existing.email);
        await page.locator("#password").fill(scope.password);
        await page.locator("#confirmPassword").fill(scope.password);
        t.allow({
          responses: [/^409 POST .*\/api\/auth\/register$/],
          console: [/status of 409/],
        });
        await page.locator('form[aria-label="Create account"] button[type="submit"]').click();
        const alert = page.locator('[role="alert"]').first();
        await alert.waitFor({ state: "visible" });
        assert.match(app.norm(await alert.innerText()), /An account with this email already exists\./);
        await page.getByText("An account with this email already exists.").first().waitFor();

        // Start again from a protected route so the router state carries a destination.
        await app.gotoApp(page, t.baseURL, "/floor-plans");
        await app.waitForPath(page, (pathname) => pathname === "/login");
        await page.getByRole("link", { name: "Create an account" }).click();
        await page.waitForURL((url) => new URL(url).pathname === "/register");
        const freshEmail = scope.email("stateuser");
        await page.locator("#name").fill("State User");
        await page.locator("#email").fill(freshEmail);
        await page.locator("#password").fill(scope.password);
        await page.locator("#confirmPassword").fill(scope.password);
        await page.locator('form[aria-label="Create account"] button[type="submit"]').click();
        await page.waitForURL((url) => new URL(url).pathname === "/floor-plans", { timeout: 20000 });
        await page.locator('[data-testid="floor-plan-workspace"], [data-testid="floor-plans-empty"], [data-testid="floor-plans-grid"]').first().waitFor({ state: "visible" });
        const me = await app.api.me(page);
        scope.rememberUser(me.user);
        assert.equal(me.user.email, freshEmail);
      },
    },
    {
      name: "protected routes redirect to login, unknown design is handled, and room setup validates and saves",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "routes",
          name: "Jordan Routes",
        });
        const { page } = user;
        try {
          await app.logoutUI(page);
          for (const protectedPath of ["/dashboard", "/models", "/floor-plans"]) {
            await app.gotoApp(page, t.baseURL, protectedPath);
            await app.waitForPath(page, (pathname) => pathname === "/login");
          }

          const missingDesign = "64b000000000000000000001";
          t.allow({
            responses: [/^404 GET .*\/api\/designs\/64b000000000000000000001$/],
            console: [/status of 404/],
          });
          await app.gotoApp(page, t.baseURL, `/designs/${missingDesign}`);
          await app.waitForPath(page, (pathname) => pathname === "/login");
          await page.locator("#email").fill(user.email);
          await page.locator("#password").fill(user.password);
          await page.locator('form[aria-label="Sign in"] button[type="submit"]').click();
          await page.waitForURL((url) => new URL(url).pathname === `/designs/${missingDesign}`, {
            timeout: 20000,
          });
          await page.getByRole("heading", { level: 1 }).waitFor({ state: "visible" });
          assert.match(app.norm(await page.getByRole("heading", { level: 1 }).innerText()), /This room isn.t here\./);
          await page.getByRole("link", { name: "Back to dashboard" }).click();
          await page.waitForURL((url) => new URL(url).pathname === "/dashboard");
          await page.locator("#welcome-title").waitFor({ state: "visible" });

          // Design creation leads into RoomSetupScreen.
          const designId = await app.createDesignViaUI(page, scope, "North Studio");
          await page.locator("#room-name").waitFor({ state: "visible" });
          assert.match(app.norm(await page.locator("main").innerText()), /Set the stage for North Studio\./);

          await page.locator("#room-name").fill("");
          await page.locator("#room-width").fill("0");
          await page.locator("#room-length").fill("99");
          await page.getByRole("button", { name: "Open the editor" }).click();
          await page.getByText("Room name is required.", { exact: true }).waitFor();
          await page.getByText("Width must be greater than zero.", { exact: true }).waitFor();
          await page.getByText("Length must be between 1 and 30 metres.", { exact: true }).waitFor();
          assert.equal(await page.locator('[data-testid="editor-topbar"]').count(), 0);

          await page.getByRole("button", { name: /^Feet\b/ }).click();
          assert.equal(
            await page.getByRole("button", { name: /^Feet\b/ }).getAttribute("aria-pressed"),
            "true",
          );
          await page.locator("#room-name").fill("Garden Room");
          await page.locator("#room-width").fill("16");
          await page.locator("#room-length").fill("12");
          const preview = page.getByRole("img", { name: /Room footprint preview/ });
          await preview.waitFor({ state: "visible" });
          assert.equal(await preview.getAttribute("aria-label"), "Room footprint preview, 16 by 12 feet");
          await page.getByRole("button", { name: "Open the editor" }).click();
          await app.editorReady(page);

          const saved = await app.api.getDesign(page, designId);
          assert.deepEqual(saved.design.room, {
            name: "Garden Room",
            width: 16,
            length: 12,
            unit: "ft",
          });
          await page.locator('[data-testid="editor-save-status"]').waitFor({ state: "visible" });
          assert.equal(await page.locator('[data-testid="editor-save-status"]').getAttribute("data-status"), "saved");
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "dashboard design CRUD works end to end with empty state, cancel, reload and delete confirmation",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "designs",
          name: "Casey Designs",
        });
        const { page } = user;
        try {
          await page.locator('[data-testid="designs"]').count();
          const emptyState = page.getByText(/haven.t saved a design yet/);
          await emptyState.waitFor({ state: "visible" });
          assert.deepEqual((await app.api.listDesigns(page)).designs, []);

          await page.getByRole("button", { name: "Create New Design" }).first().click();
          await page.locator("#create-design-title").waitFor({ state: "visible" });
          await page.getByRole("dialog").getByRole("button", { name: "Create design", exact: true }).click();
          await page.getByText("Design name is required.", { exact: true }).waitFor({ state: "visible" });
          await page.locator("#design-name").fill("  My First Studio  ");
          await page.getByRole("dialog").getByRole("button", { name: "Create design", exact: true }).click();
          await page.waitForURL((url) => /^\/designs\/[a-f0-9]{24}$/i.test(new URL(url).pathname), {
            timeout: 15000,
          });
          const firstId = app.pathId(page, /^\/designs\/([a-f0-9]{24})$/i);
          scope.rememberDesign(firstId);
          await page.locator("#room-name").waitFor({ state: "visible" });
          assert.match(app.norm(await page.locator("main").innerText()), /Set the stage for My First Studio\./);

          // Cancel returns to the dashboard without creating a room.
          await page.getByRole("link", { name: "Cancel" }).click();
          await page.waitForURL((url) => new URL(url).pathname === "/dashboard");
          await page.getByRole("link", { name: "Open My First Studio", exact: true }).waitFor({ state: "visible" });
          let details = await app.api.getDesign(page, firstId);
          assert.equal(details.design.name, "My First Studio");
          assert.equal(details.design.room, null);

          // A second design.
          await app.createDesignViaUI(page, scope, "Guest Retreat");
          await page.locator("#room-name").waitFor({ state: "visible" });
          await page.getByRole("link", { name: "Cancel" }).click();
          await page.waitForURL((url) => new URL(url).pathname === "/dashboard");
          await page.getByRole("link", { name: "Open Guest Retreat", exact: true }).waitFor({ state: "visible" });

          // Cards persist across reload.
          await page.reload({ waitUntil: "domcontentloaded" });
          await page.getByRole("link", { name: "Open My First Studio", exact: true }).waitFor({ state: "visible" });
          await page.getByRole("link", { name: "Open Guest Retreat", exact: true }).waitFor({ state: "visible" });
          assert.equal((await app.api.listDesigns(page)).designs.length, 2);

          // Delete confirmation can be cancelled first.
          await page.getByRole("button", { name: "Delete My First Studio", exact: true }).click();
          await page.locator("#delete-design-title").waitFor({ state: "visible" });
          await page.getByRole("button", { name: "Keep design", exact: true }).click();
          await page.locator("#delete-design-title").waitFor({ state: "hidden" });
          await page.getByRole("link", { name: "Open My First Studio", exact: true }).waitFor({ state: "visible" });

          await app.deleteDesignViaUI(page, "My First Studio");
          await page.getByRole("link", { name: "Open My First Studio", exact: true }).waitFor({ state: "hidden" });
          await page.getByRole("link", { name: "Open Guest Retreat", exact: true }).waitFor({ state: "visible" });
          assert.deepEqual(
            (await app.api.listDesigns(page)).designs.map((design) => design.name),
            ["Guest Retreat"],
          );

          await app.deleteDesignViaUI(page, "Guest Retreat");
          await page.getByText(/haven.t saved a design yet/).waitFor({ state: "visible" });
          assert.equal((await app.api.listDesigns(page)).designs.length, 0);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "design API validates input and isolates each account's designs",
      async fn(t) {
        const owner = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "owner",
          name: "API Owner",
        });
        const outsider = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "outsider",
          name: "API Outsider",
        });
        try {
          const a = owner.page;
          const created = await app.api.createDesign(a, { name: "API Draft" });
          const designId = created.design.id;
          scope.rememberDesign(designId);
          assert.equal(created.design.name, "API Draft");
          assert.equal(created.design.room, null);

          const renamed = await app.api.updateDesign(a, designId, { name: "API Renamed" });
          assert.equal(renamed.design.name, "API Renamed");
          const fetched = await app.api.getDesign(a, designId);
          assert.equal(fetched.design.name, "API Renamed");

          t.allow({
            responses: [
              /^400 PATCH .*\/api\/designs\//,
              /^404 (GET|PATCH|DELETE) .*\/api\/designs\//,
            ],
            console: [/status of 400/, /status of 404/],
          });
          const invalid = await app.apiRequest(a, "PATCH", `/api/designs/${designId}`, { name: "   " });
          assert.equal(invalid.status, 400);
          assert.equal(invalid.data.code, "VALIDATION_ERROR");
          assert.ok(invalid.data.errors?.name, "expected name validation error");
          const missing = await app.apiRequest(a, "GET", `/api/designs/64b000000000000000000009`);
          assert.equal(missing.status, 404);
          assert.equal(missing.data.code, "DESIGN_NOT_FOUND");

          // Another account cannot read, modify or delete the design.
          const b = outsider.page;
          const forbiddenGet = await app.apiRequest(b, "GET", `/api/designs/${designId}`);
          assert.equal(forbiddenGet.status, 404);
          const forbiddenPatch = await app.apiRequest(b, "PATCH", `/api/designs/${designId}`, {
            name: "Hijacked",
          });
          assert.equal(forbiddenPatch.status, 404);
          const forbiddenDelete = await app.apiRequest(b, "DELETE", `/api/designs/${designId}`);
          assert.equal(forbiddenDelete.status, 404);
          assert.equal((await app.api.listDesigns(b)).designs.length, 0);

          // The other account sees a friendly not-found screen in the UI.
          await app.gotoApp(b, t.baseURL, `/designs/${designId}`);
          await b.getByRole("heading", { level: 1 }).waitFor({ state: "visible" });
          assert.match(app.norm(await b.getByRole("heading", { level: 1 }).innerText()), /This room isn.t here\./);
          await b.getByRole("link", { name: "Back to dashboard" }).click();
          await b.waitForURL((url) => new URL(url).pathname === "/dashboard");

          // Owner still has the untouched design and can delete it.
          assert.equal((await app.api.getDesign(a, designId)).design.name, "API Renamed");
          t.clearErrors();
          await app.api.deleteDesign(a, designId);
          assert.equal((await app.api.listDesigns(a)).designs.length, 0);
        } finally {
          await app.closeUsers(owner, outsider);
        }
      },
    },
    {
      name: "failed designs request shows a recoverable error state",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "apierror",
          name: "Alex Retry",
        });
        const { page } = user;
        try {
          const failureBody = JSON.stringify({
            status: "error",
            code: "INTERNAL_ERROR",
            message: "The studio hit a snag. Please try again.",
          });
          let failRequests = true;
          await page.route("**/api/designs", async (route) => {
            if (route.request().method() === "GET" && failRequests) {
              await route.fulfill({
                status: 500,
                contentType: "application/json",
                body: failureBody,
              });
            } else {
              await route.continue();
            }
          });
          t.allow({
            responses: [/^500 GET .*\/api\/designs$/],
            console: [/status of 500/],
          });
          await page.reload({ waitUntil: "domcontentloaded" });
          await page.getByText(/We couldn.t open your designs\./).waitFor({
            state: "visible",
          });
          const retry = page.getByRole("button", { name: "Try again", exact: true });
          await retry.waitFor({ state: "visible" });
          assert.match(
            app.norm(await page.locator("main").innerText()),
            /The studio hit a snag\. Please try again\./,
          );

          failRequests = false;
          t.clearErrors();
          await retry.click();
          await page.getByText(/haven.t saved a design yet/).waitFor({
            state: "visible",
          });
          await page.locator("#welcome-title").waitFor({ state: "visible" });
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "mobile dashboard navigation, logout and key pages fit the viewport",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "mobile",
          name: "Sky Mobile",
          viewport: app.MOBILE,
        });
        const { page } = user;
        try {
          await page.locator("#welcome-title").waitFor({ state: "visible" });
          await app.assertNoOverflow(page, "mobile dashboard");
          assert.equal(await page.getByRole("button", { name: "Open menu" }).isVisible(), true);
          // Desktop-only nav links should not be visible at this width.
          const desktopOnly = page.locator('header nav[aria-label="Dashboard"]');
          assert.equal(await desktopOnly.isVisible(), false);

          await page.getByRole("button", { name: "Open menu" }).click();
          const menu = page.locator("#dashboard-mobile-menu");
          await menu.waitFor({ state: "visible" });
          assert.match(app.norm(await menu.innerText()), new RegExp(user.email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
          const mobileNav = menu.getByRole("navigation", { name: "Dashboard mobile" });
          await mobileNav.getByRole("link", { name: /My Models/ }).click();
          await page.waitForURL((url) => new URL(url).pathname === "/models");
          await page.locator('[data-testid="models-empty"]').waitFor({ state: "visible" });
          await app.assertNoOverflow(page, "mobile models page");
          assert.equal(await page.locator("#dashboard-mobile-menu").count(), 0);

          await page.getByRole("button", { name: "Open menu" }).click();
          await page
            .locator("#dashboard-mobile-menu")
            .getByRole("link", { name: /Floor Plans/ })
            .click();
          await page.waitForURL((url) => new URL(url).pathname === "/floor-plans");
          await page.locator('[data-testid="floor-plans-empty"]').waitFor({ state: "visible" });
          await app.assertNoOverflow(page, "mobile floor plans page");

          await app.logoutUI(page, { mobile: true });
          await page.locator("#hero-title").waitFor({ state: "visible" });
          await app.assertNoOverflow(page, "mobile landing page");

          await app.gotoApp(page, t.baseURL, "/login");
          await page.locator("#email").waitFor({ state: "visible" });
          await app.assertNoOverflow(page, "mobile login page");
        } finally {
          await app.closeUsers(user);
        }
      },
    },
    {
      name: "keyboard focus, dialog semantics and accessible names hold on the dashboard",
      async fn(t) {
        const user = await app.registerNewUser(t.browser, t.baseURL, scope, {
          label: "a11y",
          name: "Ari Access",
        });
        const { page } = user;
        try {
          await page.locator("#welcome-title").waitFor({ state: "visible" });
          assert.equal(await page.locator("h1").count(), 1);
          assert.equal(await page.locator('main#main-content').count(), 1);
          const audit = await page.evaluate(() => {
            const issues = [];
            for (const img of document.querySelectorAll("img")) {
              if (!img.hasAttribute("alt")) issues.push(`img missing alt: ${img.outerHTML.slice(0, 80)}`);
            }
            const visible = (el) => {
              const rect = el.getBoundingClientRect();
              const style = getComputedStyle(el);
              return rect.width > 0 && rect.height > 0 && style.visibility !== "hidden" && style.display !== "none";
            };
            for (const el of document.querySelectorAll('a[href], button, input:not([type="hidden"]), select, textarea')) {
              if (!visible(el)) continue;
              const name = (
                el.getAttribute("aria-label") ||
                el.getAttribute("title") ||
                el.textContent ||
                ""
              ).trim();
              if (el.matches("input, select, textarea")) {
                const labelled =
                  Boolean(el.getAttribute("aria-label")) ||
                  Boolean(el.getAttribute("aria-labelledby")) ||
                  Boolean(el.id && document.querySelector(`label[for="${CSS.escape(el.id)}"]`)?.textContent?.trim()) ||
                  Boolean(el.closest("label")?.textContent?.trim());
                if (!labelled) issues.push(`unlabelled field: ${el.outerHTML.slice(0, 90)}`);
              } else if (!name) {
                issues.push(`unnamed control: ${el.outerHTML.slice(0, 90)}`);
              }
            }
            return issues;
          });
          assert.deepEqual(audit, [], `accessibility basics failed: ${audit.join(" | ")}`);

          const trigger = page.getByRole("button", { name: "Create New Design" }).first();
          await trigger.focus();
          await page.keyboard.press("Enter");
          const dialog = page.getByRole("dialog");
          await dialog.waitFor({ state: "visible" });
          assert.equal(await dialog.getAttribute("aria-labelledby"), "create-design-title");
          assert.equal(
            await page.evaluate(() => document.activeElement?.id),
            "design-name",
            "dialog should move initial focus to the name field",
          );
          // Tabbing keeps keyboard focus off the inert page content behind the
          // modal dialog (native <dialog> may briefly hand focus to browser
          // chrome, which shows up as <body> in headless Chromium).
          let dialogFocused = 0;
          for (let index = 0; index < 8; index += 1) {
            await page.keyboard.press("Tab");
            const state = await page.evaluate(() => {
              const active = document.activeElement;
              const openDialog = document.querySelector("dialog[open]");
              return {
                inside: Boolean(openDialog?.contains(active)),
                behindDialog: Boolean(
                  active &&
                    active !== document.body &&
                    active !== document.documentElement &&
                    !openDialog?.contains(active),
                ),
              };
            });
            assert.equal(state.behindDialog, false, "focus moved to a control behind the modal dialog");
            if (state.inside) dialogFocused += 1;
          }
          assert.ok(dialogFocused >= 6, `expected focus to cycle through dialog controls, got ${dialogFocused}/8`);
          await page.keyboard.press("Escape");
          await dialog.waitFor({ state: "detached" });
          assert.equal(await page.locator("dialog[open]").count(), 0);
        } finally {
          await app.closeUsers(user);
        }
      },
    },
  ],
});
