-- ============================================================================
-- QueueCast Migration 0005: Fix SECURITY DEFINER Role Checks & Internal Grants
-- ============================================================================
-- Forward migration fixing live-verified SECURITY DEFINER authorization bypasses:
--   1. Never treat current_user = 'postgres' inside SECURITY DEFINER functions as
--      proof of administrator or service_role privilege (current_user reflects the
--      function owner inside SECURITY DEFINER, not the PostgREST caller).
--   2. Centralize trusted server/admin context detection using request JWT role
--      claims (request.jwt.claim.role / request.jwt.claims) for service_role, or
--      direct DB administrator sessions via session_user with no JWT claim.
--   3. Preserve non-recursive admin/assignment lookups for authenticated callers.
--   4. Revoke direct EXECUTE on notify_two_ahead_for_queue(uuid) from PUBLIC,
--      anon, and authenticated (and anon on helper RPCs).
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Internal Helper: Trusted service_role / Direct DB Admin Context Check
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_trusted_db_or_service_context()
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_jwt_role text;
  v_jwt_claims text;
BEGIN
  v_jwt_role := NULLIF(current_setting('request.jwt.claim.role', true), '');
  IF v_jwt_role IS NULL THEN
    v_jwt_claims := NULLIF(current_setting('request.jwt.claims', true), '');
    IF v_jwt_claims IS NOT NULL THEN
      BEGIN
        v_jwt_role := NULLIF((v_jwt_claims::jsonb ->> 'role'), '');
      EXCEPTION
        WHEN OTHERS THEN
          v_jwt_role := NULL;
      END;
    END IF;
  END IF;

  RETURN (
    v_jwt_role = 'service_role'
    OR (
      v_jwt_role IS NULL
      AND session_user IN ('postgres', 'supabase_admin', 'service_role')
    )
  );
END;
$$;

REVOKE ALL ON FUNCTION public.is_trusted_db_or_service_context() FROM PUBLIC, anon, authenticated;

-- ----------------------------------------------------------------------------
-- 1. Hardened Admin Check (No current_user Bypass, No Recursive Calls)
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

  IF public.is_trusted_db_or_service_context() THEN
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

-- ----------------------------------------------------------------------------
-- 2. Hardened Staff Assignment Check (No current_user Bypass, No Recursion)
-- ----------------------------------------------------------------------------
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

  IF public.is_trusted_db_or_service_context() THEN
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

-- ----------------------------------------------------------------------------
-- 3. Hardened Profile Privileged Column Trigger Guard
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid;
BEGIN
  IF public.is_trusted_db_or_service_context() THEN
    RETURN NEW;
  END IF;

  IF NEW.id IS DISTINCT FROM OLD.id
     OR NEW.role IS DISTINCT FROM OLD.role
     OR NEW.approval_status IS DISTINCT FROM OLD.approval_status
     OR NEW.college_email IS DISTINCT FROM OLD.college_email
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    v_actor_id := auth.uid();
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
-- 4. Explicit Function Execution Privileges (Override Supabase Default Grants)
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.is_admin(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(uuid) TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_staff_assigned_to_queue(uuid, uuid) TO authenticated, service_role;

-- Internal helper called only by SECURITY DEFINER queue functions owned by postgres.
REVOKE ALL ON FUNCTION public.notify_two_ahead_for_queue(uuid) FROM PUBLIC, anon, authenticated;
