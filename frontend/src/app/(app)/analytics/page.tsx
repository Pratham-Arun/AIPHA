"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { useRouter } from "next/navigation"
import { apiService } from "@/services/api"
import { AnalyticsData } from "@/types"
import { MetricCard } from "@/components/analytics/MetricCard"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from "recharts"
import { MessageSquare, Clock, Search, Database, Bot, Zap, Loader2, Target } from "lucide-react"
import { ErrorDisplay } from "@/components/ErrorDisplay"

// Agent display config — label + colour per agent key
const AGENT_CONFIG: Record<string, { label: string; color: string }> = {
  general_health: { label: "General",     color: "#6366f1" },
  nutrition:      { label: "Nutrition",   color: "#22c55e" },
  drug_info:      { label: "Drug Info",   color: "#f59e0b" },
  document_qa:    { label: "Document QA", color: "#3b82f6" },
  mental_health:  { label: "Mental",      color: "#a855f7" },
}

const DEFAULT_COLOR = "#94a3b8"

export default function AnalyticsPage() {
  const { user, isLoading: authLoading } = useAuth()
  const router = useRouter()
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<unknown>(null)

  // Admin-only page guard
  useEffect(() => {
    if (!authLoading && user?.role !== "admin") {
      router.push("/dashboard")
    }
  }, [user, authLoading, router])

  const fetchData = () => {
    setIsLoading(true)
    setError(null)
    apiService.getAnalytics()
      .then(setData)
      .catch((err) => {
        console.error(err)
        setError(err)
      })
      .finally(() => setIsLoading(false))
  }

  useEffect(() => {
    if (user?.role === "admin") fetchData()
  }, [user])

  if (authLoading || user?.role !== "admin") {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
        <ErrorDisplay error={error} onRetry={fetchData} />
      </div>
    )
  }

  if (!data || data.total_queries === 0) {
    return (
      <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
        <h1 className="text-3xl font-bold tracking-tight mb-2">Analytics Overview</h1>
        <p className="text-muted-foreground mb-8">No usage data available yet. Start chatting to generate metrics.</p>
      </div>
    )
  }

  // Format data for charts
  const toolData = Object.entries(data.tool_usage).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    count: value
  }))

  // Agent usage — sorted by count descending
  const agentData = Object.entries(data.agent_usage)
    .sort((a, b) => b[1].count - a[1].count)
    .map(([key, stat]) => ({
      key,
      label: AGENT_CONFIG[key]?.label ?? key.replace(/_/g, ' '),
      color: AGENT_CONFIG[key]?.color ?? DEFAULT_COLOR,
      count: stat.count,
      percentage: stat.percentage,
    }))

  const ragPct = data.total_queries > 0
    ? Math.round((data.total_with_retrieval / data.total_queries) * 100)
    : 0

  // Performance breakdown data for chart
  const perf = data.performance
  const perfData = perf ? [
    { stage: "Rule Engine",   time: perf.avg_rule_engine_ms, color: "#f59e0b" },
    { stage: "Retrieval",     time: perf.avg_retrieval_ms,   color: "#22c55e" },
    { stage: "Gemini",        time: perf.avg_gemini_ms,      color: "#3b82f6" },
  ] : []

  return (
    <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Analytics Overview</h1>
        <p className="text-muted-foreground">
          Usage statistics and performance metrics for the AI Assistant.
        </p>
      </div>

      {/* Top-level KPI cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard 
          title="Total Queries" 
          value={data.total_queries} 
          icon={MessageSquare} 
          description="Total conversations"
        />
        <MetricCard 
          title="Avg Response Time" 
          value={`${data.avg_response_time}s`} 
          icon={Clock} 
          description="End-to-end latency"
        />
        <MetricCard 
          title="RAG Usage" 
          value={`${ragPct}%`} 
          icon={Search} 
          description="Queries using documents"
        />
        <MetricCard 
          title="Avg Retrieval Time" 
          value={`${data.avg_retrieval_time}s`} 
          icon={Database} 
          description="Vector + BM25 search"
        />
      </div>

      {/* Performance Section — demonstrates Rule Engine value */}
      {perf && (
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-6">
            <h2 className="text-xl font-semibold flex items-center gap-2">
              <Zap className="w-5 h-5 text-amber-500" /> Performance Breakdown
            </h2>
            <div className="flex-1 border-t border-border"></div>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded">
              Avg per request
            </span>
          </div>

          {/* Performance metrics cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            <div className="bg-card border rounded-xl p-5 flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <Zap className="w-4 h-4 text-amber-500" />
                <span className="text-sm text-muted-foreground">Rule Engine</span>
              </div>
              <div className="text-3xl font-bold text-amber-600">{perf.avg_rule_engine_ms} ms</div>
              <div className="text-xs text-muted-foreground mt-1">Deterministic bypass</div>
            </div>

            <div className="bg-card border rounded-xl p-5 flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <Search className="w-4 h-4 text-emerald-500" />
                <span className="text-sm text-muted-foreground">Retrieval</span>
              </div>
              <div className="text-3xl font-bold text-emerald-600">{perf.avg_retrieval_ms} ms</div>
              <div className="text-xs text-muted-foreground mt-1">Vector + BM25</div>
            </div>

            <div className="bg-card border rounded-xl p-5 flex flex-col">
              <div className="flex items-center gap-2 mb-2">
                <Bot className="w-4 h-4 text-blue-500" />
                <span className="text-sm text-muted-foreground">Gemini LLM</span>
              </div>
              <div className="text-3xl font-bold text-blue-600">{perf.avg_gemini_ms} ms</div>
              <div className="text-xs text-muted-foreground mt-1">Agent response</div>
            </div>

            <div className="bg-card border rounded-xl p-5 flex flex-col border-primary/30 bg-primary/5">
              <div className="flex items-center gap-2 mb-2">
                <Target className="w-4 h-4 text-primary" />
                <span className="text-sm text-muted-foreground font-medium">Total Response</span>
              </div>
              <div className="text-3xl font-bold text-primary">{perf.avg_total_ms} ms</div>
              <div className="text-xs text-muted-foreground mt-1">End-to-end</div>
            </div>
          </div>

          {/* Performance bar chart */}
          {perfData.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Latency by Stage</CardTitle>
                <CardDescription>
                  Where time is spent — Rule Engine saves LLM calls for greetings, emergencies, and calculator queries.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[200px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={perfData}
                      layout="vertical"
                      margin={{ top: 4, right: 30, left: 60, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} opacity={0.2} />
                      <XAxis type="number" tick={{ fontSize: 12 }} unit="ms" />
                      <YAxis
                        type="category"
                        dataKey="stage"
                        width={80}
                        tick={{ fontSize: 12 }}
                      />
                      <Tooltip
                        cursor={{ fill: 'transparent' }}
                        contentStyle={{
                          borderRadius: '8px',
                          border: 'none',
                          boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                        }}
                        formatter={(value) => [`${value} ms`, 'Time']}
                      />
                      <Bar dataKey="time" radius={[0, 4, 4, 0]}>
                        {perfData.map((entry) => (
                          <Cell key={entry.stage} fill={entry.color} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
        {/* Agent Usage Breakdown */}
        {agentData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-primary" /> Agent Usage
              </CardTitle>
              <CardDescription>
                Distribution of queries handled by each specialist agent.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {/* Bar chart */}
              <div className="h-[220px] mb-4">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={agentData}
                    layout="vertical"
                    margin={{ top: 4, right: 40, left: 0, bottom: 4 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" horizontal={false} opacity={0.2} />
                    <XAxis type="number" allowDecimals={false} tick={{ fontSize: 12 }} />
                    <YAxis
                      type="category"
                      dataKey="label"
                      width={88}
                      tick={{ fontSize: 12 }}
                    />
                    <Tooltip
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{
                        borderRadius: '8px',
                        border: 'none',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      }}
                      formatter={(value, _name, props) => [
                        `${value} queries (${props.payload.percentage}%)`,
                        'Count',
                      ]}
                    />
                    <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                      {agentData.map((entry) => (
                        <Cell key={entry.key} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* Percentage legend rows */}
              <div className="space-y-2">
                {agentData.map((entry) => (
                  <div key={entry.key} className="flex items-center gap-3">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: entry.color }}
                    />
                    <span className="text-sm text-muted-foreground flex-1">{entry.label}</span>
                    <div className="flex items-center gap-2 min-w-[120px]">
                      <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{
                            width: `${entry.percentage}%`,
                            backgroundColor: entry.color,
                          }}
                        />
                      </div>
                      <span className="text-sm font-medium w-10 text-right">
                        {entry.percentage}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Tool Executions */}
        {toolData.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Tool Executions</CardTitle>
              <CardDescription>Frequency of tool invocation across all agents.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={toolData} margin={{ top: 20, right: 30, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.2} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} />
                    <Tooltip 
                      cursor={{ fill: 'transparent' }}
                      contentStyle={{
                        borderRadius: '8px',
                        border: 'none',
                        boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)',
                      }}
                    />
                    <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Empty state when no tool data yet */}
      {toolData.length === 0 && agentData.length === 0 && (
        <p className="text-muted-foreground text-sm text-center py-8">
          No tool or agent usage recorded yet.
        </p>
      )}
    </div>
  )
}