"use client"

import { useState, useEffect, useRef } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { ChatWindow } from "@/components/chat/ChatWindow"
import { ChatInput } from "@/components/chat/ChatInput"
import { ConversationList } from "@/components/chat/ConversationList"
import { Button } from "@/components/ui/button"
import type { Message } from "@/types"
import { Trash2, PlusCircle, MessageSquare } from "lucide-react"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export default function ChatPage() {
  const { accessToken } = useAuth()
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null)
  const [showSidebar, setShowSidebar] = useState(true)
  // Increment to trigger ConversationList refresh
  const [listRefreshKey, setListRefreshKey] = useState(0)

  // Load conversation messages when selecting from sidebar
  useEffect(() => {
    async function loadConversation() {
      if (!activeConversationId || !accessToken) return
      try {
        const res = await fetch(`${API_BASE}/api/history/${activeConversationId}`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: "include",
        })
        if (res.ok) {
          const data = await res.json()
          setMessages(
            data.messages.map((m: { role: Message["role"]; content: string; timestamp: string }, index: number) => ({
              id: `${activeConversationId}-${index}`,
              role: m.role,
              content: m.content,
              timestamp: new Date(m.timestamp),
            }))
          )
        }
      } catch (err) {
        console.error("Failed to load conversation:", err)
      }
    }
    loadConversation()
  }, [activeConversationId, accessToken])

  async function sendMessage(query: string) {
    if (!accessToken || !query.trim()) return

    setMessages((prev) => [...prev, {
      id: crypto.randomUUID(),
      role: "user",
      content: query,
      timestamp: new Date(),
    }])
    setIsLoading(true)

    try {
      const res = await fetch(`${API_BASE}/api/chat`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        credentials: "include",
        body: JSON.stringify({ query, conversation_id: activeConversationId }),
      })

      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail?.message || "Chat failed")
      }

      const data = await res.json()

      // If this was a new conversation, update ID and refresh sidebar list
      if (data.conversation_id && !activeConversationId) {
        setActiveConversationId(data.conversation_id)
        setListRefreshKey(k => k + 1)
      }

      setMessages((prev) => [...prev, {
        id: crypto.randomUUID(),
        role: "assistant",
        content: data.response,
        timestamp: new Date(),
      }])
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: crypto.randomUUID(),
          role: "assistant",
          content: err instanceof Error ? err.message : "An error occurred",
          timestamp: new Date(),
        },
      ])
    } finally {
      setIsLoading(false)
    }
  }

  const handleNewChat = () => {
    setActiveConversationId(null)
    setMessages([])
  }

  return (
    <div className="flex h-full bg-background relative">
      {/* Conversation Sidebar */}
      {showSidebar && (
        <div className="w-64 border-r bg-muted/20 overflow-y-auto hidden md:block">
          <div className="p-4">
            <Button variant="outline" size="sm" onClick={handleNewChat} className="w-full mb-4">
              <PlusCircle className="mr-2 h-4 w-4" />
              New Chat
            </Button>
            <ConversationList
              key={listRefreshKey}
              onSelectConversation={(id) => {
                setActiveConversationId(id)
              }}
              activeConversationId={activeConversationId}
              onConversationDeleted={(id) => {
                if (activeConversationId === id) {
                  setActiveConversationId(null)
                  setMessages([])
                }
              }}
            />
          </div>
        </div>
      )}

      {/* Main Chat Area */}
      <div className="flex flex-col flex-1">
        <header className="flex h-14 shrink-0 items-center justify-between border-b px-4 md:px-6 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-10">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="md:hidden"
              onClick={() => setShowSidebar(!showSidebar)}
            >
              <MessageSquare className="h-4 w-4" />
            </Button>
            <h1 className="font-semibold tracking-tight">AI Health Assistant</h1>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="ghost" size="sm" onClick={handleNewChat} disabled={isLoading} className="h-8">
              <PlusCircle className="mr-2 h-4 w-4" />
              <span className="hidden sm:inline">New Chat</span>
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={handleNewChat}
              disabled={messages.length === 0 || isLoading}
              className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          </div>
        </header>

        <div className="flex-1 overflow-hidden">
          <ChatWindow messages={messages} isLoading={isLoading} />
        </div>

        <div className="shrink-0 p-4 bg-gradient-to-t from-background via-background to-transparent pt-6 md:px-6">
          <div className="max-w-3xl mx-auto flex flex-col gap-2">
            <ChatInput onSend={sendMessage} isLoading={isLoading} />
            <p className="text-center text-[10px] text-muted-foreground px-4">
              AI can make mistakes. For accurate medical advice, always consult a qualified healthcare professional.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
