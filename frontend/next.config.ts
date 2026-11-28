import type { NextConfig } from "next";

const backendInternalUrl = (process.env.BACKEND_INTERNAL_URL || "http://127.0.0.1:5000").replace(/\/+$/, "");

const nextConfig: NextConfig = {
  /* config options here */
  allowedDevOrigins: (process.env.NEXT_ALLOWED_DEV_ORIGINS || "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  cacheComponents: true,

  partialPrefetching: true,
  async rewrites() {
    return {
      beforeFiles: [
        { source: "/api/:path*", destination: `${backendInternalUrl}/api/:path*` },
        { source: "/socket.io/:path*", destination: `${backendInternalUrl}/socket.io/:path*` },
      ],
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
