"use client"

import { useState, useEffect } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { Trash2 } from "lucide-react"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

interface ConversationSummary {
  conversation_id: string
  title: string
  created_at: string
  updated_at: string
  message_count: number
}

interface Props {
  onSelectConversation: (id: string) => void
  activeConversationId: string | null
  onConversationDeleted?: (id: string) => void
}

export function ConversationList({ onSelectConversation, activeConversationId, onConversationDeleted }: Props) {
  const { accessToken } = useAuth()
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    async function fetchConversations() {
      if (!accessToken) return
      setLoading(true)
      try {
        const res = await fetch(`${API_BASE}/api/history`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: "include",
        })
        if (res.ok) {
          setConversations(await res.json())
        }
      } catch (err) {
        console.error("Failed to load conversations:", err)
      } finally {
        setLoading(false)
      }
    }
    fetchConversations()
  }, [accessToken])

  async function handleDelete(e: React.MouseEvent, id: string) {
    e.stopPropagation()
    if (!accessToken) return
    if (!window.confirm("Delete this conversation?")) return
    setDeletingId(id)
    try {
      const res = await fetch(`${API_BASE}/api/history/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (res.ok) {
        setConversations(prev => prev.filter(c => c.conversation_id !== id))
        onConversationDeleted?.(id)
      }
    } catch (err) {
      console.error("Failed to delete conversation:", err)
    } finally {
      setDeletingId(null)
    }
  }

  function groupByDate(convs: ConversationSummary[]) {
    const now = new Date()
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const yesterday = new Date(today.getTime() - 86400000)
    const weekAgo = new Date(today.getTime() - 7 * 86400000)

    const groups: Record<string, ConversationSummary[]> = {
      "Today": [],
      "Yesterday": [],
      "This Week": [],
      "Earlier": [],
    }

    convs.forEach((conv) => {
      const updated = new Date(conv.updated_at)
      if (updated >= today) groups["Today"].push(conv)
      else if (updated >= yesterday) groups["Yesterday"].push(conv)
      else if (updated >= weekAgo) groups["This Week"].push(conv)
      else groups["Earlier"].push(conv)
    })

    return groups
  }

  if (loading) {
    return <div className="p-4 text-sm text-muted-foreground">Loading conversations...</div>
  }

  if (conversations.length === 0) {
    return (
      <div className="p-4 text-sm text-muted-foreground">
        No conversations yet. Start a new chat!
      </div>
    )
  }

  const grouped = groupByDate(conversations)

  return (
    <div className="space-y-4">
      {Object.entries(grouped).map(([label, convs]) => {
        if (convs.length === 0) return null
        return (
          <div key={label}>
            <h3 className="text-xs font-semibold text-muted-foreground px-2 mb-1">{label}</h3>
            {convs.map((conv) => {
              const isActive = activeConversationId === conv.conversation_id
              const isDeleting = deletingId === conv.conversation_id
              return (
                <div
                  key={conv.conversation_id}
                  className={`group flex items-center gap-1 px-2 py-2 rounded-md transition-colors cursor-pointer ${
                    isActive ? "bg-primary/10 text-primary" : "hover:bg-muted"
                  }`}
                  onClick={() => onSelectConversation(conv.conversation_id)}
                >
                  <span className="flex-1 text-sm truncate min-w-0">
                    {conv.title || "Untitled"}
                  </span>
                  <button
                    className={`shrink-0 p-1 rounded opacity-0 group-hover:opacity-100 hover:text-destructive hover:bg-destructive/10 transition-all ${
                      isDeleting ? "opacity-100 animate-spin" : ""
                    }`}
                    onClick={(e) => handleDelete(e, conv.conversation_id)}
                    title="Delete conversation"
                    disabled={isDeleting}
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}
