"use client"

import { useTheme } from "next-themes"
import { useEffect, useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Label } from "@/components/ui/label"
import { Button } from "@/components/ui/button"
import { Moon, Sun, Palette } from "lucide-react"

const ACCENT_COLORS = [
  { value: "teal",   label: "Teal",   css: "bg-teal-500",   text: "text-teal-500",   ring: "ring-teal-500"   },
  { value: "blue",   label: "Blue",   css: "bg-blue-500",   text: "text-blue-500",   ring: "ring-blue-500"   },
  { value: "cyan",   label: "Cyan",   css: "bg-cyan-500",   text: "text-cyan-500",   ring: "ring-cyan-500"   },
  { value: "orange", label: "Orange", css: "bg-orange-500", text: "text-orange-500", ring: "ring-orange-500" },
  { value: "red",    label: "Red",    css: "bg-red-500",    text: "text-red-500",    ring: "ring-red-500"    },
]

export default function SettingsPage() {
  const { theme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)
  const [accentColor, setAccentColor] = useState("teal")

  // Avoid hydration mismatch
  useEffect(() => {
    setMounted(true)
    const saved = localStorage.getItem("accent-color") || "teal"
    setAccentColor(saved)
    document.documentElement.setAttribute("data-accent", saved)
  }, [])

  const handleAccentChange = (color: string) => {
    setAccentColor(color)
    localStorage.setItem("accent-color", color)
    document.documentElement.setAttribute("data-accent", color)
  }

  if (!mounted) return null

  return (
    <div className="container max-w-4xl py-8 md:py-12 px-4 md:px-8">
      <div className="flex flex-col gap-2 mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground">
          Manage your interface preferences.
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
            {/* Theme */}
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label>Theme Preference</Label>
                <p className="text-sm text-muted-foreground">Select light or dark mode.</p>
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
              </div>
            </div>

            {/* Accent Color */}
            <div className="flex items-center justify-between">
              <div className="space-y-1">
                <Label>Accent Color</Label>
                <p className="text-sm text-muted-foreground">The primary color used for highlights and buttons.</p>
              </div>
              <div className="flex items-center gap-2">
                {ACCENT_COLORS.map((color) => (
                  <button
                    key={color.value}
                    title={color.label}
                    onClick={() => handleAccentChange(color.value)}
                    className={`h-8 w-8 rounded-full ${color.css} transition-transform hover:scale-110 focus:outline-none ${
                      accentColor === color.value
                        ? `ring-2 ring-offset-2 ${color.ring} scale-110`
                        : ""
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Selected accent label */}
            <p className="text-xs text-muted-foreground">
              Selected accent:{" "}
              <span className="font-medium capitalize">{accentColor}</span>
              {" "}— reload the page if colors don&apos;t update automatically.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
