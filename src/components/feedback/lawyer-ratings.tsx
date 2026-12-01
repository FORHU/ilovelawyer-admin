"use client"

import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { Button } from "@/components/ui/button"

type Rating = { id: string; lawyerName: string | null; rating: number; comment: string | null; createdAt: string }
const path = "/api/admin/lawyer-ratings"
const queryKey = ["lawyer-ratings", "UK"] as const

export function LawyerRatings() {
  const cache = useQueryClient()
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<string | null>(null)
  const [reason, setReason] = useState("")
  const list = useQuery({
    queryKey: [...queryKey, page],
    queryFn: () => apiFetch<{ ratings: Rating[]; hasMore: boolean }>(`${path}?page=${page}`),
  })
  const hide = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      apiFetch<void>(`${path}/${encodeURIComponent(id)}/hide`, { method: "POST", body: JSON.stringify({ reason }) }),
    onSuccess: async () => {
      setSelected(null)
      setReason("")
      setPage(1)
      await cache.invalidateQueries({ queryKey })
    },
  })
  const busy = hide.isPending
  return <section className="space-y-3 rounded border p-4">
    <h2 className="text-lg font-semibold">Lawyer ratings</h2>
    {list.isPending && <p>Loading ratings…</p>}
    {list.isError && <p role="alert">{list.error.message}</p>}
    {list.data?.ratings.length === 0 && <p>No visible ratings.</p>}
    {list.data?.ratings.map(row => <article className="space-y-2 border-t pt-3" key={row.id}>
      <p><strong>{row.lawyerName ?? "Lawyer"}</strong> · {row.rating}/5 · {new Date(row.createdAt).toLocaleDateString()}</p>
      {row.comment && <p>{row.comment}</p>}
      {selected === row.id ? <form className="space-y-2" onSubmit={event => {
        event.preventDefault()
        if (reason.trim()) hide.mutate({ id: row.id, reason: reason.trim() })
      }}>
        <label className="block">Reason for hiding this rating
          <textarea className="block w-full rounded border p-2" required maxLength={500} value={reason}
            onChange={event => setReason(event.target.value)} />
        </label>
        <Button type="submit" disabled={busy || !reason.trim()}>Confirm hide</Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={() => setSelected(null)}>Cancel</Button>
        {hide.isError && <p role="alert">{hide.error.message}</p>}
      </form> : <Button size="sm" variant="outline" disabled={busy} onClick={() => {
        hide.reset()
        setSelected(row.id)
        setReason("")
      }}>Hide rating</Button>}
    </article>)}
    {(page > 1 || list.data?.hasMore) && <div className="flex gap-2">
      <Button variant="outline" disabled={busy || page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
      <Button variant="outline" disabled={busy || !list.data?.hasMore} onClick={() => setPage(page + 1)}>Next</Button>
    </div>}
  </section>
}
