import { postJson } from './apiClient'

export interface AgentData {
  name: string
  type: 'recepcionista' | 'vendedor' | 'soporte' | 'administrativo' | 'inmobiliaria' | 'hotel' | 'ciberseguridad'
  description: string
  personality: string
  instructions: string
  enabled: boolean
  tools: string[]
  createdAt?: any
  updatedAt?: any
}

export async function fetchAgents() { return postJson('manageAgents', { action: 'list' }) }
export async function createAgent(agent: Omit<AgentData, 'createdAt' | 'updatedAt'>) { return postJson('manageAgents', { action: 'create', agent }) }
export async function updateAgent(agentId: string, agent: Partial<AgentData>) { return postJson('manageAgents', { action: 'update', agentId, agent }) }
export async function removeAgent(agentId: string) { return postJson('manageAgents', { action: 'delete', agentId }) }
