import {
  CSRF_COOKIE,
  CSRF_HEADER,
  createCsrfToken,
  isValidCsrfToken,
  setCsrfCookie,
  tokensMatch,
} from "../utils/authTokens.js";

export function issueCsrfToken(req, res) {
  const existing = req.cookies?.[CSRF_COOKIE];
  const token = isValidCsrfToken(existing) ? existing : createCsrfToken();

  setCsrfCookie(res, token);
  res.set("Cache-Control", "no-store");
  return res.json({ csrfToken: token });
}

export function verifyCsrfToken(req, res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE];
  const headerToken = req.get(CSRF_HEADER);

  if (
    !isValidCsrfToken(cookieToken) ||
    !isValidCsrfToken(headerToken) ||
    !tokensMatch(cookieToken, headerToken)
  ) {
    return res.status(403).json({
      status: "error",
      code: "CSRF_INVALID",
      message: "We couldn't verify that request. Please refresh the page and try again.",
    });
  }

  return next();
}
