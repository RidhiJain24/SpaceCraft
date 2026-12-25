import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const NODE_ENVS = ["development", "production", "test"];
const LOOPBACK_HTTP_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);
const DEFAULT_FRONTEND_DIST_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../../frontend/dist",
);
const SAME_SITE_VALUES = ["lax", "strict", "none"];
const PLACEHOLDER_SECRET_PATTERN =
  /(replace[-_ ]?with|change[-_ ]?me|your[-_ ]?(?:jwt[-_ ]?)?secret|example[-_ ]?secret)/i;

function parsePort(value, fallback) {
  if (value === undefined || value === "") return fallback;
  const port = Number(value);
  if (!Number.isInteger(port) || port <= 0 || port >= 65536) {
    throw new Error("PORT must be an integer between 1 and 65535.");
  }
  return port;
}

function parseStrictBoolean(name, value, fallback) {
  if (value === undefined || value === "") return fallback;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes"].includes(normalized)) return true;
  if (["false", "0", "no"].includes(normalized)) return false;
  throw new Error(`${name} must be true or false.`);
}

function parsePositiveNumber(value, fallback) {
  const number = Number(value);
  return Number.isFinite(number) && number > 0 ? number : fallback;
}

function parseNonNegativeInteger(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number >= 0 ? number : fallback;
}

function parsePositiveInteger(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function parseNodeEnv(value) {
  const normalized = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!normalized) return "development";
  if (!NODE_ENVS.includes(normalized)) {
    throw new Error(`NODE_ENV must be one of: ${NODE_ENVS.join(", ")}.`);
  }
  return normalized;
}

function parseSameSite(value, { isProduction }) {
  const normalized =
    typeof value === "string" && value.trim()
      ? value.trim().toLowerCase()
      : isProduction
        ? "none"
        : "lax";
  if (!SAME_SITE_VALUES.includes(normalized)) {
    throw new Error(`COOKIE_SAMESITE must be one of: ${SAME_SITE_VALUES.join(", ")}.`);
  }
  if (isProduction && normalized !== "none") {
    throw new Error(
      'COOKIE_SAMESITE must be "none" when NODE_ENV=production so cross-site HTTPS CSRF and session cookies are sent.',
    );
  }
  return normalized;
}

function parseTrustProxy(value) {
  const normalized = optionalString(value).toLowerCase();
  if (!normalized || normalized === "false" || normalized === "0") return false;
  if (!/^[1-9]\d*$/.test(normalized)) {
    throw new Error(
      "TRUST_PROXY must be false or a positive integer number of reverse-proxy hops (for example 1).",
    );
  }
  const hops = Number(normalized);
  if (!Number.isSafeInteger(hops) || hops > 20) {
    throw new Error("TRUST_PROXY must be false or an integer between 1 and 20.");
  }
  return hops;
}

function parseMongoUri(value, { isProduction }) {
  const raw = optionalString(value);
  if (!raw) {
    if (isProduction) {
      throw new Error("MONGODB_URI must be set when NODE_ENV=production.");
    }
    return "mongodb://127.0.0.1:27017/spacecraft";
  }
  if (!/^mongodb(?:\+srv)?:\/\/[^\s]+$/.test(raw)) {
    throw new Error("MONGODB_URI must start with mongodb:// or mongodb+srv://.");
  }
  return raw;
}

function parseClientOrigin(value, { isProduction }) {
  const raw = optionalString(value);
  if (!raw) {
    if (isProduction) {
      throw new Error(
        "CLIENT_ORIGIN must be set to the public frontend origin (https://...) when NODE_ENV=production.",
      );
    }
    return "http://localhost:5173";
  }

  let parsed;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(
      "CLIENT_ORIGIN must be a valid URL origin (for example https://app.example.com).",
    );
  }
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("CLIENT_ORIGIN must use http:// or https://.");
  }
  if (
    parsed.username ||
    parsed.password ||
    parsed.pathname !== "/" ||
    parsed.search ||
    parsed.hash
  ) {
    throw new Error(
      "CLIENT_ORIGIN must contain only the scheme, host, and optional port (no path, query, fragment, or credentials).",
    );
  }
  const isLoopbackHttp =
    parsed.protocol === "http:" && LOOPBACK_HTTP_HOSTS.has(parsed.hostname);
  if (isProduction && parsed.protocol !== "https:" && !isLoopbackHttp) {
    throw new Error(
      "CLIENT_ORIGIN must use https:// when NODE_ENV=production (http://localhost is allowed for local verification).",
    );
  }
  return parsed.origin;
}

function parseStorageDriver(value) {
  const normalized = String(value ?? "local").trim().toLowerCase();
  if (!["local", "s3"].includes(normalized)) {
    throw new Error('MODEL_STORAGE_DRIVER must be either "local" or "s3".');
  }
  return normalized;
}

function parseS3Config(config, driver) {
  if (driver === "s3") {
    if (!config.bucket || !config.region) {
      throw new Error(
        "MODEL_STORAGE_DRIVER=s3 requires MODEL_S3_BUCKET and MODEL_S3_REGION to be configured.",
      );
    }
    if (
      (config.accessKeyId && !config.secretAccessKey) ||
      (!config.accessKeyId && config.secretAccessKey)
    ) {
      throw new Error(
        "MODEL_S3_ACCESS_KEY_ID and MODEL_S3_SECRET_ACCESS_KEY must be set together, or both omitted to use the default AWS credential chain.",
      );
    }
  }

  if (config.endpoint) {
    let parsed;
    try {
      parsed = new URL(config.endpoint);
    } catch {
      throw new Error("MODEL_S3_ENDPOINT must be a valid http(s) URL when set.");
    }
    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("MODEL_S3_ENDPOINT must use http:// or https:// when set.");
    }
  }
}

function optionalString(value) {
  const normalized = typeof value === "string" ? value.trim() : "";
  return normalized || "";
}

function parseFrontendDistDir(value, { serveFrontend }) {
  const configured = optionalString(value);
  const resolved = configured
    ? path.resolve(process.cwd(), configured)
    : DEFAULT_FRONTEND_DIST_DIR;
  if (serveFrontend) {
    const indexFile = path.join(resolved, "index.html");
    if (!fs.existsSync(indexFile)) {
      throw new Error(
        `SERVE_FRONTEND requires a built frontend at ${resolved} (missing index.html). Run "npm run build" in frontend/ or set FRONTEND_DIST_DIR.`,
      );
    }
  }
  return resolved;
}

const nodeEnv = parseNodeEnv(process.env.NODE_ENV);
const isProduction = nodeEnv === "production";

const jwtSecret = process.env.JWT_SECRET?.trim();
if (!jwtSecret || jwtSecret.length < 32) {
  throw new Error(
    "JWT_SECRET must be set in the environment and must be at least 32 characters long.",
  );
}
if (PLACEHOLDER_SECRET_PATTERN.test(jwtSecret)) {
  throw new Error(
    "JWT_SECRET must be replaced with a unique random value, not a placeholder.",
  );
}

const cookieSameSite = parseSameSite(process.env.COOKIE_SAMESITE, { isProduction });
const configuredCookieSecure = parseStrictBoolean(
  "COOKIE_SECURE",
  process.env.COOKIE_SECURE,
  isProduction,
);
if (isProduction && configuredCookieSecure === false) {
  throw new Error(
    "COOKIE_SECURE cannot be false when NODE_ENV=production; HTTPS cookies are required.",
  );
}
const cookieSecure = configuredCookieSecure || cookieSameSite === "none";

const mongodbUri = parseMongoUri(process.env.MONGODB_URI, { isProduction });
const clientOrigin = parseClientOrigin(process.env.CLIENT_ORIGIN, { isProduction });
const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
const serveFrontend = parseStrictBoolean(
  "SERVE_FRONTEND",
  process.env.SERVE_FRONTEND,
  false,
);
const frontendDistDir = parseFrontendDistDir(process.env.FRONTEND_DIST_DIR, {
  serveFrontend,
});

const modelStorageDriver = parseStorageDriver(process.env.MODEL_STORAGE_DRIVER);
const modelUploadMaxMb = parsePositiveNumber(process.env.MODEL_UPLOAD_MAX_MB, 25);
const modelStorageQuotaMb = parsePositiveNumber(process.env.MODEL_STORAGE_QUOTA_MB, 100);
const invitationTtlHours = Math.min(
  720,
  Math.max(1, parsePositiveInteger(process.env.INVITATION_TTL_HOURS, 168)),
);
const invitationRateLimitPerHour = Math.min(
  500,
  Math.max(1, parsePositiveInteger(process.env.INVITATION_RATE_LIMIT_PER_HOUR, 30)),
);
const versionAutoRetentionMax = Math.min(
  100,
  Math.max(1, parsePositiveInteger(process.env.VERSION_AUTO_RETENTION_MAX, 20)),
);
const versionRetentionMax = Math.max(
  versionAutoRetentionMax,
  Math.min(500, parsePositiveInteger(process.env.VERSION_RETENTION_MAX, 50)),
);

const modelS3Endpoint = optionalString(process.env.MODEL_S3_ENDPOINT);
const modelStorageS3 = Object.freeze({
  bucket: optionalString(process.env.MODEL_S3_BUCKET),
  region: optionalString(process.env.MODEL_S3_REGION),
  endpoint: modelS3Endpoint,
  prefix: optionalString(process.env.MODEL_S3_PREFIX),
  forcePathStyle: parseStrictBoolean(
    "MODEL_S3_FORCE_PATH_STYLE",
    process.env.MODEL_S3_FORCE_PATH_STYLE,
    Boolean(modelS3Endpoint),
  ),
  accessKeyId: optionalString(process.env.MODEL_S3_ACCESS_KEY_ID),
  secretAccessKey: optionalString(process.env.MODEL_S3_SECRET_ACCESS_KEY),
});

parseS3Config(modelStorageS3, modelStorageDriver);

export const env = Object.freeze({
  nodeEnv,
  isProduction,
  port: parsePort(process.env.PORT, 5000),
  mongodbUri,
  clientOrigin,
  trustProxy,
  serveFrontend,
  frontendDistDir,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN?.trim() || "7d",
  cookieSameSite,
  cookieSecure,
  modelUploadMaxBytes: Math.round(modelUploadMaxMb * 1024 * 1024),
  modelMaxPerUser: parseNonNegativeInteger(process.env.MODEL_MAX_PER_USER, 20),
  modelStorageQuotaBytes: Math.round(modelStorageQuotaMb * 1024 * 1024),
  modelStorageDriver,
  modelStorageLocalDir: optionalString(process.env.MODEL_STORAGE_LOCAL_DIR),
  invitationTtlHours,
  invitationRateLimitPerHour,
  versionAutoRetentionMax,
  versionRetentionMax,
  modelStorageS3,
});
