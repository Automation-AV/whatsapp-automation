import { after } from "next/server";

import { processIncomingMessage } from "@/lib/conversationEngine";
import {
  getConfiguredWhatsAppPhoneNumberId,
  sendWhatsAppText,
  WhatsAppApiError,
  WhatsAppConfigurationError,
} from "@/lib/whatsapp";
import {
  createWhatsAppWebhookHandlers,
  type WhatsAppWebhookContractDependencies,
} from "@/lib/whatsappWebhookContract";
import { whatsappMessageStore } from "@/lib/whatsappMessageStore";
import {
  extractWhatsAppWebhookMessages,
  isPossibleReplyLoop,
  maskWhatsAppIdentifier,
  providerTimestampToIso,
  verifyWebhookToken,
  verifyWhatsAppWebhookSignature,
} from "@/lib/whatsappWebhook";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type LogMetadata = Parameters<
  WhatsAppWebhookContractDependencies["logInfo"]
>[1];

function logInfo(event: string, metadata: LogMetadata = {}): void {
  console.info(`[whatsapp-webhook] ${event}`, metadata);
}

function logWarning(event: string, metadata: LogMetadata = {}): void {
  console.warn(`[whatsapp-webhook] ${event}`, metadata);
}

function logError(event: string, metadata: LogMetadata = {}): void {
  console.error(`[whatsapp-webhook] ${event}`, metadata);
}

function summarizeError(error: unknown): {
  code: string;
  status?: number;
} {
  if (error instanceof WhatsAppApiError) {
    return {
      code: error.code,
      ...(error.status ? { status: error.status } : {}),
    };
  }

  if (error instanceof WhatsAppConfigurationError) {
    return { code: error.code };
  }

  return { code: "WHATSAPP_MESSAGE_PROCESSING_FAILED" };
}

const handlers = createWhatsAppWebhookHandlers({
  getVerifyToken: () => process.env.WHATSAPP_VERIFY_TOKEN,
  getAppSecret: () => process.env.WHATSAPP_APP_SECRET,
  getNodeEnvironment: () => process.env.NODE_ENV,
  getOptionalConfiguredPhoneNumberId: () =>
    process.env.WHATSAPP_PHONE_NUMBER_ID,
  getRequiredConfiguredPhoneNumberId:
    getConfiguredWhatsAppPhoneNumberId,
  processIncomingMessage: (input) => processIncomingMessage({ ...input, origin: "provider" }),
  sendWhatsAppText,
  messageStore: whatsappMessageStore,
  extractMessages: extractWhatsAppWebhookMessages,
  isPossibleReplyLoop,
  maskIdentifier: maskWhatsAppIdentifier,
  providerTimestampToIso,
  verifyToken: verifyWebhookToken,
  verifySignature: verifyWhatsAppWebhookSignature,
  summarizeError,
  schedule: (task) => after(task),
  logInfo,
  logWarning,
  logError,
});

export const GET = handlers.GET;
export const POST = handlers.POST;
