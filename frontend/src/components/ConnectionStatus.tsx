/**
 * ConnectionStatus — A non-intrusive indicator of backend availability.
 *
 * Renders a small colored dot + label in the sidebar/header area.
 * Auto-fades when connected; stays visible when there's a problem.
 */

"use client";

import { useConnection } from "@/hooks/useConnection";
import { motion, AnimatePresence } from "framer-motion";
import { RefreshCw, Wifi, WifiOff } from "lucide-react";
import { Button } from "@/components/ui/button";

const statusConfig = {
  connected: {
    color: "bg-emerald-500",
    ping: true,
    label: "Connected",
    icon: Wifi,
    showRetry: false,
  },
  connecting: {
    color: "bg-amber-500",
    ping: true,
    label: "Connecting...",
    icon: Wifi,
    showRetry: false,
  },
  reconnecting: {
    color: "bg-orange-500",
    ping: true,
    label: "Reconnecting...",
    icon: RefreshCw,
    showRetry: true,
  },
  offline: {
    color: "bg-rose-500",
    ping: false,
    label: "Backend Offline",
    icon: WifiOff,
    showRetry: true,
  },
} as const;

export function ConnectionStatus() {
  const { status, retry } = useConnection();
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={status}
        initial={{ opacity: 0, y: -4 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 4 }}
        transition={{ duration: 0.2 }}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-medium"
      >
        {/* Status dot */}
        <span className="relative flex h-2 w-2 shrink-0">
          {config.ping && (
            <span
              className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${config.color}`}
            />
          )}
          <span
            className={`relative inline-flex h-2 w-2 rounded-full ${config.color}`}
          />
        </span>

        {/* Label */}
        <span className="text-muted-foreground flex items-center gap-1.5">
          <Icon className="h-3 w-3" />
          {config.label}
        </span>

        {/* Retry button */}
        {config.showRetry && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => retry()}
            className="h-5 px-1.5 text-[10px] hover:bg-muted"
          >
            Retry
          </Button>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
