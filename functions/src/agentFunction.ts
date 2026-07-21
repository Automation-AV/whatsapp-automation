import * as admin from 'firebase-admin'
import { getCallerContext, sendHttpError } from './auth'
import { regionalFunctions } from './firebaseRuntime'

const READ_ROLES = ['owner', 'admin', 'manager', 'agent'] as const
const WRITE_ROLES = ['owner', 'admin', 'manager'] as const

export const manageAgents = regionalFunctions.https.onRequest(async (req, res) => {
  try {
    const action = req.body?.action
    const caller = await getCallerContext(req, action === 'list' ? READ_ROLES : WRITE_ROLES)
    const collection = admin.firestore().collection('companies').doc(caller.companyId).collection('agents')
    if (action === 'list') {
      const snapshot = await collection.get()
      return void res.json(snapshot.docs.map((document) => ({ id: document.id, ...document.data() })))
    }
    if (action === 'create') {
      const document = collection.doc()
      await document.create({ ...req.body.agent, createdAt: admin.firestore.FieldValue.serverTimestamp(), updatedAt: admin.firestore.FieldValue.serverTimestamp() })
      return void res.status(201).json({ id: document.id })
    }
    if (action === 'update' && req.body.agentId) {
      await collection.doc(req.body.agentId).update({ ...req.body.agent, updatedAt: admin.firestore.FieldValue.serverTimestamp() })
      return void res.json({ id: req.body.agentId })
    }
    if (action === 'delete' && req.body.agentId) {
      await collection.doc(req.body.agentId).delete()
      return void res.json({ id: req.body.agentId })
    }
    res.status(400).json({ error: 'Invalid agent action' })
  } catch (error) { sendHttpError(res, error, 'manageAgents') }
})
