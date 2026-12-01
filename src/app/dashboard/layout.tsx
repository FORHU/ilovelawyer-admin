"use client"

import { useEffect, useState } from "react"
import { usePathname, useRouter } from "next/navigation"
import { useQuery } from "@tanstack/react-query"

import { AppSidebar } from "@/components/app-sidebar"
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar"
import { Separator } from "@/components/ui/separator"
import { apiFetch, refreshAccessToken } from "@/lib/fetch"
import { useAuthStore, type AdminAuthUser } from "@/lib/store/auth.store"
import { TENANTS, legacyTenant, switchTenantHref, tenantCode, tenantFromPath, tenantHref } from "@/lib/dashboard-tenant"

// Mirrors ilovelawyer-app's (protected)/layout.tsx guard pattern: no in-memory
// access token on a fresh tab/reload → silent-refresh via the httpOnly cookie,
// then fetch /api/users/me to (re)populate `user` (the refresh response only
// returns a new accessToken, not the user object). Also enforces role === ADMIN
// here, not just at login — a demoted admin's stale reload shouldn't stay in.
export default function DashboardLayout({ children }: LayoutProps<"/dashboard">) {
  const router = useRouter()
  const pathname = usePathname()
  const tenant = tenantFromPath(pathname)
  const [switching, setSwitching] = useState(false)
  const accessToken = useAuthStore((s) => s.accessToken)
  const user = useAuthStore((s) => s.user)
  const setAuth = useAuthStore((s) => s.setAuth)
  const clearAuth = useAuthStore((s) => s.clearAuth)
  const [hydrating, setHydrating] = useState(() => !accessToken)

  useEffect(() => {
    if (accessToken) return
    refreshAccessToken()
      .then(() => setHydrating(false))
      .catch(() => {
        clearAuth()
        router.replace("/login")
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const { data: currentUser, isError, error } = useQuery({
    queryKey: ["me"],
    queryFn: () => apiFetch<AdminAuthUser>("/api/users/me"),
    enabled: !!accessToken && !user,
  })

  useEffect(() => {
    if (!accessToken || user || !currentUser) return
    if (currentUser.role !== "ADMIN") {
      clearAuth()
      router.replace("/login")
      return
    }
    setAuth({ accessToken, user: currentUser })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken, user, currentUser])

  const isAuthError =
    isError && ((error as Error & { status?: number }).status === 401 || (error as Error & { status?: number }).status === 403)

  useEffect(() => {
    if (isAuthError) {
      clearAuth()
      router.replace("/login")
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthError])

  useEffect(() => {
    if (!user || user.role !== "ADMIN") return
    const key = `admin:lastTenant:${user.id}`
    let previous = null
    try {
      if (tenant) window.localStorage.setItem(key, tenant)
      else previous = tenantCode(window.localStorage.getItem(key))
    } catch { /* Explicit links and the picker still work if storage is unavailable. */ }
    const initial = legacyTenant(pathname) ?? previous
    if (!tenant && initial) {
      window.location.replace(tenantHref(pathname + window.location.search + window.location.hash, initial))
    }
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload()
    }
    window.addEventListener("pageshow", restore)
    return () => window.removeEventListener("pageshow", restore)
  }, [user, pathname, tenant])

  if (hydrating || !accessToken || user?.role !== "ADMIN") return null

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset className="min-w-0">
        <header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
          <SidebarTrigger className="-ml-1" />
          <Separator orientation="vertical" className="mr-2 h-4" />
          <span className="text-sm font-medium">Dashboard</span>
          <label className="ml-auto flex items-center gap-2 text-sm">
            Tenant
            <select
              className="rounded-md border bg-background px-3 py-1.5"
              value={tenant ?? ""}
              onChange={(event) => {
                const next = tenantCode(event.target.value)
                if (!next || next === tenant) return
                setSwitching(true)
                // Start a fresh document so pending callbacks, draft stores and cached data
                // from the old workspace cannot populate the newly selected tenant.
                window.location.assign(switchTenantHref(pathname, next))
              }}
            >
              {!tenant && <option value="" disabled>Choose a tenant</option>}
              {TENANTS.map((code) => <option key={code} value={code}>{code}</option>)}
            </select>
          </label>
        </header>
        <div key={tenant} className="flex flex-1 flex-col gap-4 p-4">
          {tenant && !switching ? children : <p>{switching ? "Loading tenant…" : "Choose a tenant to view this module."}</p>}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
