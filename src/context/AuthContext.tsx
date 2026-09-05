import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  ReactNode,
} from 'react';
import { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase } from '../services/supabase';
import { userService } from '../services/userService';
import { UserProfile } from '../types/user';

export interface AuthContextType {
  user: User | null;
  session: Session | null;
  profile: UserProfile | null;
  loading: boolean;
  profileLoading: boolean;
  profileError: string | null;
  signIn: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  signUp: (
    email: string,
    password: string,
    firstName: string,
    lastName: string
  ) => Promise<{ success: boolean; needsEmailConfirmation?: boolean; error?: string }>;
  signOut: () => Promise<{ success: boolean; error?: string }>;
  resetPassword: (email: string) => Promise<{ success: boolean; error?: string }>;
  refreshProfile: () => Promise<UserProfile | null>;
  updateProfileName: (
    firstName: string,
    lastName: string
  ) => Promise<{ success: boolean; error?: string }>;
  updateProfileAvatar: (avatarUrl: string) => Promise<{ success: boolean; error?: string }>;
  removeProfileAvatar: () => Promise<{ success: boolean; error?: string }>;
}


const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Converts technical Supabase Auth errors into clear, friendly messages for mobile users.
 */
function getFriendlyAuthError(err: AuthError | Error | null | undefined): string {
  if (!err) return 'An unexpected error occurred. Please try again.';

  const message = err.message || '';
  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid credentials')) {
    return 'Incorrect email or password. Please try again.';
  }
  if (lower.includes('user already registered') || lower.includes('already exists')) {
    return 'An account with this email already exists. Please log in instead.';
  }
  if (lower.includes('password should be at least') || lower.includes('weak password')) {
    return 'Password must be at least 6 characters long.';
  }
  if (lower.includes('email not confirmed') || lower.includes('confirm your email')) {
    return 'Please check your email inbox and confirm your account before logging in.';
  }
  if (
    (err as any)?.code === 'over_email_send_rate_limit' ||
    lower.includes('email rate limit') ||
    lower.includes('over_email_send_rate_limit')
  ) {
    return 'Supabase email rate limit reached. Please wait a few minutes, or disable "Confirm email" in your Supabase Dashboard (Auth > Providers > Email) to sign up immediately.';
  }
  if (lower.includes('rate limit') || lower.includes('too many requests')) {
    return 'Too many attempts. Please wait a moment and try again.';
  }
  if (lower.includes('network') || lower.includes('fetch') || lower.includes('connection')) {
    return 'Network connection issue. Please check your internet connection.';
  }
  if (lower.includes('invalid email') || lower.includes('email address is invalid')) {
    return 'Please enter a valid email address.';
  }

  return message;
}

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [profileLoading, setProfileLoading] = useState<boolean>(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const isSigningUpRef = useRef<boolean>(false);
  const isExplicitSignupRef = useRef<boolean>(false);

  // Helper to load or create profile for authenticated user
  const loadUserProfile = useCallback(async (currentUser: User): Promise<UserProfile | null> => {
    try {
      setProfileLoading(true);
      setProfileError(null);

      const userMeta = currentUser.user_metadata || {};
      const metaFirst = (userMeta.first_name || '').trim();
      const metaLast = (userMeta.last_name || '').trim();
      const metaAvatar = userMeta.avatar_url || null;

      // Fetch matching profile WHERE id = currentUser.id
      let prof = await userService.fetchProfile(currentUser.id);

      if (!prof) {
        // Try creating initial profile if not present
        try {
          const firstName = metaFirst || currentUser.email?.split('@')[0] || 'Trader';
          const lastName = metaLast;
          prof = await userService.upsertProfile({
            id: currentUser.id,
            first_name: firstName,
            last_name: lastName,
            email: currentUser.email || null,
            avatar_url: metaAvatar,
          });
        } catch (upsertErr: any) {
          console.warn('[AuthContext] Initial profile upsert error:', upsertErr?.message);
        }
      } else if (
        metaFirst &&
        (!prof.first_name || prof.first_name === 'Trader' || prof.first_name === currentUser.email?.split('@')[0])
      ) {
        // Profile exists but was missing actual signup name; update with actual user_metadata
        try {
          prof = await userService.upsertProfile({
            id: currentUser.id,
            first_name: metaFirst,
            last_name: metaLast || prof.last_name || '',
            email: currentUser.email || prof.email,
            avatar_url: prof.avatar_url || metaAvatar,
          });
        } catch (updateErr: any) {
          console.warn('[AuthContext] Profile metadata sync upsert error:', updateErr?.message);
        }
      }

      // If database profile is still null (e.g. table permissions denied or offline),
      // synthesize profile from authenticated user metadata so user names are NEVER blank
      if (!prof) {
        prof = {
          id: currentUser.id,
          first_name: metaFirst || (currentUser.email ? currentUser.email.split('@')[0] : 'Trader'),
          last_name: metaLast,
          email: currentUser.email || null,
          avatar_url: metaAvatar,
          created_at: currentUser.created_at,
          updated_at: currentUser.created_at,
        };
      }

      setProfile(prof);
      return prof;
    } catch (err: any) {
      console.warn('[AuthContext] loadUserProfile error:', err?.message);
      setProfileError(err?.message || 'Failed to load profile');
      const fallbackProf: UserProfile = {
        id: currentUser.id,
        first_name: (currentUser.user_metadata?.first_name || '').trim(),
        last_name: (currentUser.user_metadata?.last_name || '').trim(),
        email: currentUser.email || null,
        avatar_url: currentUser.user_metadata?.avatar_url || null,
        created_at: currentUser.created_at,
        updated_at: currentUser.created_at,
      };
      setProfile(fallbackProf);
      return fallbackProf;
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    let isMounted = true;

    // 1. Initial Session Retrieval from persistent AsyncStorage
    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession }, error }) => {
        if (!isMounted) return;
        if (error) {
          console.warn('[AuthContext] Error getting initial session:', error.message);
        }
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        if (initialSession?.user) {
          loadUserProfile(initialSession.user);
        }
      })
      .catch((err) => {
        console.warn('[AuthContext] Session retrieval failed:', err);
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    // 2. Real-time Auth State Change Listener
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, currentSession) => {
      if (!isMounted) return;

      // If signup is currently happening and auto-created a session, do not immediately auto-login
      if (isExplicitSignupRef.current) {
        return;
      }

      setSession(currentSession);
      setUser(currentSession?.user ?? null);
      if (currentSession?.user) {
        loadUserProfile(currentSession.user);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    // Cleanup subscription on unmount
    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, [loadUserProfile]);

  // Sign In with email and password
  const signIn = useCallback(
    async (email: string, password: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const trimmedEmail = email.trim().toLowerCase();
        const { data, error } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });

        if (error) {
          return { success: false, error: getFriendlyAuthError(error) };
        }

        setSession(data.session);
        setUser(data.user);
        if (data.user) {
          await loadUserProfile(data.user);
        }
        return { success: true };
      } catch (err: any) {
        return { success: false, error: getFriendlyAuthError(err) };
      }
    },
    [loadUserProfile]
  );

  // Sign Up with First Name, Last Name, Email, and Password
  const signUp = useCallback(
    async (
      email: string,
      password: string,
      firstName: string,
      lastName: string
    ): Promise<{ success: boolean; needsEmailConfirmation?: boolean; error?: string }> => {
      if (isSigningUpRef.current) {
        return { success: false, error: 'Sign up request already in progress. Please wait.' };
      }

      isSigningUpRef.current = true;
      isExplicitSignupRef.current = true;
      try {
        const trimmedEmail = email.trim().toLowerCase();
        const cleanFirst = firstName.trim();
        const cleanLast = lastName.trim();

        const { data, error } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: {
            data: {
              first_name: cleanFirst,
              last_name: cleanLast,
            },
          },
        });

        if (error) {
          return { success: false, error: getFriendlyAuthError(error) };
        }

        // Store first name & last name in profiles database table
        if (data.user) {
          try {
            await userService.upsertProfile({
              id: data.user.id,
              first_name: cleanFirst,
              last_name: cleanLast,
              email: trimmedEmail,
              avatar_url: null,
            });
          } catch (profErr: any) {
            console.warn('[AuthContext] Profile insert on signup warning:', profErr?.message);
          }
        }

        const needsEmailConfirmation = !data.session && !!data.user;

        // CRITICAL REQUIREMENT:
        // The signup flow must NEVER automatically redirect to dashboard.
        // The user must specifically be redirected to LOGIN screen and manually log in.
        if (data.session) {
          try {
            await supabase.auth.signOut();
          } catch {}
        }

        // Ensure session remains null so user stays on Login
        setSession(null);
        setUser(null);
        setProfile(null);

        return {
          success: true,
          needsEmailConfirmation,
        };
      } catch (err: any) {
        return { success: false, error: getFriendlyAuthError(err) };
      } finally {
        isSigningUpRef.current = false;
        // Release explicit signup flag after a short delay
        setTimeout(() => {
          isExplicitSignupRef.current = false;
        }, 500);
      }
    },
    []
  );

  // Sign Out
  const signOut = useCallback(async (): Promise<{ success: boolean; error?: string }> => {
    try {
      const { error } = await supabase.auth.signOut();
      setSession(null);
      setUser(null);
      setProfile(null);

      if (error) {
        return { success: false, error: getFriendlyAuthError(error) };
      }
      return { success: true };
    } catch (err: any) {
      setSession(null);
      setUser(null);
      setProfile(null);
      return { success: false, error: getFriendlyAuthError(err) };
    }
  }, []);

  // Reset Password
  const resetPassword = useCallback(
    async (email: string): Promise<{ success: boolean; error?: string }> => {
      try {
        const trimmedEmail = email.trim().toLowerCase();
        const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail);

        if (error) {
          return { success: false, error: getFriendlyAuthError(error) };
        }

        return { success: true };
      } catch (err: any) {
        return { success: false, error: getFriendlyAuthError(err) };
      }
    },
    []
  );

  // Refresh profile dynamically from Supabase
  const refreshProfile = useCallback(async (): Promise<UserProfile | null> => {
    try {
      setProfileLoading(true);
      setProfileError(null);

      // 1. Get currently logged-in Supabase user
      const {
        data: { user: authUser },
        error: getUserError,
      } = await supabase.auth.getUser();

      const targetUser = authUser || user;
      if (!targetUser) {
        setProfile(null);
        return null;
      }

      // 2 & 3. Fetch matching profile WHERE id = targetUser.id
      const prof = await loadUserProfile(targetUser);
      return prof;
    } catch (err: any) {
      console.warn('[AuthContext] refreshProfile error:', err?.message);
      setProfileError(err?.message || 'Failed to refresh profile');
      return null;
    } finally {
      setProfileLoading(false);
    }
  }, [user, loadUserProfile]);

  // Update First and Last Name in Supabase profiles
  const updateProfileName = useCallback(
    async (firstName: string, lastName: string): Promise<{ success: boolean; error?: string }> => {
      let currentUserId = user?.id;
      if (!currentUserId) {
        const { data: authData } = await supabase.auth.getUser();
        currentUserId = authData.user?.id;
      }
      if (!currentUserId) return { success: false, error: 'User is not logged in.' };

      try {
        setProfileLoading(true);
        const cleanFirst = firstName.trim();
        const cleanLast = lastName.trim();

        let updated: UserProfile | null = null;
        try {
          updated = await userService.updateName(currentUserId, cleanFirst, cleanLast);
        } catch (dbErr: any) {
          console.warn('[AuthContext] Database updateName warning:', dbErr?.message);
        }

        // Also update Supabase auth metadata as a dual source
        try {
          const { data: authUpdateData } = await supabase.auth.updateUser({
            data: { first_name: cleanFirst, last_name: cleanLast },
          });
          if (authUpdateData?.user) {
            setUser(authUpdateData.user);
          }
        } catch (metaErr: any) {
          console.warn('[AuthContext] Supabase updateUser metadata warning:', metaErr?.message);
        }

        const newProfile: UserProfile = updated || {
          id: currentUserId,
          first_name: cleanFirst,
          last_name: cleanLast,
          email: profile?.email || user?.email || null,
          avatar_url: profile?.avatar_url || null,
          created_at: profile?.created_at || new Date().toISOString(),
          updated_at: new Date().toISOString(),
        };

        setProfile(newProfile);
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err.message || 'Error updating profile name.' };
      } finally {
        setProfileLoading(false);
      }
    },
    [user, profile]
  );

  // Update Profile Avatar
  const updateProfileAvatar = useCallback(
    async (avatarUrl: string): Promise<{ success: boolean; error?: string }> => {
      let currentUserId = user?.id;
      if (!currentUserId) {
        const { data: authData } = await supabase.auth.getUser();
        currentUserId = authData.user?.id;
      }
      if (!currentUserId) return { success: false, error: 'User is not logged in.' };

      try {
        setProfileLoading(true);

        try {
          await supabase
            .from('profiles')
            .update({
              avatar_url: avatarUrl,
              updated_at: new Date().toISOString(),
            })
            .eq('id', currentUserId);
        } catch (dbErr: any) {
          console.warn('[AuthContext] Database avatar update warning:', dbErr?.message);
        }

        // Also sync to auth metadata
        try {
          const { data: authUpdateData } = await supabase.auth.updateUser({
            data: { avatar_url: avatarUrl },
          });
          if (authUpdateData?.user) {
            setUser(authUpdateData.user);
          }
        } catch (metaErr: any) {
          console.warn('[AuthContext] Supabase avatar updateUser metadata warning:', metaErr?.message);
        }

        setProfile((prev) => (prev ? { ...prev, avatar_url: avatarUrl } : null));
        return { success: true };
      } catch (err: any) {
        return { success: false, error: err.message || 'Error updating avatar.' };
      } finally {
        setProfileLoading(false);
      }
    },
    [user]
  );

  // Remove Profile Avatar
  const removeProfileAvatar = useCallback(async (): Promise<{
    success: boolean;
    error?: string;
  }> => {
    let currentUserId = user?.id;
    if (!currentUserId) {
      const { data: authData } = await supabase.auth.getUser();
      currentUserId = authData.user?.id;
    }
    if (!currentUserId) return { success: false, error: 'User is not logged in.' };

    try {
      setProfileLoading(true);

      try {
        await userService.removeAvatar(currentUserId);
      } catch (dbErr: any) {
        console.warn('[AuthContext] Database removeAvatar warning:', dbErr?.message);
      }

      // Also clear in auth metadata
      try {
        const { data: authUpdateData } = await supabase.auth.updateUser({
          data: { avatar_url: null },
        });
        if (authUpdateData?.user) {
          setUser(authUpdateData.user);
        }
      } catch (metaErr: any) {
        console.warn('[AuthContext] Supabase removeAvatar updateUser metadata warning:', metaErr?.message);
      }

      setProfile((prev) => (prev ? { ...prev, avatar_url: null } : null));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Error removing avatar.' };
    } finally {
      setProfileLoading(false);
    }
  }, [user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        profileLoading,
        profileError,
        signIn,
        signUp,
        signOut,
        resetPassword,
        refreshProfile,
        updateProfileName,
        updateProfileAvatar,
        removeProfileAvatar,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
