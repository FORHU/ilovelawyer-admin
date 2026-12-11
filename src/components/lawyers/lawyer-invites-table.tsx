"use client"

import * as React from "react"
import type { ColumnDef, OnChangeFn, SortingState } from "@tanstack/react-table"
import { Loader2, Plus } from "lucide-react"
import { toast } from "sonner"

import { DataTable } from "@/components/data-table"
import { InviteLawyerDialog, TrialDaysField, inviteEmailError, parseTrialDays } from "@/components/lawyers/invite-lawyer-dialog"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import {
  LAWYER_INVITE_EXPIRY_DAYS,
  LAWYER_INVITE_REMINDER_HOURS,
  LAWYER_INVITE_STATUSES,
  type AdminLawyerInvite,
  type LawyerInviteStatus,
  useAdminLawyerInvitesQuery,
  useResendLawyerInviteMutation,
  useRevokeLawyerInviteMutation,
} from "@/lib/lawyers/invites"
import type { LawyerSite } from "@/lib/lawyers/queries"

const PAGE_SIZE = 20
// The endpoint has no sortBy: newest first, always. DataTable needs the prop, so it's a no-op.
const NO_SORTING: SortingState = []
/** Base UI's Select needs a string value for "every status". */
const ALL = "ALL"

export const INVITE_STATUS_LABELS: Record<LawyerInviteStatus, string> = {
  PENDING: "Pending",
  EXPIRED: "Expired",
  ACCEPTED: "Accepted",
  REVOKED: "Revoked",
}

const STATUS_BADGE_CLASS: Record<LawyerInviteStatus, string> = {
  PENDING: "border-amber-500/40 text-amber-600 dark:text-amber-400",
  EXPIRED: "text-muted-foreground",
  ACCEPTED: "border-emerald-500/40 text-emerald-600 dark:text-emerald-400",
  REVOKED: "border-destructive/40 text-destructive",
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" })
}

/** A date with its time, for a deadline that's close: "11 Dec 2026, 15:00". */
function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-GB", { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
}

/** Days from now to a date, rounded up: "ends in 3 days". */
function daysUntil(iso: string): number {
  return Math.ceil((new Date(iso).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
}

const none = <span className="text-muted-foreground">—</span>

/** Pending and expired invites can still be resent or revoked: the API keeps both as PENDING. */
const isOpen = (invite: AdminLawyerInvite) => invite.status === "PENDING" || invite.status === "EXPIRED"

/** Where the invited lawyer has got to: signed up, application in, and their trial. */
function Progress({ invite }: { invite: AdminLawyerInvite }) {
  const lawyer = invite.lawyer
  if (!lawyer) {
    if (invite.status === "ACCEPTED") return <span className="text-muted-foreground text-xs">Account deleted</span>
    if (invite.status === "PENDING") {
      return (
        <div className="flex min-w-50 flex-col gap-0.5 text-xs">
          {invite.expiringSoon ? (
            <span className="text-amber-600 dark:text-amber-400">Not signed up · link expires {formatDateTime(invite.expiresAt)}</span>
          ) : (
            <span className="text-muted-foreground">Not signed up · link expires {formatDate(invite.expiresAt)}</span>
          )}
          {invite.reminderSentAt && <span className="text-muted-foreground">Reminder sent {formatDateTime(invite.reminderSentAt)}</span>}
        </div>
      )
    }
    if (invite.status === "EXPIRED") {
      return (
        <div className="flex min-w-50 flex-col gap-0.5 text-xs">
          <span className="text-muted-foreground">Not signed up · link expired {formatDate(invite.expiresAt)}</span>
          {invite.reminderSentAt && <span className="text-muted-foreground">Reminder sent {formatDateTime(invite.reminderSentAt)}</span>}
        </div>
      )
    }
    return <span className="text-muted-foreground text-xs">Revoked {invite.revokedAt ? formatDate(invite.revokedAt) : ""}</span>
  }
  const trialLeft = lawyer.trialEndsAt ? daysUntil(lawyer.trialEndsAt) : null
  return (
    <div className="flex min-w-50 flex-col gap-0.5 text-xs">
      <span>
        <span className="font-medium">{lawyer.name}</span>
        {lawyer.signedUpAt && <span className="text-muted-foreground"> · signed up {formatDate(lawyer.signedUpAt)}</span>}
      </span>
      {lawyer.applicationSubmittedAt ? (
        <span className="text-muted-foreground">Application submitted {formatDate(lawyer.applicationSubmittedAt)}</span>
      ) : (
        <span className="text-amber-600 dark:text-amber-400">Application not submitted yet</span>
      )}
      {lawyer.trialEndsAt && trialLeft !== null && (
        <span className="text-muted-foreground">
          {trialLeft > 0 ? `Trial ends ${formatDate(lawyer.trialEndsAt)} (${trialLeft} ${trialLeft === 1 ? "day" : "days"} left)` : `Trial ended ${formatDate(lawyer.trialEndsAt)}`}
        </span>
      )}
    </div>
  )
}

function columnsFor(onResend: (invite: AdminLawyerInvite) => void, onRevoke: (invite: AdminLawyerInvite) => void): ColumnDef<AdminLawyerInvite>[] {
  return [
    {
      accessorKey: "email",
      header: "Email",
      cell: ({ row }) => {
        const invite = row.original
        return (
          <div className="flex min-w-50 flex-col">
            <span className="font-medium">{invite.email}</span>
            {invite.note && (
              <Tooltip>
                <TooltipTrigger render={<button type="button" className="text-muted-foreground w-fit max-w-60 cursor-help truncate text-left text-xs underline decoration-dotted underline-offset-2" />}>
                  {invite.note}
                </TooltipTrigger>
                <TooltipContent className="max-w-xs whitespace-normal">{invite.note}</TooltipContent>
              </Tooltip>
            )}
          </div>
        )
      },
    },
    {
      id: "invitedBy",
      header: "Invited by",
      cell: ({ row }) => {
        const invite = row.original
        return (
          <div className="flex min-w-32 flex-col text-xs">
            <span>{invite.invitedBy?.name ?? <span className="text-muted-foreground">Former admin</span>}</span>
            <span className="text-muted-foreground">
              {formatDate(invite.createdAt)}
              {invite.lastSentAt !== invite.createdAt && ` · resent ${formatDate(invite.lastSentAt)}`}
            </span>
          </div>
        )
      },
    },
    {
      accessorKey: "trialDays",
      header: "Trial",
      cell: ({ row }) => <span className="whitespace-nowrap">{row.original.trialDays} days</span>,
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge variant="outline" className={STATUS_BADGE_CLASS[row.original.status]}>
            {INVITE_STATUS_LABELS[row.original.status]}
          </Badge>
          {row.original.expiringSoon && (
            <Tooltip>
              <TooltipTrigger render={<Badge variant="destructive" className="cursor-help" />}>Expires soon</TooltipTrigger>
              <TooltipContent className="max-w-xs whitespace-normal">
                The link stops working within {LAWYER_INVITE_REMINDER_HOURS} hours. The lawyer is emailed a reminder; resend if they still haven&apos;t signed up.
              </TooltipContent>
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      id: "progress",
      header: "Progress",
      cell: ({ row }) => <Progress invite={row.original} />,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        const invite = row.original
        if (!isOpen(invite)) return none
        return (
          <div className="flex items-center gap-2 whitespace-nowrap">
            <Button size="sm" variant="outline" onClick={() => onResend(invite)}>
              Resend
            </Button>
            <Button size="sm" variant="ghost" className="text-destructive" onClick={() => onRevoke(invite)}>
              Revoke
            </Button>
          </div>
        )
      },
    },
  ]
}

/** A fresh link with a new 14 days, and the trial length to change if the admin wants to. Mounted only while open. */
function ResendDialog({ invite, onClose }: { invite: AdminLawyerInvite; onClose: () => void }) {
  const [trialDays, setTrialDays] = React.useState(String(invite.trialDays))
  const resend = useResendLawyerInviteMutation()
  const days = parseTrialDays(trialDays)

  const send = () => {
    if (days === null || resend.isPending) return
    resend.mutate(
      // Only send a length that changed, so the audit log records a change only when there was one.
      { id: invite.id, trialDays: days !== invite.trialDays ? days : undefined },
      {
        onSuccess: (sent) => {
          if (sent.emailSent) toast.success(`New link sent to ${sent.email}`)
          else toast.warning(`New link saved, but the email to ${sent.email} couldn't be sent. Try again later.`)
          onClose()
        },
        onError: (err) => toast.error(inviteEmailError(err) ?? (err as Error).message),
      }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !resend.isPending && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <DialogHeader>
            <DialogTitle>Resend the invitation to {invite.email}?</DialogTitle>
            <DialogDescription>
              They get a new link, valid for {LAWYER_INVITE_EXPIRY_DAYS} days from now. The link they have now stops working.
            </DialogDescription>
          </DialogHeader>
          <TrialDaysField id="resend-trial-days" value={trialDays} onChange={setTrialDays} disabled={resend.isPending} />
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={resend.isPending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={days === null || resend.isPending}>
              {resend.isPending && <Loader2 className="size-3.5 animate-spin" />}
              Send a new link
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function RevokeDialog({ invite, onClose }: { invite: AdminLawyerInvite; onClose: () => void }) {
  const revoke = useRevokeLawyerInviteMutation()
  return (
    <AlertDialog open onOpenChange={(open) => !open && !revoke.isPending && onClose()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Revoke the invitation to {invite.email}?</AlertDialogTitle>
          <AlertDialogDescription>
            The link stops working. If they sign up anyway, it&apos;s an ordinary sign-up: their account and application wait for review,
            with the site&apos;s usual trial. You can invite them again later.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel render={<Button variant="outline" disabled={revoke.isPending} />}>Cancel</AlertDialogCancel>
          <AlertDialogAction
            render={<Button variant="destructive" />}
            disabled={revoke.isPending}
            onClick={() =>
              revoke.mutate(invite.id, {
                onSuccess: () => {
                  toast.success(`Invitation to ${invite.email} revoked`)
                  onClose()
                },
                onError: (err) => toast.error((err as Error).message),
              })
            }
          >
            {revoke.isPending && <Loader2 className="size-3.5 animate-spin" />}
            Revoke
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

/** One site's lawyer invitations: invite one or more lawyers, see how far each invitee has got, and resend or
 * revoke a link that hasn't been used. The site comes from the URL. */
export function LawyerInvitesPage({ site }: { site: LawyerSite }) {
  const [page, setPage] = React.useState(1)
  const [status, setStatus] = React.useState<LawyerInviteStatus | typeof ALL>(ALL)
  const [search, setSearch] = React.useState("")
  const [inviting, setInviting] = React.useState(false)
  const [resending, setResending] = React.useState<AdminLawyerInvite | null>(null)
  const [revoking, setRevoking] = React.useState<AdminLawyerInvite | null>(null)

  const { data, isLoading, isFetching, isError, error } = useAdminLawyerInvitesQuery({
    site,
    status: status === ALL ? undefined : status,
    page,
    limit: PAGE_SIZE,
  })
  const columns = React.useMemo(() => columnsFor(setResending, setRevoking), [])

  // Same last-page guard as the queue: a revoke can take the last row off a filtered page.
  if (data && page > data.totalPages) setPage(data.totalPages)

  const handleSortingChange: OnChangeFn<SortingState> = () => {}

  // The endpoint has no `q`: this narrows the current page only, by email or the lawyer's name.
  const visibleRows = React.useMemo(() => {
    if (!data) return []
    const q = search.trim().toLowerCase()
    if (!q) return data.data
    return data.data.filter((row) => row.email.toLowerCase().includes(q) || row.lawyer?.name.toLowerCase().includes(q))
  }, [data, search])

  const statusItems = [{ value: ALL, label: "All statuses" }, ...LAWYER_INVITE_STATUSES.map((value) => ({ value, label: INVITE_STATUS_LABELS[value] }))]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-muted-foreground text-sm">
          Invited lawyers join as solo practitioners. Their account is approved when they verify their email, and their application as soon
          as they submit it.
        </p>
        <div className="flex items-center gap-2">
          <Select
            items={statusItems}
            value={status}
            onValueChange={(value) => {
              setStatus(value as LawyerInviteStatus | typeof ALL)
              setPage(1)
            }}
          >
            <SelectTrigger className="w-40" aria-label="Filter by status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {statusItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button onClick={() => setInviting(true)}>
            <Plus className="size-4" />
            Invite lawyers
          </Button>
        </div>
      </div>
      {isLoading && <p className="text-muted-foreground text-sm">Loading…</p>}
      {isError && <p className="text-destructive text-sm">{(error as Error).message}</p>}
      {data && (
        <DataTable
          columns={columns}
          data={visibleRows}
          searchPlaceholder="Filter this page by email or name…"
          itemLabel="invitation"
          total={data.total}
          isFetching={isFetching}
          search={search}
          onSearchChange={setSearch}
          sorting={NO_SORTING}
          onSortingChange={handleSortingChange}
          page={data.page}
          pageCount={data.totalPages}
          onPageChange={setPage}
        />
      )}
      {inviting && <InviteLawyerDialog site={site} onClose={() => setInviting(false)} />}
      {resending && <ResendDialog invite={resending} onClose={() => setResending(null)} />}
      {revoking && <RevokeDialog invite={revoking} onClose={() => setRevoking(null)} />}
    </div>
  )
}
