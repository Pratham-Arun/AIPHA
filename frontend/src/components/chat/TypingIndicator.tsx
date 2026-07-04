import { motion } from "framer-motion"
import { Activity } from "lucide-react"

export function TypingIndicator() {
  return (
    <div className="flex w-full mt-4 space-x-3 max-w-3xl mx-auto px-4">
      <div className="flex-shrink-0">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Activity className="h-5 w-5" />
        </div>
      </div>
      <div className="flex-1">
        <div className="flex flex-col gap-2 rounded-2xl rounded-tl-none bg-muted px-4 py-3 text-sm w-[100px]">
          <div className="flex items-center h-5 gap-1">
            <motion.div
              className="h-2 w-2 rounded-full bg-foreground/40"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: 0 }}
            />
            <motion.div
              className="h-2 w-2 rounded-full bg-foreground/40"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: 0.2 }}
            />
            <motion.div
              className="h-2 w-2 rounded-full bg-foreground/40"
              animate={{ y: [0, -5, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, delay: 0.4 }}
            />
          </div>
        </div>
      </div>
    </div>
  )
}
