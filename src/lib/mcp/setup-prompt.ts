/** Shared setup prompt customers paste into their AI app so it connects and builds their portfolio. */
export function mcpSetupPrompt(url: string) {
  return [
    'Help me connect Portfolio Hub to this AI app, then build my portfolio. Go one step at a time.',
    '',
    `Server: Portfolio Hub MCP`,
    `URL: ${url}`,
    'Transport: Streamable HTTP (remote server, nothing to install).',
    'Sign-in: OAuth. Register the client automatically (no client ID or secret needed). A Portfolio Hub sign-in page opens and I approve it.',
    '',
    'When connected, call get_portfolio_guide first, then get_portfolio. Ask me for my details (name, bio, experience, projects, links) and build my portfolio section by section. Show me what you will change before saving. Only publish when I say so.',
  ].join('\n')
}
