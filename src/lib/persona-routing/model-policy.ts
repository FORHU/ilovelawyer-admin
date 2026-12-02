import type { DashboardTenant } from "../dashboard-tenant"
import type { PersonaRoutingOverride } from "./queries"

const MODELS = ["gpt-5.6-luna", "gpt-6-luna", "gpt-5.6-terra", "deepseek-chat", "deepseek-reasoner"]

// "auto" (the generic fallback persona for untagged chat, on every tenant) is NOT Korean-specific
// -- it is not special-cased here. KR and UK block DeepSeek outright via `tenant` alone.
export function blocksModel(tenant: DashboardTenant, persona: string, model: string) {
  return (tenant === "KR" || tenant === "UK" || persona === "intake_kr" || persona === "legal_kr") &&
    /(?:^|[/:])deepseek(?:[-/:.]|$)/i.test(model.trim())
}

export interface ApprovedModelPolicy {
  clients: string[]
  lawyers: string[]
}

/** Mirrors ilovelawyer-api's persona-routing-override.service.ts `update()` audience match --
 * keep in sync if that formula changes. */
function approvedAudience(persona: string, policy: ApprovedModelPolicy): string[] {
  if (persona.startsWith("intake")) return policy.clients
  if (persona.startsWith("legal")) return policy.lawyers
  return policy.clients.filter((m) => policy.lawyers.includes(m))
}

export function modelsForPersona(tenant: DashboardTenant, persona: string, policy?: ApprovedModelPolicy) {
  const base = policy ? approvedAudience(persona, policy) : MODELS
  return base.filter((model) => !blocksModel(tenant, persona, model))
}

/** Older API deployments may still return a saved pin that this market can no longer use. */
export function effectiveOverride(tenant: DashboardTenant, row: PersonaRoutingOverride): PersonaRoutingOverride {
  const blockedPin = row.manualPinnedModel !== null && blocksModel(tenant, row.persona, row.manualPinnedModel)
  const tools = Object.entries(row.toolOverrides ?? {}).filter(([, model]) => !blocksModel(tenant, row.persona, model))
  return {
    ...row,
    routingMode: blockedPin ? "AUTO" : row.routingMode,
    manualPinnedModel: blockedPin ? null : row.manualPinnedModel,
    toolOverrides: tools.length ? Object.fromEntries(tools) : null,
  }
}
