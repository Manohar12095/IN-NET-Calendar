"use client"

import { useEffect, useState } from "react"
import { useUIStore } from "@/store/ui"
import { createClient } from "@/lib/supabase/client"
import { LoadingSkeleton } from "@/components/ui/LoadingSkeleton"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Plus, CheckSquare, Calendar } from "lucide-react"

export default function DashboardPage() {
  const setActivePage = useUIStore((state) => state.setActivePage)
  const [userName, setUserName] = useState<string>("User")
  const [currentTime, setCurrentTime] = useState(new Date())
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setActivePage("dashboard")
    
    // Live clock
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    
    // Fetch profile name
    const supabase = createClient()
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        supabase
          .from('profiles')
          .select('name')
          .eq('id', user.id)
          .single()
          .then(({ data }) => {
            if (data?.name) setUserName(data.name)
            setLoading(false)
          })
      }
    })

    return () => clearInterval(timer)
  }, [setActivePage])

  if (loading) {
    return (
      <div className="space-y-6">
        <LoadingSkeleton className="w-64 h-12" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
          <LoadingSkeleton className="h-24" />
        </div>
        <div className="grid md:grid-cols-3 gap-6">
          <LoadingSkeleton className="md:col-span-2 h-96" />
          <LoadingSkeleton className="h-96" />
        </div>
      </div>
    )
  }

  const timeString = currentTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Good morning, {userName} 👋</h2>
          <p className="text-muted-foreground mt-1 text-lg">{timeString}</p>
        </div>
      </div>

      {/* Counters */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Tasks Remaining</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">0</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Completed Today</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-green-600 dark:text-green-500">0</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">Overdue</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-destructive">0</div>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm font-medium text-muted-foreground">High Urgency</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold text-orange-500">0</div>
          </CardContent>
        </Card>
      </div>

      {/* Main Content Area */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Today's Tasks */}
        <Card className="lg:col-span-2 flex flex-col min-h-[400px]">
          <CardHeader className="flex flex-row items-center justify-between border-b bg-muted/20 pb-4">
            <CardTitle>Today&apos;s Tasks</CardTitle>
            <Button size="sm">
              <Plus className="h-4 w-4 mr-2" />
              Add Task
            </Button>
          </CardHeader>
          <CardContent className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="rounded-full bg-muted/50 p-4 mb-4">
              <CheckSquare className="h-8 w-8 text-muted-foreground" />
            </div>
            <h3 className="text-lg font-semibold mb-1">No tasks for today</h3>
            <p className="text-sm text-muted-foreground mb-4">
              You have a clear schedule. Enjoy your day!
            </p>
            <Button variant="outline">Create your first task &rarr;</Button>
          </CardContent>
        </Card>

        {/* Sidebar widgets */}
        <div className="space-y-6">
          {/* Upcoming Events */}
          <Card className="flex flex-col">
            <CardHeader className="border-b bg-muted/20 pb-4">
              <CardTitle className="text-lg">Upcoming Events</CardTitle>
            </CardHeader>
            <CardContent className="flex flex-col items-center justify-center p-6 min-h-[200px] text-center">
              <Calendar className="h-8 w-8 text-muted-foreground mb-2 opacity-20" />
              <p className="text-sm text-muted-foreground">No upcoming events this week</p>
            </CardContent>
          </Card>

          {/* Mini Calendar placeholder */}
          <Card>
            <CardHeader className="border-b bg-muted/20 pb-4">
              <CardTitle className="text-lg">Calendar</CardTitle>
            </CardHeader>
            <CardContent className="p-4">
              {/* This will be replaced by react-day-picker in Phase 3 */}
              <div className="aspect-square bg-muted/20 rounded-md flex items-center justify-center text-xs text-muted-foreground">
                Mini Calendar Placeholder
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  )
}
