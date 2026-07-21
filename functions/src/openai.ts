import { OpenAI } from 'openai'

const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

// Modelo recomendado por OpenAI para velocidad y costo en agentes de texto/voz
const MODEL_NAME = 'gpt-4o-mini'

export async function callAgentTool(input: any) {
  // Corregido: Usamos el endpoint oficial de chat completions configurado para herramientas
  const response = await openai.chat.completions.create({
    model: MODEL_NAME,
    messages: [{ role: 'user', content: input }],
    // Aquí es donde TypeScript se quejaba. La propiedad correcta es 'tools' o 'tool_choice'
    tool_choice: 'auto' 
  })
  return response
}

export async function createChatCompletion(messages: any[], tools: any[]) {
  // Corregido: Migrado del antiguo 'functions' al sistema moderno de 'tools' (Tool Calling)
  return openai.chat.completions.create({
    model: MODEL_NAME,
    messages,
    tools: tools.length > 0 ? tools : undefined,
    tool_choice: tools.length > 0 ? 'auto' : undefined
  })
}