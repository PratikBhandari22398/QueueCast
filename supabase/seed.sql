-- =============================================================================
-- QueueCast — Traditional Standalone SQL Seed (Supabase SQL Editor / psql)
-- =============================================================================
-- Usage:
--   Open Supabase Dashboard -> SQL Editor -> New query -> Paste this file -> Run.
--   Requires migrations 0001 through 0005 to be applied first.
--
-- SAFETY NOTICE:
--   Development / Demo Staging seed ONLY. Never execute demo credential seeds
--   inside a live production database holding real student PII without changing
--   all passwords immediately.
--
-- Default demo password for ALL accounts created below:
--   QueueCastDemo!2026
-- =============================================================================

DO $$
DECLARE
  v_password      text := 'QueueCastDemo!2026';
  v_pw_hash       text := extensions.crypt(v_password, extensions.gen_salt('bf'));
  v_admin_id      uuid;
  v_staff_id      uuid;
  v_student_id    uuid;
  v_peer1_id      uuid;
  v_peer2_id      uuid;
  v_peer3_id      uuid;
  v_pending_id    uuid;
  v_bon_id        uuid;
  v_exm_id        uuid;
  v_hod_id        uuid;
  v_adm_id        uuid;
  v_bon_called_id uuid;
  v_bon_wait5_id  uuid;
  v_exm_called_id uuid;
  v_hod_skip1_id  uuid;
  v_hod_called_id uuid;

  -- Helper inner record type
  v_spec RECORD;
  v_uid  uuid;
BEGIN
  FOR v_spec IN
    SELECT *
    FROM (
      VALUES
        ('10000000-0000-4000-8000-000000000001'::uuid, 'demo.admin@queuecast.edu',   'Dr. Arvind Kulkarni',  'admin',   'approved', NULL,          NULL),
        ('10000000-0000-4000-8000-000000000002'::uuid, 'demo.staff@queuecast.edu',   'Prof. Meera Deshmukh', 'staff',   'approved', NULL,          NULL),
        ('10000000-0000-4000-8000-000000000003'::uuid, 'demo.student@queuecast.edu', 'Aarav Sharma',         'student', 'approved', 'CS2026-0104', 'Computer Science'),
        ('10000000-0000-4000-8000-000000000004'::uuid, 'riya.patel@queuecast.edu',   'Riya Patel',           'student', 'approved', 'CS2026-0101', 'Computer Science'),
        ('10000000-0000-4000-8000-000000000005'::uuid, 'kabir.verma@queuecast.edu',  'Kabir Verma',          'student', 'approved', 'EC2026-0102', 'Electronics Engineering'),
        ('10000000-0000-4000-8000-000000000006'::uuid, 'ananya.singh@queuecast.edu', 'Ananya Singh',         'student', 'approved', 'ME2026-0103', 'Mechanical Engineering'),
        ('10000000-0000-4000-8000-000000000007'::uuid, 'neha.pending@queuecast.edu', 'Neha Joshi',           'student', 'pending',  'IT2026-0199', 'Information Technology')
    ) AS t(default_id, email, full_name, role, approval_status, student_id_num, department)
  LOOP
    SELECT id INTO v_uid
    FROM auth.users
    WHERE lower(email) = lower(v_spec.email)
    LIMIT 1;

    IF v_uid IS NULL THEN
      v_uid := v_spec.default_id;
      INSERT INTO auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token_new,
        recovery_token,
        is_sso_user
      )
      VALUES (
        '00000000-0000-0000-0000-000000000000',
        v_uid,
        'authenticated',
        'authenticated',
        v_spec.email,
        v_pw_hash,
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('full_name', v_spec.full_name),
        now(),
        now(),
        '',
        '',
        '',
        '',
        false
      );
    ELSE
      UPDATE auth.users
      SET
        encrypted_password = v_pw_hash,
        email_confirmed_at = COALESCE(email_confirmed_at, now()),
        raw_user_meta_data = COALESCE(raw_user_meta_data, '{}'::jsonb) || jsonb_build_object('full_name', v_spec.full_name),
        updated_at = now()
      WHERE id = v_uid;
    END IF;

    IF NOT EXISTS (
      SELECT 1 FROM auth.identities WHERE user_id = v_uid AND provider = 'email'
    ) THEN
      INSERT INTO auth.identities (
        id,
        user_id,
        provider_id,
        identity_data,
        provider,
        last_sign_in_at,
        created_at,
        updated_at
      )
      VALUES (
        gen_random_uuid(),
        v_uid,
        v_spec.email,
        jsonb_build_object('sub', v_uid::text, 'email', v_spec.email, 'email_verified', true, 'phone_verified', false),
        'email',
        now(),
        now(),
        now()
      );
    END IF;

    INSERT INTO public.profiles (id, full_name, college_email, role, approval_status)
    VALUES (v_uid, v_spec.full_name, v_spec.email, v_spec.role, v_spec.approval_status)
    ON CONFLICT (id) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      college_email = EXCLUDED.college_email,
      role = EXCLUDED.role,
      approval_status = EXCLUDED.approval_status;

    IF v_spec.role = 'student' AND v_spec.student_id_num IS NOT NULL THEN
      INSERT INTO public.student_verifications (
        student_id, student_id_number, department, decision, reviewed_by, reviewed_at, rejection_reason
      )
      VALUES (
        v_uid,
        v_spec.student_id_num,
        v_spec.department,
        v_spec.approval_status,
        CASE WHEN v_spec.approval_status = 'approved' THEN v_admin_id ELSE NULL END,
        CASE WHEN v_spec.approval_status = 'approved' THEN now() ELSE NULL END,
        NULL
      )
      ON CONFLICT (student_id) DO UPDATE SET
        student_id_number = EXCLUDED.student_id_number,
        department = EXCLUDED.department,
        decision = EXCLUDED.decision,
        reviewed_by = EXCLUDED.reviewed_by,
        reviewed_at = EXCLUDED.reviewed_at,
        rejection_reason = NULL;
    END IF;

    IF v_spec.email = 'demo.admin@queuecast.edu'   THEN v_admin_id   := v_uid; END IF;
    IF v_spec.email = 'demo.staff@queuecast.edu'   THEN v_staff_id   := v_uid; END IF;
    IF v_spec.email = 'demo.student@queuecast.edu' THEN v_student_id := v_uid; END IF;
    IF v_spec.email = 'riya.patel@queuecast.edu'   THEN v_peer1_id   := v_uid; END IF;
    IF v_spec.email = 'kabir.verma@queuecast.edu'  THEN v_peer2_id   := v_uid; END IF;
    IF v_spec.email = 'ananya.singh@queuecast.edu' THEN v_peer3_id   := v_uid; END IF;
    IF v_spec.email = 'neha.pending@queuecast.edu' THEN v_pending_id := v_uid; END IF;
  END LOOP;

  -- Queues (Bonafide, Exam Form, HOD Office active; Admission paused for Admin toggle)
  INSERT INTO public.queues (name, office_name, description, ticket_prefix, is_active, created_by)
  VALUES
    ('Bonafide Certificate Desk', 'Student Affairs Block A, Room 104', 'Issues signed bonafide certificates, fee structure statements, and student enrollment letters.', 'BON', true, v_admin_id),
    ('Exam Form Submission',      'Examination Cell, Window 2',       'Semester examination form verification, ATKT scrutiny, and hall ticket endorsement.',          'EXM', true, v_admin_id),
    ('HOD Office',                'CS Department, 2nd Floor, Room 208', 'Head of Department academic approvals, internship NOC letters, and credit sign-offs.',       'HOD', true, v_admin_id),
    ('Admission Form Submission', 'Admissions Block B, Counter 1',    'New academic intake enrollment check and original document verification (Admin toggle demo).', 'ADM', false, v_admin_id)
  ON CONFLICT (ticket_prefix) DO UPDATE SET
    name = EXCLUDED.name,
    office_name = EXCLUDED.office_name,
    description = EXCLUDED.description,
    is_active = EXCLUDED.is_active;

  SELECT id INTO v_bon_id FROM public.queues WHERE ticket_prefix = 'BON';
  SELECT id INTO v_exm_id FROM public.queues WHERE ticket_prefix = 'EXM';
  SELECT id INTO v_hod_id FROM public.queues WHERE ticket_prefix = 'HOD';
  SELECT id INTO v_adm_id FROM public.queues WHERE ticket_prefix = 'ADM';

  INSERT INTO public.staff_assignments (staff_id, queue_id, assigned_by)
  VALUES
    (v_staff_id, v_bon_id, v_admin_id),
    (v_staff_id, v_exm_id, v_admin_id),
    (v_staff_id, v_hod_id, v_admin_id),
    (v_staff_id, v_adm_id, v_admin_id)
  ON CONFLICT (staff_id, queue_id) DO NOTHING;

  -- Seed Bonafide tickets if queue currently has 0 tickets
  IF NOT EXISTS (SELECT 1 FROM public.queue_tickets WHERE queue_id = v_bon_id) THEN
    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status, called_at, completed_at, processed_by)
    VALUES (v_bon_id, v_peer3_id, 'BON-001', 1, 'completed', now() - interval '25 minutes', now() - interval '15 minutes', v_staff_id);

    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status, called_at, processed_by)
    VALUES (v_bon_id, v_peer1_id, 'BON-002', 2, 'called', now() - interval '6 minutes', v_staff_id)
    RETURNING id INTO v_bon_called_id;

    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status)
    VALUES
      (v_bon_id, v_peer2_id, 'BON-003', 3, 'waiting'),
      (v_bon_id, v_peer3_id, 'BON-004', 4, 'waiting');

    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status)
    VALUES (v_bon_id, v_student_id, 'BON-005', 5, 'waiting')
    RETURNING id INTO v_bon_wait5_id;

    UPDATE public.queues
    SET next_sequence_number = 6,
        current_ticket_id = v_bon_called_id,
        current_ticket_code = 'BON-002'
    WHERE id = v_bon_id;

    INSERT INTO public.notifications (user_id, queue_id, ticket_id, type, message, is_read)
    VALUES (
      v_student_id,
      v_bon_id,
      v_bon_wait5_id,
      'two_ahead',
      'Two students remain ahead for BON-005 at Bonafide Certificate Desk. Proceed toward Student Affairs Block A, Room 104.',
      false
    )
    ON CONFLICT (ticket_id, type) DO NOTHING;
  END IF;

  -- Seed Exam Form tickets if empty
  IF NOT EXISTS (SELECT 1 FROM public.queue_tickets WHERE queue_id = v_exm_id) THEN
    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status, called_at, processed_by)
    VALUES (v_exm_id, v_peer1_id, 'EXM-001', 1, 'called', now() - interval '4 minutes', v_staff_id)
    RETURNING id INTO v_exm_called_id;

    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status)
    VALUES (v_exm_id, v_peer2_id, 'EXM-002', 2, 'waiting');

    UPDATE public.queues
    SET next_sequence_number = 3,
        current_ticket_id = v_exm_called_id,
        current_ticket_code = 'EXM-001'
    WHERE id = v_exm_id;
  END IF;

  -- Seed HOD tickets if empty
  IF NOT EXISTS (SELECT 1 FROM public.queue_tickets WHERE queue_id = v_hod_id) THEN
    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status, called_at, skipped_at, processed_by)
    VALUES (v_hod_id, v_student_id, 'HOD-001', 1, 'skipped', now() - interval '18 minutes', now() - interval '12 minutes', v_staff_id)
    RETURNING id INTO v_hod_skip1_id;

    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status, called_at, processed_by)
    VALUES (v_hod_id, v_peer3_id, 'HOD-002', 2, 'called', now() - interval '3 minutes', v_staff_id)
    RETURNING id INTO v_hod_called_id;

    INSERT INTO public.queue_tickets (queue_id, student_id, ticket_code, sequence_number, status)
    VALUES (v_hod_id, v_peer1_id, 'HOD-003', 3, 'waiting');

    UPDATE public.queues
    SET next_sequence_number = 4,
        current_ticket_id = v_hod_called_id,
        current_ticket_code = 'HOD-002'
    WHERE id = v_hod_id;

    INSERT INTO public.notifications (user_id, queue_id, ticket_id, type, message, is_read)
    VALUES (
      v_student_id,
      v_hod_id,
      v_hod_skip1_id,
      'skipped',
      'Your ticket HOD-001 at HOD Office was marked Skipped / No-Show. Rejoin to receive a new ticket at the end of the line.',
      false
    )
    ON CONFLICT (ticket_id, type) DO NOTHING;
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.audit_logs LIMIT 1) THEN
    INSERT INTO public.audit_logs (actor_id, action, target_type, target_id, metadata)
    VALUES
      (v_admin_id, 'queue_activated', 'queue', v_bon_id, '{"queueName":"Bonafide Certificate Desk","source":"sql_seed"}'::jsonb),
      (v_admin_id, 'student_verification_approved', 'student_verification', v_student_id, '{"studentIdNumber":"CS2026-0104","source":"sql_seed"}'::jsonb);
  END IF;
END
$$;
