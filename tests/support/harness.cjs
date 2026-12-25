/*
 * Minimal sequential E2E harness built on playwright-core.
 *
 * Each check gets a fresh browser context and page. Console errors, page errors,
 * failed requests and HTTP >= 400 responses are collected and checked at the end
 * of the check; expected failures must be allow-listed explicitly. A check that
 * fails captures a full-page screenshot and a Playwright trace, remaining checks
 * are reported as skipped, and teardown always runs.
 *
 * Structured results are written to test-results/suites/<suite>.json for the
 * unified runner (tests/run-e2e.cjs).
 */
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");

const ROOT = path.resolve(__dirname, "..", "..");
const ARTIFACT_ROOT = path.resolve(
  process.env.E2E_ARTIFACT_ROOT || path.join(ROOT, "test-results"),
);
const SUITES_DIR = path.join(ARTIFACT_ROOT, "suites");

function loadPlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_CORE_PATH,
    "playwright-core",
    path.join(ROOT, "frontend", "node_modules", "playwright-core"),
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

function resolveChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const candidates = [
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
    "/usr/bin/google-chrome",
    "/usr/bin/google-chrome-stable",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  ];
  const found = candidates.find((candidate) => fs.existsSync(candidate));
  if (found) return found;
  if (process.env.CHROME_PATH) {
    throw new Error(`CHROME_PATH does not exist: ${process.env.CHROME_PATH}`);
  }
  throw new Error(
    "Google Chrome was not found. Set CHROME_PATH to a Chrome/Chromium executable.",
  );
}

function slugify(value) {
  return String(value)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60) || "check";
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function emptyRules() {
  return { console: [], responses: [], requestFailures: [], pageErrors: [] };
}

// Vite's dev client opens an HMR WebSocket and reloads the whole page when it
// reconnects after a connection loss (for example a brief network blip or the
// host sleeping mid-run). That reload can detach form fields in the middle of a
// check. Local test pages therefore receive a quiet client stub with the same
// exports and CSS injection behavior, but no HMR socket or auto reload.
const QUIET_VITE_CLIENT = `
const sheets = new Map();
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return pathname + "?" + queryToInject + (search ? "&" + search.slice(1) : "") + (hash || "");
}
export function updateStyle(id, content) {
  let style = sheets.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    document.head.appendChild(style);
    sheets.set(id, style);
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
}
export function removeStyle(id) {
  const style = sheets.get(id);
  if (style) {
    style.remove();
    sheets.delete(id);
  }
}
class HotContext {
  constructor(ownerPath) {
    this.ownerPath = ownerPath;
    this.data = {};
  }
  accept() {}
  acceptExports() {}
  dispose(callback) { this._dispose = callback; }
  prune(callback) { this._prune = callback; }
  decline() {}
  invalidate() {}
  on() {}
  off() {}
  send() {}
}
export function createHotContext(ownerPath) {
  return new HotContext(ownerPath);
}
export class ErrorOverlay extends HTMLElement {}
`;

const LOCAL_VITE_CLIENT_URL =
  /^https?:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d+)?\/@vite\/client(?:\?.*)?$/;

async function installLocalHmrGuard(context) {
  await context.route(LOCAL_VITE_CLIENT_URL, (route) =>
    route.fulfill({
      status: 200,
      contentType: "application/javascript; charset=utf-8",
      body: QUIET_VITE_CLIENT,
    }),
  );
}

function addRules(target, source = {}) {
  for (const key of Object.keys(emptyRules())) {
    const entries = source[key];
    if (!entries) continue;
    if (!Array.isArray(entries)) target[key].push(entries);
    else target[key].push(...entries);
  }
}

function matchesRule(rule, value) {
  if (typeof rule === "function") return Boolean(rule(value));
  const text = typeof value === "string" ? value : JSON.stringify(value);
  if (rule instanceof RegExp) return rule.test(text);
  return text.includes(String(rule));
}

function attachTracker(page, errors) {
  page.on("console", (message) => {
    if (message.type() === "error") {
      const text = message.text();
      const url = message.location()?.url || "";
      errors.console.push(url && !text.includes(url) ? `${text} (${url})` : text);
    }
  });
  page.on("pageerror", (error) => {
    errors.pageErrors.push(error?.stack || error?.message || String(error));
  });
  page.on("response", (response) => {
    const status = response.status();
    if (status < 400) return;
    const request = response.request();
    errors.responses.push({
      status,
      method: request.method(),
      url: response.url(),
      resourceType: request.resourceType(),
    });
  });
  page.on("requestfailed", (request) => {
    const failure = request.failure();
    const errorText = failure?.errorText || "unknown failure";
    // Aborted navigations/XHRs are normal (route changes, upload cancel).
    if (/ERR_ABORTED/i.test(errorText)) return;
    errors.requestFailures.push({
      method: request.method(),
      url: request.url(),
      resourceType: request.resourceType(),
      errorText,
    });
  });
  return errors;
}

function createTracker(page, errors = emptyRules()) {
  return attachTracker(page, errors);
}

// Extra browser contexts created by helpers (for example one throwaway user
// per check in tests/support/app.cjs) opt into the active check's tracking so
// their console errors, failed requests, screenshots and traces are captured
// together with the page owned by the harness.
let activeExternalTrack = null;

async function trackExternalContext(context, page) {
  if (!activeExternalTrack) return false;
  const entry = { context, page, traced: false };
  activeExternalTrack.entries.push(entry);
  attachTracker(page, activeExternalTrack.errors);
  try {
    await context.tracing.start({ screenshots: false, snapshots: true, sources: false });
    entry.traced = true;
  } catch {
    // Tracing is best-effort; the check still runs with its error tracker.
  }
  return true;
}

function deferExternalClose(context) {
  if (!activeExternalTrack) return false;
  return activeExternalTrack.entries.some((entry) => entry.context === context);
}

function responseText(response) {
  return `${response.status} ${response.method} ${response.url}`;
}

function checkClean(errors, rules) {
  const problems = [];

  const unexpectedPageErrors = errors.pageErrors.filter(
    (entry) => !rules.pageErrors.some((rule) => matchesRule(rule, entry)),
  );
  if (unexpectedPageErrors.length) {
    problems.push(`page errors:\n  ${unexpectedPageErrors.join("\n  ")}`);
  }

  const unexpectedConsole = errors.console.filter(
    (entry) => !rules.console.some((rule) => matchesRule(rule, entry)),
  );
  if (unexpectedConsole.length) {
    problems.push(
      `console errors:\n  ${[...new Set(unexpectedConsole)].join("\n  ")}`,
    );
  }

  const unexpectedResponses = errors.responses.filter((entry) => {
    const label = responseText(entry);
    return !rules.responses.some(
      (rule) => matchesRule(rule, label) || matchesRule(rule, entry),
    );
  });
  if (unexpectedResponses.length) {
    problems.push(
      `HTTP >= 400 responses:\n  ${unexpectedResponses
        .map(responseText)
        .filter((value, index, list) => list.indexOf(value) === index)
        .join("\n  ")}`,
    );
  }

  const unexpectedFailures = errors.requestFailures.filter(
    (entry) =>
      !rules.requestFailures.some(
        (rule) => matchesRule(rule, entry) || matchesRule(rule, entry.url),
      ),
  );
  if (unexpectedFailures.length) {
    problems.push(
      `failed requests:\n  ${unexpectedFailures
        .map((entry) => `${entry.method} ${entry.url} (${entry.errorText})`)
        .join("\n  ")}`,
    );
  }

  if (problems.length) {
    throw new Error(`Unexpected browser errors:\n${problems.join("\n")}`);
  }
}

function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${Math.round(ms / 1000)}s`)),
      ms,
    );
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function runSuite(options) {
  const {
    name,
    tests = [],
    setup,
    teardown,
    allow = {},
    testTimeoutMs = Number(process.env.E2E_TEST_TIMEOUT_MS) || 90000,
    setupTimeoutMs = 60000,
    teardownTimeoutMs = 60000,
  } = options;

  const suiteStartedAt = new Date();
  const suiteStarted = Date.now();
  const checks = [];
  const shared = {};
  const browser = null;
  let testBrowser = null;
  let setupFailed = false;
  const suiteErrors = [];
  const suiteRules = emptyRules();
  addRules(suiteRules, allow);

  console.log(`\nSUITE ${name}`);
  fs.mkdirSync(SUITES_DIR, { recursive: true });
  fs.mkdirSync(path.join(ARTIFACT_ROOT, "screenshots"), { recursive: true });
  fs.mkdirSync(path.join(ARTIFACT_ROOT, "traces"), { recursive: true });

  try {
    const { chromium } = loadPlaywright();
    testBrowser = await chromium.launch({
      executablePath: resolveChrome(),
      headless: process.env.HEADED !== "1",
    });
    shared.browser = testBrowser;
    shared.root = ROOT;
    shared.artifactRoot = ARTIFACT_ROOT;
    shared.baseURL = (process.env.E2E_BASE_URL || "http://127.0.0.1:5173").replace(
      /\/+$/,
      "",
    );
    shared.apiBaseURL = (process.env.API_BASE_URL || "http://127.0.0.1:5000").replace(
      /\/+$/,
      "",
    );
    if (typeof setup === "function") {
      await withTimeout(
        Promise.resolve(setup(shared)),
        setupTimeoutMs,
        `${name} setup`,
      );
    }
  } catch (error) {
    setupFailed = true;
    const message = error?.stack || error?.message || String(error);
    suiteErrors.push(message);
    checks.push({
      name: "suite setup",
      status: "failed",
      durationMs: 0,
      error: message,
    });
    console.log(`FAIL  suite setup - ${message}`);
  }

  for (let index = 0; index < tests.length; index += 1) {
    const test = typeof tests[index] === "function"
      ? { name: tests[index].name || `check ${index + 1}`, fn: tests[index] }
      : tests[index];
    const checkName = test.name || `check ${index + 1}`;
    const onlyCheck = (process.env.E2E_CHECK || "").trim().toLowerCase();
    if (onlyCheck && !checkName.toLowerCase().includes(onlyCheck)) continue;
    const slug = `${slugify(name)}-${String(index + 1).padStart(2, "0")}-${slugify(checkName)}`;
    const checkStarted = Date.now();

    if (setupFailed) {
      checks.push({
        name: checkName,
        status: "skipped",
        durationMs: 0,
        reason: "Skipped because suite setup failed.",
      });
      console.log(`SKIP  ${checkName} - suite setup failed`);
      continue;
    }

    {
      const failedCheck = checks.find((entry) => entry.status === "failed");
      if (failedCheck) {
        checks.push({
          name: checkName,
          status: "skipped",
          durationMs: 0,
          reason: `Skipped after failure in "${failedCheck.name}".`,
        });
        console.log(
          `SKIP  ${checkName} - skipped after failure in "${failedCheck.name}"`,
        );
        continue;
      }
    }

    {
      const staticSkip =
        test.skip === true
          ? "skipped"
          : typeof test.skip === "function"
            ? test.skip(shared)
            : null;
      if (staticSkip) {
        checks.push({
          name: checkName,
          status: "skipped",
          durationMs: 0,
          reason: String(staticSkip),
        });
        console.log(`SKIP  ${checkName} - ${staticSkip}`);
        continue;
      }
    }

      const context = await testBrowser.newContext({
        viewport: test.viewport || { width: 1440, height: 950 },
        ...(test.contextOptions || {}),
      });
      const rules = emptyRules();
      addRules(rules, suiteRules);
      addRules(rules, test.allow);
      const startedAt = new Date();
      let traced = false;
      let page = null;
      let failure = null;
      let skipReason = null;
      let screenshotRel = null;
      let traceRel = null;
      const screenshots = [];
      const traces = [];
      const externalEntries = [];
      const errors = emptyRules();

      const isAboutBlank = (candidate) => {
        try {
          const url = candidate.url();
          return !url || url === "about:blank";
        } catch {
          return true;
        }
      };

      try {
        await context.tracing.start({ screenshots: false, snapshots: true, sources: false });
        traced = true;
        await installLocalHmrGuard(context);
        page = await context.newPage();
        page.setDefaultTimeout(15000);
        page.setDefaultNavigationTimeout(30000);
        attachTracker(page, errors);
        const t = {
          page,
          context,
          shared,
          browser: testBrowser,
          baseURL: shared.baseURL,
          apiBaseURL: shared.apiBaseURL,
          errors,
          rules,
          allow(partial) {
            addRules(rules, partial);
          },
          clearErrors() {
            for (const key of Object.keys(errors)) errors[key].length = 0;
          },
          assertClean() {
            checkClean(errors, rules);
          },
          async screenshot(label = "capture") {
            const target = path.join(
              ARTIFACT_ROOT,
              "screenshots",
              `${slug}-${slugify(label)}.png`,
            );
            await page.screenshot({ path: target, fullPage: true });
            return path.relative(ROOT, target).split(path.sep).join("/");
          },
          delay,
        };

        activeExternalTrack = { errors, entries: externalEntries };
        let outcome;
        try {
          outcome = await withTimeout(
            Promise.resolve(test.fn(t)),
            testTimeoutMs,
            `check "${checkName}"`,
          );
        } finally {
          activeExternalTrack = null;
        }
        if (outcome && typeof outcome === "object" && typeof outcome.skip === "string") {
          skipReason = outcome.skip;
        } else if (test.checkClean !== false) {
          checkClean(errors, rules);
        }
      } catch (error) {
        failure = error;
        try {
          const captureTargets = externalEntries
            .map((entry) => entry.page)
            .filter((candidate) => candidate && !candidate.isClosed());
          if (
            page &&
            !page.isClosed() &&
            (captureTargets.length === 0 || !isAboutBlank(page))
          ) {
            captureTargets.push(page);
          }
          if (captureTargets.length === 0 && page && !page.isClosed()) {
            captureTargets.push(page);
          }
          const seenPages = new Set();
          let shotIndex = 0;
          for (const target of captureTargets) {
            if (seenPages.has(target)) continue;
            seenPages.add(target);
            try {
              const filename = shotIndex === 0 ? `${slug}.png` : `${slug}-${shotIndex + 1}.png`;
              const screenshotPath = path.join(ARTIFACT_ROOT, "screenshots", filename);
              await target.screenshot({ path: screenshotPath, fullPage: true });
              screenshots.push(path.relative(ROOT, screenshotPath).split(path.sep).join("/"));
              shotIndex += 1;
            } catch (screenshotError) {
              console.error(
                `  (could not capture failure screenshot: ${screenshotError.message})`,
              );
            }
          }
        } catch (screenshotError) {
          console.error(
            `  (could not capture failure screenshot: ${screenshotError.message})`,
          );
        }
        try {
          const traceTargets = externalEntries
            .filter((entry) => entry.traced)
            .map((entry) => ({ context: entry.context, entry }));
          if (traced && (externalEntries.length === 0 || !isAboutBlank(page))) {
            traceTargets.push({ context, entry: null });
          }
          let traceIndex = 0;
          for (const target of traceTargets) {
            try {
              const filename = traceIndex === 0 ? `${slug}.zip` : `${slug}-${traceIndex + 1}.zip`;
              const tracePath = path.join(ARTIFACT_ROOT, "traces", filename);
              await target.context.tracing.stop({ path: tracePath });
              if (target.entry) target.entry.traced = false;
              else traced = false;
              traces.push(path.relative(ROOT, tracePath).split(path.sep).join("/"));
              traceIndex += 1;
            } catch (traceError) {
              console.error(`  (could not save trace: ${traceError.message})`);
            }
          }
          if (traced) {
            await context.tracing.stop();
            traced = false;
          }
        } catch (traceError) {
          console.error(`  (could not save trace: ${traceError.message})`);
        }
        screenshotRel = screenshots[0] || null;
        traceRel = traces[0] || null;
      } finally {
        activeExternalTrack = null;
        for (const entry of externalEntries) {
          try {
            if (entry.traced) await entry.context.tracing.stop();
          } catch {
            // Ignore trace stop errors while discarding successful traces.
          }
          entry.traced = false;
          try {
            await entry.context.close();
          } catch {
            // Ignore context close errors.
          }
        }
        try {
          if (traced) await context.tracing.stop();
        } catch {
          // Ignore trace stop errors while discarding successful traces.
        }
        try {
          await context.close();
        } catch {
          // Ignore context close errors.
        }
      }

      const durationMs = Date.now() - checkStarted;
      if (failure) {
        checks.push({
          name: checkName,
          status: "failed",
          durationMs,
          startedAt: startedAt.toISOString(),
          error: failure?.stack || failure?.message || String(failure),
          screenshot: screenshotRel,
          screenshots,
          trace: traceRel,
          traces,
        });
        console.log(
          `FAIL  ${checkName} (${(durationMs / 1000).toFixed(1)}s) - ${
            failure?.message || String(failure)
          }`,
        );
        for (const screenshot of screenshots) console.log(`      screenshot: ${screenshot}`);
        for (const trace of traces) console.log(`      trace: ${trace}`);
      } else if (skipReason) {
        checks.push({
          name: checkName,
          status: "skipped",
          durationMs,
          startedAt: startedAt.toISOString(),
          reason: skipReason,
        });
        console.log(`SKIP  ${checkName} - ${skipReason}`);
      } else {
        checks.push({
          name: checkName,
          status: "passed",
          durationMs,
          startedAt: startedAt.toISOString(),
        });
        console.log(`PASS  ${checkName} (${(durationMs / 1000).toFixed(1)}s)`);
      }
  }

  // Teardown runs even after failures and setup errors.
  if (typeof teardown === "function") {
    try {
      await withTimeout(
        Promise.resolve(teardown(shared)),
        teardownTimeoutMs,
        `${name} teardown`,
      );
    } catch (error) {
      const message = error?.stack || error?.message || String(error);
      suiteErrors.push(`teardown: ${message}`);
      checks.push({
        name: "suite teardown",
        status: "failed",
        durationMs: 0,
        error: message,
      });
      console.log(`FAIL  suite teardown - ${message}`);
    }
  }
  if (testBrowser) {
    try {
      await testBrowser.close();
    } catch {
      // Ignore browser close errors.
    }
  }

  const counts = {
    passed: checks.filter((entry) => entry.status === "passed").length,
    failed: checks.filter((entry) => entry.status === "failed").length,
    skipped: checks.filter((entry) => entry.status === "skipped").length,
    total: checks.length,
  };
  const finishedAt = new Date();
  const result = {
    name,
    status: counts.failed > 0 ? "failed" : "passed",
    startedAt: suiteStartedAt.toISOString(),
    finishedAt: finishedAt.toISOString(),
    durationMs: Date.now() - suiteStarted,
    counts,
    checks,
    errors: suiteErrors,
  };

  const outputFile = path.join(SUITES_DIR, `${slugify(name)}.json`);
  await fsp.writeFile(outputFile, JSON.stringify(result, null, 2), "utf8");

  console.log(
    `SUMMARY ${name}: ${counts.passed} passed, ${counts.failed} failed, ${counts.skipped} skipped (${(
      result.durationMs / 1000
    ).toFixed(1)}s)`,
  );
  if (result.status === "failed") {
    process.exitCode = 1;
  }
  return result;
}

module.exports = {
  runSuite,
  loadPlaywright,
  resolveChrome,
  trackExternalContext,
  deferExternalClose,
  installLocalHmrGuard,
  delay,
  ROOT,
  ARTIFACT_ROOT,
};
