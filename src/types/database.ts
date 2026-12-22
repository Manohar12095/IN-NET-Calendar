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
export type DefaultViewSetting =
  | "day"
  | "work_week"
  | "week"
  | "month"
  | "year"
  | "agenda"
  | "schedule"
  | "list"
  | "custom_range";
export type AdminRoleType = "viewer" | "editor" | "admin" | "superadmin";
export type PublicHomeMode = "cms_home" | "redirect_login";
export type EventAvailability = "busy" | "free" | "tentative" | "out_of_office";
export type EventVisibility = "default" | "public" | "private";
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
          username?: string | null;
          language?: string;
          account_status?: "active" | "suspended" | "pending_deletion";
          country_code?: string | null;
          state_code?: string | null;
          district_name?: string | null;
          city_name?: string | null;
          last_login_at?: string | null;
          last_active_at?: string | null;
          signup_source?: string;
          suspended_at?: string | null;
          suspension_reason?: string | null;
        };
        Insert: {
          id: string;
          name?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          onboarded_at?: string | null;
          created_at?: string;
          username?: string | null;
          language?: string;
          account_status?: "active" | "suspended" | "pending_deletion";
          country_code?: string | null;
          state_code?: string | null;
          district_name?: string | null;
          city_name?: string | null;
          last_login_at?: string | null;
          last_active_at?: string | null;
          signup_source?: string;
          suspended_at?: string | null;
          suspension_reason?: string | null;
        };
        Update: {
          id?: string;
          name?: string | null;
          avatar_url?: string | null;
          timezone?: string;
          onboarded_at?: string | null;
          created_at?: string;
          username?: string | null;
          language?: string;
          account_status?: "active" | "suspended" | "pending_deletion";
          country_code?: string | null;
          state_code?: string | null;
          district_name?: string | null;
          city_name?: string | null;
          last_login_at?: string | null;
          last_active_at?: string | null;
          signup_source?: string;
          suspended_at?: string | null;
          suspension_reason?: string | null;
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
          calendar_id?: string | null;
          availability?: EventAvailability;
          visibility?: EventVisibility;
          meeting_link?: string | null;
          organizer_email?: string | null;
          source_provider?: string;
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
          calendar_id?: string | null;
          availability?: EventAvailability;
          visibility?: EventVisibility;
          meeting_link?: string | null;
          organizer_email?: string | null;
          source_provider?: string;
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
          calendar_id?: string | null;
          availability?: EventAvailability;
          visibility?: EventVisibility;
          meeting_link?: string | null;
          organizer_email?: string | null;
          source_provider?: string;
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
      admin_users: {
        Row: {
          id: string;
          login_id: string;
          password_hash: string;
          display_name: string;
          email: string | null;
          role: AdminRoleType;
          is_active: boolean;
          totp_secret_enc: string | null;
          mfa_enabled: boolean;
          mfa_recovery_hashes: Json;
          sidebar_visibility: Json;
          last_login_at: string | null;
          failed_attempts: number;
          locked_until: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          login_id: string;
          password_hash: string;
          display_name?: string;
          email?: string | null;
          role?: AdminRoleType;
          is_active?: boolean;
          totp_secret_enc?: string | null;
          mfa_enabled?: boolean;
          mfa_recovery_hashes?: Json;
          sidebar_visibility?: Json;
          last_login_at?: string | null;
          failed_attempts?: number;
          locked_until?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          login_id?: string;
          password_hash?: string;
          display_name?: string;
          email?: string | null;
          role?: AdminRoleType;
          is_active?: boolean;
          totp_secret_enc?: string | null;
          mfa_enabled?: boolean;
          mfa_recovery_hashes?: Json;
          sidebar_visibility?: Json;
          last_login_at?: string | null;
          failed_attempts?: number;
          locked_until?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      admin_roles: {
        Row: { role: AdminRoleType; label: string; description: string; rank: number };
        Insert: { role: AdminRoleType; label: string; description: string; rank: number };
        Update: { role?: AdminRoleType; label?: string; description?: string; rank?: number };
        Relationships: [];
      };
      admin_permissions: {
        Row: { key: string; module: string; description: string };
        Insert: { key: string; module: string; description: string };
        Update: { key?: string; module?: string; description?: string };
        Relationships: [];
      };
      admin_role_permissions: {
        Row: { role: AdminRoleType; permission_key: string };
        Insert: { role: AdminRoleType; permission_key: string };
        Update: { role?: AdminRoleType; permission_key?: string };
        Relationships: [];
      };
      admin_sessions: {
        Row: {
          id: string;
          admin_user_id: string;
          token_hash: string;
          mfa_verified: boolean;
          ip: string | null;
          user_agent: string | null;
          expires_at: string;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id: string;
          token_hash: string;
          mfa_verified?: boolean;
          ip?: string | null;
          user_agent?: string | null;
          expires_at: string;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string;
          token_hash?: string;
          mfa_verified?: boolean;
          ip?: string | null;
          user_agent?: string | null;
          expires_at?: string;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_activity_logs: {
        Row: {
          id: string;
          admin_user_id: string | null;
          admin_login_id: string;
          action: string;
          module: string;
          target_type: string | null;
          target_id: string | null;
          reason: string | null;
          before: Json | null;
          after: Json | null;
          ip: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id?: string | null;
          admin_login_id: string;
          action: string;
          module: string;
          target_type?: string | null;
          target_id?: string | null;
          reason?: string | null;
          before?: Json | null;
          after?: Json | null;
          ip?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string | null;
          admin_login_id?: string;
          action?: string;
          module?: string;
          target_type?: string | null;
          target_id?: string | null;
          reason?: string | null;
          before?: Json | null;
          after?: Json | null;
          ip?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      system_settings: {
        Row: {
          key: string;
          admin_portal_slug: string;
          public_home_mode: PublicHomeMode;
          maintenance_mode: Json;
          business_details: Json;
          branding: Json;
          contact_details: Json;
          social_links: Json;
          seo_defaults: Json;
          privacy_cookies: Json;
          visual_sound: Json;
          forms_email: Json;
          ai_config: Json;
          security_config: Json;
          custom_code: Json;
          sidebar_config: Json;
          global_calendar_version: number;
          updated_at: string;
        };
        Insert: {
          key?: string;
          admin_portal_slug?: string;
          public_home_mode?: PublicHomeMode;
          maintenance_mode?: Json;
          business_details?: Json;
          branding?: Json;
          contact_details?: Json;
          social_links?: Json;
          seo_defaults?: Json;
          privacy_cookies?: Json;
          visual_sound?: Json;
          forms_email?: Json;
          ai_config?: Json;
          security_config?: Json;
          custom_code?: Json;
          sidebar_config?: Json;
          global_calendar_version?: number;
          updated_at?: string;
        };
        Update: {
          key?: string;
          admin_portal_slug?: string;
          public_home_mode?: PublicHomeMode;
          maintenance_mode?: Json;
          business_details?: Json;
          branding?: Json;
          contact_details?: Json;
          social_links?: Json;
          seo_defaults?: Json;
          privacy_cookies?: Json;
          visual_sound?: Json;
          forms_email?: Json;
          ai_config?: Json;
          security_config?: Json;
          custom_code?: Json;
          sidebar_config?: Json;
          global_calendar_version?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      supported_languages: {
        Row: {
          code: string;
          name: string;
          native_name: string;
          enabled: boolean;
          is_default: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          code: string;
          name: string;
          native_name: string;
          enabled?: boolean;
          is_default?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          code?: string;
          name?: string;
          native_name?: string;
          enabled?: boolean;
          is_default?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      content_registry: {
        Row: {
          type_key: string;
          label: string;
          description: string | null;
          schema_fields: Json;
          supports_seo: boolean;
          supports_tamil: boolean;
          is_system: boolean;
          sort_order: number;
          created_at: string;
        };
        Insert: {
          type_key: string;
          label: string;
          description?: string | null;
          schema_fields?: Json;
          supports_seo?: boolean;
          supports_tamil?: boolean;
          is_system?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Update: {
          type_key?: string;
          label?: string;
          description?: string | null;
          schema_fields?: Json;
          supports_seo?: boolean;
          supports_tamil?: boolean;
          is_system?: boolean;
          sort_order?: number;
          created_at?: string;
        };
        Relationships: [];
      };
      content_entries: {
        Row: {
          id: string;
          content_type: string;
          title: string;
          slug: string;
          status: "draft" | "review" | "published" | "scheduled" | "archived";
          sort_order: number;
          is_hidden: boolean;
          data: Json;
          seo: Json;
          tamil_data: Json;
          translation_status: "none" | "draft" | "reviewed" | "published";
          scheduled_at: string | null;
          published_at: string | null;
          author_admin_id: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          content_type: string;
          title: string;
          slug: string;
          status?: "draft" | "review" | "published" | "scheduled" | "archived";
          sort_order?: number;
          is_hidden?: boolean;
          data?: Json;
          seo?: Json;
          tamil_data?: Json;
          translation_status?: "none" | "draft" | "reviewed" | "published";
          scheduled_at?: string | null;
          published_at?: string | null;
          author_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          content_type?: string;
          title?: string;
          slug?: string;
          status?: "draft" | "review" | "published" | "scheduled" | "archived";
          sort_order?: number;
          is_hidden?: boolean;
          data?: Json;
          seo?: Json;
          tamil_data?: Json;
          translation_status?: "none" | "draft" | "reviewed" | "published";
          scheduled_at?: string | null;
          published_at?: string | null;
          author_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      enquiries: {
        Row: {
          id: string;
          user_id: string | null;
          name: string;
          email: string;
          subject: string;
          message: string;
          status: "new" | "read" | "in_progress" | "replied" | "resolved" | "spam" | "deleted";
          assigned_admin_id: string | null;
          spam_score: number;
          internal_notes: Json;
          source_page: string | null;
          ip_hash: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          name: string;
          email: string;
          subject: string;
          message: string;
          status?: "new" | "read" | "in_progress" | "replied" | "resolved" | "spam" | "deleted";
          assigned_admin_id?: string | null;
          spam_score?: number;
          internal_notes?: Json;
          source_page?: string | null;
          ip_hash?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          name?: string;
          email?: string;
          subject?: string;
          message?: string;
          status?: "new" | "read" | "in_progress" | "replied" | "resolved" | "spam" | "deleted";
          assigned_admin_id?: string | null;
          spam_score?: number;
          internal_notes?: Json;
          source_page?: string | null;
          ip_hash?: string | null;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      enquiry_replies: {
        Row: {
          id: string;
          enquiry_id: string;
          admin_user_id: string | null;
          body: string;
          sent_via_email: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          enquiry_id: string;
          admin_user_id?: string | null;
          body: string;
          sent_via_email?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          enquiry_id?: string;
          admin_user_id?: string | null;
          body?: string;
          sent_via_email?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      theme_definitions: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string | null;
          is_builtin: boolean;
          is_active: boolean;
          is_default: boolean;
          mode: "light" | "dark" | "system";
          tokens: Json;
          created_by_admin_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description?: string | null;
          is_builtin?: boolean;
          is_active?: boolean;
          is_default?: boolean;
          mode?: "light" | "dark" | "system";
          tokens?: Json;
          created_by_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          description?: string | null;
          is_builtin?: boolean;
          is_active?: boolean;
          is_default?: boolean;
          mode?: "light" | "dark" | "system";
          tokens?: Json;
          created_by_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      scheduled_theme_rules: {
        Row: {
          id: string;
          name: string;
          festival_key: string | null;
          theme_id: string;
          start_date: string;
          end_date: string;
          country_code: string | null;
          admin1_code: string | null;
          city: string | null;
          priority: number;
          auto_activate: boolean;
          auto_restore: boolean;
          enabled: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          festival_key?: string | null;
          theme_id: string;
          start_date: string;
          end_date: string;
          country_code?: string | null;
          admin1_code?: string | null;
          city?: string | null;
          priority?: number;
          auto_activate?: boolean;
          auto_restore?: boolean;
          enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          festival_key?: string | null;
          theme_id?: string;
          start_date?: string;
          end_date?: string;
          country_code?: string | null;
          admin1_code?: string | null;
          city?: string | null;
          priority?: number;
          auto_activate?: boolean;
          auto_restore?: boolean;
          enabled?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      visitor_sessions: {
        Row: {
          id: string;
          session_key: string;
          user_id: string | null;
          is_returning: boolean;
          entry_path: string | null;
          exit_path: string | null;
          traffic_source: string | null;
          device_category: string | null;
          os_name: string | null;
          browser_name: string | null;
          country: string | null;
          region: string | null;
          city: string | null;
          duration_seconds: number;
          page_views_count: number;
          started_at: string;
          last_seen_at: string;
        };
        Insert: {
          id?: string;
          session_key: string;
          user_id?: string | null;
          is_returning?: boolean;
          entry_path?: string | null;
          exit_path?: string | null;
          traffic_source?: string | null;
          device_category?: string | null;
          os_name?: string | null;
          browser_name?: string | null;
          country?: string | null;
          region?: string | null;
          city?: string | null;
          duration_seconds?: number;
          page_views_count?: number;
          started_at?: string;
          last_seen_at?: string;
        };
        Update: {
          id?: string;
          session_key?: string;
          user_id?: string | null;
          is_returning?: boolean;
          entry_path?: string | null;
          exit_path?: string | null;
          traffic_source?: string | null;
          device_category?: string | null;
          os_name?: string | null;
          browser_name?: string | null;
          country?: string | null;
          region?: string | null;
          city?: string | null;
          duration_seconds?: number;
          page_views_count?: number;
          started_at?: string;
          last_seen_at?: string;
        };
        Relationships: [];
      };
      visitor_events: {
        Row: {
          id: string;
          session_id: string | null;
          user_id: string | null;
          path: string;
          event_type: string;
          calendar_view: string | null;
          feature_name: string | null;
          referrer: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          session_id?: string | null;
          user_id?: string | null;
          path: string;
          event_type?: string;
          calendar_view?: string | null;
          feature_name?: string | null;
          referrer?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string | null;
          user_id?: string | null;
          path?: string;
          event_type?: string;
          calendar_view?: string | null;
          feature_name?: string | null;
          referrer?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      seo_audit_runs: {
        Row: {
          id: string;
          target_path: string;
          score: number;
          checks: Json;
          run_by_admin_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          target_path: string;
          score: number;
          checks?: Json;
          run_by_admin_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          target_path?: string;
          score?: number;
          checks?: Json;
          run_by_admin_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      application_announcements: {
        Row: {
          id: string;
          title: string;
          body: string;
          announcement_type: "global" | "country" | "state" | "district" | "festival" | "holiday" | "maintenance" | "emergency";
          audience_filter: Json;
          channels: string[];
          status: "draft" | "scheduled" | "sent" | "cancelled";
          scheduled_at: string | null;
          sent_at: string | null;
          delivered_count: number;
          created_by_admin_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          body: string;
          announcement_type?: "global" | "country" | "state" | "district" | "festival" | "holiday" | "maintenance" | "emergency";
          audience_filter?: Json;
          channels?: string[];
          status?: "draft" | "scheduled" | "sent" | "cancelled";
          scheduled_at?: string | null;
          sent_at?: string | null;
          delivered_count?: number;
          created_by_admin_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          body?: string;
          announcement_type?: "global" | "country" | "state" | "district" | "festival" | "holiday" | "maintenance" | "emergency";
          audience_filter?: Json;
          channels?: string[];
          status?: "draft" | "scheduled" | "sent" | "cancelled";
          scheduled_at?: string | null;
          sent_at?: string | null;
          delivered_count?: number;
          created_by_admin_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      system_backups: {
        Row: {
          id: string;
          label: string;
          backup_type: "manual" | "scheduled";
          status: "running" | "completed" | "failed" | "verified" | "restored";
          table_counts: Json;
          size_bytes: number;
          checksum_sha256: string;
          storage_path: string | null;
          snapshot_json: Json | null;
          created_by_admin_id: string | null;
          verified_at: string | null;
          restored_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          label: string;
          backup_type?: "manual" | "scheduled";
          status?: "running" | "completed" | "failed" | "verified" | "restored";
          table_counts?: Json;
          size_bytes?: number;
          checksum_sha256: string;
          storage_path?: string | null;
          snapshot_json?: Json | null;
          created_by_admin_id?: string | null;
          verified_at?: string | null;
          restored_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          label?: string;
          backup_type?: "manual" | "scheduled";
          status?: "running" | "completed" | "failed" | "verified" | "restored";
          table_counts?: Json;
          size_bytes?: number;
          checksum_sha256?: string;
          storage_path?: string | null;
          snapshot_json?: Json | null;
          created_by_admin_id?: string | null;
          verified_at?: string | null;
          restored_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      system_health_snapshots: {
        Row: { id: string; overall_status: "healthy" | "degraded" | "down"; checks: Json; created_at: string };
        Insert: { id?: string; overall_status: "healthy" | "degraded" | "down"; checks?: Json; created_at?: string };
        Update: { id?: string; overall_status?: "healthy" | "degraded" | "down"; checks?: Json; created_at?: string };
        Relationships: [];
      };
      countries: {
        Row: {
          code: string;
          iso3: string | null;
          name: string;
          native_name: string | null;
          default_timezone: string;
          default_calendar_system: string;
          active: boolean;
          created_at: string;
        };
        Insert: {
          code: string;
          iso3?: string | null;
          name: string;
          native_name?: string | null;
          default_timezone?: string;
          default_calendar_system?: string;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          code?: string;
          iso3?: string | null;
          name?: string;
          native_name?: string | null;
          default_timezone?: string;
          default_calendar_system?: string;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      administrative_regions: {
        Row: {
          id: string;
          country_code: string;
          admin1_code: string;
          name: string;
          region_type: string;
          default_timezone: string | null;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          country_code: string;
          admin1_code: string;
          name: string;
          region_type?: string;
          default_timezone?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          country_code?: string;
          admin1_code?: string;
          name?: string;
          region_type?: string;
          default_timezone?: string | null;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      districts: {
        Row: {
          id: string;
          country_code: string;
          region_id: string | null;
          admin2_code: string;
          name: string;
          active: boolean;
          merged_into_id: string | null;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          country_code: string;
          region_id?: string | null;
          admin2_code: string;
          name: string;
          active?: boolean;
          merged_into_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          country_code?: string;
          region_id?: string | null;
          admin2_code?: string;
          name?: string;
          active?: boolean;
          merged_into_id?: string | null;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      municipalities: {
        Row: {
          id: string;
          district_id: string;
          admin3_code: string | null;
          name: string;
          municipality_type: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          district_id: string;
          admin3_code?: string | null;
          name: string;
          municipality_type?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          district_id?: string;
          admin3_code?: string | null;
          name?: string;
          municipality_type?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      localities: {
        Row: {
          id: string;
          country_code: string;
          region_id: string | null;
          district_id: string | null;
          municipality_id: string | null;
          name: string;
          venue_name: string | null;
          latitude: number | null;
          longitude: number | null;
          time_zone: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          country_code: string;
          region_id?: string | null;
          district_id?: string | null;
          municipality_id?: string | null;
          name: string;
          venue_name?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          time_zone?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          country_code?: string;
          region_id?: string | null;
          district_id?: string | null;
          municipality_id?: string | null;
          name?: string;
          venue_name?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          time_zone?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      location_timezones: {
        Row: { id: string; country_code: string; admin1_code: string | null; time_zone: string; is_primary: boolean };
        Insert: { id?: string; country_code: string; admin1_code?: string | null; time_zone: string; is_primary?: boolean };
        Update: { id?: string; country_code?: string; admin1_code?: string | null; time_zone?: string; is_primary?: boolean };
        Relationships: [];
      };
      global_calendars: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string | null;
          calendar_type: "global" | "country" | "state" | "district" | "city" | "religious" | "cultural" | "observance" | "sports" | "custom";
          default_calendar_system: string;
          country_code: string | null;
          region_id: string | null;
          is_active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description?: string | null;
          calendar_type?: "global" | "country" | "state" | "district" | "city" | "religious" | "cultural" | "observance" | "sports" | "custom";
          default_calendar_system?: string;
          country_code?: string | null;
          region_id?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          slug?: string;
          name?: string;
          description?: string | null;
          calendar_type?: "global" | "country" | "state" | "district" | "city" | "religious" | "cultural" | "observance" | "sports" | "custom";
          default_calendar_system?: string;
          country_code?: string | null;
          region_id?: string | null;
          is_active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      event_categories_global: {
        Row: { slug: string; name: string; color: string; layer_key: string; is_sensitive: boolean; sort_order: number };
        Insert: { slug: string; name: string; color?: string; layer_key: string; is_sensitive?: boolean; sort_order?: number };
        Update: { slug?: string; name?: string; color?: string; layer_key?: string; is_sensitive?: boolean; sort_order?: number };
        Relationships: [];
      };
      calendar_events: {
        Row: {
          id: string;
          event_key: string;
          global_calendar_id: string | null;
          canonical_name: string;
          local_name: string | null;
          alternate_names: string[];
          description: string | null;
          event_family: string | null;
          parent_event_id: string | null;
          country_code: string | null;
          admin1_code: string | null;
          state_or_province: string | null;
          admin2_code: string | null;
          district_or_county: string | null;
          admin3_code: string | null;
          municipality: string | null;
          locality: string | null;
          venue: string | null;
          latitude: number | null;
          longitude: number | null;
          location_precision: string;
          time_zone: string;
          calendar_system: string;
          date_rule: string;
          start_date_rule: string | null;
          end_date_rule: string | null;
          start_date_year: number | null;
          end_date_year: number | null;
          recurrence: string;
          recurrence_interval: number;
          date_precision: string;
          date_confidence: string;
          local_authority: string | null;
          sunset_start: boolean;
          calculation_method: string | null;
          event_type: string;
          category_slug: string | null;
          official_status: string;
          holiday_scope: string;
          religious_tradition: string | null;
          event_visibility: "published" | "hidden" | "draft" | "discontinued";
          is_published: boolean;
          region_tags: string[];
          language_tags: string[];
          organizer: string | null;
          source_url: string | null;
          source_type: string | null;
          source_published_at: string | null;
          source_volume: string | null;
          verified_at: string | null;
          verified_by: string | null;
          confidence: string;
          notes: string | null;
          raw_source_text: string | null;
          valid_from: string | null;
          valid_to: string | null;
          version: number;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          event_key: string;
          global_calendar_id?: string | null;
          canonical_name: string;
          local_name?: string | null;
          alternate_names?: string[];
          description?: string | null;
          event_family?: string | null;
          parent_event_id?: string | null;
          country_code?: string | null;
          admin1_code?: string | null;
          state_or_province?: string | null;
          admin2_code?: string | null;
          district_or_county?: string | null;
          admin3_code?: string | null;
          municipality?: string | null;
          locality?: string | null;
          venue?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          location_precision?: string;
          time_zone?: string;
          calendar_system?: string;
          date_rule: string;
          start_date_rule?: string | null;
          end_date_rule?: string | null;
          start_date_year?: number | null;
          end_date_year?: number | null;
          recurrence?: string;
          recurrence_interval?: number;
          date_precision?: string;
          date_confidence?: string;
          local_authority?: string | null;
          sunset_start?: boolean;
          calculation_method?: string | null;
          event_type?: string;
          category_slug?: string | null;
          official_status?: string;
          holiday_scope?: string;
          religious_tradition?: string | null;
          event_visibility?: "published" | "hidden" | "draft" | "discontinued";
          is_published?: boolean;
          region_tags?: string[];
          language_tags?: string[];
          organizer?: string | null;
          source_url?: string | null;
          source_type?: string | null;
          source_published_at?: string | null;
          source_volume?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
          confidence?: string;
          notes?: string | null;
          raw_source_text?: string | null;
          valid_from?: string | null;
          valid_to?: string | null;
          version?: number;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          event_key?: string;
          global_calendar_id?: string | null;
          canonical_name?: string;
          local_name?: string | null;
          alternate_names?: string[];
          description?: string | null;
          event_family?: string | null;
          parent_event_id?: string | null;
          country_code?: string | null;
          admin1_code?: string | null;
          state_or_province?: string | null;
          admin2_code?: string | null;
          district_or_county?: string | null;
          admin3_code?: string | null;
          municipality?: string | null;
          locality?: string | null;
          venue?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          location_precision?: string;
          time_zone?: string;
          calendar_system?: string;
          date_rule?: string;
          start_date_rule?: string | null;
          end_date_rule?: string | null;
          start_date_year?: number | null;
          end_date_year?: number | null;
          recurrence?: string;
          recurrence_interval?: number;
          date_precision?: string;
          date_confidence?: string;
          local_authority?: string | null;
          sunset_start?: boolean;
          calculation_method?: string | null;
          event_type?: string;
          category_slug?: string | null;
          official_status?: string;
          holiday_scope?: string;
          religious_tradition?: string | null;
          event_visibility?: "published" | "hidden" | "draft" | "discontinued";
          is_published?: boolean;
          region_tags?: string[];
          language_tags?: string[];
          organizer?: string | null;
          source_url?: string | null;
          source_type?: string | null;
          source_published_at?: string | null;
          source_volume?: string | null;
          verified_at?: string | null;
          verified_by?: string | null;
          confidence?: string;
          notes?: string | null;
          raw_source_text?: string | null;
          valid_from?: string | null;
          valid_to?: string | null;
          version?: number;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      calendar_event_instances: {
        Row: {
          id: string;
          event_id: string;
          calendar_year: number;
          local_start_date: string;
          local_end_date: string;
          start_time: string | null;
          end_time: string | null;
          time_zone: string;
          publication_status: "published" | "hidden" | "draft" | "cancelled";
          confirmation_status: "confirmed" | "provisional" | "traditional-window" | "organizer-pending" | "disputed";
          source_for_this_year: string | null;
          is_exception_override: boolean;
          notes: string | null;
          last_verified_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          calendar_year: number;
          local_start_date: string;
          local_end_date: string;
          start_time?: string | null;
          end_time?: string | null;
          time_zone?: string;
          publication_status?: "published" | "hidden" | "draft" | "cancelled";
          confirmation_status?: "confirmed" | "provisional" | "traditional-window" | "organizer-pending" | "disputed";
          source_for_this_year?: string | null;
          is_exception_override?: boolean;
          notes?: string | null;
          last_verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          calendar_year?: number;
          local_start_date?: string;
          local_end_date?: string;
          start_time?: string | null;
          end_time?: string | null;
          time_zone?: string;
          publication_status?: "published" | "hidden" | "draft" | "cancelled";
          confirmation_status?: "confirmed" | "provisional" | "traditional-window" | "organizer-pending" | "disputed";
          source_for_this_year?: string | null;
          is_exception_override?: boolean;
          notes?: string | null;
          last_verified_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      event_aliases: {
        Row: { id: string; event_id: string; alias_name: string; language_code: string | null };
        Insert: { id?: string; event_id: string; alias_name: string; language_code?: string | null };
        Update: { id?: string; event_id?: string; alias_name?: string; language_code?: string | null };
        Relationships: [];
      };
      event_locations: {
        Row: { id: string; event_id: string; country_code: string | null; region_id: string | null; district_id: string | null; locality_id: string | null; is_primary: boolean };
        Insert: { id?: string; event_id: string; country_code?: string | null; region_id?: string | null; district_id?: string | null; locality_id?: string | null; is_primary?: boolean };
        Update: { id?: string; event_id?: string; country_code?: string | null; region_id?: string | null; district_id?: string | null; locality_id?: string | null; is_primary?: boolean };
        Relationships: [];
      };
      event_sources: {
        Row: {
          id: string;
          event_id: string | null;
          source_title: string;
          source_url: string;
          source_type: string | null;
          priority_rank: number;
          source_volume: string | null;
          published_at: string | null;
          checked_at: string;
        };
        Insert: {
          id?: string;
          event_id?: string | null;
          source_title: string;
          source_url: string;
          source_type?: string | null;
          priority_rank?: number;
          source_volume?: string | null;
          published_at?: string | null;
          checked_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string | null;
          source_title?: string;
          source_url?: string;
          source_type?: string | null;
          priority_rank?: number;
          source_volume?: string | null;
          published_at?: string | null;
          checked_at?: string;
        };
        Relationships: [];
      };
      event_recurrence_rules: {
        Row: {
          id: string;
          event_id: string;
          rule_type: string;
          rrule_expression: string | null;
          lunar_month: number | null;
          lunar_day: number | null;
          weekday_rule: string | null;
          offset_days: number | null;
          notes: string | null;
        };
        Insert: {
          id?: string;
          event_id: string;
          rule_type: string;
          rrule_expression?: string | null;
          lunar_month?: number | null;
          lunar_day?: number | null;
          weekday_rule?: string | null;
          offset_days?: number | null;
          notes?: string | null;
        };
        Update: {
          id?: string;
          event_id?: string;
          rule_type?: string;
          rrule_expression?: string | null;
          lunar_month?: number | null;
          lunar_day?: number | null;
          weekday_rule?: string | null;
          offset_days?: number | null;
          notes?: string | null;
        };
        Relationships: [];
      };
      event_date_claims: {
        Row: {
          id: string;
          event_id: string;
          calendar_year: number;
          proposed_start_date: string;
          proposed_end_date: string;
          source_name: string;
          source_url: string | null;
          source_priority: number;
          status: "pending" | "accepted" | "rejected" | "superseded";
          resolution_note: string | null;
          resolved_by_admin_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          calendar_year: number;
          proposed_start_date: string;
          proposed_end_date: string;
          source_name: string;
          source_url?: string | null;
          source_priority?: number;
          status?: "pending" | "accepted" | "rejected" | "superseded";
          resolution_note?: string | null;
          resolved_by_admin_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          calendar_year?: number;
          proposed_start_date?: string;
          proposed_end_date?: string;
          source_name?: string;
          source_url?: string | null;
          source_priority?: number;
          status?: "pending" | "accepted" | "rejected" | "superseded";
          resolution_note?: string | null;
          resolved_by_admin_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      event_change_history: {
        Row: {
          id: string;
          event_id: string;
          instance_id: string | null;
          update_scope: "this_year" | "future_instances" | "entire_rule" | "special_exception" | "discontinue" | "create" | "delete";
          old_value: Json | null;
          new_value: Json | null;
          reason: string | null;
          admin_user_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          instance_id?: string | null;
          update_scope: "this_year" | "future_instances" | "entire_rule" | "special_exception" | "discontinue" | "create" | "delete";
          old_value?: Json | null;
          new_value?: Json | null;
          reason?: string | null;
          admin_user_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          event_id?: string;
          instance_id?: string | null;
          update_scope?: "this_year" | "future_instances" | "entire_rule" | "special_exception" | "discontinue" | "create" | "delete";
          old_value?: Json | null;
          new_value?: Json | null;
          reason?: string | null;
          admin_user_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      event_import_batches: {
        Row: {
          id: string;
          source_label: string;
          volumes_included: string[];
          status: "preview" | "approved" | "importing" | "completed" | "rejected" | "failed";
          total_detected: number;
          total_new: number;
          total_duplicates: number;
          total_updated: number;
          total_conflicts: number;
          total_manual_review: number;
          total_succeeded: number;
          total_failed: number;
          summary: Json;
          created_by_admin_id: string | null;
          created_at: string;
          completed_at: string | null;
        };
        Insert: {
          id?: string;
          source_label: string;
          volumes_included?: string[];
          status?: "preview" | "approved" | "importing" | "completed" | "rejected" | "failed";
          total_detected?: number;
          total_new?: number;
          total_duplicates?: number;
          total_updated?: number;
          total_conflicts?: number;
          total_manual_review?: number;
          total_succeeded?: number;
          total_failed?: number;
          summary?: Json;
          created_by_admin_id?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Update: {
          id?: string;
          source_label?: string;
          volumes_included?: string[];
          status?: "preview" | "approved" | "importing" | "completed" | "rejected" | "failed";
          total_detected?: number;
          total_new?: number;
          total_duplicates?: number;
          total_updated?: number;
          total_conflicts?: number;
          total_manual_review?: number;
          total_succeeded?: number;
          total_failed?: number;
          summary?: Json;
          created_by_admin_id?: string | null;
          created_at?: string;
          completed_at?: string | null;
        };
        Relationships: [];
      };
      event_import_items: {
        Row: {
          id: string;
          batch_id: string;
          event_key: string;
          canonical_name: string;
          action: "new" | "update" | "duplicate_skipped" | "conflict" | "manual_review";
          status: "pending" | "imported" | "rejected" | "failed";
          payload: Json;
          conflict_detail: string | null;
          error_message: string | null;
          target_event_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          batch_id: string;
          event_key: string;
          canonical_name: string;
          action: "new" | "update" | "duplicate_skipped" | "conflict" | "manual_review";
          status?: "pending" | "imported" | "rejected" | "failed";
          payload: Json;
          conflict_detail?: string | null;
          error_message?: string | null;
          target_event_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          batch_id?: string;
          event_key?: string;
          canonical_name?: string;
          action?: "new" | "update" | "duplicate_skipped" | "conflict" | "manual_review";
          status?: "pending" | "imported" | "rejected" | "failed";
          payload?: Json;
          conflict_detail?: string | null;
          error_message?: string | null;
          target_event_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_location_preferences: {
        Row: {
          user_id: string;
          country_code: string | null;
          country_name: string | null;
          admin1_code: string | null;
          state_name: string | null;
          district_id: string | null;
          district_name: string | null;
          city: string | null;
          locality: string | null;
          time_zone: string;
          location_permission_status: "manual" | "granted" | "denied" | "skipped";
          approx_country: string | null;
          approx_region: string | null;
          approx_city: string | null;
          source_kind: "user_selected" | "device_assisted" | "ip_coarse";
          updated_at: string;
        };
        Insert: {
          user_id: string;
          country_code?: string | null;
          country_name?: string | null;
          admin1_code?: string | null;
          state_name?: string | null;
          district_id?: string | null;
          district_name?: string | null;
          city?: string | null;
          locality?: string | null;
          time_zone?: string;
          location_permission_status?: "manual" | "granted" | "denied" | "skipped";
          approx_country?: string | null;
          approx_region?: string | null;
          approx_city?: string | null;
          source_kind?: "user_selected" | "device_assisted" | "ip_coarse";
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          country_code?: string | null;
          country_name?: string | null;
          admin1_code?: string | null;
          state_name?: string | null;
          district_id?: string | null;
          district_name?: string | null;
          city?: string | null;
          locality?: string | null;
          time_zone?: string;
          location_permission_status?: "manual" | "granted" | "denied" | "skipped";
          approx_country?: string | null;
          approx_region?: string | null;
          approx_city?: string | null;
          source_kind?: "user_selected" | "device_assisted" | "ip_coarse";
          updated_at?: string;
        };
        Relationships: [];
      };
      user_location_history: {
        Row: {
          id: string;
          user_id: string;
          country_code: string | null;
          state_name: string | null;
          district_name: string | null;
          city: string | null;
          time_zone: string | null;
          change_source: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          country_code?: string | null;
          state_name?: string | null;
          district_name?: string | null;
          city?: string | null;
          time_zone?: string | null;
          change_source?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          country_code?: string | null;
          state_name?: string | null;
          district_name?: string | null;
          city?: string | null;
          time_zone?: string | null;
          change_source?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      user_saved_locations: {
        Row: {
          id: string;
          user_id: string;
          label: string;
          country_code: string | null;
          country_name: string | null;
          admin1_code: string | null;
          state_name: string | null;
          district_name: string | null;
          city: string | null;
          time_zone: string;
          is_primary: boolean;
          is_travel: boolean;
          active_from: string | null;
          active_to: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          label: string;
          country_code?: string | null;
          country_name?: string | null;
          admin1_code?: string | null;
          state_name?: string | null;
          district_name?: string | null;
          city?: string | null;
          time_zone?: string;
          is_primary?: boolean;
          is_travel?: boolean;
          active_from?: string | null;
          active_to?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          label?: string;
          country_code?: string | null;
          country_name?: string | null;
          admin1_code?: string | null;
          state_name?: string | null;
          district_name?: string | null;
          city?: string | null;
          time_zone?: string;
          is_primary?: boolean;
          is_travel?: boolean;
          active_from?: string | null;
          active_to?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_calendar_preferences: {
        Row: {
          user_id: string;
          enabled_layers: Json;
          selected_theme_id: string | null;
          allow_festival_auto_theme: boolean;
          working_hours: Json;
          sound_enabled: boolean;
          default_event_duration_min: number;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          enabled_layers?: Json;
          selected_theme_id?: string | null;
          allow_festival_auto_theme?: boolean;
          working_hours?: Json;
          sound_enabled?: boolean;
          default_event_duration_min?: number;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          enabled_layers?: Json;
          selected_theme_id?: string | null;
          allow_festival_auto_theme?: boolean;
          working_hours?: Json;
          sound_enabled?: boolean;
          default_event_duration_min?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_event_category_preferences: {
        Row: { id: string; user_id: string; category_slug: string; enabled: boolean; notify_before_minutes: number | null };
        Insert: { id?: string; user_id: string; category_slug: string; enabled?: boolean; notify_before_minutes?: number | null };
        Update: { id?: string; user_id?: string; category_slug?: string; enabled?: boolean; notify_before_minutes?: number | null };
        Relationships: [];
      };
      user_event_overrides: {
        Row: {
          id: string;
          user_id: string;
          global_event_id: string;
          is_hidden: boolean;
          is_saved: boolean;
          personal_note: string | null;
          custom_reminder_minutes: number | null;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          global_event_id: string;
          is_hidden?: boolean;
          is_saved?: boolean;
          personal_note?: string | null;
          custom_reminder_minutes?: number | null;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          global_event_id?: string;
          is_hidden?: boolean;
          is_saved?: boolean;
          personal_note?: string | null;
          custom_reminder_minutes?: number | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_recommendation_preferences: {
        Row: {
          user_id: string;
          interested_tags: string[];
          excluded_tags: string[];
          max_recommendations: number;
          include_travel_locations: boolean;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          interested_tags?: string[];
          excluded_tags?: string[];
          max_recommendations?: number;
          include_travel_locations?: boolean;
          updated_at?: string;
        };
        Update: {
          user_id?: string;
          interested_tags?: string[];
          excluded_tags?: string[];
          max_recommendations?: number;
          include_travel_locations?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      user_activity_logs: {
        Row: {
          id: string;
          user_id: string;
          activity_type: string;
          entity_type: string | null;
          entity_id: string | null;
          summary: string;
          device_label: string | null;
          ip: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          activity_type: string;
          entity_type?: string | null;
          entity_id?: string | null;
          summary: string;
          device_label?: string | null;
          ip?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          activity_type?: string;
          entity_type?: string | null;
          entity_id?: string | null;
          summary?: string;
          device_label?: string | null;
          ip?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [];
      };
      user_login_history: {
        Row: {
          id: string;
          user_id: string | null;
          email: string | null;
          auth_method: string;
          success: boolean;
          suspicious: boolean;
          failure_reason: string | null;
          ip: string | null;
          user_agent: string | null;
          approx_location: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          email?: string | null;
          auth_method?: string;
          success?: boolean;
          suspicious?: boolean;
          failure_reason?: string | null;
          ip?: string | null;
          user_agent?: string | null;
          approx_location?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          email?: string | null;
          auth_method?: string;
          success?: boolean;
          suspicious?: boolean;
          failure_reason?: string | null;
          ip?: string | null;
          user_agent?: string | null;
          approx_location?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_device_sessions: {
        Row: {
          id: string;
          user_id: string;
          session_key: string;
          device_name: string | null;
          os_name: string | null;
          browser_name: string | null;
          ip: string | null;
          approx_location: string | null;
          last_active_at: string;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          session_key: string;
          device_name?: string | null;
          os_name?: string | null;
          browser_name?: string | null;
          ip?: string | null;
          approx_location?: string | null;
          last_active_at?: string;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          session_key?: string;
          device_name?: string | null;
          os_name?: string | null;
          browser_name?: string | null;
          ip?: string | null;
          approx_location?: string | null;
          last_active_at?: string;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      consent_records: {
        Row: {
          id: string;
          user_id: string | null;
          session_key: string | null;
          consent_type: "privacy_policy" | "analytics" | "location_device" | "marketing_email" | "announcements" | "cookies_optional";
          granted: boolean;
          purpose: string | null;
          policy_version: string | null;
          ip: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          session_key?: string | null;
          consent_type: "privacy_policy" | "analytics" | "location_device" | "marketing_email" | "announcements" | "cookies_optional";
          granted: boolean;
          purpose?: string | null;
          policy_version?: string | null;
          ip?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          session_key?: string | null;
          consent_type?: "privacy_policy" | "analytics" | "location_device" | "marketing_email" | "announcements" | "cookies_optional";
          granted?: boolean;
          purpose?: string | null;
          policy_version?: string | null;
          ip?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      admin_support_access_logs: {
        Row: {
          id: string;
          admin_user_id: string | null;
          target_user_id: string;
          scope: "calendar_events" | "tasks" | "ai_conversations" | "profile_diagnostics";
          reason_code: string;
          notes: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          admin_user_id?: string | null;
          target_user_id: string;
          scope: "calendar_events" | "tasks" | "ai_conversations" | "profile_diagnostics";
          reason_code: string;
          notes?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          admin_user_id?: string | null;
          target_user_id?: string;
          scope?: "calendar_events" | "tasks" | "ai_conversations" | "profile_diagnostics";
          reason_code?: string;
          notes?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      user_calendars: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          description: string | null;
          color: string;
          calendar_kind: "personal" | "work" | "college" | "business" | "family" | "birthdays" | "holidays" | "festivals" | "projects" | "travel" | "external" | "custom";
          is_visible: boolean;
          is_favorite: boolean;
          is_default: boolean;
          notification_config: Json;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          description?: string | null;
          color?: string;
          calendar_kind?: "personal" | "work" | "college" | "business" | "family" | "birthdays" | "holidays" | "festivals" | "projects" | "travel" | "external" | "custom";
          is_visible?: boolean;
          is_favorite?: boolean;
          is_default?: boolean;
          notification_config?: Json;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          description?: string | null;
          color?: string;
          calendar_kind?: "personal" | "work" | "college" | "business" | "family" | "birthdays" | "holidays" | "festivals" | "projects" | "travel" | "external" | "custom";
          is_visible?: boolean;
          is_favorite?: boolean;
          is_default?: boolean;
          notification_config?: Json;
          created_at?: string;
          updated_at?: string;
          deleted_at?: string | null;
        };
        Relationships: [];
      };
      calendar_shares: {
        Row: {
          id: string;
          calendar_id: string;
          owner_user_id: string;
          shared_with_user_id: string | null;
          shared_with_email: string;
          permission: "free_busy" | "read" | "edit" | "manage";
          accepted_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          calendar_id: string;
          owner_user_id: string;
          shared_with_user_id?: string | null;
          shared_with_email: string;
          permission?: "free_busy" | "read" | "edit" | "manage";
          accepted_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          calendar_id?: string;
          owner_user_id?: string;
          shared_with_user_id?: string | null;
          shared_with_email?: string;
          permission?: "free_busy" | "read" | "edit" | "manage";
          accepted_at?: string | null;
          revoked_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      event_attendees: {
        Row: {
          id: string;
          event_id: string;
          owner_user_id: string;
          attendee_user_id: string | null;
          email: string;
          name: string | null;
          role: "organizer" | "required" | "optional";
          rsvp_status: "pending" | "accepted" | "declined" | "tentative";
          invite_token_hash: string | null;
          invited_at: string;
          responded_at: string | null;
        };
        Insert: {
          id?: string;
          event_id: string;
          owner_user_id: string;
          attendee_user_id?: string | null;
          email: string;
          name?: string | null;
          role?: "organizer" | "required" | "optional";
          rsvp_status?: "pending" | "accepted" | "declined" | "tentative";
          invite_token_hash?: string | null;
          invited_at?: string;
          responded_at?: string | null;
        };
        Update: {
          id?: string;
          event_id?: string;
          owner_user_id?: string;
          attendee_user_id?: string | null;
          email?: string;
          name?: string | null;
          role?: "organizer" | "required" | "optional";
          rsvp_status?: "pending" | "accepted" | "declined" | "tentative";
          invite_token_hash?: string | null;
          invited_at?: string;
          responded_at?: string | null;
        };
        Relationships: [];
      };
      event_templates: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          title: string;
          description: string | null;
          duration_minutes: number;
          location: string | null;
          meeting_link: string | null;
          color: string | null;
          availability: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          name: string;
          title: string;
          description?: string | null;
          duration_minutes?: number;
          location?: string | null;
          meeting_link?: string | null;
          color?: string | null;
          availability?: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          name?: string;
          title?: string;
          description?: string | null;
          duration_minutes?: number;
          location?: string | null;
          meeting_link?: string | null;
          color?: string | null;
          availability?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      scheduling_links: {
        Row: {
          id: string;
          user_id: string;
          slug: string;
          title: string;
          description: string | null;
          duration_minutes: number;
          calendar_id: string | null;
          working_hours: Json;
          active: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          slug: string;
          title: string;
          description?: string | null;
          duration_minutes?: number;
          calendar_id?: string | null;
          working_hours?: Json;
          active?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          slug?: string;
          title?: string;
          description?: string | null;
          duration_minutes?: number;
          calendar_id?: string | null;
          working_hours?: Json;
          active?: boolean;
          created_at?: string;
        };
        Relationships: [];
      };
      external_calendar_connections: {
        Row: {
          id: string;
          user_id: string;
          provider: "google_calendar" | "outlook_calendar";
          account_email: string;
          display_name: string | null;
          secrets_enc: string;
          scopes: string | null;
          status: "connected" | "error" | "revoked" | "disconnected";
          last_sync_at: string | null;
          last_success_at: string | null;
          last_error: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          provider: "google_calendar" | "outlook_calendar";
          account_email: string;
          display_name?: string | null;
          secrets_enc: string;
          scopes?: string | null;
          status?: "connected" | "error" | "revoked" | "disconnected";
          last_sync_at?: string | null;
          last_success_at?: string | null;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          provider?: "google_calendar" | "outlook_calendar";
          account_email?: string;
          display_name?: string | null;
          secrets_enc?: string;
          scopes?: string | null;
          status?: "connected" | "error" | "revoked" | "disconnected";
          last_sync_at?: string | null;
          last_success_at?: string | null;
          last_error?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      external_calendar_mappings: {
        Row: {
          id: string;
          user_id: string;
          connection_id: string;
          external_calendar_id: string;
          external_calendar_name: string;
          local_calendar_id: string | null;
          sync_direction: "read_only" | "two_way";
          sync_enabled: boolean;
          sync_token: string | null;
          delta_link: string | null;
          last_synced_at: string | null;
          last_error: string | null;
        };
        Insert: {
          id?: string;
          user_id: string;
          connection_id: string;
          external_calendar_id: string;
          external_calendar_name: string;
          local_calendar_id?: string | null;
          sync_direction?: "read_only" | "two_way";
          sync_enabled?: boolean;
          sync_token?: string | null;
          delta_link?: string | null;
          last_synced_at?: string | null;
          last_error?: string | null;
        };
        Update: {
          id?: string;
          user_id?: string;
          connection_id?: string;
          external_calendar_id?: string;
          external_calendar_name?: string;
          local_calendar_id?: string | null;
          sync_direction?: "read_only" | "two_way";
          sync_enabled?: boolean;
          sync_token?: string | null;
          delta_link?: string | null;
          last_synced_at?: string | null;
          last_error?: string | null;
        };
        Relationships: [];
      };
      external_event_mappings: {
        Row: {
          id: string;
          user_id: string;
          connection_id: string;
          mapping_id: string;
          local_event_id: string;
          external_event_id: string;
          owner_system: "local" | "google_calendar" | "outlook_calendar";
          etag: string | null;
          last_synced_hash: string | null;
          conflict_state: "clean" | "conflict" | "retry";
          last_synced_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          connection_id: string;
          mapping_id: string;
          local_event_id: string;
          external_event_id: string;
          owner_system?: "local" | "google_calendar" | "outlook_calendar";
          etag?: string | null;
          last_synced_hash?: string | null;
          conflict_state?: "clean" | "conflict" | "retry";
          last_synced_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          connection_id?: string;
          mapping_id?: string;
          local_event_id?: string;
          external_event_id?: string;
          owner_system?: "local" | "google_calendar" | "outlook_calendar";
          etag?: string | null;
          last_synced_hash?: string | null;
          conflict_state?: "clean" | "conflict" | "retry";
          last_synced_at?: string;
        };
        Relationships: [];
      };
      calendar_sync_jobs: {
        Row: {
          id: string;
          user_id: string;
          connection_id: string;
          status: "pending" | "running" | "completed" | "failed";
          pulled_count: number;
          pushed_count: number;
          conflicts_count: number;
          error_message: string | null;
          started_at: string | null;
          finished_at: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          connection_id: string;
          status?: "pending" | "running" | "completed" | "failed";
          pulled_count?: number;
          pushed_count?: number;
          conflicts_count?: number;
          error_message?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          connection_id?: string;
          status?: "pending" | "running" | "completed" | "failed";
          pulled_count?: number;
          pushed_count?: number;
          conflicts_count?: number;
          error_message?: string | null;
          started_at?: string | null;
          finished_at?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
      calendar_sync_logs: {
        Row: {
          id: string;
          user_id: string;
          connection_id: string;
          job_id: string | null;
          level: "info" | "warn" | "error";
          message: string;
          detail: Json | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          connection_id: string;
          job_id?: string | null;
          level?: "info" | "warn" | "error";
          message: string;
          detail?: Json | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          connection_id?: string;
          job_id?: string | null;
          level?: "info" | "warn" | "error";
          message?: string;
          detail?: Json | null;
          created_at?: string;
        };
        Relationships: [];
      };
      ai_knowledge_base: {
        Row: {
          id: string;
          title: string;
          question_pattern: string | null;
          answer_en: string;
          answer_ta: string | null;
          tags: string[];
          is_active: boolean;
          source_admin_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          question_pattern?: string | null;
          answer_en: string;
          answer_ta?: string | null;
          tags?: string[];
          is_active?: boolean;
          source_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          question_pattern?: string | null;
          answer_en?: string;
          answer_ta?: string | null;
          tags?: string[];
          is_active?: boolean;
          source_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ai_unanswered_questions: {
        Row: {
          id: string;
          user_id: string | null;
          conversation_id: string | null;
          question: string;
          user_language: string;
          ai_response: string | null;
          failure_reason: string | null;
          confidence: number | null;
          status: "unresolved" | "reviewed" | "answered" | "added_to_kb";
          kb_entry_id: string | null;
          reviewed_by_admin_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string | null;
          conversation_id?: string | null;
          question: string;
          user_language?: string;
          ai_response?: string | null;
          failure_reason?: string | null;
          confidence?: number | null;
          status?: "unresolved" | "reviewed" | "answered" | "added_to_kb";
          kb_entry_id?: string | null;
          reviewed_by_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string | null;
          conversation_id?: string | null;
          question?: string;
          user_language?: string;
          ai_response?: string | null;
          failure_reason?: string | null;
          confidence?: number | null;
          status?: "unresolved" | "reviewed" | "answered" | "added_to_kb";
          kb_entry_id?: string | null;
          reviewed_by_admin_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      verify_admin_password: {
        Args: { p_login_id: string; p_plain_password: string };
        Returns: boolean;
      };
    };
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
export type AdminUserRow = Database["public"]["Tables"]["admin_users"]["Row"];
export type SystemSettingsRow = Database["public"]["Tables"]["system_settings"]["Row"];
export type ContentEntryRow = Database["public"]["Tables"]["content_entries"]["Row"];
export type EnquiryRow = Database["public"]["Tables"]["enquiries"]["Row"];
export type ThemeDefinitionRow = Database["public"]["Tables"]["theme_definitions"]["Row"];
export type ScheduledThemeRuleRow = Database["public"]["Tables"]["scheduled_theme_rules"]["Row"];
export type GlobalCalendarEventRow = Database["public"]["Tables"]["calendar_events"]["Row"];
export type GlobalCalendarInstanceRow = Database["public"]["Tables"]["calendar_event_instances"]["Row"];
export type UserCalendarRow = Database["public"]["Tables"]["user_calendars"]["Row"];
export type CountryRow = Database["public"]["Tables"]["countries"]["Row"];
export type AdministrativeRegionRow = Database["public"]["Tables"]["administrative_regions"]["Row"];
export type DistrictRow = Database["public"]["Tables"]["districts"]["Row"];
