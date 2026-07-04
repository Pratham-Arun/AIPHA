import { Card, CardContent } from "@/components/ui/card"
import { LucideIcon } from "lucide-react"

interface MetricCardProps {
  title: string
  value: string | number
  icon: LucideIcon
  description?: string
  trend?: {
    value: number
    label: string
    positive?: boolean
  }
}

export function MetricCard({ title, value, icon: Icon, description, trend }: MetricCardProps) {
  return (
    <Card>
      <CardContent className="p-6">
        <div className="flex items-center justify-between space-y-0 pb-2">
          <p className="tracking-tight text-sm font-medium text-muted-foreground uppercase">{title}</p>
          <div className="p-2 bg-primary/10 text-primary rounded-full">
            <Icon className="h-4 w-4" />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <div className="text-3xl font-bold">{value}</div>
          
          {(trend || description) && (
            <div className="flex items-center text-xs">
              {trend && (
                <span className={`font-medium ${trend.positive ? 'text-emerald-500' : 'text-rose-500'}`}>
                  {trend.positive ? '+' : '-'}{Math.abs(trend.value)}%
                </span>
              )}
              {description && (
                <span className={`text-muted-foreground ${trend ? 'ml-1.5' : ''}`}>
                  {description}
                </span>
              )}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
