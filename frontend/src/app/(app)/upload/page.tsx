"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { UploadZone } from "@/components/upload/UploadZone"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card"
import { Shield, CheckCircle2 } from "lucide-react"
import { ErrorDisplay } from "@/components/ErrorDisplay"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export default function UploadPage() {
  const router = useRouter()
  const { user, accessToken } = useAuth()

  // Hard guard — users who somehow reach this page get a clear message
  if (user && user.role !== "admin") {
    return (
      <div className="container max-w-2xl py-20 px-8 text-center">
        <h1 className="text-2xl font-bold text-destructive mb-2">Access Denied</h1>
        <p className="text-muted-foreground">Only administrators can upload documents.</p>
        <Button className="mt-6" onClick={() => router.push("/documents")}>
          View Documents
        </Button>
      </div>
    )
  }

  const [file, setFile] = useState<File | null>(null)
  const [title, setTitle] = useState("")
  const [category, setCategory] = useState("General")
  const [organization, setOrganization] = useState("General")
  const [isUploading, setIsUploading] = useState(false)
  const [progress, setProgress] = useState(0)
  const [status, setStatus] = useState<{ type: "idle" | "success" | "error"; message: string }>({
    type: "idle",
    message: "",
  })

  const handleUpload = async () => {
    if (!file || !accessToken) return

    setIsUploading(true)
    setProgress(20)
    setStatus({ type: "idle", message: "" })

    try {
      const progressInterval = setInterval(() => {
        setProgress(prev => (prev >= 90 ? prev : prev + 10))
      }, 1000)

      // Use admin upload endpoint
      const formData = new FormData()
      formData.append("file", file)
      formData.append("title", title || file.name.replace(".pdf", ""))
      formData.append("category", category)
      formData.append("organization", organization)

      const res = await fetch(`${API_BASE}/api/admin/upload`, {
        method: "POST",
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
        body: formData,
      })

      clearInterval(progressInterval)

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail?.message || err.detail || "Upload failed")
      }

      setProgress(100)
      setStatus({ type: "success", message: "Document uploaded and indexed successfully!" })

      setTimeout(() => {
        setFile(null)
        setTitle("")
        setProgress(0)
        setIsUploading(false)
        router.push("/documents")
      }, 2000)
    } catch (error: any) {
      setProgress(0)
      setIsUploading(false)
      setStatus({ type: "error", message: error instanceof Error ? error.message : "Upload failed" })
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
              <CardDescription>Only PDF files are supported. Maximum size: 50 MB.</CardDescription>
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

              {status.type === "success" && (
                <div className="p-4 rounded-lg flex items-start gap-3 mt-4 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-5 w-5 mt-0.5" />
                  <div className="text-sm font-medium">{status.message}</div>
                </div>
              )}
              {status.type === "error" && (
                <div className="mt-4">
                  <ErrorDisplay error={status.message} compact />
                </div>
              )}
            </CardContent>
            <CardFooter className="bg-muted/30 flex justify-end gap-3 border-t px-6 py-4">
              <Button
                variant="outline"
                onClick={() => { setFile(null); setTitle(""); setStatus({ type: "idle", message: "" }) }}
                disabled={isUploading}
              >
                Cancel
              </Button>
              <Button onClick={handleUpload} disabled={!file || isUploading} className="min-w-[120px]">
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
                Admin Upload
              </CardTitle>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground space-y-3">
              <p>Documents uploaded here are marked <strong>verified</strong> and immediately indexed into ChromaDB.</p>
              <p>Only PDF files are accepted. Maximum file size is 50 MB.</p>
              <p>After upload, documents appear in the Knowledge Base and are available for RAG retrieval.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
