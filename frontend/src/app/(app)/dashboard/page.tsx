"use client"

import { useEffect, useState } from "react"
import { apiService } from "@/services/api"
import { SystemStatus } from "@/types"
import { StatusCard } from "@/components/dashboard/StatusCard"
import { Button } from "@/components/ui/button"
import { RefreshCw, Activity, Database, FileText, Wrench, HeartPulse } from "lucide-react"

export default function DashboardPage() {
  const [status, setStatus] = useState<SystemStatus | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState("")

  const fetchStatus = async () => {
    setIsLoading(true)
    setError("")
    try {
      const data = await apiService.getSystemStatus()
      setStatus(data)
    } catch (err) {
      console.error("Failed to fetch system status", err)
      setError("Unable to connect to the backend services. Ensure the API server is running.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchStatus()
    
    // Auto refresh every 30 seconds
    const interval = setInterval(fetchStatus, 30000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <HeartPulse className="h-8 w-8 text-primary" />
            System Dashboard
          </h1>
          <p className="text-muted-foreground mt-1">
            Real-time diagnostics and health checks for all AIPHA micro-services.
          </p>
        </div>
        <Button onClick={fetchStatus} disabled={isLoading} variant="outline" className="shrink-0">
          <RefreshCw className={`w-4 h-4 mr-2 ${isLoading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error ? (
        <div className="bg-destructive/10 text-destructive p-6 rounded-lg text-center">
          <p>{error}</p>
        </div>
      ) : !status ? (
        <div className="flex justify-center py-20">
          <RefreshCw className="w-8 h-8 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-8">
          {/* Top Level Summary */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="bg-card border rounded-xl p-4 flex flex-col items-center justify-center text-center">
              <div className="p-3 bg-primary/10 text-primary rounded-full mb-3">
                <FileText className="w-6 h-6" />
              </div>
              <div className="text-3xl font-bold">{status.document_count}</div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mt-1">Documents</div>
            </div>
            
            <div className="bg-card border rounded-xl p-4 flex flex-col items-center justify-center text-center">
              <div className="p-3 bg-emerald-500/10 text-emerald-500 rounded-full mb-3">
                <Database className="w-6 h-6" />
              </div>
              <div className="text-3xl font-bold">{status.chunk_count}</div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mt-1">Vector Chunks</div>
            </div>
            
            <div className="bg-card border rounded-xl p-4 flex flex-col items-center justify-center text-center">
              <div className="p-3 bg-blue-500/10 text-blue-500 rounded-full mb-3">
                <Activity className="w-6 h-6" />
              </div>
              <div className="text-3xl font-bold">{status.agent_count}</div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mt-1">Active Agents</div>
            </div>
            
            <div className="bg-card border rounded-xl p-4 flex flex-col items-center justify-center text-center">
              <div className="p-3 bg-amber-500/10 text-amber-600 rounded-full mb-3">
                <Wrench className="w-6 h-6" />
              </div>
              <div className="text-3xl font-bold">{status.tool_count}</div>
              <div className="text-xs text-muted-foreground uppercase tracking-wider font-semibold mt-1">Tools Available</div>
            </div>
          </div>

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
          
          <div className="text-center text-xs text-muted-foreground mt-8">
            Last checked: {new Date().toLocaleTimeString()} (Took {status.check_time_ms}ms)
          </div>
        </div>
      )}
    </div>
  )
}
