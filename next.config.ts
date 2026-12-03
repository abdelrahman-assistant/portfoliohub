import type { NextConfig } from "next";

// All /api/* routes are served by this app. They used to be proxied to the
// standalone backend container, which ran a stale copy of these same handlers
// and silently dropped every API change deployed since.

const nextConfig: NextConfig = {
  output: "standalone",
  outputFileTracingRoot: process.cwd(),
  async rewrites() {
    return [
      // MCP discovery documents live at the root by spec; the handlers sit
      // under /mcp-meta (dot-folders are not routable in the app directory).
      { source: '/.well-known/oauth-protected-resource', destination: '/mcp-meta/protected-resource' },
      { source: '/.well-known/oauth-protected-resource/mcp', destination: '/mcp-meta/protected-resource' },
      { source: '/.well-known/oauth-authorization-server', destination: '/mcp-meta/authorization-server' },
    ]
  },
};

export default nextConfig;
