import * as functions from 'firebase-functions'

export const FUNCTIONS_REGION = process.env.FUNCTIONS_REGION || 'europe-west1'
export const regionalFunctions = functions.region(FUNCTIONS_REGION)
