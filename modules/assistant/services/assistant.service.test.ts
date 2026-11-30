const openRouterSend = vi.hoisted(() => vi.fn());
const get = vi.hoisted(() => vi.fn());
const set = vi.hoisted(() => vi.fn());
const doc = vi.hoisted(() => vi.fn(() => ({ get, set })));

vi.mock('@openrouter/sdk', () => ({
  OpenRouter: class {
    /** Mocked chat API surface used by the assistant service. */
    chat = { send: openRouterSend };
  },
}));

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

  it('should return the complete published project index', async () => {
    const index = '[{"id":"portfolio"}]';

    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(index)));

    const { assistantService } = await import('./assistant.service');

    await expect(assistantService.getPortfolio()).resolves.toBe(index);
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

  it('should ground a streamed answer in the complete index and retained conversation', async () => {
    vi.stubEnv('OPENROUTER_API_KEY', 'test-key');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(new Response('[{"id":"incident-intelligence"}]')),
    );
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
    openRouterSend.mockResolvedValue(
      (async function* () {
        yield { choices: [{ delta: { content: 'A grounded ' } }] };
        yield { choices: [{ delta: { content: 'answer.' } }] };
      })(),
    );

    const { assistantService } = await import('./assistant.service');
    const chunks: string[] = [];

    for await (const chunk of assistantService.stream('visitor-hash', 'What about incidents?')) {
      chunks.push(chunk);
    }

    expect(chunks).toEqual(['A grounded ', 'answer.']);
    expect(openRouterSend).toHaveBeenCalledWith(
      expect.objectContaining({
        chatRequest: expect.objectContaining({
          messages: expect.arrayContaining([
            expect.objectContaining({
              role: 'system',
              content: expect.stringContaining('incident-intelligence'),
            }),
            { role: 'user', content: 'What does Miguel build?' },
            { role: 'assistant', content: 'Reliable software.' },
          ]),
          maxCompletionTokens: 250,
          stream: true,
        }),
      }),
      { timeoutMs: 20_000 },
    );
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
