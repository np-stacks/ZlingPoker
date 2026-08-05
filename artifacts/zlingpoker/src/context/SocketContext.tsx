import React, { createContext, useContext, useEffect, useState, ReactNode, useRef, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { useToast } from '@/hooks/use-toast';
import { useLocation } from 'wouter';
import { playBetSound, playCheckSound, playMentionSound } from '@/lib/audio';

export interface Card {
  suit: 'hearts' | 'diamonds' | 'clubs' | 'spades' | 'joker' | 'hidden';
  rank: '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A' | 'JOKER' | 'HIDDEN';
  id: string;
}

export interface Player {
  id: string;
  name: string;
  seatIndex: number;
  chips: number;
  currentBet: number;
  totalBetThisHand: number;
  folded: boolean;
  allIn: boolean;
  afk: boolean;
  isHost: boolean;
  connected: boolean;
  showCards: boolean;
  hasActed: boolean;
  cardCount: number;
  holeCards: Card[];
  isBot: boolean;
  muteChat: boolean;
  muteReact: boolean;
  muteSound: boolean;
  nameTagId: string;
  equippedItems: string[];
  seatRequest: { seatIndex: number; timestamp: number } | null;
}

export interface GameState {
  phase: 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
  communityCards: Card[];
  pot: number;
  dealerSeatIndex: number;
  smallBlindSeatIndex: number;
  bigBlindSeatIndex: number;
  currentPlayerSeatIndex: number;
  currentBet: number;
  minRaise: number;
  handNumber: number;
  turnDeadline: number;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
  isSystem: boolean;
}

export interface PrivateMessage {
  id: string;
  fromPlayerId: string;
  fromName: string;
  toPlayerId: string;
  toName: string;
  text: string;
  timestamp: number;
}

export interface RoomState {
  code: string;
  mode: 'regular' | 'jokers' | 'infinite';
  deckType: 'regular' | 'jokers' | 'infinite';
  hostId: string;
  hostName: string;
  phase: 'lobby' | 'playing';
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
  isBotTable: boolean;
  botTableWon: boolean;
  botTableLost: boolean;
  disableSoundBoard: boolean;
  disableReactions: boolean;
  disableChat: boolean;
  allowRebuy: boolean;
  pendingPause: boolean;
  paused: boolean;
  players: Player[];
  gameState: GameState | null;
  chat: ChatMessage[];
}

export interface HandResult {
  winners: Array<{
    playerId: string;
    playerName: string;
    amount: number;
    handName: string;
    cards: Card[];
    showCards: boolean;
  }>;
  pot: number;
  sidePotResults: Array<{
    winners: Array<{
      playerId: string;
      playerName: string;
      amount: number;
      handName: string;
      cards: Card[];
      showCards: boolean;
    }>;
    amount: number;
  }>;
  uncontested: boolean;
}

export interface ActionNotice {
  text: string;
  type: 'action' | 'win' | 'side-win';
  persist?: boolean;
}

export interface FloatingReaction {
  id: string;
  emoji: string;
  playerName: string;
  x: number;
  imageData?: string;
}

interface SocketContextValue {
  socket: Socket | null;
  connected: boolean;
  myPlayerId: string | null;
  deviceId: string;
  playerName: string;
  setPlayerName: (name: string) => void;
  roomState: RoomState | null;
  lastHandResult: HandResult | null;
  handResultTimestamp: number | null;
  actionNotices: Record<number, ActionNotice[]>;
  floatingReactions: FloatingReaction[];
  isReconnected: boolean;
  clearReconnected: () => void;
  hasMention: boolean;
  clearMention: () => void;
  // Private messages: key = sorted([fromPlayerId, toPlayerId]).join('-')
  privateMessages: Record<string, PrivateMessage[]>;
  // Unread PM counts keyed by sender's playerId
  pmUnread: Record<string, number>;
  hasPmNotif: boolean;
  clearPmUnread: (senderId?: string) => void;
}

const SocketContext = createContext<SocketContextValue | undefined>(undefined);

function getOrCreateDeviceId(): string {
  const key = 'zling_device_id';
  let id = localStorage.getItem(key);
  if (!id) {
    id = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = Math.random() * 16 | 0;
      return (c === 'x' ? r : (r & 0x3 | 0x8)).toString(16);
    });
    localStorage.setItem(key, id);
  }
  return id;
}

export function SocketProvider({ children }: { children: ReactNode }) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [connected, setConnected] = useState(false);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [playerName, setPlayerName] = useState(() => localStorage.getItem('zling_player_name') || '');
  const deviceId = React.useMemo(() => getOrCreateDeviceId(), []);
  const [isReconnected, setIsReconnected] = useState(false);
  const [roomState, setRoomState] = useState<RoomState | null>(null);
  const [lastHandResult, setLastHandResult] = useState<HandResult | null>(null);
  const [handResultTimestamp, setHandResultTimestamp] = useState<number | null>(null);
  const [actionNotices, setActionNotices] = useState<Record<number, ActionNotice[]>>({});
  const [floatingReactions, setFloatingReactions] = useState<FloatingReaction[]>([]);
  const [hasMention, setHasMention] = useState(false);
  const [privateMessages, setPrivateMessages] = useState<Record<string, PrivateMessage[]>>({});
  const [pmUnread, setPmUnread] = useState<Record<string, number>>({});
  const noticeTimersRef = useRef<Record<number, ReturnType<typeof setTimeout>>>({});
  const prevPhaseRef = useRef<string | undefined>(undefined);
  const handResultTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playerNameRef = useRef(playerName);
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const isSetupRef = useRef(false);

  useEffect(() => { playerNameRef.current = playerName; }, [playerName]);

  const clearMention = () => setHasMention(false);

  const clearPmUnread = useCallback((senderId?: string) => {
    if (senderId) {
      setPmUnread(prev => {
        const next = { ...prev };
        delete next[senderId];
        return next;
      });
    } else {
      setPmUnread({});
    }
  }, []);

  const everConnectedRef = useRef(false);

  useEffect(() => {
    if (isSetupRef.current) return;
    isSetupRef.current = true;

    const newSocket = io({ path: '/api/socket.io', transports: ['websocket', 'polling'] });
    setSocket(newSocket);

    newSocket.on('connect', () => {
      const isReconnect = everConnectedRef.current;
      everConnectedRef.current = true;

      setConnected(true);
      setMyPlayerId(newSocket.id as string);

      if (isReconnect) {
        // Do NOT clear roomState — preserving it prevents the jarring blank-screen
        // "refresh" flash. The incoming room-state event will update it momentarily.
        setActionNotices({});
        prevPhaseRef.current = undefined;

        // Re-join the room if we're still on a /room/:code page.
        // Reading the URL (not a ref) means navigating away before the reconnect
        // fires will correctly skip the re-join. The server matches by deviceId,
        // remaps the socket ID, and broadcasts the current room state back.
        const urlMatch = window.location.pathname.match(/\/room\/([A-Z0-9]+)/i);
        const codeFromUrl = urlMatch?.[1]?.toUpperCase();
        if (codeFromUrl && playerNameRef.current) {
          newSocket.emit('join-room', {
            code: codeFromUrl,
            name: playerNameRef.current,
            deviceId,
          });
        }
      }
    });

    newSocket.on('disconnect', () => {
      setConnected(false);
    });

    newSocket.on('room-joined', ({ code, reconnected }: { code: string; reconnected?: boolean }) => {
      setLocation(`/room/${code}`);
      if (handResultTimerRef.current) { clearTimeout(handResultTimerRef.current); handResultTimerRef.current = null; }
      setLastHandResult(null);
      setIsReconnected(!!reconnected);
      const storedNameTag = localStorage.getItem('zling_nametag_id');
      if (storedNameTag && storedNameTag !== 'none') {
        newSocket.emit('set-name-tag', { nameTagId: storedNameTag });
      }
    });

    newSocket.on('room-state', (state: RoomState) => {
      setRoomState(state);

      const newPhase = state.gameState?.phase;
      if (newPhase !== prevPhaseRef.current) {
        prevPhaseRef.current = newPhase;
        const isNewHand = newPhase === 'preflop' || !newPhase;
        setActionNotices(prev => {
          if (isNewHand) return {};
          // When transitioning INTO showdown, keep all notices so the last
          // betting action stays visible alongside the incoming win notices.
          if (newPhase === 'showdown') return prev;
          // For any other phase transition (flop/turn/river), drop action notices
          // but keep win notices from the previous hand.
          const next: Record<number, ActionNotice[]> = {};
          for (const [k, arr] of Object.entries(prev)) {
            const kept = arr.filter(v => v.type === 'win' || v.type === 'side-win');
            if (kept.length > 0) next[Number(k)] = kept;
          }
          return next;
        });
        for (const t of Object.values(noticeTimersRef.current)) clearTimeout(t);
        noticeTimersRef.current = {};
        if (isNewHand) {
          if (handResultTimerRef.current) { clearTimeout(handResultTimerRef.current); handResultTimerRef.current = null; }
          setLastHandResult(null);
          setHandResultTimestamp(null);
        }
      }
    });

    newSocket.on('chat-message', (msg: ChatMessage) => {
      setRoomState(prev => {
        if (!prev) return prev;
        return { ...prev, chat: [...prev.chat, msg].slice(-200) };
      });
      // Mention detection — play sound and set favicon if someone @mentions me
      const myName = playerNameRef.current;
      if (!msg.isSystem && msg.playerId !== newSocket.id && myName) {
        // Escape any regex special chars in the name, then require a word boundary
        // after the @name so "@Bob" doesn't trigger for "@Bobby" or other prefixes.
        const escapedName = myName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const mentionRe = new RegExp(`@${escapedName}\\b`, 'i');
        if (mentionRe.test(msg.text)) {
          setHasMention(true);
          playMentionSound();
        }
      }
    });

    newSocket.on('pm-message', (msg: PrivateMessage) => {
      const key = [msg.fromPlayerId, msg.toPlayerId].sort().join('-');
      setPrivateMessages(prev => ({
        ...prev,
        [key]: [...(prev[key] ?? []), msg].slice(-200),
      }));
      // Track unread if message is from someone else (not me)
      if (msg.fromPlayerId !== newSocket.id) {
        setPmUnread(prev => ({
          ...prev,
          [msg.fromPlayerId]: (prev[msg.fromPlayerId] ?? 0) + 1,
        }));
        playMentionSound();
      }
    });

    newSocket.on('hand-result', (result: HandResult) => {
      setLastHandResult(result);
      setHandResultTimestamp(Date.now());
      if (handResultTimerRef.current) clearTimeout(handResultTimerRef.current);
      handResultTimerRef.current = setTimeout(() => {
        setLastHandResult(null);
        handResultTimerRef.current = null;
      }, 4000);
    });

    newSocket.on('action-notice', (data: { seatIndex: number; text: string; type: 'action' | 'win' | 'side-win'; persist?: boolean }) => {
      const { seatIndex, text, type, persist } = data;

      if (type === 'win' || type === 'side-win') {
        setActionNotices((prev) => {
          const existing = prev[seatIndex] ?? [];
          return { ...prev, [seatIndex]: [...existing, { text, type, persist }] };
        });
      } else {
        setActionNotices((prev) => ({ ...prev, [seatIndex]: [{ text, type, persist }] }));

        if (text.startsWith('Called') || text.startsWith('Raised') || text === 'All In') {
          playBetSound();
        } else if (text === 'Checked') {
          playCheckSound();
        }

        if (!persist) {
          if (noticeTimersRef.current[seatIndex]) clearTimeout(noticeTimersRef.current[seatIndex]);
          noticeTimersRef.current[seatIndex] = setTimeout(() => {
            setActionNotices((prev) => {
              const next = { ...prev };
              delete next[seatIndex];
              return next;
            });
          }, 2500);
        }
      }
    });

    newSocket.on('reaction', (data: { emoji: string; playerName: string; imageData?: string }) => {
      // Respect the player's local "mute reactions" preference.
      // We read localStorage directly here because the handler is registered
      // once and can't close over React state — localStorage is always fresh.
      try {
        if (localStorage.getItem('zling_reactions_muted') === 'true') return;
      } catch { /* ignore */ }
      const id = Math.random().toString(36).slice(2);
      const x = 8 + Math.random() * 84;
      const reaction: FloatingReaction = { id, emoji: data.emoji, playerName: data.playerName, x, imageData: data.imageData };
      setFloatingReactions(prev => [...prev, reaction]);
      setTimeout(() => {
        setFloatingReactions(prev => prev.filter(r => r.id !== id));
      }, 2000);
    });

    newSocket.on('seat-request-approved', () => {
      toast({ title: 'Seat approved!', description: 'The host approved your seat request.' });
    });

    newSocket.on('seat-request-denied', () => {
      toast({ title: 'Seat request denied', description: 'The host did not approve your seat request.', variant: 'destructive' });
    });

    newSocket.on('kicked', () => {
      setRoomState(null);
      setIsReconnected(false);
      setLocation('/');
      toast({
        title: 'Removed from table',
        description: 'The host removed you from the game.',
        variant: 'destructive',
      });
    });

    newSocket.on('duplicate-session', () => {
      setRoomState(null);
      setIsReconnected(false);
      setLocation('/');
      toast({
        title: 'Connected from another tab',
        description: 'You joined this room from a different tab. This tab has been disconnected.',
        variant: 'destructive',
      });
    });

    newSocket.on('error', (err: { message: string }) => {
      const msg = err.message ?? '';
      const suppress = [
        'Not your turn', 'Not in a room', 'Player not found',
        'No game in progress', 'Invalid seat', 'Name required',
        'Only host can', 'Only the host can', 'Cannot change',
        'Could not start hand', 'Invalid action',
      ].some(s => msg.startsWith(s));
      if (!suppress) {
        toast({
          title: 'Error',
          description: msg,
          variant: 'destructive',
        });
      }
      if (msg.includes('Room not found')) {
        setLocation('/');
      }
    });

    return () => {
      newSocket.disconnect();
      isSetupRef.current = false;
    };
  }, [setLocation, toast]);

  useEffect(() => {
    localStorage.setItem('zling_player_name', playerName);
    if (socket && connected && playerName) {
      socket.emit('set-name', { name: playerName });
    }
  }, [playerName, socket, connected]);

  const hasPmNotif = Object.values(pmUnread).some(v => v > 0);

  return (
    <SocketContext.Provider value={{
      socket,
      connected,
      myPlayerId,
      deviceId,
      playerName,
      setPlayerName,
      roomState,
      lastHandResult,
      handResultTimestamp,
      actionNotices,
      floatingReactions,
      isReconnected,
      clearReconnected: () => setIsReconnected(false),
      hasMention,
      clearMention,
      privateMessages,
      pmUnread,
      hasPmNotif,
      clearPmUnread,
    }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const context = useContext(SocketContext);
  if (!context) throw new Error('useSocket must be used within SocketProvider');
  return context;
}
