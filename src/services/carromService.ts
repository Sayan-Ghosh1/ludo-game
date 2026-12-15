import {
  CarromCoin,
  CarromGameState,
  CarromPlayer,
  CarromRoom,
  StrikerColor,
} from '../types/carrom';
import { normalizeRoomCode } from '../utils/format';
import { supabase } from './supabase';

export async function createCarromRoom(params: {
  mode?: 'private' | 'public';
  strikerColor: StrikerColor;
  nickname: string;
}): Promise<CarromRoom> {
  const { data, error } = await supabase.rpc('carrom_create_room', {
    p_mode: params.mode ?? 'private',
    p_striker_color: params.strikerColor,
    p_nickname: params.nickname,
  });
  if (error) throw error;
  return data as CarromRoom;
}

export async function joinCarromRoomByCode(
  code: string,
  nickname: string
): Promise<CarromRoom> {
  const clean = normalizeRoomCode(code);
  if (clean.length !== 6) {
    throw new Error('room_not_found');
  }
  const { data, error } = await supabase.rpc('carrom_join_room_by_code', {
    p_code: clean,
    p_nickname: nickname,
  });
  if (error) throw error;
  return data as CarromRoom;
}

export async function fetchCarromRoomByCode(code: string): Promise<{
  room: CarromRoom;
  players: CarromPlayer[];
  gameState: CarromGameState | null;
} | null> {
  const clean = normalizeRoomCode(code);
  if (clean.length !== 6) return null;

  const { data: room, error } = await supabase
    .from('carrom_rooms')
    .select('*')
    .eq('code', clean)
    .maybeSingle();

  if (error) throw error;
  if (!room) return null;

  const [{ data: players, error: pErr }, { data: state, error: sErr }] = await Promise.all([
    supabase
      .from('carrom_players')
      .select('*')
      .eq('room_id', room.id)
      .order('seat_order', { ascending: true }),
    supabase
      .from('carrom_game_states')
      .select('*')
      .eq('room_id', room.id)
      .maybeSingle(),
  ]);

  if (pErr) throw pErr;
  // Game state read may be blocked by RLS if user hasn't joined yet — treat as null gracefully
  const gameState = sErr ? null : ((state as CarromGameState) ?? null);

  return {
    room: room as CarromRoom,
    players: (players ?? []) as CarromPlayer[],
    gameState,
  };
}

export async function selectCarromStrikerColor(
  roomId: string,
  strikerColor: StrikerColor
): Promise<CarromPlayer> {
  const { data, error } = await supabase.rpc('carrom_select_striker_color', {
    p_room_id: roomId,
    p_striker_color: strikerColor,
  });
  if (error) throw error;
  return data as CarromPlayer;
}

export async function startCarromGame(roomId: string): Promise<CarromGameState> {
  const { data, error } = await supabase.rpc('carrom_start_game', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data as CarromGameState;
}

export async function submitCarromShot(params: {
  roomId: string;
  expectedVersion: number;
  strikerX: number;
  vx: number;
  vy: number;
  finalCoins: CarromCoin[];
  strikerPocketed: boolean;
}): Promise<CarromGameState> {
  const serializedCoins = params.finalCoins.map((c) => ({
    id: c.id,
    type: c.type,
    x: Number(c.x.toFixed(2)),
    y: Number(c.y.toFixed(2)),
    pocketed: Boolean(c.pocketed),
  }));

  const { data, error } = await supabase.rpc('carrom_submit_shot', {
    p_room_id: params.roomId,
    p_expected_version: params.expectedVersion,
    p_striker_x: Number(params.strikerX.toFixed(2)),
    p_vx: Number(params.vx.toFixed(2)),
    p_vy: Number(params.vy.toFixed(2)),
    p_final_coins: serializedCoins,
    p_striker_pocketed: params.strikerPocketed,
  });
  if (error) throw error;
  return data as CarromGameState;
}

export async function leaveCarromRoom(roomId: string): Promise<void> {
  const { error } = await supabase.rpc('carrom_leave_room', {
    p_room_id: roomId,
  });
  if (error) throw error;
}

export async function requestCarromRematch(roomId: string): Promise<CarromRoom> {
  const { data, error } = await supabase.rpc('carrom_request_rematch', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data as CarromRoom;
}
