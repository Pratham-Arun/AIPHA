"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { apiService } from "@/services/api"
import { UploadZone } from "@/components/upload/UploadZone"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Shield, FileText, CheckCircle2, AlertCircle } from "lucide-react"
import { cn } from "@/lib/utils"

export default function UploadPage() {
  const router = useRouter()
  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState("")
  const [category, setCategory] = useState("General")
  const [organization, setOrganization] = useState("General")
  
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<{ type: "idle" | "success" | "error", message: string }>({ type: "idle", message: "" })

  const handleUpload = async () => {
    if (!file) return

    setIsUploading(true)
    setProgress(20) // Fake initial progress
    setStatus({ type: "idle", message: "" })

    try {
      // Simulate progress for UI feedback since this can take a while for large PDFs
      const progressInterval = setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) return prev
          return prev + 10
        })
      }, 1000)

      await apiService.uploadDocument(file, title || file.name.replace(".pdf", ""), category, organization)
      
      clearInterval(progressInterval)
      setProgress(100)
      setStatus({ type: "success", message: "Document uploaded and indexed successfully!" })
      
      // Reset form after a delay
      setTimeout(() => {
        setFile(null)
        setTitle("")
        setProgress(0)
        setIsUploading(false)
        router.push("/documents")
      }, 2000)
    } catch (error: any) {
      console.error("Upload failed:", error)
      setProgress(0)
      setIsUploading(false)
      setStatus({ 
        type: "error", 
        message: error.response?.data?.detail || "Failed to upload document. Please try again." 
      })
    }
  }

  return (
    <div className="container max-w-4xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Upload Document</h1>
        <p className="text-muted-foreground">
          Add medical documents, reports, or research papers to the AI's knowledge base.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Select File</CardTitle>
              <CardDescription>Only PDF files are supported at this time.</CardDescription>
            </CardHeader>
            <CardContent>
              <UploadZone 
                onFileSelect={(f) => {
                  setFile(f)
                  if (f && !title) setTitle(f.name.replace(".pdf", ""))
                }} 
                selectedFile={file}
                isUploading={isUploading}
                progress={progress}
              />
            </CardContent>
          </Card>

          <Card className={!file ? "opacity-50 pointer-events-none transition-opacity" : "transition-opacity"}>
            <CardHeader>
              <CardTitle>Document Details</CardTitle>
              <CardDescription>Add metadata to help the AI organize and retrieve this document.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title">Document Title</Label>
                <Input 
                  id="title" 
                  value={title} 
                  onChange={(e) => setTitle(e.target.value)} 
                  placeholder="e.g. Type 2 Diabetes Treatment Guidelines"
                  disabled={isUploading}
                />
              </div>
              
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="category">Category</Label>
                  <Input 
                    id="category" 
                    value={category} 
                    onChange={(e) => setCategory(e.target.value)} 
                    placeholder="e.g. Guidelines, Report"
                    disabled={isUploading}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="organization">Organization</Label>
                  <Input 
                    id="organization" 
                    value={organization} 
                    onChange={(e) => setOrganization(e.target.value)} 
                    placeholder="e.g. WHO, CDC"
                    disabled={isUploading}
                  />
                </div>
              </div>

              {status.type !== "idle" && (
                <div className={cn(
                  "p-4 rounded-lg flex items-start gap-3 mt-4",
                  status.type === "success" ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400" : "bg-rose-500/10 text-rose-600 dark:text-rose-400"
                )}>
                  {status.type === "success" ? <CheckCircle2 className="h-5 w-5 mt-0.5" /> : <AlertCircle className="h-5 w-5 mt-0.5" />}
                  <div className="text-sm font-medium">{status.message}</div>
                </div>
              )}
            </CardContent>
            <CardFooter className="bg-muted/30 flex justify-end gap-3 border-t px-6 py-4">
              <Button 
                variant="outline" 
                onClick={() => {
                  setFile(null)
                  setTitle("")
                  setStatus({ type: "idle", message: "" })
                }}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button 
                onClick={handleUpload} 
                disabled={!file || isUploading}
                className="min-w-[120px]"
              >
                {isUploading ? "Uploading..." : "Upload & Index"}
              </Button>
            </CardFooter>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="bg-primary/5 border-primary/20">
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <Shield className="h-5 w-5 text-primary" />
                Privacy & Security
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-4">
              <p>
                All uploaded documents are processed locally. Data is chunked and stored in the local ChromaDB vector database.
              </p>
              <p>
                <strong>BM25 Indexing:</strong> Documents are also automatically added to the BM25 keyword index for hybrid search capability.
              </p>
              <p>
                Please ensure you have the right to upload and process any medical documents or patient data.
              </p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
