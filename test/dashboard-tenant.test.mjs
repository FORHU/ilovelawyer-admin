import assert from "node:assert/strict"
import test from "node:test"
import { TENANTS, legacyTenant, modulePath, switchTenantHref, tenantApiPath, tenantFromPath, tenantHref } from "../src/lib/dashboard-tenant.ts"

for (const tenant of TENANTS) {
  const slug = tenant.toLowerCase()
  test(`${tenant} scopes navigation, tab paths and requests`, () => {
    assert.equal(tenantFromPath(`/dashboard/${slug}/users`), tenant)
    assert.equal(legacyTenant(`/dashboard/lawyers/${slug}/approved`), tenant)
    assert.equal(tenantHref("/dashboard/lawyers/uk/approved?status=a#results", tenant), `/dashboard/${slug}/lawyers/approved?status=a#results`)
    assert.equal(modulePath(`/dashboard/${slug}/practice-areas/case-types`), `/dashboard/practice-areas/${slug}/case-types`)
    assert.equal(tenantApiPath("/api/admin/users?limit=20", `/dashboard/${slug}/users`), `/api/admin/tenants/${tenant}/users?limit=20`)
    assert.equal(switchTenantHref("/dashboard/ph/support/tickets/sample", tenant), `/dashboard/${slug}/support/tickets`)
    assert.equal(switchTenantHref("/dashboard/ph/billing/clients/sample", tenant), `/dashboard/${slug}/billing`)
    assert.equal(switchTenantHref("/dashboard/ph/lawyer-exits/wallets", tenant), `/dashboard/${slug}/lawyer-exits/wallets`)
  })
}

test("unauthenticated and unscoped links cannot fetch module data", () => {
  assert.throws(() => tenantApiPath("/api/admin/billing", "/dashboard/users"))
  assert.equal(tenantApiPath("/api/users/me", "/dashboard/users"), "/api/users/me")
  assert.equal(tenantFromPath("/dashboard/de/users"), null)
  assert.equal(tenantHref("#step-test", "PH"), "#step-test")
})
