const assert = require('node:assert/strict')
const { randomUUID } = require('node:crypto')
const { test } = require('node:test')
const admin = require('firebase-admin')
const { handleManageConversations } = require('../lib/conversationFunction')

admin.initializeApp({ projectId: 'demo-whatsapp-conversations' })
const { recordIncomingWhatsAppMessage, recordWhatsAppStatus } = require('../lib/whatsapp')

async function request(body, { token, method = 'POST', origin } = {}) {
  const result = { status: 200, headers: {} }
  const headers = {}
  if (origin) headers.origin = origin
  if (token) headers.authorization = `Bearer ${token}`
  const res = {
    setHeader(key, value) { result.headers[key] = value },
    status(code) { result.status = code; return this },
    json(value) { result.body = value },
    send(value) { result.body = value },
  }
  await handleManageConversations({ method, headers, body }, res)
  return result
}

test('CORS production and develop, OPTIONS without auth, POST auth and method enforcement', async () => {
  for (const origin of [
    'https://whatsapp-automation-steel.vercel.app',
    'https://whatsapp-automation-git-develop-jessus-arroyos-projects.vercel.app',
  ]) {
    const preflight = await request(undefined, { method: 'OPTIONS', origin })
    assert.equal(preflight.status, 204)
    assert.equal(preflight.headers['Access-Control-Allow-Origin'], origin)
    assert.equal(preflight.headers['Access-Control-Allow-Headers'], 'Authorization, Content-Type')
    const post = await request({ action: 'list' }, { origin })
    assert.equal(post.status, 401)
    assert.equal(post.headers['Access-Control-Allow-Origin'], origin)
  }
  assert.equal((await request(undefined, { method: 'OPTIONS', origin: 'https://external.invalid' })).status, 403)
  assert.equal((await request({}, { method: 'GET' })).status, 405)
})

const local = ['FIRESTORE_EMULATOR_HOST', 'FIREBASE_AUTH_EMULATOR_HOST'].every((name) =>
  /^(127\.0\.0\.1|localhost):\d+$/.test(process.env[name] || ''))

test('conversation runtime persists data and isolates tenants using Firebase Auth and Firestore', {
  skip: local ? false : 'requires local Auth and Firestore emulators',
}, async (t) => {
  const db = admin.firestore()
  const auth = admin.auth()
  const run = Date.now()
  const companyId = `a-${run}`
  const foreignId = `b-${run}`
  const company = db.collection('companies').doc(companyId)
  const foreign = db.collection('companies').doc(foreignId)
  async function login(role, tenant = companyId) {
    const uid = `${role}-${tenant}`
    const email = `${uid}@example.test`
    const password = 'local-test-password'
    await auth.createUser({ uid, email, password })
    await db.collection('users').doc(uid).set({ companyId: tenant, role })
    const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=fake`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, returnSecureToken: true }),
    })
    assert.equal(response.status, 200)
    return (await response.json()).idToken
  }

  const [owner, agent, viewer, other] = await Promise.all([
    login('owner'), login('agent'), login('viewer'), login('owner', foreignId),
  ])
  const rejectOutbound = () => { throw new Error('Unexpected outbound HTTP request') }
  const providerPost = t.mock.method(require('axios'), 'post', rejectOutbound)
  const outboundFetch = t.mock.method(globalThis, 'fetch', rejectOutbound)
  const call = (action, data = {}, token = owner) => request({ action, ...data }, { token })
  const seed = [
    [company, 'clients', 'client', 'Cliente A'],
    [company, 'leads', 'lead', 'Contacto A'],
    [company, 'agents', 'agent', 'Agente A'],
    [foreign, 'clients', 'foreign', 'Cliente B'],
    [foreign, 'agents', 'foreign', 'Agente B'],
  ]
  await Promise.all(seed.map(([tenant, kind, id, name]) => tenant.collection(kind).doc(id).set({ name })))

  assert.equal((await call('list', {}, 'invalid-token')).status, 401)
  assert.equal((await call('list', {}, viewer)).status, 403)
  assert.equal((await call('list', { companyId }, other)).status, 403)
  assert.equal((await call('create', { kind: 'clients', contactId: 'foreign' })).status, 404)
  assert.equal((await call('create', { kind: 'clients', contactId: '../client' })).status, 400)
  assert.equal((await call('create', { kind: 'accounts', contactId: 'client' })).status, 400)
  assert.equal((await call('list', { limit: 51 })).status, 400)
  assert.equal((await call('list', { cursor: 'unknown' })).status, 400)
  assert.equal((await call('list', { send: true })).status, 400)
  assert.equal((await call('send', { text: 'never sent' })).status, 400)
  assert.equal((await call('agents', {}, agent)).status, 403)
  assert.equal((await call('agents')).body.items[0].id, 'agent')
  assert.equal((await call('contacts', { kind: 'clients' }, agent)).body.items[0].id, 'client')

  const create = { kind: 'clients', contactId: 'client' }
  const concurrent = await Promise.all([call('create', create, agent), call('create', create)])
  assert.deepEqual(concurrent.map((r) => r.status).sort(), [200, 201])
  const threadId = concurrent[0].body.id
  assert.ok(concurrent.every((r) => r.body.id === threadId))
  assert.equal(concurrent[0].body.conversation.kind, 'internal')
  assert.equal((await call('create', { kind: 'leads', contactId: 'lead' })).status, 201)
  assert.equal((await call('history', { threadId })).body.items.length, 0)
  assert.equal((await call('history', { threadId }, other)).status, 404)
  assert.equal((await call('setStatus', { threadId, status: 'pending' }, other)).status, 404)
  assert.equal((await call('setStatus', { threadId, status: 'sent' })).status, 400)
  assert.equal((await call('setStatus', { threadId, status: 'pending' }, agent)).status, 200)
  assert.equal((await call('setStatus', { threadId, status: 'closed' })).status, 200)
  assert.equal((await call('assign', { threadId, agentId: 'agent' }, agent)).status, 403)
  assert.equal((await call('assign', { threadId, agentId: 'foreign' })).status, 404)
  assert.equal((await call('assign', { threadId, agentId: 'agent' })).status, 200)
  const saved = await company.collection('whatsappThreads').doc(threadId).get()
  assert.equal(saved.get('status'), 'closed')
  assert.equal(saved.get('agentId'), 'agent')
  assert.equal(saved.get('contactId'), 'client')
  assert.equal((await call('list', {}, other)).body.items.length, 0)

  await company.collection('clients').doc('client').update({ phone: '+34900000000', email: 'cliente@example.test' })
  assert.deepEqual((await call('contact', { threadId }, agent)).body.contact, {
    kind: 'clients', name: 'Cliente A', phone: '+34900000000', email: 'cliente@example.test',
  })
  assert.equal((await call('contact', { threadId }, other)).status, 404)
  const internal = { threadId, requestId: randomUUID(), text: ' Prueba interna\nSegunda línea ' }
  assert.equal((await request({ action: 'addInternalMessage', ...internal })).status, 401)
  assert.equal((await call('addInternalMessage', internal, viewer)).status, 403)
  assert.equal((await call('addInternalMessage', internal, other)).status, 404)
  for (const invalid of [' ', 'x'.repeat(2001), '\u0000texto', 1]) {
    assert.equal((await call('addInternalMessage', { ...internal, text: invalid })).status, 400)
  }
  assert.equal((await call('addInternalMessage', { ...internal, requestId: '../invalid' })).status, 400)
  assert.equal((await call('addInternalMessage', { ...internal, status: 'sent' })).status, 400)
  const writes = await Promise.all([
    call('addInternalMessage', internal, agent),
    call('addInternalMessage', internal, agent),
  ])
  assert.deepEqual(writes.map((reply) => reply.status).sort(), [200, 201])
  assert.equal(writes[0].body.id, writes[1].body.id)
  assert.equal((await call('addInternalMessage', { ...internal, text: 'Texto distinto' }, agent)).status, 409)
  assert.equal((await call('addInternalMessage', internal, owner)).status, 409)
  const rows = (await call('history', { threadId })).body.items
  assert.equal(rows.length, 1)
  assert.deepEqual({ ...rows[0], createdAt: Boolean(rows[0].createdAt) }, {
    id: writes[0].body.id, kind: 'internal', direction: 'outbound',
    status: 'recorded', text: internal.text.trim(), createdAt: true,
  })
  const updated = await saved.ref.get()
  assert.equal(updated.get('lastText'), internal.text.trim())
  assert.equal(updated.get('lastDirection'), 'outbound')
  assert.equal(updated.get('status'), 'closed')
  assert.equal(updated.get('agentId'), 'agent')
  await company.collection('clients').doc('client').delete()
  assert.equal((await call('addInternalMessage', { ...internal, requestId: randomUUID() }, agent)).status, 404)
  assert.equal((await call('addInternalMessage', internal, agent)).status, 200)

  const legacyId = '34000000000'
  const legacy = company.collection('whatsappThreads').doc(legacyId)
  await recordIncomingWhatsAppMessage(companyId, 'test-phone', {
    id: 'wamid.test=',
    from: legacyId,
    type: 'text',
    text: { body: 'Mensaje real de prueba' },
  })
  assert.equal((await call('addInternalMessage', { ...internal, threadId: legacyId })).status, 409)
  assert.equal((await call('contact', { threadId: legacyId })).body.phone, '+34000000000')
  const unconfirmed = legacy.collection('messages').doc('local-attempt')
  await unconfirmed.set({ direction: 'outbound', status: 'sent', createdAt: admin.firestore.Timestamp.now() })
  const newest = (await call('history', { threadId: legacyId, limit: 1 })).body
  assert.equal(newest.items[0].kind, 'unconfirmed')
  assert.equal(newest.items[0].status, null)
  const older = (await call('history', { threadId: legacyId, limit: 1, cursor: newest.nextCursor })).body
  assert.equal(older.items[0].kind, 'whatsapp')
  assert.equal(older.items[0].text, 'Mensaje real de prueba')
  assert.equal(older.nextCursor, null)
  assert.equal((await call('setStatus', { threadId: legacyId, status: 'pending' })).status, 200)
  await recordIncomingWhatsAppMessage(companyId, 'test-phone', { id: 'wamid.second=', from: legacyId, type: 'text', text: { body: 'Otro mensaje' } })
  await recordWhatsAppStatus(companyId, legacyId, { id: 'receipt-only', status: 'delivered' })
  assert.equal((await legacy.get()).get('status'), 'pending')
  assert.equal((await call('history', { threadId: legacyId })).body.items.length, 3)

  const first = (await call('list', { limit: 1 })).body
  const rest = (await call('list', { limit: 2, cursor: first.nextCursor })).body
  assert.equal(first.items[0].id, legacyId)
  assert.equal(rest.items.length, 2)
  assert.equal(rest.nextCursor, null)
  assert.ok(rest.items.some((row) => row.id === threadId && row.agentId === 'agent'))
  await db.collection('users').doc(`agent-${companyId}`).update({ companyId: foreignId })
  assert.equal((await call('list', { companyId }, agent)).status, 403)
  assert.equal((await call('list', { companyId: foreignId }, agent)).body.items.length, 0)
  assert.equal(providerPost.mock.callCount(), 0)
  assert.equal(outboundFetch.mock.callCount(), 0)
})
