import { HybridMetrics } from "@/types"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"
import { Database, Search, Zap, Layers, Filter, FileText } from "lucide-react"

interface SearchStatisticsProps {
  metrics: HybridMetrics
  avgSimilarity: number
}

export function SearchStatistics({ metrics, avgSimilarity }: SearchStatisticsProps) {
  if (!metrics || Object.keys(metrics).length === 0) return null

  const isHybrid = metrics.bm25_used

  return (
    <Card className="bg-muted/30 border-muted">
      <CardHeader className="pb-2 pt-4 px-4">
        <CardTitle className="text-xs uppercase tracking-wider text-muted-foreground flex items-center gap-2">
          <Database className="h-3 w-3" />
          Retrieval Diagnostics
        </CardTitle>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 text-sm">
        <div className="space-y-4">
          <div className="flex justify-between items-center text-xs">
            <span className="text-muted-foreground">Search Mode</span>
            <span className="font-medium">{isHybrid ? "Hybrid (Vector + BM25)" : "Vector Only"}</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <div className="flex items-center text-xs text-muted-foreground gap-1">
                <Search className="h-3 w-3" /> Vector Results
              </div>
              <div className="text-lg font-semibold">{metrics.vector_count || 0}</div>
            </div>

            {isHybrid && (
              <div className="space-y-1">
                <div className="flex items-center text-xs text-muted-foreground gap-1">
                  <FileText className="h-3 w-3" /> BM25 Results
                </div>
                <div className="text-lg font-semibold">{metrics.bm25_count || 0}</div>
              </div>
            )}

            {isHybrid && (
              <div className="space-y-1">
                <div className="flex items-center text-xs text-muted-foreground gap-1">
                  <Layers className="h-3 w-3" /> Merged Pool
                </div>
                <div className="text-lg font-semibold">{metrics.merged_count || 0}</div>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center text-xs text-muted-foreground gap-1">
                <Filter className="h-3 w-3" /> Final Results
              </div>
              <div className="text-lg font-semibold text-primary">{metrics.final_count || 0}</div>
            </div>
          </div>

          <div className="space-y-1.5 pt-2 border-t">
            <div className="flex justify-between text-xs">
              <span className="text-muted-foreground">Avg. Similarity</span>
              <span className="font-mono">{avgSimilarity.toFixed(4)}</span>
            </div>
            <Progress value={Math.max(0, Math.min(100, (2 - avgSimilarity) * 50))} className="h-1.5" />
          </div>

          <div className="flex justify-between text-xs pt-1 border-t">
            <span className="text-muted-foreground">Search Latency</span>
            <span className="font-mono flex items-center gap-1">
              <Zap className="h-3 w-3 text-amber-500" />
              {metrics.search_time_ms || 0}ms
            </span>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
