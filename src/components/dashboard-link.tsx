"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import type { ComponentProps } from "react"
import { modulePath, tenantFromPath, tenantHref } from "@/lib/dashboard-tenant"

export function useModulePath() {
  return modulePath(usePathname())
}

export function useDashboardHref() {
  const tenant = tenantFromPath(usePathname())
  return (href: string) => tenant ? tenantHref(href, tenant) : href
}

export default function DashboardLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const scoped = useDashboardHref()
  return <Link {...props} href={scoped(href)} />
}
