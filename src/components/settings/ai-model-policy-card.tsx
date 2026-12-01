"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import type { TenantCode } from "@/lib/settings/queries"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { PhModelApproval, type PhNotice } from "./ph-model-approval"

const models = ["gpt-5.6-luna", "gpt-6-luna", "gpt-5.6-terra", "deepseek-chat", "deepseek-reasoner"]
const audiences = ["clients", "lawyers"] as const
const ukTransferNotice = "Signed transfer terms are required before enabling DeepSeek for UK clients or lawyers."
type Audience = (typeof audiences)[number]
type Policy = { tenant: TenantCode } & Record<Audience, string[]> & { deepSeekNotices?: PhNotice[] }

export function AiModelPolicyCard({ tenant }: { tenant: TenantCode }) {
  const cache = useQueryClient()
  const key = ["ai-model-policy", tenant]
  const path = "/api/admin/ai-model-policy"
  const query = useQuery({ queryKey: key, queryFn: () => apiFetch<Policy>(path) })
  const update = useMutation({
    mutationFn: ({ method, suffix = "", body }: { method: "PUT" | "POST" | "DELETE"; suffix?: string; body: object }) =>
      apiFetch<unknown>(path + suffix, { method, body: JSON.stringify(body) }),

    onSettled: () => cache.invalidateQueries({ queryKey: key }),
  })
  const policy = query.data?.tenant === tenant ? query.data : undefined
  function toggle(audience: Audience, model: string, enable: boolean) {
    if (!policy || update.isPending) return
    if (enable && model.startsWith("deepseek") && !window.confirm(
      `Allow ${model} for ${tenant} ${audience}? Their case data may be sent to DeepSeek in China. ${tenant === "UK" ? ukTransferNotice : "Confirm the transfer has been approved."}`,
    )) return
    update.mutate({ method: "PUT", body: {
      clients: policy.clients, lawyers: policy.lawyers,
      [audience]: enable ? [...policy[audience], model] : policy[audience].filter((item) => item !== model),
    } })
  }
  return <Card>
    <CardHeader><CardTitle>Approved AI models</CardTitle></CardHeader>
    <CardContent>
      {tenant === "UK" && <p id="uk-deepseek-transfer-terms" className="mb-3 text-sm">{ukTransferNotice}</p>}
      {tenant === "PH" && <p className="mb-3 text-sm">Before enabling DeepSeek, confirm the processing contract is signed and publish advance notice to the affected users.</p>}
      {query.isPending && <p>Loading AI model settings…</p>}
      {(query.error || update.error) && <p role="alert">{(query.error || update.error)?.message}</p>}
      {policy && <table className="w-full text-sm">
        <thead><tr><th className="text-left" scope="col">Model</th><th scope="col">Clients</th><th scope="col">Lawyers</th></tr></thead>
        <tbody>{models.map((model) => <tr key={model}>
          <th scope="row" className="py-2 text-left font-normal">{model}</th>
          {audiences.map((audience) => <td key={audience} className="text-center">
            {tenant === "PH" && model.startsWith("deepseek") ? <PhModelApproval
              key={`${tenant}-${audience}-${model}`} audience={audience} model={model}
              notice={policy.deepSeekNotices?.find((n) => n.audience === audience && n.model === model)}
              disabled={update.isPending || query.isFetching || !Array.isArray(policy.deepSeekNotices)}
              publish={(effectiveAfter) => update.mutate({ method: "POST", suffix: "/notices", body: { audience, model, contractConfirmed: true, effectiveAfter } })}
              activate={(publishedAt) => update.mutate({ method: "PUT", body: {
                clients: policy.clients, lawyers: policy.lawyers, [audience]: [...policy[audience], model],
                confirmActivation: true, noticePublishedAt: publishedAt,
              } })}
              remove={(publishedAt) => update.mutate({ method: "DELETE", suffix: `/notices/${audience}/${model}`, body: { publishedAt } })}
            /> : <input type="checkbox" aria-label={`${model} for ${audience}`}
              aria-describedby={tenant === "UK" && model.startsWith("deepseek") ? "uk-deepseek-transfer-terms" : undefined}
              checked={policy[audience].includes(model)}
              disabled={update.isPending || model === "gpt-5.6-luna" || (tenant === "KR" && model.startsWith("deepseek"))}
              onChange={(event) => toggle(audience, model, event.target.checked)} />}
          </td>)}
        </tr>)}</tbody>
      </table>}
    </CardContent>
  </Card>
}
