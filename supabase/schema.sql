-- SmartLab Supabase Schema & Row-Level Security (RLS) Setup
-- Run this in your Supabase Dashboard -> SQL Editor if RLS blocks inserts from the website.

-- 1. Ensure tables exist (matches your existing students & faculty schema)
CREATE TABLE IF NOT EXISTS public.students (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  usn text,
  semester integer DEFAULT 5,
  department text DEFAULT 'Information Science & Engineering',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.faculty (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  email text NOT NULL,
  designation text DEFAULT 'Assistant Professor',
  department text DEFAULT 'Information Science & Engineering'
);

-- 2. Enable RLS and allow SmartLab client registration inserts & reads
ALTER TABLE public.students ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faculty ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public select on students" ON public.students;
CREATE POLICY "Allow public select on students"
  ON public.students FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public insert on students" ON public.students;
CREATE POLICY "Allow public insert on students"
  ON public.students FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on students" ON public.students;
CREATE POLICY "Allow public update on students"
  ON public.students FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public delete on students" ON public.students;
CREATE POLICY "Allow public delete on students"
  ON public.students FOR DELETE
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public select on faculty" ON public.faculty;
CREATE POLICY "Allow public select on faculty"
  ON public.faculty FOR SELECT
  TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Allow public insert on faculty" ON public.faculty;
CREATE POLICY "Allow public insert on faculty"
  ON public.faculty FOR INSERT
  TO anon, authenticated
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public update on faculty" ON public.faculty;
CREATE POLICY "Allow public update on faculty"
  ON public.faculty FOR UPDATE
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public delete on faculty" ON public.faculty;
CREATE POLICY "Allow public delete on faculty"
  ON public.faculty FOR DELETE
  TO anon, authenticated
  USING (true);

-- 3. Experiment-Wise Internal Marks & Attendance Evaluations (Max 15 Marks)
CREATE TABLE IF NOT EXISTS public.experiment_evaluations (
  id text PRIMARY KEY,
  student_id text NOT NULL,
  student_name text NOT NULL,
  usn text NOT NULL,
  semester_number integer NOT NULL DEFAULT 5,
  batch text NOT NULL DEFAULT 'Batch A',
  experiment_id text NOT NULL,
  experiment_number integer NOT NULL,
  experiment_title text NOT NULL,
  subject_code text NOT NULL,
  original_lab_date text NOT NULL,
  attendance_status text NOT NULL DEFAULT 'Present',
  absence_category text NOT NULL DEFAULT 'None',
  permission_status text NOT NULL DEFAULT 'Not Requested',
  makeup_status text NOT NULL DEFAULT 'None',
  makeup_scheduled_date text,
  makeup_deadline text,
  makeup_completed_date text,
  lab_record_marks numeric(5,2) NOT NULL DEFAULT 0,
  viva_marks numeric(5,2) NOT NULL DEFAULT 0,
  quiz_marks numeric(5,2) NOT NULL DEFAULT 0,
  execution_marks numeric(5,2) NOT NULL DEFAULT 0,
  paste_attempts integer NOT NULL DEFAULT 0,
  paste_deduction numeric(5,2) NOT NULL DEFAULT 0,
  compilation_attempts integer NOT NULL DEFAULT 0,
  compilation_deduction numeric(5,2) NOT NULL DEFAULT 0,
  makeup_penalty numeric(5,2) NOT NULL DEFAULT 0,
  configured_makeup_penalty numeric(5,2) NOT NULL DEFAULT 2,
  deadline_missed_penalty numeric(5,2) NOT NULL DEFAULT 0,
  penalty_applied_once boolean NOT NULL DEFAULT false,
  final_marks numeric(5,2),
  result_status text NOT NULL DEFAULT 'Pending',
  audit_trail jsonb NOT NULL DEFAULT '[]'::jsonb,
  last_updated_at timestamptz DEFAULT now()
);

-- 4. Authorized Academic Absence Permission Requests (VTU / Hackathons / Seminars)
CREATE TABLE IF NOT EXISTS public.authorized_absence_requests (
  id text PRIMARY KEY,
  student_id text NOT NULL,
  student_name text NOT NULL,
  usn text NOT NULL,
  semester_number integer NOT NULL DEFAULT 5,
  batch text NOT NULL DEFAULT 'Batch A',
  experiment_id text NOT NULL,
  experiment_number integer NOT NULL,
  experiment_title text NOT NULL,
  subject_code text NOT NULL,
  date_of_absence text NOT NULL,
  category text NOT NULL,
  reason text NOT NULL,
  event_name text NOT NULL,
  event_description text NOT NULL,
  attachment_name text,
  attachment_type text,
  attachment_data_url text,
  remarks text,
  status text NOT NULL DEFAULT 'Pending Approval',
  requested_at timestamptz DEFAULT now(),
  reviewed_by text,
  reviewed_at timestamptz,
  faculty_remarks text,
  approved_deadline text
);

-- 5. Copy-Paste & Compilation Telemetry Logs per Student per Experiment
CREATE TABLE IF NOT EXISTS public.experiment_activity_logs (
  id text PRIMARY KEY,
  student_id text NOT NULL,
  experiment_id text NOT NULL,
  lab_session_id text NOT NULL,
  log_type text NOT NULL, -- 'paste' | 'compilation'
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE public.experiment_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.authorized_absence_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiment_activity_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public all on experiment_evaluations" ON public.experiment_evaluations;
CREATE POLICY "Allow public all on experiment_evaluations"
  ON public.experiment_evaluations FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all on authorized_absence_requests" ON public.authorized_absence_requests;
CREATE POLICY "Allow public all on authorized_absence_requests"
  ON public.authorized_absence_requests FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all on experiment_activity_logs" ON public.experiment_activity_logs;
CREATE POLICY "Allow public all on experiment_activity_logs"
  ON public.experiment_activity_logs FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

-- 6. Faculty-Controlled Locked Attendance Sheets
CREATE TABLE IF NOT EXISTS public.lab_attendance_sheets (
  id text PRIMARY KEY,
  date text NOT NULL,
  lab_session_id text NOT NULL,
  lab_session_title text NOT NULL,
  semester_number integer NOT NULL DEFAULT 5,
  batch text NOT NULL DEFAULT 'Batch A',
  experiment_id text NOT NULL,
  experiment_number integer NOT NULL,
  experiment_title text NOT NULL,
  subject_code text NOT NULL,
  faculty_id text NOT NULL,
  faculty_name text NOT NULL,
  faculty_employee_code text,
  entries jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_locked boolean NOT NULL DEFAULT true,
  submitted_at timestamptz DEFAULT now(),
  last_modified_at timestamptz DEFAULT now(),
  edit_history jsonb NOT NULL DEFAULT '[]'::jsonb
);

-- 7. Individual Student Verified Execution & Modification Logs
CREATE TABLE IF NOT EXISTS public.student_execution_logs (
  id text PRIMARY KEY,
  student_id text NOT NULL,
  student_name text NOT NULL,
  usn text NOT NULL,
  semester_number integer NOT NULL DEFAULT 5,
  batch text NOT NULL DEFAULT 'Batch A',
  lab_session_id text NOT NULL,
  experiment_id text NOT NULL,
  experiment_number integer NOT NULL,
  experiment_title text NOT NULL,
  action_type text NOT NULL,
  language text NOT NULL,
  timestamp timestamptz DEFAULT now(),
  success boolean NOT NULL DEFAULT true,
  details text NOT NULL,
  code_length integer,
  verdict text
);

ALTER TABLE public.lab_attendance_sheets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_execution_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Allow public all on lab_attendance_sheets" ON public.lab_attendance_sheets;
CREATE POLICY "Allow public all on lab_attendance_sheets"
  ON public.lab_attendance_sheets FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "Allow public all on student_execution_logs" ON public.student_execution_logs;
CREATE POLICY "Allow public all on student_execution_logs"
  ON public.student_execution_logs FOR ALL
  TO anon, authenticated
  USING (true)
  WITH CHECK (true);
