-- Migration 2: Create Institution Memberships Table (Multi-Membership support)
CREATE TABLE IF NOT EXISTS public.institution_memberships (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  institution_id VARCHAR(50) NOT NULL REFERENCES public.institutions(id) ON DELETE CASCADE,
  role VARCHAR(50) NOT NULL DEFAULT 'student' CHECK (role IN ('student', 'teacher', 'admin', 'institution_admin', 'super_admin', 'platform_owner')),
  status VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT uq_user_institution UNIQUE (user_id, institution_id)
);

CREATE INDEX IF NOT EXISTS idx_memberships_user_id ON public.institution_memberships(user_id);
CREATE INDEX IF NOT EXISTS idx_memberships_institution_id ON public.institution_memberships(institution_id);

ALTER TABLE public.institution_memberships ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own memberships" ON public.institution_memberships;
CREATE POLICY "Users can view own memberships"
  ON public.institution_memberships FOR SELECT TO authenticated
  USING (user_id = auth.uid());
