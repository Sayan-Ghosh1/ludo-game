import { GameMoveRecord, GameState } from '../types/ludo';
import { supabase } from './supabase';

export async function startGame(roomId: string): Promise<GameState> {
  const { data, error } = await supabase.rpc('start_game', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data as GameState;
}

export async function rollDiceRpc(roomId: string): Promise<GameState> {
  const { data, error } = await supabase.rpc('roll_dice', {
    p_room_id: roomId,
  });
  if (error) throw error;
  return data as GameState;
}

export async function moveTokenRpc(roomId: string, tokenIndex: number): Promise<GameState> {
  const { data, error } = await supabase.rpc('move_token', {
    p_room_id: roomId,
    p_token_index: tokenIndex,
  });
  if (error) throw error;
  return data as GameState;
}

export async function fetchGameState(roomId: string): Promise<GameState | null> {
  const { data, error } = await supabase
    .from('game_states')
    .select('*')
    .eq('room_id', roomId)
    .maybeSingle();
  if (error) throw error;
  return (data as GameState) ?? null;
}

export async function fetchRecentMoves(roomId: string, limit = 20): Promise<GameMoveRecord[]> {
  const { data, error } = await supabase
    .from('game_moves')
    .select('*')
    .eq('room_id', roomId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) throw error;
  return (data ?? []) as GameMoveRecord[];
}
