import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep Turbopack within the frontend workspace. Without this explicit root,
  // Next can select a parent lockfile and attempt to traverse protected paths.
  turbopack: {
    root: process.cwd(),
  },
  /**
   * Fallback rewrite: If the catch-all API route handler at
   * `src/app/api/[...path]/route.ts` doesn't handle a request,
   * this rewrite forwards it directly to the backend.
   */
  async rewrites() {
    return {
      fallback: [
        {
          source: "/api/:path*",
          destination: `${process.env.BACKEND_URL || "http://localhost:8000"}/api/:path*`,
        },
      ],
    };
  },
};

export default nextConfig;
