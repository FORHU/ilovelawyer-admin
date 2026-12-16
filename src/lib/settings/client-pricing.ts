// Currency helpers shared by the lawyer pricing and payout cards. Clients pay nothing in the app
// (no case price, no chat credits), so there is no client pricing left to edit. Amounts are in the
// currency's smallest unit (cents; yen have none).

export interface ClientCurrency {
  code: string
  exponent: number
  minMinor: number
  maxMinor: number
}

type UpdatedBy = { name: string | null; email: string } | null

/** "9.99" for 999 cents; "50" for 50 yen. */
export function toMajor(amountMinor: number, currency: Pick<ClientCurrency, "exponent"> | undefined): string {
  const exponent = currency?.exponent ?? 2
  return (amountMinor / 10 ** exponent).toFixed(exponent)
}

/** The smallest-unit amount an admin typed in major units, or NaN. */
export function toMinor(major: string, currency: Pick<ClientCurrency, "exponent"> | undefined): number {
  const n = Number(major)
  if (major.trim() === "" || !Number.isFinite(n)) return NaN
  return Math.round(n * 10 ** (currency?.exponent ?? 2))
}

/** Whether checkout would take this price: free, or within Stripe's minimum and our ceiling. */
export function priceInRange(amountMinor: number, currency: ClientCurrency | undefined): boolean {
  if (!currency || !Number.isInteger(amountMinor)) return false
  return amountMinor === 0 || (amountMinor >= currency.minMinor && amountMinor <= currency.maxMinor)
}

export function lastChanged(row: { updatedBy: UpdatedBy; updatedAt: string; createdAt: string }): string {
  if (!row.updatedBy && row.updatedAt === row.createdAt) return "As seeded · not changed yet"
  const when = new Date(row.updatedAt).toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
  return `Last changed by ${row.updatedBy?.name ?? row.updatedBy?.email ?? "a deleted admin"} · ${when}`
}
