import { analyticsService } from '@/modules/analytics';
import { act, fireEvent, render, screen } from '@/testing';

import { assistantClient } from '../../services/assistant.client';
import { AssistantChat } from './assistant-chat.component';

/** In-memory storage used because Node 25 exposes an incomplete test `localStorage`. */
const storage = new Map<string, string>();

describe('AssistantChat', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        clear: () => storage.clear(),
        getItem: (key: string) => storage.get(key) ?? null,
        setItem: (key: string, value: string) => storage.set(key, value),
      },
    });
    window.localStorage.clear();
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(assistantClient, 'getConversation').mockResolvedValue([]);
  });

  /**
   * Waits for one real UI transition without blocking React's async work on fake timers.
   *
   * @param duration - Transition duration in milliseconds.
   * @returns A promise that resolves after the transition window.
   */
  async function waitForTransition(duration: number) {
    await act(() => new Promise((resolve) => window.setTimeout(resolve, duration)));
  }

  /** Flushes the async history request and focus frame after opening chat. */
  async function openChat() {
    fireEvent.click(screen.getByRole('button', { name: 'AI chat about Miguel' }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  /**
   * Submits one question through the visible assistant form.
   *
   * @param question - Question entered by the visitor.
   * @returns A promise that resolves after the request state settles.
   */
  async function submitQuestion(question: string) {
    fireEvent.change(screen.getByRole('textbox', { name: 'Question about Miguel' }), {
      target: { value: question },
    });
    await act(async () => {
      fireEvent.submit(screen.getByRole('form', { name: 'Ask a question about Miguel' }));
      await Promise.resolve();
      await Promise.resolve();
    });
  }

  it('should explain usage limits before a visitor starts chatting', async () => {
    const trackOpen = vi.spyOn(analyticsService, 'trackAssistantOpen');

    render(<AssistantChat />);

    await openChat();

    expect(screen.getByRole('region', { name: 'Ask about Miguel' })).toBeInTheDocument();

    const limits = screen.getByRole('note', { name: 'Assistant limits' });

    expect(limits).toHaveTextContent('Before you ask');
    expect(limits).toHaveTextContent('Keep questions under 400 characters.');
    expect(limits).toHaveTextContent('You can send 2 per minute and 5 per day.');
    expect(limits).toHaveTextContent('Conversation history is kept for up to 30 days.');
    expect(trackOpen).toHaveBeenCalledOnce();
  });

  it('should move focus into the assistant and restore it when closed', async () => {
    render(<AssistantChat />);

    const launcher = screen.getByRole('button', { name: 'AI chat about Miguel' });

    await openChat();
    await waitForTransition(16);

    const close = screen.getByRole('button', { name: 'Close assistant' });

    expect(close).toHaveFocus();
    fireEvent.click(close);
    expect(screen.getByRole('region', { name: 'Ask about Miguel' })).toHaveAttribute(
      'data-state',
      'closing',
    );
    await waitForTransition(180);
    expect(launcher).toHaveFocus();
  });

  it('should close when a visitor clicks outside the assistant', async () => {
    render(<AssistantChat />);
    await openChat();
    await waitForTransition(16);

    fireEvent.pointerDown(document.body);
    expect(screen.getByRole('region', { name: 'Ask about Miguel' })).toHaveAttribute(
      'data-state',
      'closing',
    );
    await waitForTransition(180);

    expect(screen.queryByRole('region', { name: 'Ask about Miguel' })).not.toBeInTheDocument();
  });

  it('should show a loading state while restoring a conversation', async () => {
    let resolveConversation: (messages: []) => void = () => undefined;

    vi.spyOn(assistantClient, 'getConversation').mockImplementation(
      () => new Promise((resolve) => (resolveConversation = resolve)),
    );

    render(<AssistantChat />);

    fireEvent.click(screen.getByRole('button', { name: 'AI chat about Miguel' }));

    expect(screen.getByRole('status', { name: 'Loading conversation' })).toBeInTheDocument();
    expect(screen.getByRole('note', { name: 'Assistant limits' })).toBeInTheDocument();
    await act(async () => Promise.resolve());
    await act(async () => {
      resolveConversation([]);
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(screen.queryByRole('status', { name: 'Loading conversation' })).not.toBeInTheDocument();
  });

  it('should submit a question and announce the answer', async () => {
    const trackRequest = vi.spyOn(analyticsService, 'trackAssistantRequest');
    const trackResponse = vi.spyOn(analyticsService, 'trackAssistantResponse');

    vi.spyOn(assistantClient, 'ask').mockImplementation(async (_question, onChunk) => {
      onChunk('Miguel builds reliable ');
      onChunk('AI-assisted systems.');
    });
    render(<AssistantChat />);
    await openChat();
    expect(screen.getByText(/5 per day/i)).toBeInTheDocument();
    fireEvent.change(screen.getByRole('textbox', { name: 'Question about Miguel' }), {
      target: { value: 'What does Miguel build?' },
    });
    await act(async () => {
      fireEvent.submit(screen.getByRole('form', { name: 'Ask a question about Miguel' }));
      await Promise.resolve();
    });

    expect(assistantClient.ask).toHaveBeenCalledWith(
      'What does Miguel build?',
      expect.any(Function),
    );
    expect(screen.getByText('Miguel builds reliable AI-assisted systems.')).toBeInTheDocument();
    expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
    expect(trackRequest).toHaveBeenCalledOnce();
    expect(trackResponse).toHaveBeenCalledWith('completed');
  });

  it('should disable the composer after two recent requests and reject forced submission', async () => {
    const ask = vi.spyOn(assistantClient, 'ask').mockResolvedValue(undefined);

    render(<AssistantChat />);
    await openChat();
    await submitQuestion('What does Miguel build?');
    await submitQuestion('What cloud platforms has Miguel used?');

    const field = screen.getByRole('textbox', { name: 'Question about Miguel' });

    expect(field).toBeDisabled();
    expect(field).toHaveAttribute('placeholder', 'Chat paused — try again in a minute…');
    expect(screen.getByRole('button', { name: 'Send' })).toBeDisabled();

    fireEvent.change(field, { target: { value: 'Forced third request' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Ask a question about Miguel' }));

    expect(ask).toHaveBeenCalledTimes(2);
  });

  it('should restore the daily limit from local storage before allowing a request', async () => {
    const now = Date.now();
    const hour = 60 * 60 * 1_000;

    window.localStorage.setItem(
      'portfolio-assistant-requests',
      JSON.stringify([now - hour, now - 2 * hour, now - 3 * hour, now - 4 * hour, now - 5 * hour]),
    );

    const ask = vi.spyOn(assistantClient, 'ask').mockResolvedValue(undefined);

    render(<AssistantChat />);
    await openChat();

    const field = screen.getByRole('textbox', { name: 'Question about Miguel' });

    expect(field).toBeDisabled();
    expect(field).toHaveAttribute('placeholder', 'Daily chat limit reached — try again later…');

    fireEvent.change(field, { target: { value: 'Forced daily request' } });
    fireEvent.submit(screen.getByRole('form', { name: 'Ask a question about Miguel' }));

    expect(ask).not.toHaveBeenCalled();
  });

  it('should discard expired minute requests while preserving the daily count', async () => {
    const now = Date.now();

    window.localStorage.setItem(
      'portfolio-assistant-requests',
      JSON.stringify([now - 61_000, now - 62_000]),
    );

    render(<AssistantChat />);
    await openChat();

    expect(screen.getByRole('textbox', { name: 'Question about Miguel' })).toBeEnabled();
  });

  it('should record a failed assistant response without collecting its question', async () => {
    const trackResponse = vi.spyOn(analyticsService, 'trackAssistantResponse');

    vi.spyOn(assistantClient, 'ask').mockRejectedValue(new Error('Chat is unavailable right now.'));
    render(<AssistantChat />);
    await openChat();
    fireEvent.change(screen.getByRole('textbox', { name: 'Question about Miguel' }), {
      target: { value: 'Private user-entered question' },
    });
    await act(async () => {
      fireEvent.submit(screen.getByRole('form', { name: 'Ask a question about Miguel' }));
      await Promise.resolve();
    });

    expect(trackResponse).toHaveBeenCalledWith('failed');
    expect(trackResponse).not.toHaveBeenCalledWith(expect.stringContaining('Private'));
  });

  it('should render assistant Markdown links without formatting other Markdown', async () => {
    vi.spyOn(assistantClient, 'getConversation').mockResolvedValue([
      {
        id: 'answer',
        role: 'assistant',
        content:
          'See **Miguel’s work** in [Portfolio V3](https://miguelbogota.dev/project/miguelbogotadev-v03).',
      },
    ]);
    render(<AssistantChat />);

    await openChat();

    const link = screen.getByRole('link', { name: 'Portfolio V3 (opens in a new tab)' });

    expect(link).toHaveAttribute('href', 'https://miguelbogota.dev/project/miguelbogotadev-v03');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(link.closest('p')).toHaveTextContent('See Miguel’s work in Portfolio V3.');
    expect(link.closest('p')?.querySelector('strong')).not.toBeInTheDocument();
  });
});
