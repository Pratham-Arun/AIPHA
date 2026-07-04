import { Badge } from "@/components/ui/badge"
import { Wrench, Search, Calculator, FileText } from "lucide-react"

interface ToolBadgeProps {
  name: string
  label: string
}

export function ToolBadge({ name, label }: ToolBadgeProps) {
  if (!name || name === "none") return null

  const getIcon = () => {
    if (name.includes("retrieval")) return <Search className="mr-1 h-3 w-3" />
    if (name.includes("calculator")) return <Calculator className="mr-1 h-3 w-3" />
    if (name.includes("analysis")) return <FileText className="mr-1 h-3 w-3" />
    return <Wrench className="mr-1 h-3 w-3" />
  }

  return (
    <Badge variant="outline" className="border-amber-500/30 bg-amber-500/5 text-amber-600 dark:text-amber-400">
      {getIcon()}
      {label}
    </Badge>
  )
}
