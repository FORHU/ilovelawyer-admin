import { useId } from "react"
import { Label } from "@/components/ui/label"
import type { TenantCode, TierModelOption } from "@/lib/settings/queries"
import { tierModelSampleCost } from "@/lib/settings/tier-models"

interface Props {
  tenant: TenantCode
  tier: string
  options: TierModelOption[]
  saved: string | null
  value: string | null
  onChange: (value: string | null) => void
}

export function TierModelField({ tenant, tier, options, saved, value, onChange }: Props) {
  const id = useId()
  const stale = value !== null && !options.some((option) => option.model === value)
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <Label htmlFor={id} className="text-xs">Default lawyer AI model</Label>
      <select
        id={id}
        aria-describedby={`${id}-status`}
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || null)}
        className="h-8 max-w-full rounded-md border bg-background px-2 text-sm"
      >
        <option value="">Use tenant routing</option>
        {stale && <option value={value ?? ""} disabled>Saved model unavailable</option>}
        {options.map(({ model }) => <option key={model} value={model}>{model}</option>)}
      </select>
      <div id={`${id}-status`} className="max-w-80 text-xs text-muted-foreground" aria-live="polite">
        {value !== saved ? (
          <>
            <p>{tenant} · {tier || "New tier"}: {saved ?? "Use tenant routing"} → {value ?? "Use tenant routing"}</p>
            <p>Estimated cost for 10,000 uncached input and 1,000 output tokens: {tierModelSampleCost(saved, options)} → {tierModelSampleCost(value, options)}.</p>
          </>
        ) : stale ? <p>Choose an available model or restore tenant routing.</p> : null}
      </div>
    </div>
  )
}
