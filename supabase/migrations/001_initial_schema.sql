-- ============================================================================
-- LudoCrown — Production Supabase PostgreSQL Schema, RLS & Authoritative RPCs
-- Run this complete script in your Supabase Dashboard -> SQL Editor.
-- Also enable: Authentication -> Providers -> Anonymous Sign-Ins = ON.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  nickname text NOT NULL CHECK (char_length(trim(nickname)) BETWEEN 1 AND 24),
  avatar_color text NOT NULL DEFAULT 'red' CHECK (avatar_color IN ('red', 'green', 'yellow', 'blue')),
  games_played integer NOT NULL DEFAULT 0 CHECK (games_played >= 0),
  games_won integer NOT NULL DEFAULT 0 CHECK (games_won >= 0),
  total_captures integer NOT NULL DEFAULT 0 CHECK (total_captures >= 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.game_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (char_length(code) = 6),
  host_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'private' CHECK (mode IN ('private', 'public')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'finished', 'abandoned')),
  max_players integer NOT NULL DEFAULT 4 CHECK (max_players BETWEEN 2 AND 4),
  winner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '4 hours')
);

CREATE TABLE IF NOT EXISTS public.room_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nickname text NOT NULL CHECK (char_length(trim(nickname)) BETWEEN 1 AND 24),
  color text NOT NULL CHECK (color IN ('red', 'green', 'yellow', 'blue')),
  seat_order integer NOT NULL CHECK (seat_order BETWEEN 0 AND 3),
  is_connected boolean NOT NULL DEFAULT true,
  is_ready boolean NOT NULL DEFAULT true,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id),
  UNIQUE (room_id, color)
);

CREATE TABLE IF NOT EXISTS public.game_states (
  room_id uuid PRIMARY KEY REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  current_turn_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  current_turn_color text NOT NULL CHECK (current_turn_color IN ('red', 'green', 'yellow', 'blue')),
  turn_phase text NOT NULL DEFAULT 'roll' CHECK (turn_phase IN ('roll', 'move', 'finished')),
  dice_value integer CHECK (dice_value IS NULL OR dice_value BETWEEN 1 AND 6),
  consecutive_sixes integer NOT NULL DEFAULT 0 CHECK (consecutive_sixes >= 0),
  tokens jsonb NOT NULL DEFAULT '{"red":[-1,-1,-1,-1],"green":[-1,-1,-1,-1],"yellow":[-1,-1,-1,-1],"blue":[-1,-1,-1,-1]}'::jsonb,
  finished_counts jsonb NOT NULL DEFAULT '{"red":0,"green":0,"yellow":0,"blue":0}'::jsonb,
  last_event jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.game_moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.game_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  color text NOT NULL CHECK (color IN ('red', 'green', 'yellow', 'blue')),
  move_type text NOT NULL CHECK (move_type IN ('start', 'roll', 'move', 'skip', 'capture', 'home_column', 'finish', 'win', 'leave', 'forfeit_sixes')),
  dice_value integer,
  token_index integer,
  from_pos integer,
  to_pos integer,
  captured_info jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes for fast lookups & matchmaking
CREATE INDEX IF NOT EXISTS idx_game_rooms_code ON public.game_rooms (code);
CREATE INDEX IF NOT EXISTS idx_game_rooms_public_waiting ON public.game_rooms (mode, status, expires_at) WHERE mode = 'public' AND status = 'waiting';
CREATE INDEX IF NOT EXISTS idx_room_players_room ON public.room_players (room_id, seat_order);
CREATE INDEX IF NOT EXISTS idx_room_players_user ON public.room_players (user_id);
CREATE INDEX IF NOT EXISTS idx_game_moves_room_created ON public.game_moves (room_id, created_at DESC);

-- Full replica identity for reliable Realtime UPDATE/DELETE payloads
ALTER TABLE public.game_rooms REPLICA IDENTITY FULL;
ALTER TABLE public.room_players REPLICA IDENTITY FULL;
ALTER TABLE public.game_states REPLICA IDENTITY FULL;

-- ----------------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.room_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.game_moves ENABLE ROW LEVEL SECURITY;

-- Profiles: authenticated users can view profiles and manage only their own
DROP POLICY IF EXISTS "profiles_select_authenticated" ON public.profiles;
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "profiles_insert_own" ON public.profiles;
CREATE POLICY "profiles_insert_own"
  ON public.profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS "profiles_update_own" ON public.profiles;
CREATE POLICY "profiles_update_own"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Game rooms: authenticated users can view rooms (required for join-by-code & public lobby)
-- All writes are strictly gated through validated SECURITY DEFINER RPC functions
DROP POLICY IF EXISTS "game_rooms_select_authenticated" ON public.game_rooms;
CREATE POLICY "game_rooms_select_authenticated"
  ON public.game_rooms FOR SELECT
  TO authenticated
  USING (true);

-- Room players: authenticated users can view participants in rooms
DROP POLICY IF EXISTS "room_players_select_authenticated" ON public.room_players;
CREATE POLICY "room_players_select_authenticated"
  ON public.room_players FOR SELECT
  TO authenticated
  USING (true);

-- Game states: only members of the room may read authoritative state
DROP POLICY IF EXISTS "game_states_select_members" ON public.game_states;
CREATE POLICY "game_states_select_members"
  ON public.game_states FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.room_players rp
      WHERE rp.room_id = game_states.room_id
        AND rp.user_id = auth.uid()
    )
  );

-- Game moves: only members of the room may read move log
DROP POLICY IF EXISTS "game_moves_select_members" ON public.game_moves;
CREATE POLICY "game_moves_select_members"
  ON public.game_moves FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.room_players rp
      WHERE rp.room_id = game_moves.room_id
        AND rp.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 3. INTERNAL LUDO HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.ludo_random_dice()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_byte integer;
BEGIN
  -- Rejection sampling on cryptographic random byte (0..251 -> uniform 1..6)
  LOOP
    v_byte := get_byte(gen_random_bytes(1), 0);
    IF v_byte < 252 THEN
      RETURN (v_byte % 6) + 1;
    END IF;
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_generate_room_code()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, extensions
AS $$
DECLARE
  v_chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  v_code text;
  v_i integer;
  v_byte integer;
BEGIN
  LOOP
    v_code := '';
    FOR v_i IN 1..6 LOOP
      v_byte := get_byte(gen_random_bytes(1), 0);
      v_code := v_code || substr(v_chars, (v_byte % length(v_chars)) + 1, 1);
    END LOOP;
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.game_rooms WHERE code = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_start_offset(p_color text)
RETURNS integer
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE p_color
    WHEN 'red' THEN 0
    WHEN 'green' THEN 13
    WHEN 'yellow' THEN 26
    WHEN 'blue' THEN 39
    ELSE 0
  END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_is_safe_track(p_global_idx integer)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT p_global_idx IN (0, 8, 13, 21, 26, 34, 39, 47);
$$;

CREATE OR REPLACE FUNCTION public.ludo_can_move(p_pos integer, p_dice integer)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN p_dice < 1 OR p_dice > 6 THEN false
    WHEN p_pos = -1 THEN p_dice = 6
    WHEN p_pos >= 56 THEN false
    ELSE (p_pos + p_dice) <= 56
  END;
$$;

CREATE OR REPLACE FUNCTION public.ludo_color_label(p_color text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT initcap(p_color);
$$;

CREATE OR REPLACE FUNCTION public.ludo_next_player(p_room_id uuid, p_current_user_id uuid)
RETURNS public.room_players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_current_seat integer;
  v_next public.room_players;
BEGIN
  SELECT seat_order INTO v_current_seat
  FROM public.room_players
  WHERE room_id = p_room_id AND user_id = p_current_user_id;

  SELECT * INTO v_next
  FROM public.room_players
  WHERE room_id = p_room_id AND seat_order > COALESCE(v_current_seat, -1)
  ORDER BY seat_order ASC
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT * INTO v_next
    FROM public.room_players
    WHERE room_id = p_room_id
    ORDER BY seat_order ASC
    LIMIT 1;
  END IF;

  RETURN v_next;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. CLIENT-CALLABLE RPC FUNCTIONS (ALL VALIDATE auth.uid() & ATOMIC LOCKS)
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.upsert_profile(
  p_nickname text,
  p_avatar_color text DEFAULT 'red'
)
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_nick text;
  v_color text;
  v_profile public.profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  v_nick := left(trim(COALESCE(p_nickname, '')), 24);
  IF char_length(v_nick) < 1 THEN
    v_nick := 'Player ' || substr(v_uid::text, 1, 4);
  END IF;

  v_color := CASE WHEN p_avatar_color IN ('red', 'green', 'yellow', 'blue') THEN p_avatar_color ELSE 'red' END;

  INSERT INTO public.profiles (id, nickname, avatar_color)
  VALUES (v_uid, v_nick, v_color)
  ON CONFLICT (id) DO UPDATE
    SET nickname = EXCLUDED.nickname,
        avatar_color = EXCLUDED.avatar_color,
        updated_at = now()
  RETURNING * INTO v_profile;

  -- Sync nickname inside any waiting room
  UPDATE public.room_players rp
  SET nickname = v_nick
  FROM public.game_rooms gr
  WHERE rp.room_id = gr.id
    AND rp.user_id = v_uid
    AND gr.status = 'waiting';

  RETURN v_profile;
END;
$$;

CREATE OR REPLACE FUNCTION public.cleanup_expired_rooms()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count integer;
BEGIN
  UPDATE public.game_rooms
  SET status = 'abandoned', updated_at = now()
  WHERE status IN ('waiting', 'playing')
    AND expires_at < now();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_room(
  p_mode text DEFAULT 'private',
  p_max_players integer DEFAULT 4,
  p_color text DEFAULT 'red',
  p_nickname text DEFAULT NULL
)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_mode text;
  v_max integer;
  v_color text;
  v_code text;
  v_room public.game_rooms;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  v_mode := CASE WHEN p_mode IN ('private', 'public') THEN p_mode ELSE 'private' END;
  v_max := LEAST(4, GREATEST(2, COALESCE(p_max_players, 4)));
  v_color := CASE WHEN p_color IN ('red', 'green', 'yellow', 'blue') THEN p_color ELSE 'red' END;

  -- Ensure profile exists
  v_profile := public.upsert_profile(COALESCE(p_nickname, 'Player'), v_color);
  v_code := public.ludo_generate_room_code();

  INSERT INTO public.game_rooms (code, host_id, mode, status, max_players, expires_at)
  VALUES (v_code, v_uid, v_mode, 'waiting', v_max, now() + interval '4 hours')
  RETURNING * INTO v_room;

  INSERT INTO public.room_players (room_id, user_id, nickname, color, seat_order, is_connected, is_ready)
  VALUES (v_room.id, v_uid, v_profile.nickname, v_color, 0, true, true);

  RETURN v_room;
END;
$$;

CREATE OR REPLACE FUNCTION public.join_room_by_code(
  p_code text,
  p_nickname text DEFAULT NULL
)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_room public.game_rooms;
  v_existing public.room_players;
  v_count integer;
  v_available_color text;
  v_next_seat integer;
  v_clean_code text := upper(regexp_replace(COALESCE(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room
  FROM public.game_rooms
  WHERE code = v_clean_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;

  IF v_room.status = 'abandoned' OR (v_room.status = 'waiting' AND v_room.expires_at < now()) THEN
    UPDATE public.game_rooms SET status = 'abandoned', updated_at = now() WHERE id = v_room.id;
    RAISE EXCEPTION 'room_not_found';
  END IF;

  -- Allow seamless reconnection if player is already a member of this room
  SELECT * INTO v_existing
  FROM public.room_players
  WHERE room_id = v_room.id AND user_id = v_uid;

  IF FOUND THEN
    UPDATE public.room_players
    SET is_connected = true
    WHERE id = v_existing.id;
    RETURN v_room;
  END IF;

  IF v_room.status = 'finished' THEN
    RAISE EXCEPTION 'game_already_finished';
  END IF;

  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION 'game_already_started';
  END IF;

  SELECT count(*) INTO v_count FROM public.room_players WHERE room_id = v_room.id;
  IF v_count >= v_room.max_players THEN
    RAISE EXCEPTION 'room_full';
  END IF;

  -- Pick first available color in standard clockwise order
  SELECT c INTO v_available_color
  FROM unnest(ARRAY['red', 'green', 'yellow', 'blue']) AS c
  WHERE NOT EXISTS (
    SELECT 1 FROM public.room_players rp
    WHERE rp.room_id = v_room.id AND rp.color = c
  )
  LIMIT 1;

  IF v_available_color IS NULL THEN
    RAISE EXCEPTION 'room_full';
  END IF;

  SELECT COALESCE(MAX(seat_order), -1) + 1 INTO v_next_seat
  FROM public.room_players
  WHERE room_id = v_room.id;

  v_profile := public.upsert_profile(COALESCE(p_nickname, 'Player'), v_available_color);

  INSERT INTO public.room_players (room_id, user_id, nickname, color, seat_order, is_connected, is_ready)
  VALUES (v_room.id, v_uid, v_profile.nickname, v_available_color, v_next_seat, true, true);

  UPDATE public.game_rooms SET updated_at = now() WHERE id = v_room.id;

  RETURN v_room;
END;
$$;

CREATE OR REPLACE FUNCTION public.find_or_create_public_room(
  p_nickname text DEFAULT NULL,
  p_max_players integer DEFAULT 4
)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.game_rooms;
  v_max integer := LEAST(4, GREATEST(2, COALESCE(p_max_players, 4)));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  PERFORM public.cleanup_expired_rooms();

  -- First check if caller is already in a waiting public room
  SELECT gr.* INTO v_room
  FROM public.game_rooms gr
  JOIN public.room_players rp ON rp.room_id = gr.id
  WHERE gr.mode = 'public'
    AND gr.status = 'waiting'
    AND gr.expires_at > now()
    AND rp.user_id = v_uid
  ORDER BY gr.created_at DESC
  LIMIT 1;

  IF FOUND THEN
    RETURN v_room;
  END IF;

  -- Find an open waiting public room with free seats
  SELECT gr.* INTO v_room
  FROM public.game_rooms gr
  WHERE gr.mode = 'public'
    AND gr.status = 'waiting'
    AND gr.expires_at > now()
    AND (SELECT count(*) FROM public.room_players rp WHERE rp.room_id = gr.id) < gr.max_players
  ORDER BY (SELECT count(*) FROM public.room_players rp WHERE rp.room_id = gr.id) DESC, gr.created_at ASC
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF FOUND THEN
    RETURN public.join_room_by_code(v_room.code, p_nickname);
  END IF;

  RETURN public.create_room('public', v_max, 'red', p_nickname);
END;
$$;

CREATE OR REPLACE FUNCTION public.select_player_color(
  p_room_id uuid,
  p_color text
)
RETURNS public.room_players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.game_rooms;
  v_player public.room_players;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF p_color NOT IN ('red', 'green', 'yellow', 'blue') THEN
    RAISE EXCEPTION 'invalid_color';
  END IF;

  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;
  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION 'game_already_started';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.room_players
    WHERE room_id = p_room_id AND color = p_color AND user_id <> v_uid
  ) THEN
    RAISE EXCEPTION 'color_taken';
  END IF;

  UPDATE public.room_players
  SET color = p_color
  WHERE room_id = p_room_id AND user_id = v_uid
  RETURNING * INTO v_player;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_in_room';
  END IF;

  UPDATE public.profiles SET avatar_color = p_color, updated_at = now() WHERE id = v_uid;

  RETURN v_player;
END;
$$;

CREATE OR REPLACE FUNCTION public.start_game(p_room_id uuid)
RETURNS public.game_states
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.game_rooms;
  v_player_count integer;
  v_first public.room_players;
  v_state public.game_states;
  v_event jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;

  IF v_room.host_id <> v_uid THEN
    RAISE EXCEPTION 'not_host';
  END IF;

  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION 'game_already_started';
  END IF;

  SELECT count(*) INTO v_player_count FROM public.room_players WHERE room_id = p_room_id;
  IF v_player_count < 2 THEN
    RAISE EXCEPTION 'min_players_required';
  END IF;

  -- Normalize seat_order to clockwise board order (red -> green -> yellow -> blue)
  WITH ordered AS (
    SELECT id,
           row_number() OVER (
             ORDER BY CASE color WHEN 'red' THEN 0 WHEN 'green' THEN 1 WHEN 'yellow' THEN 2 ELSE 3 END
           ) - 1 AS new_seat
    FROM public.room_players
    WHERE room_id = p_room_id
  )
  UPDATE public.room_players rp
  SET seat_order = ordered.new_seat
  FROM ordered
  WHERE rp.id = ordered.id;

  SELECT * INTO v_first
  FROM public.room_players
  WHERE room_id = p_room_id
  ORDER BY seat_order ASC
  LIMIT 1;

  v_event := jsonb_build_object(
    'type', 'start',
    'actor_color', v_first.color,
    'actor_name', v_first.nickname,
    'message', format('Match started! %s (%s) rolls first.', v_first.nickname, public.ludo_color_label(v_first.color)),
    'timestamp', now()
  );

  INSERT INTO public.game_states (
    room_id, current_turn_user_id, current_turn_color, turn_phase,
    dice_value, consecutive_sixes, tokens, finished_counts, last_event, version, updated_at
  )
  VALUES (
    p_room_id,
    v_first.user_id,
    v_first.color,
    'roll',
    NULL,
    0,
    '{"red":[-1,-1,-1,-1],"green":[-1,-1,-1,-1],"yellow":[-1,-1,-1,-1],"blue":[-1,-1,-1,-1]}'::jsonb,
    '{"red":0,"green":0,"yellow":0,"blue":0}'::jsonb,
    v_event,
    1,
    now()
  )
  ON CONFLICT (room_id) DO UPDATE SET
    current_turn_user_id = EXCLUDED.current_turn_user_id,
    current_turn_color = EXCLUDED.current_turn_color,
    turn_phase = 'roll',
    dice_value = NULL,
    consecutive_sixes = 0,
    tokens = EXCLUDED.tokens,
    finished_counts = EXCLUDED.finished_counts,
    last_event = EXCLUDED.last_event,
    version = game_states.version + 1,
    updated_at = now()
  RETURNING * INTO v_state;

  UPDATE public.game_rooms
  SET status = 'playing',
      winner_id = NULL,
      updated_at = now(),
      expires_at = now() + interval '4 hours'
  WHERE id = p_room_id;

  INSERT INTO public.game_moves (room_id, user_id, color, move_type)
  VALUES (p_room_id, v_first.user_id, v_first.color, 'start');

  RETURN v_state;
END;
$$;

CREATE OR REPLACE FUNCTION public.roll_dice(p_room_id uuid)
RETURNS public.game_states
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.game_rooms;
  v_state public.game_states;
  v_player public.room_players;
  v_next public.room_players;
  v_dice integer;
  v_next_sixes integer;
  v_arr jsonb;
  v_i integer;
  v_pos integer;
  v_has_valid boolean := false;
  v_event jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;
  IF v_room.status = 'finished' THEN
    RAISE EXCEPTION 'game_already_finished';
  END IF;
  IF v_room.status <> 'playing' THEN
    RAISE EXCEPTION 'game_not_playing';
  END IF;

  -- Lock authoritative state row to prevent concurrent duplicate rolls
  SELECT * INTO v_state FROM public.game_states WHERE room_id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'state_not_found';
  END IF;

  IF v_state.current_turn_user_id <> v_uid THEN
    RAISE EXCEPTION 'not_your_turn';
  END IF;

  IF v_state.turn_phase <> 'roll' THEN
    RAISE EXCEPTION 'invalid_phase_roll';
  END IF;

  SELECT * INTO v_player
  FROM public.room_players
  WHERE room_id = p_room_id AND user_id = v_uid;

  -- Cryptographically fair server-side dice generation (never trusted from client)
  v_dice := public.ludo_random_dice();
  v_next_sixes := CASE WHEN v_dice = 6 THEN v_state.consecutive_sixes + 1 ELSE 0 END;

  -- Three consecutive 6s forfeit rule
  IF v_next_sixes >= 3 THEN
    v_next := public.ludo_next_player(p_room_id, v_uid);
    v_event := jsonb_build_object(
      'type', 'forfeit_sixes',
      'actor_color', v_player.color,
      'actor_name', v_player.nickname,
      'dice', 6,
      'message', format('%s rolled three 6s in a row — turn passes to %s.', v_player.nickname, v_next.nickname),
      'timestamp', now()
    );

    UPDATE public.game_states
    SET current_turn_user_id = v_next.user_id,
        current_turn_color = v_next.color,
        turn_phase = 'roll',
        dice_value = v_dice,
        consecutive_sixes = 0,
        last_event = v_event,
        version = version + 1,
        updated_at = now()
    WHERE room_id = p_room_id
    RETURNING * INTO v_state;

    INSERT INTO public.game_moves (room_id, user_id, color, move_type, dice_value)
    VALUES (p_room_id, v_uid, v_player.color, 'forfeit_sixes', v_dice);

    RETURN v_state;
  END IF;

  -- Check whether player has at least one legal token move
  v_arr := v_state.tokens -> v_player.color;
  FOR v_i IN 0..3 LOOP
    v_pos := (v_arr ->> v_i)::integer;
    IF public.ludo_can_move(v_pos, v_dice) THEN
      v_has_valid := true;
      EXIT;
    END IF;
  END LOOP;

  IF NOT v_has_valid THEN
    v_next := public.ludo_next_player(p_room_id, v_uid);
    v_event := jsonb_build_object(
      'type', 'skip',
      'actor_color', v_player.color,
      'actor_name', v_player.nickname,
      'dice', v_dice,
      'message', format('%s rolled %s with no legal moves. %s''s turn.', v_player.nickname, v_dice, v_next.nickname),
      'timestamp', now()
    );

    UPDATE public.game_states
    SET current_turn_user_id = v_next.user_id,
        current_turn_color = v_next.color,
        turn_phase = 'roll',
        dice_value = v_dice,
        consecutive_sixes = 0,
        last_event = v_event,
        version = version + 1,
        updated_at = now()
    WHERE room_id = p_room_id
    RETURNING * INTO v_state;

    INSERT INTO public.game_moves (room_id, user_id, color, move_type, dice_value)
    VALUES (p_room_id, v_uid, v_player.color, 'skip', v_dice);

    RETURN v_state;
  END IF;

  v_event := jsonb_build_object(
    'type', 'roll',
    'actor_color', v_player.color,
    'actor_name', v_player.nickname,
    'dice', v_dice,
    'message', format('%s rolled a %s. Select a highlighted token.', v_player.nickname, v_dice),
    'timestamp', now()
  );

  UPDATE public.game_states
  SET turn_phase = 'move',
      dice_value = v_dice,
      consecutive_sixes = v_next_sixes,
      last_event = v_event,
      version = version + 1,
      updated_at = now()
  WHERE room_id = p_room_id
  RETURNING * INTO v_state;

  INSERT INTO public.game_moves (room_id, user_id, color, move_type, dice_value)
  VALUES (p_room_id, v_uid, v_player.color, 'roll', v_dice);

  RETURN v_state;
END;
$$;

CREATE OR REPLACE FUNCTION public.move_token(
  p_room_id uuid,
  p_token_index integer
)
RETURNS public.game_states
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.game_rooms;
  v_state public.game_states;
  v_player public.room_players;
  v_opp public.room_players;
  v_next public.room_players;
  v_tokens jsonb;
  v_from_pos integer;
  v_to_pos integer;
  v_dice integer;
  v_dest_global integer;
  v_opp_pos integer;
  v_opp_global integer;
  v_i integer;
  v_captured jsonb := '[]'::jsonb;
  v_capture_count integer := 0;
  v_finished_counts jsonb;
  v_player_finished integer := 0;
  v_entered_home_col boolean := false;
  v_finished_token boolean := false;
  v_did_win boolean := false;
  v_bonus_turn boolean := false;
  v_event_type text := 'move';
  v_message text;
  v_event jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF p_token_index IS NULL OR p_token_index < 0 OR p_token_index > 3 THEN
    RAISE EXCEPTION 'invalid_move';
  END IF;

  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;
  IF v_room.status = 'finished' THEN
    RAISE EXCEPTION 'game_already_finished';
  END IF;
  IF v_room.status <> 'playing' THEN
    RAISE EXCEPTION 'game_not_playing';
  END IF;

  -- Lock state row for atomic turn transition
  SELECT * INTO v_state FROM public.game_states WHERE room_id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'state_not_found';
  END IF;

  IF v_state.current_turn_user_id <> v_uid THEN
    RAISE EXCEPTION 'not_your_turn';
  END IF;

  IF v_state.turn_phase <> 'move' OR v_state.dice_value IS NULL THEN
    RAISE EXCEPTION 'invalid_phase_move';
  END IF;

  SELECT * INTO v_player
  FROM public.room_players
  WHERE room_id = p_room_id AND user_id = v_uid;

  v_dice := v_state.dice_value;
  v_tokens := v_state.tokens;
  v_from_pos := (v_tokens -> v_player.color ->> p_token_index)::integer;

  IF NOT public.ludo_can_move(v_from_pos, v_dice) THEN
    RAISE EXCEPTION 'invalid_move';
  END IF;

  v_to_pos := CASE WHEN v_from_pos = -1 THEN 0 ELSE v_from_pos + v_dice END;
  v_tokens := jsonb_set(v_tokens, ARRAY[v_player.color, p_token_index::text], to_jsonb(v_to_pos));

  -- Resolve captures on non-safe outer track cells (0..50)
  IF v_to_pos >= 0 AND v_to_pos <= 50 THEN
    v_dest_global := (public.ludo_start_offset(v_player.color) + v_to_pos) % 52;
    IF NOT public.ludo_is_safe_track(v_dest_global) THEN
      FOR v_opp IN
        SELECT * FROM public.room_players
        WHERE room_id = p_room_id AND color <> v_player.color
      LOOP
        FOR v_i IN 0..3 LOOP
          v_opp_pos := (v_tokens -> v_opp.color ->> v_i)::integer;
          IF v_opp_pos >= 0 AND v_opp_pos <= 50 THEN
            v_opp_global := (public.ludo_start_offset(v_opp.color) + v_opp_pos) % 52;
            IF v_opp_global = v_dest_global THEN
              v_tokens := jsonb_set(v_tokens, ARRAY[v_opp.color, v_i::text], to_jsonb(-1));
              v_captured := v_captured || jsonb_build_array(
                jsonb_build_object('color', v_opp.color, 'token_index', v_i, 'name', v_opp.nickname)
              );
              v_capture_count := v_capture_count + 1;
            END IF;
          END IF;
        END LOOP;
      END LOOP;
    END IF;
  END IF;

  -- Count finished tokens per color
  v_finished_counts := jsonb_build_object(
    'red', (SELECT count(*) FROM jsonb_array_elements_text(v_tokens -> 'red') x WHERE x::integer = 56),
    'green', (SELECT count(*) FROM jsonb_array_elements_text(v_tokens -> 'green') x WHERE x::integer = 56),
    'yellow', (SELECT count(*) FROM jsonb_array_elements_text(v_tokens -> 'yellow') x WHERE x::integer = 56),
    'blue', (SELECT count(*) FROM jsonb_array_elements_text(v_tokens -> 'blue') x WHERE x::integer = 56)
  );

  v_player_finished := (v_finished_counts ->> v_player.color)::integer;
  v_entered_home_col := (v_from_pos < 51 AND v_to_pos >= 51 AND v_to_pos < 56);
  v_finished_token := (v_to_pos = 56);
  v_did_win := (v_player_finished = 4);
  v_bonus_turn := (NOT v_did_win) AND (v_dice = 6 OR v_capture_count > 0 OR v_finished_token);

  IF v_capture_count > 0 THEN
    UPDATE public.profiles
    SET total_captures = total_captures + v_capture_count, updated_at = now()
    WHERE id = v_uid;
  END IF;

  IF v_did_win THEN
    v_event_type := 'win';
    v_message := format('%s brought all 4 tokens home and won the match!', v_player.nickname);
    v_next := v_player;

    UPDATE public.game_rooms
    SET status = 'finished', winner_id = v_uid, updated_at = now()
    WHERE id = p_room_id;

    -- Update career statistics for all participants
    UPDATE public.profiles p
    SET games_played = p.games_played + 1,
        games_won = p.games_won + CASE WHEN p.id = v_uid THEN 1 ELSE 0 END,
        updated_at = now()
    FROM public.room_players rp
    WHERE rp.room_id = p_room_id AND rp.user_id = p.id;
  ELSE
    IF v_bonus_turn THEN
      v_next := v_player;
    ELSE
      v_next := public.ludo_next_player(p_room_id, v_uid);
    END IF;

    IF v_capture_count > 0 THEN
      v_event_type := 'capture';
      v_message := format('%s captured %s''s token and earned a bonus roll!', v_player.nickname, v_captured -> 0 ->> 'name');
    ELSIF v_finished_token THEN
      v_event_type := 'finish';
      v_message := format('%s finished a token (%s/4) and earned a bonus roll!', v_player.nickname, v_player_finished);
    ELSIF v_entered_home_col THEN
      v_event_type := 'home_column';
      v_message := format('%s entered the %s home column!', v_player.nickname, public.ludo_color_label(v_player.color));
    ELSIF v_from_pos = -1 THEN
      v_message := format('%s deployed a token onto the board!', v_player.nickname);
    ELSIF v_bonus_turn THEN
      v_message := format('%s moved and rolls again for rolling a 6.', v_player.nickname);
    ELSE
      v_message := format('%s moved token %s.', v_player.nickname, p_token_index + 1);
    END IF;
  END IF;

  v_event := jsonb_build_object(
    'type', v_event_type,
    'actor_color', v_player.color,
    'actor_name', v_player.nickname,
    'dice', v_dice,
    'token_index', p_token_index,
    'from_pos', v_from_pos,
    'to_pos', v_to_pos,
    'captured', CASE WHEN v_capture_count > 0 THEN v_captured ELSE NULL END,
    'bonus_turn', v_bonus_turn,
    'message', v_message,
    'timestamp', now()
  );

  UPDATE public.game_states
  SET current_turn_user_id = v_next.user_id,
      current_turn_color = v_next.color,
      turn_phase = CASE WHEN v_did_win THEN 'finished' ELSE 'roll' END,
      dice_value = v_dice,
      consecutive_sixes = CASE WHEN v_bonus_turn AND v_dice = 6 THEN consecutive_sixes ELSE 0 END,
      tokens = v_tokens,
      finished_counts = v_finished_counts,
      last_event = v_event,
      version = version + 1,
      updated_at = now()
  WHERE room_id = p_room_id
  RETURNING * INTO v_state;

  INSERT INTO public.game_moves (
    room_id, user_id, color, move_type, dice_value, token_index, from_pos, to_pos, captured_info
  )
  VALUES (
    p_room_id, v_uid, v_player.color, v_event_type, v_dice, p_token_index, v_from_pos, v_to_pos,
    CASE WHEN v_capture_count > 0 THEN v_captured ELSE NULL END
  );

  RETURN v_state;
END;
$$;

CREATE OR REPLACE FUNCTION public.leave_room(p_room_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.game_rooms;
  v_leaving public.room_players;
  v_next public.room_players;
  v_remaining integer;
  v_last_survivor public.room_players;
  v_state public.game_states;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT * INTO v_leaving
  FROM public.room_players
  WHERE room_id = p_room_id AND user_id = v_uid;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_member');
  END IF;

  IF v_room.status = 'waiting' THEN
    DELETE FROM public.room_players WHERE id = v_leaving.id;
    SELECT count(*) INTO v_remaining FROM public.room_players WHERE room_id = p_room_id;

    IF v_remaining = 0 THEN
      UPDATE public.game_rooms SET status = 'abandoned', updated_at = now() WHERE id = p_room_id;
    ELSIF v_room.host_id = v_uid THEN
      SELECT * INTO v_next FROM public.room_players WHERE room_id = p_room_id ORDER BY joined_at ASC LIMIT 1;
      UPDATE public.game_rooms SET host_id = v_next.user_id, updated_at = now() WHERE id = p_room_id;
    END IF;
    RETURN jsonb_build_object('status', 'left_waiting');
  END IF;

  IF v_room.status = 'playing' THEN
    SELECT * INTO v_state FROM public.game_states WHERE room_id = p_room_id FOR UPDATE;

    -- Compute next player before removing leaving player
    v_next := public.ludo_next_player(p_room_id, v_uid);
    DELETE FROM public.room_players WHERE id = v_leaving.id;

    SELECT count(*) INTO v_remaining FROM public.room_players WHERE room_id = p_room_id;

    IF v_remaining = 0 THEN
      UPDATE public.game_rooms SET status = 'abandoned', updated_at = now() WHERE id = p_room_id;
    ELSIF v_remaining = 1 THEN
      SELECT * INTO v_last_survivor FROM public.room_players WHERE room_id = p_room_id LIMIT 1;
      UPDATE public.game_rooms
      SET status = 'finished', winner_id = v_last_survivor.user_id, updated_at = now()
      WHERE id = p_room_id;

      UPDATE public.game_states
      SET current_turn_user_id = v_last_survivor.user_id,
          current_turn_color = v_last_survivor.color,
          turn_phase = 'finished',
          last_event = jsonb_build_object(
            'type', 'win',
            'actor_color', v_last_survivor.color,
            'actor_name', v_last_survivor.nickname,
            'message', format('%s left the match. %s wins by forfeit!', v_leaving.nickname, v_last_survivor.nickname),
            'timestamp', now()
          ),
          version = version + 1,
          updated_at = now()
      WHERE room_id = p_room_id;

      UPDATE public.profiles SET games_played = games_played + 1, games_won = games_won + 1, updated_at = now()
      WHERE id = v_last_survivor.user_id;
      UPDATE public.profiles SET games_played = games_played + 1, updated_at = now()
      WHERE id = v_uid;
    ELSE
      IF v_room.host_id = v_uid THEN
        UPDATE public.game_rooms SET host_id = v_next.user_id, updated_at = now() WHERE id = p_room_id;
      END IF;

      UPDATE public.game_states
      SET current_turn_user_id = CASE WHEN current_turn_user_id = v_uid THEN v_next.user_id ELSE current_turn_user_id END,
          current_turn_color = CASE WHEN current_turn_user_id = v_uid THEN v_next.color ELSE current_turn_color END,
          turn_phase = CASE WHEN current_turn_user_id = v_uid THEN 'roll' ELSE turn_phase END,
          consecutive_sixes = CASE WHEN current_turn_user_id = v_uid THEN 0 ELSE consecutive_sixes END,
          last_event = jsonb_build_object(
            'type', 'leave',
            'actor_color', v_leaving.color,
            'actor_name', v_leaving.nickname,
            'message', format('%s left the game.', v_leaving.nickname),
            'timestamp', now()
          ),
          version = version + 1,
          updated_at = now()
      WHERE room_id = p_room_id;
    END IF;
    RETURN jsonb_build_object('status', 'left_playing');
  END IF;

  RETURN jsonb_build_object('status', 'left_finished');
END;
$$;

CREATE OR REPLACE FUNCTION public.request_rematch(p_room_id uuid)
RETURNS public.game_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.game_rooms;
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room FROM public.game_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.room_players WHERE room_id = p_room_id AND user_id = v_uid) THEN
    RAISE EXCEPTION 'not_in_room';
  END IF;

  SELECT count(*) INTO v_count FROM public.room_players WHERE room_id = p_room_id;
  IF v_count < 2 THEN
    RAISE EXCEPTION 'min_players_required';
  END IF;

  UPDATE public.game_rooms
  SET status = 'waiting',
      winner_id = NULL,
      host_id = CASE WHEN EXISTS (SELECT 1 FROM public.room_players WHERE room_id = p_room_id AND user_id = v_room.host_id)
                     THEN v_room.host_id ELSE v_uid END,
      updated_at = now(),
      expires_at = now() + interval '4 hours'
  WHERE id = p_room_id
  RETURNING * INTO v_room;

  DELETE FROM public.game_states WHERE room_id = p_room_id;

  RETURN v_room;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_player_history(p_limit integer DEFAULT 15)
RETURNS TABLE (
  room_id uuid,
  room_code text,
  mode text,
  player_color text,
  won boolean,
  winner_nickname text,
  winner_color text,
  player_count bigint,
  finished_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    gr.id AS room_id,
    gr.code AS room_code,
    gr.mode,
    rp.color AS player_color,
    (gr.winner_id = auth.uid()) AS won,
    COALESCE(wp.nickname, 'Unknown') AS winner_nickname,
    wrp.color AS winner_color,
    (SELECT count(*) FROM public.room_players rp2 WHERE rp2.room_id = gr.id) AS player_count,
    gr.updated_at AS finished_at
  FROM public.game_rooms gr
  JOIN public.room_players rp ON rp.room_id = gr.id AND rp.user_id = auth.uid()
  LEFT JOIN public.profiles wp ON wp.id = gr.winner_id
  LEFT JOIN public.room_players wrp ON wrp.room_id = gr.id AND wrp.user_id = gr.winner_id
  WHERE gr.status = 'finished'
  ORDER BY gr.updated_at DESC
  LIMIT LEAST(50, GREATEST(1, COALESCE(p_limit, 15)));
$$;

-- ----------------------------------------------------------------------------
-- 5. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'game_rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_rooms;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'room_players'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.room_players;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'game_states'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_states;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'game_moves'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.game_moves;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 6. AUTO-PROVISION GUEST PROFILE TRIGGER & STRICT RPC PERMISSIONS
-- ----------------------------------------------------------------------------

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

-- Explicit least-privilege table grants required before RLS policies are evaluated
GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT SELECT ON public.game_rooms TO authenticated;
GRANT SELECT ON public.room_players TO authenticated;
GRANT SELECT ON public.game_states TO authenticated;
GRANT SELECT ON public.game_moves TO authenticated;

-- Lock down internal helper functions so clients cannot call them directly
REVOKE ALL ON FUNCTION public.ludo_random_dice() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ludo_generate_room_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.ludo_next_player(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

-- Allow only authenticated users (including Supabase Anonymous Auth guests) to invoke gameplay RPCs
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

