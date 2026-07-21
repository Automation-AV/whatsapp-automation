import * as functions from 'firebase-functions'

export const FUNCTIONS_REGION = process.env.FUNCTIONS_REGION || 'europe-west1'
export const regionalFunctions = functions.region(FUNCTIONS_REGION)

export const META_SECRET_NAMES = [
  'META_ACCESS_TOKEN',
  'META_APP_SECRET',
  'META_WEBHOOK_VERIFY_TOKEN'
] as const

export const regionalFunctionsWithMetaSecrets = regionalFunctions.runWith({ secrets: [...META_SECRET_NAMES] })
