import { Badge } from "@/components/ui/badge"
import { Brain, MessageSquare, Pill, Salad, HeartPulse, User } from "lucide-react"

interface AgentBadgeProps {
  type: string
  label: string
}

export function AgentBadge({ type, label }: AgentBadgeProps) {
  const getIcon = () => {
    switch (type) {
      case "document_qa":
        return <Brain className="mr-1 h-3 w-3" />
      case "drug_info":
        return <Pill className="mr-1 h-3 w-3" />
      case "nutrition":
        return <Salad className="mr-1 h-3 w-3" />
      case "mental_health":
        return <HeartPulse className="mr-1 h-3 w-3" />
      case "general_health":
        return <MessageSquare className="mr-1 h-3 w-3" />
      default:
        return <User className="mr-1 h-3 w-3" />
    }
  }

  const getColor = () => {
    switch (type) {
      case "document_qa":
        return "bg-blue-500/10 text-blue-500 hover:bg-blue-500/20"
      case "drug_info":
        return "bg-purple-500/10 text-purple-500 hover:bg-purple-500/20"
      case "nutrition":
        return "bg-green-500/10 text-green-500 hover:bg-green-500/20"
      case "mental_health":
        return "bg-rose-500/10 text-rose-500 hover:bg-rose-500/20"
      default:
        return "bg-primary/10 text-primary hover:bg-primary/20"
    }
  }

  return (
    <Badge variant="secondary" className={`${getColor()} border-0`}>
      {getIcon()}
      {label}
    </Badge>
  )
}
