import * as admin from 'firebase-admin'
import { getCallerContext, HttpError, sendHttpError, type Role } from './auth'
import { handleCors, regionalFunctions } from './firebaseRuntime'

const STAFF = ['owner', 'admin', 'manager', 'agent'] as const
const MANAGERS = ['owner', 'admin', 'manager'] as const
const operations = {
  list: { roles: STAFF, fields: ['limit', 'cursor'] },
  history: { roles: STAFF, fields: ['threadId', 'limit', 'cursor'] },
  contacts: { roles: STAFF, fields: ['kind', 'limit', 'cursor'] },
  agents: { roles: MANAGERS, fields: ['limit', 'cursor'] },
  contact: { roles: STAFF, fields: ['threadId'] },
  addInternalMessage: { roles: STAFF, fields: ['threadId', 'requestId', 'text'] },
  create: { roles: STAFF, fields: ['kind', 'contactId'] },
  setStatus: { roles: STAFF, fields: ['threadId', 'status'] },
  assign: { roles: MANAGERS, fields: ['threadId', 'agentId'] },
} satisfies Record<string, { roles: readonly Role[]; fields: string[] }>

const statuses = ['open', 'pending', 'closed']
const text = (value: unknown) => typeof value === 'string' ? value : null

function identifier(value: unknown, field: string, dotted = false): string {
  const pattern = dotted ? /^[A-Za-z0-9_+.=\-]{1,512}$/ : /^[A-Za-z0-9_-]{1,128}$/
  if (typeof value !== 'string' || !pattern.test(value) || /^__.*__$/.test(value) || value === '.' || value === '..') {
    throw new HttpError(400, `Invalid ${field}`)
  }
  return value
}

function contactKind(value: unknown) {
  if (value !== 'clients' && value !== 'leads') throw new HttpError(400, 'Invalid contact kind')
  return value
}

async function page(
  collection: FirebaseFirestore.CollectionReference,
  body: Record<string, unknown>,
  sort?: 'lastUpdated' | 'createdAt',
) {
  const size = body.limit === undefined ? 25 : body.limit
  if (typeof size !== 'number' || !Number.isInteger(size) || size < 1 || size > 50) {
    throw new HttpError(400, 'Invalid limit')
  }
  let query = sort
    ? collection.orderBy(sort, 'desc').orderBy(admin.firestore.FieldPath.documentId(), 'desc')
    : collection.orderBy(admin.firestore.FieldPath.documentId())
  if (body.cursor !== undefined) {
    const id = identifier(body.cursor, 'cursor', Boolean(sort))
    const cursor = await collection.doc(id).get()
    if (!cursor.exists || (sort && cursor.get(sort) === undefined)) throw new HttpError(400, 'Invalid cursor')
    query = query.startAfter(cursor)
  }
  const { docs } = await query.limit(size + 1).get()
  return { docs: docs.slice(0, size), nextCursor: docs.length > size ? docs[size - 1].id : null }
}

function timestamp(value: unknown) {
  return value instanceof admin.firestore.Timestamp ? value.toDate().toISOString() : null
}

function threadSummary(document: FirebaseFirestore.DocumentSnapshot) {
  const data = document.data() ?? {}
  return {
    id: document.id,
    kind: data.kind === 'internal' ? 'internal' : 'whatsapp',
    contactName: text(data.contactName),
    lastText: text(data.lastText),
    lastDirection: text(data.lastDirection),
    lastUpdated: timestamp(data.lastUpdated),
    status: statuses.includes(data.status) ? data.status : 'open',
    agentId: text(data.agentId),
  }
}

function messageSummary(document: FirebaseFirestore.QueryDocumentSnapshot) {
  const data = document.data()
  const status = text(data.status)
  const kind = data.kind === 'internal' || data.kind === 'simulated' ? data.kind
    : data.providerMessageId ? 'whatsapp' : 'unconfirmed'
  return {
    id: document.id,
    kind,
    direction: data.direction === 'outbound' ? 'outbound' : 'inbound',
    text: text(data.text),
    status: kind === 'unconfirmed' ? null : status,
    createdAt: timestamp(data.createdAt),
  }
}

function linkedContact(company: FirebaseFirestore.DocumentReference, thread: FirebaseFirestore.DocumentSnapshot) {
  const kind = thread.get('contactKind')
  const id = thread.get('contactId')
  if (thread.get('kind') !== 'internal' || (kind !== 'clients' && kind !== 'leads') || typeof id !== 'string') {
    return null
  }
  return company.collection(kind).doc(identifier(id, 'contactId'))
}

function internalMessageInput(body: Record<string, unknown>) {
  const requestId = body.requestId
  if (typeof requestId !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(requestId)) {
    throw new HttpError(400, 'Invalid requestId')
  }
  if (typeof body.text !== 'string' || body.text.length > 2000 ||
    !body.text.trim() || /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/.test(body.text)) {
    throw new HttpError(400, 'Invalid message text')
  }
  return { requestId, messageText: body.text.trim() }
}

export async function handleManageConversations(req: any, res: any): Promise<void> {
  if (handleCors(req, res)) return
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS')
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  try {
    const body = req.body as Record<string, unknown> | undefined
    const action = body?.action as keyof typeof operations
    if (!body || typeof action !== 'string' || !Object.prototype.hasOwnProperty.call(operations, action)) {
      throw new HttpError(400, 'Invalid conversation action')
    }
    const { roles, fields } = operations[action]
    const caller = await getCallerContext(req, roles)
    if (Object.keys(body).some((key) => key !== 'action' && key !== 'companyId' && !fields.includes(key))) {
      throw new HttpError(400, 'Unsupported conversation field')
    }

    const db = admin.firestore()
    const company = db.collection('companies').doc(identifier(caller.companyId, 'companyId'))
    const threads = company.collection('whatsappThreads')
    if (action === 'list') {
      const { docs, nextCursor } = await page(threads, body, 'lastUpdated')
      res.json({ items: docs.map(threadSummary), nextCursor })
      return
    }

    if (action === 'contacts' || action === 'agents') {
      const collection = company.collection(action === 'contacts' ? contactKind(body.kind) : 'agents')
      const { docs, nextCursor } = await page(collection, body)
      res.json({ items: docs.map((doc) => ({ id: doc.id, name: text(doc.get('name')) })), nextCursor })
      return
    }

    if (action === 'create') {
      const kind = contactKind(body.kind)
      const contactId = identifier(body.contactId, 'contactId')
      const contact = company.collection(kind).doc(contactId)
      const thread = threads.doc(`internal_${kind}_${contactId}`)
      const created = await db.runTransaction(async (tx) => {
        const [contactDoc, existing] = await tx.getAll(contact, thread)
        if (!contactDoc.exists) throw new HttpError(404, 'Contact not found')
        if (existing.exists) {
          if (existing.get('kind') !== 'internal' || existing.get('contactKind') !== kind || existing.get('contactId') !== contactId) {
            throw new HttpError(409, 'Conversation identifier already in use')
          }
          return false
        }
        tx.create(thread, {
          threadId: thread.id,
          kind: 'internal',
          contactKind: kind,
          contactId,
          contactName: text(contactDoc.get('name')),
          status: 'open',
          lastUpdated: admin.firestore.FieldValue.serverTimestamp(),
        })
        return true
      })
      res.status(created ? 201 : 200).json({ id: thread.id, created, conversation: threadSummary(await thread.get()) })
      return
    }

    const thread = threads.doc(identifier(body.threadId, 'threadId', true))
    if (action === 'history') {
      if (!(await thread.get()).exists) throw new HttpError(404, 'Conversation not found')
      const { docs, nextCursor } = await page(thread.collection('messages'), body, 'createdAt')
      res.json({ items: docs.map(messageSummary), nextCursor })
      return
    }

    if (action === 'contact') {
      const current = await thread.get()
      if (!current.exists) throw new HttpError(404, 'Conversation not found')
      const reference = linkedContact(company, current)
      const contact = await reference?.get()
      res.json({
        contact: contact?.exists ? {
          kind: contact.ref.parent.id,
          name: text(contact.get('name')),
          phone: text(contact.get('phone')),
          email: text(contact.get('email')),
        } : null,
        phone: current.get('kind') !== 'internal' && /^\+?[1-9]\d{6,14}$/.test(thread.id)
          ? `+${thread.id.replace(/^\+/, '')}` : null,
      })
      return
    }

    if (action === 'addInternalMessage') {
      const { requestId, messageText } = internalMessageInput(body)
      const message = thread.collection('messages').doc(`internal_${requestId}`)
      const created = await db.runTransaction(async (tx) => {
        const [current, existing] = await tx.getAll(thread, message)
        if (!current.exists) throw new HttpError(404, 'Conversation not found')
        if (current.get('kind') !== 'internal') throw new HttpError(409, 'Internal conversation required')
        if (existing.exists) {
          if (existing.get('kind') !== 'internal' || existing.get('actorUid') !== caller.uid || existing.get('text') !== messageText) {
            throw new HttpError(409, 'Request identifier already in use')
          }
          return false
        }
        const contact = linkedContact(company, current)
        if (!contact || !(await tx.get(contact)).exists) throw new HttpError(404, 'Contact not found')
        const createdAt = admin.firestore.FieldValue.serverTimestamp()
        tx.create(message, {
          kind: 'internal',
          direction: 'outbound',
          status: 'recorded',
          text: messageText,
          actorUid: caller.uid,
          createdAt,
        })
        tx.update(thread, { lastText: messageText, lastDirection: 'outbound', lastUpdated: createdAt })
        return true
      })
      res.status(created ? 201 : 200).json({ id: message.id, created })
      return
    }

    const update: Record<string, unknown> = {}
    let agent: FirebaseFirestore.DocumentReference | undefined
    if (action === 'setStatus') {
      if (typeof body.status !== 'string' || !statuses.includes(body.status)) throw new HttpError(400, 'Invalid status')
      update.status = body.status
    } else {
      const agentId = identifier(body.agentId, 'agentId')
      agent = company.collection('agents').doc(agentId)
      update.agentId = agentId
    }

    await db.runTransaction(async (tx) => {
      if (!(await tx.get(thread)).exists) throw new HttpError(404, 'Conversation not found')
      if (agent && !(await tx.get(agent)).exists) throw new HttpError(404, 'Agent not found')
      tx.update(thread, update)
    })
    res.json({ id: thread.id, ...update })
  } catch (error) {
    sendHttpError(res, error, 'manageConversations')
  }
}

export const manageConversations = regionalFunctions.https.onRequest(handleManageConversations)
