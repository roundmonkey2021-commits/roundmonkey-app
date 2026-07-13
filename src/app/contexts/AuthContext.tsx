import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  ReactNode,
} from "react";
import { supabase } from "../lib/supabase";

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

const AuthContext = createContext<AuthContextType | undefined>(
  undefined,
);

const fetchUserProfile = async (
  userId: string,
): Promise<UserProfile | null> => {
  try {
    console.log(
      "[AuthContext] Fetching user_profiles for user:",
      userId,
    );

    const { data, error } = await supabase
      .from("user_profiles")
      .select("*")
      .eq("id", userId)
      .single();

    console.log("[AuthContext] PROFILE DATA:", data);
    console.log("[AuthContext] PROFILE ERROR:", error);

    if (error) {
      console.error(
        "[AuthContext] Error fetching user profile:",
        error,
      );
      return null;
    }

    if (!data) {
      console.error(
        "[AuthContext] No profile found for user:",
        userId,
      );
      return null;
    }

    const profile = {
      id: data.id,
      email: data.email,
      displayName:
        data.display_name ||
        data.full_name ||
        data.email?.split("@")[0] ||
        "",
      fullName: data.full_name,
      avatarUrl: data.avatar_url,
      phoneNumber: data.phone_number,
      timezone:
        data.timezone ||
        Intl.DateTimeFormat().resolvedOptions().timeZone,
    };

    console.log("[AuthContext] Constructed profile:", profile);

    return profile;
  } catch (error) {
    console.error(
      "[AuthContext] Exception fetching user profile:",
      error,
    );
    return null;
  }
};

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [isReady, setIsReady] = useState(false);

  // Tracks which userId we have already fetched a full profile for,
  // preventing the duplicate fetch that occurs when both getSession()
  // and onAuthStateChange(INITIAL_SESSION) resolve for the same user.
  const profileFetchedFor = useRef<string | null>(null);

  const loadUserProfile = async (userId: string) => {
    // Deduplicate: skip if we already fetched for this user ID
    if (profileFetchedFor.current === userId) return;
    profileFetchedFor.current = userId;

    const profile = await fetchUserProfile(userId);
    if (profile) {
      setUser((prev) => ({
        ...prev!,
        ...profile,
      }));
    }
  };

  const refreshProfile = async () => {
    if (user) {
      // Force a refresh by clearing the cache first
      profileFetchedFor.current = null;
      await loadUserProfile(user.id);
    }
  };

  useEffect(() => {
    // getSession() reads from local storage — fast, no network call.
    // It sets loading=false quickly so the app does not block on auth.
    // Profile enrichment is handled solely by onAuthStateChange below.
    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        if (session?.user) {
          setUser({
            id: session.user.id,
            email: session.user.email || "",
            displayName:
              session.user.user_metadata?.display_name ||
              session.user.user_metadata?.full_name ||
              session.user.email?.split("@")[0] ||
              "Trader",
            fullName:
              session.user.user_metadata?.full_name || null,
            avatarUrl: null,
            phoneNumber: null,
            timezone:
              Intl.DateTimeFormat().resolvedOptions().timeZone,
          });
          setIsReady(true);
          // Do NOT call loadUserProfile here —
          // onAuthStateChange(INITIAL_SESSION) fires for the same
          // session and would produce a duplicate fetch.
        } else {
          setIsReady(true);
        }
        setLoading(false);
      });

    // onAuthStateChange is the single source of truth for profile fetching.
    // INITIAL_SESSION fires on mount for an existing session.
    // TOKEN_REFRESHED fires when the JWT is silently renewed.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        if (session?.user) {
          // Keep lightweight user in place if already set; only
          // overwrite if the slot is empty (e.g. after sign-in).
          setUser(
            (prev) =>
              prev || {
                id: session.user.id,
                email: session.user.email || "",
                displayName:
                  session.user.user_metadata?.display_name ||
                  session.user.user_metadata?.full_name ||
                  session.user.email?.split("@")[0] ||
                  "Trader",
                fullName:
                  session.user.user_metadata?.full_name || null,
                avatarUrl: null,
                phoneNumber: null,
                timezone:
                  Intl.DateTimeFormat().resolvedOptions()
                    .timeZone,
              },
          );
          setIsReady(true);

          // Fetch full profile once per unique userId.
          // The deduplication ref prevents a second fetch when
          // getSession() and INITIAL_SESSION both resolve.
          void loadUserProfile(session.user.id);
        } else {
          setUser(null);
          setIsReady(true);
          profileFetchedFor.current = null;
        }
      },
    );

    return () => subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isReady,
        signOut,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error(
      "useAuth must be used within an AuthProvider",
    );
  }
  return context;
}