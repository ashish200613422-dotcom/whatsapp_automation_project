const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const EXEMPT_PATHS = [
  /^\/api\/whatsapp\/webhook(?:\/|$)/,
  /^\/api\/ads\/webhook(?:\/|$)/,
  /^\/api\/payments\/razorpay\/webhook(?:\/|$)/,
  /^\/api\/integrations\/shopify\/webhooks(?:\/|$)/,
  /^\/api\/integrations\/v1\/(?:events\/commerce|events\/campaign-conversion)(?:\/|$)/,
];

export const createOriginProtection = ({ frontendUrl, frontendUrls }) => {
  const allowedOrigins = new Set((frontendUrls?.length ? frontendUrls : [frontendUrl]).map((value) => {
    try { return new URL(value).origin; } catch { throw new Error("FRONTEND_URL must contain absolute origins to configure origin protection"); }
  }));

  return (req, res, next) => {
    if (!UNSAFE_METHODS.has(req.method) || EXEMPT_PATHS.some((path) => path.test(req.path))) return next();

    const requestOrigin = req.get("Origin");
    let normalizedOrigin;
    try {
      normalizedOrigin = requestOrigin ? new URL(requestOrigin).origin : "";
    } catch {
      normalizedOrigin = "";
    }

    // Cross-site requests are accepted only from the exact configured origin
    // allow-list; this is the CSRF boundary when SameSite=None cookies are used.
    if (!normalizedOrigin || !allowedOrigins.has(normalizedOrigin)) {
      return res.status(403).json({
        success: false,
        message: "Request origin is not allowed",
        requestId: req.requestId,
      });
    }
    return next();
  };
};
