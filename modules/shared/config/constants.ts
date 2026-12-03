/** Base URL for the GitHub API to fetch project data. */
export const API_URL =
  process.env.NEXT_PUBLIC_DEV_API_URL ?? 'https://miguelbogota.github.io/miguelbogotadev-api';

/** Human-readable portfolio name shared by document and social metadata. */
export const SITE_NAME = 'Miguel Bogota';

/** Portfolio origin selected from Next.js's built-in development or production mode. */
export const SITE_URL =
  process.env.NODE_ENV === 'production' ? 'https://miguelbogota.dev' : 'http://localhost:3000';

/** Visitor chat request counts mirrored by the browser and server. */
export const CHAT_REQUEST_LIMITS = { minute: 2, day: 5 } as const;
