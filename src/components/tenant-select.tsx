"use client"

import { createContext, useContext } from "react"
import { TENANTS, tenantCode, type DashboardTenant } from "@/lib/dashboard-tenant"

export const TenantSelection = createContext<{
  tenant: DashboardTenant | null
  changeTenant: (next: DashboardTenant) => void
} | null>(null)

export function TenantSelect({ className = "", disabled = false }: { className?: string; disabled?: boolean }) {
  const selection = useContext(TenantSelection)
  if (!selection) throw new Error("TenantSelect requires the dashboard tenant context")
  return (
    <label className={`flex items-center gap-2 text-sm ${className}`}>
      Tenant
      <select
        className="rounded-md border bg-background px-3 py-1.5"
        value={selection.tenant ?? ""}
        disabled={disabled}
        onChange={(event) => {
          const next = tenantCode(event.target.value)
          if (next && next !== selection.tenant) selection.changeTenant(next)
        }}
      >
        {!selection.tenant && <option value="" disabled>Choose a tenant</option>}
        {TENANTS.map((code) => <option key={code} value={code}>{code}</option>)}
      </select>
    </label>
  )
}
