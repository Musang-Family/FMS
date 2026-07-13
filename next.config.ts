import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Type-checking and linting are run separately (dev / CI). Skipping them
  // during the production Docker build avoids a very slow, memory-hungry tsc
  // pass inside the resource-constrained build VM. The app still compiles.
  typescript: {
    ignoreBuildErrors: true,
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
