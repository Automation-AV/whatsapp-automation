import { postJson } from './apiClient'
export async function selectPlan(planId: string) { return postJson('subscription', { planId }) }
