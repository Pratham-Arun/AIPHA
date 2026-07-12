"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { 
  MessageSquare, 
  Files, 
  HeartPulse,
  Calculator, 
  Settings,
  LogOut,
} from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"

const userNavItems = [
  { name: "Dashboard", href: "/dashboard", icon: HeartPulse },
  { name: "Chat", href: "/chat", icon: MessageSquare },
  { name: "Medical Calculator", href: "/calculator", icon: Calculator },
  { name: "Documents", href: "/documents", icon: Files },
  { name: "Settings", href: "/settings", icon: Settings },
]

export function UserSidebar() {
  const pathname = usePathname()
  const { logout, user } = useAuth()

  return (
    <aside className="hidden md:flex w-64 flex-col border-r bg-orange-50 dark:bg-orange-950/30">
      <div className="flex h-16 items-center px-4 border-b border-orange-200 dark:border-orange-800">
        <Link href="/dashboard" className="flex items-center gap-2 font-bold text-lg text-orange-700 dark:text-orange-400">
          <HeartPulse className="h-6 w-6" />
          AIPHA
        </Link>
      </div>
      
      <div className="flex-1 overflow-auto py-4">
        <nav className="grid gap-1 px-2">
          {userNavItems.map((item) => {
            const isActive = pathname === item.href
            return (
              <Link key={item.name} href={item.href}>
                <span
                  className={cn(
                    "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors",
                    isActive 
                      ? "bg-orange-600 text-white hover:bg-orange-700" 
                      : "text-orange-900 dark:text-orange-100"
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

      <div className="p-4 border-t border-orange-200 dark:border-orange-800">
        <div className="rounded-lg border bg-card p-4 shadow-sm mb-4">
          <div className="flex items-center gap-2 mb-2">
            <div className="h-2 w-2 rounded-full bg-orange-500 animate-pulse"></div>
            <span className="text-sm font-medium">Welcome</span>
          </div>
          <p className="text-xs text-muted-foreground">
            {user?.display_name || "User"}
          </p>
        </div>
        
        <button
          onClick={() => logout()}
          className="flex items-center gap-3 w-full rounded-md px-3 py-2 text-sm font-medium text-orange-900 dark:text-orange-100 hover:bg-orange-100 dark:hover:bg-orange-900/50 transition-colors"
        >
          <LogOut className="h-4 w-4" />
          Logout
        </button>
      </div>
    </aside>
  )
}