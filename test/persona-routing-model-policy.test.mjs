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

test("PH and UK retain their legal models and existing auto policy", () => {
  for (const [site, persona] of [["PH", "legal"], ["UK", "legal_uk"]]) {
    const row = { ...saved, persona }
    assert.deepEqual(effectiveOverride(site, row), row)
    assert.ok(modelsForPersona(site, persona).includes("deepseek-chat"))
    assert.ok(!modelsForPersona(site, "auto").includes("deepseek-chat"))
  }
})
