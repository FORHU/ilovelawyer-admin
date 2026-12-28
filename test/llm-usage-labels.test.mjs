import assert from "node:assert/strict"
import test from "node:test"
import { CUSTOM_FEATURE, featureLabel, featurePickerValue, providerLabel } from "../src/lib/llm-usage/labels.ts"

test("names Amazon Bedrock and the other providers, and shows an unknown key as it is", () => {
  assert.equal(providerLabel("BEDROCK"), "Amazon Bedrock")
  assert.equal(providerLabel("OPENAI"), "OpenAI")
  assert.equal(providerLabel("TYPESAFE"), "TypeSafe")
  assert.equal(providerLabel("SOMETHING_NEW"), "SOMETHING_NEW")
  assert.equal(providerLabel(null), "Not recorded")
})

test("names graphify's two features, and leaves other features as their key", () => {
  assert.equal(featureLabel("graphifyEntities"), "Graphify: reading documents")
  assert.equal(featureLabel("graphifyClusters"), "Graphify: naming groups")
  assert.equal(featureLabel("chat"), "chat")
  assert.equal(featureLabel(null), "Not recorded")
})

test("the feature picker follows the typed feature", () => {
  assert.equal(featurePickerValue(""), "")
  assert.equal(featurePickerValue("  "), "")
  assert.equal(featurePickerValue("graphifyEntities"), "graphifyEntities")
  assert.equal(featurePickerValue(" graphifyClusters "), "graphifyClusters")
  assert.equal(featurePickerValue("chat"), CUSTOM_FEATURE)
  assert.equal(featurePickerValue("constructor"), CUSTOM_FEATURE)
})
