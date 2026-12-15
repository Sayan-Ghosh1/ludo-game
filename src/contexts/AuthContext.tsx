import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User } from '@supabase/supabase-js';
import { PlayerColor, PlayerProfile } from '../types/ludo';
import { fetchProfile, upsertProfile } from '../services/roomService';
import {
  ensureGuestSession,
  getSavedNickname,
  persistNicknamePreference,
  updateAuthNicknameMetadata,
} from '../services/authService';
import { isSupabaseConfigured, supabase } from '../services/supabase';
import { FriendlyError, mapSupabaseError } from '../utils/errorMessages';

export type AuthStatus = 'initializing' | 'authenticated' | 'error';

interface AuthContextValue {
  user: User | null;
  userId: string | null;
  isAnonymous: boolean;
  authStatus: AuthStatus;
  profile: PlayerProfile | null;
  nickname: string;
  setNicknameLocal: (name: string) => void;
  saveNickname: (name: string, color?: PlayerColor) => Promise<PlayerProfile | null>;
  ensureAuthenticated: (overrideNickname?: string) => Promise<string>;
  retryAuth: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  loading: boolean;
  authError: FriendlyError | null;
  clearAuthError: () => void;
  showSetupModal: boolean;
  setShowSetupModal: (open: boolean) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<PlayerProfile | null>(null);
  const [nickname, setNickname] = useState<string>(getSavedNickname);
  const [authStatus, setAuthStatus] = useState<AuthStatus>('initializing');
  const [loading, setLoading] = useState<boolean>(true);
  const [authError, setAuthError] = useState<FriendlyError | null>(null);
  const [showSetupModal, setShowSetupModal] = useState<boolean>(false);

  const setNicknameLocal = useCallback((name: string) => {
    const sliced = name.slice(0, 24);
    setNickname(sliced);
    if (sliced.trim()) {
      persistNicknamePreference(sliced);
    }
  }, []);

  const syncProfileForUser = useCallback(
    async (authedUser: User, preferredNickname?: string): Promise<PlayerProfile | null> => {
      const metaNickname =
        typeof authedUser.user_metadata?.nickname === 'string'
          ? authedUser.user_metadata.nickname.trim()
          : '';
      const resolvedName = (preferredNickname?.trim() || metaNickname || nickname || 'Guest').slice(
        0,
        24
      );

      try {
        const existing = await fetchProfile(authedUser.id);
        if (existing) {
          // If caller passed a new explicit nickname, persist it; otherwise reuse stored DB nickname
          if (preferredNickname && preferredNickname.trim() && preferredNickname.trim() !== existing.nickname) {
            const updated = await upsertProfile(preferredNickname.trim(), existing.avatar_color);
            setProfile(updated);
            setNicknameLocal(updated.nickname);
            return updated;
          }
          setProfile(existing);
          setNicknameLocal(existing.nickname);
          return existing;
        }

        const created = await upsertProfile(resolvedName, 'red');
        setProfile(created);
        setNicknameLocal(created.nickname);
        return created;
      } catch (err) {
        // Keep the authenticated user session active even if SQL migration hasn't been executed yet
        setAuthError(mapSupabaseError(err));
        if (metaNickname && !preferredNickname) {
          setNicknameLocal(metaNickname);
        }
        return null;
      }
    },
    [nickname, setNicknameLocal]
  );

  const initializeGuestAuth = useCallback(async () => {
    if (!isSupabaseConfigured) {
      setAuthStatus('error');
      setLoading(false);
      return;
    }

    setLoading(true);
    setAuthStatus('initializing');
    try {
      const result = await ensureGuestSession(nickname);
      setUser(result.user);
      setAuthStatus('authenticated');
      setAuthError(null);
      await syncProfileForUser(result.user);
    } catch (err) {
      setAuthStatus('error');
      setAuthError(mapSupabaseError(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    initializeGuestAuth();

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      const nextUser = session?.user ?? null;
      setUser(nextUser);
      if (nextUser) {
        setAuthStatus('authenticated');
      } else if (event === 'SIGNED_OUT') {
        setProfile(null);
        setAuthStatus('error');
      }
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [initializeGuestAuth]);

  const ensureAuthenticated = useCallback(
    async (overrideNickname?: string): Promise<string> => {
      if (!isSupabaseConfigured) {
        setShowSetupModal(true);
        throw new Error('Supabase environment variables are not configured.');
      }

      const desiredName = (overrideNickname ?? nickname).trim().slice(0, 24) || 'Guest';
      setNicknameLocal(desiredName);

      let authedUser: User;
      try {
        const result = await ensureGuestSession(desiredName);
        authedUser = result.user;
        setUser(authedUser);
        setAuthStatus('authenticated');
      } catch (err) {
        const mapped = mapSupabaseError(err);
        setAuthStatus('error');
        setAuthError(mapped);
        if (mapped.needsSetup) setShowSetupModal(true);
        throw new Error(mapped.message);
      }

      // Keep Supabase Auth metadata and public.profiles aligned with the player's nickname
      if (authedUser.user_metadata?.nickname !== desiredName) {
        updateAuthNicknameMetadata(desiredName).then((u) => {
          if (u) setUser(u);
        });
      }

      try {
        const saved = await upsertProfile(desiredName, profile?.avatar_color ?? 'red');
        setProfile(saved);
        setAuthError(null);
      } catch (err) {
        const mapped = mapSupabaseError(err);
        setAuthError(mapped);
        if (mapped.needsSetup) setShowSetupModal(true);
        throw new Error(mapped.message);
      }

      return authedUser.id;
    },
    [nickname, profile?.avatar_color, setNicknameLocal]
  );

  const saveNickname = useCallback(
    async (name: string, color?: PlayerColor): Promise<PlayerProfile | null> => {
      const cleaned = name.trim().slice(0, 24);
      if (!cleaned) return null;
      setNicknameLocal(cleaned);

      try {
        const uid = user?.id ?? (await ensureGuestSession(cleaned)).user.id;
        await updateAuthNicknameMetadata(cleaned);
        const updated = await upsertProfile(cleaned, color ?? profile?.avatar_color ?? 'red');
        setProfile(updated);
        setAuthError(null);
        if (!user && uid) {
          const { data } = await supabase.auth.getUser();
          if (data.user) setUser(data.user);
        }
        return updated;
      } catch (err) {
        const mapped = mapSupabaseError(err);
        setAuthError(mapped);
        return null;
      }
    },
    [profile?.avatar_color, setNicknameLocal, user]
  );

  const refreshProfile = useCallback(async () => {
    if (!user?.id) return;
    try {
      const fresh = await fetchProfile(user.id);
      if (fresh) {
        setProfile(fresh);
        setNicknameLocal(fresh.nickname);
      }
    } catch {
      // ignore transient refresh errors
    }
  }, [setNicknameLocal, user?.id]);

  const clearAuthError = useCallback(() => setAuthError(null), []);

  return (
    <AuthContext.Provider
      value={{
        user,
        userId: user?.id ?? null,
        isAnonymous: Boolean(user?.is_anonymous),
        authStatus,
        profile,
        nickname,
        setNicknameLocal,
        saveNickname,
        ensureAuthenticated,
        retryAuth: initializeGuestAuth,
        refreshProfile,
        loading,
        authError,
        clearAuthError,
        showSetupModal,
        setShowSetupModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
