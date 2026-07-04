import { ChatSource } from "@/types"
import { Card, CardContent } from "@/components/ui/card"
import { FileText, Building2, CheckCircle2, AlertCircle } from "lucide-react"

interface SourceCardProps {
  source: ChatSource
}

export function SourceCard({ source }: SourceCardProps) {
  const isHighConfidence = source.confidence === "High"
  const isMediumConfidence = source.confidence === "Medium"

  return (
    <Card className="overflow-hidden border-muted/50 bg-card/50 transition-colors hover:bg-muted/30">
      <CardContent className="p-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-start justify-between gap-2">
            <h4 className="line-clamp-2 text-sm font-semibold leading-tight">
              {source.title}
            </h4>
            <div className="flex items-center">
              {isHighConfidence ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-500" />
              ) : isMediumConfidence ? (
                <CheckCircle2 className="h-4 w-4 text-amber-500" />
              ) : (
                <AlertCircle className="h-4 w-4 text-rose-500" />
              )}
            </div>
          </div>
          
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <div className="flex items-center gap-1">
              <Building2 className="h-3 w-3" />
              <span className="truncate max-w-[100px]">{source.organization}</span>
            </div>
            <span>•</span>
            <div className="flex items-center gap-1">
              <FileText className="h-3 w-3" />
              <span>Page {source.page}</span>
            </div>
          </div>
          
          <div className="mt-1">
            <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">
              {source.confidence} Confidence
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
