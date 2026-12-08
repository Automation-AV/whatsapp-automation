import { postJson } from './apiClient'

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'won', 'lost'] as const
export type LeadStatus = (typeof LEAD_STATUSES)[number]

export function isLeadStatus(value: string): value is LeadStatus {
  return LEAD_STATUSES.some((status) => status === value)
}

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

export type UpdateLeadInput = Partial<Omit<CrmLead, 'id' | 'status'> & { status: LeadStatus }>

export async function updateLead(
  leadId: string,
  data: UpdateLeadInput,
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
