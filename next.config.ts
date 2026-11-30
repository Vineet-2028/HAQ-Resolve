import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  output: process.env.HAQ_NEXT_STANDALONE === "false" ? undefined : "standalone",
  // OneDrive can mark generated .next files as cloud reparse points during a build.
  // Keeping this configurable lets local builds use a clean, separate output folder.
  distDir: process.env.HAQ_NEXT_DIST_DIR ?? ".next",
};

export default nextConfig;
