-- ============================================================================
-- QueueCast Migration 0003: Row Level Security (RLS) & Realtime Preparation
-- ============================================================================
-- Enables RLS on all application tables, enforces strict least-privilege
-- policies per role, and publishes only safe queue/ticket/notification tables
-- to Supabase Realtime.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Enable Row Level Security on All Tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.staff_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.queue_tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- 1. Profiles Policies
-- ----------------------------------------------------------------------------
CREATE POLICY "profiles_select_own"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (id = auth.uid());

CREATE POLICY "profiles_select_admin"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- Staff can read only basic profile info for students holding active tickets
-- in queues explicitly assigned to that staff member.
CREATE POLICY "profiles_select_staff_active_queue_students"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.queue_tickets qt
      WHERE qt.student_id = profiles.id
        AND qt.status IN ('waiting', 'called')
        AND public.is_staff_assigned_to_queue(auth.uid(), qt.queue_id)
    )
  );

CREATE POLICY "profiles_insert_self_student"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    id = auth.uid()
    AND role = 'student'
    AND approval_status = 'pending'
  );

CREATE POLICY "profiles_update_own_safe"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

CREATE POLICY "profiles_update_admin"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 2. Student Verifications Policies (Strictly Owner + Admin; Hidden from Staff)
-- ----------------------------------------------------------------------------
CREATE POLICY "verifications_select_own"
  ON public.student_verifications
  FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "verifications_select_admin"
  ON public.student_verifications
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "verifications_insert_own_pending"
  ON public.student_verifications
  FOR INSERT
  TO authenticated
  WITH CHECK (
    student_id = auth.uid()
    AND decision = 'pending'
    AND reviewed_by IS NULL
    AND reviewed_at IS NULL
  );

CREATE POLICY "verifications_update_admin"
  ON public.student_verifications
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 3. Queues Policies
-- ----------------------------------------------------------------------------
-- Authenticated approved students, assigned staff, and admins may read queues.
-- Pending/rejected students can also read non-PII active queue listings?
-- Per AGENTS.md: pending/rejected students are blocked from queue operations;
-- restricting queue discovery to approved students, staff, and admins enforces
-- defense-in-depth at the DB layer.
CREATE POLICY "queues_select_approved_or_staff_or_admin"
  ON public.queues
  FOR SELECT
  TO authenticated
  USING (
    public.is_admin(auth.uid())
    OR public.is_staff_assigned_to_queue(auth.uid(), id)
    OR EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.role = 'student'
        AND p.approval_status = 'approved'
    )
  );

CREATE POLICY "queues_insert_admin"
  ON public.queues
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid())
    AND created_by = auth.uid()
  );

CREATE POLICY "queues_update_admin"
  ON public.queues
  FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

CREATE POLICY "queues_delete_admin"
  ON public.queues
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 4. Staff Assignments Policies
-- ----------------------------------------------------------------------------
CREATE POLICY "staff_assignments_select_own"
  ON public.staff_assignments
  FOR SELECT
  TO authenticated
  USING (staff_id = auth.uid());

CREATE POLICY "staff_assignments_select_admin"
  ON public.staff_assignments
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

CREATE POLICY "staff_assignments_insert_admin"
  ON public.staff_assignments
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_admin(auth.uid())
    AND assigned_by = auth.uid()
  );

CREATE POLICY "staff_assignments_delete_admin"
  ON public.staff_assignments
  FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 5. Queue Tickets Policies (Mutations via Atomic SECURITY DEFINER RPCs Only)
-- ----------------------------------------------------------------------------
CREATE POLICY "queue_tickets_select_own"
  ON public.queue_tickets
  FOR SELECT
  TO authenticated
  USING (student_id = auth.uid());

CREATE POLICY "queue_tickets_select_assigned_staff"
  ON public.queue_tickets
  FOR SELECT
  TO authenticated
  USING (public.is_staff_assigned_to_queue(auth.uid(), queue_id));

CREATE POLICY "queue_tickets_select_admin"
  ON public.queue_tickets
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- No INSERT, UPDATE, or DELETE policies exist for authenticated clients on
-- queue_tickets; all ticket writes must go through join_queue_atomic,
-- call_next_ticket_atomic, complete_ticket_atomic, or skip_ticket_atomic.

-- ----------------------------------------------------------------------------
-- 6. Notifications Policies
-- ----------------------------------------------------------------------------
CREATE POLICY "notifications_select_own"
  ON public.notifications
  FOR SELECT
  TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY "notifications_update_own_read"
  ON public.notifications
  FOR UPDATE
  TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ----------------------------------------------------------------------------
-- 7. Audit Logs Policies (Admin Read Only; Writes via Server/Atomic Functions)
-- ----------------------------------------------------------------------------
CREATE POLICY "audit_logs_select_admin"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- ----------------------------------------------------------------------------
-- 8. Supabase Realtime Publication Configuration
-- ----------------------------------------------------------------------------
-- Publish ONLY queues, queue_tickets, and notifications (RLS filters delivery
-- per subscriber). Sensitive tables (student_verifications, profiles,
-- staff_assignments, audit_logs) are intentionally excluded from Realtime.
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime') THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'queues'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.queues;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'queue_tickets'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.queue_tickets;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM pg_publication_tables
      WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'notifications'
    ) THEN
      ALTER PUBLICATION supabase_realtime ADD TABLE public.notifications;
    END IF;
  END IF;
END
$$;
