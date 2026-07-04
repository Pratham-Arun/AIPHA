"use client"

import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Moon, Sun, Monitor, Palette, Globe, Save } from "lucide-react"
import { apiService } from "@/services/api"

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [isClearing, setIsClearing] = useState(false)

  // Avoid hydration mismatch
  useEffect(() => setMounted(true), [])

  const handleClearMemory = async () => {
    if (!window.confirm("Are you sure you want to clear all conversation memory across all active agents?")) return
    
    setIsClearing(true)
    try {
      await apiService.clearMemory()
      alert("Conversation memory cleared successfully.")
    } catch (error) {
      alert("Failed to clear memory.")
      console.error(error)
    } finally {
      setIsClearing(false)
    }
  }

  if (!mounted) return null

  return (
    <div className="container max-w-4xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your interface preferences and application data.
        </p>
      </div>

      <div className="grid gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Palette className="w-5 h-5" />
              Appearance
            </CardTitle>
            <CardDescription>Customize how the AI Health Assistant looks.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label>Theme Preference</Label>
                <p className="text-sm text-muted-foreground">Select dark mode, light mode, or match system.</p>
              </div>
              <div className="flex bg-muted p-1 rounded-lg">
                <Button 
                  variant={theme === "light" ? "default" : "ghost"} 
                  size="sm" 
                  onClick={() => setTheme("light")}
                  className="rounded-md h-8"
                >
                  <Sun className="w-4 h-4 mr-2" />
                  Light
                </Button>
                <Button 
                  variant={theme === "dark" ? "default" : "ghost"} 
                  size="sm" 
                  onClick={() => setTheme("dark")}
                  className="rounded-md h-8"
                >
                  <Moon className="w-4 h-4 mr-2" />
                  Dark
                </Button>
                <Button 
                  variant={theme === "system" ? "default" : "ghost"} 
                  size="sm" 
                  onClick={() => setTheme("system")}
                  className="rounded-md h-8"
                >
                  <Monitor className="w-4 h-4 mr-2" />
                  System
                </Button>
              </div>
            </div>
            
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label>Accent Color</Label>
                <p className="text-sm text-muted-foreground">The primary color used for highlights and buttons.</p>
              </div>
              <Select defaultValue="teal" disabled>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Select color" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="teal">Emerald / Teal (Default)</SelectItem>
                  <SelectItem value="blue">Blue</SelectItem>
                  <SelectItem value="purple">Purple</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Globe className="w-5 h-5" />
              Language & Region
            </CardTitle>
            <CardDescription>Set your preferred language for the AI responses.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label>Primary Language</Label>
                <p className="text-sm text-muted-foreground">The AI will default to responding in this language.</p>
              </div>
              <Select defaultValue="en">
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Select language" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="en">English (US)</SelectItem>
                  <SelectItem value="uk">English (UK)</SelectItem>
                  <SelectItem value="es">Spanish</SelectItem>
                  <SelectItem value="fr">French</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="border-destructive/50">
          <CardHeader>
            <CardTitle className="text-destructive">Data Management</CardTitle>
            <CardDescription>Manage your conversation history and indexed documents.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-1">
                <p className="font-medium">Clear Conversation Memory</p>
                <p className="text-sm text-muted-foreground">Reset the context window for all agents. The AI will forget previous messages.</p>
              </div>
              <Button variant="destructive" onClick={handleClearMemory} disabled={isClearing}>
                {isClearing ? "Clearing..." : "Clear Memory"}
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
