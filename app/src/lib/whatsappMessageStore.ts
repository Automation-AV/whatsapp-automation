export type WhatsAppProcessingState =
  | "processing"
  | "sent"
  | "failed";

export interface WhatsAppMessageClaim {
  messageId: string;
  maskedSender: string;
  messageType: string;
  providerTimestamp?: string;
  inboundText: string;
}

export interface WhatsAppMessageRecord extends WhatsAppMessageClaim {
  state: WhatsAppProcessingState;
  outboundText?: string;
  providerResponseMessageId?: string;
  errorCode?: string;
  updatedAt: string;
  expiresAt: number;
}

export interface WhatsAppMessageStore {
  claim(message: WhatsAppMessageClaim): boolean;
  markReply(messageId: string, outboundText: string): void;
  markSent(messageId: string, providerMessageId?: string): void;
  markFailed(messageId: string, errorCode: string): void;
}

const PROCESSING_TTL_MS = 5 * 60 * 1000;
const COMPLETED_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_RECORDS = 1_000;

class InMemoryWhatsAppMessageStore implements WhatsAppMessageStore {
  private readonly records = new Map<string, WhatsAppMessageRecord>();

  claim(message: WhatsAppMessageClaim): boolean {
    const now = Date.now();
    this.removeExpired(now);
    const existing = this.records.get(message.messageId);

    if (
      existing &&
      (existing.state === "processing" || existing.state === "sent")
    ) {
      return false;
    }

    this.makeRoom();
    this.records.delete(message.messageId);
    this.records.set(message.messageId, {
      ...message,
      state: "processing",
      updatedAt: new Date(now).toISOString(),
      expiresAt: now + PROCESSING_TTL_MS,
    });

    return true;
  }

  markReply(messageId: string, outboundText: string): void {
    this.update(messageId, {
      outboundText,
    });
  }

  markSent(messageId: string, providerMessageId?: string): void {
    this.update(
      messageId,
      {
        state: "sent",
        ...(providerMessageId
          ? { providerResponseMessageId: providerMessageId }
          : {}),
      },
      COMPLETED_TTL_MS,
    );
  }

  markFailed(messageId: string, errorCode: string): void {
    this.update(
      messageId,
      {
        state: "failed",
        errorCode,
      },
      COMPLETED_TTL_MS,
    );
  }

  private update(
    messageId: string,
    patch: Partial<WhatsAppMessageRecord>,
    ttl = PROCESSING_TTL_MS,
  ): void {
    const existing = this.records.get(messageId);

    if (!existing) {
      return;
    }

    const now = Date.now();
    this.records.set(messageId, {
      ...existing,
      ...patch,
      updatedAt: new Date(now).toISOString(),
      expiresAt: now + ttl,
    });
  }

  private removeExpired(now: number): void {
    for (const [messageId, record] of this.records) {
      if (record.expiresAt <= now) {
        this.records.delete(messageId);
      }
    }
  }

  private makeRoom(): void {
    while (this.records.size >= MAX_RECORDS) {
      const oldestMessageId = this.records.keys().next().value;

      if (typeof oldestMessageId !== "string") {
        return;
      }

      this.records.delete(oldestMessageId);
    }
  }
}

const globalMessageStore = globalThis as typeof globalThis & {
  __avaWhatsAppMessageStore?: WhatsAppMessageStore;
};

export const whatsappMessageStore =
  globalMessageStore.__avaWhatsAppMessageStore ??
  new InMemoryWhatsAppMessageStore();

globalMessageStore.__avaWhatsAppMessageStore = whatsappMessageStore;
