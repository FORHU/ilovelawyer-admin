import assert from "node:assert/strict"
import test from "node:test"
import { mcleDisplay } from "../src/lib/lawyers/mcle.ts"

const ph = (mclePeriod, mcleNumber, mcleComplianceNo) => ({ mclePeriod, mcleNumber, mcleComplianceNo })

test("shows the combined number the API sends", () => {
  assert.deepEqual(mcleDisplay(ph("VII", "0012345", "VII-0012345")), { text: "VII-0012345", needsCheck: false })
  assert.deepEqual(mcleDisplay(ph(null, "0012345", "0012345")), { text: "0012345", needsCheck: false })
})

test("keeps a period that has no number, and shows nothing when neither was given", () => {
  assert.deepEqual(mcleDisplay(ph("VII", null, null)), { text: "Period VII", needsCheck: false })
  assert.deepEqual(mcleDisplay(ph(null, null, null)), { text: null, needsCheck: false })
})

test("flags a stored number that isn't up to 10 digits", () => {
  // The saved period is shown too: it may be what's wrong.
  assert.deepEqual(mcleDisplay(ph("VIII", "VII-0001", "VII-0001")), { text: "VII-0001 · period VIII", needsCheck: true })
  assert.equal(mcleDisplay(ph(null, "000000000000000000000000", "000000000000000000000000")).needsCheck, true)
})
