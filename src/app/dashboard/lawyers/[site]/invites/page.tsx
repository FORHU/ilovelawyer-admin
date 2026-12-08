"use client"

import { useParams } from "next/navigation"

import { LawyerInvitesPage } from "@/components/lawyers/lawyer-invites-table"
import type { LawyerSite } from "@/lib/lawyers/queries"

/** /dashboard/lawyers/[site]/invites: the site's lawyer invitations. The layout has checked the site. */
export default function LawyersInvitesPage() {
  const site = useParams<{ site: string }>().site.toUpperCase() as LawyerSite
  // Keyed so switching site starts on page 1 with no dialog open.
  return <LawyerInvitesPage key={site} site={site} />
}
