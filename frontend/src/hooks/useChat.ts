import { useState, useCallback } from "react"
import { Message, ChatResponse } from "@/types"
import { apiService } from "@/services/api"
import { v4 as uuidv4 } from "uuid"

export function useChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [threadId] = useState(() => uuidv4())

  const sendMessage = useCallback(async (content: string) => {
    if (!content.trim()) return

    const userMessage: Message = {
      id: uuidv4(),
      role: "user",
      content,
      timestamp: new Date(),
    }

    setMessages((prev) => [...prev, userMessage])
    setIsLoading(true)

    try {
      const response = await apiService.chat(content, threadId)
      
      const aiMessage: Message = {
        id: uuidv4(),
        role: "assistant",
        content: response.response,
        timestamp: new Date(),
        metadata: response,
      }
      
      setMessages((prev) => [...prev, aiMessage])
    } catch (error) {
      console.error("Chat error:", error)
      const errorMessage: Message = {
        id: uuidv4(),
        role: "assistant",
        content: "Sorry, I encountered an error connecting to the backend services. Please make sure the API server is running.",
        timestamp: new Date(),
      }
      setMessages((prev) => [...prev, errorMessage])
    } finally {
      setIsLoading(false)
    }
  }, [threadId])

  const clearChat = useCallback(async () => {
    try {
      await apiService.clearMemory()
      setMessages([])
    } catch (error) {
      console.error("Failed to clear chat memory:", error)
    }
  }, [])

  return {
    messages,
    isLoading,
    sendMessage,
    clearChat,
  }
}
