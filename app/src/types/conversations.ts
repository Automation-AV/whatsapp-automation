export type ConversationChannel =
  | "whatsapp"
  | "webchat"
  | "instagram"
  | "messenger"
  | "telegram"
  | "email";

export type MessageDirection = "inbound" | "outbound";

export type MessageStatus =
  | "simulated"
  | "internal"
  | "received"
  | "processed"
  | "sent"
  | "delivered"
  | "read"
  | "failed";

export interface ConversationContact {
  id: string;
  name?: string;
  phone?: string;
  email?: string;
}

export interface ConversationMessage {
  id: string;
  threadId: string;
  companyId: string;
  channel: ConversationChannel;
  direction: MessageDirection;
  origin: "simulated" | "internal" | "provider";
  status: MessageStatus;
  text: string;
  contact: ConversationContact;
  createdAt: string;
  metadata?: Record<string, unknown>;
}

export interface ConversationThread {
  id: string;
  companyId: string;
  channel: ConversationChannel;
  contact: ConversationContact;
  lastText: string;
  lastDirection: MessageDirection;
  lastUpdated: string;
  unreadCount: number;
  status: "open" | "pending" | "closed";
}

export interface IncomingConversationInput {
  origin?: ConversationMessage["origin"];
  companyId: string;
  channel: ConversationChannel;
  contact: ConversationContact;
  text: string;
  metadata?: Record<string, unknown>;
}

export interface ConversationEngineResult {
  incomingMessage: ConversationMessage;
  automatedReply: ConversationMessage;
  thread: ConversationThread;
}
