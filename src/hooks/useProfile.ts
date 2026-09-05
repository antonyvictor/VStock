import { useAuth } from '../context/AuthContext';
import { UserProfile } from '../types/user';
import { User } from '@supabase/supabase-js';
import { getInitials } from '../components/UserAvatar';

export interface UseProfileReturn {
  profile: UserProfile | null;
  loading: boolean;
  error: string | null;
  user: User | null;
  initials: string;
  refreshProfile: () => Promise<UserProfile | null>;
  updateProfileName: (
    firstName: string,
    lastName: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateProfileAvatar: (avatarUrl: string) => Promise<{ success: boolean; error?: string }>;
  removeProfileAvatar: () => Promise<{ success: boolean; error?: string }>;
}

/**
 * Shared hook to access and manage the user's Supabase profile.
 * Acts as the single source of truth for both Dashboard and Profile screens.
 */
export function useProfile(): UseProfileReturn {
  const {
    profile,
    profileLoading,
    profileError,
    user,
    refreshProfile,
    updateProfileName,
    updateProfileAvatar,
    removeProfileAvatar,
  } = useAuth();

  const initials = getInitials(profile?.first_name, profile?.last_name);

  return {
    profile,
    loading: profileLoading,
    error: profileError,
    user,
    initials,
    refreshProfile,
    updateProfileName,
    updateProfileAvatar,
    removeProfileAvatar,
  };
}
