import { Document } from "@/types"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Trash2, FileText, Calendar, Building2, Layers } from "lucide-react"

interface DocumentCardProps {
  document: Document
  onDelete?: (id: string) => void
}

export function DocumentCard({ document: doc, onDelete }: DocumentCardProps) {
  const date = new Date(doc.upload_date).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  })

  return (
    <Card className="flex flex-col h-full overflow-hidden transition-all hover:shadow-md border-muted">
      <CardHeader className="pb-3 bg-muted/20 border-b">
        <div className="flex justify-between items-start gap-4">
          <div className="flex items-center gap-2">
            <div className="p-2 bg-primary/10 rounded-lg text-primary shrink-0">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <CardTitle className="text-base line-clamp-1" title={doc.title}>
                {doc.title}
              </CardTitle>
              <p className="text-xs text-muted-foreground truncate" title={doc.filename}>
                {doc.filename}
              </p>
            </div>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="pt-4 pb-2 flex-1">
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Building2 className="h-4 w-4 shrink-0" />
            <span className="truncate">{doc.organization}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Layers className="h-4 w-4 shrink-0" />
            <span>{doc.category}</span>
          </div>
          
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Calendar className="h-4 w-4 shrink-0" />
            <span>{date}</span>
          </div>

          <div className="mt-2 flex flex-wrap gap-2">
            {doc.indexed ? (
              <Badge variant="secondary" className="bg-emerald-500/10 text-emerald-600 hover:bg-emerald-500/20">
                Indexed
              </Badge>
            ) : (
              <Badge variant="outline" className="text-amber-500 border-amber-500/50">
                Pending
              </Badge>
            )}
            <Badge variant="outline" className="bg-muted/50">
              {doc.chunk_count} chunks
            </Badge>
          </div>
        </div>
      </CardContent>
      
      <CardFooter className="pt-2 pb-4 flex justify-end">
        {onDelete && (
          <Button
            variant="ghost"
            size="sm"
            className="text-destructive hover:bg-destructive/10 hover:text-destructive w-full"
            onClick={() => {
              if (window.confirm(`Are you sure you want to delete "${doc.title}"? This cannot be undone.`)) {
                onDelete(doc.id)
              }
            }}
          >
            <Trash2 className="h-4 w-4 mr-2" />
            Delete Document
          </Button>
        )}
      </CardFooter>
    </Card>
  )
}
