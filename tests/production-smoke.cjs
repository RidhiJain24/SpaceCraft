/*
 * Production smoke suite (read-only).
 *
 * Public checks (API readiness, landing page, login/register forms, 404
 * fallback) always run. The credentialed check signs in with the dedicated
 * production test account from E2E_PROD_EMAIL / E2E_PROD_PASSWORD, visits the
 * dashboard, model library and floor plan list without creating or changing
 * anything, then logs out. If those variables are not set the check is
 * reported as skipped.
 *
 * Production API calls use Node fetch against API_BASE_URL; browser checks use
 * the deployed frontend only. Nothing in this suite deletes, edits or uploads
 * data.
 *
 * Run as part of: node tests/run-e2e.cjs --mode production
 * Or directly:     node tests/production-smoke.cjs
 */
const assert = require("node:assert/strict");
const { runSuite, delay } = require("./support/harness.cjs");

const DEFAULT_FRONTEND = "https://spacecraft-frontend.onrender.com";
const DEFAULT_API = "https://spacecraft-dmy4.onrender.com";
const FRONTEND_URL = (
  process.env.E2E_BASE_URL ||
  process.env.PROD_FRONTEND_URL ||
  DEFAULT_FRONTEND
).replace(/\/+$/, "");
const API_BASE_URL = (
  process.env.API_BASE_URL ||
  process.env.PROD_API_URL ||
  DEFAULT_API
).replace(/\/+$/, "");
const NAV_TIMEOUT = 90000;
const PAGE_TIMEOUT = 45000;
const CHECK_TIMEOUT = Math.max(180000, Number(process.env.E2E_TEST_TIMEOUT_MS) || 0);

function norm(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}

// Render services can return a short 502/503/504 while waking from idle.
async function fetchWithColdStartRetry(
  url,
  { headers = {}, attemptTimeoutMs = 25000, totalTimeoutMs = 120000 } = {},
) {
  const deadline = Date.now() + totalTimeoutMs;
  let lastProblem = "no attempt made";
  while (Date.now() < deadline) {
    const remaining = Math.max(1000, Math.min(attemptTimeoutMs, deadline - Date.now()));
    try {
      const response = await fetch(url, {
        method: "GET",
        headers: { Accept: "application/json", ...headers },
        signal: AbortSignal.timeout(remaining),
      });
      if ([502, 503, 504].includes(response.status) && Date.now() + 3000 < deadline) {
        lastProblem = `HTTP ${response.status}`;
        await response.text().catch(() => "");
        await delay(3000);
        continue;
      }
      return response;
    } catch (error) {
      lastProblem = error?.message || String(error);
      if (Date.now() + 3000 >= deadline) break;
      await delay(3000);
    }
  }
  throw new Error(`GET ${url} did not respond in time (${lastProblem})`);
}

async function configureLongTimeouts(page) {
  page.setDefaultTimeout(PAGE_TIMEOUT);
  page.setDefaultNavigationTimeout(NAV_TIMEOUT);
}

async function gotoWithColdStart(page, url, label) {
  let lastError = null;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const response = await page.goto(url, {
        waitUntil: "domcontentloaded",
        timeout: NAV_TIMEOUT,
      });
      if (response && [502, 503, 504].includes(response.status()) && attempt < 2) {
        await delay(4000);
        continue;
      }
      return response;
    } catch (error) {
      lastError = error;
      if (attempt < 2) await delay(4000);
    }
  }
  throw new Error(`Could not open ${label || url}: ${lastError?.message || lastError}`);
}

runSuite({
  name: "production-smoke",
  testTimeoutMs: CHECK_TIMEOUT,
  allow: {
    // Anonymous visitors probe /api/auth/me and correctly get a 401.
    console: [/status of 401.*\/api\/auth\/me/],
    responses: [/^401 GET .*\/api\/auth\/me$/],
  },
  setup(shared) {
    shared.frontendURL = FRONTEND_URL;
    shared.apiBaseURL = API_BASE_URL;
    shared.prodEmail = (process.env.E2E_PROD_EMAIL || "").trim();
    shared.prodPassword = process.env.E2E_PROD_PASSWORD || "";
    console.log(`production target frontend: ${FRONTEND_URL}`);
    console.log(`production target api:      ${API_BASE_URL}`);
  },
  tests: [
    {
      name: "production API is ready and issues a CSRF token for the frontend origin",
      async fn(t) {
        // Warm the backend first, then verify health.
        const healthResponse = await fetchWithColdStartRetry(`${API_BASE_URL}/api/health`);
        assert.equal(healthResponse.status, 200, "production API health must return 200");
        const health = await healthResponse.json();
        assert.equal(health.status, "ok");
        assert.equal(health.service, "spacecraft-api");
        assert.equal(health.database, "connected");

        // CSRF bootstrap from the browser origin, including CORS headers.
        const csrfResponse = await fetchWithColdStartRetry(`${API_BASE_URL}/api/auth/csrf`, {
          headers: { Origin: FRONTEND_URL },
        });
        assert.equal(csrfResponse.status, 200, "production CSRF endpoint must return 200");
        const csrf = await csrfResponse.json();
        assert.match(csrf.csrfToken || "", /^[a-f0-9]{64}$/);
        const setCookies =
          typeof csrfResponse.headers.getSetCookie === "function"
            ? csrfResponse.headers.getSetCookie()
            : [csrfResponse.headers.get("set-cookie") || ""];
        assert.ok(
          setCookies.some((cookie) =>
            cookie.includes(`spacecraft_csrf=${csrf.csrfToken}`),
          ),
          "CSRF response should set the matching spacecraft_csrf cookie",
        );
        assert.equal(
          csrfResponse.headers.get("access-control-allow-origin"),
          FRONTEND_URL,
          "production API should allow the deployed frontend origin",
        );
        assert.equal(csrfResponse.headers.get("access-control-allow-credentials"), "true");

        // Anonymous auth probe must be rejected without leaking session data.
        const meResponse = await fetchWithColdStartRetry(`${API_BASE_URL}/api/auth/me`);
        assert.equal(meResponse.status, 401);
        const me = await meResponse.json();
        assert.equal(me.status, "error");
        assert.equal(me.user, undefined);
        t.allow({
          responses: [/^401 GET .*\/api\/auth\/me$/],
          console: [/status of 401.*\/api\/auth\/me/],
        });
      },
    },
    {
      name: "production landing page renders for anonymous visitors",
      async fn(t) {
        const { page } = t;
        await configureLongTimeouts(page);
        const response = await gotoWithColdStart(page, `${FRONTEND_URL}/`, "landing page");
        assert.ok(response, "landing page should return a response");
        assert.ok(response.status() < 400, `landing page returned ${response.status()}`);
        await page.locator("#hero-title").waitFor({ state: "visible", timeout: 90000 });
        assert.match(
          norm(await page.locator("#hero-title").innerText()),
          /The room,\s*before it/i,
        );
        assert.equal(await page.locator("main#main-content").count(), 1);
        const header = page.locator("header").first();
        await header.getByRole("link", { name: "Log in", exact: true }).waitFor({
          state: "visible",
          timeout: 30000,
        });
        await header.getByRole("link", { name: "Get Started", exact: true }).waitFor({
          state: "visible",
          timeout: 30000,
        });
        assert.ok((await page.locator("footer").count()) >= 1, "landing page should render a footer");
      },
    },
    {
      name: "production login, registration and 404 pages render without errors",
      async fn(t) {
        const { page } = t;
        await configureLongTimeouts(page);

        await gotoWithColdStart(page, `${FRONTEND_URL}/login`, "login page");
        await page.locator('form[aria-label="Sign in"]').waitFor({
          state: "visible",
          timeout: 60000,
        });
        assert.equal(await page.locator("#email").count(), 1);
        assert.equal(await page.locator("#password").count(), 1);
        assert.match(norm(await page.locator("main").innerText()), /Welcome back/i);
        const registerLink = page.locator('main a[href="/register"], main a[href^="/register?"]').first();
        await registerLink.waitFor({ state: "visible", timeout: 30000 });

        await gotoWithColdStart(page, `${FRONTEND_URL}/register`, "register page");
        await page.locator('form[aria-label="Create account"]').waitFor({
          state: "visible",
          timeout: 60000,
        });
        for (const field of ["#name", "#email", "#password", "#confirmPassword"]) {
          assert.equal(await page.locator(field).count(), 1, `${field} should be present`);
        }
        const signInLink = page.locator('main a[href="/login"], main a[href^="/login?"]').first();
        await signInLink.waitFor({ state: "visible", timeout: 30000 });

        await gotoWithColdStart(page, `${FRONTEND_URL}/this-route-does-not-exist`, "404 page");
        await page.getByRole("heading", { level: 1 }).waitFor({
          state: "visible",
          timeout: 60000,
        });
        const heading = norm(await page.getByRole("heading", { level: 1 }).innerText());
        assert.match(heading, /This room doesn.t exist\./);
        await page.getByRole("link", { name: "Back to home", exact: true }).waitFor({
          state: "visible",
          timeout: 30000,
        });
      },
    },
    {
      name: "production authenticated smoke: login, read-only dashboard, models and floor plans, logout",
      skip(shared) {
        if (!shared.prodEmail || !shared.prodPassword) {
          return "E2E_PROD_EMAIL and E2E_PROD_PASSWORD are not set";
        }
        return null;
      },
      async fn(t) {
        const { page, shared } = t;
        await configureLongTimeouts(page);

        // Login with the dedicated production smoke account.
        await gotoWithColdStart(page, `${FRONTEND_URL}/login`, "login page");
        await page.locator("#email").waitFor({ state: "visible", timeout: 60000 });
        await page.locator("#email").fill(shared.prodEmail);
        await page.locator("#password").fill(shared.prodPassword);
        await page.locator('form[aria-label="Sign in"] button[type="submit"]').click();
        await page.waitForURL(
          (url) => {
            const pathname = new URL(url).pathname;
            return pathname !== "/login";
          },
          { timeout: 90000 },
        );
        await page.locator("#welcome-title").waitFor({ state: "visible", timeout: 90000 });
        assert.match(norm(await page.locator("#welcome-title").innerText()), /Welcome in,/);
        assert.equal(new URL(page.url()).pathname, "/dashboard");

        // Read-only dashboard: check the page loaded without changing designs.
        assert.equal(await page.locator("main#main-content").count(), 1);

        // Read-only model library.
        await gotoWithColdStart(page, `${FRONTEND_URL}/models`, "model library");
        await page.locator("#models-title").waitFor({ state: "visible", timeout: 60000 });
        await page
          .locator('[data-testid="models-loading"]')
          .waitFor({ state: "detached", timeout: 60000 });
        assert.equal(
          await page.locator('[data-testid="models-error"]').count(),
          0,
          "model library should load without an error state",
        );
        assert.equal(await page.locator('[data-testid="open-upload-dialog"]').count(), 1);

        // Read-only floor plan list.
        await gotoWithColdStart(page, `${FRONTEND_URL}/floor-plans`, "floor plan list");
        await page.locator("#floor-plans-title").waitFor({ state: "visible", timeout: 60000 });
        await page
          .locator('[data-testid="floor-plans-loading"]')
          .waitFor({ state: "detached", timeout: 60000 });
        const plansMain = norm(await page.locator("main#main-content").innerText());
        assert.doesNotMatch(
          plansMain,
          /We couldn.t open your floor plans/,
          "floor plan list should load without an error state",
        );
        assert.equal(await page.locator('[data-testid="open-create-floor-plan"]').count(), 1);

        // Log out and return to the public landing page.
        await page.locator('header button:visible', { hasText: "Log out" }).first().click();
        await page.waitForURL((url) => new URL(url).pathname === "/", { timeout: 60000 });
        await page.locator("#hero-title").waitFor({ state: "visible", timeout: 60000 });

        // Protected pages must send the logged-out browser back to login.
        await gotoWithColdStart(page, `${FRONTEND_URL}/dashboard`, "dashboard after logout");
        await page.waitForURL((url) => new URL(url).pathname === "/login", {
          timeout: 60000,
        });
        await page.locator('form[aria-label="Sign in"]').waitFor({
          state: "visible",
          timeout: 30000,
        });
      },
    },
  ],
});
