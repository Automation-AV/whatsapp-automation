import {createHash} from "node:crypto";
import {SecretManagerServiceClient} from "@google-cloud/secret-manager";

const DEFAULT_SECRET_PREFIX = "ava-whatsapp-token";
const DEFAULT_CACHE_TTL_MS = 30_000;
const MAX_CACHE_TTL_MS = 60_000;
const COMPANY_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/;
const PROJECT_ID_PATTERN = /^[a-z][a-z0-9-]{4,28}[a-z0-9]$/;
const SECRET_PREFIX_PATTERN = /^[a-z][a-z0-9-]{2,47}$/;

type SecretManagerErrorCode =
  | "INVALID_CONFIGURATION"
  | "INVALID_COMPANY_ID"
  | "INVALID_SECRET_REFERENCE"
  | "INVALID_TOKEN"
  | "SECRET_OPERATION_FAILED";

interface SecretManagerClient {
  getSecret(request: {name: string}): Promise<unknown>;
  createSecret(request: {
    parent: string;
    secretId: string;
    secret: {replication: {automatic: Record<string, never>}};
  }): Promise<unknown>;
  addSecretVersion(request: {
    parent: string;
    payload: {data: Buffer};
  }): Promise<unknown>;
  accessSecretVersion(request: {name: string}): Promise<unknown>;
}

interface AccessSecretVersionResponse {
  payload?: {data?: Uint8Array | string | null} | null;
}

export interface WhatsAppSecretManagerAdapterOptions {
  projectId?: string;
  secretPrefix?: string;
  cacheTtlMs?: number;
  client?: SecretManagerClient;
  now?: () => number;
}

export class SecretManagerAdapterError extends Error {
  constructor(readonly code: SecretManagerErrorCode, message: string) {
    super(message);
    this.name = "SecretManagerAdapterError";
  }
}

function invalidConfiguration(): never {
  throw new SecretManagerAdapterError(
    "INVALID_CONFIGURATION",
    "WhatsApp Secret Manager configuration is invalid",
  );
}

export function assertValidSecretManagerCompanyId(companyId: string): string {
  if (typeof companyId !== "string" || !COMPANY_ID_PATTERN.test(companyId)) {
    throw new SecretManagerAdapterError(
      "INVALID_COMPANY_ID",
      "Company identifier is invalid",
    );
  }

  return companyId;
}

function validateToken(token: string): string {
  if (
    typeof token !== "string" ||
    token.length === 0 ||
    token.length > 8_192 ||
    token.trim() !== token ||
    token.includes("\0")
  ) {
    throw new SecretManagerAdapterError(
      "INVALID_TOKEN",
      "WhatsApp credential is invalid",
    );
  }

  return token;
}

function isGrpcError(error: unknown, code: number): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as {code?: unknown}).code === code
  );
}

function readCacheTtl(value: number | string | undefined): number {
  if (value === undefined) return DEFAULT_CACHE_TTL_MS;
  let parsed: number;
  if (typeof value === "number") {
    parsed = value;
  } else if (/^\d+$/.test(value)) {
    parsed = Number(value);
  } else {
    invalidConfiguration();
  }
  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_CACHE_TTL_MS) {
    invalidConfiguration();
  }
  return parsed;
}

export class WhatsAppSecretManagerAdapter {
  private readonly projectId: string;
  private readonly secretPrefix: string;
  private readonly cacheTtlMs: number;
  private readonly client: SecretManagerClient;
  private readonly now: () => number;
  private readonly cache = new Map<string, {token: string; expiresAt: number}>();

  constructor(options: WhatsAppSecretManagerAdapterOptions = {}) {
    const projectId =
      options.projectId ||
      process.env.GCP_SECRET_MANAGER_PROJECT_ID ||
      process.env.GCLOUD_PROJECT;
    const secretPrefix =
      options.secretPrefix ||
      process.env.WHATSAPP_TOKEN_SECRET_PREFIX ||
      DEFAULT_SECRET_PREFIX;

    if (
      !projectId ||
      !PROJECT_ID_PATTERN.test(projectId) ||
      !SECRET_PREFIX_PATTERN.test(secretPrefix)
    ) {
      invalidConfiguration();
    }

    this.projectId = projectId;
    this.secretPrefix = secretPrefix;
    this.cacheTtlMs = readCacheTtl(
      options.cacheTtlMs ?? process.env.WHATSAPP_TOKEN_CACHE_TTL_MS,
    );
    this.client =
      options.client ||
      (new SecretManagerServiceClient() as unknown as SecretManagerClient);
    this.now = options.now || Date.now;
  }

  referenceForCompany(companyId: string): string {
    const secretName = this.secretNameForCompany(companyId);
    return `${secretName}/versions/latest`;
  }

  async ensureCompanySecret(companyId: string): Promise<string> {
    const secretName = this.secretNameForCompany(companyId);

    try {
      await this.client.getSecret({name: secretName});
      return `${secretName}/versions/latest`;
    } catch (error) {
      if (!isGrpcError(error, 5)) throw this.operationFailed();
    }

    const secretId = secretName.slice(secretName.lastIndexOf("/") + 1);
    try {
      await this.client.createSecret({
        parent: `projects/${this.projectId}`,
        secretId,
        secret: {replication: {automatic: {}}},
      });
    } catch (error) {
      if (!isGrpcError(error, 6)) throw this.operationFailed();
    }

    return `${secretName}/versions/latest`;
  }

  async addAccessTokenVersion(
    companyId: string,
    accessToken: string,
  ): Promise<string> {
    const token = validateToken(accessToken);
    const tokenSecretRef = await this.ensureCompanySecret(companyId);
    const secretName = tokenSecretRef.slice(
      0,
      tokenSecretRef.lastIndexOf("/versions/latest"),
    );
    const payload = Buffer.from(token, "utf8");

    try {
      await this.client.addSecretVersion({
        parent: secretName,
        payload: {data: payload},
      });
    } catch {
      throw this.operationFailed();
    } finally {
      payload.fill(0);
    }

    this.cache.delete(tokenSecretRef);
    return tokenSecretRef;
  }

  async rotateAccessToken(
    companyId: string,
    accessToken: string,
  ): Promise<string> {
    return this.addAccessTokenVersion(companyId, accessToken);
  }

  async resolveAccessToken(
    companyId: string,
    tokenSecretRef: string,
  ): Promise<string> {
    this.assertReferenceForCompany(companyId, tokenSecretRef);

    const cached = this.cache.get(tokenSecretRef);
    if (cached && cached.expiresAt > this.now()) return cached.token;
    if (cached) this.cache.delete(tokenSecretRef);

    let response: unknown;
    try {
      response = await this.client.accessSecretVersion({name: tokenSecretRef});
    } catch {
      throw this.operationFailed();
    }

    const result = Array.isArray(response) ? response[0] : response;
    const data = (result as AccessSecretVersionResponse | undefined)?.payload
      ?.data;
    if (data === undefined || data === null) throw this.operationFailed();

    const bytes =
      typeof data === "string" ? Buffer.from(data, "base64") : Buffer.from(data);
    let token: string;
    try {
      token = validateToken(bytes.toString("utf8"));
    } finally {
      bytes.fill(0);
    }

    if (this.cacheTtlMs > 0) {
      this.cache.set(tokenSecretRef, {
        token,
        expiresAt: this.now() + this.cacheTtlMs,
      });
    }
    return token;
  }

  private secretNameForCompany(companyId: string): string {
    const validCompanyId = assertValidSecretManagerCompanyId(companyId);
    const digest = createHash("sha256")
      .update(validCompanyId, "utf8")
      .digest("hex")
      .slice(0, 32);
    return `projects/${this.projectId}/secrets/${this.secretPrefix}-${digest}`;
  }

  private assertReferenceForCompany(
    companyId: string,
    tokenSecretRef: string,
  ): void {
    if (
      typeof tokenSecretRef !== "string" ||
      tokenSecretRef !== this.referenceForCompany(companyId)
    ) {
      throw new SecretManagerAdapterError(
        "INVALID_SECRET_REFERENCE",
        "WhatsApp secret reference is invalid",
      );
    }
  }

  private operationFailed(): SecretManagerAdapterError {
    return new SecretManagerAdapterError(
      "SECRET_OPERATION_FAILED",
      "WhatsApp credential operation failed",
    );
  }
}

let defaultAdapter: WhatsAppSecretManagerAdapter | undefined;

export function getWhatsAppSecretManagerAdapter(): WhatsAppSecretManagerAdapter {
  if (!defaultAdapter) defaultAdapter = new WhatsAppSecretManagerAdapter();
  return defaultAdapter;
}
