import { getCallerContext, sendHttpError } from './auth'
import { regionalFunctions } from './firebaseRuntime'
import { updateCompanySubscription } from './subscriptionService'

export const updateSubscription = regionalFunctions.https.onRequest(async (req, res) => {
  try {
    const caller = await getCallerContext(req, ['owner', 'admin'])
    if (!req.body?.planId) return void res.status(400).json({ error: 'planId is required' })
    res.status(200).json(await updateCompanySubscription(caller.companyId, req.body.planId))
  } catch (error) { sendHttpError(res, error, 'updateSubscription') }
})
