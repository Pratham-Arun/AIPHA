"use client"

import { useChat } from "@/hooks/useChat"
import { ChatWindow } from "@/components/chat/ChatWindow"
import { ChatInput } from "@/components/chat/ChatInput"
import { Button } from "@/components/ui/button"
import { Trash2, PlusCircle } from "lucide-react"

export default function ChatPage() {
  const { messages, isLoading, sendMessage, clearChat } = useChat()

  const handleNewChat = () => {
    if (messages.length === 0) return
    if (window.confirm("Are you sure you want to start a new chat? This will clear the current conversation.")) {
      clearChat()
    }
  }

  return (
    <div className="flex flex-col h-full bg-background relative">
      <header className="flex h-14 shrink-0 items-center justify-between border-b px-4 md:px-6 bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 z-10">
        <h1 className="font-semibold tracking-tight">AI Health Assistant</h1>
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="sm" onClick={handleNewChat} disabled={messages.length === 0 || isLoading} className="h-8">
            <PlusCircle className="mr-2 h-4 w-4" />
            <span className="hidden sm:inline">New Chat</span>
          </Button>
          <Button variant="ghost" size="icon" onClick={handleNewChat} disabled={messages.length === 0 || isLoading} className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10">
            <Trash2 className="h-4 w-4" />
            <span className="sr-only">Clear Chat</span>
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
  )
}
