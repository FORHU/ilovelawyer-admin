import { whenOf } from "@/components/support/ticket-status"
import { Badge } from "@/components/ui/badge"
import type { PrivacyComplaint } from "@/lib/support/types"

const acknowledgement = {
  PENDING: "Awaiting acknowledgement",
  DUE_SOON: "Acknowledgement due soon",
  OVERDUE: "Acknowledgement overdue",
  ACKNOWLEDGED: "Acknowledged",
} as const

export function PrivacyComplaintSummary({ complaint }: { complaint: PrivacyComplaint }) {
  return (
    <div className="flex flex-col items-start gap-1 text-xs">
      <span className="text-sm font-medium">Privacy complaint or request</span>
      <Badge variant={complaint.acknowledgementStatus === "OVERDUE" ? "destructive" : "outline"}>
        {acknowledgement[complaint.acknowledgementStatus]}
      </Badge>
      <span>Received <time dateTime={complaint.receivedAt}>{whenOf(complaint.receivedAt)}</time></span>
      <span>Acknowledgement due <time dateTime={complaint.dueAt}>{whenOf(complaint.dueAt)}</time></span>
      {complaint.acknowledgedAt && <span>Sent <time dateTime={complaint.acknowledgedAt}>{whenOf(complaint.acknowledgedAt)}</time></span>}
      {complaint.routingStatus === "PENDING" && <span>PH privacy inbox delivery pending</span>}
      {complaint.routingStatus === "SENT" && <span>Sent to PH privacy inbox</span>}
    </div>
  )
}
