"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import {
  MessageSquare,
  Files,
  GitMerge,
  Activity,
  HeartPulse,
  Menu,
  BarChart2,
  Calculator,
  Settings,
  LogOut,
  Upload,
} from "lucide-react"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { useState } from "react"
import { useAuth } from "@/contexts/AuthContext"

// Common nav items for both roles
const commonItems = [
  { name: "Dashboard", href: "/dashboard", icon: HeartPulse },
  { name: "Chat", href: "/chat", icon: MessageSquare },
  { name: "Documents", href: "/documents", icon: Files },
]

// Admin-only bottom tab extras
const adminBottomItems = [
  { name: "Analytics", href: "/analytics", icon: BarChart2 },
]

// User-only bottom tab extras
const userBottomItems = [
  { name: "Calculator", href: "/calculator", icon: Calculator },
]

export function MobileNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)
  const { user, logout } = useAuth()
  const isAdmin = user?.role === "admin"

  const bottomItems = [
    ...commonItems,
    ...(isAdmin ? adminBottomItems : userBottomItems),
  ]

  return (
    <>
      {/* Bottom Tab Bar */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center justify-around border-t bg-background px-2 pb-safe">
        {bottomItems.map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "flex flex-col items-center justify-center gap-1 w-16 h-full text-xs font-medium transition-colors",
                isActive ? "text-primary" : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              <span>{item.name}</span>
            </Link>
          )
        })}

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger
            render={
              <button className="flex flex-col items-center justify-center gap-1 w-16 h-full text-xs font-medium text-muted-foreground hover:text-foreground transition-colors" />
            }
          >
              <Menu className="h-5 w-5" />
              <span>More</span>
          </SheetTrigger>
          <SheetContent side="right" className="w-[250px] sm:w-[300px]">
            <nav className="grid gap-4 py-6">
              <Link href="/dashboard" onClick={() => setOpen(false)} className="flex items-center gap-2 font-bold text-lg text-primary mb-4">
                <Activity className="h-6 w-6" />
                AIPHA
              </Link>

              <Link href="/calculator" onClick={() => setOpen(false)} className="flex items-center gap-2 text-sm font-medium hover:text-primary">
                <Calculator className="h-4 w-4" /> Medical Calculator
              </Link>
              <Link href="/settings" onClick={() => setOpen(false)} className="flex items-center gap-2 text-sm font-medium hover:text-primary">
                <Settings className="h-4 w-4" /> Settings
              </Link>

              {/* Admin-only items */}
              {isAdmin && (
                <>
                  <hr className="border-border" />
                  <Link href="/analytics" onClick={() => setOpen(false)} className="flex items-center gap-2 text-sm font-medium hover:text-primary">
                    <BarChart2 className="h-4 w-4" /> Analytics
                  </Link>
                  <Link href="/workflow" onClick={() => setOpen(false)} className="flex items-center gap-2 text-sm font-medium hover:text-primary">
                    <GitMerge className="h-4 w-4" /> Workflow
                  </Link>
                  <Link href="/upload" onClick={() => setOpen(false)} className="flex items-center gap-2 text-sm font-medium hover:text-primary">
                    <Upload className="h-4 w-4" /> Upload Document
                  </Link>
                </>
              )}

              <hr className="border-border" />
              <button
                onClick={() => { logout(); setOpen(false) }}
                className="flex items-center gap-2 text-sm font-medium text-destructive hover:text-destructive/80"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}
