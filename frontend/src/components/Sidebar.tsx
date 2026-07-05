"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { 
  MessageSquare, 
  Files, 
  Upload, 
  GitMerge, 
  BarChart2,
  HeartPulse,
  Calculator, 
  Settings,
  Activity,
} from "lucide-react"
import { Button } from "./ui/button"

const navItems = [
  { name: "Chat", href: "/chat", icon: MessageSquare },
  { name: "Knowledge Base", href: "/documents", icon: Files },
  { name: "Upload", href: "/upload", icon: Upload },
  { name: "Workflow Visualizer", href: "/workflow", icon: GitMerge },
  { name: "Analytics", href: "/analytics", icon: BarChart2 },
  { name: "System Dashboard", href: "/dashboard", icon: HeartPulse },
  { name: "Medical Calculator", href: "/calculator", icon: Calculator },
  { name: "Settings", href: "/settings", icon: Settings },
]

export function Sidebar() {
  const pathname = usePathname()

  return (
    <aside className="hidden md:flex w-64 flex-col border-r bg-muted/30">
      <div className="flex h-16 items-center px-4 border-b">
        <Link href="/" className="flex items-center gap-2 font-bold text-lg text-primary hover:opacity-80 transition-opacity">
          <Activity className="h-6 w-6" />
          AIPHA
        </Link>
      </div>
      
      <div className="flex-1 overflow-auto py-4">
        <nav className="grid gap-1 px-2">
          {navItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link key={item.name} href={item.href}>
                <span
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground transition-colors",
                    isActive ? "bg-primary text-primary-foreground hover:bg-primary/90 hover:text-primary-foreground" : "text-muted-foreground"
                  )}
                >
                  <item.icon className="h-4 w-4" />
                  {item.name}
                </span>
              </Link>
            )
          })}
        </nav>
      </div>

      <div className="p-4 border-t">
        <div className="rounded-lg border bg-card p-4 shadow-sm">
          <div className="flex items-center gap-2 mb-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-sm font-medium">System Status</span>
          </div>
          <p className="text-xs text-muted-foreground">All systems operational</p>
        </div>
      </div>
    </aside>
  )
}
