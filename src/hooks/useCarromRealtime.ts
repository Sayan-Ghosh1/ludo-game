import { useCallback, useEffect, useRef, useState } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import {
  CarromBroadcastShot,
  CarromBroadcastStriker,
  CarromGameState,
  CarromPlayer,
  CarromPresenceUser,
  CarromRoom,
} from '../types/carrom';
import { ConnectionState } from '../types/ludo';
import { supabase } from '../services/supabase';
import { fetchCarromRoomByCode } from '../services/carromService';
import { mapSupabaseError } from '../utils/errorMessages';

interface UseCarromRealtimeOptions {
  roomCode: string;
  userId: string | null;
  nickname: string;
  onRemoteShot?: (shot: CarromBroadcastShot) => void;
  onRemoteStrikerMove?: (move: CarromBroadcastStriker) => void;
}

export function useCarromRealtime({
  roomCode,
  userId,
  nickname,
  onRemoteShot,
  onRemoteStrikerMove,
}: UseCarromRealtimeOptions) {
  const [room, setRoom] = useState<CarromRoom | null>(null);
  const [players, setPlayers] = useState<CarromPlayer[]>([]);
  const [gameState, setGameState] = useState<CarromGameState | null>(null);
  const [presenceUsers, setPresenceUsers] = useState<Record<string, CarromPresenceUser>>({});
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const onRemoteShotRef = useRef(onRemoteShot);
  const onRemoteStrikerRef = useRef(onRemoteStrikerMove);
  const lastStrikerEmitRef = useRef(0);

  useEffect(() => {
    onRemoteShotRef.current = onRemoteShot;
    onRemoteStrikerRef.current = onRemoteStrikerMove;
  }, [onRemoteShot, onRemoteStrikerMove]);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchCarromRoomByCode(roomCode);
      if (!data) {
        setError('This Carrom room could not be found or has expired.');
        setRoom(null);
        setPlayers([]);
        setGameState(null);
        return;
      }
      setRoom(data.room);
      setPlayers(data.players);
      setGameState((prev) => {
        if (!data.gameState) return null;
        if (prev && prev.version > data.gameState.version) return prev;
        return data.gameState;
      });
      setError(null);
    } catch (err) {
      setError(mapSupabaseError(err).message);
    } finally {
      setLoading(false);
    }
  }, [roomCode]);

  useEffect(() => {
    setLoading(true);
    refresh();
  }, [refresh]);

  // Subscribe to Realtime DB changes, Presence, and Broadcast events
  useEffect(() => {
    if (!room?.id) return;

    const roomId = room.id;
    const channel = supabase.channel(`carrom-room-${roomId}`, {
      config: {
        presence: { key: userId || `guest-${Math.random().toString(36).slice(2, 8)}` },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'carrom_rooms', filter: `id=eq.${roomId}` },
        (payload) => {
          if (payload.new && typeof payload.new === 'object') {
            setRoom(payload.new as CarromRoom);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'carrom_players', filter: `room_id=eq.${roomId}` },
        () => {
          refresh();
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'carrom_game_states', filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setGameState(null);
          } else if (payload.new && typeof payload.new === 'object') {
            const incoming = payload.new as CarromGameState;
            setGameState((prev) => {
              if (prev && prev.version > incoming.version) return prev;
              return incoming;
            });
          }
        }
      )
      .on('broadcast', { event: 'shot:fire' }, ({ payload }) => {
        if (payload && typeof payload === 'object') {
          onRemoteShotRef.current?.(payload as CarromBroadcastShot);
        }
      })
      .on('broadcast', { event: 'striker:move' }, ({ payload }) => {
        if (payload && typeof payload === 'object') {
          onRemoteStrikerRef.current?.(payload as CarromBroadcastStriker);
        }
      })
      .on('presence', { event: 'sync' }, () => {
        const raw = channel.presenceState<CarromPresenceUser>();
        const map: Record<string, CarromPresenceUser> = {};
        for (const entries of Object.values(raw)) {
          for (const entry of entries) {
            if (entry.user_id) {
              map[entry.user_id] = entry;
            }
          }
        }
        setPresenceUsers(map);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('connected');
          if (userId) {
            const me = players.find((p) => p.user_id === userId);
            await channel.track({
              user_id: userId,
              nickname: nickname || 'Player',
              side: me?.side,
              online_at: new Date().toISOString(),
            });
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          setConnectionState('reconnecting');
        } else if (status === 'CLOSED') {
          setConnectionState('disconnected');
        }
      });

    // Re-sync cleanly when tab regains visibility after mobile sleep/backgrounding
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        refresh();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [room?.id, userId, nickname, refresh]);

  const broadcastStrikerMove = useCallback((payload: CarromBroadcastStriker) => {
    const now = performance.now();
    if (now - lastStrikerEmitRef.current < 75) return;
    lastStrikerEmitRef.current = now;

    channelRef.current?.send({
      type: 'broadcast',
      event: 'striker:move',
      payload,
    });
  }, []);

  const broadcastShot = useCallback((payload: CarromBroadcastShot) => {
    channelRef.current?.send({
      type: 'broadcast',
      event: 'shot:fire',
      payload,
    });
  }, []);

  return {
    room,
    players,
    gameState,
    setGameState,
    presenceUsers,
    connectionState,
    loading,
    error,
    refresh,
    broadcastStrikerMove,
    broadcastShot,
  };
}
