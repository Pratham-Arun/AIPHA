import { Sidebar } from "@/components/Sidebar"
import { MobileNav } from "@/components/MobileNav"
import { ConnectionProvider } from "@/components/ConnectionProvider"
import { ConnectionStatus } from "@/components/ConnectionStatus"

export default function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <ConnectionProvider>
      <div className="flex h-screen overflow-hidden bg-background relative">
        {/* Status indicator floats in the top right corner */}
        <div className="absolute top-3 right-4 z-50">
          <ConnectionStatus />
        </div>
        
        <Sidebar />
        <div className="flex flex-1 flex-col overflow-hidden pb-16 md:pb-0">
          <main className="flex-1 overflow-y-auto">
            {children}
          </main>
        </div>
        <MobileNav />
      </div>
    </ConnectionProvider>
  )
}
