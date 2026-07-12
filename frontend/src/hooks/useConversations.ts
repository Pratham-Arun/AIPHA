"use client"

import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/AuthContext"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export interface ConversationSummary {
  conversation_id: string
  title: string
  created_at: string
  updated_at: string
  message_count: number
}

export function useConversations() {
  const { accessToken } = useAuth()
  const [conversations, setConversations] = useState<ConversationSummary[]>([])
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchConversations = useCallback(async () => {
    if (!accessToken) return
    setLoading(true)
    setError(null)
    try {
      const res = await fetch(`${API_BASE}/api/history`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error(`Status ${res.status}`)
      setConversations(await res.json())
    } catch (err) {
      setError("Failed to load conversations.")
    } finally {
      setLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    fetchConversations()
  }, [fetchConversations])

  const setActiveConversation = useCallback((id: string | null) => {
    setActiveConversationId(id)
  }, [])

  const startNewConversation = useCallback(() => {
    setActiveConversationId(null)
  }, [])

  const deleteConversation = useCallback(async (id: string) => {
    if (!accessToken) return
    try {
      const res = await fetch(`${API_BASE}/api/history/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error("Delete failed")
      setConversations(prev => prev.filter(c => c.conversation_id !== id))
      if (activeConversationId === id) {
        setActiveConversationId(null)
      }
    } catch {
      throw new Error("Failed to delete conversation.")
    }
  }, [accessToken, activeConversationId])

  const addConversation = useCallback((conv: ConversationSummary) => {
    setConversations(prev => {
      const exists = prev.find(c => c.conversation_id === conv.conversation_id)
      if (exists) {
        return prev.map(c => c.conversation_id === conv.conversation_id ? conv : c)
      }
      return [conv, ...prev]
    })
  }, [])

  return {
    conversations,
    activeConversationId,
    loading,
    error,
    setActiveConversation,
    startNewConversation,
    deleteConversation,
    addConversation,
    refresh: fetchConversations,
  }
}
