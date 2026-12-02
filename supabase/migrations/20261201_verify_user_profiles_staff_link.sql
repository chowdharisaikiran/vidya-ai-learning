-- ==============================================================================
-- VIDYA PLATFORM: VERIFY user_profiles AND staff LINKAGE MIGRATION
-- Ensures public.user_profiles.staff_id correctly references public.staff(staff_id)
-- ==============================================================================

-- 1. Ensure staff_id column exists on public.user_profiles with proper foreign key constraint
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_schema = 'public' 
      AND table_name = 'user_profiles' 
      AND column_name = 'staff_id'
  ) THEN
    ALTER TABLE public.user_profiles
      ADD COLUMN staff_id VARCHAR(50) REFERENCES public.staff(staff_id) ON DELETE SET NULL;
  END IF;
END $$;

-- 2. Ensure performance index exists for staff_id lookup in RLS and server middleware
CREATE INDEX IF NOT EXISTS idx_user_profiles_staff_id ON public.user_profiles(staff_id);

-- 3. Helper function to verify staff link for current user
CREATE OR REPLACE FUNCTION public.get_verified_staff_id()
RETURNS TEXT
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, auth
AS $$
  SELECT staff_id FROM public.user_profiles WHERE id = auth.uid() AND role = 'teacher';
$$;

GRANT EXECUTE ON FUNCTION public.get_verified_staff_id() TO authenticated;
