/**
 * API Request Logger
 * ══════════════════
 * Lightweight request/response logger for debugging and monitoring.
 * Stores the last 50 requests in a circular buffer accessible via browser DevTools.
 *
 * Usage: `window.__AIPHA_API_LOG` in the browser console.
 */

export interface ApiLogEntry {
  id: string;
  method: string;
  endpoint: string;
  requestTimestamp: number;
  responseTimestamp?: number;
  latencyMs?: number;
  status?: number;
  error?: string;
  cancelled?: boolean;
}

const MAX_LOG_SIZE = 50;
const logBuffer: ApiLogEntry[] = [];

/** Expose the log buffer on `window` for DevTools access (client-side only). */
if (typeof window !== "undefined") {
  (window as any).__AIPHA_API_LOG = logBuffer;
}

let logCounter = 0;

/** Create a new log entry when a request starts. Returns the entry ID. */
export function logRequest(method: string, endpoint: string): string {
  const id = `req_${++logCounter}`;
  const entry: ApiLogEntry = {
    id,
    method: method.toUpperCase(),
    endpoint,
    requestTimestamp: Date.now(),
  };

  logBuffer.push(entry);

  // Trim to MAX_LOG_SIZE
  if (logBuffer.length > MAX_LOG_SIZE) {
    logBuffer.shift();
  }

  if (process.env.NODE_ENV === "development") {
    console.log(`[API] → ${entry.method} ${entry.endpoint}`);
  }

  return id;
}

/** Update a log entry when the response arrives. */
export function logResponse(id: string, status: number): void {
  const entry = logBuffer.find((e) => e.id === id);
  if (!entry) return;

  entry.responseTimestamp = Date.now();
  entry.latencyMs = entry.responseTimestamp - entry.requestTimestamp;
  entry.status = status;

  if (process.env.NODE_ENV === "development") {
    console.log(
      `[API] ← ${entry.method} ${entry.endpoint} — ${status} (${entry.latencyMs}ms)`
    );
  }
}

/** Update a log entry when an error occurs. */
export function logError(id: string, error: string, status?: number): void {
  const entry = logBuffer.find((e) => e.id === id);
  if (!entry) return;

  entry.responseTimestamp = Date.now();
  entry.latencyMs = entry.responseTimestamp - entry.requestTimestamp;
  entry.status = status;
  entry.error = error;

  if (process.env.NODE_ENV === "development") {
    console.warn(
      `[API] ✕ ${entry.method} ${entry.endpoint} — ${error} (${entry.latencyMs}ms)`
    );
  }
}

/** Mark a log entry as cancelled. */
export function logCancelled(id: string): void {
  const entry = logBuffer.find((e) => e.id === id);
  if (!entry) return;

  entry.responseTimestamp = Date.now();
  entry.latencyMs = entry.responseTimestamp - entry.requestTimestamp;
  entry.cancelled = true;

  if (process.env.NODE_ENV === "development") {
    console.log(
      `[API] ⊘ ${entry.method} ${entry.endpoint} — cancelled (${entry.latencyMs}ms)`
    );
  }
}

/** Get all log entries (most recent last). */
export function getApiLog(): readonly ApiLogEntry[] {
  return logBuffer;
}
