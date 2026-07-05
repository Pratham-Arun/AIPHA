/**
 * ConnectionProvider
 * ══════════════════
 * Wraps application children with a backend readiness gate.
 *
 * - On mount, performs a health check.
 * - If the backend is not ready → shows a fullscreen loading overlay.
 * - Once ready → renders children.
 * - If the backend goes offline mid-session → shows a reconnection banner
 *   (non-blocking).
 */

"use client";

import { useConnection } from "@/hooks/useConnection";
import { motion, AnimatePresence } from "framer-motion";
import { Activity, CheckCircle2, Loader2, WifiOff, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useEffect, useState } from "react";

interface ConnectionProviderProps {
  children: React.ReactNode;
}

// Simulated boot steps for visual feedback
const BOOT_STEPS = [
  { label: "Connecting to Backend...", delay: 0 },
  { label: "Loading AI Components...", delay: 800 },
  { label: "Preparing Medical Knowledge Base...", delay: 1600 },
  { label: "Initializing Health Agents...", delay: 2400 },
];

export function ConnectionProvider({ children }: ConnectionProviderProps) {
  const { status, isReady, retry } = useConnection();
  const [hasEverConnected, setHasEverConnected] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  // Track whether we've ever connected
  useEffect(() => {
    if (isReady && !hasEverConnected) {
      setHasEverConnected(true);
    }
  }, [isReady, hasEverConnected]);

  // Animate through boot steps while connecting
  useEffect(() => {
    if (hasEverConnected) return;

    const timers = BOOT_STEPS.map((step, index) =>
      setTimeout(() => setCurrentStep(index), step.delay)
    );

    return () => timers.forEach(clearTimeout);
  }, [hasEverConnected]);

  // ── First-time loading gate ─────────────────────────────────────────────
  if (!hasEverConnected) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-background">
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="flex flex-col items-center gap-8 max-w-md px-6 text-center"
        >
          {/* Logo */}
          <motion.div
            animate={{ rotate: [0, 360] }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
            className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary"
          >
            <Activity className="h-8 w-8" />
          </motion.div>

          <div>
            <h1 className="text-2xl font-bold tracking-tight mb-2">
              Initializing AI Health Assistant
            </h1>
            <p className="text-sm text-muted-foreground">
              Setting up your intelligent medical companion...
            </p>
          </div>

          {/* Boot steps */}
          <div className="w-full space-y-3">
            {BOOT_STEPS.map((step, index) => (
              <motion.div
                key={step.label}
                initial={{ opacity: 0, x: -10 }}
                animate={{
                  opacity: index <= currentStep ? 1 : 0.3,
                  x: 0,
                }}
                transition={{ duration: 0.3, delay: step.delay / 1000 }}
                className="flex items-center gap-3 text-sm"
              >
                {index < currentStep || (index === currentStep && isReady) ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                ) : index === currentStep ? (
                  <Loader2 className="h-4 w-4 animate-spin text-primary shrink-0" />
                ) : (
                  <div className="h-4 w-4 rounded-full border border-muted-foreground/30 shrink-0" />
                )}
                <span
                  className={
                    index <= currentStep
                      ? "text-foreground"
                      : "text-muted-foreground/50"
                  }
                >
                  {step.label}
                </span>
              </motion.div>
            ))}

            {/* Ready state */}
            <AnimatePresence>
              {isReady && (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex items-center gap-3 text-sm pt-2"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                  <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                    Ready
                  </span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Offline state — show retry */}
          {status === "offline" && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex flex-col items-center gap-3 pt-4"
            >
              <Button
                variant="outline"
                size="sm"
                onClick={() => retry()}
                className="gap-2"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry Connection
              </Button>
            </motion.div>
          )}
        </motion.div>
      </div>
    );
  }

  // ── Post-connection: render app + optional reconnection banner ─────────
  return (
    <>
      {/* Reconnection banner (non-blocking) */}
      <AnimatePresence>
        {(status === "reconnecting" || status === "offline") && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="overflow-hidden"
          >
            <div
              className={`flex items-center justify-center gap-3 px-4 py-2 text-sm font-medium ${
                status === "offline"
                  ? "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                  : "bg-amber-500/10 text-amber-600 dark:text-amber-400"
              }`}
            >
              {status === "offline" ? (
                <WifiOff className="h-4 w-4" />
              ) : (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              <span>
                {status === "offline"
                  ? "Reconnecting..."
                  : "Reconnecting to the backend..."}
              </span>
              {status === "offline" && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => retry()}
                  className="h-6 px-2 text-xs"
                >
                  Retry
                </Button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      {children}
    </>
  );
}
