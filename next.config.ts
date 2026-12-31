import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // Lets a Cloudflare quick tunnel (https://*.trycloudflare.com) reach `npm run local`, for testing with Claude.
  allowedDevOrigins: ["*.trycloudflare.com"],
  serverExternalPackages: ["postgres", "@electric-sql/pglite"],
  experimental: {
    serverActions: {
      bodySizeLimit: "4mb",
      // Forms keep working when the app is opened through a Cloudflare quick tunnel.
      allowedOrigins: ["*.trycloudflare.com"],
    },
  },
};

export default nextConfig;
