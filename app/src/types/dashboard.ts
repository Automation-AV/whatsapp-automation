export type WorkspaceStatus = "active" | "inactive" | "pending" | "suspended";

export type WorkspaceRole =
  "owner" | "admin" | "manager" | "agent" | "viewer" | string;

export interface DashboardCompany {
  id?: string;
  name: string;
  plan: string;
  status: WorkspaceStatus | string;
}

export interface DashboardUser {
  id?: string;
  uid?: string;
  email?: string;
  displayName?: string;
  role: WorkspaceRole;
}

export interface DashboardWhatsAppIntegration {
  enabled: boolean;
  configured: boolean;
  mode: "legacy" | "cloud_api" | "coexistence";
  connectionStatus:
    | "disconnected"
    | "pending"
    | "connected"
    | "error"
    | "expired";
  wabaIdMasked: string | null;
  phoneNumberIdMasked: string | null;
  tokenExpiresAt: string | null;
  subscribedAt: string | null;
  lastValidatedAt: string | null;
  updatedAt: string | null;
}

export interface DashboardCalendarIntegration {
  enabled: boolean;
  configured?: boolean;
  status?: string;
}

export interface DashboardIntegrations {
  whatsapp: DashboardWhatsAppIntegration;
  calendar: DashboardCalendarIntegration;
  [key: string]: unknown;
}

export interface DashboardMetrics {
  [key: string]: number | string | boolean | null | undefined;
}

export interface DashboardRuntime {
  company: DashboardCompany;
  user: DashboardUser;
  metrics: DashboardMetrics;
  integrations: DashboardIntegrations;
}
