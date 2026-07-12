"use client"

import { useEffect, useState } from "react"
import { useRouter, usePathname } from "next/navigation"
import { useAuth } from "@/contexts/AuthContext"
import { ProtectedRoute } from "@/components/ProtectedRoute"
import { ConnectionProvider } from "@/components/ConnectionProvider"
import { ConnectionStatus } from "@/components/ConnectionStatus"
import { AdminSidebar } from "@/components/layout/AdminSidebar"
import { UserSidebar } from "@/components/layout/UserSidebar"

function AuthLayoutContent({ children }: { children: React.ReactNode }) {
  const { user, isAuthenticated, isLoading } = useAuth()
  const router = useRouter()
  const pathname = usePathname()
  const [toast, setToast] = useState<string | null>(null)

  // Admin-only routes
  const adminOnlyRoutes = ["/analytics", "/workflow", "/upload"]
  const isAdminOnlyRoute = adminOnlyRoutes.some(route => pathname.startsWith(route))

  useEffect(() => {
    if (!isLoading && isAuthenticated && user?.role === "user" && isAdminOnlyRoute) {
      setToast("Access denied: this page is for administrators only.")
      const t = setTimeout(() => setToast(null), 3500)
      router.push("/dashboard")
      return () => clearTimeout(t)
    }
  }, [isAuthenticated, isLoading, user, isAdminOnlyRoute, router])

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    )
  }

  return (
    <ConnectionProvider>
      <div className="flex h-screen overflow-hidden bg-background relative">
        {/* Status indicator floats in the top right corner */}
        <div className="absolute top-3 right-4 z-50">
          <ConnectionStatus />
        </div>

        {/* Access-denied toast */}
        {toast && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-[100] bg-destructive text-white text-sm px-5 py-3 rounded-xl shadow-lg animate-fade-in">
            {toast}
          </div>
        )}
        
        {user?.role === "admin" ? <AdminSidebar /> : <UserSidebar />}
        
        <div className="flex flex-1 flex-col overflow-hidden pb-16 md:pb-0">
          <main className="flex-1 overflow-y-auto">
            {children}
          </main>
        </div>
      </div>
    </ConnectionProvider>
  )
}

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ProtectedRoute>
      <AuthLayoutContent>{children}</AuthLayoutContent>
    </ProtectedRoute>
  )
}
