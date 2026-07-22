const assert = require('node:assert/strict')
const { test } = require('node:test')
const { assertCompatibleFixture, assertLocalEmulator, fixtureDocuments } = require('../../scripts/bootstrap-local-pilot')

test('local bootstrap accepts only localhost emulator and demo project', () => {
  assert.doesNotThrow(() => assertLocalEmulator('demo-whatsapp-pilot', '127.0.0.1:8080'))
  assert.throws(() => assertLocalEmulator('aut-whatsapp-staging', '127.0.0.1:8080'))
  assert.throws(() => assertLocalEmulator('demo-whatsapp-pilot', 'firestore.googleapis.com:443'))
})

test('local fixture is disabled and contains no WhatsApp identifiers or credentials', () => {
  const fixture = fixtureDocuments()
  assert.equal(fixture.pilot.pilotEnabled, false)
  assert.equal(fixture.pilot.outboundEnabled, false)
  assert.equal(fixture.company.integrations.whatsapp.enabled, false)
  assert.equal(JSON.stringify(fixture).match(/accessToken|phoneNumberId|wabaId|secret/i), null)
})

test('local bootstrap is idempotent for compatible fixture documents', () => {
  const fixture = fixtureDocuments()
  assert.doesNotThrow(() => assertCompatibleFixture(fixture.company, fixture.company, 'company'))
  assert.doesNotThrow(() => assertCompatibleFixture(fixture.user, fixture.user, 'user'))
  assert.throws(() => assertCompatibleFixture({ ...fixture.user, companyId: 'another-company' }, fixture.user, 'user'))
  assert.throws(() => assertCompatibleFixture({ name: 'real-company' }, fixture.company, 'company'))
})
