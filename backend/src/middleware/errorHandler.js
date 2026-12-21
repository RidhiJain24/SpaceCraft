export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  let statusCode = Number.isInteger(error.status)
    ? error.status
    : Number.isInteger(error.statusCode)
      ? error.statusCode
      : 500;
  let message = error.message || "Request failed";

  if (error?.code === 11000) {
    statusCode = 409;
    message = "That value is already in use.";
  } else if (error?.name === "ValidationError") {
    statusCode = 400;
    message = "Please review the submitted information.";
  } else if (error?.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Invalid JSON payload";
  } else if (error?.type === "entity.too.large") {
    statusCode = 413;
    message = "Request payload is too large";
  }

  const isServerError = statusCode >= 500;
  const isExposed = error?.expose === true;

  if (isServerError) {
    console.error("[error]", error);
    if (!isExposed) message = "Internal server error";
  }

  const code =
    typeof error?.code === "string" && !/^\d+$/.test(error.code)
      ? error.code
      : undefined;
  const errors =
    statusCode < 500 && error?.errors && typeof error.errors === "object"
      ? error.errors
      : undefined;

  return res.status(statusCode).json({
    status: "error",
    ...(code ? { code } : {}),
    message,
    ...(errors ? { errors } : {}),
  });
}
