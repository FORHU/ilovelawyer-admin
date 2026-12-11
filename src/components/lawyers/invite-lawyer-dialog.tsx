"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  LAWYER_INVITE_BULK_MAX,
  LAWYER_INVITE_EXPIRY_DAYS,
  LAWYER_INVITE_MAX_TRIAL_DAYS,
  LAWYER_INVITE_MESSAGE_MAX,
  LAWYER_INVITE_TRIAL_DAYS,
  useBulkCreateLawyerInvitesMutation,
} from "@/lib/lawyers/invites"
import { LAWYER_SITE_NAMES, type LawyerSite } from "@/lib/lawyers/queries"
import { cn } from "@/lib/utils"

/** The API's limit on the note. */
const NOTE_MAX = 1000

/** Why the API refused an address, in plain words, shown under the email field. */
const EMAIL_ERRORS: Record<string, string> = {
  EMAIL_HAS_ACCOUNT: "This email already has an ilovelawyer account. Existing lawyers are approved from the Pending tab.",
  EMAIL_HAS_FIRM_INVITE: "A firm has already invited this email. They'll join through the firm's invitation instead.",
}

/** The API's error for a refused address, in plain words, or null for any other error. */
export function inviteEmailError(err: unknown): string | null {
  const code = (err as { code?: string }).code
  return code ? (EMAIL_ERRORS[code] ?? null) : null
}

/** A whole number of days from 1 to 365, or null. */
export function parseTrialDays(value: string): number | null {
  if (!/^\d+$/.test(value.trim())) return null
  const days = Number(value)
  return days >= 1 && days <= LAWYER_INVITE_MAX_TRIAL_DAYS ? days : null
}

/** The trial length field, shared by the invite and resend dialogs. */
export function TrialDaysField({ id, value, onChange, disabled }: { id: string; value: string; onChange: (value: string) => void; disabled?: boolean }) {
  const invalid = value.trim() !== "" && parseTrialDays(value) === null
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor={id}>Free trial (days)</Label>
      <Input
        id={id}
        type="number"
        inputMode="numeric"
        min={1}
        max={LAWYER_INVITE_MAX_TRIAL_DAYS}
        step={1}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        aria-invalid={invalid || undefined}
        className="w-32"
      />
      <p className={invalid ? "text-destructive text-xs" : "text-muted-foreground text-xs"}>
        {invalid
          ? `A whole number of days, from 1 to ${LAWYER_INVITE_MAX_TRIAL_DAYS}.`
          : "Starts when their application is in, not when they sign up. They can subscribe at any time."}
      </p>
    </div>
  )
}

// A loose check: the API validates properly. This only flags an obvious typo before it's sent.
const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/** Why the API didn't invite one address of a bulk invite, in plain words. */
const BULK_REASONS: Record<string, string> = {
  EMAIL_HAS_ACCOUNT: "Already has an ilovelawyer account. Existing lawyers are approved from the Pending tab.",
  EMAIL_HAS_FIRM_INVITE: "A firm has already invited this email. They'll join through the firm's invitation.",
  INVALID_EMAIL: "Not a valid email address.",
}

/**
 * The addresses typed or pasted into the invite box: separated by new lines, commas, semicolons or
 * spaces, with "Name <email>" (as copied from a mail app) read as just the email. Repeats are dropped,
 * ignoring case, keeping the order given; `invalid` is what doesn't look like an email.
 */
export function parseInviteEmails(text: string): { emails: string[]; invalid: string[] } {
  const seen = new Set<string>()
  const emails: string[] = []
  const invalid: string[] = []
  const unwrapped = text.replace(/[^<>,;\n]*<([^<>]*)>/g, " $1 ")
  for (const raw of unwrapped.split(/[\s,;]+/)) {
    const token = raw.replace(/^["'<(]+|["'>)]+$/g, "")
    if (!token || seen.has(token.toLowerCase())) continue
    seen.add(token.toLowerCase())
    if (looksLikeEmail(token)) emails.push(token)
    else invalid.push(token)
  }
  return { emails, invalid }
}

type NotInvited = { email: string; reason: string }

/**
 * Inviting lawyers to one site: the emails they'll sign up with (one or many, pasted as a list), the
 * length of their free trial, and a note for other admins; the trial and note go with every address.
 * They join as solo lawyers and each application is approved as soon as it's submitted. When some
 * addresses aren't invited the dialog stays open, lists why, and leaves just those in the box to fix
 * or remove. Mounted only while open, so each opening starts empty.
 */
export function InviteLawyerDialog({ site, onClose }: { site: LawyerSite; onClose: () => void }) {
  const [text, setText] = useState("")
  const [trialDays, setTrialDays] = useState(String(LAWYER_INVITE_TRIAL_DAYS))
  const [note, setNote] = useState("")
  const [message, setMessage] = useState("")
  const [notInvited, setNotInvited] = useState<NotInvited[]>([])
  const create = useBulkCreateLawyerInvitesMutation()

  const { emails, invalid } = parseInviteEmails(text)
  const tooMany = emails.length > LAWYER_INVITE_BULK_MAX
  const days = parseTrialDays(trialDays)
  const canSend = emails.length > 0 && invalid.length === 0 && !tooMany && days !== null && !create.isPending
  const emailProblem = invalid.length > 0 || tooMany

  const send = () => {
    if (!canSend || days === null) return
    create.mutate(
      { emails, trialDays: days, note: note.trim() || undefined, message: message.trim() || undefined },
      {
        onSuccess: ({ results, invited }) => {
          const sent = results.flatMap((r) => (r.status === "invited" ? [r.invite] : []))
          const unsent = sent.filter((i) => !i.emailSent).map((i) => i.email)
          const failed = results.flatMap((r) => (r.status === "failed" ? [{ email: r.email, reason: BULK_REASONS[r.code] ?? r.message }] : []))

          if (invited > 0) toast.success(invited === 1 ? `Invitation sent to ${sent[0].email}` : `${invited} invitations sent`)
          if (unsent.length > 0) {
            toast.warning(
              `${unsent.length === 1 ? "Invitation" : `${unsent.length} invitations`} saved, but the email couldn't be sent to ${unsent.join(", ")}. Resend from the list.`
            )
          }
          if (failed.length === 0) {
            onClose()
            return
          }
          toast.error(failed.length === 1 ? `${failed[0].email} wasn't invited` : `${failed.length} addresses weren't invited`)
          setNotInvited(failed)
          setText(failed.map((f) => f.email).join("\n"))
        },
        onError: (err) => toast.error((err as Error).message),
      }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !create.isPending && onClose()}>
      <DialogContent>
        <form
          className="flex min-w-0 flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <DialogHeader>
            <DialogTitle>Invite lawyers · {LAWYER_SITE_NAMES[site]}</DialogTitle>
            <DialogDescription>
              Each gets an email with a sign-up link for this site, valid for {LAWYER_INVITE_EXPIRY_DAYS} days. Their account is approved
              when they verify that email.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-emails">Emails</Label>
            <Textarea
              id="invite-emails"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={"lawyer@example.com\nanother.lawyer@example.com"}
              autoFocus
              spellCheck={false}
              autoComplete="off"
              disabled={create.isPending}
              className="max-h-48 min-w-0 wrap-anywhere"
              aria-invalid={emailProblem || undefined}
              aria-describedby="invite-emails-hint"
            />
            <p id="invite-emails-hint" className={cn("text-xs wrap-anywhere", emailProblem ? "text-destructive" : "text-muted-foreground")}>
              {tooMany
                ? `${emails.length} addresses: the most at once is ${LAWYER_INVITE_BULK_MAX}.`
                : invalid.length > 0
                  ? `Not an email: ${invalid.join(", ")}`
                  : emails.length > 0
                    ? `${emails.length} ${emails.length === 1 ? "address" : "addresses"}`
                    : `One or more, one per line or separated by commas. Up to ${LAWYER_INVITE_BULK_MAX} at once.`}
            </p>
          </div>
          {notInvited.length > 0 && (
            <div role="alert" className="border-destructive/30 bg-destructive/5 flex flex-col gap-1.5 rounded-xl border px-3 py-2 text-xs">
              <span className="text-destructive font-medium">
                {notInvited.length === 1 ? "Not invited" : `${notInvited.length} not invited`}. The others were sent; these are left above
                to fix or remove.
              </span>
              <ul className="flex max-h-32 flex-col gap-1 overflow-y-auto">
                {notInvited.map((f) => (
                  <li key={f.email} className="wrap-anywhere">
                    <span className="text-foreground font-medium">{f.email}</span>
                    <span className="text-muted-foreground"> · {f.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-message" className="font-normal select-text">
              Message to the lawyer (optional)
            </Label>
            <Textarea
              id="invite-message"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={LAWYER_INVITE_MESSAGE_MAX}
              placeholder="e.g. Great meeting you at the conference. We'd love to have you on ilovelawyer."
              disabled={create.isPending}
              className="max-h-40 min-w-0 wrap-anywhere"
              aria-describedby="invite-message-hint"
            />
            <p id="invite-message-hint" className="text-muted-foreground text-xs">
              Included in the invitation email, as written, and again if you resend it.
            </p>
          </div>
          <TrialDaysField id="invite-trial-days" value={trialDays} onChange={setTrialDays} disabled={create.isPending} />
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-note" className="font-normal select-text">
              Note for other admins (optional)
            </Label>
            <Textarea
              id="invite-note"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={NOTE_MAX}
              placeholder="e.g. Met at the Law Society conference"
              disabled={create.isPending}
              className="max-h-40 min-w-0 wrap-anywhere"
              aria-describedby="invite-note-hint"
            />
            <p id="invite-note-hint" className="text-muted-foreground text-xs">
              Only admins see this. It&apos;s never sent to the lawyer.
            </p>
          </div>
          <div className="bg-muted/50 text-muted-foreground rounded-xl px-3 py-2 text-xs">
            <span className="text-foreground font-medium">Solo · application approved automatically.</span> They still fill in the
            whole application; it&apos;s approved as soon as they submit it, and you&apos;re named as the admin who vouched for them.
            The trial, message and note apply to every address.
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={create.isPending} />}>
              {notInvited.length > 0 ? "Done" : "Cancel"}
            </DialogClose>
            <Button type="submit" disabled={!canSend}>
              {create.isPending && <Loader2 className="size-3.5 animate-spin" />}
              {emails.length > 1 && !tooMany ? `Send ${emails.length} invitations` : "Send invitation"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
