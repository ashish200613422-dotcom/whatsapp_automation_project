const MAX_TRACKED_KEYS = 20_000;

export const createRateLimiter = ({ windowMs, maxRequests, now = Date.now }) => {
  if (!Number.isInteger(windowMs) || windowMs < 1 || !Number.isInteger(maxRequests) || maxRequests < 1) {
    throw new TypeError("Rate limiter windowMs and maxRequests must be positive integers");
  }

  const buckets = new Map();
  return (req, res, next) => {
    const timestamp = now();
    const key = String(req.ip || req.socket?.remoteAddress || "unknown");
    let bucket = buckets.get(key);
    if (!bucket || bucket.resetAt <= timestamp) bucket = { count: 0, resetAt: timestamp + windowMs };
    bucket.count += 1;
    buckets.set(key, bucket);

    if (buckets.size > MAX_TRACKED_KEYS) {
      for (const [bucketKey, item] of buckets) {
        if (item.resetAt <= timestamp || buckets.size > MAX_TRACKED_KEYS) buckets.delete(bucketKey);
      }
    }

    res.setHeader("RateLimit-Limit", String(maxRequests));
    res.setHeader("RateLimit-Remaining", String(Math.max(0, maxRequests - bucket.count)));
    res.setHeader("RateLimit-Reset", String(Math.ceil(bucket.resetAt / 1000)));
    if (bucket.count > maxRequests) {
      res.setHeader("Retry-After", String(Math.max(1, Math.ceil((bucket.resetAt - timestamp) / 1000))));
      return res.status(429).json({ success: false, message: "Too many authentication attempts. Try again later." });
    }
    return next();
  };
};

const positiveInteger = (value, fallback) => {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : fallback;
};

const windowMs = positiveInteger(process.env.AUTH_RATE_LIMIT_WINDOW_MS, 15 * 60 * 1000);

export const loginRateLimiter = createRateLimiter({
  windowMs,
  maxRequests: positiveInteger(process.env.AUTH_LOGIN_RATE_LIMIT_MAX, 10),
});

export const registrationRateLimiter = createRateLimiter({
  windowMs: positiveInteger(process.env.AUTH_REGISTRATION_RATE_LIMIT_WINDOW_MS, 60 * 60 * 1000),
  maxRequests: positiveInteger(process.env.AUTH_REGISTRATION_RATE_LIMIT_MAX, 5),
});
