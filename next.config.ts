import { type NextConfig } from 'next';

const nextConfig: NextConfig = {
  logging: {
    browserToTerminal: false,
  },
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: [
    'genkit',
    '@genkit-ai/google-genai',
    '@genkit-ai/mcp',
    '@modelcontextprotocol/sdk',
  ],
  cacheLife: {
    projects: {
      stale: 5 * 60,
      revalidate: 15 * 60,
      expire: 24 * 60 * 60,
    },
  },
};

export default nextConfig;
