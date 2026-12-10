import type {
  ConversationEngineResult,
  ConversationMessage,
  ConversationThread,
  IncomingConversationInput,
} from "@/types/conversations";

function createId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID()}`;
}

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function buildAutomatedReply(text: string): string {
  const message = text.toLowerCase();

  if (
    message.includes("hola") ||
    message.includes("buenos días") ||
    message.includes("buenas tardes")
  ) {
    return "Hola, soy el asistente virtual de AVA. ¿En qué puedo ayudarte hoy?";
  }

  if (
    message.includes("precio") ||
    message.includes("coste") ||
    message.includes("cuánto")
  ) {
    return "Puedo ayudarte con precios. Indícame qué servicio te interesa.";
  }

  if (
    message.includes("cita") ||
    message.includes("reserva") ||
    message.includes("agendar")
  ) {
    return "Claro. Para solicitar una cita, indícame el día y la hora que prefieres.";
  }

  if (
    message.includes("humano") ||
    message.includes("persona") ||
    message.includes("asesor")
  ) {
    return "De acuerdo. Voy a registrar tu solicitud para que una persona continúe la conversación.";
  }

  return "Gracias por tu mensaje. ¿Deseas información sobre servicios, precios o una cita?";
}

export function processIncomingMessage(
  input: IncomingConversationInput,
): ConversationEngineResult {
  const createdAt = new Date().toISOString();
  const text = normalizeText(input.text);

  if (!input.companyId.trim()) {
    throw new Error("El companyId es obligatorio.");
  }

  if (!input.contact.id.trim()) {
    throw new Error("El identificador del contacto es obligatorio.");
  }

  if (!text) {
    throw new Error("El mensaje no puede estar vacío.");
  }

  const origin = input.origin ?? "simulated";
  const threadId = `${input.channel}_${input.contact.id}`;

  const incomingMessage: ConversationMessage = {
    id: createId("msg_in"),
    threadId,
    companyId: input.companyId,
    channel: input.channel,
    direction: "inbound",
    origin,
    status: origin === "provider" ? "processed" : origin,
    text,
    contact: input.contact,
    createdAt,
    metadata: input.metadata,
  };

  const automatedReply: ConversationMessage = {
    id: createId("msg_out"),
    threadId,
    companyId: input.companyId,
    channel: input.channel,
    direction: "outbound",
    origin: "simulated",
    status: "simulated",
    text: buildAutomatedReply(text),
    contact: input.contact,
    createdAt: new Date().toISOString(),
    metadata: {
      generatedBy: "ava-conversation-engine",
      version: "0.1.0",
    },
  };

  const thread: ConversationThread = {
    id: threadId,
    companyId: input.companyId,
    channel: input.channel,
    contact: input.contact,
    lastText: automatedReply.text,
    lastDirection: "outbound",
    lastUpdated: automatedReply.createdAt,
    unreadCount: 0,
    status: "open",
  };

  return {
    incomingMessage,
    automatedReply,
    thread,
  };
}
