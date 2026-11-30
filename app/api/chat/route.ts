import { ASSISTANT_QUESTION_MAX_LENGTH, assistantService } from '@/modules/assistant/server';
import { enforceRequestLimit, requestProtectionService } from '@/modules/shared/server';

/** Validated browser chat payload. */
type ChatRequest = { question: string };

/** Restores the Firestore conversation associated with the caller's pseudonymous address. */
export async function GET(request: Request): Promise<Response> {
  try {
    const rejection = await enforceRequestLimit(request, 'chat-history');

    if (rejection) {
      return rejection;
    }

    const visitorId = requestProtectionService.getRequestIdentity(request);
    const messages = await assistantService.getMessages(visitorId);

    return Response.json({ messages }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return Response.json({ message: 'Conversation is unavailable right now.' }, { status: 503 });
  }
}

/** Answers one same-origin, IP-limited portfolio question. */
export async function POST(request: Request): Promise<Response> {
  if (!requestProtectionService.isSameOrigin(request)) {
    return Response.json({ message: 'Chat request rejected.' }, { status: 403 });
  }

  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return Response.json({ message: 'Enter a valid question.' }, { status: 400 });
  }

  const question =
    typeof body === 'object' && body !== null && 'question' in body
      ? (body as Partial<ChatRequest>).question?.trim()
      : undefined;

  if (!question || question.length > ASSISTANT_QUESTION_MAX_LENGTH) {
    return Response.json(
      { message: `Questions must contain 1–${ASSISTANT_QUESTION_MAX_LENGTH} characters.` },
      { status: 400 },
    );
  }

  try {
    const rejection = await enforceRequestLimit(request, 'chat');

    if (rejection) {
      return rejection;
    }

    const visitorId = requestProtectionService.getRequestIdentity(request);
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      async start(controller) {
        try {
          for await (const chunk of assistantService.stream(visitorId, question)) {
            controller.enqueue(encoder.encode(chunk));
          }

          controller.close();
        } catch (error) {
          controller.error(error);
        }
      },
    });

    return new Response(stream, {
      headers: {
        'Cache-Control': 'private, no-store',
        'Content-Type': 'text/plain; charset=utf-8',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  } catch {
    return Response.json(
      { message: 'The assistant is unavailable right now. Please try again later.' },
      { status: 503 },
    );
  }
}
