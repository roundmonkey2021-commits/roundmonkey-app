import { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import { supabase } from '../lib/supabase';

interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  fullName: string | null;
  avatarUrl: string | null;
  phoneNumber: string | null;
  timezone: string;
}

interface AuthContextType {
  user: UserProfile | null;
  loading: boolean;
  isReady: boolean;
  signOut: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const fetchUserProfile = async (userId: string): Promise<UserProfile | null> => {
  try {
    console.log('[AuthContext] Fetching user_profiles for user:', userId);

    const { data, error } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', userId)
      .single();

    console.log('[AuthContext] PROFILE DATA:', data);
    console.log('[AuthContext] PROFILE ERROR:', error);

    if (error) {
      console.error('[AuthContext] Error fetching user profile:', error);
      return null;
    }

    if (!data) {
      console.error('[AuthContext] No profile found for user:', userId);
      return null;
    }

    const profile = {
      id: data.id,
      email: data.email,
      displayName: data.display_name || data.full_name || data.email?.split('@')[0] || '',
      fullName: data.full_name,
      avatarUrl: data.avatar_url,
      phoneNumber: data.phone_number,
      timezone: data.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    console.log('[AuthContext] Constructed profile:', profile);

    return profile;
  } catch (error) {
    console.error('[AuthContext] Exception fetching user profile:', error);
    return null;
  }
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);

  const loadUserProfile = async (userId: string) => {
    const profile = await fetchUserProfile(userId);
    if (profile) {
      setUser(profile);
    }
  };

  const refreshProfile = async () => {
    if (user) {
      await loadUserProfile(user.id);
    }
  };

  useEffect(() => {
    // Check for existing session
    supabase.auth.getSession().then(async ({ data: { session }, error }) => {
      console.log('AuthContext - Initial session check:', session ? 'exists' : 'null', error || '');
      if (session?.user) {
        console.log('AuthContext - User found:', session.user.email);
        await loadUserProfile(session.user.id);
        // Mark as ready after a short delay to ensure session is fully propagated
        setTimeout(() => {
          console.log('AuthContext - Marking as ready');
          setIsReady(true);
        }, 500);
      } else {
        console.log('AuthContext - No session found');
        setIsReady(true);
      }
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      console.log('AuthContext - Auth state change:', event, session ? 'session exists' : 'no session');
      if (session?.user) {
        console.log('AuthContext - Setting user:', session.user.email);
        await loadUserProfile(session.user.id);
        // Mark as ready after session is established
        setTimeout(() => {
          console.log('AuthContext - Marking as ready after state change');
          setIsReady(true);
        }, 500);
      } else {
        console.log('AuthContext - Clearing user');
        setUser(null);
        setIsReady(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, isReady, signOut, refreshProfile }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
