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
  LAWYER_INVITE_EXPIRY_DAYS,
  LAWYER_INVITE_MAX_TRIAL_DAYS,
  LAWYER_INVITE_TRIAL_DAYS,
  useCreateLawyerInviteMutation,
} from "@/lib/lawyers/invites"
import { LAWYER_SITE_NAMES, type LawyerSite } from "@/lib/lawyers/queries"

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

// A loose check: the API validates properly. This only keeps an obvious typo from being sent.
const looksLikeEmail = (value: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)

/**
 * Inviting a lawyer to one site: the email they'll sign up with, the length of their free trial, and
 * a note for other admins. They join as a solo lawyer and their application is approved as soon as
 * they submit it. Mounted only while open, so each opening starts empty.
 */
export function InviteLawyerDialog({ site, onClose }: { site: LawyerSite; onClose: () => void }) {
  const [email, setEmail] = useState("")
  const [trialDays, setTrialDays] = useState(String(LAWYER_INVITE_TRIAL_DAYS))
  const [note, setNote] = useState("")
  const [emailError, setEmailError] = useState<string | null>(null)
  const create = useCreateLawyerInviteMutation()

  const trimmedEmail = email.trim()
  const days = parseTrialDays(trialDays)
  const canSend = looksLikeEmail(trimmedEmail) && days !== null && !create.isPending

  const send = () => {
    if (!canSend || days === null) return
    create.mutate(
      { email: trimmedEmail, trialDays: days, note: note.trim() || undefined },
      {
        onSuccess: (invite) => {
          if (invite.emailSent) toast.success(`Invitation sent to ${invite.email}`)
          else toast.warning(`Invitation saved, but the email to ${invite.email} couldn't be sent. Resend it from the list.`)
          onClose()
        },
        onError: (err) => {
          const message = inviteEmailError(err)
          if (message) setEmailError(message)
          else toast.error((err as Error).message)
        },
      }
    )
  }

  return (
    <Dialog open onOpenChange={(open) => !open && !create.isPending && onClose()}>
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(e) => {
            e.preventDefault()
            send()
          }}
        >
          <DialogHeader>
            <DialogTitle>Invite a lawyer · {LAWYER_SITE_NAMES[site]}</DialogTitle>
            <DialogDescription>
              They get an email with a sign-up link for this site, valid for {LAWYER_INVITE_EXPIRY_DAYS} days. Their account is approved
              when they verify this email.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Label htmlFor="invite-email">Email</Label>
            <Input
              id="invite-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setEmailError(null)
              }}
              maxLength={254}
              placeholder="lawyer@example.com"
              autoFocus
              disabled={create.isPending}
              aria-invalid={!!emailError || undefined}
              aria-describedby={emailError ? "invite-email-error" : undefined}
            />
            {emailError && (
              <p id="invite-email-error" className="text-destructive text-xs">
                {emailError}
              </p>
            )}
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
            />
          </div>
          <div className="bg-muted/50 text-muted-foreground rounded-xl px-3 py-2 text-xs">
            <span className="text-foreground font-medium">Solo · application approved automatically.</span> They still fill in the
            whole application; it&apos;s approved as soon as they submit it, and you&apos;re named as the admin who vouched for them.
          </div>
          <DialogFooter>
            <DialogClose render={<Button type="button" variant="outline" disabled={create.isPending} />}>Cancel</DialogClose>
            <Button type="submit" disabled={!canSend}>
              {create.isPending && <Loader2 className="size-3.5 animate-spin" />}
              Send invitation
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
