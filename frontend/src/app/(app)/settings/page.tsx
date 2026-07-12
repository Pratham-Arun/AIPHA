"use client"

import { useState, useEffect, useCallback } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { Button } from "@/components/ui/button"
import { RefreshCw, Server, Cpu, Database, GitBranch, Clock, CheckCircle2, XCircle } from "lucide-react"

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"

interface UserProfile {
  id: string
  email: string
  display_name: string
  role: string
  preferences: {
    theme: string
    mode: string
  }
}

interface VersionInfo {
  name: string
  version: string
  environment: string
  python: string
  langgraph: string
  documents: number
  vectors: number
  components: Record<string, boolean>
  startup_time: string
  status: string
  warnings: string[]
  build: {
    git_commit: string
    build_date: string
    deployment: string
  }
}

const THEMES = ["teal", "orange", "blue", "purple", "green"] as const

export default function SettingsPage() {
  const { user, accessToken } = useAuth()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState("")
  const [error, setError] = useState("")

  // Form state
  const [displayName, setDisplayName] = useState("")
  const [email, setEmail] = useState("")
  const [currentPassword, setCurrentPassword] = useState("")
  const [newPassword, setNewPassword] = useState("")
  const [confirmPassword, setConfirmPassword] = useState("")
  const [theme, setTheme] = useState<string>("orange")
  const [mode, setMode] = useState<string>("light")

  // Admin extras
  const [versionInfo, setVersionInfo] = useState<VersionInfo | null>(null)
  const [versionLoading, setVersionLoading] = useState(false)
  const [systemStatus, setSystemStatus] = useState<any>(null)
  const [systemLoading, setSystemLoading] = useState(false)
  const [systemError, setSystemError] = useState("")

  const showFeedback = (msg: string, isError = false) => {
    if (isError) { setError(msg); setMessage("") }
    else { setMessage(msg); setError("") }
  }

  // Load profile
  useEffect(() => {
    async function fetchProfile() {
      if (!accessToken) return
      try {
        const res = await fetch(`${API_BASE}/api/profile`, {
          headers: { Authorization: `Bearer ${accessToken}` },
          credentials: "include",
        })
        if (res.ok) {
          const data = await res.json()
          setProfile(data)
          setDisplayName(data.display_name)
          setEmail(data.email)
          setTheme(data.preferences?.theme || "orange")
          setMode(data.preferences?.mode || "light")
        }
      } catch { /* ignore */ }
      finally { setLoading(false) }
    }
    fetchProfile()
  }, [accessToken])

  // Load version info for admins
  useEffect(() => {
    if (user?.role !== "admin" || !accessToken) return
    setVersionLoading(true)
    fetch(`${API_BASE}/api/version`, { headers: { Authorization: `Bearer ${accessToken}` }, credentials: "include" })
      .then(r => r.ok ? r.json() : null)
      .then(d => { if (d) setVersionInfo(d) })
      .finally(() => setVersionLoading(false))
  }, [user, accessToken])

  // Load system status for admins (auto-refresh ≤60s)
  const fetchSystemStatus = useCallback(async () => {
    if (!accessToken) return
    setSystemLoading(true)
    setSystemError("")
    try {
      const res = await fetch(`${API_BASE}/api/admin/system`, {
        headers: { Authorization: `Bearer ${accessToken}` },
        credentials: "include",
      })
      if (!res.ok) throw new Error(`Status ${res.status}`)
      setSystemStatus(await res.json())
    } catch {
      setSystemError("Failed to load system diagnostics.")
    } finally {
      setSystemLoading(false)
    }
  }, [accessToken])

  useEffect(() => {
    if (user?.role !== "admin") return
    fetchSystemStatus()
    const interval = setInterval(fetchSystemStatus, 60000)
    return () => clearInterval(interval)
  }, [user, fetchSystemStatus])

  async function saveProfile() {
    setSaving(true)
    showFeedback("")
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        credentials: "include",
        body: JSON.stringify({ display_name: displayName, email }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail?.message || "Failed to save profile")
      }
      showFeedback("Profile saved successfully.")
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : "Failed to save", true)
    } finally { setSaving(false) }
  }

  async function savePassword() {
    if (newPassword !== confirmPassword) { showFeedback("New passwords do not match.", true); return }
    setSaving(true)
    showFeedback("")
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        credentials: "include",
        body: JSON.stringify({ current_password: currentPassword, new_password: newPassword }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.detail?.message || "Failed to change password")
      }
      showFeedback("Password changed successfully.")
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("")
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : "Failed to change password", true)
    } finally { setSaving(false) }
  }

  async function saveTheme() {
    setSaving(true)
    showFeedback("")
    try {
      const res = await fetch(`${API_BASE}/api/settings`, {
        method: "PUT",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${accessToken}` },
        credentials: "include",
        body: JSON.stringify({ theme }),
      })
      if (!res.ok) throw new Error("Failed to save theme")

      // Apply immediately
      document.documentElement.setAttribute("data-theme", theme)
      document.documentElement.setAttribute("data-accent", theme)
      localStorage.setItem("accent-color", theme)
      document.documentElement.classList.toggle("dark", mode === "dark")
      localStorage.setItem("theme-mode", mode)

      showFeedback("Theme saved.")
    } catch (err) {
      showFeedback(err instanceof Error ? err.message : "Failed to save theme", true)
    } finally { setSaving(false) }
  }

  // Apply mode immediately on toggle (no save needed until user clicks Save)
  function applyMode(m: string) {
    setMode(m)
    document.documentElement.classList.toggle("dark", m === "dark")
    localStorage.setItem("theme-mode", m)
  }

  if (loading) return <div className="p-8 text-center">Loading...</div>

  return (
    <div className="p-8 max-w-2xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Settings</h1>

      {message && <div className="mb-4 p-3 bg-green-50 dark:bg-green-950/40 text-green-700 dark:text-green-400 rounded-md text-sm">{message}</div>}
      {error && <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 rounded-md text-sm">{error}</div>}

      {/* ── Profile ─────────────────────────────────────────────────────── */}
      <section className="mb-8 p-6 border rounded-lg space-y-4">
        <h2 className="text-lg font-semibold">Profile</h2>
        <div>
          <label className="block text-sm font-medium mb-1">Display Name</label>
          <input type="text" value={displayName} onChange={e => setDisplayName(e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background" />
        </div>
        <Button onClick={saveProfile} disabled={saving}>{saving ? "Saving..." : "Save Profile"}</Button>
      </section>

      {/* ── Security ────────────────────────────────────────────────────── */}
      <section className="mb-8 p-6 border rounded-lg space-y-4">
        <h2 className="text-lg font-semibold">Security</h2>
        <div>
          <label className="block text-sm font-medium mb-1">Current Password</label>
          <input type="password" value={currentPassword} onChange={e => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background" />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">New Password</label>
          <input type="password" value={newPassword} onChange={e => setNewPassword(e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background" minLength={8} />
        </div>
        <div>
          <label className="block text-sm font-medium mb-1">Confirm New Password</label>
          <input type="password" value={confirmPassword} onChange={e => setConfirmPassword(e.target.value)}
            className="w-full px-3 py-2 border rounded-md bg-background" />
        </div>
        <Button onClick={savePassword} disabled={saving || !currentPassword || !newPassword}>
          {saving ? "Changing..." : "Change Password"}
        </Button>
      </section>

      {/* ── Appearance ──────────────────────────────────────────────────── */}
      <section className="mb-8 p-6 border rounded-lg space-y-4">
        <h2 className="text-lg font-semibold">Appearance</h2>
        <div>
          <label className="block text-sm font-medium mb-2">Theme</label>
          <div className="flex flex-wrap gap-2">
            {THEMES.map(t => (
              <button key={t} onClick={() => setTheme(t)}
                className={`px-4 py-2 rounded-md border capitalize text-sm transition-colors ${theme === t ? "ring-2 ring-primary bg-primary/10" : "hover:bg-muted/50"}`}>
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium mb-2">Mode</label>
          <div className="flex gap-2">
            {["light", "dark"].map(m => (
              <button key={m} onClick={() => applyMode(m)}
                className={`px-4 py-2 rounded-md border capitalize text-sm transition-colors ${mode === m ? "ring-2 ring-primary bg-primary/10" : "hover:bg-muted/50"}`}>
                {m}
              </button>
            ))}
          </div>
        </div>
        <Button onClick={saveTheme} disabled={saving}>{saving ? "Saving..." : "Save Theme"}</Button>
      </section>

      {/* ── Admin Settings (admins only) ─────────────────────────────────── */}
      {user?.role === "admin" && (
        <section className="mb-8 p-6 border rounded-lg space-y-6">
          <h2 className="text-lg font-semibold">Admin Settings</h2>

          {/* Backend Information */}
          <div>
            <h3 className="text-base font-medium mb-3 flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" /> Backend Information
            </h3>
            {versionLoading ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : versionInfo ? (
              <div className="space-y-2 text-sm">
                <InfoRow label="Version" value={versionInfo.version} />
                <InfoRow label="Environment" value={versionInfo.environment} />
                <InfoRow label="Status" value={versionInfo.status} />
                <InfoRow label="Python" value={versionInfo.python} />
                <InfoRow label="LangGraph" value={versionInfo.langgraph} />
                <InfoRow label="Documents" value={String(versionInfo.documents)} />
                <InfoRow label="Vectors" value={String(versionInfo.vectors)} />
                <InfoRow label="Startup Time" value={versionInfo.startup_time} />
                <InfoRow label="Deployment" value={versionInfo.build.deployment} />
                <InfoRow label="Git Commit" value={versionInfo.build.git_commit.slice(0, 10)} />
                {versionInfo.warnings.length > 0 && (
                  <div className="mt-2 p-2 bg-amber-50 dark:bg-amber-950/40 rounded text-amber-700 dark:text-amber-400 text-xs">
                    {versionInfo.warnings.join(" • ")}
                  </div>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">Unavailable</p>
            )}
          </div>

          {/* AI Configuration */}
          {versionInfo && (
            <div>
              <h3 className="text-base font-medium mb-3 flex items-center gap-2">
                <Cpu className="h-4 w-4 text-primary" /> AI Configuration
              </h3>
              <div className="space-y-2 text-sm">
                <div className="grid grid-cols-2 gap-2">
                  {Object.entries(versionInfo.components).map(([name, healthy]) => (
                    <div key={name} className="flex items-center gap-2 p-2 rounded border bg-muted/20">
                      {healthy
                        ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                        : <XCircle className="h-4 w-4 text-rose-500 shrink-0" />}
                      <span className="capitalize text-sm">{name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Service Diagnostics */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-medium flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" /> Service Diagnostics
              </h3>
              <Button variant="outline" size="sm" onClick={fetchSystemStatus} disabled={systemLoading}>
                <RefreshCw className={`h-3 w-3 mr-1 ${systemLoading ? "animate-spin" : ""}`} />
                Refresh
              </Button>
            </div>
            {systemLoading && !systemStatus ? (
              <p className="text-sm text-muted-foreground">Loading diagnostics...</p>
            ) : systemError ? (
              <p className="text-sm text-destructive">{systemError}</p>
            ) : systemStatus ? (
              <div className="space-y-2">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {systemStatus.components?.map((comp: any) => (
                    <div key={comp.name} className={`p-3 rounded-lg border text-sm ${comp.is_healthy ? "border-emerald-200 bg-emerald-50/40 dark:bg-emerald-950/20" : "border-rose-200 bg-rose-50/40 dark:bg-rose-950/20"}`}>
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-medium capitalize">{comp.name}</span>
                        <span className={`text-xs font-semibold ${comp.is_healthy ? "text-emerald-600" : "text-rose-600"}`}>
                          {comp.status}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground line-clamp-2">{comp.detail}</p>
                      <p className="text-xs text-muted-foreground mt-1">{comp.latency_ms}ms</p>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Overall: {systemStatus.overall_healthy ? "✅ Healthy" : "⚠️ Degraded"} ·
                  Checked at {new Date().toLocaleTimeString()}
                </p>
              </div>
            ) : null}
          </div>
        </section>
      )}
    </div>
  )
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between py-1 border-b border-muted/40">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium font-mono text-right">{value}</span>
    </div>
  )
}
