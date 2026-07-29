import { createHmac, timingSafeEqual } from "node:crypto";

type UnknownRecord = Record<string, unknown>;

export interface WhatsAppWebhookMessage {
  id: string;
  from: string;
  type: string;
  text?: string;
  timestamp?: string;
  contactName?: string;
  phoneNumberId?: string;
  businessPhoneNumber?: string;
}

export function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function optionalString(
  value: unknown,
  maximumLength: number,
): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const normalized = value.trim().slice(0, maximumLength);
  return normalized || undefined;
}

function contactNameFor(
  contacts: unknown,
  sender: string,
): string | undefined {
  if (!Array.isArray(contacts)) {
    return undefined;
  }

  const matchingContact =
    contacts.find(
      (contact) =>
        isRecord(contact) &&
        optionalString(contact.wa_id, 30) === sender,
    ) ?? contacts[0];

  if (!isRecord(matchingContact) || !isRecord(matchingContact.profile)) {
    return undefined;
  }

  return optionalString(matchingContact.profile.name, 120);
}

function extractMessagesFromChange(
  change: unknown,
): WhatsAppWebhookMessage[] {
  if (!isRecord(change)) {
    return [];
  }

  const field = optionalString(change.field, 40);

  if (field && field !== "messages") {
    return [];
  }

  const changeValue = change.value;

  if (!isRecord(changeValue) || !Array.isArray(changeValue.messages)) {
    return [];
  }

  const metadata = isRecord(changeValue.metadata)
    ? changeValue.metadata
    : undefined;
  const phoneNumberId = optionalString(metadata?.phone_number_id, 30);
  const businessPhoneNumber = optionalString(
    metadata?.display_phone_number,
    30,
  );

  return changeValue.messages.flatMap((candidate) => {
    if (!isRecord(candidate)) {
      return [];
    }

    const id = optionalString(candidate.id, 200);
    const from = optionalString(candidate.from, 30);
    const type = optionalString(candidate.type, 40);

    if (!id || !from || !type) {
      return [];
    }

    const textPayload = isRecord(candidate.text)
      ? candidate.text
      : undefined;
    const text = optionalString(textPayload?.body, 4096);
    const timestamp = optionalString(candidate.timestamp, 30);
    const contactName = contactNameFor(changeValue.contacts, from);

    return [
      {
        id,
        from,
        type,
        ...(text ? { text } : {}),
        ...(timestamp ? { timestamp } : {}),
        ...(contactName ? { contactName } : {}),
        ...(phoneNumberId ? { phoneNumberId } : {}),
        ...(businessPhoneNumber ? { businessPhoneNumber } : {}),
      },
    ];
  });
}

export function extractWhatsAppWebhookMessages(
  payload: UnknownRecord,
): WhatsAppWebhookMessage[] {
  if (
    payload.object !== "whatsapp_business_account" ||
    !Array.isArray(payload.entry)
  ) {
    return [];
  }

  return payload.entry.flatMap((entry) => {
    if (!isRecord(entry) || !Array.isArray(entry.changes)) {
      return [];
    }

    return entry.changes.flatMap(extractMessagesFromChange);
  });
}

export function verifyWhatsAppWebhookSignature(
  rawBody: string,
  signature: string | null,
  appSecret: string,
): boolean {
  if (
    !signature?.startsWith("sha256=") ||
    !/^[0-9a-f]{64}$/i.test(signature.slice(7))
  ) {
    return false;
  }

  const suppliedDigest = Buffer.from(signature.slice(7), "hex");
  const expectedDigest = createHmac("sha256", appSecret)
    .update(rawBody, "utf8")
    .digest();

  return (
    suppliedDigest.length === expectedDigest.length &&
    timingSafeEqual(suppliedDigest, expectedDigest)
  );
}

export function verifyWebhookToken(
  suppliedToken: string | null,
  expectedToken: string,
): boolean {
  if (!suppliedToken) {
    return false;
  }

  const suppliedDigest = createHmac("sha256", expectedToken)
    .update(suppliedToken)
    .digest();
  const expectedDigest = createHmac("sha256", expectedToken)
    .update(expectedToken)
    .digest();

  return timingSafeEqual(suppliedDigest, expectedDigest);
}

export function maskWhatsAppIdentifier(value: string): string {
  const normalized = value.replace(/\s+/g, "");
  const visibleSuffix = normalized.slice(-4);
  return `${"*".repeat(Math.max(0, normalized.length - 4))}${visibleSuffix}`;
}

export function isPossibleReplyLoop(
  message: WhatsAppWebhookMessage,
): boolean {
  if (!message.businessPhoneNumber) {
    return false;
  }

  const sender = message.from.replace(/\D/g, "");
  const businessNumber = message.businessPhoneNumber.replace(/\D/g, "");
  return Boolean(sender && businessNumber && sender === businessNumber);
}

export function providerTimestampToIso(
  timestamp: string | undefined,
): string | undefined {
  if (!timestamp || !/^\d{1,13}$/.test(timestamp)) {
    return undefined;
  }

  const seconds = Number(timestamp);
  const date = new Date(seconds * 1000);

  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}
