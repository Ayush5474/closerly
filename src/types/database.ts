export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never;
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      graphql: {
        Args: { extensions?: Json; operationName?: string; query?: string; variables?: Json };
        Returns: Json;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
  public: {
    Tables: {
      activities: {
        Row: {
          call_direction: string | null;
          call_duration_sec: number | null;
          completed_at: string | null;
          created_at: string;
          created_by: string | null;
          deal_id: string | null;
          due_at: string | null;
          id: string;
          lead_id: string | null;
          notes: string | null;
          org_id: string;
          outcome_id: string | null;
          overdue_notified_at: string | null;
          owner_id: string | null;
          title: string;
          type: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          call_direction?: string | null;
          call_duration_sec?: number | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          deal_id?: string | null;
          due_at?: string | null;
          id?: string;
          lead_id?: string | null;
          notes?: string | null;
          org_id: string;
          outcome_id?: string | null;
          overdue_notified_at?: string | null;
          owner_id?: string | null;
          title: string;
          type: string;
          updated_at?: string;
        };
        Update: {
          call_direction?: string | null;
          call_duration_sec?: number | null;
          completed_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          deal_id?: string | null;
          due_at?: string | null;
          id?: string;
          lead_id?: string | null;
          notes?: string | null;
          org_id?: string;
          outcome_id?: string | null;
          overdue_notified_at?: string | null;
          owner_id?: string | null;
          title?: string;
          type?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "activities_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_deal_id_fkey";
            columns: ["deal_id"];
            isOneToOne: false;
            referencedRelation: "deals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_outcome_id_fkey";
            columns: ["outcome_id"];
            isOneToOne: false;
            referencedRelation: "activity_outcomes";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "activities_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      activity_outcomes: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          org_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          org_id: string;
          position?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          org_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "activity_outcomes_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      deals: {
        Row: {
          created_at: string;
          created_by: string | null;
          expected_close_date: string | null;
          id: string;
          lead_id: string;
          lost_at: string | null;
          lost_reason_id: string | null;
          org_id: string;
          owner_id: string | null;
          stage_id: string;
          title: string;
          updated_at: string;
          value: number;
          won_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          created_by?: string | null;
          expected_close_date?: string | null;
          id?: string;
          lead_id: string;
          lost_at?: string | null;
          lost_reason_id?: string | null;
          org_id: string;
          owner_id?: string | null;
          stage_id: string;
          title: string;
          updated_at?: string;
          value?: number;
          won_at?: string | null;
        };
        Update: {
          created_at?: string;
          created_by?: string | null;
          expected_close_date?: string | null;
          id?: string;
          lead_id?: string;
          lost_at?: string | null;
          lost_reason_id?: string | null;
          org_id?: string;
          owner_id?: string | null;
          stage_id?: string;
          title?: string;
          updated_at?: string;
          value?: number;
          won_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "deals_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deals_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deals_lost_reason_id_fkey";
            columns: ["lost_reason_id"];
            isOneToOne: false;
            referencedRelation: "lost_reasons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deals_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deals_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "deals_stage_id_fkey";
            columns: ["stage_id"];
            isOneToOne: false;
            referencedRelation: "pipeline_stages";
            referencedColumns: ["id"];
          },
        ];
      };
      field_visits: {
        Row: {
          check_in_accuracy_m: number | null;
          check_in_at: string | null;
          check_in_lat: number | null;
          check_in_lng: number | null;
          check_in_location_status: string | null;
          check_out_at: string | null;
          created_at: string;
          created_by: string | null;
          deal_id: string | null;
          expense_amount: number | null;
          expense_note: string | null;
          id: string;
          lead_id: string;
          mom: string | null;
          next_step: string | null;
          org_id: string;
          outcome: string | null;
          owner_id: string | null;
          photo_url: string | null;
          planned_at: string;
          purpose: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          check_in_accuracy_m?: number | null;
          check_in_at?: string | null;
          check_in_lat?: number | null;
          check_in_lng?: number | null;
          check_in_location_status?: string | null;
          check_out_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          deal_id?: string | null;
          expense_amount?: number | null;
          expense_note?: string | null;
          id?: string;
          lead_id: string;
          mom?: string | null;
          next_step?: string | null;
          org_id: string;
          outcome?: string | null;
          owner_id?: string | null;
          photo_url?: string | null;
          planned_at: string;
          purpose?: string | null;
          updated_at?: string;
        };
        Update: {
          check_in_accuracy_m?: number | null;
          check_in_at?: string | null;
          check_in_lat?: number | null;
          check_in_lng?: number | null;
          check_in_location_status?: string | null;
          check_out_at?: string | null;
          created_at?: string;
          created_by?: string | null;
          deal_id?: string | null;
          expense_amount?: number | null;
          expense_note?: string | null;
          id?: string;
          lead_id?: string;
          mom?: string | null;
          next_step?: string | null;
          org_id?: string;
          outcome?: string | null;
          owner_id?: string | null;
          photo_url?: string | null;
          planned_at?: string;
          purpose?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "field_visits_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "field_visits_deal_id_fkey";
            columns: ["deal_id"];
            isOneToOne: false;
            referencedRelation: "deals";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "field_visits_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "field_visits_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "field_visits_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      industries: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          org_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          org_id: string;
          position?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          org_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "industries_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      invitations: {
        Row: {
          accepted_at: string | null;
          accepted_by: string | null;
          created_at: string;
          created_by: string | null;
          email: string | null;
          expires_at: string;
          id: string;
          manager_id: string | null;
          org_id: string;
          role: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          expires_at?: string;
          id?: string;
          manager_id?: string | null;
          org_id: string;
          role: string;
          token?: string;
        };
        Update: {
          accepted_at?: string | null;
          accepted_by?: string | null;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          expires_at?: string;
          id?: string;
          manager_id?: string | null;
          org_id?: string;
          role?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "invitations_accepted_by_fkey";
            columns: ["accepted_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_manager_id_fkey";
            columns: ["manager_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invitations_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      lead_events: {
        Row: {
          actor_id: string | null;
          created_at: string;
          data: NonNullable<Json>;
          event_type: string;
          id: string;
          lead_id: string;
          org_id: string;
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          event_type: string;
          id?: string;
          lead_id: string;
          org_id: string;
        };
        Update: {
          actor_id?: string | null;
          created_at?: string;
          data?: NonNullable<Json>;
          event_type?: string;
          id?: string;
          lead_id?: string;
          org_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "lead_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_events_lead_id_fkey";
            columns: ["lead_id"];
            isOneToOne: false;
            referencedRelation: "leads";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "lead_events_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      lead_sources: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          org_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          org_id: string;
          position?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          org_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "lead_sources_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      leads: {
        Row: {
          city: string | null;
          company: string | null;
          created_at: string;
          created_by: string | null;
          email: string | null;
          email_key: string | null;
          estimated_value: number | null;
          id: string;
          industry_id: string | null;
          lost_reason_id: string | null;
          name: string;
          notes: string | null;
          org_id: string;
          owner_id: string | null;
          phone: string | null;
          phone_key: string | null;
          product_ids: string[];
          source_id: string | null;
          state: string | null;
          status: string;
          tags: string[];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          city?: string | null;
          company?: string | null;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          email_key?: never;
          estimated_value?: number | null;
          id?: string;
          industry_id?: string | null;
          lost_reason_id?: string | null;
          name: string;
          notes?: string | null;
          org_id: string;
          owner_id?: string | null;
          phone?: string | null;
          phone_key?: never;
          product_ids?: string[];
          source_id?: string | null;
          state?: string | null;
          status?: string;
          tags?: string[];
          updated_at?: string;
        };
        Update: {
          city?: string | null;
          company?: string | null;
          created_at?: string;
          created_by?: string | null;
          email?: string | null;
          email_key?: never;
          estimated_value?: number | null;
          id?: string;
          industry_id?: string | null;
          lost_reason_id?: string | null;
          name?: string;
          notes?: string | null;
          org_id?: string;
          owner_id?: string | null;
          phone?: string | null;
          phone_key?: never;
          product_ids?: string[];
          source_id?: string | null;
          state?: string | null;
          status?: string;
          tags?: string[];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "leads_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_industry_id_fkey";
            columns: ["industry_id"];
            isOneToOne: false;
            referencedRelation: "industries";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_lost_reason_id_fkey";
            columns: ["lost_reason_id"];
            isOneToOne: false;
            referencedRelation: "lost_reasons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_owner_id_fkey";
            columns: ["owner_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "leads_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "lead_sources";
            referencedColumns: ["id"];
          },
        ];
      };
      lost_reasons: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          org_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          org_id: string;
          position?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          org_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "lost_reasons_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      memberships: {
        Row: {
          id: string;
          in_round_robin: boolean;
          is_active: boolean;
          joined_at: string;
          manager_id: string | null;
          monthly_target: number;
          org_id: string;
          role: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          id?: string;
          in_round_robin?: boolean;
          is_active?: boolean;
          joined_at?: string;
          manager_id?: string | null;
          monthly_target?: number;
          org_id: string;
          role: string;
          user_id: string;
        };
        Update: {
          id?: string;
          in_round_robin?: boolean;
          is_active?: boolean;
          joined_at?: string;
          manager_id?: string | null;
          monthly_target?: number;
          org_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "memberships_manager_id_fkey";
            columns: ["manager_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "memberships_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "memberships_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          body: string | null;
          created_at: string;
          id: string;
          link: string | null;
          org_id: string;
          read_at: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          body?: string | null;
          created_at?: string;
          id?: string;
          link?: string | null;
          org_id: string;
          read_at?: string | null;
          title: string;
          type: string;
          user_id: string;
        };
        Update: {
          body?: string | null;
          created_at?: string;
          id?: string;
          link?: string | null;
          org_id?: string;
          read_at?: string | null;
          title?: string;
          type?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          created_at: string;
          currency: string;
          id: string;
          industry: string | null;
          name: string;
          plan: string;
          slug: string;
          status: string;
          team_size: string | null;
          timezone: string;
          trial_ends_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          currency?: string;
          id?: string;
          industry?: string | null;
          name: string;
          plan?: string;
          slug: string;
          status?: string;
          team_size?: string | null;
          timezone?: string;
          trial_ends_at?: string;
        };
        Update: {
          created_at?: string;
          currency?: string;
          id?: string;
          industry?: string | null;
          name?: string;
          plan?: string;
          slug?: string;
          status?: string;
          team_size?: string | null;
          timezone?: string;
          trial_ends_at?: string;
        };
        Relationships: [];
      };
      pipeline_stages: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          is_lost: boolean;
          is_won: boolean;
          name: string;
          org_id: string;
          position: number;
          probability: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_lost?: boolean;
          is_won?: boolean;
          name: string;
          org_id: string;
          position?: number;
          probability?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          is_lost?: boolean;
          is_won?: boolean;
          name?: string;
          org_id?: string;
          position?: number;
          probability?: number;
        };
        Relationships: [
          {
            foreignKeyName: "pipeline_stages_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          org_id: string;
          position: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          org_id: string;
          position?: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          org_id?: string;
          position?: number;
        };
        Relationships: [
          {
            foreignKeyName: "products_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      profiles: {
        Row: {
          avatar_url: string | null;
          created_at: string;
          full_name: string;
          id: string;
          phone: string | null;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string;
          id: string;
          phone?: string | null;
          updated_at?: string;
        };
        Update: {
          avatar_url?: string | null;
          created_at?: string;
          full_name?: string;
          id?: string;
          phone?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      round_robin_state: {
        Row: {
          last_user_id: string | null;
          org_id: string;
        };
        ComputedFields: never;
        Insert: {
          last_user_id?: string | null;
          org_id: string;
        };
        Update: {
          last_user_id?: string | null;
          org_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "round_robin_state_last_user_id_fkey";
            columns: ["last_user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "round_robin_state_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: true;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      accept_invitation: { Args: { p_token: string }; Returns: string };
      assert_report_access: {
        Args: { p_from: string; p_org: string; p_to: string };
        Returns: undefined;
      };
      assign_deal: { Args: { p_deal_id: string; p_owner: string }; Returns: undefined };
      assign_leads: { Args: { p_lead_ids: string[]; p_owner?: string }; Returns: number };
      can_assign_to: { Args: { p_org: string; p_owner: string }; Returns: boolean };
      can_see_owner: { Args: { p_org: string; p_owner: string }; Returns: boolean };
      can_write: { Args: { p_org: string }; Returns: boolean };
      check_in_visit: {
        Args: {
          p_accuracy_m?: number;
          p_id: string;
          p_lat?: number;
          p_lng?: number;
          p_location_status?: string;
        };
        Returns: undefined;
      };
      check_out_visit: { Args: { p_details: Json; p_id: string }; Returns: undefined };
      complete_activity: {
        Args: { p_id: string; p_notes?: string; p_outcome_id?: string };
        Returns: undefined;
      };
      convert_lead: {
        Args: {
          p_expected_close_date?: string;
          p_lead_id: string;
          p_title?: string;
          p_value?: number;
        };
        Returns: string;
      };
      create_activity: { Args: { p_activity: Json; p_org: string }; Returns: string };
      create_invitation: {
        Args: { p_email?: string; p_manager_id?: string; p_org: string; p_role: string };
        Returns: {
          expires_at: string;
          id: string;
          token: string;
        }[];
      };
      create_lead: { Args: { p_lead: Json; p_org: string }; Returns: string };
      create_organization: {
        Args: {
          p_currency?: string;
          p_industry?: string;
          p_name: string;
          p_team_size?: string;
          p_timezone?: string;
        };
        Returns: string;
      };
      dashboard_summary: { Args: { p_from: string; p_org: string; p_to: string }; Returns: Json };
      get_invitation: {
        Args: { p_token: string };
        Returns: {
          email: string;
          expires_at: string;
          invited_by: string;
          org_name: string;
          role: string;
          status: string;
        }[];
      };
      import_leads: {
        Args: { p_org: string; p_owner?: string; p_rows: Json; p_status?: string };
        Returns: Json;
      };
      is_org_member: { Args: { p_org: string }; Returns: boolean };
      lead_duplicate: {
        Args: { p_email: string; p_exclude?: string; p_org: string; p_phone: string };
        Returns: {
          id: string;
          matched: string;
          name: string;
        }[];
      };
      list_members: {
        Args: { p_org: string };
        Returns: {
          email: string;
          full_name: string;
          in_round_robin: boolean;
          is_active: boolean;
          joined_at: string;
          manager_id: string;
          manager_name: string;
          membership_id: string;
          monthly_target: number;
          phone: string;
          role: string;
          user_id: string;
        }[];
      };
      mark_all_notifications_read: { Args: { p_org: string }; Returns: undefined };
      move_deal_stage: {
        Args: { p_deal_id: string; p_note?: string; p_reason_id?: string; p_stage_id: string };
        Returns: undefined;
      };
      my_role: { Args: { p_org: string }; Returns: string };
      next_round_robin_owner: { Args: { p_org: string }; Returns: string };
      notify: {
        Args: {
          p_body: string;
          p_link: string;
          p_org: string;
          p_title: string;
          p_type: string;
          p_user: string;
        };
        Returns: undefined;
      };
      org_day_bounds: {
        Args: { p_org: string };
        Returns: {
          month_end: string;
          month_start: string;
          today_end: string;
          today_start: string;
        }[];
      };
      org_is_writable: { Args: { p_org: string }; Returns: boolean };
      plan_visit: { Args: { p_org: string; p_visit: Json }; Returns: string };
      reopen_activity: { Args: { p_id: string }; Returns: undefined };
      report_activities_by_owner: {
        Args: { p_from: string; p_org: string; p_owner?: string; p_to: string };
        Returns: {
          calls: number;
          completed: number;
          demos: number;
          emails: number;
          meetings: number;
          overdue: number;
          owner_id: string;
          owner_name: string;
          pending: number;
          tasks: number;
          whatsapp: number;
        }[];
      };
      report_deals_by_owner: {
        Args: { p_from: string; p_org: string; p_owner?: string; p_to: string };
        Returns: {
          lost_count: number;
          lost_value: number;
          owner_id: string;
          owner_name: string;
          win_rate_pct: number;
          won_count: number;
          won_value: number;
        }[];
      };
      report_leads_by_source: {
        Args: { p_from: string; p_org: string; p_owner?: string; p_to: string };
        Returns: {
          contacted: number;
          conversion_pct: number;
          converted: number;
          new_leads: number;
          not_interested: number;
          prospects: number;
          qualified: number;
          source_id: string;
          source_name: string;
          total: number;
        }[];
      };
      report_lost_reasons: {
        Args: { p_from: string; p_org: string; p_owner?: string; p_to: string };
        Returns: {
          lost_count: number;
          lost_value: number;
          reason_id: string;
          reason_name: string;
        }[];
      };
      report_visits_by_owner: {
        Args: { p_from: string; p_org: string; p_owner?: string; p_to: string };
        Returns: {
          done: number;
          expenses: number;
          missed: number;
          owner_id: string;
          owner_name: string;
          planned: number;
          upcoming: number;
        }[];
      };
      resolve_new_owner: { Args: { p_org: string; p_owner: string }; Returns: string };
      revoke_invitation: { Args: { p_invitation_id: string }; Returns: undefined };
      seed_default_masters: { Args: { p_org: string }; Returns: undefined };
      set_lead_status: {
        Args: { p_lead_id: string; p_note?: string; p_reason_id?: string; p_status: string };
        Returns: undefined;
      };
      shares_org_with: { Args: { p_user: string }; Returns: boolean };
      sync_overdue_notifications: { Args: { p_org: string }; Returns: number };
      update_member: {
        Args: {
          p_in_round_robin: boolean;
          p_is_active: boolean;
          p_manager_id: string;
          p_membership_id: string;
          p_monthly_target: number;
          p_role: string;
        };
        Returns: undefined;
      };
      visit_photo_access: { Args: { p_name: string; p_upload: boolean }; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const;
