"use client"

import { useAuth } from "@/contexts/AuthContext"
import { useRouter } from "next/navigation"
import { useEffect } from "react"
import { WorkflowGraph } from "@/components/workflow/WorkflowGraph"
import { AgentPanel, ToolPanel } from "@/components/workflow/Panels"

export default function WorkflowPage() {
  const { user, isLoading } = useAuth()
  const router = useRouter()

  useEffect(() => {
    if (!isLoading && user?.role !== "admin") {
      router.push("/dashboard")
    }
  }, [user, isLoading, router])

  if (isLoading || user?.role !== "admin") return null

  return (
    <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">System Workflow</h1>
        <p className="text-muted-foreground max-w-3xl">
          AIPHA uses a LangGraph-powered multi-agent architecture. The supervisor dynamically routes your query to the best specialised agent and determines if tool execution (like hybrid document retrieval) is required.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-semibold">Graph Topology</h2>
          </div>
          <WorkflowGraph />
          
          <div className="mt-8 bg-muted/30 border rounded-xl p-6 text-sm text-muted-foreground">
            <h3 className="text-foreground font-semibold text-base mb-2">How it works</h3>
            <ol className="list-decimal pl-5 space-y-2">
              <li><strong>Intent Detection:</strong> The system analyses your query to determine what you're asking about.</li>
              <li><strong>Supervisor:</strong> Based on the intent, the supervisor selects the most appropriate agent and decides if we need to search the knowledge base.</li>
              <li><strong>Memory & Retrieval:</strong> Past conversation context is loaded. If required, a Hybrid Search (Vector + BM25) is performed against uploaded documents.</li>
              <li><strong>Agent Execution:</strong> The selected agent generates a response grounded in the retrieved context and its system instructions.</li>
              <li><strong>Formatting:</strong> The final response is formatted with citations and metrics for display.</li>
            </ol>
          </div>
        </div>

        <div className="space-y-6">
          <AgentPanel />
          <ToolPanel />
        </div>
      </div>
    </div>
  )
}
