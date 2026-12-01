import type { TierModelOption } from "./queries"

export function supportsLawyerTierModel(tenant: string, code: string) {
  return !(tenant === "PH" && code.trim().toLowerCase() === "student")
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 6 })

/** Estimated USD for the comparison shown in Payment Plans: 10k uncached input and 1k output tokens. */
export function tierModelSampleCost(model: string | null, options: TierModelOption[]) {
  if (!model) return "varies with tenant routing"
  const rate = options.find((item) => item.model === model)
  if (!rate) return "rate unavailable"
  return usd.format((10_000 * rate.inputUsdPerMillion + 1_000 * rate.outputUsdPerMillion) / 1_000_000)
}
