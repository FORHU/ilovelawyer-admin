"use client"

import { useState } from "react"
import { Loader2, Plus } from "lucide-react"
import { toast } from "sonner"

import { Button } from "@/components/ui/button"
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { type ReasoningEffort, type RoutingMode, useUpdatePersonaRoutingOverrideMutation } from "@/lib/persona-routing/queries"
import type { DashboardTenant } from "@/lib/dashboard-tenant"
import { modelsForPersona, type ApprovedModelPolicy } from "@/lib/persona-routing/model-policy"

/** Personas chat-wonder-v2-api's model_router.py actually calls decide_turn_model for
 * (the_server.py's _legal_model_override/_intake_model_override call sites). Every other
 * persona (stylist, garment, maps, cosmetics, nav, tailor) runs on CHAT_MODEL and ignores
 * routing overrides entirely -- listing them here would let an admin "set" something inert.
 * These are also the only personas the_server.py reads a reasoningEffort override for. */
type ToolPersona = "legal" | "legal_uk" | "legal_kr" | "intake" | "intake_kr"
const REASONING_EFFORT_PERSONAS: readonly string[] = ["legal", "legal_uk", "legal_kr", "intake", "intake_kr"]
const REASONING_EFFORT_OPTIONS: ReasoningEffort[] = ["none", "low", "medium", "high"]

/** Each persona's real tool whitelist, from process_persona's own *_whitelist lists in
 * the_server.py. Scopes the tool-override dropdown so an admin can't pin a model to a tool
 * that persona never actually calls -- the pin would just never fire. */
export const PERSONA_TOOLS: Record<ToolPersona, string[]> = {
  legal_uk: [
    "case_law_search", "judgment_get_header", "judgment_get_index", "judgment_get_paragraph",
    "case_law_grep_judgment", "legislation_search", "legislation_get_toc", "legislation_get_section",
    "get_legal_recommendation_uk", "citations_parse", "citations_resolve", "citations_network",
    "citations_format_oscola", "analyze_document_uk", "parliament_search_hansard",
    "parliament_policy_position_summary", "parliament_find_member", "parliament_member_debates",
    "parliament_member_interests", "parliament_search_petitions", "parliament_get_debate_divisions",
    "parliament_get_debate_contributions", "parliament_lookup_by_column", "bills_search_bills",
    "bills_get_bill", "votes_search_divisions", "votes_get_division", "committees_search_committees",
    "committees_get_committee", "committees_search_evidence", "hmrc_get_vat_rate",
    "hmrc_check_mtd_status", "hmrc_search_guidance", "uk_legal_mcp_list_prompts",
    "uk_legal_mcp_get_prompt", "uk_legal_mcp_list_resources", "uk_legal_mcp_read_resource",
    "get_case_document", "generate_legal_document_uk", "draft_pleading_uk",
  ],
  legal: [
    "search_jurisprudence", "search_republic_acts", "get_case", "get_republic_act",
    "get_case_document", "get_legal_recommendation", "analyze_document", "generate_legal_document",
    "draft_pleading",
  ],
  legal_kr: [
    "search_law", "get_law_text", "get_annexes", "ordinance_radar", "legal_research",
    "legal_analysis", "search_decisions", "get_decision_text", "discover_tools_kr",
    "execute_tool_kr", "get_case_document",
  ],
  intake: ["case_law_search", "judgment_get_header", "legislation_search", "legislation_get_section", "find_lawyer", "mark_case_ready", "create_case"],
  intake_kr: ["search_law", "get_law_text", "search_decisions", "get_decision_text", "mark_case_ready", "create_case"],
}

export function AddOverrideDialog({ tenant, policy, existing, allowed }: { tenant: DashboardTenant; policy?: ApprovedModelPolicy; existing: string[]; allowed: string[] }) {
  const [open, setOpen] = useState(false)
  const [persona, setPersona] = useState("")
  const [routingMode, setRoutingMode] = useState<RoutingMode>("MANUAL")
  const [pinnedModel, setPinnedModel] = useState("")
  const [reasoningEffort, setReasoningEffort] = useState<ReasoningEffort | "unset">("unset")
  const update = useUpdatePersonaRoutingOverrideMutation()

  const availablePersonas = allowed.filter((p) => !existing.includes(p))
  const availableModels = modelsForPersona(tenant, persona, policy)
  const personaError = persona.trim() === "" ? null : existing.includes(persona.trim()) ? "Already has an override — edit it in the table instead." : null
  const pinError = routingMode === "MANUAL" && !availableModels.includes(pinnedModel) ? "Required for MANUAL." : null
  const canSave = persona.trim() !== "" && !personaError && !pinError

  function reset() {
    setPersona("")
    setRoutingMode("MANUAL")
    setPinnedModel("")
    setReasoningEffort("unset")
  }

  function save() {
    if (!canSave) return
    update.mutate(
      {
        persona: persona.trim(),
        fields: {
          routingMode, manualPinnedModel: routingMode === "MANUAL" ? pinnedModel.trim() : null,
          reasoningEffort: reasoningEffort === "unset" ? null : reasoningEffort,
        },
      },
      {
        onSuccess: () => {
          toast.success(`${persona.trim()} is now ${routingMode === "MANUAL" ? `pinned to ${pinnedModel.trim()}` : "on AUTO"}`)
          setOpen(false)
          reset()
        },
        onError: (err) => toast.error((err as Error).message),
      }
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (update.isPending) return
        if (next) reset()
        setOpen(next)
      }}
    >
      <DialogTrigger render={<Button disabled={availablePersonas.length === 0} />}>
        <Plus className="size-3.5" />
        Add persona override
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add persona override</DialogTitle>
          <DialogDescription>
            Pins a persona to one model (MANUAL) or lets chat-wonder&apos;s turn-start race pick (AUTO). chat-wonder-v2-api picks this up on its next
            poll — no deploy needed.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2">
          <Label htmlFor="persona-name" className="font-normal select-text">
            Persona
          </Label>
          <Select
            items={availablePersonas.map((p) => ({ value: p, label: p }))}
            value={persona}
            onValueChange={(v) => {
              const next = v ?? ""
              setPersona(next)
              if (!modelsForPersona(tenant, next, policy).includes(pinnedModel)) setPinnedModel("")
            }}
          >
            <SelectTrigger id="persona-name" aria-invalid={!!personaError}>
              <SelectValue placeholder="Select a persona..." />
            </SelectTrigger>
            <SelectContent>
              {availablePersonas.map((p) => (
                <SelectItem key={p} value={p}>
                  {p}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {personaError && <p className="text-destructive text-xs">{personaError}</p>}
        </div>
        <div className="flex flex-col gap-2">
          <Label className="font-normal select-text">Routing mode</Label>
          <Select
            items={[
              { value: "AUTO", label: "AUTO — let the turn-start race pick" },
              { value: "MANUAL", label: "MANUAL — always use one model" },
            ]}
            value={routingMode}
            onValueChange={(v) => setRoutingMode(v as RoutingMode)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="AUTO">AUTO — let the turn-start race pick</SelectItem>
              <SelectItem value="MANUAL">MANUAL — always use one model</SelectItem>
            </SelectContent>
          </Select>
        </div>
        {routingMode === "MANUAL" && (
          <div className="flex flex-col gap-2">
            <Label htmlFor="pinned-model" className="font-normal select-text">
              Pinned model
            </Label>
            <Select items={availableModels.map((m) => ({ value: m, label: m }))} value={pinnedModel} onValueChange={(v) => setPinnedModel(v ?? "")}>
              <SelectTrigger id="pinned-model" aria-invalid={!!pinError}>
                <SelectValue placeholder="Select a model..." />
              </SelectTrigger>
              <SelectContent>
                {availableModels.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {pinError && <p className="text-destructive text-xs">{pinError}</p>}
          </div>
        )}
        {REASONING_EFFORT_PERSONAS.includes(persona) && (
          <div className="flex flex-col gap-2">
            <Label className="font-normal select-text">Reasoning effort</Label>
            <Select
              items={[{ value: "unset", label: "unset (server default)" }, ...REASONING_EFFORT_OPTIONS.map((o) => ({ value: o, label: o }))]}
              value={reasoningEffort}
              onValueChange={(v) => setReasoningEffort((v as ReasoningEffort | "unset") ?? "unset")}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="unset">unset (server default)</SelectItem>
                {REASONING_EFFORT_OPTIONS.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <DialogFooter>
          <DialogClose render={<Button variant="outline" />}>Cancel</DialogClose>
          <Button onClick={save} disabled={!canSave || update.isPending}>
            {update.isPending && <Loader2 className="size-3.5 animate-spin" />}
            Save
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
