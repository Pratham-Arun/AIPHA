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
  Menu
} from "lucide-react"
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet"
import { Button } from "./ui/button"
import { useState } from "react"

const mobileNavItems = [
  { name: "Chat", href: "/chat", icon: MessageSquare },
  { name: "Documents", href: "/documents", icon: Files },
  { name: "Workflow", href: "/workflow", icon: GitMerge },
  { name: "Dashboard", href: "/dashboard", icon: HeartPulse },
]

export function MobileNav() {
  const pathname = usePathname()
  const [open, setOpen] = useState(false)

  return (
    <>
      {/* Bottom Tab Bar for very small screens */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-50 flex h-16 items-center justify-around border-t bg-background px-2 pb-safe">
        {mobileNavItems.map((item) => {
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
              <button className="flex flex-col items-center justify-center gap-1 w-16 h-full text-xs font-medium text-muted-foreground hover:text-foreground transition-colors">
                <Menu className="h-5 w-5" />
                <span>More</span>
              </button>
            }
          />
          <SheetContent side="right" className="w-[250px] sm:w-[300px]">
            <nav className="grid gap-4 py-6">
              <Link href="/" onClick={() => setOpen(false)} className="flex items-center gap-2 font-bold text-lg text-primary mb-4">
                <Activity className="h-6 w-6" />
                AIPHA
              </Link>
              
              <Link href="/upload" onClick={() => setOpen(false)} className="text-sm font-medium hover:text-primary">Upload Document</Link>
              <Link href="/analytics" onClick={() => setOpen(false)} className="text-sm font-medium hover:text-primary">Analytics</Link>
              <Link href="/calculator" onClick={() => setOpen(false)} className="text-sm font-medium hover:text-primary">Medical Calculator</Link>
              <Link href="/settings" onClick={() => setOpen(false)} className="text-sm font-medium hover:text-primary">Settings</Link>
            </nav>
          </SheetContent>
        </Sheet>
      </div>
    </>
  )
}
