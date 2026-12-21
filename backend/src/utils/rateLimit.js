const DEFAULT_MAX_BUCKETS = 5000;

/**
 * Small in-memory fixed-window limiter for collaboration endpoints.
 * Suitable for a single API process; swap for a shared store when scaling out.
 */
export function createRateLimiter({
  windowMs,
  max,
  keyPrefix = "limit",
  keyGenerator = (req) => String(req.user?._id ?? req.ip ?? "anonymous"),
  code = "RATE_LIMITED",
  message = "Too many requests. Please wait a little before trying again.",
  maxBuckets = DEFAULT_MAX_BUCKETS,
}) {
  const buckets = new Map();

  function sweep(now) {
    if (buckets.size < maxBuckets) return;
    for (const [key, bucket] of buckets) {
      if (bucket.resetAt <= now) buckets.delete(key);
    }
    // If the window is saturated by active buckets, drop the oldest entry so
    // memory stays bounded. The oldest key is simply the first inserted.
    if (buckets.size >= maxBuckets) {
      const oldest = buckets.keys().next().value;
      if (oldest !== undefined) buckets.delete(oldest);
    }
  }

  return function rateLimit(req, res, next) {
    const now = Date.now();
    const key = `${keyPrefix}:${keyGenerator(req)}`;
    let bucket = buckets.get(key);

    if (!bucket || bucket.resetAt <= now) {
      sweep(now);
      bucket = { count: 0, resetAt: now + windowMs };
      buckets.set(key, bucket);
    }

    if (bucket.count >= max) {
      const retryAfterSeconds = Math.max(1, Math.ceil((bucket.resetAt - now) / 1000));
      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        status: "error",
        code,
        message,
        retryAfterSeconds,
      });
    }

    bucket.count += 1;
    return next();
  };
}
