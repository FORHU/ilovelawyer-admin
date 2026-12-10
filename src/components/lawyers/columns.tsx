"use client"

import { type ColumnDef } from "@tanstack/react-table"

import { LawyerVerificationActions } from "@/components/lawyers/lawyer-verification-actions"
import { RegisterCheckBadge } from "@/components/lawyers/register-check-badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip"
import { mcleDisplay } from "@/lib/lawyers/mcle"
import {
  KR_COHORT_SUFFIX,
  KR_FIRM_TYPE_NAMES,
  KR_LOCAL_BAR_NAMES,
  KR_QUALIFICATION_ROUTE_NAMES,
  type AdminFirm,
  type AdminLawyerVerificationRow,
  type LawyerSite,
} from "@/lib/lawyers/queries"

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase())
    .join("")
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleDateString("en-GB", { year: "numeric", month: "short", day: "numeric" })
}

const none = <span className="text-muted-foreground">—</span>

/** The firm's name, with its details on hover. Not reviewed separately; shown so the admin sees
 * who the lawyer works for beside their application. */
function FirmLine({ firm }: { firm: AdminFirm }) {
  const address = [firm.address.line1, firm.address.line2, firm.address.city, firm.address.postcode].filter(Boolean).join(", ")
  const registration = [firm.regulator, firm.registrationNumber].filter(Boolean).join(" ")
  // KR: the firm type and its business registration number, written 123-45-67890.
  const krType = firm.firmType ? KR_FIRM_TYPE_NAMES[firm.firmType] : null
  const brn = firm.businessRegistrationNumber?.replace(/^(d{3})(d{2})(d{5})$/, "$1-$2-$3") ?? null
  const details = [registration, krType, brn && `사업자등록번호 ${brn}`, firm.phone, address].filter(Boolean)
  if (details.length === 0) return <span className="text-muted-foreground text-xs">{firm.name}</span>
  return (
    <Tooltip>
      <TooltipTrigger render={<button type="button" className="text-muted-foreground w-fit cursor-help text-left text-xs underline decoration-dotted underline-offset-2" />}>
        {firm.name}
      </TooltipTrigger>
      <TooltipContent className="flex max-w-xs flex-col gap-0.5 whitespace-normal">
        {details.map((line) => (
          <span key={line}>{line}</span>
        ))}
      </TooltipContent>
    </Tooltip>
  )
}

/** On a lawyer an admin invited: their first application was approved on submission, on that admin's
 * word, so the queue names who vouched for them. */
export function InvitedByBadge({ invitedBy }: { invitedBy: NonNullable<AdminLawyerVerificationRow["invitedBy"]> }) {
  return (
    <Tooltip>
      <TooltipTrigger render={<button type="button" className="mt-1 w-fit cursor-help" />}>
        <Badge variant="outline" className="border-sky-500/40 text-sky-700 dark:text-sky-400">
          Invited by {invitedBy.name ?? "a former admin"}
        </Badge>
      </TooltipTrigger>
      <TooltipContent className="max-w-xs whitespace-normal">
        Invited on {formatDate(invitedBy.invitedAt)}. Their first application was approved automatically when they submitted it; later
        changes come back here for review.
      </TooltipContent>
    </Tooltip>
  )
}

const lawyerColumn: ColumnDef<AdminLawyerVerificationRow> = {
  accessorKey: "name",
  header: "Lawyer",
  cell: ({ row }) => {
    const lawyer = row.original
    return (
      <div className="flex min-w-55 items-center gap-3">
        <Avatar className="h-8 w-8">
          <AvatarFallback className="text-xs">{initials(lawyer.name)}</AvatarFallback>
        </Avatar>
        <div className="flex flex-col">
          <span className="font-medium">{lawyer.name}</span>
          <span className="text-muted-foreground text-xs">{lawyer.email}</span>
          {lawyer.firm ? <FirmLine firm={lawyer.firm} /> : <span className="text-muted-foreground text-xs">Solo practitioner</span>}
          {lawyer.invitedBy && <InvitedByBadge invitedBy={lawyer.invitedBy} />}
        </div>
      </div>
    )
  },
}

const ukColumns: ColumnDef<AdminLawyerVerificationRow>[] = [
  {
    id: "registration",
    header: "Registration",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "UK" || !r.regulator || !r.registrationNumber) return none
      return (
        <div className="flex min-w-37.5 items-center gap-1.5">
          <Badge variant="secondary">{r.regulator}</Badge>
          <span className="text-muted-foreground font-mono text-xs">{r.registrationNumber}</span>
        </div>
      )
    },
  },
  {
    id: "jurisdictions",
    header: "Jurisdictions",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "UK" || !r.qualifiedJurisdictions.length) return none
      return (
        <div className="flex max-w-55 flex-wrap gap-1">
          {r.qualifiedJurisdictions.map((jurisdiction) => (
            <Badge key={jurisdiction} variant="outline">
              {jurisdiction}
            </Badge>
          ))}
        </div>
      )
    },
  },
  {
    id: "registerCheck",
    header: "Register check",
    cell: ({ row }) => <RegisterCheckBadge registerCheck={row.original.registerCheck} />,
  },
]

const phColumns: ColumnDef<AdminLawyerVerificationRow>[] = [
  {
    id: "roll",
    header: "Roll number",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "PH" || !r.rollNumber) return none
      return <span className="text-muted-foreground font-mono text-xs">{r.rollNumber}</span>
    },
  },
  {
    id: "ibp",
    header: "IBP chapter",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "PH" || !r.ibpChapter) return none
      return (
        <div className="flex min-w-37.5 flex-col">
          <span>{r.ibpChapter}</span>
          {r.ibpMembershipNumber && <span className="text-muted-foreground font-mono text-xs">{r.ibpMembershipNumber}</span>}
        </div>
      )
    },
  },
  {
    id: "mcle",
    header: "MCLE",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "PH") return none
      const { text, needsCheck } = mcleDisplay(r)
      if (!text) return none
      return (
        <div className="flex flex-col">
          <span className="font-mono text-xs">{text}</span>
          {needsCheck && <span className="text-xs text-amber-600 dark:text-amber-400">Check format</span>}
        </div>
      )
    },
  },
]

const krColumns: ColumnDef<AdminLawyerVerificationRow>[] = [
  {
    id: "krRegistration",
    header: "Registration",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "KR" || (!r.registrationNumber && !r.localBar)) return none
      return (
        <div className="flex min-w-45 flex-col">
          {r.registrationNumber && <span className="font-mono text-xs">{r.registrationNumber}</span>}
          {r.localBar && <span className="text-muted-foreground text-xs">{KR_LOCAL_BAR_NAMES[r.localBar]}</span>}
        </div>
      )
    },
  },
  {
    id: "krQualification",
    header: "Qualified",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "KR" || (!r.qualificationRoute && !r.registeredOn)) return none
      return (
        <div className="flex min-w-37.5 flex-col">
          {r.qualificationRoute && (
            <span className="text-xs">
              {KR_QUALIFICATION_ROUTE_NAMES[r.qualificationRoute]}
              {r.qualificationCohort != null && ` · 제${r.qualificationCohort}${KR_COHORT_SUFFIX[r.qualificationRoute]}`}
            </span>
          )}
          {r.registeredOn && <span className="text-muted-foreground text-xs">Registered {formatDate(r.registeredOn)}</span>}
        </div>
      )
    },
  },
  {
    id: "krSpecialties",
    header: "Specialties",
    cell: ({ row }) => {
      const r = row.original.profile.registration
      if (r.country !== "KR" || !r.specialties.length) return none
      return (
        <div className="flex max-w-55 flex-wrap gap-1">
          {r.specialties.map((specialty) => (
            <Badge key={specialty} variant="outline">
              {specialty}
            </Badge>
          ))}
        </div>
      )
    },
  },
]

const SITE_COLUMNS: Record<LawyerSite, ColumnDef<AdminLawyerVerificationRow>[]> = { UK: ukColumns, PH: phColumns, KR: krColumns }

const tailColumns: ColumnDef<AdminLawyerVerificationRow>[] = [
  {
    id: "practiceAreas",
    header: "Practice areas",
    cell: ({ row }) => {
      const areas = row.original.profile.practiceAreas
      if (!areas.length) return none
      return (
        <div className="flex max-w-65 flex-wrap gap-1">
          {areas.map((area) => (
            <Badge key={area.id} variant="outline" className={area.isActive ? undefined : "text-muted-foreground line-through"} title={area.isActive ? undefined : "Switched off"}>
              {area.name}
            </Badge>
          ))}
        </div>
      )
    },
  },
  {
    accessorKey: "submittedAt",
    header: "Submitted",
    cell: ({ row }) => {
      // Null only for an UNSUBMITTED profile, which the page's status filter doesn't offer.
      const { submittedAt } = row.original
      return <span className="text-muted-foreground">{submittedAt ? formatDate(submittedAt) : "—"}</span>
    },
  },
  {
    id: "actions",
    header: "Actions",
    cell: ({ row }) => (
      <div className="min-w-37.5 whitespace-nowrap">
        <LawyerVerificationActions lawyer={row.original} />
      </div>
    ),
  },
]

/** The queue's columns for one site: each checks its own registration details. UK has a register
 * check (deferred, so always "check by hand" for now); PH and KR have none. */
export function columnsFor(site: LawyerSite): ColumnDef<AdminLawyerVerificationRow>[] {
  return [lawyerColumn, ...SITE_COLUMNS[site], ...tailColumns]
}
