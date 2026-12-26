/*
 * Production same-origin regression suite.
 *
 * Starts the production API with SERVE_FRONTEND=true on a free loopback port,
 * serving the built frontend, REST API and Socket.IO from one origin. This is
 * the mobile-safe topology: auth cookies are first-party, so third-party
 * cookie restrictions in mobile browsers and in-app webviews no longer strip
 * the CSRF/session cookies. The mobile checks run Chrome with third-party
 * cookies explicitly blocked (profile.cookie_controls_mode=1) and include a
 * negative control proving the block is active, then complete registration,
 * session restoration, protected-route access, logout and login.
 *
 * Run as part of: node tests/run-e2e.cjs
 * Or directly:     node tests/production-origin-e2e.cjs
 */
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const http = require("node:http");
const net = require("node:net");
const os = require("node:os");
const path = require("node:path");
const { spawn, spawnSync } = require("node:child_process");
const {
  runSuite,
  loadPlaywright,
  resolveChrome,
  trackExternalContext,
  delay,
  ROOT,
} = require("./support/harness.cjs");
const app = require("./support/app.cjs");

const scope = app.createScope("prod-origin");
const MOBILE_USER_AGENT =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36";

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

function productionEnv(port, baseURL) {
  const env = { ...process.env };
  delete env.DOTENV_CONFIG_PATH;
  delete env.COOKIE_SAMESITE;
  delete env.COOKIE_SECURE;
  delete env.VITE_API_BASE_URL;
  return {
    ...env,
    NODE_ENV: "production",
    PORT: String(port),
    MONGODB_URI:
      process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/spacecraft",
    CLIENT_ORIGIN: baseURL,
    JWT_SECRET: crypto.randomBytes(48).toString("hex"),
    TRUST_PROXY: "false",
    SERVE_FRONTEND: "true",
  };
}

async function stopChild(child) {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;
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

function ensureBuiltFrontend() {
  const indexFile = path.join(ROOT, "frontend", "dist", "index.html");
  if (fs.existsSync(indexFile)) return;
  console.log("frontend/dist is missing; building the frontend for the suite...");
  const buildEnv = { ...process.env };
  delete buildEnv.VITE_API_BASE_URL;
  delete buildEnv.VITE_API_PROXY_TARGET;
  const result = spawnSync("npm", ["run", "build"], {
    cwd: path.join(ROOT, "frontend"),
    env: buildEnv,
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (result.status !== 0) {
    throw new Error(
      "Could not build frontend/dist. Run `npm run build` in frontend/ and retry.",
    );
  }
}

async function startProductionSameOriginServer(shared) {
  ensureBuiltFrontend();
  const port = await getFreePort();
  const baseURL = `http://localhost:${port}`;
  const child = spawn(
    process.execPath,
    [path.join(ROOT, "backend", "src", "server.js")],
    {
      cwd: ROOT,
      env: productionEnv(port, baseURL),
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => {
    stdout += chunk.toString();
  });
  child.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  shared.server = child;
  shared.baseURL = baseURL;
  shared.prodBaseURL = baseURL;

  const healthURL = `http://127.0.0.1:${port}/api/health`;
  const deadline = Date.now() + 45000;
  let lastError = null;
  while (Date.now() < deadline) {
    if (child.exitCode !== null) {
      throw new Error(
        `production same-origin server exited early (${child.exitCode})\n${stdout}\n${stderr}`,
      );
    }
    try {
      const response = await fetch(healthURL);
      await response.text();
      if (response.status === 200) return baseURL;
      lastError = new Error(`health returned ${response.status}`);
    } catch (error) {
      lastError = error;
    }
    await delay(100);
  }
  throw new Error(
    `production same-origin server did not become healthy: ${lastError?.message}\n${stdout}\n${stderr}`,
  );
}

function prepareBlockedCookieProfile(shared) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "spacecraft-prod-origin-"));
  fs.mkdirSync(path.join(dir, "Default"), { recursive: true });
  fs.writeFileSync(
    path.join(dir, "Default", "Preferences"),
    JSON.stringify({ profile: { cookie_controls_mode: 1 } }),
  );
  shared.profileDirs.push(dir);
  return dir;
}

async function launchBlockedCookieMobileContext(shared) {
  const { chromium } = loadPlaywright();
  const userDataDir = prepareBlockedCookieProfile(shared);
  const context = await chromium.launchPersistentContext(userDataDir, {
    executablePath: resolveChrome(),
    headless: process.env.HEADED !== "1",
    viewport: app.MOBILE,
    hasTouch: true,
    isMobile: true,
    userAgent: MOBILE_USER_AGENT,
  });
  const page = context.pages()[0] || (await context.newPage());
  page.setDefaultTimeout(15000);
  page.setDefaultNavigationTimeout(30000);
  await trackExternalContext(context, page);
  return { context, page };
}

async function withThirdPartyCookieProbe(baseURL, callback) {
  const probePort = await getFreePort();
  const probeOrigin = `http://127.0.0.1:${probePort}`;
  const server = http.createServer((req, res) => {
    res.setHeader("Access-Control-Allow-Origin", baseURL);
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Cache-Control", "no-store");
    if (req.url === "/set-cookie") {
      res.setHeader(
        "Set-Cookie",
        "third_party_probe=1; Path=/; Secure; SameSite=None",
      );
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    res.statusCode = 404;
    res.end("not found");
  });
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(probePort, "127.0.0.1", resolve);
  });
  try {
    return await callback(probeOrigin);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

async function assertSameOriginApiRequests(page, requests) {
  const apiRequests = [];
  const handler = (request) => {
    const url = new URL(request.url());
    if (
      url.pathname === "/api" ||
      url.pathname.startsWith("/api/") ||
      url.pathname.startsWith("/socket.io/")
    ) {
      apiRequests.push({
        method: request.method(),
        url: request.url(),
        origin: url.origin,
      });
    }
  };
  page.on("request", handler);
  requests.push({ page, handler, apiRequests });
  return apiRequests;
}

runSuite({
  name: "production-origin-e2e",
  allow: {
    responses: [/^401 GET .*\/api\/auth\/me$/],
    console: [/status of 401.*\/api\/auth\/me/, /status of 401/],
  },
  async setup(shared) {
    shared.scope = scope;
    shared.profileDirs = [];
    shared.requests = [];
    await startProductionSameOriginServer(shared);
    console.log(`production same-origin server: ${shared.prodBaseURL}`);
  },
  async teardown(shared) {
    try {
      await stopChild(shared.server);
      for (const entry of shared.requests || []) {
        try {
          entry.page.off("request", entry.handler);
        } catch {
          // Ignore pages already closed by the harness.
        }
      }
      for (const dir of shared.profileDirs || []) {
        await fsp.rm(dir, { recursive: true, force: true }).catch(() => {});
      }
      const summary = await scope.cleanup();
      console.log(`cleanup production-origin-e2e: ${JSON.stringify(summary)}`);
    } finally {
      await app.disconnectDb();
    }
  },
  tests: [
    {
      name: "production server serves the built SPA and API from one origin",
      async fn(t) {
        const baseURL = t.shared.prodBaseURL;
        const index = await fetch(`${baseURL}/`);
        const html = await index.text();
        assert.equal(index.status, 200);
        assert.match(index.headers.get("content-type") || "", /text\/html/i);
        assert.match(index.headers.get("cache-control") || "", /no-cache/i);
        assert.match(html, /<div id="root"><\/div>/);
        const scriptMatch = html.match(/<script[^>]+src="([^"]+\.js)"/);
        assert.ok(scriptMatch, "built index.html must reference a JS bundle");

        const script = await fetch(`${baseURL}${scriptMatch[1]}`);
        await script.text();
        assert.equal(script.status, 200);
        assert.match(script.headers.get("cache-control") || "", /immutable/i);

        for (const routePath of ["/dashboard", "/floor-plans/507f1f77bcf86cd799439011"]) {
          const deepLink = await fetch(`${baseURL}${routePath}`);
          const deepHtml = await deepLink.text();
          assert.equal(deepLink.status, 200, `${routePath} should serve SPA fallback`);
          assert.match(deepHtml, /<div id="root"><\/div>/);
          assert.match(deepLink.headers.get("cache-control") || "", /no-cache/i);
        }

        const missingAsset = await fetch(`${baseURL}/assets/does-not-exist.js`);
        const missingBody = await missingAsset.json().catch(() => null);
        assert.equal(missingAsset.status, 404);
        assert.equal(missingBody?.message, "Route not found");

        const missingApi = await fetch(`${baseURL}/api/does-not-exist`);
        const missingApiBody = await missingApi.json();
        assert.equal(missingApi.status, 404);
        assert.equal(missingApiBody.message, "Route not found");

        const csrfResponse = await fetch(`${baseURL}/api/auth/csrf`, {
          headers: { Origin: baseURL, Accept: "application/json" },
        });
        const csrfBody = await csrfResponse.json();
        assert.equal(csrfResponse.status, 200, JSON.stringify(csrfBody));
        assert.equal(csrfResponse.headers.get("access-control-allow-origin"), baseURL);
        assert.equal(csrfResponse.headers.get("access-control-allow-credentials"), "true");
        assert.equal(csrfResponse.headers.get("x-content-type-options"), "nosniff");
        assert.match(csrfBody.csrfToken, /^[a-f0-9]{64}$/);
        const csrfCookie = csrfResponse.headers
          .getSetCookie()
          .find((line) => line.startsWith("spacecraft_csrf="));
        assert.ok(csrfCookie, "same-origin CSRF endpoint must issue a cookie");
        assert.match(csrfCookie, new RegExp(`spacecraft_csrf=${csrfBody.csrfToken}`));
        assert.match(csrfCookie, /;\s*Path=\//i);
        assert.match(csrfCookie, /;\s*SameSite=None/i);
        assert.match(csrfCookie, /;\s*Secure(?:;|$)/i);
        assert.equal(/;\s*Domain=/i.test(csrfCookie), false);
        assert.equal(/;\s*HttpOnly(?:;|$)/i.test(csrfCookie), false);
      },
    },
    {
      name: "mobile browser with blocked third-party cookies completes auth, session restore, protected routes and logout",
      async fn(t) {
        const baseURL = t.shared.prodBaseURL;
        const { context, page } = await launchBlockedCookieMobileContext(t.shared);
        const requestLog = await assertSameOriginApiRequests(page, t.shared.requests);

        await app.gotoApp(page, baseURL, "/login");
        await page.locator("#email").waitFor({ state: "visible" });

        // Negative control: a cross-site cookie really is blocked in this profile,
        // so passing the app flow below proves the app no longer depends on one.
        const probeBlocked = await withThirdPartyCookieProbe(baseURL, async (probeOrigin) => {
          const result = await page.evaluate(async (url) => {
            const response = await fetch(`${url}/set-cookie`, {
              credentials: "include",
              headers: { Accept: "application/json" },
            });
            return { ok: response.ok };
          }, probeOrigin);
          assert.equal(result.ok, true, "cross-site probe fetch should complete");
          const probeCookies = await context.cookies();
          return probeCookies.some(
            (cookie) =>
              cookie.name === "third_party_probe" &&
              cookie.domain.replace(/^\./, "") === new URL(probeOrigin).hostname,
          );
        });
        assert.equal(
          probeBlocked,
          false,
          "the test browser profile must actually block third-party cookies",
        );

        const email = scope.email("blocked-mobile");
        const name = "Mobile Blocked";
        await app.registerUI(page, baseURL, {
          name,
          email,
          password: scope.password,
        });
        const me = await app.api.me(page);
        assert.equal(me.user.email, email);
        scope.rememberUser(me.user);

        const cookies = await context.cookies();
        const cookieNames = cookies.map((cookie) => cookie.name);
        assert.ok(cookieNames.includes("spacecraft_csrf"), "CSRF cookie should be stored first-party");
        assert.ok(cookieNames.includes("spacecraft_session"), "session cookie should be stored first-party");
        const sessionCookie = cookies.find((cookie) => cookie.name === "spacecraft_session");
        assert.equal(sessionCookie.httpOnly, true);
        assert.equal(sessionCookie.secure, true);
        assert.equal(sessionCookie.domain.replace(/^\./, ""), new URL(baseURL).hostname);

        await page.reload({ waitUntil: "domcontentloaded" });
        await page.locator("#welcome-title").waitFor({ state: "visible" });
        assert.match(app.norm(await page.locator("#welcome-title").innerText()), /Mobile Blocked/);

        await app.gotoApp(page, baseURL, "/floor-plans");
        await page.locator('[data-testid="floor-plans-empty"]').waitFor({ state: "visible" });
        assert.equal(await page.locator("#welcome-title").count(), 0);
        await app.assertNoOverflow(page, "same-origin mobile floor plans");

        await app.gotoApp(page, baseURL, "/dashboard");
        await page.locator("#welcome-title").waitFor({ state: "visible" });
        await app.logoutUI(page, { mobile: true });
        await page.locator("#hero-title").waitFor({ state: "visible" });

        const afterLogout = await context.cookies();
        assert.equal(
          afterLogout.some((cookie) => cookie.name === "spacecraft_session"),
          false,
          "logout must clear the first-party session cookie",
        );

        await app.gotoApp(page, baseURL, "/dashboard");
        await page.waitForURL((url) => new URL(url).pathname === "/login");
        await page.locator("#email").waitFor({ state: "visible" });

        await page.locator("#email").fill(email);
        await page.locator("#password").fill(scope.password);
        const [loginResponse] = await Promise.all([
          page.waitForResponse(
            (response) =>
              new URL(response.url()).pathname === "/api/auth/login" &&
              response.request().method() === "POST",
            { timeout: 20000 },
          ),
          page.locator('form[aria-label="Sign in"] button[type="submit"]').click(),
        ]);
        const loginBody = await loginResponse.json().catch(() => null);
        assert.equal(
          loginResponse.status(),
          200,
          `login should return 200 rather than a CSRF error: ${JSON.stringify(loginBody)}`,
        );
        await page.waitForURL((url) => new URL(url).pathname === "/dashboard", {
          timeout: 20000,
        });
        await page.locator("#welcome-title").waitFor({ state: "visible" });
        assert.match(app.norm(await page.locator("#welcome-title").innerText()), /Mobile Blocked/);

        assert.ok(requestLog.length > 0, "expected same-origin API requests");
        for (const request of requestLog) {
          assert.equal(
            request.origin,
            baseURL,
            `${request.method} ${request.url} must stay same-origin`,
          );
        }
        assert.equal(
          requestLog.some(
            (request) =>
              request.url.includes("/api/auth/login") && request.method === "POST",
          ),
          true,
        );
      },
    },
    {
      name: "desktop browser registers, restores the session, logs out and logs back in on the production build",
      async fn(t) {
        const baseURL = t.shared.prodBaseURL;
        const { page } = t;
        const requestLog = await assertSameOriginApiRequests(page, t.shared.requests);
        const email = scope.email("desktop");
        await app.registerUI(page, baseURL, {
          name: "Desktop Production",
          email,
          password: scope.password,
        });
        const me = await app.api.me(page);
        assert.equal(me.user.email, email);
        scope.rememberUser(me.user);

        await page.reload({ waitUntil: "domcontentloaded" });
        await page.locator("#welcome-title").waitFor({ state: "visible" });
        assert.match(app.norm(await page.locator("#welcome-title").innerText()), /Desktop Production/);

        await app.logoutUI(page);
        await page.locator("#hero-title").waitFor({ state: "visible" });
        await app.loginUI(page, baseURL, {
          email,
          password: scope.password,
          expectedPath: "/dashboard",
        });
        await page.locator("#welcome-title").waitFor({ state: "visible" });

        assert.ok(requestLog.length > 0, "expected same-origin API requests");
        for (const request of requestLog) {
          assert.equal(
            request.origin,
            baseURL,
            `${request.method} ${request.url} must stay same-origin`,
          );
        }
      },
    },
  ],
});
