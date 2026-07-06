/**
 * Connection Manager
 * ══════════════════
 * Singleton that monitors backend availability and exposes a global
 * connection state. Used by the ConnectionProvider and useConnection hook.
 *
 * States:
 *   connecting   — initial boot, first health check in progress
 *   connected    — backend is reachable
 *   reconnecting — was connected, now retrying after a failure
 *   offline      — health checks have failed repeatedly
 */

import { apiService } from "./api";

export type ConnectionState =
  | "connecting"
  | "connected"
  | "reconnecting"
  | "offline";

export type ConnectionListener = (state: ConnectionState) => void;

const POLL_INTERVAL_CONNECTED = 15_000; // 15 s when healthy
const POLL_INTERVAL_RETRY = 5_000; // 5 s when retrying
const MAX_CONSECUTIVE_FAILURES = 3; // go to "offline" after N fails

class ConnectionManager {
  private state: ConnectionState = "connecting";
  private listeners: Set<ConnectionListener> = new Set();
  private intervalId: ReturnType<typeof setInterval> | null = null;
  private failureCount = 0;
  private started = false;
  private lastChecked: Date | null = null;

  /** Start monitoring (idempotent). */
  start(): void {
    if (this.started) return;
    this.started = true;
    this.check(); // immediate first check
    this.schedulePolling();
  }

  /** Stop monitoring and clean up. */
  stop(): void {
    this.started = false;
    if (this.intervalId) {
      clearInterval(this.intervalId);
      this.intervalId = null;
    }
  }

  /** Get current state. */
  getState(): ConnectionState {
    return this.state;
  }

  /** Get last check timestamp. */
  getLastChecked(): Date | null {
    return this.lastChecked;
  }

  /** Subscribe to state changes. Returns an unsubscribe function. */
  subscribe(listener: ConnectionListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Returns a Promise that resolves once the backend is reachable. */
  waitForReady(): Promise<void> {
    if (this.state === "connected") return Promise.resolve();

    return new Promise((resolve) => {
      const unsubscribe = this.subscribe((state) => {
        if (state === "connected") {
          unsubscribe();
          resolve();
        }
      });
    });
  }

  /** Force an immediate backend readiness check. */
  async check(): Promise<boolean> {
    try {
      const version = await apiService.getVersion();
      this.lastChecked = new Date();
      this.failureCount = 0;

      const criticalComponentsReady =
        version.components?.mongodb &&
        version.components?.chromadb &&
        version.components?.langgraph;

      if (version.status === "ready" && criticalComponentsReady) {
        this.setState("connected");
        return true;
      }

      if (this.state === "connected") {
        this.setState("reconnecting");
      } else if (this.state === "connecting") {
        this.setState("connecting");
      }
      return false;
    } catch {
      this.lastChecked = new Date();
      this.failureCount++;

      if (this.state === "connecting") {
        // Stay in "connecting" until first success or too many failures
        if (this.failureCount >= MAX_CONSECUTIVE_FAILURES) {
          this.setState("offline");
        }
      } else if (this.state === "connected") {
        this.setState("reconnecting");
      } else if (this.failureCount >= MAX_CONSECUTIVE_FAILURES) {
        this.setState("offline");
      }

      return false;
    }
  }

  // ── Private ────────────────────────────────────────────────────────────

  private setState(newState: ConnectionState): void {
    if (this.state === newState) return;
    this.state = newState;
    this.listeners.forEach((fn) => fn(newState));

    // Re-schedule polling with the appropriate interval
    this.schedulePolling();
  }

  private schedulePolling(): void {
    if (this.intervalId) {
      clearInterval(this.intervalId);
    }
    if (!this.started) return;

    const interval =
      this.state === "connected"
        ? POLL_INTERVAL_CONNECTED
        : POLL_INTERVAL_RETRY;

    this.intervalId = setInterval(() => this.check(), interval);
  }
}

// Singleton export
export const connectionManager = new ConnectionManager();
