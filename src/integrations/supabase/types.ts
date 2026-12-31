export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

/**
 * Shape returned by the `get_dashboard_stats(uuid)` RPC (jsonb).
 * Kept nullable on purpose: the UI must render "—" instead of NaN/null.
 */
export type DashboardStats = {
  open_alerts: number | null;
  machines_idle: number | null;
  total_machines: number | null;
  compliance_rate: number | null;
  critical_alerts: number | null;
  active_operators: number | null;
  machines_offline: number | null;
  machines_working: number | null;
  today_checklists: {
    total: number | null;
    missed: number | null;
    partial: number | null;
    pending: number | null;
    completed: number | null;
  } | null;
  machines_maintenance: number | null;
  open_maintenance_orders: number | null;
};

type FlexibleInsert<Row> = { [K in keyof Row]?: Row[K] | null };

/**
 * Manually synced with the production project (xqhojxbwuhupmjeruxoq).
 * Legacy `checklists` / `user_roles` entries are kept only so the old
 * placeholder screens still type-check until screens 2-4 are rebuilt.
 */
export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.5";
  };
  public: {
    Tables: {
      alerts: {
        Row: {
          id: string;
          company_id: string | null;
          daily_log_id: string | null;
          machine_id: string | null;
          operator_id: string | null;
          alert_type: Database["public"]["Enums"]["alert_type"];
          severity: Database["public"]["Enums"]["alert_severity"];
          title: string;
          description: string | null;
          status: Database["public"]["Enums"]["alert_status"];
          resolved_by: string | null;
          resolved_at: string | null;
          resolved_notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["alerts"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["alerts"]["Row"]>;
        Relationships: [];
      };
      checklists: {
        /** @deprecated Not present in the production schema. Use daily_logs. */
        Row: {
          company_id: string | null;
          created_at: string;
          id: string;
          machine_id: string | null;
          operator_id: string | null;
          performed_at: string | null;
          status: Database["public"]["Enums"]["checklist_status"];
          title: string;
          updated_at: string;
        };
        Insert: {
          company_id?: string | null;
          created_at?: string;
          id?: string;
          machine_id?: string | null;
          operator_id?: string | null;
          performed_at?: string | null;
          status?: Database["public"]["Enums"]["checklist_status"];
          title: string;
          updated_at?: string;
        };
        Update: {
          company_id?: string | null;
          created_at?: string;
          id?: string;
          machine_id?: string | null;
          operator_id?: string | null;
          performed_at?: string | null;
          status?: Database["public"]["Enums"]["checklist_status"];
          title?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      companies: {
        Row: {
          address_city: string | null;
          address_complement: string | null;
          address_neighborhood: string | null;
          address_number: string | null;
          address_state: string | null;
          address_street: string | null;
          address_zip: string | null;
          contact_name: string | null;
          contact_phone: string | null;
          created_at: string;
          daily_report_enabled: boolean;
          daily_report_time: string;
          document: string | null;
          email: string | null;
          id: string;
          is_active: boolean;
          legal_name: string | null;
          name: string;
          owner_whatsapp: string | null;
          phone: string | null;
          plan_type: Database["public"]["Enums"]["plan_type"];
          settings: Json;
          status: string | null;
          timezone: string | null;
          updated_at: string;
        };
        Insert: {
          address_city?: string | null;
          address_complement?: string | null;
          address_neighborhood?: string | null;
          address_number?: string | null;
          address_state?: string | null;
          address_street?: string | null;
          address_zip?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          daily_report_enabled?: boolean;
          daily_report_time?: string;
          document?: string | null;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          legal_name?: string | null;
          name: string;
          owner_whatsapp?: string | null;
          phone?: string | null;
          plan_type?: Database["public"]["Enums"]["plan_type"];
          settings?: Json;
          status?: string | null;
          timezone?: string | null;
          updated_at?: string;
        };
        Update: {
          address_city?: string | null;
          address_complement?: string | null;
          address_neighborhood?: string | null;
          address_number?: string | null;
          address_state?: string | null;
          address_street?: string | null;
          address_zip?: string | null;
          contact_name?: string | null;
          contact_phone?: string | null;
          created_at?: string;
          daily_report_enabled?: boolean;
          daily_report_time?: string;
          document?: string | null;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          legal_name?: string | null;
          name?: string;
          owner_whatsapp?: string | null;
          phone?: string | null;
          plan_type?: Database["public"]["Enums"]["plan_type"];
          settings?: Json;
          status?: string | null;
          timezone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      daily_logs: {
        Row: {
          ai_report: string | null;
          company_id: string | null;
          completed_at: string | null;
          confidence_score: number | null;
          created_at: string;
          end_horimeter: number | null;
          end_odometer: number | null;
          fuel_level: number | null;
          horimeter: number | null;
          id: string;
          log_date: string;
          machine_id: string | null;
          observations: string | null;
          odometer: number | null;
          operator_id: string | null;
          raw_ai_response: Json | null;
          shift_duration_minutes: number | null;
          start_horimeter: number | null;
          start_odometer: number | null;
          started_at: string | null;
          status: Database["public"]["Enums"]["daily_log_status"];
          summary: string | null;
          template_id: string | null;
          updated_at: string;
          worked_hours: number | null;
          worked_km: number | null;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["daily_logs"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["daily_logs"]["Row"]>;
        Relationships: [];
      };
      fuel_logs: {
        Row: {
          cost: number | null;
          created_at: string;
          fuel_type: string | null;
          hour_meter: number | null;
          id: string;
          company_id: string | null;
          location: string | null;
          log_date: string;
          liters: number | null;
          machine_id: string | null;
          notes: string | null;
          odometer: number | null;
          operator_id: string | null;
          source: string | null;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["fuel_logs"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["fuel_logs"]["Row"]>;
        Relationships: [];
      };
      machine_categories: {
        Row: {
          company_id: string | null;
          created_at: string;
          description: string | null;
          icon: string | null;
          id: string;
          is_active: boolean;
          is_system: boolean;
          measurement_type: string | null;
          name: string;
          updated_at: string;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["machine_categories"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["machine_categories"]["Row"]>;
        Relationships: [];
      };
      machines: {
        Row: {
          brand: string | null;
          category_id: string | null;
          color: string | null;
          company_id: string | null;
          created_at: string;
          current_horimeter: number | null;
          current_operator_id: string | null;
          id: string;
          identifier: string | null;
          is_active: boolean;
          last_checklist_at: string | null;
          last_horimeter: number | null;
          last_horimeter_at: string | null;
          last_odometer: number | null;
          last_odometer_at: string | null;
          model: string | null;
          /** @deprecated Legacy placeholder field; the production table has no `name` column. */
          name: string;
          notes: string | null;
          photo_url: string | null;
          requires_hour_meter: boolean;
          serial_number: string | null;
          status: Database["public"]["Enums"]["machine_status"];
          updated_at: string;
          year: number | null;
        };
        Insert: {
          brand?: string | null;
          category_id?: string | null;
          color?: string | null;
          company_id?: string | null;
          created_at?: string;
          current_horimeter?: number | null;
          current_operator_id?: string | null;
          id?: string;
          identifier?: string | null;
          is_active?: boolean;
          last_checklist_at?: string | null;
          last_horimeter?: number | null;
          last_horimeter_at?: string | null;
          last_odometer?: number | null;
          last_odometer_at?: string | null;
          model?: string | null;
          name?: string;
          notes?: string | null;
          photo_url?: string | null;
          requires_hour_meter?: boolean;
          serial_number?: string | null;
          status?: Database["public"]["Enums"]["machine_status"];
          updated_at?: string;
          year?: number | null;
        };
        Update: {
          brand?: string | null;
          category_id?: string | null;
          color?: string | null;
          company_id?: string | null;
          created_at?: string;
          current_horimeter?: number | null;
          current_operator_id?: string | null;
          id?: string;
          identifier?: string | null;
          is_active?: boolean;
          last_checklist_at?: string | null;
          last_horimeter?: number | null;
          last_horimeter_at?: string | null;
          last_odometer?: number | null;
          last_odometer_at?: string | null;
          model?: string | null;
          name?: string;
          notes?: string | null;
          photo_url?: string | null;
          requires_hour_meter?: boolean;
          serial_number?: string | null;
          status?: Database["public"]["Enums"]["machine_status"];
          updated_at?: string;
          year?: number | null;
        };
        Relationships: [];
      };
      maintenance_plans: {
        Row: {
          base_hour_meter: number | null;
          base_km: number | null;
          company_id: string | null;
          created_at: string;
          id: string;
          interval_hours: number | null;
          interval_km: number | null;
          is_active: boolean;
          item_name: string;
          last_notified_hour_meter: number | null;
          last_notified_km: number | null;
          last_service_hour_meter: number | null;
          last_service_km: number | null;
          machine_id: string | null;
          target_hour_meter: number | null;
          target_km: number | null;
          updated_at: string;
          warning_threshold_hours: number | null;
          warning_threshold_km: number | null;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["maintenance_plans"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["maintenance_plans"]["Row"]>;
        Relationships: [];
      };
      maintenance_orders: {
        Row: {
          alert_id: string | null;
          assigned_to: string | null;
          company_id: string | null;
          completed_at: string | null;
          cost: number | null;
          created_at: string;
          description: string | null;
          id: string;
          machine_id: string | null;
          mechanic_confirmed_at: string | null;
          mechanic_id: string | null;
          notes: string | null;
          parts_used: Json | null;
          priority: Database["public"]["Enums"]["maintenance_priority"];
          reported_by: string | null;
          scheduled_date: string | null;
          started_at: string | null;
          status: Database["public"]["Enums"]["maintenance_status"];
          title: string;
          updated_at: string;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["maintenance_orders"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["maintenance_orders"]["Row"]>;
        Relationships: [];
      };
      operators: {
        Row: {
          company_id: string | null;
          created_at: string;
          id: string;
          is_active: boolean;
          last_interaction_at: string | null;
          name: string;
          notes: string | null;
          phone: string | null;
          photo_url: string | null;
          reminder_enabled: boolean;
          reminder_time: string | null;
          requires_photo: boolean;
          updated_at: string;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["operators"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["operators"]["Row"]>;
        Relationships: [];
      };
      user_roles: {
        /** @deprecated Not present in the production schema. Use users.role. */
        Row: {
          created_at: string;
          id: string;
          role: Database["public"]["Enums"]["user_role"];
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          role: Database["public"]["Enums"]["user_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          role?: Database["public"]["Enums"]["user_role"];
          user_id?: string;
        };
        Relationships: [];
      };
      plans: {
        Row: {
          billing_cycle: string;
          created_at: string;
          description: string | null;
          id: string;
          is_active: boolean;
          max_machines: number | null;
          max_operators: number | null;
          max_users: number | null;
          name: string;
          price_cents: number;
          sort_order: number;
          trial_days: number;
          updated_at: string;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["plans"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["plans"]["Row"]>;
        Relationships: [];
      };
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean;
          company_id: string | null;
          created_at: string;
          current_period_end: string | null;
          current_period_start: string;
          id: string;
          plan_id: string | null;
          provider: string | null;
          provider_customer_id: string | null;
          provider_subscription_id: string | null;
          status: string;
          trial_ends_at: string | null;
          updated_at: string;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["subscriptions"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["subscriptions"]["Row"]>;
        Relationships: [];
      };
      signup_requests: {
        Row: {
          auth_user_id: string;
          company_id: string | null;
          company_name: string;
          created_at: string;
          email: string;
          email_confirmed_at: string | null;
          id: string;
          name: string;
          phone: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          status: string;
        };
        Insert: FlexibleInsert<Database["public"]["Tables"]["signup_requests"]["Row"]>;
        Update: FlexibleInsert<Database["public"]["Tables"]["signup_requests"]["Row"]>;
        Relationships: [];
      };
      users: {
        Row: {
          avatar_url: string | null;
          company_id: string | null;
          created_at: string;
          email: string | null;
          id: string;
          is_active: boolean;
          last_login_at: string | null;
          name: string;
          password_hash: string | null;
          phone: string | null;
          role: Database["public"]["Enums"]["user_role"];
          updated_at: string;
        };
        Insert: {
          avatar_url?: string | null;
          company_id?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          last_login_at?: string | null;
          name: string;
          password_hash?: string | null;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          company_id?: string | null;
          created_at?: string;
          email?: string | null;
          id?: string;
          is_active?: boolean;
          last_login_at?: string | null;
          name?: string;
          password_hash?: string | null;
          phone?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      get_dashboard_stats: {
        Args: { p_company_id: string };
        Returns: DashboardStats;
      };
      approve_signup_request: {
        Args: { p_request_id: string };
        Returns: string;
      };
      reject_signup_request: {
        Args: { p_request_id: string };
        Returns: boolean;
      };
      deactivate_company: {
        Args: { p_company_id: string; p_confirm_name: string };
        Returns: boolean;
      };
      reactivate_company: {
        Args: { p_company_id: string };
        Returns: boolean;
      };
      delete_company: {
        Args: { p_company_id: string; p_confirm_name: string };
        Returns: boolean;
      };
      activate_plan: {
        Args: {
          p_company_id: string;
          p_expires_at?: string | null;
          p_period: string;
          p_plan: string;
        };
        Returns: string;
      };
    };
    Enums: {
      alert_severity: "low" | "medium" | "high" | "critical";
      alert_status: "open" | "acknowledged" | "resolved" | "dismissed";
      alert_type:
        "maintenance" | "safety" | "anomaly" | "missed_checklist" | "preventive_maintenance";
      checklist_status: "pending" | "completed" | "failed";
      daily_log_status: "pending" | "completed" | "partial" | "missed" | "in_progress";
      machine_status: "working" | "idle" | "maintenance" | "offline";
      maintenance_priority: "low" | "medium" | "high" | "emergency";
      maintenance_status: "open" | "in_progress" | "completed" | "cancelled";
      plan_type: "trial" | "basic" | "pro" | "enterprise";
      user_role: "admin" | "manager" | "secretary" | "mechanic" | "super_admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      alert_severity: ["low", "medium", "high", "critical"],
      alert_status: ["open", "acknowledged", "resolved", "dismissed"],
      alert_type: [
        "maintenance",
        "safety",
        "anomaly",
        "missed_checklist",
        "preventive_maintenance",
      ],
      checklist_status: ["pending", "completed", "failed"],
      daily_log_status: ["pending", "completed", "partial", "missed", "in_progress"],
      machine_status: ["working", "idle", "maintenance", "offline"],
      maintenance_priority: ["low", "medium", "high", "emergency"],
      maintenance_status: ["open", "in_progress", "completed", "cancelled"],
      plan_type: ["trial", "basic", "pro", "enterprise"],
      user_role: ["admin", "manager", "secretary", "mechanic", "super_admin"],
    },
  },
} as const;
