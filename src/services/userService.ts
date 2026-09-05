import { supabase } from './supabase';
import { UserProfile } from '../types/user';

export const userService = {
  /**
   * Fetches the user profile from the profiles table.
   */
  async fetchProfile(userId: string): Promise<UserProfile | null> {
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .maybeSingle();

      if (error) {
        console.warn('[userService] fetchProfile error:', error.message);
        return null;
      }
      return data as UserProfile | null;
    } catch (err: any) {
      console.warn('[userService] fetchProfile exception:', err.message);
      return null;
    }
  },

  /**
   * Upserts the user's profile record.
   */
  async upsertProfile(profile: Partial<UserProfile> & { id: string }): Promise<UserProfile | null> {
    try {
      const payload = {
        ...profile,
        updated_at: new Date().toISOString(),
      };
      const { data, error } = await supabase
        .from('profiles')
        .upsert(payload)
        .select()
        .single();

      if (error) {
        console.warn('[userService] upsertProfile error:', error.message);
        throw error;
      }
      return data as UserProfile;
    } catch (err: any) {
      console.warn('[userService] upsertProfile exception:', err.message);
      throw err;
    }
  },

  /**
   * Updates user's first and last name in the profiles table.
   */
  async updateName(userId: string, firstName: string, lastName: string): Promise<UserProfile | null> {
    try {
      const cleanFirst = firstName.trim();
      const cleanLast = lastName.trim();
      const { data, error } = await supabase
        .from('profiles')
        .update({
          first_name: cleanFirst,
          last_name: cleanLast,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select()
        .maybeSingle();

      if (error) {
        console.warn('[userService] updateName error:', error.message);
        throw error;
      }

      if (data) {
        return data as UserProfile;
      }

      // If record didn't exist yet, upsert it
      return await this.upsertProfile({
        id: userId,
        first_name: cleanFirst,
        last_name: cleanLast,
      });
    } catch (err: any) {
      console.warn('[userService] updateName exception:', err.message);
      throw err;
    }
  },

  /**
   * Uploads an avatar image (base64 or ArrayBuffer) to Supabase Storage in avatars bucket.
   * Path format: <userId>/avatar_<timestamp>.<ext>
   */
  async uploadAvatar(
    userId: string,
    fileBuffer: ArrayBuffer | Uint8Array,
    contentType: string = 'image/jpeg',
    fileExt: string = 'jpg',
    fallbackDataUri?: string
  ): Promise<string | null> {
    try {
      const filePath = `${userId}/avatar_${Date.now()}.${fileExt}`;
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, fileBuffer, {
          contentType,
          upsert: true,
        });

      if (uploadError) {
        console.warn('[userService] uploadAvatar storage error:', uploadError.message);
        if (fallbackDataUri) {
          console.log('[userService] Falling back to data URI avatar...');
          await supabase
            .from('profiles')
            .update({
              avatar_url: fallbackDataUri,
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId);
          return fallbackDataUri;
        }
        throw uploadError;
      }

      // Get public URL
      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
      const avatarUrl = data.publicUrl;

      // Update profile with avatar URL
      await supabase
        .from('profiles')
        .update({
          avatar_url: avatarUrl,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      return avatarUrl;
    } catch (err: any) {
      console.warn('[userService] uploadAvatar exception:', err.message);
      if (fallbackDataUri) {
        console.log('[userService] Exception caught, falling back to data URI avatar...');
        try {
          await supabase
            .from('profiles')
            .update({
              avatar_url: fallbackDataUri,
              updated_at: new Date().toISOString(),
            })
            .eq('id', userId);
          return fallbackDataUri;
        } catch (dbErr: any) {
          console.warn('[userService] Fallback update failed:', dbErr.message);
        }
      }
      throw err;
    }
  },

  /**
   * Removes avatar URL from user profile.
   */
  async removeAvatar(userId: string): Promise<boolean> {
    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          avatar_url: null,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        console.warn('[userService] removeAvatar error:', error.message);
        return false;
      }
      return true;
    } catch (err: any) {
      console.warn('[userService] removeAvatar exception:', err.message);
      return false;
    }
  },

  /**
   * Fetches the user's watchlist symbols from Supabase (public.watchlist table).
   */
  async fetchWatchlist(userId: string): Promise<string[]> {
    try {
      if (!userId) return [];
      const { data, error } = await supabase
        .from('watchlist')
        .select('*')
        .eq('user_id', userId)
        .order('created_at', { ascending: true });

      if (error) {
        console.warn('[userService] fetchWatchlist error:', error.message);
        return [];
      }
      return (data || []).map((row: { symbol: string }) => row.symbol.toUpperCase());
    } catch (err: any) {
      console.warn('[userService] fetchWatchlist exception:', err.message);
      return [];
    }
  },

  /**
   * Adds a stock symbol to the user's watchlist in Supabase.
   * Prevents duplicate symbols per user.
   */
  async addWatchlistSymbol(userId: string, symbol: string): Promise<{ success: boolean; error?: string }> {
    try {
      if (!userId) {
        return { success: false, error: 'User is not logged in.' };
      }
      const clean = symbol.trim().toUpperCase();

      // Check if already in user's watchlist to prevent duplicates
      const { data: existing, error: checkError } = await supabase
        .from('watchlist')
        .select('id')
        .eq('user_id', userId)
        .eq('symbol', clean)
        .maybeSingle();

      if (checkError) {
        console.warn('[userService] addWatchlistSymbol check warning:', checkError.message);
      }

      if (existing) {
        // Already in watchlist
        return { success: true };
      }

      const { error } = await supabase
        .from('watchlist')
        .insert({
          user_id: userId,
          symbol: clean,
        });

      if (error) {
        console.warn('[userService] addWatchlistSymbol error:', error.message);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      console.warn('[userService] addWatchlistSymbol exception:', err.message);
      return { success: false, error: err.message || 'Failed to add stock to watchlist.' };
    }
  },

  /**
   * Removes a stock symbol from the user's watchlist in Supabase.
   * Deletes matching both user_id and symbol.
   */
  async removeWatchlistSymbol(userId: string, symbol: string): Promise<{ success: boolean; error?: string }> {
    try {
      if (!userId) {
        return { success: false, error: 'User is not logged in.' };
      }
      const clean = symbol.trim().toUpperCase();
      const { error } = await supabase
        .from('watchlist')
        .delete()
        .eq('user_id', userId)
        .eq('symbol', clean);

      if (error) {
        console.warn('[userService] removeWatchlistSymbol error:', error.message);
        return { success: false, error: error.message };
      }
      return { success: true };
    } catch (err: any) {
      console.warn('[userService] removeWatchlistSymbol exception:', err.message);
      return { success: false, error: err.message || 'Failed to remove stock from watchlist.' };
    }
  },

  /**
   * Fetches the user's selected comparison stock symbols from Supabase (public.compare table).
   * Restores in saved position order.
   */
  async fetchUserCompare(userId: string): Promise<string[]> {
    try {
      if (!userId) return [];
      const { data, error } = await supabase
        .from('compare')
        .select('*')
        .eq('user_id', userId)
        .order('position', { ascending: true });

      if (error) {
        console.warn('[userService] fetchUserCompare error:', error.message);
        return [];
      }
      return (data || []).map((row: { symbol: string }) => row.symbol.toUpperCase());
    } catch (err: any) {
      console.warn('[userService] fetchUserCompare exception:', err.message);
      return [];
    }
  },

  /**
   * Saves the user's comparison stock selections in Supabase (public.compare table).
   * Synchronizes additions, removals, and position changes (1-indexed).
   */
  async saveUserCompare(userId: string, symbols: string[]): Promise<{ success: boolean; error?: string }> {
    try {
      if (!userId) {
        return { success: false, error: 'User is not logged in.' };
      }

      // Deduplicate symbols preserving selection order
      const cleanSymbols = Array.from(new Set(symbols.map((s) => s.trim().toUpperCase())));

      // 1. Fetch current comparison rows for this user
      const { data: existingRows, error: fetchErr } = await supabase
        .from('compare')
        .select('id, symbol, position')
        .eq('user_id', userId);

      if (fetchErr) {
        console.warn('[userService] saveUserCompare fetch error:', fetchErr.message);
        return { success: false, error: fetchErr.message };
      }

      const existingList = existingRows || [];
      const existingSymbols = existingList.map((r) => r.symbol);

      // 2. Remove stocks no longer selected
      const toDelete = existingSymbols.filter((s) => !cleanSymbols.includes(s));
      if (toDelete.length > 0) {
        const { error: delErr } = await supabase
          .from('compare')
          .delete()
          .eq('user_id', userId)
          .in('symbol', toDelete);

        if (delErr) {
          console.warn('[userService] saveUserCompare delete error:', delErr.message);
        }
      }

      // 3. Update existing positions & insert newly selected stocks
      for (let idx = 0; idx < cleanSymbols.length; idx++) {
        const sym = cleanSymbols[idx];
        const newPos = idx + 1; // 1-indexed (position 1, 2, 3...)
        const match = existingList.find((r) => r.symbol === sym);

        if (match) {
          if (match.position !== newPos) {
            const { error: updateErr } = await supabase
              .from('compare')
              .update({ position: newPos })
              .eq('user_id', userId)
              .eq('symbol', sym);

            if (updateErr) {
              console.warn('[userService] saveUserCompare update error:', updateErr.message);
            }
          }
        } else {
          // Insert newly selected stock
          const { error: insertErr } = await supabase
            .from('compare')
            .insert({
              user_id: userId,
              symbol: sym,
              position: newPos,
            });

          if (insertErr) {
            console.warn('[userService] saveUserCompare insert error:', insertErr.message);
          }
        }
      }

      return { success: true };
    } catch (err: any) {
      console.warn('[userService] saveUserCompare exception:', err.message);
      return { success: false, error: err.message || 'Failed to save comparison stocks.' };
    }
  },
};
