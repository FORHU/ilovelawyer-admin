import type { PhRegistration } from "./queries"

/** What to show for a PH lawyer's MCLE compliance. `text` is "VII-0012345" as the API joins it, or
 * the period when that's all they gave. `needsCheck` marks a number stored before it had to be
 * digits only, which couldn't be split into the two fields; the saved period is shown with it. */
export function mcleDisplay(r: Pick<PhRegistration, "mclePeriod" | "mcleNumber" | "mcleComplianceNo">) {
  const needsCheck = !!r.mcleNumber && !/^\d{1,10}$/.test(r.mcleNumber)
  const number = needsCheck && r.mclePeriod ? `${r.mcleComplianceNo} · period ${r.mclePeriod}` : r.mcleComplianceNo
  return { text: number ?? (r.mclePeriod ? `Period ${r.mclePeriod}` : null), needsCheck }
}
