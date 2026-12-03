const sendStream = vi.hoisted(() => vi.fn());
const chat = vi.hoisted(() => vi.fn(() => ({ sendStream })));
const get = vi.hoisted(() => vi.fn());
const set = vi.hoisted(() => vi.fn());
const doc = vi.hoisted(() => vi.fn(() => ({ get, set })));

vi.mock('./assistant.agent', () => ({ portfolioAgent: { chat } }));

vi.mock('firebase-admin/firestore', () => ({
  FieldValue: {
    arrayUnion: (value: unknown) => ({ arrayUnion: value }),
    serverTimestamp: () => 'server-time',
  },
  Timestamp: { fromDate: (date: Date) => date, now: () => 'created-time' },
}));

vi.mock('../utilities/firebase.server', () => ({
  firestore: () => ({ collection: () => ({ doc }) }),
}));

describe('assistantService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv('NEXT_PUBLIC_FIREBASE_PROJECT_ID', 'portfolio-test');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('should restore conversation messages from the pseudonymous visitor document', async () => {
    get.mockResolvedValue({
      exists: true,
      data: () => ({
        exchanges: [
          {
            question: 'What does Miguel build?',
            answer: 'Reliable software.',
            model: 'test/model',
          },
        ],
      }),
    });

    const { assistantService } = await import('./assistant.service');

    await expect(assistantService.getMessages('visitor-hash')).resolves.toEqual([
      { id: 'exchange-0-question', role: 'user', content: 'What does Miguel build?' },
      { id: 'exchange-0-answer', role: 'assistant', content: 'Reliable software.' },
    ]);
    expect(doc).toHaveBeenCalledWith('visitor-hash');
  });

  it('should give the model retrieval tools without injecting the complete project index', async () => {
    vi.stubEnv('GEMINI_API_KEY', 'test-key');
    get.mockResolvedValue({
      exists: true,
      data: () => ({
        exchanges: [
          {
            question: 'What does Miguel build?',
            answer: 'Reliable software.',
            model: 'test/model',
          },
        ],
      }),
    });
    set.mockResolvedValue(undefined);
    sendStream.mockReturnValue({
      stream: (async function* () {
        yield { text: 'A grounded ' };
        yield { text: 'answer.' };
      })(),
      response: Promise.resolve({ text: 'A grounded answer.' }),
    });

    const { assistantService } = await import('./assistant.service');
    const chunks: string[] = [];

    for await (const chunk of assistantService.stream('visitor-hash', 'What about incidents?')) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual(['A grounded ', 'answer.']);
    expect(chat).toHaveBeenCalledWith({
      state: {
        sessionId: 'visitor-hash',
        messages: [
          { role: 'user', content: [{ text: 'What does Miguel build?' }] },
          { role: 'model', content: [{ text: 'Reliable software.' }] },
        ],
      },
    });
    expect(sendStream).toHaveBeenCalledWith('What about incidents?');
    expect(set).toHaveBeenCalledWith(
      expect.objectContaining({
        exchanges: {
          arrayUnion: expect.objectContaining({
            question: 'What about incidents?',
            answer: 'A grounded answer.',
          }),
        },
      }),
      { merge: true },
    );
  });
});
