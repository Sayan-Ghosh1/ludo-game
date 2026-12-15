import {
  GameRoom,
  MatchHistoryItem,
  PlayerColor,
  PlayerProfile,
  RoomMode,
  RoomPlayer,
} from '../types/ludo';
import { normalizeRoomCode } from '../utils/format';
import { supabase } from './supabase';

export async function upsertProfile(
  nickname: string,
  avatarColor: PlayerColor = 'red'
): Promise<PlayerProfile> {
  const { data, error } = await supabase.rpc('upsert_profile', {
    p_nickname: nickname.trim().slice(0, 24),
    p_avatar_color: avatarColor,
  });
  if (error) throw error;
  return data as PlayerProfile;
}

export async function fetchProfile(userId: string): Promise<PlayerProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw error;
  return (data as PlayerProfile) ?? null;
}

export async function createRoom(params: {
  mode: RoomMode;
  maxPlayers: number;
  color: PlayerColor;
  nickname: string;
}): Promise<GameRoom> {
  const { data, error } = await supabase.rpc('create_room', {
    p_mode: params.mode,
    p_max_players: params.maxPlayers,
    p_color: params.color,
    p_nickname: params.nickname,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function joinRoomByCode(code: string, nickname: string): Promise<GameRoom> {
  const clean = normalizeRoomCode(code);
  if (clean.length !== 6) {
    throw new Error('room_not_found');
  }
  const { data, error } = await supabase.rpc('join_room_by_code', {
    p_code: clean,
    p_nickname: nickname,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function findOrCreatePublicRoom(
  nickname: string,
  maxPlayers = 4
): Promise<GameRoom> {
  const { data, error } = await supabase.rpc('find_or_create_public_room', {
    p_nickname: nickname,
    p_max_players: maxPlayers,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function fetchOpenPublicRooms(): Promise<Array<GameRoom & { player_count: number }>> {
  const { data: rooms, error } = await supabase
    .from('game_rooms')
    .select('*')
    .eq('mode', 'public')
    .eq('status', 'waiting')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(12);

  if (error) throw error;
  if (!rooms || rooms.length === 0) return [];

  const roomIds = rooms.map((r) => r.id);
  const { data: players, error: pErr } = await supabase
    .from('room_players')
    .select('room_id')
    .in('room_id', roomIds);

  if (pErr) throw pErr;

  const counts = new Map<string, number>();
  for (const p of players ?? []) {
    counts.set(p.room_id, (counts.get(p.room_id) ?? 0) + 1);
  }

  return (rooms as GameRoom[])
    .map((r) => ({ ...r, player_count: counts.get(r.id) ?? 0 }))
    .filter((r) => r.player_count > 0 && r.player_count < r.max_players);
}

export async function fetchRoomByCode(code: string): Promise<{
  room: GameRoom;
  players: RoomPlayer[];
} | null> {
  const clean = normalizeRoomCode(code);
  const { data: room, error } = await supabase
    .from('game_rooms')
    .select('*')
    .eq('code', clean)
    .maybeSingle();

  if (error) throw error;
  if (!room) return null;

  const { data: players, error: pErr } = await supabase
    .from('room_players')
    .select('*')
    .eq('room_id', room.id)
    .order('seat_order', { ascending: true });

  if (pErr) throw pErr;

  return {
    room: room as GameRoom,
    players: (players ?? []) as RoomPlayer[],
  };
}

export async function selectPlayerColor(
  roomId: string,
  color: PlayerColor
): Promise<RoomPlayer> {
  const { data, error } = await supabase.rpc('select_player_color', {
    p_room_id: roomId,
    p_color: color,
  });
  if (error) throw error;
  return data as RoomPlayer;
}

export async function leaveRoom(roomId: string): Promise<void> {
  const { error } = await supabase.rpc('leave_room', {
    p_room_id: roomId,
  });
  if (error) throw error;
}

export async function requestRematch(roomId: string): Promise<GameRoom> {
  const { data, error } = await supabase.rpc('request_rematch', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data as GameRoom;
}

export async function fetchPlayerHistory(limit = 15): Promise<MatchHistoryItem[]> {
  const { data, error } = await supabase.rpc('get_player_history', {
    p_limit: limit,
  });
  if (error) throw error;
  return (data ?? []) as MatchHistoryItem[];
}
