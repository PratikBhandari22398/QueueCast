export type UserRole = "student" | "staff" | "admin";
export type ApprovalStatus = "pending" | "approved" | "rejected";
export type TicketStatus = "waiting" | "called" | "completed" | "skipped";
export type NotificationType = "two_ahead" | "called" | "completed" | "skipped";

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string;
          college_email: string;
          role: UserRole;
          approval_status: ApprovalStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name: string;
          college_email: string;
          role?: UserRole;
          approval_status?: ApprovalStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          full_name?: string;
          college_email?: string;
          role?: UserRole;
          approval_status?: ApprovalStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      student_verifications: {
        Row: {
          id: string;
          student_id: string;
          student_id_number: string;
          department: string | null;
          decision: ApprovalStatus;
          reviewed_by: string | null;
          rejection_reason: string | null;
          submitted_at: string;
          reviewed_at: string | null;
        };
        Insert: {
          id?: string;
          student_id: string;
          student_id_number: string;
          department?: string | null;
          decision?: ApprovalStatus;
          reviewed_by?: string | null;
          rejection_reason?: string | null;
          submitted_at?: string;
          reviewed_at?: string | null;
        };
        Update: {
          id?: string;
          student_id?: string;
          student_id_number?: string;
          department?: string | null;
          decision?: ApprovalStatus;
          reviewed_by?: string | null;
          rejection_reason?: string | null;
          submitted_at?: string;
          reviewed_at?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "student_verifications_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: true;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "student_verifications_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      queues: {
        Row: {
          id: string;
          name: string;
          office_name: string;
          description: string | null;
          ticket_prefix: string;
          is_active: boolean;
          next_sequence_number: number;
          current_ticket_id: string | null;
          current_ticket_code: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          office_name: string;
          description?: string | null;
          ticket_prefix: string;
          is_active?: boolean;
          next_sequence_number?: number;
          current_ticket_id?: string | null;
          current_ticket_code?: string | null;
          created_by: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          office_name?: string;
          description?: string | null;
          ticket_prefix?: string;
          is_active?: boolean;
          next_sequence_number?: number;
          current_ticket_id?: string | null;
          current_ticket_code?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "queues_created_by_fkey";
            columns: ["created_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      staff_assignments: {
        Row: {
          id: string;
          staff_id: string;
          queue_id: string;
          assigned_by: string;
          assigned_at: string;
        };
        Insert: {
          id?: string;
          staff_id: string;
          queue_id: string;
          assigned_by: string;
          assigned_at?: string;
        };
        Update: {
          id?: string;
          staff_id?: string;
          queue_id?: string;
          assigned_by?: string;
          assigned_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "staff_assignments_staff_id_fkey";
            columns: ["staff_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_assignments_queue_id_fkey";
            columns: ["queue_id"];
            isOneToOne: false;
            referencedRelation: "queues";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "staff_assignments_assigned_by_fkey";
            columns: ["assigned_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      queue_tickets: {
        Row: {
          id: string;
          queue_id: string;
          student_id: string;
          ticket_code: string;
          sequence_number: number;
          status: TicketStatus;
          created_at: string;
          called_at: string | null;
          completed_at: string | null;
          skipped_at: string | null;
          processed_by: string | null;
        };
        Insert: {
          id?: string;
          queue_id: string;
          student_id: string;
          ticket_code: string;
          sequence_number: number;
          status?: TicketStatus;
          created_at?: string;
          called_at?: string | null;
          completed_at?: string | null;
          skipped_at?: string | null;
          processed_by?: string | null;
        };
        Update: {
          id?: string;
          queue_id?: string;
          student_id?: string;
          ticket_code?: string;
          sequence_number?: number;
          status?: TicketStatus;
          created_at?: string;
          called_at?: string | null;
          completed_at?: string | null;
          skipped_at?: string | null;
          processed_by?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "queue_tickets_queue_id_fkey";
            columns: ["queue_id"];
            isOneToOne: false;
            referencedRelation: "queues";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "queue_tickets_student_id_fkey";
            columns: ["student_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "queue_tickets_processed_by_fkey";
            columns: ["processed_by"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          ticket_id: string;
          queue_id: string;
          type: NotificationType;
          message: string;
          is_read: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          ticket_id: string;
          queue_id: string;
          type: NotificationType;
          message: string;
          is_read?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          user_id?: string;
          ticket_id?: string;
          queue_id?: string;
          type?: NotificationType;
          message?: string;
          is_read?: boolean;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_fkey";
            columns: ["user_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_ticket_id_fkey";
            columns: ["ticket_id"];
            isOneToOne: false;
            referencedRelation: "queue_tickets";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "notifications_queue_id_fkey";
            columns: ["queue_id"];
            isOneToOne: false;
            referencedRelation: "queues";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          actor_id: string | null;
          action: string;
          target_type: string;
          target_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: {
          id?: string;
          actor_id?: string | null;
          action: string;
          target_type: string;
          target_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Update: {
          id?: string;
          actor_id?: string | null;
          action?: string;
          target_type?: string;
          target_id?: string | null;
          metadata?: Json;
          created_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "audit_logs_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "profiles";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: Record<string, never>;
    Functions: {
      is_admin: {
        Args: { p_user_id: string };
        Returns: boolean;
      };
      is_staff_assigned_to_queue: {
        Args: { p_user_id: string; p_queue_id: string };
        Returns: boolean;
      };
      join_queue_atomic: {
        Args: { p_queue_id: string };
        Returns: Database["public"]["Tables"]["queue_tickets"]["Row"];
      };
      call_next_ticket_atomic: {
        Args: { p_queue_id: string };
        Returns: {
          queue: Database["public"]["Tables"]["queues"]["Row"];
          ticket: Database["public"]["Tables"]["queue_tickets"]["Row"];
        };
      };
      complete_ticket_atomic: {
        Args: { p_ticket_id: string };
        Returns: Database["public"]["Tables"]["queue_tickets"]["Row"];
      };
      skip_ticket_atomic: {
        Args: { p_ticket_id: string };
        Returns: Database["public"]["Tables"]["queue_tickets"]["Row"];
      };
      get_ticket_position_metrics: {
        Args: { p_ticket_id: string };
        Returns: {
          ticket_id: string;
          queue_id: string;
          ticket_code: string;
          status: TicketStatus;
          sequence_number: number;
          students_ahead: number;
          total_waiting: number;
          currently_serving_code: string | null;
          queue_is_active: boolean;
        }[];
      };
    };
    Enums: Record<string, never>;
  };
}
