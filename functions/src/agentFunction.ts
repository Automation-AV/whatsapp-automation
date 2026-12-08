import * as admin from 'firebase-admin'
import { getCallerContext, HttpError, sendHttpError, type CallerContext } from './auth'
import { handleCors, regionalFunctions } from './firebaseRuntime'

const READ_ROLES = ['owner', 'admin', 'manager', 'agent'] as const
const WRITE_ROLES = ['owner', 'admin', 'manager'] as const
const AGENT_TYPES = ['recepcionista', 'vendedor', 'soporte', 'administrativo', 'inmobiliaria', 'hotel', 'ciberseguridad'] as const
const AGENT_FIELDS = ['name', 'type', 'description', 'personality', 'instructions', 'enabled', 'tools'] as const

type AgentField = typeof AGENT_FIELDS[number]
type AgentType = typeof AGENT_TYPES[number]

interface AgentCollection {
  doc(id?: string): AgentDocument
  get(): Promise<{ docs: Array<{ id: string; data(): Record<string, unknown> }> }>
}

interface AgentDocument {
  create(data: Record<string, unknown>): Promise<unknown>
  update(data: Record<string, unknown>): Promise<unknown>
  delete(): Promise<unknown>
}

interface AgentHandlerDependencies {
  resolveCaller?: (req: any, roles: readonly (typeof READ_ROLES[number] | typeof WRITE_ROLES[number])[]) => Promise<CallerContext>
  getCollection?: (companyId: string) => AgentCollection
  serverTimestamp?: () => unknown
}

function requireAgentId(value: unknown): string {
  if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(value)) {
    throw new HttpError(400, 'Invalid agentId')
  }
  return value
}

function validateAgent(value: unknown, partial: boolean): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new HttpError(400, 'Invalid agent')
  }

  const input = value as Record<string, unknown>
  const unknownField = Object.keys(input).find((key) => !AGENT_FIELDS.includes(key as AgentField))
  if (unknownField) throw new HttpError(400, `Unsupported agent field: ${unknownField}`)
  if (!partial && AGENT_FIELDS.some((field) => !(field in input))) throw new HttpError(400, 'Incomplete agent')
  if (partial && Object.keys(input).length === 0) throw new HttpError(400, 'Agent update is empty')

  if ('name' in input && (typeof input.name !== 'string' || input.name.trim().length === 0 || input.name.length > 120)) throw new HttpError(400, 'Invalid agent name')
  if ('type' in input && (typeof input.type !== 'string' || !AGENT_TYPES.includes(input.type as AgentType))) throw new HttpError(400, 'Invalid agent type')
  for (const field of ['description', 'personality', 'instructions'] as const) {
    if (field in input && (typeof input[field] !== 'string' || input[field].length > 4000)) throw new HttpError(400, `Invalid agent ${field}`)
  }
  if ('enabled' in input && typeof input.enabled !== 'boolean') throw new HttpError(400, 'Invalid agent enabled flag')
  if ('tools' in input && (!Array.isArray(input.tools) || input.tools.length > 20 || input.tools.some((tool) => typeof tool !== 'string' || tool.length === 0 || tool.length > 64))) throw new HttpError(400, 'Invalid agent tools')

  return Object.fromEntries(Object.entries(input).filter(([key]) => AGENT_FIELDS.includes(key as AgentField)))
}

export async function handleManageAgents(req: any, res: any, dependencies: AgentHandlerDependencies = {}): Promise<void> {
  if (handleCors(req, res)) return

  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST, OPTIONS')
    res.status(405).json({ error: 'Method not allowed' })
    return
  }

  try {
    const action = req.body?.action
    if (!['list', 'create', 'update', 'delete'].includes(action)) throw new HttpError(400, 'Invalid agent action')

    const roles = action === 'list' ? READ_ROLES : WRITE_ROLES
    const caller = await (dependencies.resolveCaller || getCallerContext)(req, roles)
    const collection = (dependencies.getCollection || ((companyId: string) => admin.firestore().collection('companies').doc(companyId).collection('agents')))(caller.companyId)
    const timestamp = (dependencies.serverTimestamp || (() => admin.firestore.FieldValue.serverTimestamp()))()

    if (action === 'list') {
      const snapshot = await collection.get()
      res.json(snapshot.docs.map((document) => ({ id: document.id, ...document.data() })))
      return
    }

    if (action === 'create') {
      const agent = validateAgent(req.body?.agent, false)
      const document = collection.doc()
      await document.create({ ...agent, createdAt: timestamp, updatedAt: timestamp })
      res.status(201).json({ id: (document as AgentDocument & { id?: string }).id || 'created' })
      return
    }

    const agentId = requireAgentId(req.body?.agentId)
    const document = collection.doc(agentId)
    if (action === 'update') {
      const agent = validateAgent(req.body?.agent, true)
      await document.update({ ...agent, updatedAt: timestamp })
      res.json({ id: agentId })
      return
    }

    await document.delete()
    res.json({ id: agentId })
  } catch (error) {
    sendHttpError(res, error, 'manageAgents')
  }
}

export const manageAgents = regionalFunctions.https.onRequest(handleManageAgents)
