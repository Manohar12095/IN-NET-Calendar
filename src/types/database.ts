export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type ThemeSetting = "light" | "dark" | "system";
export type WeekStartSetting = "monday" | "sunday" | "saturday";
export type TimeFormatSetting = "12h" | "24h";
export type DefaultViewSetting = "month" | "week" | "day" | "agenda";
export type DensitySetting = "compact" | "comfortable";
export type TaskStatus = "todo" | "in_progress" | "completed" | "cancelled";
export type UrgencyLevel = "emergency" | "high" | "medium" | "low";

export interface PermissionScopes {
  read: boolean;
  create: boolean;
  update: boolean;
  complete: boolean;
  delete: boolean;
}

export interface UrgencyColorsConfig {
  emergency: string;
  high: string;
  medium: string;
  low: string;
}

export interface UrgencyThresholdsConfig {
  emergencyHours: number;
  highHours: number;
  mediumHours: number;
}

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          name: string | null;
          avatar_url: string | null;
          timezone: string;
          onboarded_at: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          name?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          onboarded_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          onboarded_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      settings: {
        Row: {
          user_id: string;
          theme: ThemeSetting;
          week_start: WeekStartSetting;
          time_format: TimeFormatSetting;
          default_view: DefaultViewSetting;
          accent_color: string;
          quiet_hours_start: string | null;
          quiet_hours_end: string | null;
          dashboard_widgets: Json;
          ai_auto_apply: Json;
          reduced_motion: boolean;
          urgency_colors: Json;
          density: DensitySetting;
          urgency_thresholds: Json;
          ics_feed_token: string | null;
        };
        Insert: {
          user_id: string;
          theme?: ThemeSetting;
          week_start?: WeekStartSetting;
          time_format?: TimeFormatSetting;
          default_view?: DefaultViewSetting;
          accent_color?: string;
          quiet_hours_start?: string | null;
          quiet_hours_end?: string | null;
          dashboard_widgets?: Json;
          ai_auto_apply?: Json;
          reduced_motion?: boolean;
          urgency_colors?: Json;
          density?: DensitySetting;
          urgency_thresholds?: Json;
          ics_feed_token?: string | null;
        };
        Update: {
          user_id?: string;
          theme?: ThemeSetting;
          week_start?: WeekStartSetting;
          time_format?: TimeFormatSetting;
          default_view?: DefaultViewSetting;
          accent_color?: string;
          quiet_hours_start?: string | null;
          quiet_hours_end?: string | null;
          dashboard_widgets?: Json;
          ai_auto_apply?: Json;
          reduced_motion?: boolean;
          urgency_colors?: Json;
          density?: DensitySetting;
          urgency_thresholds?: Json;
          ics_feed_token?: string | null;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          color: string;
          icon: string | null;
          visible: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          color: string;
          icon?: string | null;
          visible?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          color?: string;
          icon?: string | null;
          visible?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          start_at: string;
          end_at: string | null;
          all_day: boolean;
          location: string | null;
          category_id: string | null;
          color: string | null;
          notes: string | null;
          rrule: string | null;
          rrule_exceptions: string[] | null;
          timezone: string;
          task_id: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          start_at: string;
          end_at?: string | null;
          all_day?: boolean;
          location?: string | null;
          category_id?: string | null;
          color?: string | null;
          notes?: string | null;
          rrule?: string | null;
          rrule_exceptions?: string[] | null;
          timezone?: string;
          task_id?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          start_at?: string;
          end_at?: string | null;
          all_day?: boolean;
          location?: string | null;
          category_id?: string | null;
          color?: string | null;
          notes?: string | null;
          rrule?: string | null;
          rrule_exceptions?: string[] | null;
          timezone?: string;
          task_id?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      tasks: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          description: string | null;
          due_at: string | null;
          due_time_set: boolean;
          status: TaskStatus;
          urgency: UrgencyLevel;
          urgency_is_manual: boolean;
          importance: boolean;
          category_id: string | null;
          estimated_minutes: number | null;
          parent_task_id: string | null;
          carried_count: number;
          postponed_count: number;
          rrule: string | null;
          rrule_exceptions: string[] | null;
          tags: string[];
          lifecycle_history: Json;
          depends_on: string[];
          completed_at: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          description?: string | null;
          due_at?: string | null;
          due_time_set?: boolean;
          status?: TaskStatus;
          urgency?: UrgencyLevel;
          urgency_is_manual?: boolean;
          importance?: boolean;
          category_id?: string | null;
          estimated_minutes?: number | null;
          parent_task_id?: string | null;
          carried_count?: number;
          postponed_count?: number;
          rrule?: string | null;
          rrule_exceptions?: string[] | null;
          tags?: string[];
          lifecycle_history?: Json;
          depends_on?: string[];
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          description?: string | null;
          due_at?: string | null;
          due_time_set?: boolean;
          status?: TaskStatus;
          urgency?: UrgencyLevel;
          urgency_is_manual?: boolean;
          importance?: boolean;
          category_id?: string | null;
          estimated_minutes?: number | null;
          parent_task_id?: string | null;
          carried_count?: number;
          postponed_count?: number;
          rrule?: string | null;
          rrule_exceptions?: string[] | null;
          tags?: string[];
          lifecycle_history?: Json;
          depends_on?: string[];
          completed_at?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      reminders: {
        Row: {
          id: string;
          user_id: string;
          task_id: string | null;
          event_id: string | null;
          remind_at: string;
          offset_minutes: number | null;
          channel: "push" | "email" | "in_app";
          status: "pending" | "sent" | "snoozed" | "cancelled" | "failed";
          snoozed_until: string | null;
          sent_at: string | null;
          created_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          task_id?: string | null;
          event_id?: string | null;
          remind_at: string;
          offset_minutes?: number | null;
          channel?: "push" | "email" | "in_app";
          status?: "pending" | "sent" | "snoozed" | "cancelled" | "failed";
          snoozed_until?: string | null;
          sent_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          task_id?: string | null;
          event_id?: string | null;
          remind_at?: string;
          offset_minutes?: number | null;
          channel?: "push" | "email" | "in_app";
          status?: "pending" | "sent" | "snoozed" | "cancelled" | "failed";
          snoozed_until?: string | null;
          sent_at?: string | null;
          created_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      attachments: {
        Row: {
          id: string;
          user_id: string;
          task_id: string | null;
          event_id: string | null;
          storage_path: string;
          filename: string;
          mime_type: string | null;
          size_bytes: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          task_id?: string | null;
          event_id?: string | null;
          storage_path: string;
          filename: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          task_id?: string | null;
          event_id?: string | null;
          storage_path?: string;
          filename?: string;
          mime_type?: string | null;
          size_bytes?: number | null;
          created_at?: string;
        };
        Relationships: [];
      };
      agent_accounts: {
        Row: {
          id: string;
          display_name: string;
          description: string | null;
          self_registered: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          display_name: string;
          description?: string | null;
          self_registered?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string;
          description?: string | null;
          self_registered?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      agent_access_links: {
        Row: {
          id: string;
          user_id: string;
          token_hash: string;
          permissions: Json;
          label: string | null;
          expires_at: string;
          redeemed_at: string | null;
          redeemed_by_agent_id: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          token_hash: string;
          permissions?: Json;
          label?: string | null;
          expires_at: string;
          redeemed_at?: string | null;
          redeemed_by_agent_id?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          token_hash?: string;
          permissions?: Json;
          label?: string | null;
          expires_at?: string;
          redeemed_at?: string | null;
          redeemed_by_agent_id?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      api_keys: {
        Row: {
          id: string;
          user_id: string | null;
          agent_account_id: string | null;
          name: string;
          key_hash: string;
          key_prefix: string;
          created_via: "manual" | "agent_access_link" | "agent_self_register";
          permissions: Json;
          expires_at: string | null;
          last_used_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          agent_account_id?: string | null;
          name: string;
          key_hash: string;
          key_prefix: string;
          created_via?: "manual" | "agent_access_link" | "agent_self_register";
          permissions?: Json;
          expires_at?: string | null;
          last_used_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          agent_account_id?: string | null;
          name?: string;
          key_hash?: string;
          key_prefix?: string;
          created_via?: "manual" | "agent_access_link" | "agent_self_register";
          permissions?: Json;
          expires_at?: string | null;
          last_used_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      api_requests: {
        Row: {
          id: string;
          user_id: string;
          api_key_id: string | null;
          method: string;
          path: string;
          status_code: number;
          ip: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          api_key_id?: string | null;
          method: string;
          path: string;
          status_code: number;
          ip?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          api_key_id?: string | null;
          method?: string;
          path?: string;
          status_code?: number;
          ip?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      audit_log: {
        Row: {
          id: string;
          user_id: string;
          actor: string;
          api_key_id: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          before: Json | null;
          after: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          actor: string;
          api_key_id?: string | null;
          entity_type: string;
          entity_id: string;
          action: string;
          before?: Json | null;
          after?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          actor?: string;
          api_key_id?: string | null;
          entity_type?: string;
          entity_id?: string;
          action?: string;
          before?: Json | null;
          after?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          title: string;
          body: string | null;
          type: string;
          metadata: Json;
          read_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title: string;
          body?: string | null;
          type: string;
          metadata?: Json;
          read_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string;
          body?: string | null;
          type?: string;
          metadata?: Json;
          read_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_conversations: {
        Row: {
          id: string;
          user_id: string;
          title: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          title?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          title?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_messages: {
        Row: {
          id: string;
          conversation_id: string;
          user_id: string;
          role: string;
          content: string | null;
          tool_calls: Json | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          conversation_id: string;
          user_id: string;
          role: string;
          content?: string | null;
          tool_calls?: Json | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          conversation_id?: string;
          user_id?: string;
          role?: string;
          content?: string | null;
          tool_calls?: Json | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      push_subscriptions: {
        Row: {
          id: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          endpoint: string;
          p256dh: string;
          auth: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          endpoint?: string;
          p256dh?: string;
          auth?: string;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      saved_filters: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          query_json: Json;
          is_pinned: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          query_json: Json;
          is_pinned?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          query_json?: Json;
          is_pinned?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      api_idempotency_keys: {
        Row: {
          id: string;
          user_id: string;
          api_key_id: string | null;
          idempotency_key: string;
          request_path: string;
          response_status: number;
          response_body: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          api_key_id?: string | null;
          idempotency_key: string;
          request_path: string;
          response_status: number;
          response_body: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          api_key_id?: string | null;
          idempotency_key?: string;
          request_path?: string;
          response_status?: number;
          response_body?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export type ProfileRow = Database["public"]["Tables"]["profiles"]["Row"];
export type SettingsRow = Database["public"]["Tables"]["settings"]["Row"];
export type CategoryRow = Database["public"]["Tables"]["categories"]["Row"];
export type EventRow = Database["public"]["Tables"]["events"]["Row"];
export type TaskRow = Database["public"]["Tables"]["tasks"]["Row"];
export type ReminderRow = Database["public"]["Tables"]["reminders"]["Row"];
export type AuditLogRow = Database["public"]["Tables"]["audit_log"]["Row"];
export type NotificationRow = Database["public"]["Tables"]["notifications"]["Row"];
export type ApiKeyRow = Database["public"]["Tables"]["api_keys"]["Row"];
export type ApiRequestRow = Database["public"]["Tables"]["api_requests"]["Row"];
export type AgentAccessLinkRow = Database["public"]["Tables"]["agent_access_links"]["Row"];
export type AgentAccountRow = Database["public"]["Tables"]["agent_accounts"]["Row"];
export type AiConversationRow = Database["public"]["Tables"]["ai_conversations"]["Row"];
export type AiMessageRow = Database["public"]["Tables"]["ai_messages"]["Row"];
export type SavedFilterRow = Database["public"]["Tables"]["saved_filters"]["Row"];
export type PushSubscriptionRow = Database["public"]["Tables"]["push_subscriptions"]["Row"];
