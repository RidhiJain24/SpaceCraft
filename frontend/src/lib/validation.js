const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

function collapseWhitespace(value) {
  return value.trim().replace(/\s+/g, " ");
}

export function validateName(value) {
  const name = collapseWhitespace(value);
  if (!name) return "Full name is required.";
  if (name.length < 2 || name.length > 80) {
    return "Full name must be between 2 and 80 characters.";
  }
  if (CONTROL_CHARS.test(name)) return "Full name contains invalid characters.";
  return null;
}

export function validateEmail(value) {
  const email = value.trim().toLowerCase();
  if (!email) return "Email is required.";
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return "Enter a valid email address.";
  }
  if (CONTROL_CHARS.test(email)) return "Enter a valid email address.";
  return null;
}

export function validateNewPassword(value) {
  if (!value) return "Password is required.";
  if (new TextEncoder().encode(value).length > 72) {
    return "Password must be 72 characters or fewer.";
  }
  if (value.length < 8) return "Password must be at least 8 characters.";
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return "Password must include at least one letter and one number.";
  }
  return null;
}

export function validateRegisterForm(values) {
  const errors = {};

  const nameError = validateName(values.name);
  const emailError = validateEmail(values.email);
  const passwordError = validateNewPassword(values.password);

  if (nameError) errors.name = nameError;
  if (emailError) errors.email = emailError;
  if (passwordError) errors.password = passwordError;

  if (!values.confirmPassword) {
    errors.confirmPassword = "Please confirm your password.";
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return errors;
}

export function validateLoginForm(values) {
  const errors = {};

  const emailError = validateEmail(values.email);
  if (emailError) errors.email = emailError;
  if (!values.password) errors.password = "Password is required.";

  return errors;
}

export function validateDesignName(value) {
  const name = collapseWhitespace(value);
  if (!name) return "Design name is required.";
  if (name.length > 80) return "Design name must be 80 characters or fewer.";
  if (CONTROL_CHARS.test(name)) return "Design name contains invalid characters.";
  return null;
}

export function normalizedName(value) {
  return collapseWhitespace(value);
}

export function normalizedEmail(value) {
  return value.trim().toLowerCase();
}
