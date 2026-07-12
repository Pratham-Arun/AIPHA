"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { Document } from "@/types"
import { DocumentCard } from "@/components/documents/DocumentCard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { FileText, Loader2, Plus, Search, Upload } from "lucide-react"
import Link from "next/link"
import { ErrorDisplay } from "@/components/ErrorDisplay"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export default function DocumentsPage() {
  const { user, accessToken } = useAuth()
  const isAdmin = user?.role === "admin"

  const [documents, setDocuments] = useState<Document[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [error, setError] = useState("")

  const fetchDocuments = async () => {
    if (!accessToken) return
    setIsLoading(true)
    setError("")
    try {
      const res = await fetch(`${API_BASE}/api/documents`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error(`Status ${res.status}`)
      setDocuments(await res.json())
    } catch (err) {
      setError("Failed to load documents from the database.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchDocuments()
  }, [accessToken])

  const handleDelete = async (id: string) => {
    if (!accessToken || !isAdmin) return
    try {
      const res = await fetch(`${API_BASE}/api/admin/document/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error("Delete failed")
      setDocuments(prev => prev.filter(doc => doc.id !== id))
    } catch (err) {
      alert("Failed to delete document")
    }
  }

  const filteredDocs = documents.filter(doc =>
    doc.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.category.toLowerCase().includes(searchQuery.toLowerCase()) ||
    doc.organization.toLowerCase().includes(searchQuery.toLowerCase())
  )

  return (
    <div className="container max-w-6xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Knowledge Base</h1>
          <p className="text-muted-foreground mt-1">
            {isAdmin
              ? "Manage the medical documents and guidelines indexed by the AI."
              : "Browse the medical documents available to the AI."}
          </p>
        </div>
        {/* Upload button — admin only (frontend convenience; backend enforces) */}
        {isAdmin && (
          <Link href="/upload">
            <Button>
              <Upload className="w-4 h-4 mr-2" />
              Upload Document
            </Button>
          </Link>
        )}
      </div>

      <div className="relative mb-6 max-w-md">
        <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted-foreground">
          <Search className="h-4 w-4" />
        </div>
        <Input
          type="text"
          placeholder="Search by title, category, or organisation..."
          className="pl-10"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
        />
      </div>

      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 text-muted-foreground">
          <Loader2 className="w-8 h-8 animate-spin mb-4 text-primary" />
          <p>Loading documents...</p>
        </div>
      ) : error ? (
        <ErrorDisplay error={error} onRetry={fetchDocuments} />
      ) : filteredDocs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border rounded-xl bg-muted/10 border-dashed">
          <div className="bg-muted p-4 rounded-full mb-4">
            <FileText className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No documents found</h3>
          <p className="text-muted-foreground mb-6 max-w-sm">
            {searchQuery
              ? "Try adjusting your search query."
              : isAdmin
              ? "Your knowledge base is empty. Upload medical documents to enable RAG."
              : "No documents have been uploaded yet."}
          </p>
          {!searchQuery && isAdmin && (
            <Link href="/upload">
              <Button variant="outline">
                <Plus className="w-4 h-4 mr-2" />
                Upload your first document
              </Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredDocs.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              // Pass onDelete only for admins; DocumentCard hides the button when undefined
              onDelete={isAdmin ? handleDelete : undefined}
            />
          ))}
        </div>
      )}
    </div>
  )
}
