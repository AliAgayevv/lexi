import { ApiErrorSchema } from '@lexi/shared';
import type { z } from 'zod';

/** An API call that returned a non-2xx status. `code` comes from the server error body. */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

/** Called whenever an API call answers 401 (session expired or logged out). */
export function onUnauthorized(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => unauthorizedListeners.delete(listener);
}

interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  signal?: AbortSignal;
}

async function send(path: string, options: RequestOptions): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(path, {
      method: options.method ?? 'GET',
      credentials: 'same-origin',
      headers: options.body === undefined ? undefined : { 'Content-Type': 'application/json' },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') throw err;
    throw new ApiRequestError(0, 'NETWORK', 'You appear to be offline. Check your connection.');
  }

  if (res.status === 204) return undefined;
  const data: unknown = await res.json().catch(() => null);

  if (!res.ok) {
    const parsed = ApiErrorSchema.safeParse(data);
    const error = parsed.success
      ? new ApiRequestError(
          res.status,
          parsed.data.error.code,
          parsed.data.error.message,
          parsed.data.error.details,
        )
      : new ApiRequestError(res.status, 'HTTP_ERROR', `Request failed (${res.status})`);
    if (res.status === 401 && !path.startsWith('/api/auth/login')) {
      unauthorizedListeners.forEach((l) => l());
    }
    throw error;
  }
  return data;
}

/** Calls the API and validates the JSON response with a shared zod schema. */
export async function api<S extends z.ZodType>(
  schema: S,
  path: string,
  options: RequestOptions = {},
): Promise<z.output<S>> {
  const data = await send(path, options);
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    console.error('Unexpected API response', path, parsed.error.issues);
    throw new ApiRequestError(500, 'BAD_RESPONSE', 'The server sent an unexpected response.');
  }
  return parsed.data;
}

/** Calls an endpoint that answers 204 No Content. */
export async function apiVoid(path: string, options: RequestOptions = {}): Promise<void> {
  await send(path, options);
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) return error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong.';
}
