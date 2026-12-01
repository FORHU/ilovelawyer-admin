import type { DashboardTenant } from "../dashboard-tenant"
import type { PersonaRoutingOverride } from "./queries"

const MODELS = ["gpt-5.6-luna", "gpt-6-luna", "gpt-5.6-terra", "deepseek-chat", "deepseek-reasoner"]

export function blocksModel(tenant: DashboardTenant, persona: string, model: string) {
  return (tenant === "KR" || persona === "intake_kr" || persona === "legal_kr" || persona === "auto") &&
    /(?:^|[/:])deepseek(?:[-/:.]|$)/i.test(model.trim())
}

export function modelsForPersona(tenant: DashboardTenant, persona: string) {
  return MODELS.filter((model) => !blocksModel(tenant, persona, model))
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
