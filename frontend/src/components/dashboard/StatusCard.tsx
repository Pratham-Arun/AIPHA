import { ComponentStatus } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { Database, Server, Cpu, BrainCircuit, Activity, Clock } from "lucide-react"

interface StatusCardProps {
  component: ComponentStatus
}

export function StatusCard({ component }: StatusCardProps) {
  const getIcon = () => {
    const name = component.name.toLowerCase()
    if (name.includes("mongo")) return <Database className="w-5 h-5" />
    if (name.includes("gridfs")) return <Server className="w-5 h-5" />
    if (name.includes("chroma")) return <Cpu className="w-5 h-5" />
    if (name.includes("gemini")) return <BrainCircuit className="w-5 h-5" />
    if (name.includes("hybrid")) return <Activity className="w-5 h-5" />
    return <Server className="w-5 h-5" />
  }

  return (
    <Card className={`border-l-4 ${component.is_healthy ? 'border-l-emerald-500' : 'border-l-rose-500'}`}>
      <CardContent className="p-4 md:p-6">
        <div className="flex justify-between items-start mb-4">
          <div className="flex items-center gap-3">
            <div className={`p-2 rounded-lg ${component.is_healthy ? 'bg-emerald-500/10 text-emerald-500' : 'bg-rose-500/10 text-rose-500'}`}>
              {getIcon()}
            </div>
            <div>
              <h3 className="font-semibold">{component.name}</h3>
              <div className="flex items-center gap-1.5 mt-1">
                <span className={`relative flex h-2 w-2`}>
                  {component.is_healthy && (
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                  )}
                  <span className={`relative inline-flex rounded-full h-2 w-2 ${component.is_healthy ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
                </span>
                <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider">{component.status}</span>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-1.5 text-xs font-mono text-muted-foreground bg-muted/50 px-2 py-1 rounded-md">
            <Clock className="w-3 h-3" />
            {component.latency_ms}ms
          </div>
        </div>
        <p className="text-sm text-muted-foreground line-clamp-2">
          {component.detail}
        </p>
      </CardContent>
    </Card>
  )
}
