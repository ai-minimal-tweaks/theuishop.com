import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Pictures keep their name when they are redrawn, so they are cached for a day and refreshed in the background.
  redirects: async () => [
    { source: "/saved", destination: "/bag", permanent: true },
    { source: "/artefacts/book", destination: "/artefacts", permanent: false },
    { source: "/create", destination: "/components", permanent: false },
  ],
  headers: async () =>
    ["/posters/:file*", "/books/:path*"].map((source) => ({ source, headers: [{ key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" }] })),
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
