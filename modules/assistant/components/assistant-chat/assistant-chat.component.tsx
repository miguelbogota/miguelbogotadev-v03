'use client';

import './assistant-chat.styles.scss';

import { useEffect, useRef, useState } from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';

import { analyticsService } from '@/modules/analytics';

import { ASSISTANT_QUESTION_MAX_LENGTH } from '../../config/constants';
import { useAssistantChat } from '../../hooks/use-assistant-chat';
import { type AssistantRateLimit } from '../../hooks/use-assistant-rate-limit';

/** Renders the only rich element supported by assistant messages. */
const ASSISTANT_MARKDOWN_COMPONENTS: Components = {
  /** Opens model-provided Markdown links without giving the destination page opener access. */
  a(props) {
    const { children, href } = props;
    const label = typeof children === 'string' ? children : 'Project link';

    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`${label} (opens in a new tab)`}
      >
        {children}
      </a>
    );
  },
};

/**
 * Returns composer guidance for the current local quota state.
 *
 * @param isReady - Whether browser quota storage has been checked.
 * @param rateLimit - Quota currently preventing another request.
 * @returns Disabled-state guidance, or `null` when chat is available.
 */
function getComposerMessage(isReady: boolean, rateLimit: AssistantRateLimit): string | null {
  if (!isReady) {
    return 'Checking chat availability…';
  }

  if (rateLimit === 'minute') {
    return 'Chat paused — try again in a minute…';
  }

  if (rateLimit === 'day') {
    return 'Daily chat limit reached — try again later…';
  }

  return null;
}

/** Renders the floating, cost-limited public portfolio assistant. */
export function AssistantChat() {
  const [isOpen, setIsOpen] = useState(false);
  const [isVisible, setIsVisible] = useState(false);
  const [question, setQuestion] = useState('');
  const {
    messages,
    isPending,
    isLoading,
    isRateLimitReady,
    rateLimit,
    loadError,
    error,
    load,
    ask,
  } = useAssistantChat();
  const launcherRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const conversationEndRef = useRef<HTMLDivElement>(null);
  const composerMessage = getComposerMessage(isRateLimitReady, rateLimit);
  const isComposerUnavailable = Boolean(composerMessage);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ block: 'end' });
  }, [error, isLoading, isPending, messages]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    /** Closes the floating assistant with the expected Escape shortcut. */
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    /** Dismisses the floating layer when interaction moves elsewhere. */
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !panelRef.current?.contains(event.target)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('pointerdown', handlePointerDown);

    const animationFrame = window.requestAnimationFrame(() => closeButtonRef.current?.focus());

    return () => {
      window.cancelAnimationFrame(animationFrame);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen || !isVisible) {
      return;
    }

    const timeout = window.setTimeout(() => {
      setIsVisible(false);
      launcherRef.current?.focus();
    }, 180);

    return () => window.clearTimeout(timeout);
  }, [isOpen, isVisible]);

  /** Opens the panel, restores history, and records only the interaction count. */
  const handleOpen = () => {
    setIsVisible(true);
    setIsOpen(true);
    analyticsService.trackAssistantOpen();
    void load();
  };

  /** Submits a non-empty visitor question through the assistant hook. */
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const trimmedQuestion = question.trim();

    if (!trimmedQuestion || isPending || isComposerUnavailable) {
      return;
    }

    setQuestion('');
    void ask(trimmedQuestion);
  };

  const handleKeyDownTextarea = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Submit on Enter, allow Shift+Enter for new lines
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault(); // Prevents adding a newline
      e.currentTarget.form?.requestSubmit(); // Triggers the form's onSubmit
    }
  };

  return (
    <div
      className="assistant-chat"
      data-state={isOpen ? 'open' : 'closed'}
      data-inert-exempt
      data-ui
    >
      <button
        className="launcher"
        ref={launcherRef}
        type="button"
        aria-label="AI chat about Miguel"
        aria-expanded={isOpen}
        onClick={handleOpen}
      >
        <i className="bx bx-message-circle" aria-hidden="true" />
        <span className="ai-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path d="M12 1.75c.52 4.55 3.2 7.23 7.75 7.75C15.2 10.02 12.52 12.7 12 17.25 11.48 12.7 8.8 10.02 4.25 9.5 8.8 8.98 11.48 6.3 12 1.75Z" />
            <path d="M19 15.5c.2 1.75 1.25 2.8 3 3-1.75.2-2.8 1.25-3 3-.2-1.75-1.25-2.8-3-3 1.75-.2 2.8-1.25 3-3Z" />
          </svg>
        </span>
        <span className="hint" aria-hidden="true">
          Ask about Miguel
        </span>
      </button>

      {isVisible ? (
        <section
          className="panel"
          ref={panelRef}
          aria-label="Ask about Miguel"
          data-state={isOpen ? 'open' : 'closing'}
        >
          <header className="panel-header">
            <div className="heading">
              <h2>Ask About Miguel</h2>
              <span>Answers from his published work</span>
            </div>
            <button
              className="close-button"
              ref={closeButtonRef}
              type="button"
              aria-label="Close assistant"
              onClick={() => setIsOpen(false)}
            >
              <i className="bx bx-x" aria-hidden="true" />
            </button>
          </header>

          <aside className="limits" role="note" aria-label="Assistant limits">
            <strong>Before you ask</strong>
            <p>
              Keep questions under 400 characters. You can send 2 per minute and 5 per day.
              Conversation history is kept for up to 30 days.
            </p>
          </aside>

          <div className="conversation" aria-live="polite" aria-busy={isPending || isLoading}>
            {isLoading ? (
              <div className="skeleton" role="status" aria-label="Loading conversation">
                <span />
                <span />
                <span />
              </div>
            ) : null}
            {loadError ? (
              <div className="load-error" role="alert">
                <p>{loadError}</p>
                <button className="retry-button" type="button" onClick={() => void load()}>
                  Try again
                </button>
              </div>
            ) : null}
            {!isLoading && !loadError
              ? messages.map((message) =>
                  message.content ? (
                    <div key={message.id} className="message" data-role={message.role}>
                      {message.role === 'assistant' ? (
                        <ReactMarkdown
                          allowedElements={['p', 'a']}
                          components={ASSISTANT_MARKDOWN_COMPONENTS}
                          skipHtml
                          unwrapDisallowed
                        >
                          {message.content}
                        </ReactMarkdown>
                      ) : (
                        <p>{message.content}</p>
                      )}
                    </div>
                  ) : null,
                )
              : null}
            {isPending ? (
              <p className="status">
                {messages.at(-1)?.content ? 'Writing' : 'Thinking'}
                <span aria-hidden="true">…</span>
              </p>
            ) : null}
            {error ? (
              <p className="error" role="alert">
                {error}
              </p>
            ) : null}
            <div ref={conversationEndRef} aria-hidden="true" />
          </div>

          <form
            className="composer"
            aria-label="Ask a question about Miguel"
            onSubmit={handleSubmit}
          >
            <label htmlFor="assistant-question">Question about Miguel</label>
            <textarea
              className="question-field"
              id="assistant-question"
              name="question"
              value={question}
              maxLength={ASSISTANT_QUESTION_MAX_LENGTH}
              rows={1}
              autoComplete="off"
              aria-describedby={composerMessage ? 'assistant-quota-status' : undefined}
              disabled={isComposerUnavailable}
              placeholder={composerMessage ?? 'Ask about experience, projects, or skills…'}
              onChange={(event) => setQuestion(event.target.value)}
              onKeyDown={handleKeyDownTextarea}
            />
            <div className="actions">
              <span className="character-count">
                {question.length}/{ASSISTANT_QUESTION_MAX_LENGTH}
              </span>
              <button
                className="send-button"
                type="submit"
                disabled={
                  isPending ||
                  isLoading ||
                  isComposerUnavailable ||
                  Boolean(loadError) ||
                  question.trim().length === 0
                }
              >
                {isPending ? 'Sending…' : 'Send'}
              </button>
            </div>
          </form>
        </section>
      ) : null}
    </div>
  );
}
