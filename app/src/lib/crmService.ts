import { postJson } from './apiClient'

export async function createLead(lead: any) { return postJson('crm/createLead', { lead }) }
export async function updateLead(leadId: string, data: any) { return postJson('crm/updateLead', { leadId, ...data }) }
export async function fetchLeads() { return postJson('crm/listLeads', {}) }
export async function fetchLeadById(leadId: string) { return postJson('crm/getLead', { leadId }) }
