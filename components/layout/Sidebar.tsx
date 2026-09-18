"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Calendar, LayoutDashboard, CheckSquare, Bell, Search, Settings, LogOut, PanelLeftClose, PanelLeftOpen } from "lucide-react"
import { useUIStore } from "@/store/ui"
import { Button } from "@/components/ui/button"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

export function Sidebar() {
  const pathname = usePathname()
  const router = useRouter()
  const { sidebarOpen, toggleSidebar } = useUIStore()
  const supabase = createClient()

  const navItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Calendar", href: "/calendar", icon: Calendar },
    { name: "Tasks", href: "/tasks", icon: CheckSquare },
    { name: "Notifications", href: "/notifications", icon: Bell },
    { name: "Search", href: "/search", icon: Search },
    { name: "Settings", href: "/settings", icon: Settings },
  ]

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push("/login")
  }

  return (
    <aside 
      className={`${sidebarOpen ? "w-64" : "w-20"} hidden md:flex flex-col h-full border-r bg-card transition-all duration-300 relative`}
    >
      <div className="h-16 flex items-center justify-between px-4 border-b">
        {sidebarOpen && (
          <Link href="/dashboard" className="font-bold text-lg tracking-tight truncate">
            IN NET Calendar
          </Link>
        )}
        <Button variant="ghost" size="icon" onClick={toggleSidebar} className={!sidebarOpen ? "mx-auto" : ""}>
          {sidebarOpen ? <PanelLeftClose className="h-5 w-5" /> : <PanelLeftOpen className="h-5 w-5" />}
        </Button>
      </div>

      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href)
          return (
            <Link key={item.name} href={item.href}>
              <span
                className={`flex items-center px-3 py-2.5 rounded-md transition-colors ${
                  isActive 
                    ? "bg-primary text-primary-foreground" 
                    : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                }`}
                title={!sidebarOpen ? item.name : undefined}
              >
                <item.icon className="h-5 w-5 flex-shrink-0" />
                {sidebarOpen && <span className="ml-3 truncate">{item.name}</span>}
              </span>
            </Link>
          )
        })}
      </div>

      <div className="p-4 border-t">
        <Button 
          variant="ghost" 
          className={`w-full ${!sidebarOpen ? "px-0 justify-center" : "justify-start"} text-muted-foreground hover:text-foreground`}
          onClick={handleLogout}
          title={!sidebarOpen ? "Log out" : undefined}
        >
          <LogOut className="h-5 w-5" />
          {sidebarOpen && <span className="ml-3">Log out</span>}
        </Button>
      </div>
    </aside>
  )
}
