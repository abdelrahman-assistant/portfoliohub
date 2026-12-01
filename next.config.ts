import type { NextConfig } from "next";

// The API lives in its own container (portfoliohub-api). Requests to /api/*
// are forwarded there, so the frontend code keeps calling the same paths.
const API_ORIGIN = process.env.API_ORIGIN || 'http://portfoliohub-api:4100'

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    return [
      { source: '/api/:path*', destination: `${API_ORIGIN}/api/:path*` },
      // MCP discovery documents live at the root by spec; the handlers sit
      // under /mcp-meta (dot-folders are not routable in the app directory).
      { source: '/.well-known/oauth-protected-resource', destination: '/mcp-meta/protected-resource' },
      { source: '/.well-known/oauth-protected-resource/mcp', destination: '/mcp-meta/protected-resource' },
      { source: '/.well-known/oauth-authorization-server', destination: '/mcp-meta/authorization-server' },
    ]
  },
};

export default nextConfig;
