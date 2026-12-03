import { createMcpServer } from '@genkit-ai/mcp';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';

import { portfolioAi } from '@/modules/assistant/server';

/** Applies the public quota and serves the registered Genkit tools over stateless MCP. */
async function handleMcp(request: Request): Promise<Response> {
  try {
    const transport = new WebStandardStreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
    });
    const server = createMcpServer(portfolioAi, {
      name: 'miguel-bogota-portfolio',
      version: '1.0.0',
    });

    await server.start(transport);

    return transport.handleRequest(request);
  } catch {
    return Response.json({ message: 'MCP is unavailable.' }, { status: 503 });
  }
}

export { handleMcp as DELETE, handleMcp as GET, handleMcp as POST };
