import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Enable source maps for debugging
  productionBrowserSourceMaps: false, // Set to true if you want source maps in production
  webpack: (config, { isServer }) => {
    // Exclude better-sqlite3 from client-side bundles
    if (!isServer) {
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        path: false,
        crypto: false,
      };
      config.externals = [...(config.externals || []), "better-sqlite3"];
    }
    return config;
  },
};

export default nextConfig;
