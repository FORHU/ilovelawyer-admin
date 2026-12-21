import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { useAuthStore } from "@/lib/store/auth.store"

// ilovelawyer-api's VideoAnalysisSvc.listForAdmin: one row per video analyzed by gpt-6.3-astra.

/** PENDING: queued, or held (see holdReason). RETRY_WAIT: waiting to try again at nextAttemptAt.
 * DEAD_LETTER: stopped retrying; a re-drive resumes it. There is no failed state. */
export type VideoAnalysisStatus = "PENDING" | "RUNNING" | "RETRY_WAIT" | "DEAD_LETTER" | "DONE"
export type VideoAnalysisFilter = "ALL" | VideoAnalysisStatus

export interface VideoAnalysisJobRow {
  id: string
  documentId: string
  documentName: string
  caseId: string | null
  organizationName: string | null
  ownerEmail: string | null
  tenantCode: string | null
  status: VideoAnalysisStatus
  /** "CONSENT" | "BIG_VIDEO" | "ORG_MONTHLY_CAP" while held. */
  holdReason: string | null
  attempts: number
  nextAttemptAt: string | null
  lastError: string | null
  model: string
  durationSec: number | null
  /** The up-front estimate the big-video check uses. */
  estimatedCostUsd: number | null
  segmentCount: number
  segmentsDone: number
  tokensIn: number
  tokensOut: number
  /** Every gpt-6.3-astra call for this video so far, from its reported usage, retries included. */
  costUsd: number
  finishedAt: string | null
  createdAt: string
  updatedAt: string
}

export interface VideoAnalysisJobPage {
  rows: VideoAnalysisJobRow[]
  total: number
  page: number
  pageSize: number
  totalPages: number
  bigVideoCostUsd: number
  costPerMinuteUsd: number
}

export const VIDEO_JOBS_PAGE_SIZE = 25

export function useVideoAnalysisJobsQuery(filter: VideoAnalysisFilter, page: number) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const params = new URLSearchParams({ page: String(page), limit: String(VIDEO_JOBS_PAGE_SIZE) })
  if (filter !== "ALL") params.set("status", filter)
  return useQuery({
    queryKey: ["admin", "video-analysis", filter, page],
    queryFn: () => apiFetch<VideoAnalysisJobPage>(`/api/admin/video-analysis/jobs?${params}`),
    enabled: !!accessToken,
    placeholderData: keepPreviousData,
    // Parts arrive while a video runs.
    refetchInterval: (query) => (query.state.data?.rows.some((r) => r.status === "RUNNING") ? 10_000 : false),
  })
}

/** Puts a dead-lettered job back on the queue once its cause is fixed. */
export function useRedriveVideoJobMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (jobId: string) => apiFetch(`/api/admin/video-analysis/jobs/${jobId}/redrive`, { method: "POST" }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["admin", "video-analysis"] }),
  })
}
