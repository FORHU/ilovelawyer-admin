import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { apiFetch } from "@/lib/fetch"
import { useAuthStore } from "@/lib/store/auth.store"
import type { LawyerSite, LawyerVerificationStatus } from "@/lib/lawyers/queries"

// Mirrors ilovelawyer-api's constants/lawyer-invite.constants.ts and the AdminLawyerInvite schema in
// src/swagger-client-handoff.ts, served by /api/admin/lawyer-invites (docs/adr/0023). Copy from there,
// not the other way around, if the two drift.

/** The trial an invite carries unless the admin changes it (LAWYER_INVITE_TRIAL_DAYS). */
export const LAWYER_INVITE_TRIAL_DAYS = 30
/** The longest trial an invite can carry (LAWYER_INVITE_MAX_TRIAL_DAYS). */
export const LAWYER_INVITE_MAX_TRIAL_DAYS = 365
/** How long before the link expires the lawyer is reminded, and the list says "Expires soon" (LAWYER_INVITE_REMINDER_HOURS). */
export const LAWYER_INVITE_REMINDER_HOURS = 24
/** How long a link works, from when it was last sent (LAWYER_INVITE_EXPIRY_DAYS). */
export const LAWYER_INVITE_EXPIRY_DAYS = 14

/** EXPIRED is a PENDING invite past its expiry: the API works it out, nothing stores it. */
export const LAWYER_INVITE_STATUSES = ["PENDING", "EXPIRED", "ACCEPTED", "REVOKED"] as const
export type LawyerInviteStatus = (typeof LAWYER_INVITE_STATUSES)[number]

export interface AdminLawyerInvite {
  id: string
  email: string
  site: LawyerSite
  trialDays: number
  status: LawyerInviteStatus
  expiresAt: string
  lastSentAt: string
  createdAt: string
  revokedAt: string | null
  /** When the lawyer was emailed that the link expires soon (with a new link, same expiry). Null until
   * then, and again after a resend, whose new expiry gets its own reminder. */
  reminderSentAt: string | null
  /** Pending, and within LAWYER_INVITE_REMINDER_HOURS of expiring: resend if they still haven't signed up. */
  expiringSoon: boolean
  /** For other admins; the lawyer never sees it. */
  note: string | null
  /** Null once that admin's account is gone. */
  invitedBy: { id: string; name: string } | null
  /** Once the lawyer has signed up and verified the email; null before, and if the account was deleted. */
  lawyer: {
    userId: string
    name: string
    signedUpAt: string | null
    applicationSubmittedAt: string | null
    verificationStatus: LawyerVerificationStatus | null
    trialEndsAt: string | null
  } | null
}

/** Create and resend also say whether the email went out: the invite is saved either way. */
export type SentLawyerInvite = AdminLawyerInvite & { emailSent: boolean }

export interface AdminLawyerInvitesPage {
  data: AdminLawyerInvite[]
  total: number
  page: number
  limit: number
  totalPages: number
}

export interface AdminLawyerInvitesQueryParams {
  site: LawyerSite
  /** Every status when left out. */
  status?: LawyerInviteStatus
  page: number
  limit: number
}

const INVITES_KEY = ["admin", "lawyer-invites"] as const

export function useAdminLawyerInvitesQuery(params: AdminLawyerInvitesQueryParams) {
  const accessToken = useAuthStore((s) => s.accessToken)
  const query = new URLSearchParams({ site: params.site, page: String(params.page), limit: String(params.limit) })
  if (params.status) query.set("status", params.status)
  return useQuery({
    queryKey: [...INVITES_KEY, params],
    queryFn: () => apiFetch<AdminLawyerInvitesPage>(`/api/admin/lawyer-invites?${query}`),
    enabled: !!accessToken,
    staleTime: 30 * 1000,
    placeholderData: keepPreviousData,
  })
}

/** Invites change the queue too: an accepted one's lawyer shows there as approved. */
function useInvalidateInvites() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({ queryKey: INVITES_KEY })
    void queryClient.invalidateQueries({ queryKey: ["admin", "lawyer-verifications"] })
  }
}

/** The most addresses one bulk invite takes (LAWYER_INVITE_BULK_MAX): kept small so a wrong paste
 * can't email many people at once. The API refuses more with 400. */
export const LAWYER_INVITE_BULK_MAX = 10

/** One address of a bulk invite, in the order sent: invited (and whether its email went out), or why not. */
export type BulkLawyerInviteResult =
  | { email: string; status: "invited"; invite: SentLawyerInvite }
  | { email: string; status: "failed"; code: string; message: string }

export interface BulkLawyerInviteResponse {
  results: BulkLawyerInviteResult[]
  invited: number
  failed: number
}

/**
 * POST /api/admin/lawyer-invites/bulk: one or more addresses, one trial length and note for all. The
 * site comes from the dashboard's tenant (apiFetch's namespace). A refused address doesn't stop the
 * rest; the response says per address what happened.
 */
export function useBulkCreateLawyerInvitesMutation() {
  const invalidate = useInvalidateInvites()
  return useMutation({
    mutationFn: (body: { emails: string[]; trialDays: number; note?: string }) =>
      apiFetch<BulkLawyerInviteResponse>("/api/admin/lawyer-invites/bulk", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: invalidate,
  })
}

/** A fresh link with a new 14 days; the old link stops working. trialDays changes the trial length. */
export function useResendLawyerInviteMutation() {
  const invalidate = useInvalidateInvites()
  return useMutation({
    mutationFn: ({ id, trialDays }: { id: string; trialDays?: number }) =>
      apiFetch<SentLawyerInvite>(`/api/admin/lawyer-invites/${id}/resend`, { method: "POST", body: JSON.stringify({ trialDays }) }),
    onSuccess: invalidate,
  })
}

export function useRevokeLawyerInviteMutation() {
  const invalidate = useInvalidateInvites()
  return useMutation({
    mutationFn: (id: string) => apiFetch<AdminLawyerInvite>(`/api/admin/lawyer-invites/${id}/revoke`, { method: "POST" }),
    onSuccess: invalidate,
  })
}
