/**
 * Centralized API Client
 * ══════════════════════
 * Production-grade API client with:
 *  - Endpoint-specific timeouts
 *  - Automatic retry with exponential backoff (network / 5xx only)
 *  - AbortController integration for request cancellation
 *  - User-friendly error messages
 *  - Centralized logging
 */

import axios, {
  AxiosError,
  AxiosInstance,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from "axios";
import {
  ChatResponse,
  Document,
  SystemStatus,
  AnalyticsData,
  CalculatorResult,
} from "@/types";
import {
  logRequest,
  logResponse,
  logError,
  logCancelled,
} from "./apiLogger";

export interface BackendVersionInfo {
  name: string;
  version: string;
  environment: string;
  python: string;
  langgraph: string;
  documents: number;
  vectors: number;
  components: Record<string, boolean>;
  startup_time: string;
  warnings: string[];
  build: {
    git_commit: string;
    build_date: string;
    deployment: string;
  };
  status: string;
}

// ── Base URL ────────────────────────────────────────────────────────────────
// In development, the Next.js API proxy forwards /api/* → FastAPI.
// In production (Vercel), vercel.json rewrites handle the same.
const API_URL = "/api";

// ── Timeout map ─────────────────────────────────────────────────────────────
const ENDPOINT_TIMEOUTS: Record<string, number> = {
  "/health": 3_000,
  "/calculator": 5_000,
  "/status": 5_000,
  "/analytics": 5_000,
  "/workflow": 5_000,
  "/chat": 60_000,
  "/upload": 120_000,
};
const DEFAULT_TIMEOUT = 10_000;

function getTimeoutForUrl(url: string): number {
  for (const [pattern, timeout] of Object.entries(ENDPOINT_TIMEOUTS)) {
    if (url.includes(pattern)) return timeout;
  }
  return DEFAULT_TIMEOUT;
}

// ── Retry configuration ─────────────────────────────────────────────────────
const MAX_RETRIES = 3;
const RETRY_BASE_DELAY_MS = 1_000;

function isRetryable(error: AxiosError): boolean {
  // Don't retry if the request was intentionally cancelled
  if (axios.isCancel(error)) return false;

  // Retry network errors (no response received)
  if (!error.response) return true;

  // Retry 5xx server errors (temporary backend issues)
  const status = error.response.status;
  return status >= 500 && status < 600;
}

function shouldNotRetryStatus(status: number | undefined): boolean {
  // 4xx errors should never be retried — they're validation/auth issues
  if (!status) return false;
  return status >= 400 && status < 500;
}

// ── Human-friendly error messages ───────────────────────────────────────────
export function getErrorMessage(error: unknown): string {
  if (axios.isCancel(error)) {
    return "Request was cancelled.";
  }

  if (error instanceof AxiosError) {
    // No response at all — network error
    if (!error.response) {
      if (error.code === "ECONNABORTED") {
        return "Request timed out. The server may be busy — please try again.";
      }
      return "Unable to connect to the AI server. Please ensure the backend is running.";
    }

    const status = error.response.status;
    const detail =
      error.response.data?.detail ||
      error.response.data?.message;

    switch (status) {
      case 400:
        return detail || "Invalid request. Please check your input and try again.";
      case 404:
        return "The requested resource was not found.";
      case 413:
        return "The file is too large. Please try a smaller file.";
      case 422:
        return detail || "Validation error. Please check your input.";
      case 429:
        return "Too many requests. Please wait a moment and try again.";
      case 500:
        return detail || "An internal server error occurred. Please try again later.";
      case 502:
      case 503:
        return "The AI server is temporarily unavailable. It may be restarting — please wait a moment.";
      case 504:
        return "The request timed out. The AI is taking longer than expected — please try again.";
      default:
        return detail || `Server error (${status}). Please try again.`;
    }
  }

  if (error instanceof Error) {
    return error.message;
  }

  return "An unexpected error occurred. Please try again.";
}

// ── Axios instance ──────────────────────────────────────────────────────────
const api: AxiosInstance = axios.create({
  baseURL: API_URL,
  headers: {
    "Content-Type": "application/json",
  },
});

// ── In-process token store (written by apiClient module) ─────────────────
// We read from the same variable that apiClient.ts manages so that all
// outgoing axios requests automatically carry the current access token.
let _currentToken: string | null = null;
export function injectAxiosToken(token: string | null) {
  _currentToken = token;
}

// Attach a unique log ID and Authorization header to each request
api.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const method = config.method?.toUpperCase() || "GET";
  const url = config.url || "";
  (config as any).__logId = logRequest(method, url);

  // Set endpoint-specific timeout if not already overridden
  if (!config.timeout) {
    config.timeout = getTimeoutForUrl(url);
  }

  // Attach Bearer token when available
  if (_currentToken && !config.headers["Authorization"]) {
    config.headers["Authorization"] = `Bearer ${_currentToken}`;
  }

  return config;
});

// Log responses and errors
api.interceptors.response.use(
  (response) => {
    const logId = (response.config as any).__logId;
    if (logId) logResponse(logId, response.status);
    return response;
  },
  (error: AxiosError) => {
    const logId = (error.config as any)?.__logId;
    if (logId) {
      if (axios.isCancel(error)) {
        logCancelled(logId);
      } else {
        logError(
          logId,
          error.message,
          error.response?.status
        );
      }
    }
    return Promise.reject(error);
  }
);

// ── Retry wrapper ───────────────────────────────────────────────────────────
async function requestWithRetry<T>(
  requestFn: (signal?: AbortSignal) => Promise<T>,
  signal?: AbortSignal
): Promise<T> {
  let lastError: unknown;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await requestFn(signal);
    } catch (error) {
      lastError = error;

      // Don't retry cancelled requests
      if (axios.isCancel(error)) throw error;

      // Don't retry client errors (4xx)
      if (
        error instanceof AxiosError &&
        shouldNotRetryStatus(error.response?.status)
      ) {
        throw error;
      }

      // Don't retry if we've exhausted attempts
      if (attempt >= MAX_RETRIES) break;

      // Don't retry non-retryable errors
      if (error instanceof AxiosError && !isRetryable(error)) break;

      // Exponential backoff: 1s, 2s, 4s
      const delay = RETRY_BASE_DELAY_MS * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  throw lastError;
}

// ── Public API ──────────────────────────────────────────────────────────────
export const apiService = {
  // ── Health Check ────────────────────────────────────────────────────────
  async healthCheck(signal?: AbortSignal): Promise<{ status: string }> {
    const response = await api.get<{ status: string }> ("/health", { signal });
    return response.data;
  },

  async getVersion(signal?: AbortSignal): Promise<BackendVersionInfo> {
    const response = await api.get<BackendVersionInfo>("/version", { signal });
    return response.data;
  },

  // ── Chat ────────────────────────────────────────────────────────────────
  async chat(
    query: string,
    threadId: string = "default",
    signal?: AbortSignal
  ): Promise<ChatResponse> {
    return requestWithRetry(async (sig) => {
      const response = await api.post<ChatResponse>(
        "/chat",
        { query, thread_id: threadId },
        { signal: sig || signal }
      );
      return response.data;
    }, signal);
  },

  async clearMemory(): Promise<void> {
    await requestWithRetry(async () => {
      await api.post("/clear-memory");
    });
  },

  // ── Documents ───────────────────────────────────────────────────────────
  async listDocuments(): Promise<Document[]> {
    return requestWithRetry(async () => {
      const response = await api.get<Document[]>("/documents");
      return response.data;
    });
  },

  async getDocument(id: string): Promise<Document> {
    return requestWithRetry(async () => {
      const response = await api.get<Document>(`/documents/${id}`);
      return response.data;
    });
  },

  async deleteDocument(id: string): Promise<void> {
    await api.delete(`/documents/${id}`);
  },

  async uploadDocument(
    file: File,
    title: string,
    category: string,
    organization: string,
    signal?: AbortSignal
  ) {
    const formData = new FormData();
    formData.append("file", file);
    formData.append("title", title);
    formData.append("category", category);
    formData.append("organization", organization);

    const response = await api.post("/upload", formData, {
      headers: { "Content-Type": "multipart/form-data" },
      timeout: ENDPOINT_TIMEOUTS["/upload"],
      signal,
    });
    return response.data;
  },

  // ── Status & Analytics ─────────────────────────────────────────────────
  async getSystemStatus(): Promise<SystemStatus> {
    return requestWithRetry(async () => {
      const response = await api.get<SystemStatus>("/status");
      return response.data;
    });
  },

  async getAnalytics(): Promise<AnalyticsData> {
    return requestWithRetry(async () => {
      const response = await api.get<AnalyticsData>("/analytics");
      return response.data;
    });
  },

  async getWorkflowTopology() {
    return requestWithRetry(async () => {
      const response = await api.get("/workflow");
      return response.data;
    });
  },

  // ── Calculator ─────────────────────────────────────────────────────────
  async calculate(data: any): Promise<CalculatorResult> {
    return requestWithRetry(async () => {
      const response = await api.post<CalculatorResult>("/calculator", data);
      return response.data;
    });
  },
};
