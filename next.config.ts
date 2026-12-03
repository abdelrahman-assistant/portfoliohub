import type { NextConfig } from "next";

// Most of the API still runs in the standalone backend container
// (portfoliohub-api). File storage routes (/api/files/*) are served by this app
// directly: they need the app's own R2 client, and proxying them to the backend
// container made every upload/download fail there.
const API_ORIGIN = process.env.API_ORIGIN || 'http://portfoliohub-api:4100'

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    return [
      { source: '/api/:path((?!files/).*)', destination: `${API_ORIGIN}/api/:path*` },
      // MCP discovery documents live at the root by spec; the handlers sit
      // under /mcp-meta (dot-folders are not routable in the app directory).
      { source: '/.well-known/oauth-protected-resource', destination: '/mcp-meta/protected-resource' },
      { source: '/.well-known/oauth-protected-resource/mcp', destination: '/mcp-meta/protected-resource' },
      { source: '/.well-known/oauth-authorization-server', destination: '/mcp-meta/authorization-server' },
    ]
  },
};

export default nextConfig;
