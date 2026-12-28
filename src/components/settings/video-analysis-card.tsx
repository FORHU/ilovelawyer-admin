"use client"

import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import Link from "@/components/dashboard-link"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card"
import { type TenantSettings, useUpdateAllowBigVideosMutation } from "@/lib/settings/queries"

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-US", { year: "numeric", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
}

/** Video analysis on gpt-6.3-astra for one site. For testing, a single button decides whether big
 * videos (estimated cost over the threshold) are analyzed; until it's on they wait, and turning it
 * on starts the ones waiting. Smaller videos are always analyzed. */
export function VideoAnalysisCard({ tenant }: { tenant: TenantSettings }) {
  const mutation = useUpdateAllowBigVideosMutation()
  const video = tenant.videoAnalysis
  if (!video) return null
  const allowed = video.allowBigVideos

  function save(allowBigVideos: boolean) {
    mutation.mutate(
      { code: tenant.code, allowBigVideos },
      {
        onSuccess: () =>
          toast.success(
            allowBigVideos ? `Big videos are allowed on ${tenant.name}. Any that were waiting start now.` : `Big videos on ${tenant.name} will wait again.`
          ),
        onError: (err) => toast.error((err as Error).message),
      }
    )
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 font-mono text-xs">{tenant.code}</span>
          Video analysis
          <Badge variant={allowed ? "default" : "outline"}>{allowed ? "Big videos allowed" : "Big videos wait"}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-1 flex-col gap-3">
        <p className="text-muted-foreground">
          Videos are analyzed by gpt-6.3-astra after their transcript is indexed. A video whose estimated cost is over $
          {video.bigVideoCostUsd} (about an hour of footage) waits until big videos are allowed here. Each video&apos;s estimate and
          real cost are on{" "}
          <Link href="/dashboard/video-analysis" className="text-foreground underline underline-offset-4">
            Video analysis
          </Link>
          .
        </p>
        <div>
          <Button variant={allowed ? "outline" : "default"} size="sm" onClick={() => save(!allowed)} disabled={mutation.isPending}>
            {mutation.isPending && <Loader2 className="size-3.5 animate-spin" />}
            {allowed ? "Stop allowing big videos" : "Allow big videos"}
          </Button>
        </div>
      </CardContent>
      <CardFooter className="text-muted-foreground border-t text-xs">
        {video.updatedAt
          ? `Last changed by ${video.updatedBy?.name ?? video.updatedBy?.email ?? "a deleted admin"} · ${formatDateTime(video.updatedAt)}`
          : "Never changed · big videos wait by default"}
      </CardFooter>
    </Card>
  )
}
