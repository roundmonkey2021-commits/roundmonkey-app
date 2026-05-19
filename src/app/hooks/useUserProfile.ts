import { create } from 'zustand';
import { toast } from 'sonner';
import { supabase } from '../lib/supabase';

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  displayName?: string;
  fullName?: string | null;
  phoneNumber: string;
  timezone: string;
  avatarUrl: string | null;
}

interface UserProfileStore {
  profile: UserProfile | null;
  isLoading: boolean;
  isUploading: boolean;

  loadProfile: () => Promise<void>;

  updateProfile: (
    updates: Partial<UserProfile>,
  ) => Promise<void>;

  uploadAvatar: (file: File) => Promise<void>;
}

const AVATAR_BUCKET = 'avatars';

export const useUserProfile =
  create<UserProfileStore>()((set, get) => ({
    profile: null,

    isLoading: false,

    isUploading: false,

    loadProfile: async () => {
      console.log('[useUserProfile] Starting loadProfile...');
      set({ isLoading: true });

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        console.log('[useUserProfile] Auth user:', user?.id, user?.email);

        if (!user) {
          throw new Error('Not authenticated');
        }

        console.log('[useUserProfile] Fetching from user_profiles table for user:', user.id);

        const { data, error } =
          await supabase
            .from('user_profiles')
            .select('*')
            .eq('id', user.id)
            .single();

        console.log('[useUserProfile] PROFILE DATA:', data);
        console.log('[useUserProfile] PROFILE ERROR:', error);

        if (error) {
          console.error('[useUserProfile] Supabase error:', error);
          throw error;
        }

        if (!data) {
          throw new Error('Profile not found');
        }

        const profile: UserProfile = {
          id: user.id,

          email: data.email || user.email || '',

          name:
            data.display_name ||
            data.full_name ||
            data.email?.split('@')[0] ||
            '',

          displayName: data.display_name || data.full_name || data.email?.split('@')[0] || '',

          fullName: data.full_name || null,

          phoneNumber:
            data.phone_number || '',

          timezone:
            data.timezone ||
            Intl.DateTimeFormat().resolvedOptions()
              .timeZone,

          avatarUrl:
            data.avatar_url || null,
        };

        console.log('[useUserProfile] Constructed profile:', profile);

        set({ profile });
      } catch (error) {
        console.error(
          '[useUserProfile] Error loading profile:',
          error,
        );

        toast.error(
          'Failed to load profile',
        );

        // Set profile to null on error
        set({ profile: null });
      } finally {
        console.log('[useUserProfile] Setting isLoading to false');
        set({ isLoading: false });
      }
    },

    updateProfile: async (
      updates: Partial<UserProfile>,
    ) => {
      const { profile } = get();

      console.log('[useUserProfile] updateProfile called with:', updates);

      if (!profile) {
        console.error('[useUserProfile] No profile to update');
        return;
      }

      const updatedProfile = {
        ...profile,
        ...updates,
      };

      set({
        profile: updatedProfile,
      });

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          throw new Error('Not authenticated');
        }

        console.log('[useUserProfile] Updating user_profiles for user:', user.id);

        const updateData = {
          phone_number:
            updatedProfile.phoneNumber,

          timezone:
            updatedProfile.timezone,

          avatar_url:
            updatedProfile.avatarUrl,

          updated_at:
            new Date().toISOString(),
        };

        console.log('[useUserProfile] Update data:', updateData);

        const { data, error } =
          await supabase
            .from('user_profiles')
            .update(updateData)
            .eq('id', user.id)
            .select();

        console.log('[useUserProfile] UPDATE RESULT:', data);
        console.log('[useUserProfile] UPDATE ERROR:', error);

        if (error) {
          console.error('[useUserProfile] Update error:', error);
          throw error;
        }

        toast.success(
          'Profile updated successfully',
        );
      } catch (error) {
        console.error(
          '[useUserProfile] Error updating profile:',
          error,
        );

        toast.error(
          'Failed to update profile',
        );

        // Revert to original profile on error
        set({ profile });
      }
    },

    uploadAvatar: async (
      file: File,
    ) => {
      const { profile } = get();

      if (!profile) return;

      set({ isUploading: true });

      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          throw new Error('Not authenticated');
        }

        if (
          file.size >
          2 * 1024 * 1024
        ) {
          throw new Error(
            'Max file size is 2MB',
          );
        }

        const fileExt = file.name
          .split('.')
          .pop();

        const fileName = `avatar.${fileExt}`;

        const filePath = `${user.id}/${fileName}`;

        const {
          error: uploadError,
        } = await supabase.storage
          .from(AVATAR_BUCKET)
          .upload(filePath, file, {
            upsert: true,
          });

        if (uploadError)
          throw uploadError;

        const {
          data: { publicUrl },
        } = supabase.storage
          .from(AVATAR_BUCKET)
          .getPublicUrl(filePath);

        await get().updateProfile({
          avatarUrl: publicUrl,
        });

        toast.success(
          'Avatar updated successfully',
        );
      } catch (error: any) {
        console.error(
          'Error uploading avatar:',
          error,
        );

        toast.error(
          error?.message ||
            'Failed to upload avatar',
        );
      } finally {
        set({ isUploading: false });
      }
    },
  }));