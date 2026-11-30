'use client';

import { RequestError } from '@/modules/shared';

import { type AssistantMessage } from '../types/assistant.types';

/** Browser adapter for the same-origin portfolio assistant routes. */
class AssistantClient {
  /** Restores the conversation associated with the caller's pseudonymous address. */
  async getConversation(): Promise<AssistantMessage[]> {
    const response = await fetch('/api/chat', { cache: 'no-store' });

    if (!response.ok) {
      throw new RequestError({
        code: response.status,
        message: 'Your previous conversation could not be loaded.',
      });
    }

    const data = (await response.json()) as { messages: AssistantMessage[] };

    return data.messages;
  }

  /**
   * Submits one question to the public portfolio assistant.
   *
   * @param question - Visitor-authored question.
   * @param onChunk - Receives each plain-text response fragment.
   * @returns A promise that resolves after the complete answer is received.
   * @throws {RequestError} When the chat endpoint rejects or cannot answer the request.
   */
  async ask(question: string, onChunk: (chunk: string) => void): Promise<void> {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question }),
    });

    if (!response.ok) {
      const data = (await response.json()) as { message?: string };

      throw new RequestError({
        code: response.status,
        message: data.message ?? 'Chat is unavailable right now.',
      });
    }

    if (!response.body) {
      throw new RequestError({ code: 503, message: 'Chat is unavailable right now.' });
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();

    while (true) {
      const { done, value } = await reader.read();

      if (done) {
        const remainder = decoder.decode();

        if (remainder) {
          onChunk(remainder);
        }

        return;
      }

      const chunk = decoder.decode(value, { stream: true });

      if (chunk) {
        onChunk(chunk);
      }
    }
  }
}

/** Shared browser assistant client. */
export const assistantClient = new AssistantClient();
