-- ============================================================================
-- QueueCast Migration 0002: Security Helpers, Guards & Atomic Queue Functions
-- ============================================================================
-- All queue mutations run inside SECURITY DEFINER functions with explicit
-- search_path pinning, caller authorization via auth.uid(), and row locking.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Authorization & Staff Assignment Helper Functions
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
      AND role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff_assigned_to_queue(p_user_id uuid, p_queue_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    INNER JOIN public.staff_assignments sa ON sa.staff_id = p.id
    WHERE p.id = p_user_id
      AND p.role = 'staff'
      AND sa.queue_id = p_queue_id
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- Trigger Guards: Protect Privileged Columns From Client Manipulation
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_db_role text;
BEGIN
  v_db_role := current_user;
  v_actor_id := auth.uid();

  -- Allow trusted postgres / supabase_admin / service_role server operations.
  IF v_db_role IN ('postgres', 'supabase_admin', 'service_role')
     OR current_setting('request.jwt.claim.role', true) = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF NEW.role IS DISTINCT FROM OLD.role
     OR NEW.approval_status IS DISTINCT FROM OLD.approval_status THEN
    IF v_actor_id IS NULL OR NOT public.is_admin(v_actor_id) THEN
      RAISE EXCEPTION 'FORBIDDEN: Only administrators may modify role or approval_status.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER profiles_guard_privileged_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_privileged_columns();

CREATE OR REPLACE FUNCTION public.guard_notification_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.user_id IS DISTINCT FROM OLD.user_id
     OR NEW.ticket_id IS DISTINCT FROM OLD.ticket_id
     OR NEW.queue_id IS DISTINCT FROM OLD.queue_id
     OR NEW.type IS DISTINCT FROM OLD.type
     OR NEW.message IS DISTINCT FROM OLD.message
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'FORBIDDEN: Only notification read status (is_read) may be updated.'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER notifications_guard_immutable_fields
  BEFORE UPDATE ON public.notifications
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_notification_update();

-- ----------------------------------------------------------------------------
-- Two-Students-Ahead Notification Mechanism
-- ----------------------------------------------------------------------------
-- Exact Trigger Condition:
-- Given all tickets in p_queue_id with status = 'waiting' ordered strictly by
-- sequence_number ASC, the ticket at 1-based position 3 (OFFSET 2 LIMIT 1) has
-- exactly 2 eligible waiting students ahead of it.
-- Completed, skipped, and already-called tickets are excluded from waiting order.
-- ON CONFLICT (ticket_id, type) DO NOTHING guarantees zero duplicate alerts
-- across repeated calls or queue updates while preserving alerts for new tickets.
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_two_ahead_for_queue(p_queue_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_target record;
  v_queue_name text;
BEGIN
  SELECT name INTO v_queue_name
  FROM public.queues
  WHERE id = p_queue_id;

  IF v_queue_name IS NULL THEN
    RETURN;
  END IF;

  SELECT qt.id AS ticket_id, qt.student_id, qt.ticket_code
  INTO v_target
  FROM public.queue_tickets qt
  WHERE qt.queue_id = p_queue_id
    AND qt.status = 'waiting'
  ORDER BY qt.sequence_number ASC
  OFFSET 2
  LIMIT 1;

  IF FOUND THEN
    INSERT INTO public.notifications (
      user_id,
      ticket_id,
      queue_id,
      type,
      message
    )
    VALUES (
      v_target.student_id,
      v_target.ticket_id,
      p_queue_id,
      'two_ahead',
      format(
        'Two students remain ahead of your ticket %s for %s. Please proceed toward the office.',
        v_target.ticket_code,
        v_queue_name
      )
    )
    ON CONFLICT (ticket_id, type) DO NOTHING;
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.notify_two_ahead_for_queue(uuid) FROM PUBLIC;

-- ----------------------------------------------------------------------------
-- Atomic Function 1: join_queue_atomic(p_queue_id)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.join_queue_atomic(p_queue_id uuid)
RETURNS public.queue_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_student_id uuid;
  v_profile public.profiles;
  v_queue public.queues;
  v_seq integer;
  v_ticket_code text;
  v_ticket public.queue_tickets;
BEGIN
  v_student_id := auth.uid();
  IF v_student_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_profile
  FROM public.profiles
  WHERE id = v_student_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'FORBIDDEN: User profile not found.'
      USING ERRCODE = '42501';
  END IF;

  IF v_profile.role <> 'student' THEN
    RAISE EXCEPTION 'FORBIDDEN: Only student accounts can join queues.'
      USING ERRCODE = '42501';
  END IF;

  IF v_profile.approval_status <> 'approved' THEN
    RAISE EXCEPTION 'FORBIDDEN: Student account is not approved.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock target queue row to serialize sequence generation and active checks.
  SELECT * INTO v_queue
  FROM public.queues
  WHERE id = p_queue_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Queue does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT v_queue.is_active THEN
    RAISE EXCEPTION 'CONFLICT: Queue is currently inactive.'
      USING ERRCODE = '23514';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.queue_tickets
    WHERE queue_id = p_queue_id
      AND student_id = v_student_id
      AND status IN ('waiting', 'called')
  ) THEN
    RAISE EXCEPTION 'CONFLICT: Duplicate active ticket in this queue.'
      USING ERRCODE = '23505';
  END IF;

  v_seq := v_queue.next_sequence_number;
  v_ticket_code := v_queue.ticket_prefix || '-' || lpad(v_seq::text, 3, '0');

  UPDATE public.queues
  SET next_sequence_number = v_seq + 1
  WHERE id = p_queue_id;

  INSERT INTO public.queue_tickets (
    queue_id,
    student_id,
    ticket_code,
    sequence_number,
    status
  )
  VALUES (
    p_queue_id,
    v_student_id,
    v_ticket_code,
    v_seq,
    'waiting'
  )
  RETURNING * INTO v_ticket;

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_student_id,
    'ticket_joined',
    'queue_ticket',
    v_ticket.id,
    jsonb_build_object(
      'queue_id', p_queue_id,
      'ticket_code', v_ticket.ticket_code,
      'sequence_number', v_ticket.sequence_number
    )
  );

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.join_queue_atomic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.join_queue_atomic(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- Atomic Function 2: call_next_ticket_atomic(p_queue_id)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.call_next_ticket_atomic(p_queue_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_queue public.queues;
  v_ticket public.queue_tickets;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  IF NOT (
    public.is_admin(v_actor_id)
    OR public.is_staff_assigned_to_queue(v_actor_id, p_queue_id)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Caller is not authorized for this queue.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock the queue row so concurrent call-next requests serialize cleanly.
  SELECT * INTO v_queue
  FROM public.queues
  WHERE id = p_queue_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Queue does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_queue.current_ticket_id IS NOT NULL
     OR EXISTS (
       SELECT 1
       FROM public.queue_tickets
       WHERE queue_id = p_queue_id
         AND status = 'called'
     ) THEN
    RAISE EXCEPTION 'CONFLICT: Complete or skip the currently called ticket before calling the next student.'
      USING ERRCODE = '23505';
  END IF;

  SELECT * INTO v_ticket
  FROM public.queue_tickets
  WHERE queue_id = p_queue_id
    AND status = 'waiting'
  ORDER BY sequence_number ASC
  LIMIT 1
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'CONFLICT: No waiting tickets remain in this queue.'
      USING ERRCODE = 'P0002';
  END IF;

  UPDATE public.queue_tickets
  SET status = 'called',
      called_at = now(),
      processed_by = v_actor_id
  WHERE id = v_ticket.id
  RETURNING * INTO v_ticket;

  UPDATE public.queues
  SET current_ticket_id = v_ticket.id,
      current_ticket_code = v_ticket.ticket_code
  WHERE id = p_queue_id
  RETURNING * INTO v_queue;

  INSERT INTO public.notifications (
    user_id,
    ticket_id,
    queue_id,
    type,
    message
  )
  VALUES (
    v_ticket.student_id,
    v_ticket.id,
    p_queue_id,
    'called',
    format(
      'Your ticket %s is now being called at %s (%s).',
      v_ticket.ticket_code,
      v_queue.name,
      v_queue.office_name
    )
  )
  ON CONFLICT (ticket_id, type) DO NOTHING;

  PERFORM public.notify_two_ahead_for_queue(p_queue_id);

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_actor_id,
    'ticket_called',
    'queue_ticket',
    v_ticket.id,
    jsonb_build_object(
      'queue_id', p_queue_id,
      'ticket_code', v_ticket.ticket_code
    )
  );

  RETURN jsonb_build_object(
    'queue', to_jsonb(v_queue),
    'ticket', to_jsonb(v_ticket)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.call_next_ticket_atomic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.call_next_ticket_atomic(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- Atomic Function 3: complete_ticket_atomic(p_ticket_id)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_ticket_atomic(p_ticket_id uuid)
RETURNS public.queue_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_ticket public.queue_tickets;
  v_queue public.queues;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_ticket
  FROM public.queue_tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ticket does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.is_admin(v_actor_id)
    OR public.is_staff_assigned_to_queue(v_actor_id, v_ticket.queue_id)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Caller is not authorized for this queue.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_queue
  FROM public.queues
  WHERE id = v_ticket.queue_id
  FOR UPDATE;

  IF v_ticket.status <> 'called' THEN
    RAISE EXCEPTION 'CONFLICT: Only a currently called ticket can be marked completed.'
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.queue_tickets
  SET status = 'completed',
      completed_at = now(),
      processed_by = v_actor_id
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  UPDATE public.queues
  SET current_ticket_id = NULL,
      current_ticket_code = NULL
  WHERE id = v_ticket.queue_id
    AND current_ticket_id = p_ticket_id;

  INSERT INTO public.notifications (
    user_id,
    ticket_id,
    queue_id,
    type,
    message
  )
  VALUES (
    v_ticket.student_id,
    v_ticket.id,
    v_ticket.queue_id,
    'completed',
    format('Your request for ticket %s (%s) has been marked completed.', v_ticket.ticket_code, v_queue.name)
  )
  ON CONFLICT (ticket_id, type) DO NOTHING;

  PERFORM public.notify_two_ahead_for_queue(v_ticket.queue_id);

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_actor_id,
    'ticket_completed',
    'queue_ticket',
    v_ticket.id,
    jsonb_build_object(
      'queue_id', v_ticket.queue_id,
      'ticket_code', v_ticket.ticket_code
    )
  );

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_ticket_atomic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_ticket_atomic(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- Atomic Function 4: skip_ticket_atomic(p_ticket_id)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.skip_ticket_atomic(p_ticket_id uuid)
RETURNS public.queue_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_ticket public.queue_tickets;
  v_queue public.queues;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_ticket
  FROM public.queue_tickets
  WHERE id = p_ticket_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ticket does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.is_admin(v_actor_id)
    OR public.is_staff_assigned_to_queue(v_actor_id, v_ticket.queue_id)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Caller is not authorized for this queue.'
      USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_queue
  FROM public.queues
  WHERE id = v_ticket.queue_id
  FOR UPDATE;

  IF v_ticket.status <> 'called' THEN
    RAISE EXCEPTION 'CONFLICT: Only a currently called ticket can be marked skipped.'
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.queue_tickets
  SET status = 'skipped',
      skipped_at = now(),
      processed_by = v_actor_id
  WHERE id = p_ticket_id
  RETURNING * INTO v_ticket;

  UPDATE public.queues
  SET current_ticket_id = NULL,
      current_ticket_code = NULL
  WHERE id = v_ticket.queue_id
    AND current_ticket_id = p_ticket_id;

  INSERT INTO public.notifications (
    user_id,
    ticket_id,
    queue_id,
    type,
    message
  )
  VALUES (
    v_ticket.student_id,
    v_ticket.id,
    v_ticket.queue_id,
    'skipped',
    format(
      'Your ticket %s for %s was marked Skipped / No-Show because your turn was missed. You may rejoin the active queue to obtain a new ticket at the end of the line.',
      v_ticket.ticket_code,
      v_queue.name
    )
  )
  ON CONFLICT (ticket_id, type) DO NOTHING;

  PERFORM public.notify_two_ahead_for_queue(v_ticket.queue_id);

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_actor_id,
    'ticket_skipped',
    'queue_ticket',
    v_ticket.id,
    jsonb_build_object(
      'queue_id', v_ticket.queue_id,
      'ticket_code', v_ticket.ticket_code
    )
  );

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.skip_ticket_atomic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.skip_ticket_atomic(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- Read Helper: get_ticket_position_metrics(p_ticket_id)
-- ----------------------------------------------------------------------------
-- Returns authoritative position & non-PII queue metrics for an owned ticket
-- (or for assigned staff / admin) without exposing other students' records.
CREATE OR REPLACE FUNCTION public.get_ticket_position_metrics(p_ticket_id uuid)
RETURNS TABLE (
  ticket_id uuid,
  queue_id uuid,
  ticket_code text,
  status text,
  sequence_number integer,
  students_ahead bigint,
  total_waiting bigint,
  currently_serving_code text,
  queue_is_active boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_ticket public.queue_tickets;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  SELECT * INTO v_ticket
  FROM public.queue_tickets
  WHERE id = p_ticket_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ticket does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF v_ticket.student_id <> v_actor_id
     AND NOT public.is_admin(v_actor_id)
     AND NOT public.is_staff_assigned_to_queue(v_actor_id, v_ticket.queue_id) THEN
    RAISE EXCEPTION 'FORBIDDEN: Access denied.'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    v_ticket.id,
    v_ticket.queue_id,
    v_ticket.ticket_code,
    v_ticket.status,
    v_ticket.sequence_number,
    CASE
      WHEN v_ticket.status = 'waiting' THEN (
        SELECT COUNT(*)
        FROM public.queue_tickets qt
        WHERE qt.queue_id = v_ticket.queue_id
          AND qt.status = 'waiting'
          AND qt.sequence_number < v_ticket.sequence_number
      )
      ELSE 0::bigint
    END AS students_ahead,
    (
      SELECT COUNT(*)
      FROM public.queue_tickets qt
      WHERE qt.queue_id = v_ticket.queue_id
        AND qt.status = 'waiting'
    ) AS total_waiting,
    q.current_ticket_code,
    q.is_active
  FROM public.queues q
  WHERE q.id = v_ticket.queue_id;
END;
$$;

REVOKE ALL ON FUNCTION public.get_ticket_position_metrics(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_ticket_position_metrics(uuid) TO authenticated;
