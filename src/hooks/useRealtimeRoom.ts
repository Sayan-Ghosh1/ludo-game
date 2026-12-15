import { useCallback, useEffect, useRef, useState } from 'react';
import { RealtimeChannel } from '@supabase/supabase-js';
import {
  ConnectionState,
  GameLastEvent,
  GameRoom,
  GameState,
  PlayerColor,
  PresenceUser,
  RoomPlayer,
} from '../types/ludo';
import { supabase } from '../services/supabase';
import {
  fetchRoomByCode,
  leaveRoom,
  requestRematch,
  selectPlayerColor,
} from '../services/roomService';
import {
  fetchGameState,
  moveTokenRpc,
  rollDiceRpc,
  startGame,
} from '../services/gameService';
import { FriendlyError, mapSupabaseError } from '../utils/errorMessages';

export interface ActivityEntry {
  id: string;
  event: GameLastEvent;
}

export function useRealtimeRoom(
  roomCode: string,
  userId: string | null,
  nickname: string,
  onEventCallback?: (event: GameLastEvent) => void
) {
  const [room, setRoom] = useState<GameRoom | null>(null);
  const [players, setPlayers] = useState<RoomPlayer[]>([]);
  const [gameState, setGameState] = useState<GameState | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());
  const [connectionState, setConnectionState] = useState<ConnectionState>('connecting');
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<FriendlyError | null>(null);
  const [actionBusy, setActionBusy] = useState<boolean>(false);
  const [diceRollingRemote, setDiceRollingRemote] = useState<boolean>(false);
  const [activityLog, setActivityLog] = useState<ActivityEntry[]>([]);

  const channelRef = useRef<RealtimeChannel | null>(null);
  const lastVersionRef = useRef<number>(0);
  const onEventRef = useRef(onEventCallback);
  onEventRef.current = onEventCallback;

  const pushActivity = useCallback((event: GameLastEvent | null) => {
    if (!event) return;
    const key = `${event.timestamp}-${event.type}-${event.actor_color}`;
    setActivityLog((prev) => {
      if (prev.some((item) => item.id === key)) return prev;
      return [{ id: key, event }, ...prev].slice(0, 18);
    });
  }, []);

  const applyAuthoritativeState = useCallback(
    (incoming: GameState | null, notify = true) => {
      if (!incoming) {
        setGameState(null);
        lastVersionRef.current = 0;
        return;
      }
      if (incoming.version < lastVersionRef.current) {
        return;
      }
      const isNewVersion = incoming.version > lastVersionRef.current;
      lastVersionRef.current = incoming.version;
      setGameState(incoming);

      if (incoming.last_event) {
        pushActivity(incoming.last_event);
        if (notify && isNewVersion) {
          onEventRef.current?.(incoming.last_event);
        }
      }
    },
    [pushActivity]
  );

  const reconcile = useCallback(async () => {
    try {
      const fetched = await fetchRoomByCode(roomCode);
      if (!fetched) {
        setError({ message: 'Room not found or has expired.' });
        setRoom(null);
        setLoading(false);
        return null;
      }
      setRoom(fetched.room);
      setPlayers(fetched.players);
      setError(null);

      if (fetched.room.status === 'playing' || fetched.room.status === 'finished') {
        const gs = await fetchGameState(fetched.room.id);
        applyAuthoritativeState(gs, false);
      } else {
        setGameState(null);
        lastVersionRef.current = 0;
      }
      setLoading(false);
      return fetched.room;
    } catch (err) {
      setError(mapSupabaseError(err));
      setLoading(false);
      return null;
    }
  }, [applyAuthoritativeState, roomCode]);

  // Initial load
  useEffect(() => {
    setLoading(true);
    lastVersionRef.current = 0;
    setActivityLog([]);
    reconcile();
  }, [reconcile]);

  // Subscribe to Realtime Postgres Changes + Presence + Broadcast once room.id is known
  useEffect(() => {
    if (!room?.id || !userId) return;

    const roomId = room.id;
    setConnectionState('connecting');

    const channel = supabase.channel(`ludo-room:${roomId}`, {
      config: {
        presence: { key: userId },
        broadcast: { self: false },
      },
    });

    channel
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_rooms', filter: `id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === 'UPDATE' || payload.eventType === 'INSERT') {
            const updatedRoom = payload.new as GameRoom;
            setRoom(updatedRoom);
            if (updatedRoom.status === 'waiting') {
              setGameState(null);
              lastVersionRef.current = 0;
            }
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'room_players', filter: `room_id=eq.${roomId}` },
        async () => {
          const fresh = await fetchRoomByCode(roomCode);
          if (fresh) {
            setRoom(fresh.room);
            setPlayers(fresh.players);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'game_states', filter: `room_id=eq.${roomId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            setGameState(null);
            lastVersionRef.current = 0;
            return;
          }
          const incoming = payload.new as GameState;
          setDiceRollingRemote(false);
          applyAuthoritativeState(incoming, true);
        }
      )
      .on('broadcast', { event: 'dice:rolling' }, () => {
        setDiceRollingRemote(true);
        window.setTimeout(() => setDiceRollingRemote(false), 650);
      })
      .on('presence', { event: 'sync' }, () => {
        const presenceState = channel.presenceState<PresenceUser>();
        const ids = new Set<string>();
        Object.keys(presenceState).forEach((key) => {
          ids.add(key);
          for (const entry of presenceState[key]) {
            if (entry.user_id) ids.add(entry.user_id);
          }
        });
        setOnlineUserIds(ids);
      })
      .subscribe(async (status) => {
        if (status === 'SUBSCRIBED') {
          setConnectionState('connected');
          await channel.track({
            user_id: userId,
            nickname,
            online_at: new Date().toISOString(),
          });
          // Reconcile full authoritative state after reconnect to prevent missed events
          reconcile();
        } else if (status === 'TIMED_OUT' || status === 'CHANNEL_ERROR') {
          setConnectionState('reconnecting');
        } else if (status === 'CLOSED') {
          setConnectionState('disconnected');
        }
      });

    channelRef.current = channel;

    const handleOnline = () => {
      setConnectionState('reconnecting');
      reconcile();
    };
    const handleOffline = () => {
      setConnectionState('disconnected');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [room?.id, roomCode, userId, nickname, applyAuthoritativeState, reconcile]);

  const handleSelectColor = useCallback(
    async (color: PlayerColor) => {
      if (!room?.id || actionBusy) return;
      setActionBusy(true);
      setError(null);
      try {
        await selectPlayerColor(room.id, color);
      } catch (err) {
        setError(mapSupabaseError(err));
      } finally {
        setActionBusy(false);
      }
    },
    [room?.id, actionBusy]
  );

  const handleStartGame = useCallback(async () => {
    if (!room?.id || actionBusy) return;
    setActionBusy(true);
    setError(null);
    try {
      const gs = await startGame(room.id);
      applyAuthoritativeState(gs, true);
    } catch (err) {
      setError(mapSupabaseError(err));
    } finally {
      setActionBusy(false);
    }
  }, [room?.id, actionBusy, applyAuthoritativeState]);

  const handleRollDice = useCallback(async () => {
    if (!room?.id || actionBusy) return;
    setActionBusy(true);
    setError(null);
    setDiceRollingRemote(true);

    try {
      channelRef.current?.send({
        type: 'broadcast',
        event: 'dice:rolling',
        payload: { user_id: userId },
      });

      const [gs] = await Promise.all([
        rollDiceRpc(room.id),
        new Promise((res) => window.setTimeout(res, 420)),
      ]);
      applyAuthoritativeState(gs, true);
    } catch (err) {
      setError(mapSupabaseError(err));
    } finally {
      setDiceRollingRemote(false);
      setActionBusy(false);
    }
  }, [room?.id, actionBusy, userId, applyAuthoritativeState]);

  const handleMoveToken = useCallback(
    async (tokenIndex: number) => {
      if (!room?.id || actionBusy) return;
      setActionBusy(true);
      setError(null);
      try {
        const gs = await moveTokenRpc(room.id, tokenIndex);
        applyAuthoritativeState(gs, true);
      } catch (err) {
        setError(mapSupabaseError(err));
      } finally {
        setActionBusy(false);
      }
    },
    [room?.id, actionBusy, applyAuthoritativeState]
  );

  const handleLeaveRoom = useCallback(async () => {
    if (!room?.id) return;
    try {
      await leaveRoom(room.id);
    } catch {
      // ignore if already left
    }
  }, [room?.id]);

  const handleRematch = useCallback(async () => {
    if (!room?.id || actionBusy) return;
    setActionBusy(true);
    setError(null);
    try {
      const updated = await requestRematch(room.id);
      setRoom(updated);
      setGameState(null);
      lastVersionRef.current = 0;
    } catch (err) {
      setError(mapSupabaseError(err));
    } finally {
      setActionBusy(false);
    }
  }, [room?.id, actionBusy]);

  return {
    room,
    players,
    gameState,
    onlineUserIds,
    connectionState,
    loading,
    error,
    clearError: () => setError(null),
    actionBusy,
    diceRolling: diceRollingRemote,
    activityLog,
    reconcile,
    handleSelectColor,
    handleStartGame,
    handleRollDice,
    handleMoveToken,
    handleLeaveRoom,
    handleRematch,
  };
}
