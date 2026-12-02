import assert from "node:assert/strict"
import test from "node:test"
import { effectiveOverride, modelsForPersona } from "../src/lib/persona-routing/model-policy.ts"

const saved = {
  persona: "legal_kr", routingMode: "MANUAL", manualPinnedModel: "deepseek-chat",
  toolOverrides: { search_law: "Provider/DeepSeek:reasoner", legal_research: "gpt-6-luna" },
  updatedAt: "2026-12-01T02:00:00Z", updatedById: null,
}

test("KR model and tool pickers offer only allowed models for every persona, including future ones", () => {
  for (const persona of ["legal_kr", "intake_kr", "auto", "other"]) {
    assert.deepEqual(modelsForPersona("KR", persona), ["gpt-5.6-luna", "gpt-6-luna", "gpt-5.6-terra"])
  }
})

test("UK blocks DeepSeek for every persona too, same as KR", () => {
  for (const persona of ["legal_uk", "intake", "auto", "other"]) {
    assert.deepEqual(modelsForPersona("UK", persona), ["gpt-5.6-luna", "gpt-6-luna", "gpt-5.6-terra"])
  }
})

test("'auto' is not special-cased -- PH allows it the same as any other non-KR/UK persona", () => {
  assert.ok(modelsForPersona("PH", "auto").includes("deepseek-chat"))
})

test("modelsForPersona filters to the tenant's real approved-models policy when one is given", () => {
  const policy = { clients: ["gpt-5.6-luna", "deepseek-chat"], lawyers: ["gpt-5.6-luna", "gpt-5.6-terra"] }
  assert.deepEqual(modelsForPersona("PH", "intake", policy), ["gpt-5.6-luna", "deepseek-chat"])
  assert.deepEqual(modelsForPersona("PH", "legal", policy), ["gpt-5.6-luna", "gpt-5.6-terra"])
  // non-intake/non-legal (e.g. "auto") uses the intersection of both audiences.
  assert.deepEqual(modelsForPersona("PH", "auto", policy), ["gpt-5.6-luna"])
  // Without a policy arg (still loading), falls back to the full static list.
  assert.ok(modelsForPersona("PH", "intake").includes("gpt-6-luna"))
})

test("a stale KR manual pin falls back to AUTO and only blocked tools are removed", () => {
  for (const model of ["deepseek-chat", "deepseek-reasoner", " DeepSeek/DeepSeek-R1 ", "gateway/deepseek.v3"]) {
    assert.deepEqual(effectiveOverride("KR", { ...saved, manualPinnedModel: model }), {
      ...saved, routingMode: "AUTO", manualPinnedModel: null, toolOverrides: { legal_research: "gpt-6-luna" },
    })
  }
  assert.equal(saved.toolOverrides.search_law, "Provider/DeepSeek:reasoner")
})

test("a permitted manual pin survives cleanup, including on a new KR persona", () => {
  const row = { ...saved, persona: "other", manualPinnedModel: "gpt-6-luna" }
  assert.deepEqual(effectiveOverride("KR", row), { ...row, toolOverrides: { legal_research: "gpt-6-luna" } })
})

test("PH retains its legal models (not blocked like KR/UK)", () => {
  const row = { ...saved, persona: "legal" }
  assert.deepEqual(effectiveOverride("PH", row), row)
  assert.ok(modelsForPersona("PH", "legal").includes("deepseek-chat"))
})

test("UK's existing DeepSeek pin/tools are cleaned up the same way KR's are", () => {
  const row = { ...saved, persona: "legal_uk" }
  assert.deepEqual(effectiveOverride("UK", row), {
    ...row, routingMode: "AUTO", manualPinnedModel: null, toolOverrides: { legal_research: "gpt-6-luna" },
  })
  assert.ok(!modelsForPersona("UK", "legal_uk").includes("deepseek-chat"))
})
