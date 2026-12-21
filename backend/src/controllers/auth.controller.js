import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { User, serializeUser } from "../models/User.js";
import {
  clearCsrfCookie,
  clearSessionCookie,
  setSessionCookie,
  signSessionToken,
} from "../utils/authTokens.js";
import {
  validateLogin,
  validateRegistration,
} from "../utils/validators.js";

const BCRYPT_ROUNDS = 12;
let dummyHashPromise = null;

function getDummyHash() {
  if (!dummyHashPromise) {
    dummyHashPromise = bcrypt.hash(crypto.randomBytes(24).toString("hex"), BCRYPT_ROUNDS);
  }
  return dummyHashPromise;
}

export async function register(req, res) {
  res.set("Cache-Control", "no-store");

  const { values, errors } = validateRegistration(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      status: "error",
      code: "VALIDATION_ERROR",
      message: "Please review the highlighted fields.",
      errors,
    });
  }

  const existingUser = await User.exists({ email: values.email });
  if (existingUser) {
    return res.status(409).json({
      status: "error",
      code: "EMAIL_IN_USE",
      message: "An account with this email already exists.",
      errors: { email: "An account with this email already exists." },
    });
  }

  const passwordHash = await bcrypt.hash(values.password, BCRYPT_ROUNDS);

  let user;
  try {
    user = await User.create({
      name: values.name,
      email: values.email,
      password: passwordHash,
    });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({
        status: "error",
        code: "EMAIL_IN_USE",
        message: "An account with this email already exists.",
        errors: { email: "An account with this email already exists." },
      });
    }
    throw error;
  }

  const token = signSessionToken(user._id);
  setSessionCookie(res, token);

  return res.status(201).json({
    status: "ok",
    message: "Your SpaceCraft account is ready.",
    user: serializeUser(user),
  });
}

export async function login(req, res) {
  res.set("Cache-Control", "no-store");

  const { values, errors } = validateLogin(req.body);
  if (Object.keys(errors).length > 0) {
    return res.status(400).json({
      status: "error",
      code: "VALIDATION_ERROR",
      message: "Please review the highlighted fields.",
      errors,
    });
  }

  const user = await User.findOne({ email: values.email }).select("+password");
  const passwordMatches = user
    ? await bcrypt.compare(values.password, user.password)
    : await bcrypt.compare(values.password, await getDummyHash());

  if (!user || !passwordMatches) {
    return res.status(401).json({
      status: "error",
      code: "INVALID_CREDENTIALS",
      message: "Email or password is incorrect.",
    });
  }

  const token = signSessionToken(user._id);
  setSessionCookie(res, token);

  return res.status(200).json({
    status: "ok",
    message: "Welcome back.",
    user: serializeUser(user),
  });
}

export function getMe(req, res) {
  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    status: "ok",
    user: serializeUser(req.user),
  });
}

export function logout(req, res) {
  clearSessionCookie(res);
  clearCsrfCookie(res);
  res.set("Cache-Control", "no-store");

  return res.status(200).json({
    status: "ok",
    message: "You have been logged out.",
  });
}
