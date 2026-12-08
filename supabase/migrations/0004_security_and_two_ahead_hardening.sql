-- ============================================================================
-- QueueCast Migration 0004: Security, Lock Ordering & Two-Ahead Hardening
-- ============================================================================
-- Forward migration addressing Phase 1 pre-deployment review findings:
--   A. Restrict is_admin() and is_staff_assigned_to_queue() against UUID enum.
--   B. Lock id, college_email, and created_at in guard_profile_privileged_columns().
--   C. Trigger notify_two_ahead_for_queue() inside join_queue_atomic().
--   D. Standardize parent-before-child lock order (queues -> queue_tickets)
--      in complete_ticket_atomic() and skip_ticket_atomic().
--   E. Add duplicate-detection preflight checks and case-insensitive unique
--      indexes on profiles(college_email) and student_verifications(student_id_number).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- A. Helper RPC Authorization Hardening
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin(p_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller_id uuid;
  v_is_caller_admin boolean;
BEGIN
  IF p_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR current_setting('request.jwt.claim.role', true) = 'service_role' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = p_user_id
        AND role = 'admin'
    );
  END IF;

  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN
    RETURN false;
  END IF;

  IF p_user_id <> v_caller_id THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = v_caller_id
        AND role = 'admin'
    )
    INTO v_is_caller_admin;

    IF NOT v_is_caller_admin THEN
      RAISE EXCEPTION 'FORBIDDEN: Cannot inspect another user''s admin status.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.profiles
    WHERE id = p_user_id
      AND role = 'admin'
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.is_staff_assigned_to_queue(p_user_id uuid, p_queue_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_caller_id uuid;
  v_is_caller_admin boolean;
BEGIN
  IF p_user_id IS NULL OR p_queue_id IS NULL THEN
    RETURN false;
  END IF;

  IF current_user IN ('postgres', 'supabase_admin', 'service_role')
     OR current_setting('request.jwt.claim.role', true) = 'service_role' THEN
    RETURN EXISTS (
      SELECT 1
      FROM public.profiles p
      INNER JOIN public.staff_assignments sa ON sa.staff_id = p.id
      WHERE p.id = p_user_id
        AND p.role = 'staff'
        AND sa.queue_id = p_queue_id
    );
  END IF;

  v_caller_id := auth.uid();
  IF v_caller_id IS NULL THEN
    RETURN false;
  END IF;

  IF p_user_id <> v_caller_id THEN
    SELECT EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE id = v_caller_id
        AND role = 'admin'
    )
    INTO v_is_caller_admin;

    IF NOT v_is_caller_admin THEN
      RAISE EXCEPTION 'FORBIDDEN: Cannot inspect another user''s queue assignment.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.profiles p
    INNER JOIN public.staff_assignments sa ON sa.staff_id = p.id
    WHERE p.id = p_user_id
      AND p.role = 'staff'
      AND sa.queue_id = p_queue_id
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- B. Profile Privileged & Immutable Column Protection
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

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.approval_status IS DISTINCT FROM OLD.approval_status
     OR NEW.college_email IS DISTINCT FROM OLD.college_email
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    IF v_actor_id IS NULL OR NOT public.is_admin(v_actor_id) THEN
      RAISE EXCEPTION
        'FORBIDDEN: Only administrators may modify id, role, approval_status, college_email, or created_at.'
        USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- C. Two-Ahead Notification Evaluation on Queue Join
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

  -- Lock target queue row first to serialize sequence generation and active checks.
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

  -- Trigger two_ahead when a newly joined ticket lands at waiting position 3
  -- (exactly 2 eligible waiting students ahead), deduplicated by UNIQUE (ticket_id, type).
  PERFORM public.notify_two_ahead_for_queue(p_queue_id);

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
-- D. Consistent Lock Ordering (Parent queues -> Child queue_tickets)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.complete_ticket_atomic(p_ticket_id uuid)
RETURNS public.queue_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_queue_id uuid;
  v_queue public.queues;
  v_ticket public.queue_tickets;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  -- Resolve immutable queue_id first without locking child before parent.
  SELECT queue_id INTO v_queue_id
  FROM public.queue_tickets
  WHERE id = p_ticket_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ticket does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.is_admin(v_actor_id)
    OR public.is_staff_assigned_to_queue(v_actor_id, v_queue_id)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Caller is not authorized for this queue.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock parent queue row first, then child ticket row (consistent with call_next_ticket_atomic).
  SELECT * INTO v_queue
  FROM public.queues
  WHERE id = v_queue_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Queue does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_ticket
  FROM public.queue_tickets
  WHERE id = p_ticket_id
    AND queue_id = v_queue_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ticket does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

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
  WHERE id = v_queue_id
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
    v_queue_id,
    'completed',
    format('Your request for ticket %s (%s) has been marked completed.', v_ticket.ticket_code, v_queue.name)
  )
  ON CONFLICT (ticket_id, type) DO NOTHING;

  PERFORM public.notify_two_ahead_for_queue(v_queue_id);

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_actor_id,
    'ticket_completed',
    'queue_ticket',
    v_ticket.id,
    jsonb_build_object(
      'queue_id', v_queue_id,
      'ticket_code', v_ticket.ticket_code
    )
  );

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.complete_ticket_atomic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.complete_ticket_atomic(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.skip_ticket_atomic(p_ticket_id uuid)
RETURNS public.queue_tickets
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
  v_queue_id uuid;
  v_queue public.queues;
  v_ticket public.queue_tickets;
BEGIN
  v_actor_id := auth.uid();
  IF v_actor_id IS NULL THEN
    RAISE EXCEPTION 'UNAUTHORIZED: Authentication required.'
      USING ERRCODE = '28000';
  END IF;

  -- Resolve immutable queue_id first without locking child before parent.
  SELECT queue_id INTO v_queue_id
  FROM public.queue_tickets
  WHERE id = p_ticket_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ticket does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  IF NOT (
    public.is_admin(v_actor_id)
    OR public.is_staff_assigned_to_queue(v_actor_id, v_queue_id)
  ) THEN
    RAISE EXCEPTION 'FORBIDDEN: Caller is not authorized for this queue.'
      USING ERRCODE = '42501';
  END IF;

  -- Lock parent queue row first, then child ticket row (consistent with call_next_ticket_atomic).
  SELECT * INTO v_queue
  FROM public.queues
  WHERE id = v_queue_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Queue does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_ticket
  FROM public.queue_tickets
  WHERE id = p_ticket_id
    AND queue_id = v_queue_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'NOT_FOUND: Ticket does not exist.'
      USING ERRCODE = 'P0002';
  END IF;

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
  WHERE id = v_queue_id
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
    v_queue_id,
    'skipped',
    format(
      'Your ticket %s for %s was marked Skipped / No-Show because your turn was missed. You may rejoin the active queue to obtain a new ticket at the end of the line.',
      v_ticket.ticket_code,
      v_queue.name
    )
  )
  ON CONFLICT (ticket_id, type) DO NOTHING;

  PERFORM public.notify_two_ahead_for_queue(v_queue_id);

  INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
  VALUES (
    v_actor_id,
    'ticket_skipped',
    'queue_ticket',
    v_ticket.id,
    jsonb_build_object(
      'queue_id', v_queue_id,
      'ticket_code', v_ticket.ticket_code
    )
  );

  RETURN v_ticket;
END;
$$;

REVOKE ALL ON FUNCTION public.skip_ticket_atomic(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.skip_ticket_atomic(uuid) TO authenticated;

-- ----------------------------------------------------------------------------
-- E. Duplicate-Detection Preflights & Case-Insensitive Unique Indexes
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_dup_email_count integer;
  v_dup_student_id_count integer;
BEGIN
  SELECT COUNT(*)
  INTO v_dup_email_count
  FROM (
    SELECT lower(btrim(college_email)) AS normalized_email
    FROM public.profiles
    GROUP BY lower(btrim(college_email))
    HAVING COUNT(*) > 1
  ) dup_emails;

  IF v_dup_email_count > 0 THEN
    RAISE EXCEPTION
      'MIGRATION_PREFLIGHT_FAILED: Found % duplicate case-insensitive college_email group(s) in public.profiles. Resolve conflicting rows before applying 0004.',
      v_dup_email_count
      USING ERRCODE = '23505';
  END IF;

  SELECT COUNT(*)
  INTO v_dup_student_id_count
  FROM (
    SELECT upper(btrim(student_id_number)) AS normalized_student_id
    FROM public.student_verifications
    GROUP BY upper(btrim(student_id_number))
    HAVING COUNT(*) > 1
  ) dup_ids;

  IF v_dup_student_id_count > 0 THEN
    RAISE EXCEPTION
      'MIGRATION_PREFLIGHT_FAILED: Found % duplicate case-insensitive student_id_number group(s) in public.student_verifications. Resolve conflicting rows before applying 0004.',
      v_dup_student_id_count
      USING ERRCODE = '23505';
  END IF;
END
$$;

CREATE UNIQUE INDEX IF NOT EXISTS profiles_college_email_lower_uidx
  ON public.profiles (lower(btrim(college_email)));

CREATE UNIQUE INDEX IF NOT EXISTS student_verifications_id_number_upper_uidx
  ON public.student_verifications (upper(btrim(student_id_number)));
