export type IntegrationProvider =
  | "telegram"
  | "whatsapp"
  | "gmail"
  | "outlook"
  | "slack"
  | "discord"
  | "webhook";

export type ConnectionStatus =
  | "connected"
  | "pending_link"
  | "error"
  | "disabled";

export type ProjectEventType =
  | "task.created"
  | "task.updated"
  | "task.completed"
  | "task.deleted"
  | "event.created"
  | "event.updated"
  | "event.deleted"
  | "reminder.created"
  | "reminder.updated"
  | "reminder.deleted"
  | "reminder.due"
  | "reminder.sent"
  | "project.ping";

export const PROJECT_EVENT_TYPES: ProjectEventType[] = [
  "task.created",
  "task.updated",
  "task.completed",
  "task.deleted",
  "event.created",
  "event.updated",
  "event.deleted",
  "reminder.created",
  "reminder.updated",
  "reminder.deleted",
  "reminder.due",
  "reminder.sent",
  "project.ping",
];

export interface IntegrationConnection {
  id: string;
  provider: IntegrationProvider;
  name: string;
  status: ConnectionStatus;
  enabled: boolean;
  /** Non-secret metadata (bot username, phone number id, email, verify token, etc.). */
  config: Record<string, string>;
  /** AES-256-GCM encrypted JSON blob with provider credentials. */
  secrets_enc: string | null;
  /** Chat id / phone number / mailbox used for delivery. */
  external_id: string | null;
  external_label: string | null;
  link_code_hash: string | null;
  link_code_expires_at: string | null;
  linked_at: string | null;
  deliver_reminders: boolean;
  last_error: string | null;
  last_event_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface OutboundWebhook {
  id: string;
  url: string;
  events: string[];
  enabled: boolean;
  description: string | null;
  secret_enc: string;
  created_at: string;
  last_status: number | null;
  last_delivered_at: string | null;
}

export interface IntegrationProject {
  id: string;
  name: string;
  description: string | null;
  api_key_id: string | null;
  api_key_prefix: string | null;
  inbound_token_hash: string;
  inbound_token_enc: string;
  enabled: boolean;
  webhooks: OutboundWebhook[];
  created_at: string;
  updated_at: string;
}

export type ActivityType =
  | "inbound"
  | "outbound"
  | "link"
  | "test"
  | "sync"
  | "error"
  | "system";

export interface IntegrationActivity {
  id: string;
  type: ActivityType;
  provider: string;
  summary: string;
  detail: string | null;
  status: "ok" | "error" | "info";
  created_at: string;
}

export interface IntegrationHubState {
  version: 1;
  connections: IntegrationConnection[];
  projects: IntegrationProject[];
  activity: IntegrationActivity[];
  updated_at: string;
}

export interface SanitizedConnection
  extends Omit<IntegrationConnection, "secrets_enc"> {
  has_secrets: boolean;
}

export interface SanitizedWebhook {
  id: string;
  url: string;
  events: string[];
  enabled: boolean;
  description: string | null;
  created_at: string;
  last_status: number | null;
  last_delivered_at: string | null;
  /** Present only in creation/add responses (shown once). */
  signing_secret?: string;
}

export interface SanitizedProject {
  id: string;
  name: string;
  description: string | null;
  api_key_id: string | null;
  api_key_prefix: string | null;
  enabled: boolean;
  inbound_url: string;
  webhooks: SanitizedWebhook[];
  created_at: string;
  updated_at: string;
}

export interface ProviderMeta {
  id: IntegrationProvider;
  name: string;
  tagline: string;
  description: string;
  category: "chat" | "email" | "notifications" | "automation";
  capabilities: string[];
  setup:
    | "telegram_token"
    | "whatsapp_cloud"
    | "oauth"
    | "webhook_url"
    | "generic_webhook";
  configured: boolean;
  missingEnv: string[];
  callbackUrl?: string;
}

export interface IntegrationSecrets {
  bot_token?: string;
  webhook_secret?: string;
  access_token?: string;
  refresh_token?: string;
  app_secret?: string;
  webhook_url?: string;
  url?: string;
  secret?: string;
  headers?: Record<string, string>;
  [key: string]: unknown;
}

export interface ReminderNotificationPayload {
  title: string;
  body: string;
  url?: string;
}

export interface CommandExecutionResult {
  ok: boolean;
  text: string;
  action?:
    | "help"
    | "link"
    | "today"
    | "tasks"
    | "agenda"
    | "complete"
    | "delete"
    | "create_task"
    | "create_event"
    | "remind"
    | "summary"
    | "search";
  entityId?: string;
  entityType?: "task" | "event" | "reminder";
}
