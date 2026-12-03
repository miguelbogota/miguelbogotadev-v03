/** Maximum visitor question length accepted by the server and UI. */
export const ASSISTANT_QUESTION_MAX_LENGTH = 400;

/** Browser key containing recent assistant request timestamps. */
export const ASSISTANT_REQUEST_STORAGE_KEY = 'portfolio-assistant-requests';

/** Fast Gemini model used by the public portfolio assistant. */
export const GEMINI_MODEL = process.env.GEMINI_MODEL ?? 'gemini-3.5-flash-lite';
