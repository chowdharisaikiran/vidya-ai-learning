-- ==============================================================================
-- VIDYA PLATFORM - PHASE 21: GROUND-TRUTH VALIDATION & MODEL EVALUATION SCHEMA
-- ==============================================================================

CREATE TABLE IF NOT EXISTS ground_truth_outcomes (
  outcome_id serial PRIMARY KEY,
  student_id integer NOT NULL REFERENCES students(student_id) ON DELETE CASCADE,
  institution_id varchar(50) DEFAULT 'INST-001',
  subject_id varchar(50) REFERENCES subjects(subject_id) ON DELETE SET NULL,
  examination_date date NOT NULL,
  actual_marks numeric(5,2) NOT NULL CHECK (actual_marks >= 0 AND actual_marks <= 100),
  outcome_label varchar(50) NOT NULL, -- 'At Risk' vs 'Not At Risk'
  source varchar(100) DEFAULT 'Official Institutional Examination Board',
  verification_status varchar(30) DEFAULT 'Verified' CHECK (verification_status IN ('Verified', 'Pending Verification', 'Disputed')),
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gto_student_id ON ground_truth_outcomes(student_id);
CREATE INDEX IF NOT EXISTS idx_gto_institution_id ON ground_truth_outcomes(institution_id);
CREATE INDEX IF NOT EXISTS idx_gto_subject_id ON ground_truth_outcomes(subject_id);

ALTER TABLE ground_truth_outcomes ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage ground truth outcomes" ON ground_truth_outcomes;
CREATE POLICY "Admins can manage ground truth outcomes"
  ON ground_truth_outcomes FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Authenticated users can read ground truth outcomes" ON ground_truth_outcomes;
CREATE POLICY "Authenticated users can read ground truth outcomes"
  ON ground_truth_outcomes FOR SELECT TO authenticated
  USING (true);
