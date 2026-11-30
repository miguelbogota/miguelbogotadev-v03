import { act, fireEvent, render, screen } from '@/testing';

import { assistantClient } from '../../services/assistant.client';
import { AssistantChat } from './assistant-chat.component';

describe('AssistantChat', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    Element.prototype.scrollIntoView = vi.fn();
    vi.spyOn(assistantClient, 'getConversation').mockResolvedValue([]);
  });

  /** Flushes the async history request and focus frame after opening chat. */
  async function openChat() {
    fireEvent.click(screen.getByRole('button', { name: 'AI chat about Miguel' }));
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
      await vi.runOnlyPendingTimersAsync();
    });
  }

  it('should explain usage limits before a visitor starts chatting', async () => {
    render(<AssistantChat />);

    await openChat();

    expect(screen.getByRole('region', { name: 'Ask about Miguel' })).toBeInTheDocument();

    const limits = screen.getByRole('note', { name: 'Assistant limits' });

    expect(limits).toHaveTextContent('Before you ask');
    expect(limits).toHaveTextContent('Keep questions under 400 characters.');
    expect(limits).toHaveTextContent('You can send 2 per minute and 5 per day.');
    expect(limits).toHaveTextContent('Conversation history is kept for up to 30 days.');
  });

  it('should move focus into the assistant and restore it when closed', async () => {
    render(<AssistantChat />);

    const launcher = screen.getByRole('button', { name: 'AI chat about Miguel' });

    await openChat();
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Close assistant' })).toHaveFocus(),
    );

    const close = screen.getByRole('button', { name: 'Close assistant' });

    fireEvent.click(close);
    await vi.waitFor(() =>
      expect(screen.getByRole('region', { name: 'Ask about Miguel' })).toHaveAttribute(
        'data-state',
        'closing',
      ),
    );
    await act(async () => vi.advanceTimersByTimeAsync(180));
    expect(launcher).toHaveFocus();
  });

  it('should close when a visitor clicks outside the assistant', async () => {
    render(<AssistantChat />);
    await openChat();
    await vi.waitFor(() =>
      expect(screen.getByRole('button', { name: 'Close assistant' })).toHaveFocus(),
    );

    fireEvent.pointerDown(document.body);
    await vi.waitFor(() =>
      expect(screen.getByRole('region', { name: 'Ask about Miguel' })).toHaveAttribute(
        'data-state',
        'closing',
      ),
    );
    await act(async () => vi.advanceTimersByTimeAsync(180));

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
  });
});
