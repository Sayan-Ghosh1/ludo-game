import { Session, User } from '@supabase/supabase-js';
import { isSupabaseConfigured, supabase } from './supabase';

export interface GuestAuthResult {
  user: User;
  session: Session;
  isNewSession: boolean;
}

const NICKNAME_STORAGE_KEY = 'ludocrown_nickname';

let inFlightAuthPromise: Promise<GuestAuthResult> | null = null;

export function getSavedNickname(): string {
  try {
    const stored = localStorage.getItem(NICKNAME_STORAGE_KEY);
    if (stored && stored.trim()) {
      return stored.trim().slice(0, 24);
    }
  } catch {
    // ignore storage errors
  }
  const suffix = Math.floor(1000 + Math.random() * 9000);
  return `Guest${suffix}`;
}

export function persistNicknamePreference(nickname: string): string {
  const cleaned = nickname.trim().slice(0, 24);
  try {
    if (cleaned) {
      localStorage.setItem(NICKNAME_STORAGE_KEY, cleaned);
    }
  } catch {
    // ignore storage errors
  }
  return cleaned;
}

/**
 * Automatically restores an existing Supabase anonymous session if present and valid,
 * or creates a new anonymous guest session on first visit.
 * Uses a shared in-flight promise so concurrent calls never create duplicate guest users.
 */
export async function ensureGuestSession(initialNickname?: string): Promise<GuestAuthResult> {
  if (!isSupabaseConfigured) {
    throw new Error('Supabase environment variables are not configured.');
  }

  if (inFlightAuthPromise) {
    return inFlightAuthPromise;
  }

  inFlightAuthPromise = (async () => {
    // 1. Attempt to reuse an existing persisted anonymous session
    const { data: sessionData } = await supabase.auth.getSession();
    const existingSession = sessionData.session;

    if (existingSession?.user) {
      // Verify the persisted token is still accepted by Supabase Auth
      const { data: userCheck, error: userErr } = await supabase.auth.getUser();
      if (!userErr && userCheck.user) {
        return {
          user: userCheck.user,
          session: existingSession,
          isNewSession: false,
        };
      }
      // Attempt silent refresh if token was expired
      const { data: refreshed, error: refreshErr } = await supabase.auth.refreshSession();
      if (!refreshErr && refreshed.session && refreshed.user) {
        return {
          user: refreshed.user,
          session: refreshed.session,
          isNewSession: false,
        };
      }
      // Session is invalid/revoked; sign out locally before creating a fresh guest session
      await supabase.auth.signOut({ scope: 'local' });
    }

    // 2. First visit (or expired session): sign in anonymously without email/password
    const desiredNickname = (initialNickname || getSavedNickname()).trim().slice(0, 24) || 'Guest';
    persistNicknamePreference(desiredNickname);

    const { data: anonData, error: anonError } = await supabase.auth.signInAnonymously({
      options: {
        data: {
          nickname: desiredNickname,
        },
      },
    });

    if (anonError || !anonData.user || !anonData.session) {
      throw anonError ?? new Error('Unable to initialize guest session.');
    }

    return {
      user: anonData.user,
      session: anonData.session,
      isNewSession: true,
    };
  })();

  try {
    return await inFlightAuthPromise;
  } finally {
    inFlightAuthPromise = null;
  }
}

/**
 * Syncs the guest's chosen nickname to Supabase Auth user metadata so it stays
 * attached to their authenticated user ID across sessions and devices.
 */
export async function updateAuthNicknameMetadata(nickname: string): Promise<User | null> {
  const cleaned = persistNicknamePreference(nickname);
  if (!cleaned) return null;

  const { data, error } = await supabase.auth.updateUser({
    data: { nickname: cleaned },
  });
  if (error) {
    // Non-fatal if metadata update fails transiently; profile RPC still stores nickname
    return null;
  }
  return data.user ?? null;
}
