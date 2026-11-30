/** Maximum visitor question length accepted by the server and UI. */
export const ASSISTANT_QUESTION_MAX_LENGTH = 400;

/** Maximum generated tokens requested from OpenRouter. */
export const ASSISTANT_OUTPUT_TOKEN_LIMIT = 250;

/** Low-cost default model that can be overridden by a server environment value. */
export const OPENROUTER_MODEL = process.env.OPENROUTER_MODEL ?? 'google/gemini-2.5-flash-lite';
