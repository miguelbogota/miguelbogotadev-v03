'use client';

import { useCallback, useRef, useState } from 'react';

import { analyticsService } from '@/modules/analytics';

import { assistantClient } from '../../services/assistant.client';
import { type AssistantMessage } from '../../types/assistant.types';
import { useAssistantRateLimit } from '../use-assistant-rate-limit';

/** Initial explanation shown before a visitor spends a metered request. */
const INITIAL_MESSAGE: AssistantMessage = {
  id: 'welcome',
  role: 'assistant',
  content:
    'Hi! Ask about Miguel’s work, experience, projects, or skills. Answers use published portfolio information and may still make mistakes.',
};

/** Creates a browser-safe message identity with a deterministic compatibility fallback. */
function createMessageId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random()}`;
}

/** Owns the public assistant conversation and request lifecycle. */
export function useAssistantChat() {
  const [messages, setMessages] = useState<AssistantMessage[]>([INITIAL_MESSAGE]);
  const [isPending, setIsPending] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const hasLoaded = useRef(false);
  const { isRateLimitReady, rateLimit, reserveRequest } = useAssistantRateLimit();

  /** Restores the retained conversation once, when the visitor first opens chat. */
  const load = useCallback(async () => {
    if (hasLoaded.current || isLoading) {
      return;
    }

    setIsLoading(true);
    setLoadError(null);

    try {
      const storedMessages = await assistantClient.getConversation();

      setMessages(storedMessages.length > 0 ? storedMessages : [INITIAL_MESSAGE]);
      hasLoaded.current = true;
    } catch {
      setLoadError('Your previous conversation could not be loaded.');
    } finally {
      setIsLoading(false);
    }
  }, [isLoading]);

  /** Submits one question and appends the grounded response. */
  const ask = async (question: string) => {
    if (!reserveRequest()) {
      return;
    }

    const userMessage: AssistantMessage = {
      id: createMessageId(),
      role: 'user',
      content: question,
    };

    const assistantMessageId = createMessageId();

    setMessages((current) => [
      ...current,
      userMessage,
      { id: assistantMessageId, role: 'assistant', content: '' },
    ]);
    setError(null);
    setIsPending(true);
    analyticsService.trackAssistantRequest();

    try {
      await assistantClient.ask(question, (chunk) => {
        setMessages((current) =>
          current.map((message) =>
            message.id === assistantMessageId
              ? { ...message, content: message.content + chunk }
              : message,
          ),
        );
      });
      analyticsService.trackAssistantResponse('completed');
    } catch (requestError) {
      setMessages((current) => current.filter((message) => message.id !== assistantMessageId));
      setError(
        requestError instanceof Error ? requestError.message : 'Chat is unavailable right now.',
      );
      analyticsService.trackAssistantResponse('failed');
    } finally {
      setIsPending(false);
    }
  };

  return {
    messages,
    isPending,
    isLoading,
    isRateLimitReady,
    rateLimit,
    loadError,
    error,
    load,
    ask,
  };
}
