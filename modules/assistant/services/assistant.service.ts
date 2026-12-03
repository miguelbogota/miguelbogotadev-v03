import { FieldValue, Timestamp } from 'firebase-admin/firestore';

import { GEMINI_MODEL } from '../config/constants';
import { type AssistantMessage } from '../types/assistant.types';
import { firestore } from '../utilities/firebase.server';
import { portfolioAgent } from './assistant.agent';

/** Stored exchange inside one pseudonymous visitor document. */
type StoredExchange = {
  /** Visitor-authored question. */
  question: string;
  /** Complete generated answer. */
  answer: string;
  /** Gemini model used for the response. */
  model: string;
  /** Server timestamp for the completed exchange. */
  createdAt: Timestamp;
};

/** Provides the grounded Genkit assistant flow and its Firestore memory. */
class AssistantService {
  /**
   * Restores the conversation stored for one pseudonymous request identity.
   *
   * @param visitorId - Salted request-address digest created at the request boundary.
   * @returns Stored messages in conversational order.
   */
  async getMessages(visitorId: string): Promise<AssistantMessage[]> {
    const document = this.getDocument(visitorId);

    if (!document) {
      return [];
    }

    const snapshot = await document.get();

    if (!snapshot.exists) {
      return [];
    }

    const exchanges = (snapshot.data()?.exchanges ?? []) as StoredExchange[];

    return exchanges.flatMap((exchange, index) => [
      { id: `exchange-${index}-question`, role: 'user', content: exchange.question },
      { id: `exchange-${index}-answer`, role: 'assistant', content: exchange.answer },
    ]);
  }

  /**
   * Streams one Genkit answer grounded through portfolio retrieval and recent conversation.
   *
   * @param visitorId - Salted request-address digest used for conversation memory.
   * @param question - Validated visitor question.
   * @returns Plain-text fragments in model delivery order.
   * @throws {Error} When Gemini or portfolio data is unavailable.
   */
  async *stream(visitorId: string, question: string): AsyncGenerator<string> {
    if (!process.env.GEMINI_API_KEY) {
      throw new Error('Gemini is not configured.');
    }

    const history = await this.getMessages(visitorId);
    const chat = portfolioAgent.chat({
      state: {
        sessionId: visitorId,
        // shortcut: retain the latest five exchanges to bound request cost.
        messages: history.slice(-10).map((message) => ({
          role: message.role === 'assistant' ? 'model' : 'user',
          content: [{ text: message.content }],
        })),
      },
    });
    const turn = chat.sendStream(question);

    for await (const chunk of turn.stream) {
      if (chunk.text) {
        yield chunk.text;
      }
    }

    const response = await turn.response;

    if (!response.text) {
      throw new Error('Gemini returned an empty response.');
    }

    try {
      await this.save(visitorId, question, response.text);
    } catch {
      console.error('[assistant] Conversation storage failed.');
    }
  }

  /** Returns the Firestore document for one pseudonymous visitor when Firebase is configured. */
  private getDocument(visitorId: string) {
    if (!process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID) {
      return null;
    }

    return firestore().collection('conversations').doc(visitorId);
  }

  /** Appends one completed exchange and refreshes its 30-day expiry. */
  private async save(visitorId: string, question: string, answer: string): Promise<void> {
    const document = this.getDocument(visitorId);

    if (!document) {
      return;
    }

    const expiresAt = new Date();

    expiresAt.setDate(expiresAt.getDate() + 30);

    const exchange: StoredExchange = {
      question,
      answer,
      model: GEMINI_MODEL,
      createdAt: Timestamp.now(),
    };

    await document.set(
      {
        exchanges: FieldValue.arrayUnion(exchange),
        updatedAt: FieldValue.serverTimestamp(),
        expiresAt: Timestamp.fromDate(expiresAt),
      },
      { merge: true },
    );
  }
}

/** Shared server-side portfolio assistant. */
export const assistantService = new AssistantService();
