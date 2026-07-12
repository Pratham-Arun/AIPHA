"use client"

import { useEffect, useState, useCallback } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { SystemStatus, Document } from "@/types"
import { StatusCard } from "@/components/dashboard/StatusCard"
import { Button } from "@/components/ui/button"
import { RefreshCw, Activity, Database, FileText, Wrench, Shield, Zap, Sparkles, MessageSquare, Clock } from "lucide-react"
import { ErrorDisplay } from "@/components/ErrorDisplay"
import Link from "next/link"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

// ── Admin dashboard ──────────────────────────────────────────────────────────

function AdminDashboard() {
  const { accessToken } = useAuth()
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)

  const fetchStatus = useCallback(async () => {
    if (!accessToken) return
    setIsLoading(true)
    try {
      setError(null)
      const res = await fetch(`${API_BASE}/api/admin/system`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error(`Status ${res.status}`)
      const data = await res.json()
      setStatus(data)
    } catch (err) {
      setError(err)
    } finally {
      setIsLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    fetchStatus()
    const interval = setInterval(fetchStatus, 30000)
    return () => clearInterval(interval)
  }, [fetchStatus])

  return (
    <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">System Dashboard</h1>
          <p className="text-muted-foreground mt-1">Real-time diagnostics for all AIPHA micro-services.</p>
        </div>
        <Button onClick={fetchStatus} disabled={isLoading} variant="outline" className="shrink-0">
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {!status && !error ? (
        <div className="flex justify-center py-20">
          <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      ) : error ? (
        <ErrorDisplay error={error} onRetry={fetchStatus} showDashboardLink={false} />
      ) : status ? (
        <div className="space-y-8">
          {/* Summary tiles */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: "Documents", value: status.document_count, icon: FileText, color: "bg-primary/10 text-primary" },
              { label: "Vector Chunks", value: status.chunk_count, icon: Database, color: "bg-emerald-500/10 text-emerald-500" },
              { label: "Active Agents", value: status.agent_count, icon: Activity, color: "bg-blue-500/10 text-blue-500" },
              { label: "Tools Available", value: status.tool_count, icon: Wrench, color: "bg-amber-500/10 text-amber-600" },
            ].map(({ label, value, icon: Icon, color }) => (
              <div key={label} className="bg-card border rounded-xl p-4 flex flex-col items-center justify-center text-center">
                <div className={`p-3 rounded-full mb-3 ${color}`}><Icon className="w-6 h-6" /></div>
                <div className="text-3xl font-bold">{value}</div>
                <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mt-1">{label}</div>
              </div>
            ))}
          </div>

          {/* Service health */}
          <div>
            <div className="flex items-center gap-3 mb-6">
              <h2 className="text-xl font-semibold">Service Health</h2>
              <div className="flex-1 border-t border-border"></div>
              {status.overall_healthy ? (
                <span className="text-emerald-500 text-sm font-medium flex items-center gap-1.5">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500"></span>
                  </span>
                  All Systems Operational
                </span>
              ) : (
                <span className="text-rose-500 text-sm font-medium flex items-center gap-1.5">
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-rose-500"></span>
                  </span>
                  System Warning
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {status.components.map((comp) => (
                <StatusCard key={comp.name} component={comp} />
              ))}
            </div>
          </div>

          {/* Rule Engine Analytics */}
          {status.rule_engine && (
            <div className="space-y-6">
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-semibold">Rule Engine Analytics</h2>
                <div className="flex-1 border-t border-border"></div>
                <span className="text-primary text-sm font-medium flex items-center gap-1.5 bg-primary/5 px-2.5 py-1 rounded-full border border-primary/10">
                  <Zap className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />
                  Deterministic Pre-Processing Active
                </span>
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="bg-card border rounded-xl p-6 shadow-sm">
                  <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                    <Activity className="w-5 h-5 text-primary" /> Key Performance Indicators
                  </h3>
                  <div className="space-y-4">
                    {[
                      ["Total Requests Checked", status.rule_engine.total_requests, ""],
                      ["LLM Bypass Rate", `${status.rule_engine.bypass_rate}%`, "text-emerald-500"],
                      ["Avg Response Delay", `${status.rule_engine.average_time_ms} ms`, "text-amber-600"],
                    ].map(([label, val, cls]) => (
                      <div key={label as string} className="flex items-center justify-between border-b pb-2">
                        <span className="text-muted-foreground text-sm">{label}</span>
                        <span className={`font-bold text-lg ${cls}`}>{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-card border rounded-xl p-6 shadow-sm">
                  <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-500" /> Rule Trigger Distribution
                  </h3>
                  <div className="grid grid-cols-2 gap-4">
                    {Object.entries(status.rule_engine.matches).map(([key, val]) => (
                      <div key={key} className="bg-muted/40 p-3 rounded-lg flex flex-col justify-center">
                        <div className="text-xs text-muted-foreground uppercase font-semibold capitalize">{key}</div>
                        <div className={`text-2xl font-bold mt-1 ${key === "emergency" ? "text-rose-500" : ""}`}>{val}</div>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-card border rounded-xl p-6 shadow-sm">
                  <h3 className="font-semibold text-lg mb-4 flex items-center gap-2">
                    <Shield className="w-5 h-5 text-rose-500" /> Safety & File Operations
                  </h3>
                  <div className="space-y-4">
                    {[
                      ["Emergency Queries", status.rule_engine.emergency_queries_count, "text-rose-500"],
                      ["Disclaimers Appended", status.rule_engine.disclaimer_count, "text-blue-500"],
                      ["Unsupported Files Rejected", status.rule_engine.blocked_uploads.unsupported_files, "text-muted-foreground"],
                      ["Oversized Uploads Rejected", status.rule_engine.blocked_uploads.oversized_files, "text-muted-foreground"],
                    ].map(([label, val, cls]) => (
                      <div key={label as string} className="flex items-center justify-between border-b pb-2">
                        <span className="text-muted-foreground text-sm">{label}</span>
                        <span className={`font-bold ${cls}`}>{val}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="text-center text-xs text-muted-foreground mt-8">
            Last checked: {new Date().toLocaleTimeString()} (took {status.check_time_ms}ms)
          </div>
        </div>
      ) : null}
    </div>
  )
}

// ── User dashboard ───────────────────────────────────────────────────────────

interface ConversationSummary {
  conversation_id: string
  title: string
  updated_at: string
  message_count: number
}

function UserDashboard() {
  const { user, accessToken } = useAuth()
  const [docs, setDocs] = useState<Document[]>([])
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [docsError, setDocsError] = useState<string | null>(null)
  const [convsError, setConvsError] = useState<string | null>(null)
  const [docsLoading, setDocsLoading] = useState(true)
  const [convsLoading, setConvsLoading] = useState(true)

  const fetchDocs = useCallback(async () => {
    if (!accessToken) return
    setDocsLoading(true)
    setDocsError(null)
    try {
      const res = await fetch(`${API_BASE}/api/documents`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error(`Status ${res.status}`)
      setDocs(await res.json())
    } catch {
      setDocsError("Failed to load documents.")
    } finally {
      setDocsLoading(false)
    }
  }, [accessToken])

  const fetchConvs = useCallback(async () => {
    if (!accessToken) return
    setConvsLoading(true)
    setConvsError(null)
    try {
      const res = await fetch(`${API_BASE}/api/history`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error(`Status ${res.status}`)
      setConversations(await res.json())
    } catch {
      setConvsError("Failed to load conversations.")
    } finally {
      setConvsLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    fetchDocs()
    fetchConvs()
  }, [fetchDocs, fetchConvs])

  const recentDocs = docs.slice(0, 5)
  const recentConvs = conversations.slice(0, 5)

  return (
    <div className="container max-w-5xl py-8 md:py-12 px-4 md:px-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">
          Welcome back, {user?.display_name || "there"} 👋
        </h1>
        <p className="text-muted-foreground mt-1">Here's a quick overview of your activity.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        {/* Recent Documents */}
        <section className="bg-card border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" /> Recent Documents
            </h2>
            <Link href="/documents">
              <Button variant="ghost" size="sm">View all</Button>
            </Link>
          </div>
          {docsLoading ? (
            <div className="flex justify-center py-8"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : docsError ? (
            <div className="py-4">
              <p className="text-sm text-destructive mb-2">{docsError}</p>
              <Button variant="outline" size="sm" onClick={fetchDocs}>Retry</Button>
            </div>
          ) : recentDocs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">No documents in the knowledge base yet.</p>
          ) : (
            <ul className="space-y-3">
              {recentDocs.map((doc) => (
                <li key={doc.id} className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/40 transition-colors">
                  <div className="p-2 bg-primary/10 rounded-md shrink-0">
                    <FileText className="h-4 w-4 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{doc.title}</p>
                    <p className="text-xs text-muted-foreground">{doc.category} · {doc.organization}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Conversations */}
        <section className="bg-card border rounded-xl p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold flex items-center gap-2">
              <MessageSquare className="h-5 w-5 text-primary" /> Recent Conversations
            </h2>
            <Link href="/chat">
              <Button variant="ghost" size="sm">New chat</Button>
            </Link>
          </div>
          {convsLoading ? (
            <div className="flex justify-center py-8"><RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" /></div>
          ) : convsError ? (
            <div className="py-4">
              <p className="text-sm text-destructive mb-2">{convsError}</p>
              <Button variant="outline" size="sm" onClick={fetchConvs}>Retry</Button>
            </div>
          ) : recentConvs.length === 0 ? (
            <div className="py-4 text-center">
              <p className="text-sm text-muted-foreground mb-3">No conversations yet.</p>
              <Link href="/chat">
                <Button size="sm">Start your first chat</Button>
              </Link>
            </div>
          ) : (
            <ul className="space-y-3">
              {recentConvs.map((conv) => (
                <li key={conv.conversation_id}>
                  <Link href="/chat">
                    <div className="flex items-start gap-3 p-2 rounded-lg hover:bg-muted/40 transition-colors cursor-pointer">
                      <div className="p-2 bg-primary/10 rounded-md shrink-0">
                        <MessageSquare className="h-4 w-4 text-primary" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-medium truncate">{conv.title || "Untitled"}</p>
                        <p className="text-xs text-muted-foreground flex items-center gap-1">
                          <Clock className="h-3 w-3" />
                          {new Date(conv.updated_at).toLocaleDateString()} · {conv.message_count} messages
                        </p>
                      </div>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

// ── Page entry point ─────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { user } = useAuth()

  if (user?.role === "admin") {
    return <AdminDashboard />
  }

  return <UserDashboard />
}
