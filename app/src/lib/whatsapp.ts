const DEFAULT_WHATSAPP_API_VERSION = "v23.0";
const WHATSAPP_TEXT_LIMIT = 4096;

type UnknownRecord = Record<string, unknown>;

export interface SendWhatsAppTextInput {
  to: string;
  text: string;
}

export interface SendWhatsAppTextResult {
  messageId?: string;
  status: number;
}

export class WhatsAppConfigurationError extends Error {
  readonly code = "WHATSAPP_CONFIGURATION_ERROR";

  constructor(variableName: string) {
    super(`Missing or invalid WhatsApp configuration: ${variableName}`);
    this.name = "WhatsAppConfigurationError";
  }
}

export class WhatsAppApiError extends Error {
  readonly code: string;
  readonly status?: number;

  constructor(code: string, status?: number) {
    super("WhatsApp Cloud API request failed");
    this.name = "WhatsAppApiError";
    this.code = code;
    this.status = status;
  }
}

function isRecord(value: unknown): value is UnknownRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredEnvironmentVariable(name: string): string {
  const value = process.env[name]?.trim();

  if (!value) {
    throw new WhatsAppConfigurationError(name);
  }

  return value;
}

function getApiVersion(): string {
  const version =
    process.env.WHATSAPP_API_VERSION?.trim() ||
    DEFAULT_WHATSAPP_API_VERSION;

  if (!/^v\d{1,2}\.\d{1,2}$/.test(version)) {
    throw new WhatsAppConfigurationError("WHATSAPP_API_VERSION");
  }

  return version;
}

function getPhoneNumberId(): string {
  const phoneNumberId = requiredEnvironmentVariable(
    "WHATSAPP_PHONE_NUMBER_ID",
  );

  if (!/^\d{5,30}$/.test(phoneNumberId)) {
    throw new WhatsAppConfigurationError("WHATSAPP_PHONE_NUMBER_ID");
  }

  return phoneNumberId;
}

function normalizeRecipient(value: string): string {
  const recipient = value.trim();

  if (!/^\+?\d{5,20}$/.test(recipient)) {
    throw new WhatsAppApiError("INVALID_RECIPIENT");
  }

  return recipient.replace(/^\+/, "");
}

function normalizeText(value: string): string {
  const text = value.trim();

  if (!text || text.length > WHATSAPP_TEXT_LIMIT) {
    throw new WhatsAppApiError("INVALID_TEXT");
  }

  return text;
}

function extractProviderMessageId(payload: unknown): string | undefined {
  if (!isRecord(payload) || !Array.isArray(payload.messages)) {
    return undefined;
  }

  const firstMessage = payload.messages[0];

  if (!isRecord(firstMessage) || typeof firstMessage.id !== "string") {
    return undefined;
  }

  return firstMessage.id;
}

function extractProviderErrorCode(payload: unknown): string {
  if (!isRecord(payload) || !isRecord(payload.error)) {
    return "META_REQUEST_REJECTED";
  }

  const providerCode = payload.error.code;

  if (
    typeof providerCode === "number" ||
    typeof providerCode === "string"
  ) {
    return `META_${String(providerCode)
      .replace(/[^A-Za-z0-9_-]/g, "_")
      .slice(0, 60)}`;
  }

  return "META_REQUEST_REJECTED";
}

export function getConfiguredWhatsAppPhoneNumberId(): string {
  return getPhoneNumberId();
}

export async function sendWhatsAppText(
  input: SendWhatsAppTextInput,
): Promise<SendWhatsAppTextResult> {
  const accessToken = requiredEnvironmentVariable(
    "WHATSAPP_ACCESS_TOKEN",
  );
  const phoneNumberId = getPhoneNumberId();
  const apiVersion = getApiVersion();
  const recipient = normalizeRecipient(input.to);
  const text = normalizeText(input.text);
  const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;

  let response: Response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        recipient_type: "individual",
        to: recipient,
        type: "text",
        text: {
          body: text,
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    const code =
      error instanceof DOMException && error.name === "TimeoutError"
        ? "META_REQUEST_TIMEOUT"
        : "META_NETWORK_ERROR";

    throw new WhatsAppApiError(code);
  }

  let payload: unknown;

  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    throw new WhatsAppApiError(
      extractProviderErrorCode(payload),
      response.status,
    );
  }

  return {
    messageId: extractProviderMessageId(payload),
    status: response.status,
  };
}
