import type { NextConfig } from "next";

// The API lives in its own container (portfoliohub-api). Requests to /api/*
// are forwarded there, so the frontend code keeps calling the same paths.
const API_ORIGIN = process.env.API_ORIGIN || 'http://portfoliohub-api:4100'

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    return [{ source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` }]
  },
};

export default nextConfig;
