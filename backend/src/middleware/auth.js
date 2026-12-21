import { User } from "../models/User.js";
import {
  SESSION_COOKIE,
  clearSessionCookie,
  verifySessionToken,
} from "../utils/authTokens.js";

export async function requireAuth(req, res, next) {
  const token = req.cookies?.[SESSION_COOKIE];

  if (!token) {
    return res.status(401).json({
      status: "error",
      code: "UNAUTHENTICATED",
      message: "Please log in to continue.",
    });
  }

  let payload;
  try {
    payload = verifySessionToken(token);
  } catch {
    clearSessionCookie(res);
    return res.status(401).json({
      status: "error",
      code: "SESSION_INVALID",
      message: "Your session has expired. Please log in again.",
    });
  }

  let user;
  try {
    user = await User.findById(payload.sub).select("-password");
  } catch (error) {
    if (error?.name === "CastError") {
      clearSessionCookie(res);
      return res.status(401).json({
        status: "error",
        code: "SESSION_INVALID",
        message: "Your session has expired. Please log in again.",
      });
    }
    throw error;
  }

  if (!user) {
    clearSessionCookie(res);
    return res.status(401).json({
      status: "error",
      code: "SESSION_INVALID",
      message: "Your session has expired. Please log in again.",
    });
  }

  req.user = user;
  return next();
}
