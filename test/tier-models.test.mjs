import assert from "node:assert/strict"
import test from "node:test"
import { tierModelSampleCost } from "../src/lib/settings/tier-models.ts"

const prices = [{ model: "fixture-model", inputUsdPerMillion: 0.5, outputUsdPerMillion: 3 }]

test("sample comparison uses the selected tenant's input and output rates", () => {
  assert.equal(tierModelSampleCost("fixture-model", prices), "$0.008")
  assert.equal(tierModelSampleCost("fixture-model", [{ ...prices[0], outputUsdPerMillion: 8 }]), "$0.013")
})

test("inherited and obsolete routing values have no fixed price estimate", () => {
  assert.equal(tierModelSampleCost(null, prices), "varies with tenant routing")
  assert.equal(tierModelSampleCost("obsolete-model", prices), "rate unavailable")
})
