-- ============================================================================
-- QueueCast Migration 0001: Initial Relational Schema, Constraints & Indexes
-- ============================================================================
-- Implements normalized core entities for Profiles, Student Verifications,
-- Queues, Staff Assignments, Queue Tickets, Notifications, and Audit Logs.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- Shared updated_at trigger helper
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 1. Profiles (1:1 with auth.users)
-- ----------------------------------------------------------------------------
CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(btrim(full_name)) BETWEEN 2 AND 120),
  college_email text NOT NULL UNIQUE CHECK (position('@' in college_email) > 1),
  role text NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'staff', 'admin')),
  approval_status text NOT NULL DEFAULT 'pending' CHECK (
    approval_status IN ('pending', 'approved', 'rejected')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX profiles_role_approval_idx
  ON public.profiles (role, approval_status);

CREATE TRIGGER profiles_set_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Student Verifications
-- ----------------------------------------------------------------------------
CREATE TABLE public.student_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL UNIQUE REFERENCES public.profiles (id) ON DELETE CASCADE,
  student_id_number text NOT NULL UNIQUE CHECK (
    char_length(btrim(student_id_number)) BETWEEN 3 AND 64
  ),
  department text CHECK (department IS NULL OR char_length(btrim(department)) <= 120),
  decision text NOT NULL DEFAULT 'pending' CHECK (
    decision IN ('pending', 'approved', 'rejected')
  ),
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  rejection_reason text CHECK (
    rejection_reason IS NULL OR char_length(btrim(rejection_reason)) <= 500
  ),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  reviewed_at timestamptz
);

CREATE INDEX student_verifications_decision_submitted_idx
  ON public.student_verifications (decision, submitted_at ASC);

-- ----------------------------------------------------------------------------
-- 3. Queues
-- ----------------------------------------------------------------------------
CREATE TABLE public.queues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 120),
  office_name text NOT NULL CHECK (char_length(btrim(office_name)) BETWEEN 2 AND 120),
  description text CHECK (description IS NULL OR char_length(description) <= 500),
  ticket_prefix text NOT NULL UNIQUE CHECK (ticket_prefix ~ '^[A-Z0-9]{2,8}$'),
  is_active boolean NOT NULL DEFAULT false,
  next_sequence_number integer NOT NULL DEFAULT 1 CHECK (next_sequence_number >= 1),
  current_ticket_id uuid NULL,
  current_ticket_code text NULL,
  created_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX queues_is_active_idx
  ON public.queues (is_active);

CREATE TRIGGER queues_set_updated_at
  BEFORE UPDATE ON public.queues
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 4. Staff Assignments
-- ----------------------------------------------------------------------------
CREATE TABLE public.staff_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  staff_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  queue_id uuid NOT NULL REFERENCES public.queues (id) ON DELETE CASCADE,
  assigned_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE RESTRICT,
  assigned_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT staff_assignments_unique_staff_queue UNIQUE (staff_id, queue_id)
);

CREATE INDEX staff_assignments_queue_id_idx
  ON public.staff_assignments (queue_id);

-- ----------------------------------------------------------------------------
-- 5. Queue Tickets
-- ----------------------------------------------------------------------------
CREATE TABLE public.queue_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_id uuid NOT NULL REFERENCES public.queues (id) ON DELETE CASCADE,
  student_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  ticket_code text NOT NULL UNIQUE CHECK (char_length(btrim(ticket_code)) BETWEEN 3 AND 32),
  sequence_number integer NOT NULL CHECK (sequence_number >= 1),
  status text NOT NULL DEFAULT 'waiting' CHECK (
    status IN ('waiting', 'called', 'completed', 'skipped')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  called_at timestamptz,
  completed_at timestamptz,
  skipped_at timestamptz,
  processed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  CONSTRAINT queue_tickets_unique_queue_sequence UNIQUE (queue_id, sequence_number),
  CONSTRAINT queue_tickets_id_queue_unique UNIQUE (id, queue_id),
  CONSTRAINT queue_tickets_status_timestamps_chk CHECK (
    (status = 'waiting' AND called_at IS NULL AND completed_at IS NULL AND skipped_at IS NULL)
    OR (status = 'called' AND called_at IS NOT NULL AND completed_at IS NULL AND skipped_at IS NULL)
    OR (status = 'completed' AND completed_at IS NOT NULL AND skipped_at IS NULL)
    OR (status = 'skipped' AND skipped_at IS NOT NULL AND completed_at IS NULL)
  )
);

-- Enforce that queues.current_ticket_id always belongs to the same queue.
ALTER TABLE public.queues
  ADD CONSTRAINT queues_current_ticket_same_queue_fk
  FOREIGN KEY (current_ticket_id, id)
  REFERENCES public.queue_tickets (id, queue_id)
  DEFERRABLE INITIALLY DEFERRED;

-- Prevent a student from holding more than one active ticket in the same queue.
CREATE UNIQUE INDEX queue_tickets_one_active_per_student_idx
  ON public.queue_tickets (queue_id, student_id)
  WHERE status IN ('waiting', 'called');

-- Prevent more than one concurrently called ticket in the same queue.
CREATE UNIQUE INDEX queue_tickets_one_called_per_queue_idx
  ON public.queue_tickets (queue_id)
  WHERE status = 'called';

-- Optimize FIFO queue lookup and students-ahead counts.
CREATE INDEX queue_tickets_queue_status_seq_idx
  ON public.queue_tickets (queue_id, status, sequence_number ASC);

CREATE INDEX queue_tickets_student_created_idx
  ON public.queue_tickets (student_id, created_at DESC);

-- ----------------------------------------------------------------------------
-- 6. Notifications
-- ----------------------------------------------------------------------------
CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  ticket_id uuid NOT NULL REFERENCES public.queue_tickets (id) ON DELETE CASCADE,
  queue_id uuid NOT NULL REFERENCES public.queues (id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('two_ahead', 'called', 'completed', 'skipped')),
  message text NOT NULL CHECK (char_length(btrim(message)) BETWEEN 1 AND 500),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  -- Deduplicate per (ticket_id, type) while allowing new alerts on new tickets (e.g., rejoin).
  CONSTRAINT notifications_unique_ticket_type UNIQUE (ticket_id, type)
);

CREATE INDEX notifications_user_unread_created_idx
  ON public.notifications (user_id, is_read, created_at DESC);

-- ----------------------------------------------------------------------------
-- 7. Audit Logs (Sanitized — never store secrets, tokens, or raw passwords)
-- ----------------------------------------------------------------------------
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  action text NOT NULL CHECK (char_length(btrim(action)) BETWEEN 2 AND 100),
  target_type text NOT NULL CHECK (char_length(btrim(target_type)) BETWEEN 2 AND 64),
  target_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX audit_logs_created_at_idx
  ON public.audit_logs (created_at DESC);

CREATE INDEX audit_logs_target_idx
  ON public.audit_logs (target_type, target_id);
