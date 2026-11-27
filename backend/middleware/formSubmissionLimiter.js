const WINDOW_MS = 60_000;
const MAX_REQUESTS = 20;
const buckets = new Map();

export const formSubmissionLimiter = (req, res, next) => {
  const now = Date.now();
  const key = `${req.ip}:${req.params.slug}`;
  let bucket = buckets.get(key);
  if (!bucket || bucket.expiresAt <= now) bucket = { count: 0, expiresAt: now + WINDOW_MS };
  bucket.count += 1;
  buckets.set(key, bucket);
  if (buckets.size > 10_000) {
    for (const [bucketKey, value] of buckets) if (value.expiresAt <= now) buckets.delete(bucketKey);
  }
  if (bucket.count > MAX_REQUESTS) return res.status(429).json({ success: false, message: "Too many submissions. Try again shortly." });
  return next();
};
