-- ============================================================================
-- LudoCrown — Migration 002: Anonymous Guest Auth Trigger & Strict RPC Grants
-- Run this only if you already executed 001_initial_schema.sql previously.
-- (Fresh installs running the updated 001_initial_schema.sql already include this.)
-- ============================================================================

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_nick text;
BEGIN
  v_nick := left(trim(COALESCE(NEW.raw_user_meta_data ->> 'nickname', '')), 24);
  IF char_length(v_nick) < 1 THEN
    v_nick := 'Guest' || upper(substr(replace(NEW.id::text, '-', ''), 1, 4));
  END IF;

  INSERT INTO public.profiles (id, nickname, avatar_color)
  VALUES (NEW.id, v_nick, 'red')
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_auth_user();

REVOKE ALL ON FUNCTION public.ludo_random_dice() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ludo_generate_room_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ludo_next_player(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

REVOKE ALL ON FUNCTION public.upsert_profile(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.upsert_profile(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.cleanup_expired_rooms() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.cleanup_expired_rooms() TO authenticated;

REVOKE ALL ON FUNCTION public.create_room(text, integer, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_room(text, integer, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.join_room_by_code(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.join_room_by_code(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.find_or_create_public_room(text, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_or_create_public_room(text, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.select_player_color(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.select_player_color(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.start_game(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.start_game(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.roll_dice(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.roll_dice(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.move_token(uuid, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.move_token(uuid, integer) TO authenticated;

REVOKE ALL ON FUNCTION public.leave_room(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.leave_room(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.request_rematch(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.request_rematch(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.get_player_history(integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_player_history(integer) TO authenticated;
