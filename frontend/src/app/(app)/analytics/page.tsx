"use client"

import { useEffect, useState } from "react"
import { apiService } from "@/services/api"
import { AnalyticsData } from "@/types"
import { MetricCard } from "@/components/analytics/MetricCard"
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card"
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from "recharts"
import { MessageSquare, Clock, Search, Database, Loader2 } from "lucide-react"

const COLORS = ['#0ea5e9', '#8b5cf6', '#10b981', '#f43f5e', '#f59e0b', '#64748b']

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    apiService.getAnalytics()
      .then(setData)
      .catch(console.error)
      .finally(() => setIsLoading(false))
  }, [])

  if (isLoading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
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
  const agentData = Object.entries(data.agent_usage).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    value
  }))

  const toolData = Object.entries(data.tool_usage).map(([name, value]) => ({
    name: name.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
    count: value
  }))

  return (
    <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Analytics Overview</h1>
        <p className="text-muted-foreground">
          Usage statistics and performance metrics for the AI Assistant.
        </p>
      </div>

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
          value={`${Math.round((data.total_with_retrieval / data.total_queries) * 100)}%`} 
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

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <Card>
          <CardHeader>
            <CardTitle>Agent Usage Distribution</CardTitle>
            <CardDescription>Breakdown of which specialised agents are handling queries.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-[300px]">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={agentData}
                    cx="50%"
                    cy="50%"
                    labelLine={false}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${((percent || 0) * 100).toFixed(0)}%`}
                  >
                    {agentData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => [`${value} queries`, 'Usage']} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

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
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis allowDecimals={false} />
                  <Tooltip 
                    cursor={{ fill: 'transparent' }}
                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  />
                  <Bar dataKey="count" fill="var(--primary)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
