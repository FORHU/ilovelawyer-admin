"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import type { TenantCode } from "@/lib/settings/queries"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

const models = ["gpt-5.6-luna", "gpt-6-luna", "gpt-5.6-terra", "deepseek-chat", "deepseek-reasoner"]
const audiences = ["clients", "lawyers"] as const
const ukTransferNotice = "Signed transfer terms are required before enabling DeepSeek for UK clients or lawyers."
type Audience = (typeof audiences)[number]
type Policy = { tenant: TenantCode } & Record<Audience, string[]>

export function AiModelPolicyCard({ tenant }: { tenant: TenantCode }) {
  const cache = useQueryClient()
  const key = ["ai-model-policy", tenant]
  const path = "/api/admin/ai-model-policy"
  const query = useQuery({ queryKey: key, queryFn: () => apiFetch<Policy>(path) })
  const update = useMutation({
    mutationFn: (body: Omit<Policy, "tenant">) => apiFetch<Policy>(path, {
      method: "PUT", body: JSON.stringify(body),
    }),
    onSuccess: (saved) => cache.setQueryData(["ai-model-policy", saved.tenant], saved),
    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  })
  const policy = query.data?.tenant === tenant ? query.data : undefined
  function toggle(audience: Audience, model: string, enable: boolean) {
    if (!policy || update.isPending) return
    if (enable && model.startsWith("deepseek") && !window.confirm(
      `Allow ${model} for ${tenant} ${audience}? Their case data may be sent to DeepSeek in China. ${tenant === "UK" ? ukTransferNotice : "Confirm the transfer has been approved."}`,
    )) return
    update.mutate({
      clients: policy.clients, lawyers: policy.lawyers,
      [audience]: enable ? [...policy[audience], model] : policy[audience].filter((item) => item !== model),
    })
  }
  return <Card>
    <CardHeader><CardTitle>Approved AI models</CardTitle></CardHeader>
    <CardContent>
      {tenant === "UK" && <p id="uk-deepseek-transfer-terms" className="mb-3 text-sm">{ukTransferNotice}</p>}
      {query.isPending && <p>Loading AI model settings…</p>}
      {(query.error || update.error) && <p role="alert">{(query.error || update.error)?.message}</p>}
      {policy && <table className="w-full text-sm">
        <thead><tr><th className="text-left" scope="col">Model</th><th scope="col">Clients</th><th scope="col">Lawyers</th></tr></thead>
        <tbody>{models.map((model) => <tr key={model}>
          <th scope="row" className="py-2 text-left font-normal">{model}</th>
          {audiences.map((audience) => <td key={audience} className="text-center">
            <input type="checkbox" aria-label={`${model} for ${audience}`}
              aria-describedby={tenant === "UK" && model.startsWith("deepseek") ? "uk-deepseek-transfer-terms" : undefined}
              checked={policy[audience].includes(model)}
              disabled={update.isPending || model === "gpt-5.6-luna" || (tenant === "KR" && model.startsWith("deepseek"))}
              onChange={(event) => toggle(audience, model, event.target.checked)} />
          </td>)}
        </tr>)}</tbody>
      </table>}
    </CardContent>
  </Card>
}
