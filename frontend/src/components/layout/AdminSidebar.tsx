"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { 
  MessageSquare, 
  Files, 
  BarChart2,
  HeartPulse,
  Calculator, 
  Settings,
  GitMerge,
  Upload,
  LogOut,
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"

const adminNavItems = [
  { name: "Dashboard", href: "/dashboard", icon: HeartPulse },
  { name: "Chat", href: "/chat", icon: MessageSquare },
  { name: "Medical Calculator", href: "/calculator", icon: Calculator },
  { name: "Documents", href: "/documents", icon: Files },
  { name: "Upload Document", href: "/upload", icon: Upload },
  { name: "Analytics", href: "/analytics", icon: BarChart2 },
  { name: "Workflow Visualizer", href: "/workflow", icon: GitMerge },
  { name: "Settings", href: "/settings", icon: Settings },
]

export function AdminSidebar() {
  const pathname = usePathname()
  const { logout, user } = useAuth()

  return (
    <aside className="hidden md:flex w-64 flex-col border-r bg-teal-50 dark:bg-teal-950/30">
      <div className="flex h-16 items-center px-4 border-b border-teal-200 dark:border-teal-800">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-lg text-teal-700 dark:text-teal-400">
          <HeartPulse className="h-6 w-6" />
          AIPHA
        </Link>
      </div>
      
      <div className="flex-1 overflow-auto py-4">
        <nav className="grid gap-1 px-2">
          {adminNavItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link key={item.name} href={item.href}>
                <span
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors",
                    isActive 
                      ? "bg-teal-600 text-white hover:bg-teal-700" 
                      : "text-teal-900 dark:text-teal-100"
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

      <div className="p-4 border-t border-teal-200 dark:border-teal-800">
        <div className="rounded-lg border bg-card p-4 shadow-sm mb-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="h-2 w-2 rounded-full bg-teal-500 animate-pulse"></div>
            <span className="text-sm font-medium">Admin Mode</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {user?.display_name || "Administrator"}
          </p>
        </div>
        
        <button
          onClick={() => logout()}
          className="flex items-center gap-3 w-full rounded-md px-3 py-2 text-sm font-medium text-teal-900 dark:text-teal-100 hover:bg-teal-100 dark:hover:bg-teal-900/50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </aside>
  )
}