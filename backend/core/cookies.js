import config from "./config.js";

export const accessCookieOptions = {
  httpOnly: true,
  secure: config.cookieSecure,
  sameSite: config.cookieSameSite,
  path: "/",
  maxAge: 24 * 60 * 60 * 1000,
};

export const clearAccessCookieOptions = {
  httpOnly: true,
  secure: config.cookieSecure,
  sameSite: config.cookieSameSite,
  path: "/",
};
