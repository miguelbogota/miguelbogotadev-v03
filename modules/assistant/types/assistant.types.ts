/** One visible message in the portfolio assistant conversation. */
export type AssistantMessage = {
  /** Stable client identity used as the React key. */
  id: string;
  /** Speaker represented by the message. */
  role: 'user' | 'assistant';
  /** Plain-text message content. */
  content: string;
};
