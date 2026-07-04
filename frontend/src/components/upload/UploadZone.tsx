"use client"

import { useState, useCallback } from "react"
import { useDropzone } from "react-dropzone"
import { UploadCloud, File, X, CheckCircle2, AlertCircle, Loader2 } from "lucide-react"
import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"

interface UploadZoneProps {
  onFileSelect: (file: File | null) => void
  selectedFile: File | null
  isUploading: boolean
  progress: number
}

export function UploadZone({ onFileSelect, selectedFile, isUploading, progress }: UploadZoneProps) {
  const [isDragActive, setIsDragActive] = useState(false)

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      onFileSelect(acceptedFiles[0])
    }
  }, [onFileSelect])

  const { getRootProps, getInputProps } = useDropzone({
    onDrop,
    accept: {
      'application/pdf': ['.pdf']
    },
    maxFiles: 1,
    multiple: false,
    disabled: isUploading,
    onDragEnter: () => setIsDragActive(true),
    onDragLeave: () => setIsDragActive(false),
    onDropAccepted: () => setIsDragActive(false),
    onDropRejected: () => setIsDragActive(false),
  })

  return (
    <div className="w-full">
      {!selectedFile ? (
        <div
          {...getRootProps()}
          className={cn(
            "relative flex flex-col items-center justify-center w-full h-64 border-2 border-dashed rounded-xl transition-colors cursor-pointer outline-none",
            isDragActive 
              ? "border-primary bg-primary/5" 
              : "border-muted-foreground/25 bg-muted/10 hover:bg-muted/30 hover:border-muted-foreground/50",
            isUploading && "pointer-events-none opacity-60"
          )}
        >
          <input {...getInputProps()} />
          <div className="flex flex-col items-center justify-center pt-5 pb-6 text-center px-4">
            <div className={cn(
              "p-4 rounded-full mb-4",
              isDragActive ? "bg-primary/20 text-primary" : "bg-muted text-muted-foreground"
            )}>
              <UploadCloud className="w-8 h-8" />
            </div>
            <p className="mb-2 text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">Click to upload</span> or drag and drop
            </p>
            <p className="text-xs text-muted-foreground">PDF Medical Documents (Max 10MB)</p>
          </div>
        </div>
      ) : (
        <div className="relative flex items-center p-4 border rounded-xl bg-card overflow-hidden">
          {isUploading && (
            <div 
              className="absolute left-0 top-0 bottom-0 bg-primary/10 transition-all duration-300 ease-out"
              style={{ width: `${progress}%` }}
            />
          )}
          
          <div className="flex items-center justify-center w-12 h-12 rounded-lg bg-primary/10 text-primary shrink-0 z-10">
            {isUploading ? <Loader2 className="w-6 h-6 animate-spin" /> : <File className="w-6 h-6" />}
          </div>
          
          <div className="ml-4 flex-1 min-w-0 z-10">
            <p className="text-sm font-medium text-foreground truncate">
              {selectedFile.name}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
            </p>
          </div>
          
          <div className="ml-4 shrink-0 z-10 flex items-center gap-2">
            {isUploading ? (
              <span className="text-xs font-medium text-primary">{progress}%</span>
            ) : (
              <Button 
                variant="ghost" 
                size="icon" 
                onClick={(e) => {
                  e.stopPropagation()
                  onFileSelect(null)
                }}
                className="text-muted-foreground hover:text-destructive hover:bg-destructive/10"
              >
                <X className="w-4 h-4" />
                <span className="sr-only">Remove file</span>
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
