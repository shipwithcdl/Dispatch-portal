import type { NextConfig } from "next";

// Every page is per-user and live, so no component caching.
const nextConfig: NextConfig = {
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "25mb" } },
};

export default nextConfig;
