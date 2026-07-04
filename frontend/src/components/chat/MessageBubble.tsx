"use client"

import { useState, useCallback } from "react"
import { Message } from "@/types"
import { cn } from "@/lib/utils"
import { cleanResponse } from "@/lib/cleanResponse"
import { Activity, User, Copy, Check, BookOpen, BarChart2, ChevronDown, ChevronRight, FileText, Search, Layers, Filter, Zap, Database } from "lucide-react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import rehypeHighlight from "rehype-highlight"
import { Button } from "@/components/ui/button"
import { Progress } from "@/components/ui/progress"
import "highlight.js/styles/github-dark.css"

interface MessageBubbleProps {
  message: Message
}

// ── R1: strip metadata injected by the Python formatter ─────────────────────
// (cleanResponse handles all 4 patterns; see lib/cleanResponse.ts)

// ── Confidence badge helper ──────────────────────────────────────────────────
function ConfidenceBadge({ confidence }: { confidence: string }) {
  const color =
    confidence === "High"
      ? "text-emerald-600 bg-emerald-500/10"
      : confidence === "Medium"
      ? "text-amber-600 bg-amber-500/10"
      : "text-rose-600 bg-rose-500/10"
  return (
    <span className={cn("text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded", color)}>
      {confidence}
    </span>
  )
}

export function MessageBubble({ message }: MessageBubbleProps) {
  const isUser = message.role === "user"
  const m = message.metadata

  // R7: independent panel state
  const [sourcesOpen, setSourcesOpen] = useState(false)
  const [detailsOpen, setDetailsOpen] = useState(false)

  // R4: copy button state
  const [copied, setCopied] = useState(false)

  // Derived values
  const cleanedContent = isUser ? message.content : cleanResponse(message.content)
  const sources = m?.sources ?? []
  const hasSources = sources.length > 0
  const metrics = m?.hybrid_search_metrics
  const hasMetrics = !!(metrics && Object.keys(metrics).length > 0)
  const processingTime = m?.processing_time

  // R4: copy clean answer to clipboard
  const handleCopy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(cleanedContent)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // R4: fail silently
    }
  }, [cleanedContent])

  return (
    <div className={cn("flex w-full mt-4 space-x-3 max-w-3xl mx-auto px-4", isUser ? "justify-end" : "justify-start")}>

      {/* AI avatar */}
      {!isUser && (
        <div className="flex-shrink-0 mt-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Activity className="h-5 w-5" />
          </div>
        </div>
      )}

      <div className={cn("flex flex-col gap-1 max-w-[85%]", isUser ? "items-end" : "items-start")}>

        {/* ── Layer 1: main bubble — R2: clean answer only ─────────────────── */}
        <div
          className={cn(
            "rounded-2xl px-5 py-3 text-sm shadow-sm",
            isUser
              ? "bg-primary text-primary-foreground rounded-tr-none"
              : "bg-muted/50 border rounded-tl-none prose prose-sm dark:prose-invert max-w-none"
          )}
        >
          {isUser ? (
            <p className="whitespace-pre-wrap">{message.content}</p>
          ) : (
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              rehypePlugins={[rehypeHighlight]}
              components={{
                a: ({ node, ...props }) => (
                  <a {...props} className="text-primary hover:underline" target="_blank" rel="noopener noreferrer" />
                ),
                table: ({ node, ...props }) => (
                  <div className="overflow-x-auto my-4 rounded-md border">
                    <table {...props} className="min-w-full divide-y divide-border" />
                  </div>
                ),
                th: ({ node, ...props }) => (
                  <th {...props} className="bg-muted px-3 py-2 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider" />
                ),
                td: ({ node, ...props }) => (
                  <td {...props} className="px-3 py-2 whitespace-nowrap text-sm border-t border-border/50" />
                ),
              }}
            >
              {cleanedContent}
            </ReactMarkdown>
          )}
        </div>

        {/* ── R3: Footer action bar (AI messages only) ────────────────────── */}
        {!isUser && (
          <div className="flex items-center gap-1 pl-1 mt-0.5 flex-wrap">

            {/* R4: Copy button */}
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground gap-1"
              onClick={handleCopy}
            >
              {copied ? (
                <><Check className="h-3 w-3 text-emerald-500" /> Copied!</>
              ) : (
                <><Copy className="h-3 w-3" /> Copy</>
              )}
            </Button>

            {/* R3+R5: Sources button — only when sources exist */}
            {hasSources && (
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "h-7 px-2 text-xs gap-1",
                  sourcesOpen
                    ? "text-primary bg-primary/10 hover:bg-primary/15"
                    : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setSourcesOpen(o => !o)}
              >
                <BookOpen className="h-3 w-3" />
                Sources ({sources.length})
                {sourcesOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </Button>
            )}

            {/* R3+R6: Details button — only when metrics exist */}
            {hasMetrics && (
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "h-7 px-2 text-xs gap-1",
                  detailsOpen
                    ? "text-primary bg-primary/10 hover:bg-primary/15"
                    : "text-muted-foreground hover:text-foreground"
                )}
                onClick={() => setDetailsOpen(o => !o)}
              >
                <BarChart2 className="h-3 w-3" />
                Details
                {detailsOpen ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
              </Button>
            )}

            {/* R3: subtle processing time */}
            {processingTime != null && (
              <span className="text-[10px] text-muted-foreground ml-1">
                {processingTime.toFixed(1)}s
              </span>
            )}
          </div>
        )}

        {/* ── Layer 2: Sources panel — R5: inline collapsible ─────────────── */}
        {!isUser && hasSources && sourcesOpen && (
          <div className="w-full mt-1 rounded-xl border bg-card/60 overflow-hidden">
            <div className="px-4 py-2 border-b bg-muted/30">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <BookOpen className="h-3 w-3" /> Sources
              </span>
            </div>
            <div className="divide-y">
              {sources.map((source, idx) => (
                <div key={`${source.title}-${source.page}-${idx}`} className="px-4 py-3 flex items-start justify-between gap-3 hover:bg-muted/20 transition-colors">
                  <div className="flex flex-col gap-0.5 min-w-0">
                    {/* R5: document title (not org label) */}
                    <span className="text-sm font-medium leading-snug line-clamp-2">{source.title}</span>
                    <span className="text-[11px] text-muted-foreground">Page {source.page}</span>
                  </div>
                  {/* R5: confidence label, NO raw similarity */}
                  <div className="flex-shrink-0 pt-0.5">
                    <ConfidenceBadge confidence={source.confidence} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Layer 3: Details panel — R6: inline collapsible diagnostics ── */}
        {!isUser && hasMetrics && detailsOpen && (
          <div className="w-full mt-1 rounded-xl border bg-card/60 overflow-hidden">
            <div className="px-4 py-2 border-b bg-muted/30">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                <Database className="h-3 w-3" /> Retrieval Diagnostics
              </span>
            </div>
            <div className="px-4 py-3 space-y-2 text-xs">

              {/* Agent + Tool — R6: developer info belongs here */}
              {m?.agent_label && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Agent</span>
                  <span className="font-medium text-right">{m.agent_label}</span>
                </div>
              )}
              {m?.tool_label && m.tool_label !== "None" && (
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tool</span>
                  <span className="font-medium text-right">{m.tool_label}</span>
                </div>
              )}

              {/* Divider before search stats */}
              {(m?.agent_label || m?.tool_label) && (
                <div className="border-t pt-2" />
              )}

              <div className="flex justify-between">
                <span className="text-muted-foreground">Search Mode</span>
                <span className="font-medium">{metrics!.bm25_used ? "Hybrid (Vector + BM25)" : "Vector Only"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground flex items-center gap-1"><Search className="h-3 w-3" />Vector Results</span>
                <span className="font-mono">{metrics!.vector_count ?? 0}</span>
              </div>
              {metrics!.bm25_used && (
                <>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground flex items-center gap-1"><FileText className="h-3 w-3" />BM25 Results</span>
                    <span className="font-mono">{metrics!.bm25_count ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground flex items-center gap-1"><Layers className="h-3 w-3" />Merged Pool</span>
                    <span className="font-mono">{metrics!.merged_count ?? 0}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Duplicates Removed</span>
                    <span className="font-mono">{metrics!.duplicates_removed ?? 0}</span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span className="text-muted-foreground flex items-center gap-1"><Filter className="h-3 w-3" />Final Results</span>
                <span className="font-mono text-primary font-semibold">{metrics!.final_count ?? 0}</span>
              </div>

              <div className="border-t pt-2 space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Avg. Similarity</span>
                  <span className="font-mono">{(m?.avg_similarity ?? 0).toFixed(4)}</span>
                </div>
                <Progress
                  value={Math.max(0, Math.min(100, (2 - (m?.avg_similarity ?? 1)) * 50))}
                  className="h-1"
                />
                <div className="flex justify-between">
                  <span className="text-muted-foreground flex items-center gap-1"><Zap className="h-3 w-3 text-amber-500" />Search Latency</span>
                  <span className="font-mono">{metrics!.search_time_ms ?? 0}ms</span>
                </div>
                {processingTime != null && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Processing Time</span>
                    <span className="font-mono">{processingTime.toFixed(2)}s</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* User avatar */}
      {isUser && (
        <div className="flex-shrink-0 mt-1">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-secondary text-secondary-foreground">
            <User className="h-5 w-5" />
          </div>
        </div>
      )}
    </div>
  )
}
