"use client"

import { useEffect, useState } from "react"
import { apiService } from "@/services/api"
import { Document } from "@/types"
import { DocumentCard } from "@/components/documents/DocumentCard"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Loader2, Plus, Search } from "lucide-react"
import Link from "next/link"

export default function DocumentsPage() {
  const [documents, setDocuments] = useState<Document[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [error, setError] = useState("")

  const fetchDocuments = async () => {
    setIsLoading(true)
    try {
      const data = await apiService.listDocuments()
      setDocuments(data)
    } catch (err) {
      console.error("Failed to fetch documents", err)
      setError("Failed to load documents from the database.")
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    fetchDocuments()
  }, [])

  const handleDelete = async (id: string) => {
    try {
      await apiService.deleteDocument(id)
      setDocuments(prev => prev.filter(doc => doc.id !== id))
    } catch (err) {
      console.error("Failed to delete document", err)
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
            Manage the medical documents and guidelines indexed by the AI.
          </p>
        </div>
        <Link href="/upload">
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Upload Document
          </Button>
        </Link>
      </div>

      <div className="relative mb-6 max-w-md">
        <div className="absolute inset-y-0 left-0 flex items-center pl-3 pointer-events-none text-muted-foreground">
          <Search className="h-4 w-4" />
        </div>
        <Input 
          type="text" 
          placeholder="Search documents by title, category, or org..." 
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
        <div className="bg-destructive/10 text-destructive p-6 rounded-lg text-center">
          <p>{error}</p>
          <Button variant="outline" className="mt-4" onClick={fetchDocuments}>Try Again</Button>
        </div>
      ) : filteredDocs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-center border rounded-xl bg-muted/10 border-dashed">
          <div className="bg-muted p-4 rounded-full mb-4">
            <FileText className="w-8 h-8 text-muted-foreground" />
          </div>
          <h3 className="text-lg font-semibold mb-2">No documents found</h3>
          <p className="text-muted-foreground mb-6 max-w-sm">
            {searchQuery ? "Try adjusting your search query." : "Your knowledge base is empty. Upload medical documents to enable RAG."}
          </p>
          {!searchQuery && (
            <Link href="/upload">
              <Button variant="outline">Upload your first document</Button>
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {filteredDocs.map((doc) => (
            <DocumentCard key={doc.id} document={doc} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  )
}
// Adding missing FileText import in the above block
import { FileText } from "lucide-react"
