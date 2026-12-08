const assert = require('node:assert/strict')
const { test } = require('node:test')
const admin = require('firebase-admin')

admin.initializeApp({ projectId: 'demo-crm-tests' })
const db = admin.firestore()
const { createLeadFunction, listLeadsFunction, updateLeadFunction } = require('../lib/crmFunction')

function setup(t, role = 'agent') {
  const documents = new Map([
    ['companies/company-a/leads/own', { name: 'Lead propio', status: 'new' }],
    ['companies/company-a/leads/legacy', { name: 'Lead anterior', status: 'archived' }],
    ['companies/company-b/leads/foreign', { name: 'Lead ajeno', status: 'new' }],
  ])

  function collection(path) {
    return {
      doc(id = 'created') {
        const documentPath = `${path}/${id}`
        return {
          id,
          collection: (name) => collection(`${documentPath}/${name}`),
          get: async () => ({ exists: true, data: () => ({ companyId: 'company-a', role }) }),
          set: async (data) => documents.set(documentPath, data),
          update: async (data) => {
            if (!documents.has(documentPath)) throw Object.assign(new Error('Missing document'), { code: 5 })
            documents.set(documentPath, { ...documents.get(documentPath), ...data })
          },
        }
      },
      orderBy() { return this },
      limit() { return this },
      async get() {
        return {
          docs: Array.from(documents)
            .filter(([key]) => key.startsWith(`${path}/`))
            .map(([key, data]) => ({ id: key.split('/').pop(), data: () => data })),
        }
      },
    }
  }

  t.mock.method(db, 'collection', collection)
  t.mock.method(admin.auth(), 'verifyIdToken', async () => ({ uid: 'user-a' }))

  async function request(handler, body) {
    const response = {
      setHeader() {},
      status(code) { this.statusCode = code; return this },
      json(value) { this.body = value; return this },
    }
    await handler({ headers: { authorization: 'Bearer test-token' }, method: 'POST', body }, response)
    return response
  }

  return { documents, request }
}

test('updates each supported status and returns the persisted value on listing', async (t) => {
  const { request } = setup(t)
  for (const status of ['contacted', 'qualified', 'won', 'lost', 'new']) {
    const response = await request(updateLeadFunction, { leadId: 'own', status })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.body, { id: 'own' })
    const list = await request(listLeadsFunction, {})
    assert.equal(list.statusCode, 200)
    assert.equal(list.body.find(({ id }) => id === 'own').status, status)
    assert.equal(list.body.find(({ id }) => id === 'own').name, 'Lead propio')
    assert.ok(list.body.find(({ id }) => id === 'own').updatedAt)
    assert.equal(list.body.some(({ id }) => id === 'foreign'), false)
  }
})

test('rejects unsupported, malformed and nested statuses before writing', async (t) => {
  const { request, documents } = setup(t)
  for (const fields of [
    { status: 'negotiation' }, { status: '' }, { status: null },
    { status: 1 }, { status: { value: 'won' } }, { 'status.value': 'won' },
  ]) {
    const response = await request(updateLeadFunction, { leadId: 'own', ...fields })
    assert.equal(response.statusCode, 400)
  }
  assert.deepEqual(documents.get('companies/company-a/leads/own'), { name: 'Lead propio', status: 'new' })
})

test('rejects updates targeting another company by payload, ID or path', async (t) => {
  const { request, documents } = setup(t)
  for (const [body, code] of [
    [{ companyId: 'company-b', leadId: 'foreign' }, 403],
    [{ leadId: 'foreign' }, 404],
    [{ leadId: 'parent/leads/foreign' }, 400],
  ]) {
    const response = await request(updateLeadFunction, { ...body, status: 'lost' })
    assert.equal(response.statusCode, code)
  }
  assert.equal(documents.get('companies/company-b/leads/foreign').status, 'new')
})

test('preserves CRM permissions', async (t) => {
  const { request } = setup(t, 'viewer')
  const response = await request(updateLeadFunction, { leadId: 'own', status: 'won' })
  assert.equal(response.statusCode, 403)
})

test('retains the creation default and allows contact edits on legacy leads', async (t) => {
  const { request, documents } = setup(t)
  const created = await request(createLeadFunction, { lead: { name: 'Nuevo lead' } })
  assert.equal(created.statusCode, 200)
  assert.equal(documents.get('companies/company-a/leads/created').status, 'new')

  const updated = await request(updateLeadFunction, { leadId: 'legacy', email: 'lead@example.test' })
  assert.equal(updated.statusCode, 200)
  const legacy = documents.get('companies/company-a/leads/legacy')
  assert.equal(legacy.email, 'lead@example.test')
  assert.equal(legacy.status, 'archived')
})
