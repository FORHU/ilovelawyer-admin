"use client"

import { useState } from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { apiFetch } from "@/lib/fetch"
import { useAuthStore } from "@/lib/store/auth.store"

interface NoticeState {
  draft: { en: string; ko: string; revision: number }
  legacyImportAvailable: boolean
  published: {
    en: string
    ko: string
    version: string
    publishedAt: string
    publishedById: string | null
  } | null
}

const noticePath = "/api/admin/ai-transfer-notice"

export function KrAiTransferNoticeCard() {
  const accessToken = useAuthStore((state) => state.accessToken)
  const query = useQuery({
    queryKey: ["admin", "KR", "ai-transfer-notice"],
    queryFn: () => apiFetch<NoticeState>(noticePath),
    enabled: !!accessToken,
    refetchOnWindowFocus: false,
  })

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <CardTitle>AI overseas transfer notice</CardTitle>
      </CardHeader>
      <CardContent>
        {query.isPending && <p>Loading notice…</p>}
        {query.isError && (
          <div className="space-y-2">
            <p role="alert">{query.error.message}</p>
            <Button variant="outline" onClick={() => void query.refetch()}>Try again</Button>
          </div>
        )}
        {query.data && <NoticeEditor initial={query.data} reload={async () => {
          const result = await query.refetch()
          if (result.error) throw result.error
          if (!result.data) throw new Error("Could not load the latest draft.")
          return result.data
        }} />}
      </CardContent>
    </Card>
  )
}

function NoticeEditor({ initial, reload }: { initial: NoticeState; reload: () => Promise<NoticeState> }) {
  const [state, setState] = useState(initial)
  const [en, setEn] = useState(initial.draft.en)
  const [ko, setKo] = useState(initial.draft.ko)
  const [preview, setPreview] = useState<"publish" | "import" | null>(null)
  const [conflict, setConflict] = useState(false)
  const [error, setError] = useState("")
  const dirty = en !== state.draft.en || ko !== state.draft.ko
  const complete = !!en.trim() && !!ko.trim()
  const changed = !state.published || en.trim() !== state.published.en.trim() || ko.trim() !== state.published.ko.trim()

  function applyState(next: NoticeState) {
    setState(next)
    setEn(next.draft.en)
    setKo(next.draft.ko)
    setConflict(false)
    setError("")
  }

  function handleError(value: Error) {
    const status = (value as Error & { status?: number }).status
    setConflict(status === 409)
    setError(status === 409 ? "This draft changed in another session. Reload the latest draft before saving." : value.message)
  }

  const save = useMutation({
    mutationFn: () => apiFetch<NoticeState>(`${noticePath}/draft`, {
      method: "PUT",
      body: JSON.stringify({ en, ko, revision: state.draft.revision }),
    }),
    onSuccess: (next) => {
      applyState(next)
      toast.success("Draft saved")
    },
    onError: handleError,
  })
  const publish = useMutation({
    mutationFn: () => apiFetch<NoticeState>(`${noticePath}/publish`, {
      method: "POST",
      body: JSON.stringify({ revision: state.draft.revision }),
    }),
    onSuccess: (next) => {
      applyState(next)
      setPreview(null)
      toast.success("AI transfer notice published")
    },
    onError: (value) => {
      setPreview(null)
      handleError(value)
    },
  })
  const importLegacy = useMutation({
    mutationFn: () => apiFetch<NoticeState>(`${noticePath}/legacy-import`, {
      method: "POST",
      body: JSON.stringify({ revision: state.draft.revision }),
    }),
    onSuccess: (next) => {
      applyState(next)
      setPreview(null)
      toast.success("Existing AI transfer notice imported")
    },
    onError: (value) => {
      setPreview(null)
      handleError(value)
    },
  })
  const busy = save.isPending || publish.isPending || importLegacy.isPending

  async function reloadDraft() {
    try {
      applyState(await reload())
    } catch (value) {
      setError(value instanceof Error ? value.message : "Could not load the latest draft.")
    }
  }

  return (
    <div className="space-y-4">
      {state.published ? (
        <p className="text-muted-foreground text-sm">
          Published version {state.published.version} · {new Date(state.published.publishedAt).toLocaleString()}
          {state.published.publishedById && <> · Publisher {state.published.publishedById}</>}
        </p>
      ) : (
        <p className="text-muted-foreground text-sm">No notice published yet.</p>
      )}
      <p className="text-muted-foreground text-sm">
        Publishing a changed notice asks clients to agree again before AI processing.
      </p>
      {state.legacyImportAvailable && (
        <p className="text-sm">
          To preserve existing consent, paste and save the previously published Korean and English notices, then import them.
        </p>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="space-y-2">
          <label htmlFor="kr-ai-notice-ko" className="font-medium">Korean notice</label>
          <Textarea id="kr-ai-notice-ko" lang="ko" rows={10} value={ko}
            onChange={(event) => setKo(event.target.value)} disabled={busy} />
        </div>
        <div className="space-y-2">
          <label htmlFor="kr-ai-notice-en" className="font-medium">English notice</label>
          <Textarea id="kr-ai-notice-en" lang="en" rows={10} value={en}
            onChange={(event) => setEn(event.target.value)} disabled={busy} />
        </div>
      </div>
      {error && <p role="alert" className="text-destructive text-sm">{error}</p>}
      {conflict && (
        <Button variant="outline" onClick={() => void reloadDraft()} disabled={busy}>
          Reload latest draft
        </Button>
      )}
      <div className="flex flex-wrap gap-2">
        <Button variant="outline" onClick={() => save.mutate()} disabled={!dirty || busy || conflict}>
          {save.isPending ? "Saving…" : "Save draft"}
        </Button>
        {state.legacyImportAvailable && (
          <Button variant="outline" onClick={() => setPreview("import")} disabled={dirty || !complete || busy || conflict}>
            Import existing notice
          </Button>
        )}
        <Button onClick={() => setPreview("publish")} disabled={state.legacyImportAvailable || dirty || !complete || !changed || busy || conflict}>
          Preview and publish
        </Button>
      </div>
      {dirty && <p className="text-muted-foreground text-sm">Save the draft before publishing.</p>}
      <Dialog open={preview !== null} onOpenChange={(open) => { if (!open && !busy) setPreview(null) }}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>{preview === "import" ? "Import existing AI transfer notice" : "Publish AI transfer notice"}</DialogTitle>
            <DialogDescription>
              {preview === "import"
                ? "Both texts must match the previously published notice. Existing consent will keep its version."
                : "Both notices will be published together. Clients must agree to the new version for AI processing."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 text-sm">
            <div><h3 className="font-medium">Korean notice</h3><p lang="ko" className="mt-1 whitespace-pre-wrap">{ko}</p></div>
            <div><h3 className="font-medium">English notice</h3><p lang="en" className="mt-1 whitespace-pre-wrap">{en}</p></div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)} disabled={busy}>Cancel</Button>
            {preview === "import" ? (
              <Button onClick={() => importLegacy.mutate()} disabled={busy}>{importLegacy.isPending ? "Importing…" : "Import"}</Button>
            ) : (
              <Button onClick={() => publish.mutate()} disabled={busy}>{publish.isPending ? "Publishing…" : "Publish"}</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
