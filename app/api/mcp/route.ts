import { createMcpHandler } from 'mcp-handler';

import { assistantService } from '@/modules/assistant/server';
import { enforceRequestLimit } from '@/modules/shared/server';

/** Stateless MCP handler exposing the complete current portfolio index. */
const mcpHandler = createMcpHandler((server) => {
  server.registerTool(
    'get_portfolio',
    {
      title: 'Get Miguel Bogota Portfolio',
      description:
        'Returns Miguel Bogota’s complete current portfolio data, including projects, professional experience, initiatives, skills, roles, and published case-study content.',
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async () => ({
      content: [{ type: 'text', text: await assistantService.getPortfolio() }],
    }),
  );
});

/** Applies the public MCP quota before delegating protocol handling to mcp-handler. */
async function handleMcp(request: Request): Promise<Response> {
  try {
    return (await enforceRequestLimit(request, 'mcp')) ?? mcpHandler(request);
  } catch {
    return Response.json({ message: 'MCP is unavailable.' }, { status: 503 });
  }
}

export { handleMcp as GET, handleMcp as POST };
