const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

function trimmedString(value) {
  return typeof value === "string" ? value.trim() : "";
}

export function normalizeName(value) {
  return trimmedString(value).replace(/\s+/g, " ");
}

export function normalizeEmail(value) {
  return trimmedString(value).toLowerCase();
}

export function normalizeDesignName(value) {
  return trimmedString(value).replace(/\s+/g, " ");
}

function validateName(value) {
  if (!value) return "Full name is required.";
  if (value.length < 2 || value.length > 80) {
    return "Full name must be between 2 and 80 characters.";
  }
  if (CONTROL_CHARS.test(value)) return "Full name contains invalid characters.";
  return null;
}

function validateEmail(value) {
  if (!value) return "Email is required.";
  if (value.length > 254 || !EMAIL_PATTERN.test(value)) {
    return "Enter a valid email address.";
  }
  if (CONTROL_CHARS.test(value)) return "Enter a valid email address.";
  return null;
}

function validateNewPassword(value) {
  if (!value) return "Password is required.";
  if (Buffer.byteLength(value, "utf8") > 72) {
    return "Password must be 72 characters or fewer.";
  }
  if (value.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}

export function validateRegistration(body = {}) {
  const name = normalizeName(body.name);
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  const errors = {};
  const nameError = validateName(name);
  const emailError = validateEmail(email);
  const passwordError = validateNewPassword(password);

  if (nameError) errors.name = nameError;
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  return { values: { name, email, password }, errors };
}

export function validateLogin(body = {}) {
  const email = normalizeEmail(body.email);
  const password = typeof body.password === "string" ? body.password : "";

  const errors = {};
  const emailError = validateEmail(email);
  if (emailError) errors.email = emailError;
  if (!password) errors.password = "Password is required.";

  return { values: { email, password }, errors };
}

export function validateDesignInput(body = {}) {
  const name = normalizeDesignName(body.name);
  const errors = {};

  if (!name) {
    errors.name = "Design name is required.";
  } else if (name.length > 80) {
    errors.name = "Design name must be 80 characters or fewer.";
  } else if (CONTROL_CHARS.test(name)) {
    errors.name = "Design name contains invalid characters.";
  }

  return { values: { name }, errors };
}
