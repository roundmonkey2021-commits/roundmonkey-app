import { useEffect } from "react";
import { User, Loader2 } from "lucide-react";
import { Button } from "../ui/button";
import { useUserProfile } from "../../hooks/useUserProfile";
import { debugUserProfile } from "../../utils/debugProfile";

interface UserProfileProps {
  isDark: boolean;
}

export function UserProfile({ isDark }: UserProfileProps) {
  const { profile, isLoading, loadProfile } = useUserProfile();

  useEffect(() => {
    // Run debug helper in development
    if (import.meta.env.DEV) {
      console.log('[UserProfile] Running debug helper...');
      debugUserProfile();
    }

    loadProfile();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const getInitials = () => {
    if (!profile) return '?';
    if (profile.name) {
      const parts = profile.name.trim().split(' ');
      if (parts.length >= 2) {
        return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
      }
      return parts[0][0].toUpperCase();
    }
    return profile.email[0].toUpperCase();
  };

  if (isLoading) {
    return (
      <div className={`text-center py-8 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
        <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-600 border-r-transparent mb-2"></div>
        <p>Loading profile...</p>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className={`text-center py-8 ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
        <p className="mb-4">Failed to load profile. Please check the browser console for errors.</p>
        <Button onClick={() => loadProfile()}>
          Retry
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className={`flex items-center gap-2 pb-4 border-b ${isDark ? 'border-zinc-800' : 'border-neutral-200'}`}>
        <User className={`size-5 ${isDark ? 'text-zinc-400' : 'text-neutral-400'}`} />
        <h2 className={`text-base font-medium ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
          Account Overview
        </h2>
      </div>

      {/* Profile Display */}
      <div className="flex items-center gap-6">
        {/* Avatar */}
        {profile.avatarUrl ? (
          <img
            src={profile.avatarUrl}
            alt={profile.name}
            className={`size-20 rounded-full object-cover border-2 ${
              isDark ? 'border-zinc-800' : 'border-neutral-200'
            }`}
          />
        ) : (
          <div
            className={`size-20 rounded-full flex items-center justify-center font-semibold text-2xl border-2 ${
              isDark
                ? 'bg-zinc-800 text-zinc-300 border-zinc-700'
                : 'bg-neutral-100 text-neutral-600 border-neutral-200'
            }`}
          >
            {getInitials()}
          </div>
        )}

        {/* Account Info */}
        <div className="flex-1">
          <h3 className={`text-lg font-semibold ${isDark ? 'text-zinc-100' : 'text-neutral-900'}`}>
            {profile.name || profile.email.split('@')[0]}
          </h3>
          <p className={`text-sm ${isDark ? 'text-zinc-400' : 'text-neutral-600'}`}>
            {profile.email}
          </p>
        </div>
      </div>

      {/* Account Information */}
      <div className="space-y-3">
        <h3 className={`text-sm font-medium ${isDark ? 'text-zinc-300' : 'text-neutral-700'}`}>
          Account Information
        </h3>
        <div className={`space-y-3 ${isDark ? 'bg-zinc-900/30' : 'bg-neutral-50'} rounded-xl p-5`}>
          <div className="flex items-center justify-between">
            <span className={`text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>Full Name</span>
            <span className={`text-sm font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
              {profile.name || 'Not set'}
            </span>
          </div>
          <div className={`h-px ${isDark ? 'bg-zinc-800' : 'bg-neutral-200'}`} />
          <div className="flex items-center justify-between">
            <span className={`text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>Email Address</span>
            <span className={`text-sm font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
              {profile.email}
            </span>
          </div>
          {profile.timezone && (
            <>
              <div className={`h-px ${isDark ? 'bg-zinc-800' : 'bg-neutral-200'}`} />
              <div className="flex items-center justify-between">
                <span className={`text-sm ${isDark ? 'text-zinc-500' : 'text-neutral-500'}`}>Timezone</span>
                <span className={`text-sm font-medium ${isDark ? 'text-zinc-200' : 'text-neutral-900'}`}>
                  {profile.timezone}
                </span>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Info Notice */}
      <div className={`rounded-xl p-4 ${isDark ? 'bg-blue-900/10 border border-blue-800/30' : 'bg-blue-50 border border-blue-200'}`}>
        <p className={`text-xs ${isDark ? 'text-blue-200' : 'text-blue-900'}`}>
          <strong>Note:</strong> This is a read-only account overview. Profile editing features are temporarily disabled during the paper-trading phase to prioritize platform stability and core trading analytics development.
        </p>
      </div>
    </div>
  );
}
