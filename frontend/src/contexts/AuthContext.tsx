"use client"

import React, { createContext, useContext, useState, useEffect, useCallback } from "react"
import { setApiToken, setApiRefreshFn, setApiLogoutFn } from "@/lib/apiClient"
import { injectAxiosToken } from "@/services/api"

export interface User {
  id: string
  email: string
  display_name: string
  role: "admin" | "user"
  preferences?: {
    theme: string
    mode: string
  }
}

interface AuthContextValue {
  user: User | null
  accessToken: string | null
  isAuthenticated: boolean
  isLoading: boolean
  login: (email: string, password: string) => Promise<void>
  logout: () => Promise<void>
  refreshToken: () => Promise<string | null>
}

const AuthContext = createContext<AuthContextValue | null>(null)

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null)
  const [accessToken, setAccessToken] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  const isAuthenticated = !!user && !!accessToken

  // Silent token refresh on mount
  useEffect(() => {
    async function attemptRefresh() {
      try {
        const res = await fetch(`${API_BASE}/api/token/refresh`, {
          method: "POST",
          credentials: "include",
        })
        if (res.ok) {
          const data = await res.json()
          // Fetch user profile
          const profileRes = await fetch(`${API_BASE}/api/profile`, {
            headers: { Authorization: `Bearer ${data.access_token}` },
            credentials: "include",
          })
          if (profileRes.ok) {
            const profile = await profileRes.json()
            const userObj: User = {
              id: profile.id,
              email: profile.email,
              display_name: profile.display_name,
              role: profile.role,
              preferences: profile.preferences,
            }
            setUser(userObj)
            setAccessToken(data.access_token)
            setApiToken(data.access_token)
            injectAxiosToken(data.access_token)

            // Apply saved theme on mount
            if (profile.preferences?.theme) {
              document.documentElement.setAttribute("data-theme", profile.preferences.theme)
              document.documentElement.setAttribute("data-accent", profile.preferences.theme)
            }
            if (profile.preferences?.mode) {
              const isDark = profile.preferences.mode === "dark"
              document.documentElement.classList.toggle("dark", isDark)
              localStorage.setItem("theme-mode", profile.preferences.mode)
            }
          }
        }
      } catch {
        // No valid session — stay unauthenticated
      } finally {
        setIsLoading(false)
      }
    }
    attemptRefresh()
  }, [])

  const login = useCallback(async (email: string, password: string) => {
    const res = await fetch(`${API_BASE}/api/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "include",
    })
    if (!res.ok) {
      const err = await res.json().catch(() => ({ detail: "Login failed" }))
      throw new Error(err.detail?.message || err.detail || "Login failed")
    }
    const data = await res.json()
    const userObj: User = {
      id: data.user.id,
      email: data.user.email,
      display_name: data.user.display_name,
      role: data.user.role,
      preferences: data.user.preferences,
    }
    setUser(userObj)
    setAccessToken(data.access_token)
    setApiToken(data.access_token)
    injectAxiosToken(data.access_token)

    // Apply role-default theme if user has no saved preference
    const theme = data.user.preferences?.theme || (data.user.role === "admin" ? "teal" : "orange")
    document.documentElement.setAttribute("data-theme", theme)
    document.documentElement.setAttribute("data-accent", theme)
    const mode = data.user.preferences?.mode || "light"
    document.documentElement.classList.toggle("dark", mode === "dark")
    localStorage.setItem("theme-mode", mode)
  }, [])

  const logout = useCallback(async () => {
    try {
      if (accessToken) {
        await fetch(`${API_BASE}/api/logout`, {
          method: "POST",
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: "include",
        })
      }
    } finally {
      setUser(null)
      setAccessToken(null)
      setApiToken(null)
      injectAxiosToken(null)
    }
  }, [accessToken])

  const refreshToken = useCallback(async () => {
    const res = await fetch(`${API_BASE}/api/token/refresh`, {
      method: "POST",
      credentials: "include",
    })
    if (!res.ok) {
      setUser(null)
      setAccessToken(null)
      setApiToken(null)
      injectAxiosToken(null)
      return null
    }
    const data = await res.json()
    setAccessToken(data.access_token)
    setApiToken(data.access_token)
    injectAxiosToken(data.access_token)
    return data.access_token
  }, [])

  // Wire apiClient with token management functions
  useEffect(() => {
    setApiRefreshFn(refreshToken)
    setApiLogoutFn(logout)
  }, [refreshToken, logout])

  return (
    <AuthContext.Provider
      value={{
        user,
        accessToken,
        isAuthenticated,
        isLoading,
        login,
        logout,
        refreshToken,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider")
  }
  return ctx
}