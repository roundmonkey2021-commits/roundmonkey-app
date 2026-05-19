/**
 * Debug helper for user_profiles
 *
 * Usage in browser console:
 *
 * import { debugUserProfile } from './utils/debugProfile'
 * await debugUserProfile()
 *
 * Or add to window:
 * window.debugProfile = debugUserProfile
 */

import { supabase } from '../lib/supabase';

export async function debugUserProfile() {
  console.group('🔍 User Profile Debug');

  try {
    // Check auth
    console.log('1️⃣ Checking auth...');
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    console.log('Auth user:', user);
    console.log('Auth error:', authError);

    if (!user) {
      console.error('❌ Not authenticated');
      console.groupEnd();
      return;
    }

    // Check user_profiles table
    console.log('\n2️⃣ Querying user_profiles table...');
    const { data, error, count } = await supabase
      .from('user_profiles')
      .select('*', { count: 'exact' })
      .eq('id', user.id)
      .single();

    console.log('Profile data:', data);
    console.log('Profile error:', error);
    console.log('Row count:', count);

    if (error) {
      console.error('❌ Query error:', error);
      console.log('\nPossible issues:');
      console.log('- Table does not exist');
      console.log('- RLS policy blocking access');
      console.log('- No profile row for this user');
    } else if (data) {
      console.log('✅ Profile loaded successfully');
      console.table({
        id: data.id,
        email: data.email,
        display_name: data.display_name,
        full_name: data.full_name,
        phone_number: data.phone_number,
        timezone: data.timezone,
        avatar_url: data.avatar_url,
      });
    } else {
      console.warn('⚠️ No data returned (but no error)');
    }

    // Try to list all profiles (will fail if RLS blocks it)
    console.log('\n3️⃣ Checking RLS permissions...');
    const { data: allProfiles, error: rlsError } = await supabase
      .from('user_profiles')
      .select('id, email')
      .limit(1);

    if (rlsError) {
      console.log('RLS error:', rlsError);
      console.log('✅ RLS is properly configured (blocking unauthorized access)');
    } else {
      console.log('RLS test result:', allProfiles);
    }

  } catch (err) {
    console.error('❌ Exception:', err);
  }

  console.groupEnd();
}

// Export to window for easy console access
if (typeof window !== 'undefined') {
  (window as any).debugProfile = debugUserProfile;
}
