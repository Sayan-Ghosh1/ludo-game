-- ============================================================================
-- LudoCrown — Migration 003: Grant Table SELECT Privileges to Authenticated Role
-- Fixes PostgreSQL 42501 ("permission denied for table profiles / game_rooms")
-- while keeping all game mutations strictly gated through SECURITY DEFINER RPCs
-- and Row Level Security policies.
-- ============================================================================

GRANT USAGE ON SCHEMA public TO authenticated;

-- Profiles: authenticated guests can read profiles and manage only their own via RLS
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;

-- Rooms, Players, Game States & Move History: read-only SELECT gated by RLS
-- (All writes remain blocked directly and execute strictly via validated RPCs)
GRANT SELECT ON public.game_rooms TO authenticated;
GRANT SELECT ON public.room_players TO authenticated;
GRANT SELECT ON public.game_states TO authenticated;
GRANT SELECT ON public.game_moves TO authenticated;
