/**
 * useConnection — React hook for backend connection state.
 *
 * Usage:
 *   const { status, isReady, lastChecked, retry } = useConnection();
 */

"use client";

import { useState, useEffect, useCallback } from "react";
import {
  connectionManager,
  ConnectionState,
} from "@/services/connectionManager";

export interface UseConnectionReturn {
  /** Current connection state. */
  status: ConnectionState;
  /** True when backend is reachable. */
  isReady: boolean;
  /** Timestamp of the last health check. */
  lastChecked: Date | null;
  /** Force an immediate health check. */
  retry: () => Promise<boolean>;
}

export function useConnection(): UseConnectionReturn {
  const [status, setStatus] = useState<ConnectionState>(
    connectionManager.getState()
  );
  const [lastChecked, setLastChecked] = useState<Date | null>(
    connectionManager.getLastChecked()
  );

  useEffect(() => {
    // Start the manager if not already started
    connectionManager.start();

    const unsubscribe = connectionManager.subscribe((newState) => {
      setStatus(newState);
      setLastChecked(connectionManager.getLastChecked());
    });

    // Sync initial state
    setStatus(connectionManager.getState());
    setLastChecked(connectionManager.getLastChecked());

    return unsubscribe;
  }, []);

  const retry = useCallback(async () => {
    return connectionManager.check();
  }, []);

  return {
    status,
    isReady: status === "connected",
    lastChecked,
    retry,
  };
}
