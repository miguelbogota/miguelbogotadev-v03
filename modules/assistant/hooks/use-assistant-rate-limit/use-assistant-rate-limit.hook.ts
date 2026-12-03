'use client';

import { useCallback, useEffect, useState } from 'react';

import { CHAT_REQUEST_LIMITS } from '@/modules/shared';

import { ASSISTANT_REQUEST_STORAGE_KEY } from '../../config/constants';

/** Rolling minute duration used by the browser quota. */
const MINUTE_WINDOW = 60_000;

/** Rolling day duration used by the browser quota. */
const DAY_WINDOW = 86_400_000;

/** Client-side assistant quota currently preventing another request. */
export type AssistantRateLimit = 'minute' | 'day' | null;

/** Blocking quota and the time at which it expires. */
type RateLimitState = {
  type: Exclude<AssistantRateLimit, null>;
  expiresAt: number;
};

/** Reads valid request timestamps from the rolling daily window. */
function getRequests(): number[] {
  try {
    const value: unknown = JSON.parse(
      window.localStorage.getItem(ASSISTANT_REQUEST_STORAGE_KEY) ?? '[]',
    );
    const now = Date.now();

    return Array.isArray(value)
      ? value
          .filter(
            (timestamp): timestamp is number =>
              typeof timestamp === 'number' &&
              timestamp > now - DAY_WINDOW &&
              timestamp <= now,
          )
          .sort((left, right) => left - right)
      : [];
  } catch {
    return [];
  }
}

/** Returns the active quota and its exact expiry time. */
function getRateLimit(requests: number[]): RateLimitState | null {
  if (requests.length >= CHAT_REQUEST_LIMITS.day) {
    return { type: 'day', expiresAt: requests[0] + DAY_WINDOW };
  }

  const minuteRequests = requests.filter(
    (timestamp) => timestamp > Date.now() - MINUTE_WINDOW,
  );

  return minuteRequests.length >= CHAT_REQUEST_LIMITS.minute
    ? { type: 'minute', expiresAt: minuteRequests[0] + MINUTE_WINDOW }
    : null;
}

/** Saves request timestamps when browser storage is available. */
function saveRequests(requests: number[]): void {
  try {
    window.localStorage.setItem(ASSISTANT_REQUEST_STORAGE_KEY, JSON.stringify(requests));
  } catch {
    // The server limiter remains authoritative when browser storage is unavailable.
  }
}

/** Owns the browser-side assistant quota used for immediate visitor feedback. */
export function useAssistantRateLimit() {
  const [isRateLimitReady, setIsRateLimitReady] = useState(false);
  const [limit, setLimit] = useState<RateLimitState | null>(null);

  /** Refreshes the visible quota from the shared browser storage value. */
  const refresh = useCallback(() => {
    const requests = getRequests();

    saveRequests(requests);
    setLimit(getRateLimit(requests));
    setIsRateLimitReady(true);
  }, []);

  useEffect(() => {
    refresh();
    window.addEventListener('storage', refresh);

    return () => window.removeEventListener('storage', refresh);
  }, [refresh]);

  useEffect(() => {
    if (!limit) {
      return;
    }

    const timeout = window.setTimeout(refresh, Math.max(0, limit.expiresAt - Date.now()) + 50);

    return () => window.clearTimeout(timeout);
  }, [limit, refresh]);

  /** Reserves a request before the chat starts its network call. */
  const reserveRequest = useCallback((): boolean => {
    if (!isRateLimitReady) {
      return false;
    }

    const requests = getRequests();
    const currentLimit = getRateLimit(requests);

    if (currentLimit) {
      setLimit(currentLimit);
      return false;
    }

    const nextRequests = [...requests, Date.now()];

    saveRequests(nextRequests);
    setLimit(getRateLimit(nextRequests));

    return true;
  }, [isRateLimitReady]);

  return {
    isRateLimitReady,
    rateLimit: limit?.type ?? null,
    reserveRequest,
  };
}
