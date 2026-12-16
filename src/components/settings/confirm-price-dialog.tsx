"use client"

import { Loader2 } from "lucide-react"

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
import { Button } from "@/components/ui/button"

/**
 * Asks the admin to confirm a price change before it goes live, showing what clients will see.
 * Prices reach clients within about a minute of saving, so this is the last look before that.
 */
export function ConfirmPriceDialog({
  open,
  onOpenChange,
  title,
  preview,
  note,
  confirmLabel,
  pending,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  /** The client-facing card or line, as clients will see it. */
  preview: React.ReactNode
  /** What else changes, when the preview doesn't say it (for example a before and after). */
  note?: string
  confirmLabel: string
  pending: boolean
  onConfirm: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={(next) => !pending && onOpenChange(next)}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>
            Clients will see this within about a minute. Payments already taken keep the amount they were charged.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <div className="flex flex-col gap-2">
          <span className="text-muted-foreground text-xs font-medium uppercase tracking-wide">What clients will see</span>
          {preview}
          {note && <span className="text-muted-foreground text-xs">{note}</span>}
        </div>
        <AlertDialogFooter>
          <AlertDialogCancel render={<Button variant="outline" disabled={pending} />}>Cancel</AlertDialogCancel>
          <AlertDialogAction render={<Button />} onClick={onConfirm} disabled={pending}>
            {pending && <Loader2 className="size-3.5 animate-spin" />}
            {confirmLabel}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
