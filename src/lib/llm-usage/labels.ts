/** Plain names for the LLM Usage page's provider and feature keys. The raw key stays available as a hover title, so
 * a name never hides what the API sent. A key with no name here is shown as it is. */

export const PROVIDER_LABELS: Record<string, string> = {
  OPENAI: "OpenAI",
  TYPESAFE: "TypeSafe",
  BEDROCK: "Amazon Bedrock",
  DEEPSEEK: "DeepSeek",
}

/** forhu-graphify's two features (ilovelawyer-api's GRAPHIFY_USAGE_FEATURES). Its calls go to OpenAI, or to Claude on
 * Amazon Bedrock when OpenAI can't answer; the provider column tells the two apart. */
export const GRAPHIFY_FEATURES = {
  graphifyEntities: "Graphify: reading documents",
  graphifyClusters: "Graphify: naming groups",
} as const

export const FEATURE_LABELS: Record<string, string> = { ...GRAPHIFY_FEATURES }

export function providerLabel(key: string | null | undefined): string {
  if (!key) return "Not recorded"
  return PROVIDER_LABELS[key] ?? key
}

export function featureLabel(key: string | null | undefined): string {
  if (!key) return "Not recorded"
  return FEATURE_LABELS[key] ?? key
}

/** The feature picker's value for a typed feature: a named one picks itself, anything else typed is "custom". */
export const CUSTOM_FEATURE = "__custom__"

export function featurePickerValue(feature: string): string {
  const typed = feature.trim()
  if (!typed) return ""
  return Object.hasOwn(FEATURE_LABELS, typed) ? typed : CUSTOM_FEATURE
}
