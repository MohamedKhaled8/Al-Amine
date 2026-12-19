export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          email: string | null;
          role: Database['public']['Enums']['user_role'];
          status: Database['public']['Enums']['user_status'];
          phone: string | null;
          guardian_phone: string | null;
          account_type: 'student' | 'guardian';
          avatar_url: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          email?: string | null;
          role?: Database['public']['Enums']['user_role'];
          status?: Database['public']['Enums']['user_status'];
          phone?: string | null;
          guardian_phone?: string | null;
          account_type?: 'student' | 'guardian';
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          email?: string | null;
          role?: Database['public']['Enums']['user_role'];
          status?: Database['public']['Enums']['user_status'];
          phone?: string | null;
          guardian_phone?: string | null;
          account_type?: 'student' | 'guardian';
          avatar_url?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      academic_groups: {
        Row: {
          id: string;
          name: string;
          code: string | null;
          description: string | null;
          academic_year: string;
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          code?: string | null;
          description?: string | null;
          academic_year: string;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          code?: string | null;
          description?: string | null;
          academic_year?: string;
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'academic_groups_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      group_members: {
        Row: {
          id: string;
          group_id: string;
          profile_id: string;
          member_role: Database['public']['Enums']['group_member_role'];
          joined_at: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          profile_id: string;
          member_role: Database['public']['Enums']['group_member_role'];
          joined_at?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          profile_id?: string;
          member_role?: Database['public']['Enums']['group_member_role'];
          joined_at?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'group_members_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'academic_groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'group_members_profile_id_fkey';
            columns: ['profile_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      attendance_sessions: {
        Row: {
          id: string;
          group_id: string;
          session_date: string;
          title: string | null;
          starts_at: string | null;
          ends_at: string | null;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          session_date: string;
          title?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          session_date?: string;
          title?: string | null;
          starts_at?: string | null;
          ends_at?: string | null;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attendance_sessions_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'academic_groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attendance_sessions_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      attendance_records: {
        Row: {
          id: string;
          session_id: string;
          student_id: string;
          status: Database['public']['Enums']['attendance_status'];
          check_in_at: string | null;
          check_out_at: string | null;
          notes: string | null;
          recorded_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          session_id: string;
          student_id: string;
          status?: Database['public']['Enums']['attendance_status'];
          check_in_at?: string | null;
          check_out_at?: string | null;
          notes?: string | null;
          recorded_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          session_id?: string;
          student_id?: string;
          status?: Database['public']['Enums']['attendance_status'];
          check_in_at?: string | null;
          check_out_at?: string | null;
          notes?: string | null;
          recorded_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'attendance_records_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'attendance_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attendance_records_student_id_fkey';
            columns: ['student_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'attendance_records_recorded_by_fkey';
            columns: ['recorded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      evaluation_templates: {
        Row: {
          id: string;
          title: string;
          description: string | null;
          period_type: Database['public']['Enums']['evaluation_period'];
          target_role: Database['public']['Enums']['evaluation_target'];
          is_active: boolean;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          title: string;
          description?: string | null;
          period_type: Database['public']['Enums']['evaluation_period'];
          target_role: Database['public']['Enums']['evaluation_target'];
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          title?: string;
          description?: string | null;
          period_type?: Database['public']['Enums']['evaluation_period'];
          target_role?: Database['public']['Enums']['evaluation_target'];
          is_active?: boolean;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'evaluation_templates_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      evaluation_criteria: {
        Row: {
          id: string;
          template_id: string;
          title: string;
          description: string | null;
          max_score: number;
          weight: number;
          sort_order: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          template_id: string;
          title: string;
          description?: string | null;
          max_score: number;
          weight?: number;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          template_id?: string;
          title?: string;
          description?: string | null;
          max_score?: number;
          weight?: number;
          sort_order?: number;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'evaluation_criteria_template_id_fkey';
            columns: ['template_id'];
            isOneToOne: false;
            referencedRelation: 'evaluation_templates';
            referencedColumns: ['id'];
          },
        ];
      };
      evaluations: {
        Row: {
          id: string;
          template_id: string;
          group_id: string | null;
          subject_id: string;
          evaluator_id: string;
          period_type: Database['public']['Enums']['evaluation_period'];
          period_start: string;
          period_end: string;
          total_score: number;
          max_possible_score: number;
          summary_notes: string | null;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          template_id: string;
          group_id?: string | null;
          subject_id: string;
          evaluator_id: string;
          period_type: Database['public']['Enums']['evaluation_period'];
          period_start: string;
          period_end: string;
          total_score?: number;
          max_possible_score?: number;
          summary_notes?: string | null;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          template_id?: string;
          group_id?: string | null;
          subject_id?: string;
          evaluator_id?: string;
          period_type?: Database['public']['Enums']['evaluation_period'];
          period_start?: string;
          period_end?: string;
          total_score?: number;
          max_possible_score?: number;
          summary_notes?: string | null;
          is_published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'evaluations_template_id_fkey';
            columns: ['template_id'];
            isOneToOne: false;
            referencedRelation: 'evaluation_templates';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evaluations_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'academic_groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evaluations_subject_id_fkey';
            columns: ['subject_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evaluations_evaluator_id_fkey';
            columns: ['evaluator_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      evaluation_scores: {
        Row: {
          id: string;
          evaluation_id: string;
          criterion_id: string;
          score: number;
          notes: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          evaluation_id: string;
          criterion_id: string;
          score: number;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          evaluation_id?: string;
          criterion_id?: string;
          score?: number;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'evaluation_scores_evaluation_id_fkey';
            columns: ['evaluation_id'];
            isOneToOne: false;
            referencedRelation: 'evaluations';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'evaluation_scores_criterion_id_fkey';
            columns: ['criterion_id'];
            isOneToOne: false;
            referencedRelation: 'evaluation_criteria';
            referencedColumns: ['id'];
          },
        ];
      };
      media_assets: {
        Row: {
          id: string;
          asset_type: Database['public']['Enums']['media_asset_type'];
          provider: string;
          public_id: string;
          url: string;
          title: string | null;
          mime_type: string | null;
          size_bytes: number | null;
          duration_seconds: number | null;
          metadata: Json;
          uploaded_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          asset_type: Database['public']['Enums']['media_asset_type'];
          provider: string;
          public_id: string;
          url: string;
          title?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
          duration_seconds?: number | null;
          metadata?: Json;
          uploaded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          asset_type?: Database['public']['Enums']['media_asset_type'];
          provider?: string;
          public_id?: string;
          url?: string;
          title?: string | null;
          mime_type?: string | null;
          size_bytes?: number | null;
          duration_seconds?: number | null;
          metadata?: Json;
          uploaded_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'media_assets_uploaded_by_fkey';
            columns: ['uploaded_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      lesson_attachments: {
        Row: {
          id: string;
          group_id: string;
          session_id: string | null;
          media_asset_id: string;
          title: string;
          description: string | null;
          sort_order: number;
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          group_id: string;
          session_id?: string | null;
          media_asset_id: string;
          title: string;
          description?: string | null;
          sort_order?: number;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          group_id?: string;
          session_id?: string | null;
          media_asset_id?: string;
          title?: string;
          description?: string | null;
          sort_order?: number;
          created_by?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'lesson_attachments_group_id_fkey';
            columns: ['group_id'];
            isOneToOne: false;
            referencedRelation: 'academic_groups';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lesson_attachments_session_id_fkey';
            columns: ['session_id'];
            isOneToOne: false;
            referencedRelation: 'attendance_sessions';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lesson_attachments_media_asset_id_fkey';
            columns: ['media_asset_id'];
            isOneToOne: false;
            referencedRelation: 'media_assets';
            referencedColumns: ['id'];
          },
          {
            foreignKeyName: 'lesson_attachments_created_by_fkey';
            columns: ['created_by'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          old_values: Json | null;
          new_values: Json | null;
          ip_address: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          entity_type: string;
          entity_id?: string | null;
          old_values?: Json | null;
          new_values?: Json | null;
          ip_address?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          action?: string;
          entity_type?: string;
          entity_id?: string | null;
          old_values?: Json | null;
          new_values?: Json | null;
          ip_address?: string | null;
          user_agent?: string | null;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: 'audit_logs_actor_id_fkey';
            columns: ['actor_id'];
            isOneToOne: false;
            referencedRelation: 'profiles';
            referencedColumns: ['id'];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      current_user_role: {
        Args: Record<PropertyKey, never>;
        Returns: Database['public']['Enums']['user_role'];
      };
      is_admin_or_above: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_group_member: {
        Args: { target_group_id: string };
        Returns: boolean;
      };
      is_group_teacher: {
        Args: { target_group_id: string };
        Returns: boolean;
      };
      is_staff: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      is_supervisor_or_above: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
      ensure_own_profile: {
        Args: Record<PropertyKey, never>;
        Returns: Database['public']['Tables']['profiles']['Row'];
      };
      admin_list_users: {
        Args: Record<PropertyKey, never>;
        Returns: Database['public']['Tables']['profiles']['Row'][];
      };
      admin_set_user_role: {
        Args: {
          target_id: string;
          new_role: Database['public']['Enums']['user_role'];
        };
        Returns: Database['public']['Tables']['profiles']['Row'];
      };
      admin_set_user_status: {
        Args: {
          target_id: string;
          new_status: Database['public']['Enums']['user_status'];
        };
        Returns: Database['public']['Tables']['profiles']['Row'];
      };
    };
    Enums: {
      attendance_status: 'present' | 'absent' | 'late' | 'excused';
      evaluation_period: 'weekly' | 'monthly';
      evaluation_target: 'student' | 'teacher';
      group_member_role: 'teacher' | 'student';
      media_asset_type: 'image' | 'audio' | 'video';
      user_role: 'super_admin' | 'admin' | 'supervisor' | 'teacher' | 'student';
      user_status: 'active' | 'inactive' | 'suspended' | 'pending';
    };
    CompositeTypes: Record<string, never>;
  };
};

export type TableName = keyof Database['public']['Tables'];
export type TableRow<T extends TableName> = Database['public']['Tables'][T]['Row'];
export type TableInsert<T extends TableName> = Database['public']['Tables'][T]['Insert'];
export type TableUpdate<T extends TableName> = Database['public']['Tables'][T]['Update'];
