import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";

export const SESSION_COOKIE = "spacecraft_session";
export const SESSION_HINT_COOKIE = "spacecraft_studio_hint";
export const CSRF_COOKIE = "spacecraft_csrf";
export const CSRF_HEADER = "x-csrf-token";

const TOKEN_ISSUER = "spacecraft-api";
const TOKEN_AUDIENCE = "spacecraft-web";
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

function baseCookieOptions() {
  return {
    secure: env.cookieSecure,
    sameSite: env.cookieSameSite,
    path: "/",
  };
}

export function signSessionToken(userId) {
  return jwt.sign({}, env.jwtSecret, {
    subject: String(userId),
    expiresIn: env.jwtExpiresIn,
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
    algorithm: "HS256",
  });
}

export function verifySessionToken(token) {
  return jwt.verify(token, env.jwtSecret, {
    algorithms: ["HS256"],
    issuer: TOKEN_ISSUER,
    audience: TOKEN_AUDIENCE,
  });
}

export function setSessionCookie(res, token) {
  const decoded = jwt.decode(token);
  const maxAge = decoded?.exp
    ? Math.max(0, decoded.exp * 1000 - Date.now())
    : SEVEN_DAYS_MS;

  res.cookie(SESSION_COOKIE, token, {
    ...baseCookieOptions(),
    httpOnly: true,
    maxAge,
  });
  res.cookie(SESSION_HINT_COOKIE, "1", {
    ...baseCookieOptions(),
    httpOnly: false,
    maxAge,
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(SESSION_COOKIE, {
    ...baseCookieOptions(),
    httpOnly: true,
  });
  res.clearCookie(SESSION_HINT_COOKIE, {
    ...baseCookieOptions(),
    httpOnly: false,
  });
}

export function createCsrfToken() {
  return crypto.randomBytes(32).toString("hex");
}

export function isValidCsrfToken(value) {
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value);
}

export function setCsrfCookie(res, token) {
  res.cookie(CSRF_COOKIE, token, {
    ...baseCookieOptions(),
    httpOnly: false,
    maxAge: SEVEN_DAYS_MS,
  });
}

export function clearCsrfCookie(res) {
  res.clearCookie(CSRF_COOKIE, {
    ...baseCookieOptions(),
    httpOnly: false,
  });
}

export function tokensMatch(first, second) {
  if (typeof first !== "string" || typeof second !== "string") return false;

  const firstBuffer = Buffer.from(first);
  const secondBuffer = Buffer.from(second);

  return (
    firstBuffer.length === secondBuffer.length &&
    crypto.timingSafeEqual(firstBuffer, secondBuffer)
  );
}
