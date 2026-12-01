"use client"

import * as React from "react"
import { hashKey, QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { tenantFromPath } from "@/lib/dashboard-tenant"

function makeQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60, retry: 1,
        queryKeyHashFn: (key) => {
          const tenant = typeof window === "undefined" ? null : tenantFromPath(window.location.pathname)
          return hashKey(key[0] === "admin" ? [tenant, ...key] : key)
        },
      },
      mutations: { throwOnError: false },
    },
  })
}

let browserQueryClient: QueryClient | undefined

function getQueryClient() {
  if (typeof window === "undefined") return makeQueryClient()
  if (!browserQueryClient) browserQueryClient = makeQueryClient()
  return browserQueryClient
}

export function Providers({ children }: { children: React.ReactNode }) {
  const queryClient = getQueryClient()
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
}
