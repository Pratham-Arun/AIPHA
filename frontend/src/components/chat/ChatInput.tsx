import { useState, useRef, useEffect } from "react"
import { Send, Command, Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"

interface ChatInputProps {
  onSend: (message: string) => void
  isLoading: boolean
}

export function ChatInput({ onSend, isLoading }: ChatInputProps) {
  const [input, setInput] = useState("")
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Auto-resize textarea
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "inherit"
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`
    }
  }, [input])

  const handleSend = () => {
    if (!input.trim() || isLoading) return
    onSend(input)
    setInput("")
    if (textareaRef.current) {
      textareaRef.current.style.height = "inherit"
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault()
      handleSend()
    }
  }

  return (
    <div className="relative flex w-full flex-col max-w-3xl mx-auto rounded-xl border bg-background shadow-sm overflow-hidden focus-within:ring-1 focus-within:ring-primary transition-all">
      <Textarea
        ref={textareaRef}
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask anything about health, medicine, nutrition, or your documents..."
        className="min-h-[60px] w-full resize-none border-0 bg-transparent px-4 py-4 focus-visible:ring-0 sm:text-sm"
        rows={1}
        disabled={isLoading}
      />
      <div className="flex items-center justify-between px-4 pb-3 pt-1">
        <div className="flex items-center text-xs text-muted-foreground gap-2">
          <kbd className="pointer-events-none inline-flex h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium opacity-100">
            <span className="text-xs">⇧</span> Enter
          </kbd>
          <span className="hidden sm:inline">to add a new line</span>
        </div>
        <Button 
          size="sm" 
          onClick={handleSend} 
          disabled={!input.trim() || isLoading}
          className="rounded-full h-8 w-8 p-0"
        >
          {isLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
          <span className="sr-only">Send</span>
        </Button>
      </div>
    </div>
  )
}
