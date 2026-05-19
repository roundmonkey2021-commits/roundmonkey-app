-- Debug script to check user_profiles table
-- Run this in Supabase SQL Editor to verify table structure and data

-- Check if table exists
SELECT EXISTS (
  SELECT FROM information_schema.tables
  WHERE table_schema = 'public'
  AND table_name = 'user_profiles'
);

-- Show table structure
SELECT
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'user_profiles'
ORDER BY ordinal_position;

-- Check RLS policies
SELECT
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE tablename = 'user_profiles';

-- Check row count
SELECT COUNT(*) as total_profiles FROM public.user_profiles;

-- Show sample data (first 5 rows)
SELECT
  id,
  email,
  display_name,
  full_name,
  phone_number,
  timezone,
  avatar_url,
  created_at,
  updated_at
FROM public.user_profiles
LIMIT 5;
