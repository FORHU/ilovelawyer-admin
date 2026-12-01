export const TENANTS = ["KR", "PH", "UK"] as const
export type DashboardTenant = (typeof TENANTS)[number]
export const SITE_MODULES = ["lawyers", "practice-areas", "payment-plans", "lawyer-subscriptions"] as const

export function tenantCode(value: string | undefined | null): DashboardTenant | null {
  return TENANTS.find((item) => item === value?.toUpperCase()) ?? null
}

export function tenantFromPath(path: string) {
  const [, dashboard, tenant] = path.split("/")
  return dashboard === "dashboard" ? tenantCode(tenant) : null
}

export function legacyTenant(path: string) {
  const [, dashboard, module, site] = path.split("/")
  return dashboard === "dashboard" && SITE_MODULES.some((item) => item === module) ? tenantCode(site) : null
}

/** Convert an existing module link (including old per-site links) to its canonical address. */
export function tenantHref(href: string, tenant: DashboardTenant): string {
  const suffixStart = href.search(/[?#]/)
  const path = suffixStart === -1 ? href : href.slice(0, suffixStart)
  const suffix = href.slice(path.length)
  const [, dashboard, ...segments] = path.split("/")
  if (dashboard !== "dashboard") return href
  if (tenantCode(segments[0])) segments.shift()
  if (SITE_MODULES.some((item) => item === segments[0]) && tenantCode(segments[1])) segments.splice(1, 1)
  return `/dashboard/${tenant.toLowerCase()}/${segments.filter(Boolean).join("/") || "users"}${suffix}`
}

export function modulePath(path: string) {
  const tenant = tenantFromPath(path)
  if (!tenant) return path
  const [, , , module, ...rest] = path.split("/")
  const site = SITE_MODULES.some((item) => item === module) ? [tenant.toLowerCase()] : []
  return ["/dashboard", module, ...site, ...rest].filter(Boolean).join("/")
}

export function switchTenantHref(path: string, tenant: DashboardTenant) {
  const target = modulePath(path)
    .replace(/^\/dashboard\/billing\/clients\/[^/]+\/?$/, "/dashboard/billing")
    .replace(/^(\/dashboard\/support\/(?:tickets|flows))\/[^/]+\/?$/, "$1")
  return tenantHref(target, tenant)
}

export function tenantApiPath(path: string, pathname: string): string {
  if (!path.startsWith("/api/admin/")) return path
  const tenant = tenantFromPath(pathname)
  if (!tenant) throw new Error("Choose a tenant before opening Admin data.")
  return path.replace("/api/admin/", `/api/admin/tenants/${tenant}/`)
}
