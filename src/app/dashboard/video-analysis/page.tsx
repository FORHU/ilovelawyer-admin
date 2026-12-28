"use client"

import * as React from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import Link from "@/components/dashboard-link"
import { ListPagination } from "@/components/list-pagination"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs"
import {
  VIDEO_JOBS_PAGE_SIZE,
  type VideoAnalysisFilter,
  type VideoAnalysisJobRow,
  useRedriveVideoJobMutation,
  useVideoAnalysisJobsQuery,
} from "@/lib/video-analysis/queries"

const FILTERS: { value: VideoAnalysisFilter; label: string }[] = [
  { value: "ALL", label: "All" },
  { value: "RUNNING", label: "Running" },
  { value: "PENDING", label: "Waiting" },
  { value: "RETRY_WAIT", label: "Retrying" },
  { value: "DEAD_LETTER", label: "Stopped" },
  { value: "DONE", label: "Done" },
]

const HOLD_LABELS: Record<string, string> = {
  BIG_VIDEO: "Big video: waiting until big videos are allowed",
  CONSENT: "Waiting for the owner's consent to AI processing",
  ORG_MONTHLY_CAP: "Over the organization's monthly cap",
}

function usd(value: number | null): string {
  return value === null ? "—" : `$${value.toFixed(2)}`
}

function length(seconds: number | null): string {
  if (seconds === null) return "—"
  const s = Math.round(seconds)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}h ${m}m` : `${m}m ${s % 60}s`
}

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

function StatusCell({ job }: { job: VideoAnalysisJobRow }) {
  const label =
    job.status === "DONE" ? "Done" : job.status === "RUNNING" ? "Running" : job.status === "RETRY_WAIT" ? "Retrying" : job.status === "DEAD_LETTER" ? "Stopped" : "Waiting"
  return (
    <div className="flex flex-col gap-1">
      <Badge variant={job.status === "DONE" ? "default" : "outline"} className={job.status === "DEAD_LETTER" ? "text-destructive" : undefined}>
        {label}
      </Badge>
      {job.status === "PENDING" && job.holdReason && <span className="text-muted-foreground text-xs">{HOLD_LABELS[job.holdReason] ?? job.holdReason}</span>}
      {job.status === "RETRY_WAIT" && job.nextAttemptAt && (
        <span className="text-muted-foreground text-xs">
          Try {job.attempts + 1} at {when(job.nextAttemptAt)}
        </span>
      )}
      {job.lastError && job.status !== "DONE" && <span className="text-destructive max-w-xs text-xs break-words whitespace-normal">{job.lastError}</span>}
      {job.lastError && job.status === "DONE" && <span className="text-muted-foreground max-w-xs text-xs whitespace-normal">{job.lastError}</span>}
    </div>
  )
}

function RedriveButton({ job }: { job: VideoAnalysisJobRow }) {
  const redrive = useRedriveVideoJobMutation()
  return (
    <Button
      variant="outline"
      size="sm"
      disabled={redrive.isPending}
      onClick={() =>
        redrive.mutate(job.id, {
          onSuccess: () => toast.success(`${job.documentName} is back in the queue. It picks up from its first unfinished part.`),
          onError: (err) => toast.error((err as Error).message),
        })
      }
    >
      {redrive.isPending && <Loader2 className="size-3.5 animate-spin" />}
      Re-drive
    </Button>
  )
}

/**
 * Video analysis on gpt-6.3-astra (ilovelawyer-api VideoAnalysisSvc). Each video's up-front estimate
 * sits beside what its calls have really cost, so the estimate can be checked. Retries are counted in
 * the cost (a retried call still costs money); retries caused by a bad model output are recorded in
 * LLM Usage but not charged to the user. A stopped job can be re-driven here once its cause is fixed.
 */
export default function VideoAnalysisPage() {
  const [filter, setFilter] = React.useState<VideoAnalysisFilter>("ALL")
  const [page, setPage] = React.useState(1)
  const { data, isLoading, isError, error } = useVideoAnalysisJobsQuery(filter, page)
  const rows = isError ? [] : (data?.rows ?? [])
  const pageCount = Math.max(1, Math.ceil((data?.total ?? 0) / VIDEO_JOBS_PAGE_SIZE))

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Video analysis</h1>
        <p className="text-muted-foreground text-sm">
          Every video analyzed by gpt-6.3-astra, with its estimate beside its real cost so far. A video estimated over $
          {data?.bigVideoCostUsd ?? 25} waits until big videos are allowed for its site in{" "}
          <Link href="/dashboard/settings" className="text-foreground underline underline-offset-4">
            Settings
          </Link>
          . Each call is also in{" "}
          <Link href="/dashboard/llm-usage" className="text-foreground underline underline-offset-4">
            LLM Usage
          </Link>{" "}
          as documentVideoAnalyze.
        </p>
      </div>
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle>Videos</CardTitle>
          <Tabs
            value={filter}
            onValueChange={(value) => {
              setFilter(value as VideoAnalysisFilter)
              setPage(1)
            }}
          >
            <TabsList>
              {FILTERS.map((f) => (
                <TabsTrigger key={f.value} value={f.value}>
                  {f.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {isLoading && <p className="text-muted-foreground text-sm">Loading videos…</p>}
          {isError && <p className="text-destructive text-sm">{(error as Error).message}</p>}
          {data && !isError && rows.length === 0 && <p className="text-muted-foreground text-sm">No videos here.</p>}
          {rows.length > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Video</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Parts</TableHead>
                    <TableHead className="text-right">Length</TableHead>
                    <TableHead className="text-right">Estimate</TableHead>
                    <TableHead className="text-right">Cost so far</TableHead>
                    <TableHead className="text-right">Tokens in / out</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((job) => (
                    <TableRow key={job.id} className="align-top">
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="max-w-xs truncate" title={job.documentName}>
                            {job.documentName}
                          </span>
                          <span className="text-muted-foreground text-xs">{job.organizationName ?? job.ownerEmail ?? "Deleted account"}</span>
                          <span className="text-muted-foreground text-xs">Added {when(job.createdAt)}</span>
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusCell job={job} />
                      </TableCell>
                      <TableCell className="text-right tabular-nums">{job.segmentCount ? `${job.segmentsDone} of ${job.segmentCount}` : "—"}</TableCell>
                      <TableCell className="text-right tabular-nums">{length(job.durationSec)}</TableCell>
                      <TableCell className="text-right tabular-nums">{usd(job.estimatedCostUsd)}</TableCell>
                      <TableCell className="text-right tabular-nums">{usd(job.costUsd)}</TableCell>
                      <TableCell className="text-right tabular-nums">
                        {job.tokensIn.toLocaleString()} / {job.tokensOut.toLocaleString()}
                      </TableCell>
                      <TableCell className="text-right">{job.status === "DEAD_LETTER" && <RedriveButton job={job} />}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          {data && !isError && data.total > 0 && <ListPagination total={data.total} itemLabel="video" page={page} pageCount={pageCount} onPageChange={setPage} />}
        </CardContent>
      </Card>
    </div>
  )
}
