import { postJson } from './apiClient'

export interface CrmLead {
  id: string
  name: string
  email?: string
  phone?: string
  status?: string
  source?: string
}

export interface CreateLeadInput {
  name: string
  email?: string
  phone?: string
  source?: string
}

export async function createLead(lead: CreateLeadInput) {
  return postJson('createLeadFunction', { lead })
}

export async function updateLead(
  leadId: string,
  data: Partial<Omit<CrmLead, 'id'>>,
) {
  return postJson('updateLeadFunction', {
    leadId,
    ...data,
  })
}

export async function fetchLeads(): Promise<CrmLead[]> {
  return postJson('listLeadsFunction', {}) as Promise<CrmLead[]>
}

export async function fetchLeadById(
  clientId: string,
) {
  return postJson('getClientFunction', {
    clientId,
  })
}
