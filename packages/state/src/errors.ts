/**
 * Machines surface copy, not error objects. XState delivers rejected promises
 * in several shapes (Error, string, serialised error, nested `data`), so the
 * unwrapping lives in one place instead of six slightly different `instanceof`
 * checks.
 */
export function errorMessage(error: unknown, fallback: string, depth = 0): string {
  if (depth > 3) return fallback;

  if (typeof error === 'string' && error.trim().length > 0) return error;
  if (error && typeof error === 'object') {
    const record = error as { message?: unknown; data?: unknown };
    if (typeof record.message === 'string' && record.message.trim().length > 0) return record.message;
    if (record.data !== undefined) return errorMessage(record.data, fallback, depth + 1);
  }
  return fallback;
}
