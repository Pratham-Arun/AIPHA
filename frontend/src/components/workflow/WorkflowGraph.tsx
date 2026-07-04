"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { apiService } from "@/services/api"
import { Loader2, ArrowRight } from "lucide-react"

export function WorkflowGraph() {
  const [data, setData] = useState<{ nodes: any[], edges: any[] } | null>(null)
  
  useEffect(() => {
    apiService.getWorkflowTopology().then(setData).catch(console.error)
  }, [])

  if (!data) {
    return (
      <div className="flex justify-center items-center h-64 border rounded-xl bg-muted/10">
        <Loader2 className="animate-spin text-muted-foreground w-6 h-6" />
      </div>
    )
  }

  // Simplified visual representation for LangGraph since we don't have react-flow
  // The graph is mostly linear with a supervisor fan-out
  
  const Node = ({ id, label, active = false }: { id: string, label: string, active?: boolean }) => (
    <motion.div 
      initial={{ scale: 0.9, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      className={`relative px-4 py-3 rounded-lg border-2 shadow-sm text-sm font-medium z-10 transition-colors ${
        active 
          ? "border-primary bg-primary/10 text-primary shadow-primary/20" 
          : "border-border bg-card hover:border-primary/50"
      }`}
    >
      {label}
      {active && (
        <span className="absolute -top-1.5 -right-1.5 flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-primary"></span>
        </span>
      )}
    </motion.div>
  )

  const Edge = ({ vertical = false }: { vertical?: boolean }) => (
    <div className={`flex items-center justify-center text-muted-foreground/40 ${vertical ? 'h-8 flex-col' : 'w-8'}`}>
      <ArrowRight className={`w-4 h-4 ${vertical ? 'rotate-90' : ''}`} />
    </div>
  )

  return (
    <div className="w-full p-8 border rounded-xl bg-muted/5 overflow-x-auto">
      <div className="min-w-[700px] flex flex-col items-center gap-2">
        {/* Input */}
        <Node id="input" label="User Input" />
        <Edge vertical />
        
        {/* Intent -> Supervisor */}
        <Node id="intent_detection_node" label="Intent Detection" />
        <Edge vertical />
        <Node id="supervisor_node" label="Supervisor Agent" />
        
        {/* Supervisor Fan Out */}
        <div className="flex items-start w-full max-w-2xl mt-2 mb-2">
          {/* Left path (Memory) */}
          <div className="flex flex-col items-center flex-1 relative">
            <div className="absolute top-0 right-0 w-1/2 h-8 border-t-2 border-l-2 border-muted-foreground/20 rounded-tl-xl"></div>
            <div className="h-8"></div>
            <Node id="memory_node" label="Conversation Memory" />
            <div className="h-8 border-l-2 border-muted-foreground/20"></div>
          </div>
          
          {/* Right path (Retrieval) */}
          <div className="flex flex-col items-center flex-1 relative">
            <div className="absolute top-0 left-0 w-1/2 h-8 border-t-2 border-r-2 border-muted-foreground/20 rounded-tr-xl"></div>
            <div className="h-8"></div>
            <Node id="retriever_node" label="Hybrid Search Retrieval" />
            <div className="h-8 border-r-2 border-muted-foreground/20"></div>
          </div>
        </div>

        {/* Merge at Tool Node */}
        <div className="w-full max-w-2xl flex relative justify-center h-4">
          <div className="absolute w-1/2 left-1/4 border-b-2 border-muted-foreground/20 bottom-0 rounded-bl-xl rounded-br-xl h-full border-l-2 border-r-2"></div>
        </div>
        
        <div className="h-4 border-l-2 border-muted-foreground/20"></div>
        
        <Node id="tool_node" label="Tool Execution" />
        <Edge vertical />
        
        <Node id="agent_execution_node" label="Specialised Agent" active={true} />
        <Edge vertical />
        
        <Node id="formatter_node" label="Response Formatter" />
        <Edge vertical />
        
        <Node id="output" label="Final Response" />
      </div>
    </div>
  )
}
