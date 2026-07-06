/**
 * ErrorDisplay — Reusable, user-friendly error card.
 *
 * Replaces raw error strings with an actionable, styled component.
 */

"use client";

import { AlertCircle, RefreshCw, LayoutDashboard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import Link from "next/link";
import { getErrorMessage } from "@/services/api";

interface ErrorDisplayProps {
  /** The raw error object or a string message. */
  error: unknown;
  /** Optional custom title. Defaults to "Something went wrong". */
  title?: string;
  /** Called when the user clicks "Retry". Omit to hide the button. */
  onRetry?: () => void;
  /** Show a link to the dashboard for troubleshooting. Default: true. */
  showDashboardLink?: boolean;
  /** Compact mode — inline alert instead of a card. */
  compact?: boolean;
}

export function ErrorDisplay({
  error,
  title = "Something went wrong",
  onRetry,
  showDashboardLink = true,
  compact = false,
}: ErrorDisplayProps) {
  const message =
    typeof error === "string" ? error : getErrorMessage(error);

  if (compact) {
    return (
      <div className="flex items-start gap-3 p-4 rounded-lg bg-destructive/10 border border-destructive/20">
        <AlertCircle className="h-5 w-5 text-destructive shrink-0 mt-0.5" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-destructive">{title}</p>
          <p className="text-sm text-muted-foreground mt-1">{message}</p>
          {onRetry && (
            <Button
              variant="outline"
              size="sm"
              onClick={onRetry}
              className="mt-3 h-7 text-xs gap-1.5"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </Button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-center justify-center py-16 px-4">
      <Card className="max-w-md w-full border-destructive/20">
        <CardContent className="pt-8 pb-6 px-6 flex flex-col items-center text-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-destructive/10">
            <AlertCircle className="h-7 w-7 text-destructive" />
          </div>

          <div>
            <h3 className="text-lg font-semibold mb-1">{title}</h3>
            <p className="text-sm text-muted-foreground leading-relaxed">
              {message}
            </p>
          </div>

          <div className="flex items-center gap-3 pt-2">
            {onRetry && (
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                className="gap-1.5"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </Button>
            )}
            {showDashboardLink && (
              <Link href="/dashboard">
                <Button variant="ghost" size="sm" className="gap-1.5">
                  <LayoutDashboard className="h-3.5 w-3.5" />
                  View Dashboard
                </Button>
              </Link>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
