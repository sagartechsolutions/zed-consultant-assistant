import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  turbopack: {
    rules: {
      "*.css": { loaders: ["@tailwindcss/turbopack"] },
    },
  },
  // native module used to turn organograms/flow charts into images for Word files
  serverExternalPackages: ["@resvg/resvg-js"],
};

export default nextConfig;
