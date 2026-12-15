-- ============================================================================
-- LudoCrown — Migration 004: Online Multiplayer Carrom Schema, RLS & RPCs
-- Completely separate from existing Ludo tables (zero modifications to Ludo).
-- Run this script in your Supabase Dashboard -> SQL Editor.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ----------------------------------------------------------------------------
-- 1. CARROM TABLES
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.carrom_rooms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE CHECK (char_length(code) = 6),
  host_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode text NOT NULL DEFAULT 'private' CHECK (mode IN ('private', 'public')),
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'playing', 'finished', 'abandoned')),
  winner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '4 hours')
);

CREATE TABLE IF NOT EXISTS public.carrom_players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.carrom_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  nickname text NOT NULL CHECK (char_length(trim(nickname)) BETWEEN 1 AND 24),
  side text NOT NULL CHECK (side IN ('white', 'black')),
  striker_color text NOT NULL DEFAULT 'ivory' CHECK (striker_color IN ('ivory', 'obsidian', 'gold', 'crimson')),
  seat_order integer NOT NULL CHECK (seat_order BETWEEN 0 AND 1),
  is_connected boolean NOT NULL DEFAULT true,
  is_ready boolean NOT NULL DEFAULT true,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (room_id, user_id),
  UNIQUE (room_id, side)
);

CREATE TABLE IF NOT EXISTS public.carrom_game_states (
  room_id uuid PRIMARY KEY REFERENCES public.carrom_rooms(id) ON DELETE CASCADE,
  current_turn_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  current_turn_side text NOT NULL CHECK (current_turn_side IN ('white', 'black')),
  turn_phase text NOT NULL DEFAULT 'aim' CHECK (turn_phase IN ('aim', 'finished')),
  coins jsonb NOT NULL,
  striker_x double precision NOT NULL DEFAULT 400,
  scores jsonb NOT NULL DEFAULT '{"white":0,"black":0}'::jsonb,
  remaining jsonb NOT NULL DEFAULT '{"white":9,"black":9}'::jsonb,
  queen_status text NOT NULL DEFAULT 'on_board' CHECK (
    queen_status IN ('on_board', 'pending_white', 'pending_black', 'covered_white', 'covered_black')
  ),
  fouls jsonb NOT NULL DEFAULT '{"white":0,"black":0}'::jsonb,
  shot_count integer NOT NULL DEFAULT 0 CHECK (shot_count >= 0),
  last_shot jsonb,
  last_event jsonb,
  version integer NOT NULL DEFAULT 1,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.carrom_moves (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id uuid NOT NULL REFERENCES public.carrom_rooms(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  side text NOT NULL CHECK (side IN ('white', 'black')),
  move_type text NOT NULL CHECK (
    move_type IN ('start', 'shot', 'pocket', 'queen_pocket', 'queen_cover', 'foul', 'win', 'leave')
  ),
  shot_params jsonb,
  outcome jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_carrom_rooms_code ON public.carrom_rooms (code);
CREATE INDEX IF NOT EXISTS idx_carrom_rooms_public_waiting
  ON public.carrom_rooms (mode, status, expires_at)
  WHERE mode = 'public' AND status = 'waiting';
CREATE INDEX IF NOT EXISTS idx_carrom_players_room ON public.carrom_players (room_id, seat_order);
CREATE INDEX IF NOT EXISTS idx_carrom_players_user ON public.carrom_players (user_id);
CREATE INDEX IF NOT EXISTS idx_carrom_moves_room_created ON public.carrom_moves (room_id, created_at DESC);

-- Full replica identity for reliable Realtime UPDATE/DELETE payloads
ALTER TABLE public.carrom_rooms REPLICA IDENTITY FULL;
ALTER TABLE public.carrom_players REPLICA IDENTITY FULL;
ALTER TABLE public.carrom_game_states REPLICA IDENTITY FULL;

-- ----------------------------------------------------------------------------
-- 2. ROW LEVEL SECURITY (RLS)
-- ----------------------------------------------------------------------------

ALTER TABLE public.carrom_rooms ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrom_players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrom_game_states ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrom_moves ENABLE ROW LEVEL SECURITY;

-- Rooms & players: authenticated users may read (needed for join-by-code & lobby)
-- All writes are strictly gated through validated SECURITY DEFINER RPC functions.
DROP POLICY IF EXISTS "carrom_rooms_select_authenticated" ON public.carrom_rooms;
CREATE POLICY "carrom_rooms_select_authenticated"
  ON public.carrom_rooms FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "carrom_players_select_authenticated" ON public.carrom_players;
CREATE POLICY "carrom_players_select_authenticated"
  ON public.carrom_players FOR SELECT
  TO authenticated
  USING (true);

-- Game states: only members of the Carrom room may read authoritative state
DROP POLICY IF EXISTS "carrom_game_states_select_members" ON public.carrom_game_states;
CREATE POLICY "carrom_game_states_select_members"
  ON public.carrom_game_states FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.carrom_players cp
      WHERE cp.room_id = carrom_game_states.room_id
        AND cp.user_id = auth.uid()
    )
  );

-- Moves log: only members of the Carrom room may read
DROP POLICY IF EXISTS "carrom_moves_select_members" ON public.carrom_moves;
CREATE POLICY "carrom_moves_select_members"
  ON public.carrom_moves FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.carrom_players cp
      WHERE cp.room_id = carrom_moves.room_id
        AND cp.user_id = auth.uid()
    )
  );

-- ----------------------------------------------------------------------------
-- 3. INTERNAL CARROM HELPER FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.carrom_generate_room_code()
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
    EXIT WHEN NOT EXISTS (SELECT 1 FROM public.carrom_rooms WHERE code = v_code)
          AND NOT EXISTS (SELECT 1 FROM public.game_rooms WHERE code = v_code);
  END LOOP;
  RETURN v_code;
END;
$$;

-- Canonical 19-coin concentric hexagonal Carrom rack on an 800x800 board (center 400, 400)
-- Matches src/lib/carrom/constants.ts createInitialCoins() exactly.
CREATE OR REPLACE FUNCTION public.carrom_initial_coins()
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_cx double precision := 400.0;
  v_cy double precision := 400.0;
  v_r1 double precision := 33.6; -- 2 * coinRadius (16.5) + 0.6 gap
  v_r2 double precision := 67.2;
  v_coins jsonb := '[]'::jsonb;
  v_w_idx integer := 0;
  v_b_idx integer := 0;
  v_i integer;
  v_angle double precision;
  v_x double precision;
  v_y double precision;
  v_type text;
  v_id text;
  v_r double precision;
BEGIN
  -- Red Queen at center
  v_coins := v_coins || jsonb_build_array(
    jsonb_build_object('id', 'q', 'type', 'queen', 'x', v_cx, 'y', v_cy, 'pocketed', false)
  );

  -- Inner ring: 6 alternating white/black coins
  FOR v_i IN 0..5 LOOP
    v_angle := (v_i * 60.0 - 90.0) * pi() / 180.0;
    v_x := round((v_cx + cos(v_angle) * v_r1)::numeric, 2)::double precision;
    v_y := round((v_cy + sin(v_angle) * v_r1)::numeric, 2)::double precision;
    IF (v_i % 2) = 0 THEN
      v_type := 'white';
      v_id := 'w' || v_w_idx;
      v_w_idx := v_w_idx + 1;
    ELSE
      v_type := 'black';
      v_id := 'b' || v_b_idx;
      v_b_idx := v_b_idx + 1;
    END IF;
    v_coins := v_coins || jsonb_build_array(
      jsonb_build_object('id', v_id, 'type', v_type, 'x', v_x, 'y', v_y, 'pocketed', false)
    );
  END LOOP;

  -- Outer ring: 12 coins in hexagonal arrangement (traditional Y-formation of whites)
  FOR v_i IN 0..11 LOOP
    v_angle := (v_i * 30.0 - 90.0) * pi() / 180.0;
    IF (v_i % 2) = 0 THEN
      v_r := v_r2;
      v_type := 'white';
      v_id := 'w' || v_w_idx;
      v_w_idx := v_w_idx + 1;
    ELSE
      v_r := v_r1 * sqrt(3.0);
      v_type := 'black';
      v_id := 'b' || v_b_idx;
      v_b_idx := v_b_idx + 1;
    END IF;
    v_x := round((v_cx + cos(v_angle) * v_r)::numeric, 2)::double precision;
    v_y := round((v_cy + sin(v_angle) * v_r)::numeric, 2)::double precision;
    v_coins := v_coins || jsonb_build_array(
      jsonb_build_object('id', v_id, 'type', v_type, 'x', v_x, 'y', v_y, 'pocketed', false)
    );
  END LOOP;

  RETURN v_coins;
END;
$$;

-- Find a non-overlapping center return spot for a returned Queen or foul penalty coin
CREATE OR REPLACE FUNCTION public.carrom_find_return_spot(p_coins jsonb)
RETURNS jsonb
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_candidates double precision[][] := ARRAY[
    ARRAY[400.0, 400.0],
    ARRAY[400.0, 362.0],
    ARRAY[400.0, 438.0],
    ARRAY[362.0, 400.0],
    ARRAY[438.0, 400.0],
    ARRAY[370.0, 370.0],
    ARRAY[430.0, 370.0],
    ARRAY[370.0, 430.0],
    ARRAY[430.0, 430.0],
    ARRAY[400.0, 326.0],
    ARRAY[400.0, 474.0],
    ARRAY[326.0, 400.0],
    ARRAY[474.0, 400.0]
  ];
  v_idx integer;
  v_cx double precision;
  v_cy double precision;
  v_elem jsonb;
  v_clear boolean;
  v_dx double precision;
  v_dy double precision;
BEGIN
  FOR v_idx IN 1..array_length(v_candidates, 1) LOOP
    v_cx := v_candidates[v_idx][1];
    v_cy := v_candidates[v_idx][2];
    v_clear := true;

    FOR v_elem IN SELECT * FROM jsonb_array_elements(p_coins) LOOP
      IF NOT COALESCE((v_elem ->> 'pocketed')::boolean, false) THEN
        v_dx := (v_elem ->> 'x')::double precision - v_cx;
        v_dy := (v_elem ->> 'y')::double precision - v_cy;
        IF (v_dx * v_dx + v_dy * v_dy) < (34.0 * 34.0) THEN
          v_clear := false;
          EXIT;
        END IF;
      END IF;
    END LOOP;

    IF v_clear THEN
      RETURN jsonb_build_object('x', v_cx, 'y', v_cy);
    END IF;
  END LOOP;

  RETURN jsonb_build_object('x', 400.0, 'y', 400.0);
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. CLIENT-CALLABLE CARROM RPC FUNCTIONS
-- ----------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.carrom_create_room(
  p_mode text DEFAULT 'private',
  p_striker_color text DEFAULT 'ivory',
  p_nickname text DEFAULT NULL
)
RETURNS public.carrom_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_mode text;
  v_striker text;
  v_code text;
  v_room public.carrom_rooms;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  v_mode := CASE WHEN p_mode IN ('private', 'public') THEN p_mode ELSE 'private' END;
  v_striker := CASE WHEN p_striker_color IN ('ivory', 'obsidian', 'gold', 'crimson') THEN p_striker_color ELSE 'ivory' END;

  v_profile := public.upsert_profile(COALESCE(p_nickname, 'Player'), 'red');
  v_code := public.carrom_generate_room_code();

  INSERT INTO public.carrom_rooms (code, host_id, mode, status, expires_at)
  VALUES (v_code, v_uid, v_mode, 'waiting', now() + interval '4 hours')
  RETURNING * INTO v_room;

  INSERT INTO public.carrom_players (room_id, user_id, nickname, side, striker_color, seat_order, is_connected, is_ready)
  VALUES (v_room.id, v_uid, v_profile.nickname, 'white', v_striker, 0, true, true);

  RETURN v_room;
END;
$$;

CREATE OR REPLACE FUNCTION public.carrom_join_room_by_code(
  p_code text,
  p_nickname text DEFAULT NULL
)
RETURNS public.carrom_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles;
  v_room public.carrom_rooms;
  v_existing public.carrom_players;
  v_count integer;
  v_taken_side text;
  v_side text;
  v_default_striker text;
  v_clean_code text := upper(regexp_replace(COALESCE(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room
  FROM public.carrom_rooms
  WHERE code = v_clean_code
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;

  IF v_room.status = 'abandoned' OR (v_room.status = 'waiting' AND v_room.expires_at < now()) THEN
    UPDATE public.carrom_rooms SET status = 'abandoned', updated_at = now() WHERE id = v_room.id;
    RAISE EXCEPTION 'room_not_found';
  END IF;

  -- Seamless reconnection for existing room member
  SELECT * INTO v_existing
  FROM public.carrom_players
  WHERE room_id = v_room.id AND user_id = v_uid;

  IF FOUND THEN
    UPDATE public.carrom_players SET is_connected = true WHERE id = v_existing.id;
    RETURN v_room;
  END IF;

  IF v_room.status = 'finished' THEN
    RAISE EXCEPTION 'game_already_finished';
  END IF;

  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION 'game_already_started';
  END IF;

  SELECT count(*) INTO v_count FROM public.carrom_players WHERE room_id = v_room.id;
  IF v_count >= 2 THEN
    RAISE EXCEPTION 'room_full';
  END IF;

  SELECT side INTO v_taken_side FROM public.carrom_players WHERE room_id = v_room.id LIMIT 1;
  v_side := CASE WHEN v_taken_side = 'white' THEN 'black' ELSE 'white' END;
  v_default_striker := CASE WHEN v_side = 'white' THEN 'ivory' ELSE 'obsidian' END;

  v_profile := public.upsert_profile(COALESCE(p_nickname, 'Player'), 'red');

  INSERT INTO public.carrom_players (room_id, user_id, nickname, side, striker_color, seat_order, is_connected, is_ready)
  VALUES (v_room.id, v_uid, v_profile.nickname, v_side, v_default_striker, CASE WHEN v_side = 'white' THEN 0 ELSE 1 END, true, true);

  UPDATE public.carrom_rooms SET updated_at = now() WHERE id = v_room.id;

  RETURN v_room;
END;
$$;

CREATE OR REPLACE FUNCTION public.carrom_select_striker_color(
  p_room_id uuid,
  p_striker_color text
)
RETURNS public.carrom_players
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.carrom_rooms;
  v_player public.carrom_players;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  IF p_striker_color NOT IN ('ivory', 'obsidian', 'gold', 'crimson') THEN
    RAISE EXCEPTION 'invalid_color';
  END IF;

  SELECT * INTO v_room FROM public.carrom_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;
  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION 'game_already_started';
  END IF;

  UPDATE public.carrom_players
  SET striker_color = p_striker_color
  WHERE room_id = p_room_id AND user_id = v_uid
  RETURNING * INTO v_player;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'not_in_room';
  END IF;

  RETURN v_player;
END;
$$;

CREATE OR REPLACE FUNCTION public.carrom_start_game(p_room_id uuid)
RETURNS public.carrom_game_states
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.carrom_rooms;
  v_count integer;
  v_white public.carrom_players;
  v_state public.carrom_game_states;
  v_coins jsonb;
  v_event jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room FROM public.carrom_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;
  IF v_room.host_id <> v_uid THEN
    RAISE EXCEPTION 'not_host';
  END IF;
  IF v_room.status <> 'waiting' THEN
    RAISE EXCEPTION 'game_already_started';
  END IF;

  SELECT count(*) INTO v_count FROM public.carrom_players WHERE room_id = p_room_id;
  IF v_count < 2 THEN
    RAISE EXCEPTION 'min_players_required';
  END IF;

  SELECT * INTO v_white
  FROM public.carrom_players
  WHERE room_id = p_room_id AND side = 'white'
  LIMIT 1;

  IF NOT FOUND THEN
    SELECT * INTO v_white
    FROM public.carrom_players
    WHERE room_id = p_room_id
    ORDER BY seat_order ASC
    LIMIT 1;
  END IF;

  v_coins := public.carrom_initial_coins();
  v_event := jsonb_build_object(
    'type', 'start',
    'actor_side', v_white.side,
    'actor_name', v_white.nickname,
    'message', format('Match started! %s (White) breaks first.', v_white.nickname),
    'timestamp', now()
  );

  INSERT INTO public.carrom_game_states (
    room_id, current_turn_user_id, current_turn_side, turn_phase,
    coins, striker_x, scores, remaining, queen_status, fouls,
    shot_count, last_shot, last_event, version, updated_at
  )
  VALUES (
    p_room_id, v_white.user_id, v_white.side, 'aim',
    v_coins, 400.0, '{"white":0,"black":0}'::jsonb, '{"white":9,"black":9}'::jsonb,
    'on_board', '{"white":0,"black":0}'::jsonb,
    0, NULL, v_event, 1, now()
  )
  ON CONFLICT (room_id) DO UPDATE SET
    current_turn_user_id = EXCLUDED.current_turn_user_id,
    current_turn_side = EXCLUDED.current_turn_side,
    turn_phase = 'aim',
    coins = EXCLUDED.coins,
    striker_x = 400.0,
    scores = '{"white":0,"black":0}'::jsonb,
    remaining = '{"white":9,"black":9}'::jsonb,
    queen_status = 'on_board',
    fouls = '{"white":0,"black":0}'::jsonb,
    shot_count = 0,
    last_shot = NULL,
    last_event = EXCLUDED.last_event,
    version = carrom_game_states.version + 1,
    updated_at = now()
  RETURNING * INTO v_state;

  UPDATE public.carrom_rooms
  SET status = 'playing',
      winner_id = NULL,
      updated_at = now(),
      expires_at = now() + interval '4 hours'
  WHERE id = p_room_id;

  INSERT INTO public.carrom_moves (room_id, user_id, side, move_type)
  VALUES (p_room_id, v_white.user_id, v_white.side, 'start');

  RETURN v_state;
END;
$$;

-- Authoritative server-validated shot submission.
-- Never trusts client-submitted scores, Queen status, turns, or winner!
CREATE OR REPLACE FUNCTION public.carrom_submit_shot(
  p_room_id uuid,
  p_expected_version integer,
  p_striker_x double precision,
  p_vx double precision,
  p_vy double precision,
  p_final_coins jsonb,
  p_striker_pocketed boolean DEFAULT false
)
RETURNS public.carrom_game_states
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.carrom_rooms;
  v_state public.carrom_game_states;
  v_shooter public.carrom_players;
  v_opponent public.carrom_players;
  v_speed double precision;
  v_prev_map jsonb := '{}'::jsonb;
  v_sanitized jsonb := '[]'::jsonb;
  v_elem jsonb;
  v_prev jsonb;
  v_id text;
  v_type text;
  v_x double precision;
  v_y double precision;
  v_pocketed boolean;
  v_prev_pocketed boolean;
  v_new_white integer := 0;
  v_new_black integer := 0;
  v_new_queen boolean := false;
  v_own_new integer := 0;
  v_opp_new integer := 0;
  v_own_side text;
  v_opp_side text;
  v_queen_status text;
  v_fouls_white integer;
  v_fouls_black integer;
  v_foul boolean := COALESCE(p_striker_pocketed, false);
  v_return_coin_id text := NULL;
  v_return_queen boolean := false;
  v_spot jsonb;
  v_updated_coins jsonb;
  v_rem_white integer := 0;
  v_rem_black integer := 0;
  v_score_white integer := 0;
  v_score_black integer := 0;
  v_keep_turn boolean := false;
  v_winner_side text := NULL;
  v_winner_player public.carrom_players;
  v_next_player public.carrom_players;
  v_event_type text := 'shot';
  v_message text;
  v_event jsonb;
  v_shot_record jsonb;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  -- Lock room and state atomically to prevent simultaneous shots
  SELECT * INTO v_room FROM public.carrom_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;
  IF v_room.status = 'finished' THEN
    RAISE EXCEPTION 'game_already_finished';
  END IF;
  IF v_room.status <> 'playing' THEN
    RAISE EXCEPTION 'game_not_playing';
  END IF;

  SELECT * INTO v_state FROM public.carrom_game_states WHERE room_id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'state_not_found';
  END IF;

  IF v_state.current_turn_user_id <> v_uid THEN
    RAISE EXCEPTION 'not_your_turn';
  END IF;

  IF v_state.turn_phase <> 'aim' THEN
    RAISE EXCEPTION 'invalid_phase';
  END IF;

  IF p_expected_version IS NOT NULL AND v_state.version <> p_expected_version THEN
    RAISE EXCEPTION 'stale_state';
  END IF;

  -- Validate shot kinematics
  IF p_striker_x IS NULL OR p_vx IS NULL OR p_vy IS NULL THEN
    RAISE EXCEPTION 'invalid_shot';
  END IF;
  v_speed := sqrt(p_vx * p_vx + p_vy * p_vy);
  IF p_striker_x < 120.0 OR p_striker_x > 680.0 OR v_speed < 20.0 OR v_speed > 2800.0 THEN
    RAISE EXCEPTION 'invalid_shot';
  END IF;

  IF p_final_coins IS NULL OR jsonb_typeof(p_final_coins) <> 'array' OR jsonb_array_length(p_final_coins) <> 19 THEN
    RAISE EXCEPTION 'invalid_board_state';
  END IF;

  SELECT * INTO v_shooter FROM public.carrom_players WHERE room_id = p_room_id AND user_id = v_uid;
  SELECT * INTO v_opponent FROM public.carrom_players WHERE room_id = p_room_id AND user_id <> v_uid LIMIT 1;
  IF v_shooter.id IS NULL OR v_opponent.id IS NULL THEN
    RAISE EXCEPTION 'not_in_room';
  END IF;

  v_own_side := v_shooter.side;
  v_opp_side := v_opponent.side;
  v_queen_status := v_state.queen_status;
  v_fouls_white := COALESCE((v_state.fouls ->> 'white')::integer, 0);
  v_fouls_black := COALESCE((v_state.fouls ->> 'black')::integer, 0);

  -- Index previous coins by id
  FOR v_elem IN SELECT * FROM jsonb_array_elements(v_state.coins) LOOP
    v_prev_map := jsonb_set(v_prev_map, ARRAY[v_elem ->> 'id'], v_elem);
  END LOOP;

  -- Sanitize submitted coin positions against previous authoritative coins
  FOR v_elem IN SELECT * FROM jsonb_array_elements(p_final_coins) LOOP
    v_id := v_elem ->> 'id';
    v_prev := v_prev_map -> v_id;
    IF v_prev IS NULL THEN
      RAISE EXCEPTION 'invalid_board_state';
    END IF;

    v_type := v_prev ->> 'type';
    v_prev_pocketed := COALESCE((v_prev ->> 'pocketed')::boolean, false);
    -- Never allow a client to un-pocket an already-pocketed coin
    v_pocketed := v_prev_pocketed OR COALESCE((v_elem ->> 'pocketed')::boolean, false);

    v_x := LEAST(756.0, GREATEST(44.0, COALESCE((v_elem ->> 'x')::double precision, 400.0)));
    v_y := LEAST(756.0, GREATEST(44.0, COALESCE((v_elem ->> 'y')::double precision, 400.0)));

    IF v_pocketed AND NOT v_prev_pocketed THEN
      IF v_type = 'white' THEN
        v_new_white := v_new_white + 1;
      ELSIF v_type = 'black' THEN
        v_new_black := v_new_black + 1;
      ELSIF v_type = 'queen' THEN
        v_new_queen := true;
      END IF;
    END IF;

    v_sanitized := v_sanitized || jsonb_build_array(
      jsonb_build_object(
        'id', v_id,
        'type', v_type,
        'x', round(v_x::numeric, 2)::double precision,
        'y', round(v_y::numeric, 2)::double precision,
        'pocketed', v_pocketed
      )
    );
  END LOOP;

  IF v_own_side = 'white' THEN
    v_own_new := v_new_white;
    v_opp_new := v_new_black;
  ELSE
    v_own_new := v_new_black;
    v_opp_new := v_new_white;
  END IF;

  -- Authoritative Carrom Rules Engine
  -- 1. Handle Striker Foul
  IF v_foul THEN
    IF v_own_side = 'white' THEN
      v_fouls_white := v_fouls_white + 1;
    ELSE
      v_fouls_black := v_fouls_black + 1;
    END IF;

    -- If Queen was pending or pocketed on this foul shot, Queen returns to center
    IF v_new_queen OR v_queen_status = ('pending_' || v_own_side) THEN
      v_return_queen := true;
      v_queen_status := 'on_board';
    END IF;

    -- Return one of the shooter's pocketed coins to the board as foul penalty
    SELECT (e ->> 'id') INTO v_return_coin_id
    FROM jsonb_array_elements(v_sanitized) e
    WHERE (e ->> 'type') = v_own_side AND COALESCE((e ->> 'pocketed')::boolean, false) = true
    LIMIT 1;
  ELSE
    -- 2. Handle Queen state machine when no striker foul occurred
    IF v_queen_status = ('pending_' || v_own_side) THEN
      -- Shooter had to cover Queen on THIS shot
      IF v_own_new > 0 THEN
        v_queen_status := 'covered_' || v_own_side;
        v_event_type := 'queen_cover';
      ELSE
        -- Failed to cover -> Queen returns to center
        v_return_queen := true;
        v_queen_status := 'on_board';
      END IF;
    ELSIF v_new_queen THEN
      IF v_own_new > 0 THEN
        -- Pocketed Queen and covered in the same shot!
        v_queen_status := 'covered_' || v_own_side;
        v_event_type := 'queen_cover';
      ELSE
        -- Queen pocketed, must be covered on next shot
        v_queen_status := 'pending_' || v_own_side;
        v_event_type := 'queen_pocket';
      END IF;
    END IF;
  END IF;

  -- Apply Queen return if triggered
  IF v_return_queen THEN
    v_spot := public.carrom_find_return_spot(v_sanitized);
    v_updated_coins := '[]'::jsonb;
    FOR v_elem IN SELECT * FROM jsonb_array_elements(v_sanitized) LOOP
      IF (v_elem ->> 'id') = 'q' THEN
        v_updated_coins := v_updated_coins || jsonb_build_array(
          jsonb_build_object(
            'id', 'q', 'type', 'queen',
            'x', (v_spot ->> 'x')::double precision,
            'y', (v_spot ->> 'y')::double precision,
            'pocketed', false
          )
        );
      ELSE
        v_updated_coins := v_updated_coins || jsonb_build_array(v_elem);
      END IF;
    END LOOP;
    v_sanitized := v_updated_coins;
  END IF;

  -- Apply foul coin return if triggered
  IF v_return_coin_id IS NOT NULL THEN
    v_spot := public.carrom_find_return_spot(v_sanitized);
    v_updated_coins := '[]'::jsonb;
    FOR v_elem IN SELECT * FROM jsonb_array_elements(v_sanitized) LOOP
      IF (v_elem ->> 'id') = v_return_coin_id THEN
        v_updated_coins := v_updated_coins || jsonb_build_array(
          jsonb_build_object(
            'id', v_return_coin_id, 'type', v_own_side,
            'x', (v_spot ->> 'x')::double precision,
            'y', (v_spot ->> 'y')::double precision,
            'pocketed', false
          )
        );
      ELSE
        v_updated_coins := v_updated_coins || jsonb_build_array(v_elem);
      END IF;
    END LOOP;
    v_sanitized := v_updated_coins;
  END IF;

  -- Count remaining coins
  SELECT count(*) INTO v_rem_white
  FROM jsonb_array_elements(v_sanitized) e
  WHERE (e ->> 'type') = 'white' AND NOT COALESCE((e ->> 'pocketed')::boolean, false);

  SELECT count(*) INTO v_rem_black
  FROM jsonb_array_elements(v_sanitized) e
  WHERE (e ->> 'type') = 'black' AND NOT COALESCE((e ->> 'pocketed')::boolean, false);

  -- Traditional Carrom rule: if a side clears all 9 coins while Queen is still on_board,
  -- return 1 of their coins to center so Queen must be resolved before winning.
  IF v_rem_white = 0 AND v_queen_status = 'on_board' THEN
    SELECT (e ->> 'id') INTO v_return_coin_id
    FROM jsonb_array_elements(v_sanitized) e
    WHERE (e ->> 'type') = 'white' AND COALESCE((e ->> 'pocketed')::boolean, false) = true
    LIMIT 1;
    IF v_return_coin_id IS NOT NULL THEN
      v_spot := public.carrom_find_return_spot(v_sanitized);
      v_updated_coins := '[]'::jsonb;
      FOR v_elem IN SELECT * FROM jsonb_array_elements(v_sanitized) LOOP
        IF (v_elem ->> 'id') = v_return_coin_id THEN
          v_updated_coins := v_updated_coins || jsonb_build_array(
            jsonb_build_object('id', v_return_coin_id, 'type', 'white',
              'x', (v_spot ->> 'x')::double precision, 'y', (v_spot ->> 'y')::double precision, 'pocketed', false)
          );
        ELSE
          v_updated_coins := v_updated_coins || jsonb_build_array(v_elem);
        END IF;
      END LOOP;
      v_sanitized := v_updated_coins;
      v_rem_white := 1;
      v_foul := true;
    END IF;
  END IF;

  IF v_rem_black = 0 AND v_queen_status = 'on_board' THEN
    SELECT (e ->> 'id') INTO v_return_coin_id
    FROM jsonb_array_elements(v_sanitized) e
    WHERE (e ->> 'type') = 'black' AND COALESCE((e ->> 'pocketed')::boolean, false) = true
    LIMIT 1;
    IF v_return_coin_id IS NOT NULL THEN
      v_spot := public.carrom_find_return_spot(v_sanitized);
      v_updated_coins := '[]'::jsonb;
      FOR v_elem IN SELECT * FROM jsonb_array_elements(v_sanitized) LOOP
        IF (v_elem ->> 'id') = v_return_coin_id THEN
          v_updated_coins := v_updated_coins || jsonb_build_array(
            jsonb_build_object('id', v_return_coin_id, 'type', 'black',
              'x', (v_spot ->> 'x')::double precision, 'y', (v_spot ->> 'y')::double precision, 'pocketed', false)
          );
        ELSE
          v_updated_coins := v_updated_coins || jsonb_build_array(v_elem);
        END IF;
      END LOOP;
      v_sanitized := v_updated_coins;
      v_rem_black := 1;
      v_foul := true;
    END IF;
  END IF;

  -- Compute authoritative scores: 1 pt per pocketed own coin + 3 bonus pts for covered Queen
  v_score_white := (9 - v_rem_white) + CASE WHEN v_queen_status = 'covered_white' THEN 3 ELSE 0 END;
  v_score_black := (9 - v_rem_black) + CASE WHEN v_queen_status = 'covered_black' THEN 3 ELSE 0 END;

  -- Determine win condition (all 9 coins pocketed and Queen is covered)
  IF v_rem_white = 0 AND v_queen_status IN ('covered_white', 'covered_black') THEN
    v_winner_side := 'white';
  ELSIF v_rem_black = 0 AND v_queen_status IN ('covered_white', 'covered_black') THEN
    v_winner_side := 'black';
  END IF;

  IF v_winner_side IS NOT NULL THEN
    v_event_type := 'win';
    SELECT * INTO v_winner_player
    FROM public.carrom_players
    WHERE room_id = p_room_id AND side = v_winner_side
    LIMIT 1;

    v_next_player := v_winner_player;
    v_message := format('%s cleared all %s coins and won the Carrom match!', v_winner_player.nickname, v_winner_side);

    UPDATE public.carrom_rooms
    SET status = 'finished', winner_id = v_winner_player.user_id, updated_at = now()
    WHERE id = p_room_id;

    UPDATE public.profiles p
    SET games_played = p.games_played + 1,
        games_won = p.games_won + CASE WHEN p.id = v_winner_player.user_id THEN 1 ELSE 0 END,
        updated_at = now()
    FROM public.carrom_players cp
    WHERE cp.room_id = p_room_id AND cp.user_id = p.id;
  ELSE
    -- Turn continuation logic
    v_keep_turn := (NOT v_foul) AND (v_own_new > 0 OR v_new_queen);
    IF v_keep_turn THEN
      v_next_player := v_shooter;
    ELSE
      v_next_player := v_opponent;
    END IF;

    IF v_foul THEN
      v_event_type := 'foul';
      v_message := format('%s committed a striker foul! Turn passes to %s.', v_shooter.nickname, v_opponent.nickname);
    ELSIF v_event_type = 'queen_cover' THEN
      v_message := format('%s covered the Red Queen (+3 pts) and shoots again!', v_shooter.nickname);
    ELSIF v_event_type = 'queen_pocket' THEN
      v_message := format('%s pocketed the Red Queen! Pocket a %s coin next to cover it.', v_shooter.nickname, v_own_side);
    ELSIF v_return_queen THEN
      v_event_type := 'foul';
      v_message := format('%s failed to cover the Queen — it returns to center. %s''s turn.', v_shooter.nickname, v_opponent.nickname);
    ELSIF v_own_new > 0 THEN
      v_event_type := 'pocket';
      v_message := format('%s pocketed %s %s %s and continues!', v_shooter.nickname, v_own_new, v_own_side, CASE WHEN v_own_new = 1 THEN 'coin' ELSE 'coins' END);
    ELSIF v_opp_new > 0 THEN
      v_message := format('%s pocketed an opponent''s coin. %s''s turn.', v_shooter.nickname, v_opponent.nickname);
    ELSE
      v_message := format('%s took a shot. %s''s turn.', v_shooter.nickname, v_opponent.nickname);
    END IF;
  END IF;

  v_shot_record := jsonb_build_object(
    'shooter_id', v_uid,
    'side', v_own_side,
    'striker_x', round(p_striker_x::numeric, 2)::double precision,
    'vx', round(p_vx::numeric, 2)::double precision,
    'vy', round(p_vy::numeric, 2)::double precision,
    'version', v_state.version + 1
  );

  v_event := jsonb_build_object(
    'type', v_event_type,
    'actor_side', v_own_side,
    'actor_name', v_shooter.nickname,
    'message', v_message,
    'timestamp', now()
  );

  UPDATE public.carrom_game_states
  SET current_turn_user_id = v_next_player.user_id,
      current_turn_side = v_next_player.side,
      turn_phase = CASE WHEN v_winner_side IS NOT NULL THEN 'finished' ELSE 'aim' END,
      coins = v_sanitized,
      striker_x = 400.0,
      scores = jsonb_build_object('white', v_score_white, 'black', v_score_black),
      remaining = jsonb_build_object('white', v_rem_white, 'black', v_rem_black),
      queen_status = v_queen_status,
      fouls = jsonb_build_object('white', v_fouls_white, 'black', v_fouls_black),
      shot_count = shot_count + 1,
      last_shot = v_shot_record,
      last_event = v_event,
      version = version + 1,
      updated_at = now()
  WHERE room_id = p_room_id
  RETURNING * INTO v_state;

  INSERT INTO public.carrom_moves (room_id, user_id, side, move_type, shot_params, outcome)
  VALUES (
    p_room_id, v_uid, v_own_side, v_event_type, v_shot_record,
    jsonb_build_object(
      'new_white', v_new_white,
      'new_black', v_new_black,
      'new_queen', v_new_queen,
      'foul', v_foul,
      'queen_status', v_queen_status,
      'scores', v_state.scores
    )
  );

  RETURN v_state;
END;
$$;

CREATE OR REPLACE FUNCTION public.carrom_leave_room(p_room_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.carrom_rooms;
  v_leaving public.carrom_players;
  v_survivor public.carrom_players;
  v_remaining integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room FROM public.carrom_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_found');
  END IF;

  SELECT * INTO v_leaving FROM public.carrom_players WHERE room_id = p_room_id AND user_id = v_uid;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('status', 'not_member');
  END IF;

  IF v_room.status = 'waiting' THEN
    DELETE FROM public.carrom_players WHERE id = v_leaving.id;
    SELECT count(*) INTO v_remaining FROM public.carrom_players WHERE room_id = p_room_id;
    IF v_remaining = 0 THEN
      UPDATE public.carrom_rooms SET status = 'abandoned', updated_at = now() WHERE id = p_room_id;
    ELSIF v_room.host_id = v_uid THEN
      SELECT * INTO v_survivor FROM public.carrom_players WHERE room_id = p_room_id LIMIT 1;
      UPDATE public.carrom_rooms SET host_id = v_survivor.user_id, updated_at = now() WHERE id = p_room_id;
    END IF;
    RETURN jsonb_build_object('status', 'left_waiting');
  END IF;

  IF v_room.status = 'playing' THEN
    DELETE FROM public.carrom_players WHERE id = v_leaving.id;
    SELECT * INTO v_survivor FROM public.carrom_players WHERE room_id = p_room_id LIMIT 1;

    IF v_survivor.id IS NULL THEN
      UPDATE public.carrom_rooms SET status = 'abandoned', updated_at = now() WHERE id = p_room_id;
    ELSE
      UPDATE public.carrom_rooms
      SET status = 'finished', winner_id = v_survivor.user_id, updated_at = now()
      WHERE id = p_room_id;

      UPDATE public.carrom_game_states
      SET current_turn_user_id = v_survivor.user_id,
          current_turn_side = v_survivor.side,
          turn_phase = 'finished',
          last_event = jsonb_build_object(
            'type', 'win',
            'actor_side', v_survivor.side,
            'actor_name', v_survivor.nickname,
            'message', format('%s left the match. %s wins by forfeit!', v_leaving.nickname, v_survivor.nickname),
            'timestamp', now()
          ),
          version = version + 1,
          updated_at = now()
      WHERE room_id = p_room_id;

      UPDATE public.profiles SET games_played = games_played + 1, games_won = games_won + 1, updated_at = now()
      WHERE id = v_survivor.user_id;
      UPDATE public.profiles SET games_played = games_played + 1, updated_at = now()
      WHERE id = v_uid;
    END IF;

    RETURN jsonb_build_object('status', 'left_playing');
  END IF;

  RETURN jsonb_build_object('status', 'left_finished');
END;
$$;

CREATE OR REPLACE FUNCTION public.carrom_request_rematch(p_room_id uuid)
RETURNS public.carrom_rooms
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_room public.carrom_rooms;
  v_count integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'not_authenticated';
  END IF;

  SELECT * INTO v_room FROM public.carrom_rooms WHERE id = p_room_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'room_not_found';
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.carrom_players WHERE room_id = p_room_id AND user_id = v_uid) THEN
    RAISE EXCEPTION 'not_in_room';
  END IF;

  SELECT count(*) INTO v_count FROM public.carrom_players WHERE room_id = p_room_id;
  IF v_count < 2 THEN
    RAISE EXCEPTION 'min_players_required';
  END IF;

  UPDATE public.carrom_rooms
  SET status = 'waiting',
      winner_id = NULL,
      host_id = CASE WHEN EXISTS (SELECT 1 FROM public.carrom_players WHERE room_id = p_room_id AND user_id = v_room.host_id)
                     THEN v_room.host_id ELSE v_uid END,
      updated_at = now(),
      expires_at = now() + interval '4 hours'
  WHERE id = p_room_id
  RETURNING * INTO v_room;

  DELETE FROM public.carrom_game_states WHERE room_id = p_room_id;

  RETURN v_room;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. REALTIME PUBLICATION
-- ----------------------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'carrom_rooms'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.carrom_rooms;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'carrom_players'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.carrom_players;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'carrom_game_states'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.carrom_game_states;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime' AND schemaname = 'public' AND tablename = 'carrom_moves'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.carrom_moves;
  END IF;
END $$;

-- ----------------------------------------------------------------------------
-- 6. LEAST-PRIVILEGE GRANTS & RPC EXECUTION PERMISSIONS
-- ----------------------------------------------------------------------------

GRANT USAGE ON SCHEMA public TO authenticated;
GRANT SELECT ON public.carrom_rooms TO authenticated;
GRANT SELECT ON public.carrom_players TO authenticated;
GRANT SELECT ON public.carrom_game_states TO authenticated;
GRANT SELECT ON public.carrom_moves TO authenticated;

-- Lock down internal helper functions
REVOKE ALL ON FUNCTION public.carrom_generate_room_code() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carrom_initial_coins() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.carrom_find_return_spot(jsonb) FROM PUBLIC, anon, authenticated;

-- Allow only authenticated users (including Anonymous Auth guests) to invoke Carrom RPCs
REVOKE ALL ON FUNCTION public.carrom_create_room(text, text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.carrom_create_room(text, text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.carrom_join_room_by_code(text, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.carrom_join_room_by_code(text, text) TO authenticated;

REVOKE ALL ON FUNCTION public.carrom_select_striker_color(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.carrom_select_striker_color(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.carrom_start_game(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.carrom_start_game(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.carrom_submit_shot(uuid, integer, double precision, double precision, double precision, jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.carrom_submit_shot(uuid, integer, double precision, double precision, double precision, jsonb, boolean) TO authenticated;

REVOKE ALL ON FUNCTION public.carrom_leave_room(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.carrom_leave_room(uuid) TO authenticated;

REVOKE ALL ON FUNCTION public.carrom_request_rematch(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.carrom_request_rematch(uuid) TO authenticated;
