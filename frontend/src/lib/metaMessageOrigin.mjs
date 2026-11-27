const META_EMBEDDED_SIGNUP_ORIGINS = new Set([
  "https://www.facebook.com",
  "https://web.facebook.com",
]);

export const isMetaEmbeddedSignupOrigin = (origin) =>
  META_EMBEDDED_SIGNUP_ORIGINS.has(origin);
