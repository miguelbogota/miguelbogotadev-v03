# Assistant module

Owns the public portfolio chatbot and the shared live portfolio data used by chat and MCP.

## Interface

```tsx
import { AssistantChat } from '@/modules/assistant';
```

`AssistantChat` is mounted once by the root layout. Route files use `@/modules/assistant/server`; the browser-facing module root never exports OpenRouter, Firestore, or upstream portfolio access.

## Data flow

Both delivery surfaces use the complete current `projects.json` document from `miguelbogotadev-api`:

```text
projects.json -> assistantService -> OpenRouter -> /api/chat -> AssistantChat
                              \-> mcp-handler -> /api/mcp
```

`assistantService` is the only server service. It fetches the project index, streams grounded OpenRouter answers, and reads or appends Firestore conversations.

## Chat

`GET /api/chat` restores the conversation stored for the caller’s pseudonymous request identity. `POST /api/chat` validates and rate-limits one question, sends the full current project index plus the latest five exchanges to OpenRouter, streams the answer, and stores the completed exchange.

The request boundary salts and hashes the caller’s address before it becomes either a rate-limit key or a Firestore document ID. Raw addresses are not stored. Because addresses can be shared by homes, offices, mobile carriers, or VPN users, visitors behind the same public address may share one conversation.

Firestore documents live in `conversations`, contain ordered question/answer exchanges, and expire through the `expiresAt` TTL field after 30 days. Firebase Admin is the only data path; browser rules should deny direct access. Storage failure does not erase the public portfolio, and a failed write does not discard an answer already streamed to the visitor.

The server limits questions to 400 characters, answers to 250 requested output tokens, 2 questions per minute and 5 per day per pseudonymous address, 100 answers globally per day, and 2,000 globally per 30 days. Production quotas use Upstash; development and tests use memory.

## MCP

`/api/mcp` uses `mcp-handler` and exposes one public read-only tool: `get_portfolio`. It returns the same complete `projects.json` used by chat. MCP never calls OpenRouter, so the connected client owns its inference cost. The endpoint has independent per-address and global quotas.

## Files

- `index.ts`: public browser component export.
- `server/index.ts`: server-only route export boundary.
- `components/assistant-chat/*`: floating accessible chat surface and behavior coverage.
- `hooks/use-assistant-chat/*`: client conversation and streaming lifecycle.
- `services/assistant.client.ts`: same-origin browser adapter for `/api/chat`.
- `services/assistant.service.ts`: project-index retrieval, OpenRouter streaming, and Firestore memory.
- `utilities/firebase.server.ts`: lazy Firebase Admin initialization.
- `config/constants.ts`: question, output, and model limits.
- `types/assistant.types.ts`: browser message contract.

## Configuration

Copy the names from `.env.example` into local or hosting secrets. Never commit their values:

```text
OPENROUTER_API_KEY
OPENROUTER_MODEL
RATE_LIMIT_SALT
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
FIREBASE_CREDENTIALS
```

Generate `RATE_LIMIT_SALT` with `openssl rand -base64 32` and keep it stable so visitor identities remain consistent. Copy the Upstash values from the database’s REST API section. App Hosting supplies Firebase Admin credentials automatically; local development can use `FIREBASE_CREDENTIALS`, the Firestore emulator, or application-default credentials.
