#!/usr/bin/env node
/*
 * Unified SpaceCraft E2E runner.
 *
 * One command runs every local integration suite and produces a self-contained
 * HTML report with per-check results, failure screenshots, trace links and
 * per-suite logs:
 *
 *   node tests/run-e2e.cjs                      # local (default)
 *   node tests/run-e2e.cjs --mode production    # read-only production smoke
 *   node tests/run-e2e.cjs --only=app-e2e       # subset of suites
 *
 * Local mode expects MongoDB, the API server (API_BASE_URL, default
 * http://127.0.0.1:5000) and the frontend dev server (E2E_BASE_URL, default
 * http://127.0.0.1:5173) to be running. Production mode targets the deployed
 * frontend/API unless E2E_BASE_URL / API_BASE_URL are overridden. Credentialed
 * production checks use E2E_PROD_EMAIL / E2E_PROD_PASSWORD and are skipped
 * (non-failing) when those variables are not set.
 *
 * Outputs:
 *   playwright-report/index.html      self-contained report (screenshots inlined)
 *   playwright-report/results.json    machine-readable normalized results
 *   test-results/logs/<suite>.log     full stdout/stderr for every suite
 *   test-results/suites/<suite>.json  structured results from new browser specs
 *   test-results/screenshots/         failure screenshots
 *   test-results/traces/              Playwright trace zips for failed checks
 */
const fs = require("node:fs");
const fsp = require("node:fs/promises");
const path = require("node:path");
const { spawn } = require("node:child_process");

const ROOT = path.resolve(__dirname, "..");
const ARTIFACT_ROOT = path.resolve(
  process.env.E2E_ARTIFACT_ROOT || path.join(ROOT, "test-results"),
);
const REPORT_DIR = path.join(ROOT, "playwright-report");
const REPORT_FILE = path.join(REPORT_DIR, "index.html");
const RESULTS_JSON = path.join(REPORT_DIR, "results.json");

const LOCAL_FRONTEND_DEFAULT = "http://127.0.0.1:5173";
const LOCAL_API_DEFAULT = "http://127.0.0.1:5000";
const PROD_FRONTEND_DEFAULT = "https://spacecraft-frontend.onrender.com";
const PROD_API_DEFAULT = "https://spacecraft-dmy4.onrender.com";

const LOCAL_SUITES = [
  {
    id: "audit-api",
    script: "audit-api.cjs",
    kind: "legacy",
    description:
      "REST security audit: headers, CORS, CSRF, cookies, rate limits, IDOR isolation, logout cleanup",
    expectedChecks: 13,
    timeoutMs: 300000,
  },
  {
    id: "collaboration-api",
    script: "collaboration-api.cjs",
    kind: "legacy",
    description:
      "REST + Socket.IO collaboration API: roles, invitations, presence, live sync, ownership transfer",
    expectedChecks: 31,
    timeoutMs: 300000,
  },
  {
    id: "versions-api",
    script: "versions-api.cjs",
    kind: "legacy",
    description:
      "REST + Socket.IO version history API: snapshots, restore, retention, permissions",
    expectedChecks: 17,
    timeoutMs: 300000,
  },
  {
    id: "collaboration-e2e",
    script: "collaboration-e2e.cjs",
    kind: "legacy",
    description:
      "Multi-context collaboration browser suite: roles, invitations, live sync, reconnect, mobile",
    expectedChecks: 41,
    lastRunFile: "collaboration-e2e.last-run.json",
    timeoutMs: 900000,
  },
  {
    id: "versions-e2e",
    script: "versions-e2e.cjs",
    kind: "legacy",
    description:
      "Multi-context version history browser suite: preview, restore, conflicts, pagination, mobile",
    expectedChecks: 18,
    lastRunFile: "versions-e2e.last-run.json",
    timeoutMs: 900000,
  },
  {
    id: "app-e2e",
    script: "app-e2e.cjs",
    kind: "structured",
    description:
      "Public pages, auth, session persistence, protected routes, dashboard design CRUD, room setup, API error recovery, mobile and accessibility basics",
    timeoutMs: 600000,
  },
  {
    id: "editor-e2e",
    script: "editor-e2e.cjs",
    kind: "structured",
    description:
      "2D room editor furniture transforms, layers, doors, autosave, manual/retry saves, exit guards, 3D preview, shortcuts and mobile drawers",
    timeoutMs: 600000,
  },
  {
    id: "models-e2e",
    script: "models-e2e.cjs",
    kind: "structured",
    description:
      "Custom 3D model library: file validation, failed upload retry, throttled upload progress, preview, search, rename and delete",
    timeoutMs: 600000,
  },
  {
    id: "floorplan-e2e",
    script: "floorplan-e2e.cjs",
    kind: "structured",
    description:
      "Floor plans: list/create/share/delete, rooms, autosave/exit guards, cost planner, 3D floor view, shared viewer, mobile drawers and error recovery",
    timeoutMs: 600000,
  },
  {
    id: "catalog-e2e",
    script: "catalog-e2e.cjs",
    kind: "structured",
    description:
      "Expanded catalogue: metadata and paired 2D/3D consistency, all 160 expanded pieces in 2D/3D, backend allow-list and pricing, library placement, transforms, autosave and cost totals",
    timeoutMs: 600000,
  },
  {
    id: "production-origin-e2e",
    script: "production-origin-e2e.cjs",
    kind: "structured",
    description:
      "Same-origin production server: built SPA/API serving, mobile with third-party cookies blocked, desktop auth and session restore",
    timeoutMs: 600000,
  },
];

const PRODUCTION_SUITES = [
  {
    id: "production-smoke",
    script: "production-smoke.cjs",
    kind: "structured",
    description:
      "Read-only production smoke: API readiness and CSRF/CORS, public pages, login/register/404 render, optional credentialed read-only account tour",
    timeoutMs: 720000,
  },
];

function printHelp() {
  console.log(`SpaceCraft unified E2E runner

Usage:
  node tests/run-e2e.cjs [--mode local|production] [--only=<suite,suite>]

Options:
  --mode local         Run all local integration suites against local servers (default)
  --mode production    Run read-only production smoke checks against Render
  --only=<ids>         Comma-separated suite ids to run (e.g. app-e2e,models-e2e)
  -h, --help           Show this help

Environment:
  E2E_BASE_URL         Frontend URL (defaults: local ${LOCAL_FRONTEND_DEFAULT}, production ${PROD_FRONTEND_DEFAULT})
  API_BASE_URL         API URL (defaults: local ${LOCAL_API_DEFAULT}, production ${PROD_API_DEFAULT})
  E2E_PROD_EMAIL       Dedicated production smoke account email (production mode only)
  E2E_PROD_PASSWORD    Dedicated production smoke account password (production mode only)
  E2E_SUITE_TIMEOUT_MS Override the per-suite timeout in milliseconds

Local suites (in order):
${LOCAL_SUITES.map((suite) => `  ${suite.id.padEnd(20)} ${suite.description}`).join("\n")}

Production suites:
${PRODUCTION_SUITES.map((suite) => `  ${suite.id.padEnd(20)} ${suite.description}`).join("\n")}

Outputs:
  playwright-report/index.html     Self-contained HTML report (screenshots embedded)
  playwright-report/results.json   Normalized machine-readable results
  test-results/logs/               Full per-suite logs
  test-results/screenshots/        Failure screenshots
  test-results/traces/             Playwright traces for failed checks
`);
}

function parseArgs(argv) {
  let mode = process.env.E2E_MODE || "local";
  let only = process.env.E2E_ONLY || "";
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      printHelp();
      process.exit(0);
    } else if (arg === "--mode") {
      mode = argv[i + 1];
      i += 1;
      if (!mode) throw new Error("--mode requires a value (local or production)");
    } else if (arg.startsWith("--mode=")) {
      mode = arg.slice("--mode=".length);
    } else if (arg === "--only") {
      only = argv[i + 1];
      i += 1;
      if (!only) throw new Error("--only requires a comma-separated list of suite ids");
    } else if (arg.startsWith("--only=")) {
      only = arg.slice("--only=".length);
    } else {
      throw new Error(`Unknown argument: ${arg}`);
    }
  }
  mode = String(mode || "local").trim().toLowerCase();
  if (!["local", "production"].includes(mode)) {
    throw new Error(`Invalid mode "${mode}". Use "local" or "production".`);
  }
  const onlyList = String(only || "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean);
  return { mode, onlyList };
}

function stripAnsi(text) {
  return String(text ?? "").replace(/\u001b\[[0-9;?]*[ -/]*[@-~]/g, "");
}

function tailText(text, maxChars = 8000) {
  const clean = stripAnsi(text).trim();
  if (clean.length <= maxChars) return clean;
  return `... (truncated)\n${clean.slice(-maxChars)}`;
}

function clipText(text, maxChars = 9000) {
  const clean = stripAnsi(text).trim();
  if (clean.length <= maxChars) return clean;
  const head = clean.slice(0, Math.floor(maxChars * 0.7));
  const tail = clean.slice(-Math.floor(maxChars * 0.25));
  return `${head}\n... (truncated) ...\n${tail}`;
}

function formatDuration(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return "—";
  const value = Number(ms);
  if (value < 1000) return `${Math.round(value)}ms`;
  if (value < 60000) return `${(value / 1000).toFixed(1)}s`;
  const minutes = Math.floor(value / 60000);
  const seconds = Math.round((value % 60000) / 1000);
  return `${minutes}m ${seconds}s`;
}

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function toPosix(relativePath) {
  return relativePath.split(path.sep).join("/");
}

function relativeToRoot(absolutePath) {
  return toPosix(path.relative(ROOT, absolutePath));
}

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

async function cleanOutputs({ mode, suites, fullRun }) {
  const suitesDir = path.join(ARTIFACT_ROOT, "suites");
  const shotsDir = path.join(ARTIFACT_ROOT, "screenshots");
  const tracesDir = path.join(ARTIFACT_ROOT, "traces");
  const logsDir = path.join(ARTIFACT_ROOT, "logs");
  for (const dir of [suitesDir, shotsDir, tracesDir, logsDir, REPORT_DIR]) {
    ensureDir(dir);
  }

  // Structured suite results always belong to exactly one run.
  for (const file of await fsp.readdir(suitesDir).catch(() => [])) {
    if (file.endsWith(".json")) {
      await fsp.rm(path.join(suitesDir, file), { force: true });
    }
  }

  if (fullRun) {
    for (const [dir, pattern] of [
      [shotsDir, /\.png$/i],
      [tracesDir, /\.zip$/i],
      [logsDir, /\.log$/i],
    ]) {
      for (const file of await fsp.readdir(dir).catch(() => [])) {
        if (pattern.test(file)) await fsp.rm(path.join(dir, file), { force: true });
      }
    }
  } else {
    const prefixes = suites.map((suite) => `${suite.id}-`);
    for (const [dir, pattern] of [
      [shotsDir, /\.png$/i],
      [tracesDir, /\.zip$/i],
    ]) {
      for (const file of await fsp.readdir(dir).catch(() => [])) {
        if (pattern.test(file) && prefixes.some((prefix) => file.startsWith(prefix))) {
          await fsp.rm(path.join(dir, file), { force: true });
        }
      }
    }
    for (const suite of suites) {
      await fsp.rm(path.join(logsDir, `${suite.id}.log`), { force: true });
    }
  }
}

async function checkLocalPreflight(baseURL, apiBaseURL) {
  async function probe(url, validate, label) {
    const deadline = Date.now() + 12000;
    let problem = "no response";
    while (Date.now() < deadline) {
      try {
        const response = await fetch(url, {
          headers: { Accept: "*/*" },
          signal: AbortSignal.timeout(3000),
        });
        const verdict = await validate(response);
        if (verdict === true) return { ok: true };
        problem = typeof verdict === "string" ? verdict : `HTTP ${response.status}`;
      } catch (error) {
        problem = error?.cause?.code || error?.message || String(error);
      }
      await new Promise((resolve) => setTimeout(resolve, 400));
    }
    return { ok: false, label, url, problem };
  }

  const api = await probe(
    `${apiBaseURL}/api/health`,
    async (response) => {
      if (response.status !== 200) return `HTTP ${response.status}`;
      try {
        const body = await response.json();
        if (body?.status !== "ok") return `health status ${body?.status || "unknown"}`;
        if (body?.database !== "connected") return `database ${body?.database || "unknown"}`;
        return true;
      } catch {
        return "health response was not JSON";
      }
    },
    "API health",
  );
  const frontend = await probe(
    `${baseURL}/`,
    async (response) => {
      if (!response.ok) return `HTTP ${response.status}`;
      await response.text().catch(() => "");
      return true;
    },
    "frontend",
  );
  const problems = [api, frontend].filter((entry) => !entry.ok);
  if (!problems.length) return null;
  return problems;
}

function terminateChild(child) {
  if (!child || !child.pid) return;
  if (process.platform === "win32") {
    try {
      spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
        windowsHide: true,
      });
    } catch {
      try {
        child.kill();
      } catch {
        // Ignore.
      }
    }
  } else {
    try {
      child.kill("SIGTERM");
      setTimeout(() => {
        try {
          if (!child.killed) child.kill("SIGKILL");
        } catch {
          // Ignore.
        }
      }, 3000).unref?.();
    } catch {
      // Ignore.
    }
  }
}

function runSuiteProcess(suite, { env, logFile, timeoutMs }) {
  return new Promise((resolve) => {
    const startedAtMs = Date.now();
    const logStream = fs.createWriteStream(logFile, { flags: "w" });
    let stdout = "";
    let stderr = "";
    let timedOut = false;
    let settled = false;
    let child;

    const finish = (payload) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (killFallback) clearTimeout(killFallback);
      logStream.end(() => {
        resolve({
          ...payload,
          stdout,
          stderr,
          timedOut,
          startedAtMs,
          durationMs: Date.now() - startedAtMs,
          logFile,
        });
      });
    };

    let killFallback = null;
    const timer = setTimeout(() => {
      timedOut = true;
      terminateChild(child);
      killFallback = setTimeout(() => {
        finish({ code: null, signal: "SIGKILL", spawnError: null });
      }, 12000);
      killFallback.unref?.();
    }, timeoutMs);

    try {
      child = spawn(process.execPath, [path.join(__dirname, suite.script)], {
        cwd: ROOT,
        env,
        windowsHide: true,
        stdio: ["ignore", "pipe", "pipe"],
      });
    } catch (error) {
      logStream.write(`Failed to spawn suite: ${error?.stack || error}\n`);
      finish({ code: null, signal: null, spawnError: error });
      return;
    }

    child.stdout.on("data", (chunk) => {
      const text = chunk.toString();
      stdout += text;
      logStream.write(chunk);
      process.stdout.write(chunk);
    });
    child.stderr.on("data", (chunk) => {
      const text = chunk.toString();
      stderr += text;
      logStream.write(chunk);
      process.stderr.write(chunk);
    });
    child.on("error", (error) => {
      stderr += `\n[runner] failed to run suite: ${error?.stack || error}\n`;
      finish({ code: null, signal: null, spawnError: error });
    });
    child.on("close", (code, signal) => {
      finish({ code, signal, spawnError: null });
    });
  });
}

function readFreshLastRun(suite, startedAtMs) {
  if (!suite.lastRunFile) return null;
  const file = path.join(__dirname, suite.lastRunFile);
  try {
    const stat = fs.statSync(file);
    const data = JSON.parse(fs.readFileSync(file, "utf8"));
    const finishedMs = Date.parse(data.finishedAt || "");
    const fresh =
      Number.isFinite(finishedMs) && finishedMs >= startedAtMs - 5000 &&
      stat.mtimeMs >= startedAtMs - 5000;
    return {
      file: `tests/${suite.lastRunFile}`,
      passed: Number.isFinite(Number(data.passed)) ? Number(data.passed) : null,
      finishedAt: data.finishedAt || null,
      fresh,
    };
  } catch {
    return null;
  }
}

function legacyFailureText(cleanOutput) {
  const markerPattern =
    /^(?:FAIL\s|COLLABORATION E2E FAILED:|VERSION HISTORY E2E FAILED:|AUDIT API SUITE FAILED|COLLABORATION API SUITE FAILED|VERSION HISTORY API SUITE FAILED)/m;
  const match = markerPattern.exec(cleanOutput);
  if (match && match.index !== undefined) {
    return clipText(cleanOutput.slice(match.index), 9000);
  }
  return tailText(cleanOutput, 8000);
}

function countsFromChecks(checks) {
  return {
    passed: checks.filter((check) => check.status === "passed").length,
    failed: checks.filter((check) => check.status === "failed").length,
    skipped: checks.filter((check) => check.status === "skipped").length,
    total: checks.length,
  };
}

function normalizeLegacySuite(suite, run, logRel) {
  const clean = stripAnsi(`${run.stdout}\n${run.stderr}`);
  const checks = [];
  for (const line of clean.split(/\r?\n/)) {
    const match = /^PASS\s{2}(.+)$/.exec(line.trimEnd());
    if (!match) continue;
    let label = match[1].trim();
    let detail = "";
    const separator = label.indexOf(" - ");
    if (separator > 0) {
      detail = label.slice(separator + 3).trim();
      label = label.slice(0, separator).trim();
    }
    if (!label) continue;
    checks.push({
      name: label,
      status: "passed",
      durationMs: null,
      ...(detail ? { detail } : {}),
    });
  }

  const lastRun = readFreshLastRun(suite, run.startedAtMs);
  const succeeded = !run.timedOut && !run.spawnError && run.code === 0;

  if (succeeded) {
    if (checks.length === 0 && lastRun?.fresh && lastRun.passed) {
      for (let index = 1; index <= lastRun.passed; index += 1) {
        checks.push({
          name: `Legacy check ${index}`,
          status: "passed",
          durationMs: null,
          detail: "Count recovered from tests/*.last-run.json because no PASS lines were parsed.",
        });
      }
    }
    if (checks.length === 0) {
      checks.push({
        name: "suite completed",
        status: "passed",
        durationMs: run.durationMs,
      });
    }
    if (lastRun?.fresh && lastRun.passed !== null && lastRun.passed !== checks.length) {
      console.warn(
        `\n[runner] warning: ${suite.id} reported ${checks.length} PASS lines but ${lastRun.file} recorded ${lastRun.passed}.`,
      );
    }
  } else {
    let failureName;
    if (run.spawnError) failureName = "suite could not be started";
    else if (run.timedOut) failureName = `suite timed out after ${Math.round(suite.timeoutMs / 1000)}s`;
    else failureName = `suite failed (exit code ${run.code}${run.signal ? `, signal ${run.signal}` : ""})`;
    let errorText;
    if (run.spawnError) {
      errorText = run.spawnError?.stack || run.spawnError?.message || String(run.spawnError);
    } else if (run.timedOut) {
      errorText = `Timed out after ${suite.timeoutMs}ms.\n\n${tailText(clean, 6000)}`;
    } else {
      errorText = legacyFailureText(clean) || "Suite exited without producing output.";
    }
    checks.push({
      name: failureName,
      status: "failed",
      durationMs: run.durationMs,
      error: errorText,
    });
  }

  const counts = countsFromChecks(checks);
  return {
    id: suite.id,
    name: suite.id,
    kind: "legacy",
    description: suite.description,
    status: counts.failed > 0 ? "failed" : "passed",
    exitCode: run.code,
    signal: run.signal || null,
    timedOut: run.timedOut,
    durationMs: run.durationMs,
    counts,
    checks,
    errors: [],
    log: logRel,
    lastRun,
  };
}

function normalizeStructuredSuite(suite, run, logRel) {
  const resultFile = path.join(ARTIFACT_ROOT, "suites", `${suite.id}.json`);
  let data = null;
  let readError = null;
  if (fs.existsSync(resultFile)) {
    try {
      data = JSON.parse(fs.readFileSync(resultFile, "utf8"));
    } catch (error) {
      readError = error;
    }
  }

  let checks;
  let suiteErrors = [];
  let name = suite.id;
  let durationMs = run.durationMs;

  if (data && Array.isArray(data.checks)) {
    name = data.name || suite.id;
    checks = data.checks.map((check) => ({ ...check }));
    suiteErrors = Array.isArray(data.errors) ? [...data.errors] : [];
    if (Number.isFinite(Number(data.durationMs))) durationMs = Number(data.durationMs);
    const hasFailed = checks.some((check) => check.status === "failed");
    if ((run.timedOut || run.spawnError || run.code !== 0) && !hasFailed) {
      let errorText;
      if (run.spawnError) {
        errorText = run.spawnError?.stack || run.spawnError?.message || String(run.spawnError);
      } else if (run.timedOut) {
        errorText = `Suite process timed out after ${suite.timeoutMs}ms.\n\n${tailText(`${run.stdout}\n${run.stderr}`, 6000)}`;
      } else {
        errorText = `Suite process exited with code ${run.code} without reporting a failed check.\n\n${tailText(`${run.stdout}\n${run.stderr}`, 6000)}`;
      }
      checks.push({
        name: run.timedOut ? "suite timed out" : "suite process failed",
        status: "failed",
        durationMs: 0,
        error: errorText,
      });
    }
  } else {
    const output = tailText(`${run.stdout}\n${run.stderr}`, 6000);
    const reason = readError
      ? `Could not parse ${relativeToRoot(resultFile)}: ${readError.message}`
      : `No structured result file was written at ${relativeToRoot(resultFile)}.`;
    checks = [
      {
        name: run.timedOut ? "suite timed out" : "suite did not finish",
        status: "failed",
        durationMs: run.durationMs,
        error: `${reason}\n\n${output || "Suite produced no output."}`,
      },
    ];
  }

  const counts = countsFromChecks(checks);
  return {
    id: suite.id,
    name,
    kind: "structured",
    description: suite.description,
    status: counts.failed > 0 ? "failed" : "passed",
    exitCode: run.code,
    signal: run.signal || null,
    timedOut: run.timedOut,
    durationMs,
    counts,
    checks,
    errors: suiteErrors,
    log: logRel,
  };
}

function esc(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveArtifactPath(relPath) {
  return path.isAbsolute(relPath) ? relPath : path.resolve(ROOT, relPath);
}

function artifactHrefFromReport(relPath) {
  const absolute = resolveArtifactPath(relPath);
  return path
    .relative(REPORT_DIR, absolute)
    .split(path.sep)
    .map((segment) => encodeURIComponent(segment))
    .join("/");
}

function screenshotDataUri(relPath) {
  try {
    const buffer = fs.readFileSync(resolveArtifactPath(relPath));
    return `data:image/png;base64,${buffer.toString("base64")}`;
  } catch {
    return null;
  }
}

function renderCheckDetailsHtml(suite, check) {
  const sections = [];
  if (check.status === "skipped") {
    sections.push(
      `<div class="reason">${esc(check.reason || "Skipped")}</div>`,
    );
  }
  if (check.status === "failed") {
    if (check.error) {
      sections.push(`<pre class="error">${esc(stripAnsi(check.error))}</pre>`);
    }
    const screenshots =
      Array.isArray(check.screenshots) && check.screenshots.length
        ? check.screenshots
        : check.screenshot
          ? [check.screenshot]
          : [];
    screenshots.forEach((relPath, index) => {
      const dataUri = screenshotDataUri(relPath);
      const caption =
        screenshots.length > 1
          ? `Failure screenshot ${index + 1} of ${screenshots.length}`
          : "Failure screenshot";
      const body = dataUri
        ? `<img alt="${esc(caption)} for ${esc(check.name)}" src="${dataUri}">`
        : `<p class="muted">Screenshot file is missing: ${esc(relPath)}</p>`;
      sections.push(
        `<details class="shot"><summary>${esc(caption)} <span class="muted">${esc(relPath)}</span></summary>${body}</details>`,
      );
    });
    const traces =
      Array.isArray(check.traces) && check.traces.length
        ? check.traces
        : check.trace
          ? [check.trace]
          : [];
    if (traces.length) {
      const links = traces
        .map(
          (relPath, index) =>
            `<a href="${esc(artifactHrefFromReport(relPath))}" download>trace ${index + 1} · ${esc(path.basename(relPath))}</a>`,
        )
        .join(" ");
      sections.push(
        `<div class="artifacts"><span class="muted">Traces:</span> ${links}</div>`,
      );
    }
    if (suite.log) {
      sections.push(
        `<div class="artifacts"><span class="muted">Suite log:</span> <a href="${esc(artifactHrefFromReport(suite.log))}" download>${esc(suite.log)}</a></div>`,
      );
    }
  }
  if (check.status === "passed" && check.detail) {
    sections.push(`<div class="muted small">${esc(check.detail)}</div>`);
  }
  return sections.length ? sections.join("") : `<span class="muted">—</span>`;
}

function renderSuiteHtml(suite) {
  const counts = suite.counts;
  const statusLabel = suite.status === "passed" ? "PASSED" : "FAILED";
  const lastRun = suite.lastRun?.fresh
    ? `<p class="suite-note">Legacy run report: <code>${esc(suite.lastRun.file)}</code> · ${esc(
        suite.lastRun.passed ?? "?",
      )} passed · ${esc(suite.lastRun.finishedAt || "no timestamp")}</p>`
    : "";
  const suiteErrors = (suite.errors || []).length
    ? `<div class="suite-errors"><strong>Suite setup/teardown errors</strong><pre class="error">${esc(
        stripAnsi(suite.errors.join("\n\n")),
      )}</pre></div>`
    : "";

  const rows = suite.checks.length
    ? suite.checks
        .map((check) => {
          const status = check.status;
          const label =
            status === "passed" ? "PASS" : status === "failed" ? "FAIL" : "SKIP";
          const detail = renderCheckDetailsHtml(suite, check);
          return `<tr data-check-row data-status="${esc(status)}" class="row-${esc(status)}">
  <td class="col-status"><span class="badge ${esc(status)}">${label}</span></td>
  <td class="col-name">${esc(check.name)}</td>
  <td class="col-duration">${esc(formatDuration(check.durationMs))}</td>
  <td class="col-details">${detail}</td>
</tr>`;
        })
        .join("\n")
    : `<tr><td colspan="4" class="muted">No checks recorded.</td></tr>`;

  const logLink = suite.log
    ? `<a href="${esc(artifactHrefFromReport(suite.log))}" download>Suite log</a>`
    : "";

  return `<section class="suite" data-suite id="suite-${esc(suite.id)}">
  <div class="suite-head">
    <div class="suite-title">
      <h2>${esc(suite.name)} <span class="badge ${suite.status === "passed" ? "passed" : "failed"}">${statusLabel}</span></h2>
      <p class="desc">${esc(suite.description || "")}</p>
      ${lastRun}
      <p class="suite-meta-line">
        <span class="pill passed">${counts.passed} passed</span>
        <span class="pill failed">${counts.failed} failed</span>
        <span class="pill skipped">${counts.skipped} skipped</span>
        <span class="muted">${esc(formatDuration(suite.durationMs))}</span>
        ${suite.kind === "legacy" ? '<span class="tag">legacy</span>' : '<span class="tag">structured</span>'}
      </p>
    </div>
    <div class="suite-actions">${logLink}</div>
  </div>
  ${suiteErrors}
  <div class="table-wrap">
    <table>
      <thead>
        <tr><th scope="col">Status</th><th scope="col">Check</th><th scope="col">Duration</th><th scope="col">Details</th></tr>
      </thead>
      <tbody>
${rows}
      </tbody>
    </table>
  </div>
  <p class="empty-filter muted" data-empty-filter hidden>No checks in this suite match the current filter.</p>
</section>`;
}

function buildReportHtml({ mode, baseURL, apiBaseURL, startedAt, finishedAt, durationMs, suites }) {
  const totals = suites.reduce(
    (accumulator, suite) => {
      accumulator.passed += suite.counts.passed;
      accumulator.failed += suite.counts.failed;
      accumulator.skipped += suite.counts.skipped;
      accumulator.total += suite.counts.total;
      return accumulator;
    },
    { passed: 0, failed: 0, skipped: 0, total: 0 },
  );
  const overallPassed = totals.failed === 0;
  const overallLabel = overallPassed ? "PASSED" : "FAILED";
  const modeTitle = mode === "production" ? "Production smoke" : "Local integration";
  const note =
    mode === "production"
      ? "Read-only checks. Credentialed checks require E2E_PROD_EMAIL / E2E_PROD_PASSWORD and are skipped when unset."
      : "Throwaway @example.test accounts and isolated plans/models are cleaned up by each suite.";

  const suiteHtml = suites.map(renderSuiteHtml).join("\n");

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>SpaceCraft E2E Report — ${esc(mode)} — ${overallLabel}</title>
<style>
  :root {
    color-scheme: light;
    --bg: #f5f2ec;
    --panel: #fffdf9;
    --ink: #22201c;
    --muted: #6f6a60;
    --line: #e2dcd1;
    --pass: #1d6b45;
    --pass-bg: #e4f3e9;
    --fail: #a62b1f;
    --fail-bg: #fbe7e4;
    --skip: #7a5b12;
    --skip-bg: #fbf0d2;
    --accent: #8a4f2d;
    --code: #f0ebe1;
  }
  * { box-sizing: border-box; }
  html { scroll-behavior: smooth; }
  body {
    margin: 0;
    background: var(--bg);
    color: var(--ink);
    font: 15px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  }
  .wrap { width: min(1240px, 100% - 2rem); margin: 0 auto; }
  code {
    font: 0.9em/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    background: var(--code);
    padding: 1px 5px;
    border-radius: 4px;
  }
  a { color: var(--accent); text-underline-offset: 2px; }
  a:hover { color: var(--ink); }
  .skip { position: absolute; left: -999px; top: 0; background: var(--ink); color: #fff; padding: 8px 12px; }
  .skip:focus { left: 8px; z-index: 10; }
  header.top { background: #26231e; color: #f7f3eb; padding: 2rem 0 1.75rem; border-bottom: 4px solid var(--accent); }
  .eyebrow { margin: 0 0 0.5rem; text-transform: uppercase; letter-spacing: 0.14em; font-size: 0.72rem; color: #d6c6ae; }
  h1 { margin: 0 0 0.5rem; font-size: clamp(1.6rem, 3.4vw, 2.5rem); font-weight: 600; display: flex; flex-wrap: wrap; gap: 0.65rem; align-items: center; }
  .header-meta { margin: 0.35rem 0 0; color: #d9d1c2; font-size: 0.9rem; }
  .targets { margin: 0.9rem 0 0; display: flex; flex-wrap: wrap; gap: 0.5rem 1.4rem; font-size: 0.84rem; color: #d9d1c2; }
  .header-meta code, .targets code { background: rgba(255,255,255,0.1); color: #fff; }
  main { padding: 1.5rem 0 2.5rem; }
  .summary { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 0.9rem; margin-bottom: 1.25rem; }
  .card { background: var(--panel); border: 1px solid var(--line); border-radius: 12px; padding: 1rem 1.1rem; }
  .card .label { margin: 0; font-size: 0.75rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted); }
  .card .value { margin: 0.2rem 0 0; font-size: 2rem; font-weight: 650; line-height: 1.1; }
  .card.passed .value { color: var(--pass); }
  .card.failed .value { color: var(--fail); }
  .card.skipped .value { color: var(--skip); }
  .card.total .value { color: var(--ink); }
  .toolbar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.55rem; margin: 0 0 1.15rem; }
  .filter-btn { border: 1px solid var(--line); background: var(--panel); color: var(--ink); border-radius: 999px; padding: 0.42rem 0.88rem; font: inherit; font-size: 0.86rem; cursor: pointer; }
  .filter-btn:hover { border-color: var(--accent); }
  .filter-btn.active { background: var(--ink); border-color: var(--ink); color: #fff; }
  .search { margin-left: auto; min-width: 220px; flex: 0 1 280px; padding: 0.48rem 0.7rem; border: 1px solid var(--line); border-radius: 8px; font: inherit; background: var(--panel); color: var(--ink); }
  .badge { display: inline-block; padding: 0.15rem 0.5rem; border-radius: 999px; font-size: 0.68rem; font-weight: 700; letter-spacing: 0.06em; line-height: 1.5; white-space: nowrap; }
  .badge.passed, .badge.pass { background: var(--pass-bg); color: var(--pass); }
  .badge.failed, .badge.fail { background: var(--fail-bg); color: var(--fail); }
  .badge.skipped, .badge.skip { background: var(--skip-bg); color: var(--skip); }
  header .badge { font-size: 0.78rem; padding: 0.25rem 0.7rem; }
  header .badge.passed { background: #2f7d57; color: #eafff2; }
  header .badge.failed { background: #c74335; color: #fff; }
  .suite { background: var(--panel); border: 1px solid var(--line); border-radius: 14px; margin: 0 0 1.15rem; overflow: hidden; scroll-margin-top: 12px; }
  .suite-head { display: flex; justify-content: space-between; gap: 1rem; padding: 1rem 1.15rem; border-bottom: 1px solid var(--line); background: #fbf8f2; }
  .suite-title h2 { margin: 0 0 0.25rem; font-size: 1.15rem; display: flex; flex-wrap: wrap; gap: 0.5rem; align-items: center; }
  .suite-title .desc { margin: 0 0 0.5rem; color: var(--muted); font-size: 0.88rem; max-width: 72rem; }
  .suite-note { margin: 0 0 0.4rem; font-size: 0.8rem; color: var(--muted); }
  .suite-meta-line { margin: 0; display: flex; flex-wrap: wrap; gap: 0.4rem; align-items: center; font-size: 0.8rem; }
  .pill { border-radius: 999px; padding: 0.08rem 0.52rem; font-size: 0.76rem; font-weight: 600; }
  .pill.passed { background: var(--pass-bg); color: var(--pass); }
  .pill.failed { background: var(--fail-bg); color: var(--fail); }
  .pill.skipped { background: var(--skip-bg); color: var(--skip); }
  .tag { border: 1px solid var(--line); border-radius: 4px; padding: 0 0.35rem; font-size: 0.7rem; text-transform: uppercase; letter-spacing: 0.06em; color: var(--muted); }
  .suite-actions { flex: 0 0 auto; font-size: 0.85rem; }
  .suite-errors { padding: 0.75rem 1.15rem; border-bottom: 1px solid var(--line); background: var(--fail-bg); }
  .table-wrap { overflow-x: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
  th { text-align: left; padding: 0.55rem 0.9rem; font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.07em; color: var(--muted); border-bottom: 1px solid var(--line); background: #fffdf9; }
  td { padding: 0.7rem 0.9rem; vertical-align: top; border-bottom: 1px solid #eee8de; }
  tr:last-child td { border-bottom: 0; }
  .col-status { width: 4.4rem; }
  .col-name { width: 30%; font-weight: 550; overflow-wrap: anywhere; }
  .col-duration { width: 5.4rem; white-space: nowrap; color: var(--muted); font-variant-numeric: tabular-nums; }
  .col-details { overflow-wrap: anywhere; min-width: 18rem; }
  .muted { color: var(--muted); }
  .small { font-size: 0.82rem; }
  pre.error { margin: 0 0 0.55rem; padding: 0.65rem 0.75rem; background: #2a1a17; color: #ffe9e4; border-radius: 8px; overflow: auto; max-height: 24rem; white-space: pre-wrap; word-break: break-word; font: 0.78rem/1.5 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
  .reason { margin-bottom: 0.2rem; }
  .artifacts { margin-top: 0.35rem; font-size: 0.82rem; }
  .shot { margin-top: 0.45rem; border: 1px solid var(--line); border-radius: 8px; background: #fff; }
  .shot summary { cursor: pointer; padding: 0.42rem 0.6rem; font-size: 0.82rem; font-weight: 600; }
  .shot summary .muted { font-weight: 400; }
  .shot img { display: block; max-width: 100%; height: auto; border-top: 1px solid var(--line); border-radius: 0 0 8px 8px; }
  .empty-filter { padding: 0.85rem 1rem; margin: 0; }
  footer { padding: 0 0 2.5rem; color: var(--muted); font-size: 0.8rem; }
  footer p { margin: 0.3rem 0; }
  @media (max-width: 760px) {
    .summary { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .search { margin-left: 0; flex-basis: 100%; }
    .suite-head { flex-direction: column; }
    .col-name { width: auto; }
  }
</style>
</head>
<body>
<a class="skip" href="#suites">Skip to suites</a>
<header class="top">
  <div class="wrap">
    <p class="eyebrow">SpaceCraft · E2E test report</p>
    <h1>${esc(modeTitle)} <span class="badge ${overallPassed ? "passed" : "failed"}">${overallLabel}</span></h1>
    <p class="header-meta">Generated ${esc(finishedAt)} · Started ${esc(startedAt)} · Total duration ${esc(formatDuration(durationMs))} · Mode <code>${esc(mode)}</code></p>
    <p class="targets">
      <span>Frontend <code>${esc(baseURL)}</code></span>
      <span>API <code>${esc(apiBaseURL)}</code></span>
    </p>
    <p class="header-meta">${esc(note)}</p>
  </div>
</header>
<main class="wrap">
  <section class="summary" aria-label="Result summary">
    <div class="card passed"><p class="label">Passed</p><p class="value">${totals.passed}</p></div>
    <div class="card failed"><p class="label">Failed</p><p class="value">${totals.failed}</p></div>
    <div class="card skipped"><p class="label">Skipped</p><p class="value">${totals.skipped}</p></div>
    <div class="card total"><p class="label">Total checks · ${suites.length} suite${suites.length === 1 ? "" : "s"}</p><p class="value">${totals.total}</p></div>
  </section>
  <div class="toolbar" role="group" aria-label="Filter checks">
    <button type="button" class="filter-btn active" data-filter="all" aria-pressed="true">All</button>
    <button type="button" class="filter-btn" data-filter="passed" aria-pressed="false">Passed</button>
    <button type="button" class="filter-btn" data-filter="failed" aria-pressed="false">Failed</button>
    <button type="button" class="filter-btn" data-filter="skipped" aria-pressed="false">Skipped</button>
    <input type="search" id="check-search" class="search" placeholder="Search checks…" aria-label="Search checks">
  </div>
  <section id="suites" aria-label="Suite results">
${suiteHtml}
  </section>
</main>
<footer class="wrap">
  <p>Failure screenshots are embedded in this HTML report so it can be opened offline. Playwright trace archives and full suite logs are linked next to it under <code>test-results/</code>.</p>
  <p>Inspect a trace with <code>npx playwright show-trace &lt;trace.zip&gt;</code> (or unzip it and open <code>trace.trace</code> / <code>trace.network</code>).</p>
</footer>
<script>
(function () {
  var buttons = Array.prototype.slice.call(document.querySelectorAll("[data-filter]"));
  var search = document.getElementById("check-search");
  function applyFilters() {
    var active = document.querySelector("[data-filter].active");
    var status = active ? active.getAttribute("data-filter") : "all";
    var query = (search && search.value ? search.value : "").trim().toLowerCase();
    var rows = document.querySelectorAll("[data-check-row]");
    for (var i = 0; i < rows.length; i += 1) {
      var row = rows[i];
      var statusMatch = status === "all" || row.getAttribute("data-status") === status;
      var textMatch = !query || (row.textContent || "").toLowerCase().indexOf(query) !== -1;
      row.hidden = !(statusMatch && textMatch);
    }
    var suites = document.querySelectorAll("[data-suite]");
    for (var j = 0; j < suites.length; j += 1) {
      var suite = suites[j];
      var visible = suite.querySelectorAll("[data-check-row]:not([hidden])").length;
      var empty = suite.querySelector("[data-empty-filter]");
      if (empty) empty.hidden = visible !== 0;
    }
  }
  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      buttons.forEach(function (other) {
        other.classList.remove("active");
        other.setAttribute("aria-pressed", "false");
      });
      button.classList.add("active");
      button.setAttribute("aria-pressed", "true");
      applyFilters();
    });
  });
  if (search) search.addEventListener("input", applyFilters);
})();
</script>
</body>
</html>
`;
}

async function main() {
  let options;
  try {
    options = parseArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`Error: ${error.message}\n`);
    printHelp();
    process.exit(2);
  }

  const { mode, onlyList } = options;
  const allSuites = mode === "production" ? PRODUCTION_SUITES : LOCAL_SUITES;
  let suitesToRun = allSuites;
  if (onlyList.length) {
    const known = new Set(allSuites.map((suite) => suite.id));
    const unknown = onlyList.filter((id) => !known.has(id));
    if (unknown.length) {
      console.error(
        `Error: unknown suite id(s) for ${mode} mode: ${unknown.join(", ")}\n` +
          `Available: ${[...known].join(", ")}`,
      );
      process.exit(2);
    }
    const wanted = new Set(onlyList);
    suitesToRun = allSuites.filter((suite) => wanted.has(suite.id));
  }

  const baseURL = (
    process.env.E2E_BASE_URL ||
    (mode === "production" ? PROD_FRONTEND_DEFAULT : LOCAL_FRONTEND_DEFAULT)
  ).replace(/\/+$/, "");
  const apiBaseURL = (
    process.env.API_BASE_URL ||
    (mode === "production" ? PROD_API_DEFAULT : LOCAL_API_DEFAULT)
  ).replace(/\/+$/, "");
  const suiteTimeoutOverride = Number(process.env.E2E_SUITE_TIMEOUT_MS) || 0;
  const fullRun = !onlyList.length;

  console.log("SpaceCraft E2E runner");
  console.log(`  mode:     ${mode}`);
  console.log(`  frontend: ${baseURL}`);
  console.log(`  api:      ${apiBaseURL}`);
  console.log(
    `  suites:   ${suitesToRun.map((suite) => suite.id).join(", ")}${fullRun ? "" : " (filtered)"}`,
  );

  if (mode === "local") {
    console.log("  preflight: checking local API health and frontend…");
    const problems = await checkLocalPreflight(baseURL, apiBaseURL);
    if (problems) {
      console.error("\nLocal servers are not ready:");
      for (const problem of problems) {
        console.error(`  - ${problem.label} (${problem.url}): ${problem.problem}`);
      }
      console.error(
        "\nStart MongoDB, the backend (cd backend && npm run dev) and the frontend (cd frontend && npm run dev), then re-run: node tests/run-e2e.cjs",
      );
      process.exit(2);
    }
    console.log("  preflight: ok");
  }

  await cleanOutputs({ mode, suites: suitesToRun, fullRun });

  const runStartedAt = new Date();
  const runStartedMs = Date.now();
  const childEnv = {
    ...process.env,
    E2E_BASE_URL: baseURL,
    API_BASE_URL: apiBaseURL,
    E2E_ARTIFACT_ROOT: ARTIFACT_ROOT,
    FORCE_COLOR: "0",
  };
  // The runner always executes every check of the selected suites; direct
  // spec runs can still use E2E_CHECK for a single-check loop.
  delete childEnv.E2E_CHECK;

  const results = [];
  const logsDir = path.join(ARTIFACT_ROOT, "logs");

  for (let index = 0; index < suitesToRun.length; index += 1) {
    const suite = suitesToRun[index];
    const logFile = path.join(logsDir, `${suite.id}.log`);
    const logRel = relativeToRoot(logFile);
    const timeoutMs = suiteTimeoutOverride || suite.timeoutMs || 600000;
    console.log(`\n${"=".repeat(78)}`);
    console.log(`[${index + 1}/${suitesToRun.length}] ${suite.id} — ${suite.description}`);
    console.log(`      timeout ${Math.round(timeoutMs / 1000)}s · log ${logRel}`);
    console.log("=".repeat(78));

    const run = await runSuiteProcess(suite, { env: childEnv, logFile, timeoutMs });
    const normalized =
      suite.kind === "legacy"
        ? normalizeLegacySuite(suite, run, logRel)
        : normalizeStructuredSuite(suite, run, logRel);
    results.push(normalized);

    const counts = normalized.counts;
    const outcomeLine = `-> ${normalized.status.toUpperCase()} ${suite.id}: ${counts.passed} passed, ${counts.failed} failed, ${counts.skipped} skipped, total ${counts.total} (${formatDuration(normalized.durationMs)})`;
    if (normalized.status === "failed") console.error(outcomeLine);
    else console.log(outcomeLine);
  }

  const finishedAtDate = new Date();
  const runDurationMs = Date.now() - runStartedMs;
  const startedAt = runStartedAt.toISOString();
  const finishedAt = finishedAtDate.toISOString();
  const totals = results.reduce(
    (accumulator, suite) => {
      accumulator.passed += suite.counts.passed;
      accumulator.failed += suite.counts.failed;
      accumulator.skipped += suite.counts.skipped;
      accumulator.total += suite.counts.total;
      return accumulator;
    },
    { passed: 0, failed: 0, skipped: 0, total: 0 },
  );
  const overallStatus = totals.failed > 0 ? "failed" : "passed";

  ensureDir(REPORT_DIR);
  const html = buildReportHtml({
    mode,
    baseURL,
    apiBaseURL,
    startedAt,
    finishedAt,
    durationMs: runDurationMs,
    suites: results,
  });
  await fsp.writeFile(REPORT_FILE, html, "utf8");
  await fsp.writeFile(
    RESULTS_JSON,
    JSON.stringify(
      {
        mode,
        status: overallStatus,
        baseURL,
        apiBaseURL,
        startedAt,
        finishedAt,
        durationMs: runDurationMs,
        totals,
        suites: results,
      },
      null,
      2,
    ),
    "utf8",
  );

  console.log(`\n${"=".repeat(78)}`);
  console.log(`E2E SUMMARY (${mode})`);
  const idWidth = Math.max(...results.map((suite) => suite.id.length), 10);
  for (const suite of results) {
    const counts = suite.counts;
    console.log(
      `  ${pad(suite.id, idWidth)}  ${pad(suite.status.toUpperCase(), 7)}  ` +
        `${pad(`${counts.passed} passed`, 10)} ${pad(`${counts.failed} failed`, 9)} ${pad(`${counts.skipped} skipped`, 10)} ` +
        `${formatDuration(suite.durationMs)}`,
    );
  }
  console.log(
    `  ${pad("TOTAL", idWidth)}  ${pad(overallStatus.toUpperCase(), 7)}  ` +
      `${pad(`${totals.passed} passed`, 10)} ${pad(`${totals.failed} failed`, 9)} ${pad(`${totals.skipped} skipped`, 10)} ` +
      `${formatDuration(runDurationMs)}`,
  );
  console.log(`  Report: ${relativeToRoot(REPORT_FILE)}`);
  console.log(`  Logs:   ${relativeToRoot(logsDir)}/`);
  console.log(`  Traces: ${relativeToRoot(path.join(ARTIFACT_ROOT, "traces"))}/`);
  console.log("=".repeat(78));

  process.exitCode = overallStatus === "failed" ? 1 : 0;
}

main().catch((error) => {
  console.error(`[runner] fatal error: ${error?.stack || error}`);
  process.exit(2);
});
