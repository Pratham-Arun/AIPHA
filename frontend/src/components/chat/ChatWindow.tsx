import { useRef, useEffect } from "react"
import { Message } from "@/types"
import { MessageBubble } from "./MessageBubble"
import { TypingIndicator } from "./TypingIndicator"
import { Activity } from "lucide-react"

interface ChatWindowProps {
  messages: Message[]
  isLoading: boolean
}

export function ChatWindow({ messages, isLoading }: ChatWindowProps) {
  const scrollRef = useRef<HTMLDivElement>(null)
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [messages, isLoading])

  return (
    <div className="flex-1 overflow-hidden relative flex flex-col h-full">
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto h-full"
        style={{ scrollbarGutter: "stable" }}
      >
        <div className="flex flex-col pb-6 pt-4 max-w-3xl mx-auto px-4 md:px-6">
          {messages.length === 0 ? (
            <div className="flex h-[50vh] flex-col items-center justify-center text-center px-4">
              <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-primary/10 text-primary mb-6">
                <Activity className="h-8 w-8" />
              </div>
              <h2 className="text-2xl font-bold mb-2">How can I help you today?</h2>
              <p className="text-muted-foreground max-w-md">
                I'm your AI health assistant. Ask me about medical conditions, drugs, nutrition, or upload a document for analysis.
              </p>
            </div>
          ) : (
            <>
              {messages.map((message) => (
                <MessageBubble key={message.id} message={message} />
              ))}
              {isLoading && <TypingIndicator />}
            </>
          )}
          <div ref={bottomRef} />
        </div>
      </div>
    </div>
  )
}
