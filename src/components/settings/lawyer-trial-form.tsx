"use client"

import { useState } from "react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { type TenantSettings, useUpdatePlanTrialDaysMutation } from "@/lib/settings/queries"

export function LawyerTrialForm({ tenant }: { tenant: TenantSettings }) {
  const [days, setDays] = useState(String(tenant.planTrialDays))
  const save = useUpdatePlanTrialDaysMutation()
  const duration = Number(days)
  const valid = Number.isSafeInteger(duration) && duration > 0
  const id = `plan-trial-days-${tenant.code}`

  return (
    <form className="flex flex-col items-start gap-2" onSubmit={(event) => {
      event.preventDefault()
      if (!valid || save.isPending || duration === tenant.planTrialDays) return
      save.mutate({ code: tenant.code, planTrialDays: duration }, {
        onSuccess: () => toast.success(`Trial duration saved for ${tenant.name}`),
        onError: (err) => toast.error(err.message),
      })
    }}>
      <Label htmlFor={id}>Trial duration (days)</Label>
      <Input id={id} type="number" min={1} step={1} required value={days} className="max-w-40"
        onChange={(event) => setDays(event.target.value)} aria-invalid={!valid} />
      {!valid && <p className="text-destructive text-sm">Enter a whole number of at least one day.</p>}
      <Button type="submit" disabled={!valid || save.isPending || duration === tenant.planTrialDays}>
        {save.isPending ? "Saving…" : "Save trial duration"}
      </Button>
    </form>
  )
}
