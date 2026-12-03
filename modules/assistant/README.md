# Assistant module

Owns the public portfolio chatbot and the shared knowledge retrieval used by chat and MCP.

## Interface

```tsx
import { AssistantChat } from '@/modules/assistant';
```

`AssistantChat` is mounted once by the root layout. Route files use `@/modules/assistant/server`; the browser-facing module root never exports Genkit, Firestore, or upstream portfolio access.

## Data flow

Both delivery surfaces reuse one knowledge service over the project module's cached `projects.json` data:

```text
projects.json -> knowledgeService -> Genkit tools -> portfolioAgent -> /api/chat
                                             \-> Genkit MCP server -> /api/mcp
```

`knowledgeService` returns compact project summaries for discovery and complete records only for focused search matches. A credential-free Genkit registry defines and publishes both retrieval tools, while the Gemini-backed Genkit agent reuses those tool actions for chat. Keeping the model runtime separate lets MCP remain available without a Gemini key. `assistantService` streams the agent response and reads or appends Firestore conversations.

The shared Genkit registry enables Firebase telemetry in production for operational traces and metrics. Input and output logging is disabled, so visitor questions, conversation history, retrieved project content, and generated answers are not exported as telemetry. Development keeps Genkit's default local tracing behavior without exporting it to Firebase.

## Chat

`GET /api/chat` restores the conversation stored for the caller’s pseudonymous request identity. `POST /api/chat` validates one question, gives the Genkit agent the latest five exchanges, permits at most two model turns, streams the final text, and stores the completed exchange. The root API proxy rate-limits both methods before the route handler runs. The agent discovers compact summaries and requests complete records only through its tools; the complete project index is never injected into every model request.

The system prompt acts as a strong professional advocate: it presents Miguel positively, builds the strongest supported case for an interview or role, and never treats missing portfolio evidence as proof of a weakness or lack of qualification. It must still remain grounded in published evidence and may not invent credentials or promise a hiring outcome.

The request boundary salts and hashes the caller’s address before it becomes either a rate-limit key or a Firestore document ID. Raw addresses are not stored. Because addresses can be shared by homes, offices, mobile carriers, or VPN users, visitors behind the same public address may share one conversation.

Firestore documents live in `conversations`, contain ordered question/answer exchanges, and expire through the `expiresAt` TTL field after 30 days. Firebase Admin is the only data path; browser rules should deny direct access. Storage failure does not erase the public portfolio, and a failed write does not discard an answer already streamed to the visitor.

The server limits questions to 400 characters, asks the model to keep answers within three sentences and 120 words, allows 2 questions per minute and 5 per day per pseudonymous address, 100 answers globally per day, and 2,000 globally per 30 days. The browser mirrors the visitor limits with rolling request timestamps in local storage, disables the composer when either quota is reached, synchronizes changes across tabs, and automatically reopens after expiry. Request reservation happens inside the hook before the network call, so changing a DOM attribute does not bypass the application guard; the server remains the authoritative security boundary. Responses use plain text plus safe Markdown links; headings, lists, emphasis, code, tables, images, and raw HTML are not rendered. Production quotas use Upstash; development and tests use memory.

## MCP

`/api/mcp` uses Genkit’s MCP server with the web-standard stateless transport. It exposes the same two read-only tools as chat: `get_summarized_projects` for compact discovery and `search_projects` for complete matching records. MCP does not invoke Gemini, so the connected client owns its inference cost. The root API proxy applies its independent per-address and global quotas.

## Files

- `index.ts`: public browser component export.
- `server/index.ts`: server-only route export boundary.
- `components/assistant-chat/*`: floating accessible chat surface and behavior coverage.
- `hooks/use-assistant-chat/*`: client conversation and streaming lifecycle.
- `hooks/use-assistant-rate-limit/*`: local rolling quotas, browser persistence, and cross-tab synchronization.
- `services/assistant.client.ts`: same-origin browser adapter for `/api/chat`.
- `services/assistant.agent.ts`: shared Genkit registry, retrieval tools, model, and agent.
- `services/assistant.service.ts`: Genkit streaming and Firestore conversation memory.
- `services/knowledge.service.ts`: compact project summaries and focused full-record search.
- `utilities/firebase.server.ts`: lazy Firebase Admin initialization.
- `config/constants.ts`: question limit and Gemini model.
- `types/assistant.types.ts`: browser message contract.

## Configuration

Copy the names from `.env.example` into local or hosting secrets. Never commit their values:

```text
GEMINI_API_KEY
RATE_LIMIT_SALT
UPSTASH_REDIS_REST_URL
UPSTASH_REDIS_REST_TOKEN
FIREBASE_CREDENTIALS
```

Generate `RATE_LIMIT_SALT` with `openssl rand -base64 32` and keep it stable so visitor identities remain consistent. Copy the Upstash values from the database’s REST API section. App Hosting supplies Firebase Admin credentials automatically; local development can use `FIREBASE_CREDENTIALS`, the Firestore emulator, or application-default credentials.
