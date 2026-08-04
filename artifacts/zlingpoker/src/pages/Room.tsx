import React, { useEffect, useRef, useState } from 'react';
import { useRoute, useLocation } from 'wouter';
import { useSocket, ChatMessage } from '@/context/SocketContext';
import { CheatProvider } from '@/context/CheatContext';
import { Table } from '@/components/poker/Table';
import { ChatPanel } from '@/components/poker/ChatPanel';
import { HowToPlay } from '@/components/poker/HowToPlay';
import { BettingControls } from '@/components/poker/BettingControls';
import { CheatMenu } from '@/components/poker/CheatMenu';
import { ReactionPanel } from '@/components/poker/ReactionPanel';
import { SoundBoard } from '@/components/poker/SoundBoard';
import { ThemePanel } from '@/components/poker/ThemePanel';
import { MessageSquare, Menu, User, HelpCircle, UserX, Shield, LogOut, Volume2, Share2, Copy, Check, Settings, SmilePlus, Music2, DollarSign, Palette, Download, CheckCircle, XCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AnimatePresence, motion } from 'framer-motion';
import { playBuiltInSound } from '@/lib/audio';

// ── ScaledView ────────────────────────────────────────────────────────────
// Measures its physical container, picks landscape (900×520) or portrait
// (390×680) logical canvas, then applies a single CSS scale transform so
// every pixel-sized child scales proportionally.
// Scale is CAPPED AT 1.0 — large screens see the design at its native size,
// small screens see it uniformly shrunk (cards, text, betting bar — everything).
function ScaledView({ children }: { children: (portrait: boolean) => React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phys, setPhys] = useState({ w: 900, h: 520 });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const sync = () => setPhys({ w: el.offsetWidth, h: el.offsetHeight });
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const portrait  = phys.h > phys.w * 1.1;
  const logicalW  = portrait ? 390 : 900;
  const logicalH  = portrait ? 680 : 520;
  const scale     = Math.min(phys.w / logicalW, phys.h / logicalH);
  const tx        = Math.round((phys.w - logicalW * scale) / 2);
  const ty        = Math.round((phys.h - logicalH * scale) / 2);

  return (
    <div ref={ref} className="flex-1 min-h-0 relative overflow-hidden">
      <div style={{
        position: 'absolute',
        width: logicalW,
        height: logicalH,
        transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
        transformOrigin: 'top left',
      }}>
        {children(portrait)}
      </div>
    </div>
  );
}

export default function Room() {
  const [, params] = useRoute('/room/:code');
  const [, setLocation] = useLocation();
  const { roomState, socket, connected, playerName, setPlayerName, myPlayerId, floatingReactions, deviceId, isReconnected, clearReconnected } = useSocket();

  const roomCode = params?.code?.toUpperCase() ?? '';

  const [chatOpen, setChatOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [themePanelOpen, setThemePanelOpen] = useState(false);
  const [soundMuted, setSoundMuted] = useState(() => {
    try { return localStorage.getItem('zling_soundboard_muted') === 'true'; } catch { return false; }
  });
  const soundMutedRef = useRef(soundMuted);
  soundMutedRef.current = soundMuted;
  const [changingName, setChangingName] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [exportingLog, setExportingLog] = useState(false);
  const [confirmAction, setConfirmAction] = useState<{ type: 'kick' | 'transfer'; playerId: string; playerName: string } | null>(null);
  const [balanceEdit, setBalanceEdit] = useState<{ playerId: string; value: string } | null>(null);
  // Seat request approval — when startingChips===0 the host must enter a chip amount
  const [seatApproval, setSeatApproval] = useState<{ playerId: string; playerName: string; seatIndex: number; chipsInput: string } | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);

  // Scale chrome (header, bottom bar, corner buttons) on screens larger than
  // the 1469×673 design reference. Only scales UP — small screens are unchanged.
  const [uiScale, setUiScale] = useState(1);
  useEffect(() => {
    const update = () =>
      setUiScale(Math.max(1, Math.min(window.innerWidth / 1200, window.innerHeight / 620, 3)));
    update();
    window.addEventListener('resize', update);
    return () => window.removeEventListener('resize', update);
  }, []);

  // Track the actual rendered height of the betting bar so the floating
  // chat/soundboard/reaction buttons always sit above it.
  const bettingBarRef = useRef<HTMLDivElement>(null);
  const [bettingBarHeight, setBettingBarHeight] = useState(56);
  useEffect(() => {
    const el = bettingBarRef.current;
    if (!el) return;
    const sync = () => setBettingBarHeight(el.offsetHeight);
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Table Settings modal
  const [tableSettingsOpen, setTableSettingsOpen] = useState(false);
  const [settingsBB, setSettingsBB] = useState(10);
  const [settingsSB, setSettingsSB] = useState(5);
  const [settingsChips, setSettingsChips] = useState(1000);
  const [settingsDeck, setSettingsDeck] = useState<'regular' | 'jokers' | 'infinite'>('regular');
  const [settingsDisableSoundBoard, setSettingsDisableSoundBoard] = useState(false);
  const [settingsDisableReactions, setSettingsDisableReactions] = useState(false);
  const [settingsDisableChat, setSettingsDisableChat] = useState(false);
  const [settingsAllowRebuy, setSettingsAllowRebuy] = useState(true);


  const handleOpenSettings = () => {
    if (!roomState) return;
    setSettingsBB(roomState.bigBlind ?? 10);
    setSettingsSB(roomState.smallBlind ?? 5);
    setSettingsChips(roomState.startingChips ?? 1000);
    setSettingsDeck((roomState.deckType ?? 'regular') as 'regular' | 'jokers' | 'infinite');
    setSettingsDisableSoundBoard(roomState.disableSoundBoard ?? false);
    setSettingsDisableReactions(roomState.disableReactions ?? false);
    setSettingsDisableChat(roomState.disableChat ?? false);
    setSettingsAllowRebuy(roomState.allowRebuy ?? true);
    setTableSettingsOpen(true);
    setMenuOpen(false);
  };

  const handleUpdateSettings = () => {
    if (!socket) return;
    socket.emit('update-room-settings', {
      bigBlind: settingsBB,
      smallBlind: settingsSB,
      startingChips: settingsChips,
      deckType: settingsDeck,
      disableSoundBoard: settingsDisableSoundBoard,
      disableReactions: settingsDisableReactions,
      disableChat: settingsDisableChat,
      allowRebuy: settingsAllowRebuy,
    });
    setTableSettingsOpen(false);
    setConfirmAction(null);
  };

  // Share popup
  const [shareOpen, setShareOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const shareUrl = `https://zlingpoker.s.gy/?room=${roomState?.code ?? roomCode}`;
  const handleCopy = () => {
    navigator.clipboard.writeText(shareUrl).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  // Direct-join name prompt state
  const [directJoinName, setDirectJoinName] = useState('');
  const directJoinInputRef = useRef<HTMLInputElement>(null);

  const me = roomState?.players.find(p => p.id === myPlayerId);
  const isHost = me?.isHost ?? false;
  const isSeated = (me?.seatIndex ?? -1) >= 0;
  const isPlaying = roomState?.phase === 'playing';
  const gameState = roomState?.gameState;
  const isAfk = me?.afk ?? false;
  const seatedCount = roomState?.players.filter(p => p.seatIndex >= 0).length ?? 0;

  const isMyTurn =
    isPlaying &&
    !!gameState &&
    !!me &&
    typeof me.seatIndex === 'number' &&
    me.seatIndex >= 0 &&
    gameState.currentPlayerSeatIndex === me.seatIndex &&
    gameState.phase !== 'showdown';


  // Tab title: "[Your Turn] Zlingpoker" when it's the player's turn
  useEffect(() => {
    document.title = isMyTurn ? '[Your Turn] ZlingPoker' : 'ZlingPoker';
    return () => { document.title = 'ZlingPoker'; };
  }, [isMyTurn]);

  // Favicon: red exclamation on your turn or mention, ZP logo otherwise
  const { hasMention } = useSocket();
  useEffect(() => {
    const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!link) return;
    link.href = (isMyTurn || hasMention) ? '/favicon-turn.png' : '/favicon.png';
  }, [isMyTurn, hasMention]);

  // Close menu on outside click
  useEffect(() => {
    if (!menuOpen) return;
    const handler = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
        setChangingName(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [menuOpen]);

  // Auto-focus name input
  useEffect(() => {
    if (changingName) {
      setNameInput(playerName);
      setTimeout(() => nameInputRef.current?.focus(), 50);
    }
  }, [changingName, playerName]);

  // Floating sound notifications (same visual style as emoji reactions)
  const [floatingSounds, setFloatingSounds] = useState<{ id: string; emoji: string; label: string; senderName: string; x: number }[]>([]);

  // Play sounds received from server
  useEffect(() => {
    if (!socket) return;
    const handleSound = (data: { type: 'builtin' | 'custom'; id?: string; soundData?: string; label?: string; emoji?: string; playerName?: string }) => {
      if (soundMutedRef.current) return;
      let audio: HTMLAudioElement | null = null;
      if (data.type === 'builtin' && data.id) {
        audio = playBuiltInSound(data.id);
      } else if (data.type === 'custom' && data.soundData) {
        audio = new Audio(data.soundData);
        audio.volume = 0.75;
        audio.play().catch(() => {});
      }
      if (data.label && data.playerName) {
        const sid = Math.random().toString(36).slice(2);
        const x = 10 + Math.random() * 80;
        setFloatingSounds(prev => [...prev, { id: sid, emoji: data.emoji ?? '🎵', label: data.label!, senderName: data.playerName!, x }]);
        const remove = () => setFloatingSounds(prev => prev.filter(s => s.id !== sid));
        if (audio) {
          audio.addEventListener('ended', remove, { once: true });
          setTimeout(remove, 15000);
        } else {
          setTimeout(remove, 6000);
        }
      }
    };
    socket.on('room-sound', handleSound);
    return () => { socket.off('room-sound', handleSound); };
  }, [socket]);

  // Export room log
  useEffect(() => {
    if (!socket) return;
    const handleCsv = (data: { csv: string; roomCode: string }) => {
      setExportingLog(false);
      const blob = new Blob([data.csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zlingpoker-room-${data.roomCode}-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    };
    socket.on('room-log-csv', handleCsv);
    return () => { socket.off('room-log-csv', handleCsv); };
  }, [socket]);

  const handleExportLog = () => {
    if (!socket || exportingLog) return;
    setExportingLog(true);
    setMenuOpen(false);
    socket.emit('export-room-log');
  };

  // Auto-join when visiting /room/:code directly with a saved name
  useEffect(() => {
    if (!socket || !connected || roomState || !roomCode || !playerName) return;
    socket.emit('join-room', { code: roomCode, name: playerName, deviceId });
  }, [socket, connected, roomCode, playerName, deviceId]);

  // Use a ref to track current roomState inside the timeout callback (avoids stale closure redirect)
  const roomStateRef = useRef(roomState);
  roomStateRef.current = roomState;

  // Redirect to home if joining fails — but only once we have a name (not while name prompt is shown)
  useEffect(() => {
    if (!socket || !playerName) return;
    const timeout = setTimeout(() => {
      if (!roomStateRef.current && connected) setLocation('/');
    }, 8000);
    return () => clearTimeout(timeout);
  }, [roomState, connected, setLocation, socket, playerName]);

  // Auto-dismiss "I'm Back" overlay in bot tables — no need to confirm
  useEffect(() => {
    if (isReconnected && roomState?.isBotTable) {
      clearReconnected();
    }
  }, [isReconnected, roomState?.isBotTable, clearReconnected]);

  const prevMeRef = useRef<{ seatIndex: number; chips: number } | null>(null);
  useEffect(() => {
    if (!me) { prevMeRef.current = null; return; }
    prevMeRef.current = { seatIndex: me.seatIndex, chips: me.chips };
  }, [me?.seatIndex, me?.chips]);

  // Handle seat-click: sit immediately with starting balance
  const handleSitRequest = (seatIndex: number) => {
    if (!me || !roomState) return;
    if (!roomState.isBotTable && me.chips <= 0 && !(roomState.allowRebuy ?? true)) return;
    socket?.emit('choose-seat', { seatIndex });
  };

  const [unreadCount, setUnreadCount] = useState(0);
  const chatOpenRef = useRef(chatOpen);
  chatOpenRef.current = chatOpen;

  // Increment unread badge on each incoming non-system chat message when chat is closed.
  // We listen directly on the socket (same event SocketContext uses) so we never miss a
  // message or fire spuriously when room-state refreshes without new chat.
  useEffect(() => {
    if (!socket) return;
    const handleChatMessage = (msg: ChatMessage) => {
      if (!msg.isSystem && !chatOpenRef.current) {
        setUnreadCount(v => v + 1);
      }
    };
    socket.on('chat-message', handleChatMessage);
    return () => { socket.off('chat-message', handleChatMessage); };
  }, [socket]);

  useEffect(() => {
    if (chatOpen) setUnreadCount(0);
  }, [chatOpen]);

  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false);

  const handleLeaveRequest = () => setLeaveConfirmOpen(true);

  const handleLeave = () => {
    setLeaveConfirmOpen(false);
    if (socket) socket.emit('leave-room');
    setLocation('/');
  };

  const handleChangeName = () => {
    const trimmed = nameInput.trim().slice(0, 20);
    if (!trimmed) return;
    setPlayerName(trimmed);
    setChangingName(false);
    setMenuOpen(false);
  };

  const handleApproveSeat = (playerId: string, chips?: number) => {
    socket?.emit('approve-seat-request', { playerId, chips });
    setSeatApproval(null);
  };

  const handleDenySeat = (playerId: string) => {
    socket?.emit('deny-seat-request', { playerId });
    setSeatApproval(null);
  };

  const handleStandUp = () => {
    socket?.emit('choose-seat', { seatIndex: -1 });
    setMenuOpen(false);
  };

  const handleKick = (playerId: string) => {
    socket?.emit('kick-player', { playerId });
    setConfirmAction(null);
    setMenuOpen(false);
  };

  const handleTransferHost = (playerId: string) => {
    socket?.emit('transfer-host', { playerId });
    setConfirmAction(null);
    setMenuOpen(false);
  };

  const handleToggleAfk = () => {
    socket?.emit('toggle-afk');
    // If reconnecting, also dismiss the reconnect overlay
    if (isReconnected) clearReconnected();
  };

  if (!roomState) {
    // No saved name — ask before joining
    if (!playerName) {
      const handleDirectJoin = () => {
        const trimmed = directJoinName.trim().slice(0, 20);
        if (!trimmed || !socket) return;
        setPlayerName(trimmed);
        socket.emit('join-room', { code: roomCode, name: trimmed, deviceId });
      };

      return (
        <div
          className="min-h-screen flex items-center justify-center p-4"
          style={{ background: 'radial-gradient(ellipse at center, #0f1520 0%, #080a10 100%)' }}
        >
          <motion.div
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.25 }}
            className="w-full max-w-sm rounded-2xl border border-white/10 p-8 flex flex-col gap-6"
            style={{ background: 'rgba(15,21,32,0.95)', backdropFilter: 'blur(16px)' }}
          >
            <div className="text-center">
              <div className="font-black text-xl tracking-widest mb-1" style={{ color: '#00d4ff', textShadow: '0 0 20px rgba(0,212,255,0.4)' }}>
                ZLING<span style={{ color: '#ff2d78' }}>POKER</span>
              </div>
              <p className="text-white/40 text-sm">You've been invited to join a table</p>
              <div className="mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/10 bg-white/5">
                <span className="text-white/35 text-xs">Room</span>
                <span className="font-mono font-bold text-white/70 text-sm tracking-widest">{roomCode}</span>
              </div>
            </div>

            <div className="flex flex-col gap-3">
              <label className="text-white/50 text-xs font-bold uppercase tracking-widest">Your name</label>
              <input
                ref={directJoinInputRef}
                autoFocus
                type="text"
                maxLength={20}
                placeholder="Enter your name…"
                value={directJoinName}
                onChange={e => setDirectJoinName(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter') handleDirectJoin(); }}
                className="w-full rounded-xl px-4 py-3 text-white font-semibold text-sm outline-none border border-white/10 focus:border-cyan-500/50 transition-colors"
                style={{ background: 'var(--ui-input-bg)' }}
              />
              <button
                onClick={handleDirectJoin}
                disabled={!directJoinName.trim() || !socket}
                className="w-full rounded-xl py-3 font-black text-sm uppercase tracking-widest transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                style={{ background: 'linear-gradient(135deg, #00d4ff22, #00d4ff11)', border: '1px solid rgba(0,212,255,0.4)', color: '#00d4ff' }}
              >
                Join Table →
              </button>
            </div>
          </motion.div>
        </div>
      );
    }

    // Have a name, waiting for server to respond
    return (
      <div className="min-h-screen bg-[#080a10] flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 rounded-full border-2 border-cyan-500 border-t-transparent animate-spin" />
          <p className="text-white/40 text-sm uppercase tracking-widest">Joining Table…</p>
        </div>
      </div>
    );
  }

  const otherPlayers = roomState.players.filter(p => p.id !== myPlayerId);

  const handleImBack = () => {
    socket?.emit('im-back');
    clearReconnected();
  };

  return (
    <CheatProvider>
    <div
      className="h-screen flex flex-col overflow-hidden"
    >
      {/* ── "I'm Back" reconnect overlay ── */}
      <AnimatePresence>
        {isReconnected && (
          <motion.div
            key="im-back-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center"
            style={{ background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(6px)' }}
          >
            <motion.div
              initial={{ scale: 0.9, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.9, y: 12 }}
              transition={{ duration: 0.2 }}
              className="w-full max-w-xs rounded-2xl border border-white/10 p-8 flex flex-col items-center gap-5 text-center"
              style={{ background: 'var(--ui-panel-modal)' }}
            >
              <div className="text-4xl">👋</div>
              <div>
                <div className="font-black text-xl tracking-wide text-white mb-1">Welcome back!</div>
                <p className="text-white/50 text-sm">You reconnected to the table.<br/>Click below when you're ready to play.</p>
              </div>
              <button
                onClick={handleImBack}
                className="w-full py-3.5 rounded-xl font-black text-base uppercase tracking-widest text-black transition-all hover:scale-[1.03] hover:shadow-xl"
                style={{ background: 'linear-gradient(135deg, #00d4ff, #0ea5e9)', boxShadow: '0 4px 24px rgba(0,212,255,0.4)' }}
              >
                I'm Back
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ── Host: seat request notification panel ── */}
      {isHost && (() => {
        const pendingRequests = roomState.players.filter(p => p.seatRequest != null);
        if (pendingRequests.length === 0) return null;
        return (
          <div className="fixed top-10 left-1/2 -translate-x-1/2 z-40 flex flex-col gap-1.5 pointer-events-none" style={{ zoom: uiScale }}>
            {pendingRequests.map(p => {
              const isApproving = seatApproval?.playerId === p.id;
              const needsChips = (roomState.startingChips === 0);
              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: -8, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -8, scale: 0.97 }}
                  transition={{ duration: 0.18 }}
                  className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl border shadow-xl"
                  style={{
                    background: 'var(--ui-panel-modal)',
                    borderColor: 'rgba(251,191,36,0.35)',
                    boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  <span className="text-sm">🪑</span>
                  <span className="text-[12px] font-bold" style={{ color: 'var(--ui-text)' }}>
                    <span style={{ color: 'rgba(251,191,36,0.9)' }}>{p.name}</span>
                    <span style={{ color: 'var(--ui-text-dim)' }}> wants seat {(p.seatRequest!.seatIndex) + 1}</span>
                  </span>

                  {/* When startingChips is 0 and we're approving, show inline chips input */}
                  {isApproving && needsChips ? (
                    <div className="flex items-center gap-1.5 ml-1">
                      <span className="text-[10px] font-bold" style={{ color: 'var(--ui-text-dim)' }}>Chips:</span>
                      <input
                        autoFocus
                        type="number"
                        min={1}
                        placeholder="0"
                        value={seatApproval.chipsInput}
                        onChange={e => setSeatApproval(prev => prev ? { ...prev, chipsInput: e.target.value } : null)}
                        onKeyDown={e => {
                          if (e.key === 'Enter') {
                            const chips = parseInt(seatApproval.chipsInput, 10);
                            if (!isNaN(chips) && chips > 0) handleApproveSeat(p.id, chips);
                          }
                          if (e.key === 'Escape') setSeatApproval(null);
                        }}
                        className="w-20 rounded-lg text-center text-sm font-bold px-2 py-1 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        style={{ background: 'var(--ui-surface-md)', border: '1px solid rgba(34,197,94,0.5)', color: 'var(--ui-text)' }}
                      />
                      <button
                        onClick={() => {
                          const chips = parseInt(seatApproval.chipsInput, 10);
                          if (!isNaN(chips) && chips > 0) handleApproveSeat(p.id, chips);
                        }}
                        className="h-6 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1"
                        style={{ background: 'rgba(34,197,94,0.2)', color: 'rgba(34,197,94,0.9)' }}
                      >
                        <CheckCircle className="w-3 h-3" /> OK
                      </button>
                      <button
                        onClick={() => setSeatApproval(null)}
                        className="h-6 px-2 rounded-lg text-[11px] font-bold hover:bg-white/8"
                        style={{ color: 'var(--ui-text-faint)' }}
                      >
                        ✕
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1 ml-1">
                      <button
                        onClick={() => {
                          if (needsChips) {
                            setSeatApproval({ playerId: p.id, playerName: p.name, seatIndex: p.seatRequest!.seatIndex, chipsInput: '' });
                          } else {
                            handleApproveSeat(p.id);
                          }
                        }}
                        className="h-6 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all hover:brightness-110"
                        style={{ background: 'rgba(34,197,94,0.2)', color: 'rgba(34,197,94,0.9)' }}
                      >
                        <CheckCircle className="w-3 h-3" /> Allow
                      </button>
                      <button
                        onClick={() => handleDenySeat(p.id)}
                        className="h-6 px-2 rounded-lg text-[11px] font-bold flex items-center gap-1 transition-all hover:brightness-110"
                        style={{ background: 'rgba(239,68,68,0.15)', color: 'rgba(239,68,68,0.8)' }}
                      >
                        <XCircle className="w-3 h-3" /> Deny
                      </button>
                    </div>
                  )}
                </motion.div>
              );
            })}
          </div>
        );
      })()}

      {/* ── Top header bar ── */}
      <div className="relative shrink-0 h-8 sm:h-10 flex items-center px-2 sm:px-3 gap-1 sm:gap-2 border-b border-white/10 z-30 overflow-visible" style={{ background: 'var(--ui-panel-bg)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', zoom: uiScale }}>

        {/* ── "Your Turn" bubble — centered on header bottom edge, protrudes slightly ── */}
        {isMyTurn && (
          <div className="absolute left-1/2 -translate-x-1/2 bottom-0 translate-y-[55%] z-50 pointer-events-none">
            <div
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest shadow-lg"
              style={{ background: 'var(--ui-panel-deep)', border: '1.5px solid #ef4444', boxShadow: '0 0 10px rgba(239,68,68,0.4)', color: 'var(--ui-text)' }}
            >
              <span className="animate-pulse rounded-full w-1.5 h-1.5 shrink-0" style={{ background: '#ef4444', boxShadow: '0 0 6px #ef4444' }} />
              <span>Your Turn</span>
            </div>
          </div>
        )}

        {/* Logo + room info */}
        <a
          href="https://zlingpoker.s.gy/"
          target="_blank"
          rel="noreferrer"
          className="font-black text-sm tracking-widest select-none shrink-0 hover:opacity-80 transition-opacity"
          style={{ color: '#00d4ff', textShadow: '0 0 16px rgba(0,212,255,0.4)', textDecoration: 'none' }}
        >
          ZLING<span style={{ color: '#ff2d78' }}>POKER</span>
        </a>

        <div className="h-3 w-px bg-white/15 shrink-0" />

        {!roomState.isBotTable && (
          <>
            <span className="font-mono text-[11px] font-bold text-white/45 bg-white/5 px-1.5 py-0.5 rounded border border-white/10 shrink-0">
              {roomState.code}
            </span>

            {/* Share button — hidden on mobile to save space */}
            <button
              onClick={() => setShareOpen(true)}
              title="Share invite link"
              className="hidden sm:flex items-center justify-center w-6 h-6 rounded text-white/35 hover:text-white/70 hover:bg-white/8 transition-colors shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}

        {isPlaying && gameState && (
          <span className="text-[10px] text-white/25 font-mono shrink-0 hidden sm:inline">
            #{gameState.handNumber}
          </span>
        )}

        {/* Deck type badge */}
        {(() => {
          const dt = roomState.deckType ?? 'regular';
          const cfg = {
            regular:  { label: '♠ Regular',  cls: 'border-cyan-500/35 text-cyan-400/80 bg-cyan-500/8' },
            jokers:   { label: '★ Jokers',   cls: 'border-purple-500/35 text-purple-400/80 bg-purple-500/8' },
            infinite: { label: '∞ Infinite', cls: 'border-amber-500/35 text-amber-400/80 bg-amber-500/8' },
          }[dt];
          return (
            <span className={cn('text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-widest border shrink-0 hidden sm:inline', cfg.cls)}>
              {cfg.label}
            </span>
          );
        })()}

        {/* Host label */}
        {roomState.hostName && (
          <span className="flex items-center gap-1 text-[10px] text-yellow-400/70 font-mono shrink-0 hidden sm:flex">
            <span className="text-yellow-400/40">Host:</span>
            {roomState.hostName}
          </span>
        )}

        {/* Spacer */}
        <div className="flex-1 min-w-0" />

        {/* Right-side controls */}
        <div className="flex items-center gap-1.5 shrink-0">

          {/* AFK toggle — hidden in bot tables (no away mode needed when you control the pace) */}
          {isSeated && !roomState.isBotTable && (
            <button
              onClick={handleToggleAfk}
              className={cn(
                'h-6 sm:h-7 px-1.5 sm:px-2.5 rounded text-[10px] sm:text-[11px] font-bold border transition-colors shrink-0',
                isAfk
                  ? 'bg-orange-500/20 border-orange-500/50 text-orange-300'
                  : 'bg-white/5 border-white/10 text-white/35 hover:text-white/60 hover:border-white/20'
              )}
            >
              {isAfk ? "I'm Back" : 'Away'}
            </button>
          )}

          {/* Theme */}
          <button
            onClick={() => setThemePanelOpen(true)}
            className="flex items-center justify-center h-7 w-7 sm:h-8 sm:w-8 rounded border transition-colors"
            style={{ background: 'var(--ui-btn-ghost-bg)', borderColor: 'var(--ui-btn-ghost-border)', color: 'var(--ui-text-icon)' }}
            title="Themes"
          >
            <Palette className="w-[16px] h-[16px]" />
          </button>

          {/* Menu */}
          <div className="relative" ref={menuRef}>
            <button
              onClick={() => { setMenuOpen(v => !v); setChangingName(false); }}
              className="flex items-center justify-center h-7 w-7 sm:h-8 sm:w-8 rounded border transition-colors"
              style={
                menuOpen
                  ? { background: 'rgba(0,212,255,0.12)', borderColor: 'rgba(0,212,255,0.3)', color: 'rgba(0,212,255,0.9)' }
                  : { background: 'var(--ui-btn-ghost-bg)', borderColor: 'var(--ui-btn-ghost-border)', color: 'var(--ui-text-icon)' }
              }
              title="Menu"
            >
              <Menu className="w-[18px] h-[18px]" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: 4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: 4 }}
                  transition={{ duration: 0.12 }}
                  className="absolute top-9 right-0 z-50 rounded-xl border shadow-2xl overflow-hidden"
                  style={{
                    width: 220,
                    background: 'var(--ui-panel-modal)',
                    borderColor: 'var(--ui-border)',
                    backdropFilter: 'blur(12px)',
                  }}
                >
                  {/* Change Name */}
                  {!changingName ? (
                    <button
                      onClick={() => setChangingName(true)}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-white/6 text-left"
                      style={{ color: 'var(--ui-text)' }}
                    >
                      <User className="w-3.5 h-3.5 shrink-0" style={{ color: '#00d4ff' }} />
                      Change Name
                      <span className="ml-auto text-[10px] truncate max-w-[70px]" style={{ color: 'var(--ui-text-muted)' }}>
                        {playerName}
                      </span>
                    </button>
                  ) : (
                    <div className="px-3 py-2.5">
                      <input
                        ref={nameInputRef}
                        value={nameInput}
                        onChange={e => setNameInput(e.target.value.replace(/[^a-zA-Z0-9 ~!#()[\]{}\/?:;,.=_\-+<>\u00A0-\u{10FFFF}]/gu, ''))}
                        onKeyDown={e => {
                          if (e.key === 'Enter') handleChangeName();
                          if (e.key === 'Escape') setChangingName(false);
                        }}
                        maxLength={20}
                        placeholder="New name…"
                        className="w-full bg-white/8 border border-white/15 rounded-lg px-2 py-1 text-[12px] text-white outline-none focus:border-cyan-500/50 mb-1.5"
                      />
                      <div className="flex gap-1.5">
                        <button onClick={handleChangeName} className="flex-1 h-6 rounded-lg text-[10px] font-bold" style={{ background: 'rgba(0,212,255,0.2)', color: '#00d4ff' }}>Save</button>
                        <button onClick={() => setChangingName(false)} className="flex-1 h-6 rounded-lg text-[10px] font-bold hover:bg-white/8" style={{ color: 'var(--ui-text-dim)' }}>Cancel</button>
                      </div>
                    </div>
                  )}

                  <div style={{ height: 1, background: 'var(--ui-divider)' }} />

                  {/* How to Play */}
                  <button
                    onClick={() => { setHowToPlayOpen(true); setMenuOpen(false); }}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-white/6 text-left"
                    style={{ color: 'var(--ui-text)' }}
                  >
                    <HelpCircle className="w-3.5 h-3.5 shrink-0" style={{ color: '#ff2d78' }} />
                    How to Play
                  </button>

                  <div style={{ height: 1, background: 'var(--ui-divider)' }} />

                  {/* Stand Up — hidden in bot tables */}
                  {isSeated && !roomState.isBotTable && (
                    <button
                      onClick={handleStandUp}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-white/6 text-left"
                      style={{ color: 'var(--ui-text)' }}
                    >
                      <LogOut className="w-3.5 h-3.5 shrink-0" style={{ color: 'rgba(255,200,21,0.7)' }} />
                      Stand Up
                    </button>
                  )}

                  {/* Table Settings — host only */}
                  {isHost && (
                    <button
                      onClick={handleOpenSettings}
                      className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-white/6 text-left"
                      style={{ color: 'var(--ui-text)' }}
                    >
                      <Settings className="w-3.5 h-3.5 shrink-0" style={{ color: '#a78bfa' }} />
                      Table Settings
                    </button>
                  )}

                  {/* Export Room Log */}
                  <button
                    onClick={handleExportLog}
                    disabled={exportingLog}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-white/6 text-left disabled:opacity-50"
                    style={{ color: 'var(--ui-text)' }}
                  >
                    <Download className="w-3.5 h-3.5 shrink-0" style={{ color: '#34d399' }} />
                    {exportingLog ? 'Generating…' : 'Export Room Log'}
                  </button>

                  {/* Leave */}
                  <button
                    onClick={handleLeave}
                    className="w-full flex items-center gap-2.5 px-3 py-2.5 text-[12px] transition-colors hover:bg-red-500/8 text-left"
                    style={{ color: 'rgba(239,68,68,0.7)' }}
                  >
                    Leave Table
                  </button>

                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* ── Main content area (table + chat) ── */}
      <div className="flex-1 flex min-h-0 relative">

        {/* ── Table column ── */}
        <div className="flex-1 flex flex-col min-h-0 relative">

          {/* ScaledView only wraps the table area — NOT the betting bar, so the
              bar always sits at the real physical bottom at full column width. */}
          <ScaledView>
            {(portrait) => (
              <div className="flex flex-col w-full h-full relative">

                {/* ── Lobby share invite ── */}
                {!isPlaying && isHost && seatedCount < 2 && (
                  <div className="absolute top-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-auto">
                    <p className="text-white/30 text-[11px]">No one else is here yet</p>
                    <button
                      onClick={() => setShareOpen(true)}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl font-bold text-[12px] uppercase tracking-widest transition-all hover:scale-[1.04]"
                      style={{ background: 'rgba(0,212,255,0.12)', border: '1px solid rgba(0,212,255,0.3)', color: '#00d4ff', boxShadow: '0 0 14px rgba(0,212,255,0.15)' }}
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      Invite Players
                    </button>
                  </div>
                )}

                {/* Table */}
                <div className="flex-1 min-h-0 overflow-visible">
                  <Table portrait={portrait} onSitRequest={handleSitRequest} />
                </div>

                {/* Floating reactions + sounds — inside ScaledView so they scale with the table */}
                <div className="absolute inset-0 pointer-events-none z-20 overflow-hidden">
                  <AnimatePresence>
                    {floatingReactions.map((r) => (
                      <motion.div
                        key={r.id}
                        className="absolute select-none pointer-events-none flex flex-col items-center"
                        style={{ bottom: 80, left: `${r.x}%`, transform: 'translateX(-50%)' }}
                        initial={{ y: 0, opacity: 0, scale: 0.6 }}
                        animate={{ y: -280, opacity: [0, 0.7, 0.7], scale: [0.6, 1.12, 1.0] }}
                        exit={{ opacity: 0, transition: { duration: 0.7, ease: 'easeIn' } }}
                        transition={{ duration: 2.0, opacity: { times: [0, 0.35, 1], ease: 'linear' }, scale: { times: [0, 0.1, 0.35], ease: [0.34, 1.2, 0.64, 1], duration: 2.0 }, y: { ease: [0.15, 0.85, 0.25, 1.0], duration: 7 } }}
                      >
                        {r.imageData
                          ? <img src={r.imageData} alt="" className="w-16 h-16 object-contain rounded-xl drop-shadow-lg" />
                          : <span className="text-5xl drop-shadow-lg leading-none">{r.emoji}</span>
                        }
                        <span className="text-[9px] font-bold mt-0.5 px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.7)' }}>
                          {r.playerName}
                        </span>
                      </motion.div>
                    ))}
                    {floatingSounds.map((s) => (
                      <motion.div
                        key={s.id}
                        className="absolute select-none pointer-events-none flex flex-col items-center"
                        style={{ bottom: 80, left: `${s.x}%`, transform: 'translateX(-50%)' }}
                        initial={{ y: 0, opacity: 0, scale: 0.6 }}
                        animate={{ y: -280, opacity: [0, 0.7, 0.7], scale: [0.6, 1.12, 1.0] }}
                        exit={{ opacity: 0, transition: { duration: 0.7, ease: 'easeIn' } }}
                        transition={{ duration: 30, opacity: { times: [0, 0.011, 1], ease: 'linear' }, scale: { times: [0, 0.011, 0.04], ease: [0.34, 1.2, 0.64, 1], duration: 30 }, y: { ease: [0.15, 0.85, 0.25, 1.0], duration: 20 } }}
                      >
                        <span className="text-3xl drop-shadow-lg leading-none">{s.emoji}</span>
                        <div className="flex items-center gap-1 mt-0.5">
                          <Volume2 className="w-2.5 h-2.5 drop-shadow" style={{ color: 'rgba(255,255,255,0.8)' }} />
                          <span className="text-[11px] font-bold drop-shadow-lg" style={{ color: '#fff' }}>{s.label}</span>
                        </div>
                        <span className="text-[9px] font-bold mt-0.5 px-1.5 py-0.5 rounded-full" style={{ background: 'rgba(0,0,0,0.45)', color: 'rgba(255,255,255,0.7)' }}>
                          {s.senderName}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            )}
          </ScaledView>

          {/* Bottom betting bar — outside ScaledView, always full physical column width */}
          <div ref={bettingBarRef} style={{ zoom: uiScale }}>
            <BettingControls />
          </div>

          {/* Chat icon + Soundboard + Reactions — outside ScaledView, absolute within column */}
          <div className="absolute right-3 z-40 flex flex-col items-end gap-1.5" style={{ bottom: Math.round(bettingBarHeight * uiScale) + 8, zoom: uiScale }}>
            {/* Chat — icon-only button above soundboard */}
            <button
              onClick={() => setChatOpen(v => !v)}
              className={cn(
                'relative flex items-center justify-center w-10 h-10 rounded-xl border transition-colors',
                chatOpen
                  ? 'bg-cyan-500/15 border-cyan-500/35 text-cyan-400'
                  : 'border-white/10 bg-black/40 text-white/35 hover:text-white/70 hover:border-white/20'
              )}
              style={{ backdropFilter: 'blur(6px)' }}
            >
              <MessageSquare className="w-5 h-5" />
              {unreadCount > 0 && !chatOpen && (
                <span className="absolute -top-1 -right-1 min-w-[14px] h-[14px] rounded-full bg-red-500 text-white text-[8px] font-black flex items-center justify-center px-0.5 leading-none">
                  {unreadCount > 9 ? '9+' : unreadCount}
                </span>
              )}
            </button>
            <div className="flex items-center gap-1.5">
              <SoundBoard muted={soundMuted} onToggleMute={() => setSoundMuted(v => { const next = !v; try { localStorage.setItem('zling_soundboard_muted', String(next)); } catch {} return next; })} disabled={me?.muteSound ?? false} />
              <ReactionPanel disabled={me?.muteReact ?? false} />
            </div>
          </div>

        </div>

        {/* ── Chat sidebar — desktop (md+) ── */}
        <AnimatePresence>
          {chatOpen && (
            <motion.div
              key="chat-sidebar"
              initial={{ width: 0, opacity: 0 }}
              animate={{ width: 272, opacity: 1 }}
              exit={{ width: 0, opacity: 0 }}
              transition={{ duration: 0.2, ease: 'easeInOut' }}
              className="shrink-0 border-l border-white/8 overflow-hidden hidden sm:block"
              style={{ minWidth: 0 }}
            >
              <div className="w-[272px] h-full">
                <ChatPanel onClose={() => setChatOpen(false)} onLeave={handleLeaveRequest} />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ── Chat — mobile full-screen overlay ── */}
      <AnimatePresence>
        {chatOpen && (
          <motion.div
            key="chat-mobile"
            initial={{ opacity: 0, y: '100%' }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: '100%' }}
            transition={{ duration: 0.25, ease: 'easeInOut' }}
            className="fixed inset-0 z-50 sm:hidden"
            style={{ background: 'transparent' }}
          >
            <ChatPanel onClose={() => setChatOpen(false)} onLeave={handleLeaveRequest} />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cheat Menu (Ctrl+K to activate) */}
      <CheatMenu />

      {/* ── Leave confirmation dialog ── */}
      <AnimatePresence>
        {leaveConfirmOpen && (
          <motion.div
            key="leave-confirm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
            onClick={() => setLeaveConfirmOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 10 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-xs rounded-2xl border border-white/12 shadow-2xl p-6 flex flex-col gap-5"
              style={{ background: 'var(--ui-panel-modal)' }}
              onClick={e => e.stopPropagation()}
            >
              <div className="text-center">
                <div className="text-3xl mb-2">🚪</div>
                <p className="font-black text-base text-white tracking-wide mb-1">Leave Table?</p>
                <p className="text-white/40 text-sm">Your seat and chips will be released.</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setLeaveConfirmOpen(false)}
                  className="flex-1 py-2.5 rounded-xl font-bold text-sm border border-white/12 text-white/50 hover:text-white/80 hover:bg-white/6 transition-colors"
                >
                  Stay
                </button>
                <button
                  onClick={handleLeave}
                  className="flex-1 py-2.5 rounded-xl font-black text-sm uppercase tracking-widest transition-all hover:brightness-110"
                  style={{ background: 'linear-gradient(135deg, #ef4444, #dc2626)', color: '#fff', boxShadow: '0 4px 16px rgba(239,68,68,0.3)' }}
                >
                  Leave
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>


      {/* ── Table Settings modal (host only) ── */}
      <AnimatePresence>
        {tableSettingsOpen && (
          <motion.div
            key="table-settings"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
            onClick={() => setTableSettingsOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.94, y: 10 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-sm rounded-2xl border border-white/12 shadow-2xl flex flex-col gap-0 overflow-hidden"
              style={{ background: 'var(--ui-panel-modal)' }}
              onClick={e => e.stopPropagation()}
            >
              {/* Header */}
              <div className="flex items-center gap-2.5 px-5 py-4 border-b border-white/8">
                <Settings className="w-4 h-4 shrink-0" style={{ color: '#a78bfa' }} />
                <span className="font-black text-sm uppercase tracking-widest" style={{ color: '#a78bfa' }}>Table Settings</span>
                <span className="ml-auto text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded-full border"
                  style={{ color: 'var(--ui-text-ghost)', borderColor: 'var(--ui-border-faint)' }}>
                  Applies next round
                </span>
              </div>

              <div className="px-5 py-4 flex flex-col gap-4">
                {/* Blinds + chips */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-bold mb-2" style={{ color: 'var(--ui-text-faint)' }}>Blinds & Chips</p>
                  <div className="grid grid-cols-3 gap-2">
                    {[
                      { label: 'Sm Blind', value: settingsSB, set: setSettingsSB, min: 1 },
                      { label: 'Bg Blind', value: settingsBB, set: setSettingsBB, min: 2 },
                      { label: 'Starting Balance', value: settingsChips, set: setSettingsChips, min: 0 },
                    ].map(({ label, value, set, min }) => (
                      <div key={label}>
                        <label className="block text-[9px] uppercase tracking-wide font-bold mb-1" style={{ color: 'var(--ui-text-faint)' }}>{label}</label>
                        <input
                          type="number"
                          value={value}
                          onChange={e => set(Number(e.target.value))}
                          min={min}
                          className="w-full rounded-lg text-center text-sm font-bold px-2 py-2 outline-none transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                          style={{ background: 'var(--ui-surface-md)', border: '1px solid var(--ui-border-faint)', color: 'var(--ui-text)' }}
                          onFocus={e => (e.currentTarget.style.borderColor = 'rgba(167,139,250,0.5)')}
                          onBlur={e => (e.currentTarget.style.borderColor = 'var(--ui-border-faint)')}
                        />
                      </div>
                    ))}
                  </div>
                </div>

                {/* Deck type */}
                <div>
                  <p className="text-[10px] uppercase tracking-widest font-bold mb-2" style={{ color: 'var(--ui-text-faint)' }}>Deck Type</p>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(['regular', 'jokers', 'infinite'] as const).map(dt => {
                      const cfg: Record<string, { icon: string; label: string; color: string; rgb: string }> = {
                        regular:  { icon: '♠', label: 'Regular',  color: '#00d4ff', rgb: '0,212,255' },
                        jokers:   { icon: '★', label: 'Jokers',   color: '#a855f7', rgb: '168,85,247' },
                        infinite: { icon: '∞', label: 'Infinite', color: '#f59e0b', rgb: '245,158,11' },
                      };
                      const c = cfg[dt];
                      const sel = settingsDeck === dt;
                      return (
                        <button
                          key={dt}
                          type="button"
                          onClick={() => setSettingsDeck(dt)}
                          className="rounded-lg py-2 px-2 flex items-center gap-1.5 transition-all"
                          style={{
                            border: `1.5px solid ${sel ? c.color : 'var(--ui-border-dim)'}`,
                            background: sel ? `rgba(${c.rgb},0.1)` : 'var(--ui-surface)',
                          }}
                        >
                          <span className="text-sm" style={{ color: sel ? c.color : 'var(--ui-text-muted)' }}>{c.icon}</span>
                          <span className="text-[11px] font-bold" style={{ color: sel ? c.color : 'var(--ui-text)' }}>{c.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Players section (all non-bot players including host) */}
                {roomState.players.filter(p => !p.isBot).length > 0 && (
                  <div>
                    <p className="text-[10px] uppercase tracking-widest font-bold mb-2" style={{ color: 'var(--ui-text-faint)' }}>Players</p>
                    <div className="flex flex-col gap-0.5">
                      {roomState.players.filter(p => !p.isBot).map(p => {
                        const isSelf = p.id === myPlayerId;
                        const isConfirming = confirmAction?.playerId === p.id;
                        const isEditingBalance = balanceEdit?.playerId === p.id;
                        return (
                          <div key={p.id} className="rounded-lg" style={{ background: isSelf ? 'rgba(0,212,255,0.04)' : 'var(--ui-surface)', border: isSelf ? '1px solid rgba(0,212,255,0.1)' : '1px solid transparent' }}>
                            {isEditingBalance ? (
                              <div className="flex items-center gap-2 px-3 py-2">
                                <span className="text-[11px] shrink-0" style={{ color: 'var(--ui-text-dim)' }}>
                                  Set chips for <strong className="text-white/80">{p.name}</strong>:
                                </span>
                                <input
                                  type="number"
                                  min={0}
                                  autoFocus
                                  value={balanceEdit.value}
                                  onChange={e => setBalanceEdit({ playerId: p.id, value: e.target.value })}
                                  onKeyDown={e => {
                                    if (e.key === 'Enter') {
                                      const chips = parseInt(balanceEdit.value, 10);
                                      if (!isNaN(chips) && chips >= 0) socket?.emit('set-player-chips', { targetId: p.id, chips });
                                      setBalanceEdit(null);
                                    }
                                    if (e.key === 'Escape') setBalanceEdit(null);
                                  }}
                                  className="w-20 rounded text-center text-sm font-bold px-2 py-1 outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                                  style={{ background: 'var(--ui-surface-md)', border: '1px solid rgba(34,197,94,0.4)', color: 'var(--ui-text)' }}
                                />
                                <button
                                  onClick={() => {
                                    const chips = parseInt(balanceEdit.value, 10);
                                    if (!isNaN(chips) && chips >= 0) socket?.emit('set-player-chips', { targetId: p.id, chips });
                                    setBalanceEdit(null);
                                  }}
                                  className="h-6 px-2 rounded text-[11px] font-bold"
                                  style={{ background: 'rgba(34,197,94,0.2)', color: 'rgba(34,197,94,0.9)' }}
                                >
                                  Set
                                </button>
                                <button
                                  onClick={() => setBalanceEdit(null)}
                                  className="h-6 px-2 rounded text-[11px] font-bold hover:bg-white/8"
                                  style={{ color: 'var(--ui-text-faint)' }}
                                >
                                  ✕
                                </button>
                              </div>
                            ) : !isConfirming ? (
                              <div className="flex items-center gap-1 px-3 py-2">
                                <span className="flex-1 text-[12px] truncate" style={{ color: isSelf ? 'rgba(0,212,255,0.9)' : 'var(--ui-text)' }}>
                                  {p.name}
                                  {isSelf && <span className="text-white/30 ml-1">(you)</span>}
                                  {p.isHost && !isSelf && <span className="text-yellow-400/50 ml-1">(host)</span>}
                                  {!p.connected && <span className="text-white/25 ml-1">(off)</span>}
                                  {p.afk && <span className="text-orange-400/50 ml-1">(afk)</span>}
                                </span>
                                <span className="text-[10px] font-mono shrink-0 mr-1" style={{ color: 'var(--ui-text-muted)' }}>${p.chips.toLocaleString()}</span>
                                {/* Set balance button — hidden in bot tables */}
                                {!roomState.isBotTable && (
                                  <button
                                    onClick={() => setBalanceEdit({ playerId: p.id, value: String(p.chips) })}
                                    title="Set balance"
                                    className="h-6 px-1.5 rounded flex items-center transition-all hover:bg-green-500/15"
                                    style={{ color: 'rgba(34,197,94,0.6)' }}
                                  >
                                    <DollarSign className="w-3 h-3" />
                                  </button>
                                )}
                                {/* Per-player mute toggles (not for self) */}
                                {!isSelf && ([
                                  { perm: 'chat' as const, icon: <MessageSquare className="w-3 h-3" />, muted: p.muteChat },
                                  { perm: 'react' as const, icon: <SmilePlus className="w-3 h-3" />, muted: p.muteReact },
                                  { perm: 'sound' as const, icon: <Music2 className="w-3 h-3" />, muted: p.muteSound },
                                ]).map(({ perm, icon, muted }) => (
                                  <button
                                    key={perm}
                                    onClick={() => socket?.emit('set-player-perm', { targetId: p.id, perm, muted: !muted })}
                                    title={`${muted ? 'Enable' : 'Disable'} ${perm}`}
                                    className="h-6 px-1.5 rounded flex items-center transition-all"
                                    style={{ color: 'var(--ui-text-icon)', opacity: muted ? 0.2 : 0.7 }}
                                  >
                                    {icon}
                                  </button>
                                ))}
                                {!isSelf && <div className="w-px h-3 bg-white/10 mx-0.5" />}
                                {!isSelf && (
                                  <button
                                    onClick={() => setConfirmAction({ type: 'transfer', playerId: p.id, playerName: p.name })}
                                    title="Make host"
                                    className="h-6 px-1.5 rounded text-[10px] font-bold flex items-center transition-colors hover:bg-yellow-500/15"
                                    style={{ color: 'rgba(250,200,21,0.6)' }}
                                  >
                                    <Shield className="w-3 h-3" />
                                  </button>
                                )}
                                {!isSelf && (
                                  <button
                                    onClick={() => setConfirmAction({ type: 'kick', playerId: p.id, playerName: p.name })}
                                    title="Kick"
                                    className="h-6 px-1.5 rounded text-[10px] font-bold flex items-center transition-colors hover:bg-red-500/15"
                                    style={{ color: 'rgba(239,68,68,0.6)' }}
                                  >
                                    <UserX className="w-3 h-3" />
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="flex items-center gap-2 px-3 py-2">
                                <span className="flex-1 text-[11px]" style={{ color: 'var(--ui-text-dim)' }}>
                                  {confirmAction.type === 'kick'
                                    ? <>Kick <strong className="text-white/80">{p.name}</strong>?</>
                                    : <>Make <strong className="text-white/80">{p.name}</strong> host?</>
                                  }
                                </span>
                                <button
                                  onClick={() => { confirmAction.type === 'kick' ? handleKick(p.id) : handleTransferHost(p.id); setConfirmAction(null); }}
                                  className="h-6 px-2.5 rounded text-[11px] font-bold"
                                  style={
                                    confirmAction.type === 'kick'
                                      ? { background: 'rgba(239,68,68,0.25)', color: 'rgba(239,68,68,0.9)' }
                                      : { background: 'rgba(250,200,21,0.2)', color: 'rgba(250,200,21,0.9)' }
                                  }
                                >
                                  {confirmAction.type === 'kick' ? 'Kick' : 'Transfer'}
                                </button>
                                <button
                                  onClick={() => setConfirmAction(null)}
                                  className="h-6 px-2 rounded text-[11px] font-bold hover:bg-white/8"
                                  style={{ color: 'var(--ui-text-faint)' }}
                                >
                                  ✕
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

              </div>

              {/* Footer */}
              <div className="flex gap-2 px-5 py-4 border-t border-white/8">
                <button
                  onClick={() => setTableSettingsOpen(false)}
                  className="flex-1 py-2.5 rounded-xl font-bold text-sm border border-white/12 text-white/50 hover:text-white/80 hover:bg-white/6 transition-colors"
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpdateSettings}
                  className="flex-1 py-2.5 rounded-xl font-black text-sm uppercase tracking-widest transition-all hover:brightness-110"
                  style={{ background: 'linear-gradient(135deg, #7c3aed, #6d28d9)', color: '#fff', boxShadow: '0 4px 16px rgba(124,58,237,0.35)' }}
                >
                  Apply
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Share popup modal */}
      <AnimatePresence>
        {shareOpen && (
          <motion.div
            key="share-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.65)', backdropFilter: 'blur(6px)' }}
            onClick={() => setShareOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 12 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 12 }}
              transition={{ duration: 0.18 }}
              className="w-full max-w-sm rounded-2xl border border-white/12 shadow-2xl p-6 flex flex-col gap-4"
              style={{ background: 'var(--ui-panel-modal)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <div>
                  <p className="font-black text-base text-white tracking-wide">Invite to Table</p>
                  <p className="text-white/35 text-xs mt-0.5">Share this link with friends</p>
                </div>
                <button
                  onClick={() => setShareOpen(false)}
                  className="w-8 h-8 flex items-center justify-center rounded-lg text-white/30 hover:text-white/70 hover:bg-white/8 transition-colors text-lg"
                >✕</button>
              </div>

              {/* Room code display */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-lg" style={{ background: 'var(--ui-surface)', border: '1px solid var(--ui-border-faint)' }}>
                <span className="text-white/35 text-xs shrink-0">Room</span>
                <span className="font-mono font-black text-white/80 text-lg tracking-widest flex-1">{roomState?.code ?? roomCode}</span>
              </div>

              {/* Share URL + copy */}
              <div className="flex gap-2">
                <div
                  className="flex-1 px-3 py-2 rounded-lg text-[11px] font-mono text-white/50 truncate select-all"
                  style={{ background: 'var(--ui-surface)', border: '1px solid var(--ui-border-faint)' }}
                >
                  {shareUrl}
                </div>
                <button
                  onClick={handleCopy}
                  className="shrink-0 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg font-bold text-xs uppercase tracking-widest transition-all"
                  style={copied ? {
                    background: 'rgba(34,197,94,0.2)',
                    border: '1px solid rgba(34,197,94,0.4)',
                    color: '#4ade80',
                  } : {
                    background: 'rgba(0,212,255,0.12)',
                    border: '1px solid rgba(0,212,255,0.3)',
                    color: '#00d4ff',
                  }}
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* How To Play modal */}
      <AnimatePresence>
        {howToPlayOpen && (
          <motion.div
            key="howtoplay-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.7)', backdropFilter: 'blur(6px)' }}
            onClick={() => setHowToPlayOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.95, y: 16 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.95, y: 16 }}
              transition={{ duration: 0.18 }}
              className="max-w-2xl w-full max-h-[85vh] overflow-y-auto rounded-2xl border border-white/12 shadow-2xl"
              style={{ background: 'var(--ui-panel-modal)' }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between p-4 border-b border-white/8">
                <span className="font-black text-sm tracking-widest text-white/70 uppercase">How to Play</span>
                <button onClick={() => setHowToPlayOpen(false)} className="w-8 h-8 flex items-center justify-center rounded-lg text-white/30 hover:text-white/70 hover:bg-white/8 transition-colors text-lg">✕</button>
              </div>
              <div className="p-4">
                <HowToPlay inModal deckType={roomState.deckType} />
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
      <ThemePanel open={themePanelOpen} onClose={() => setThemePanelOpen(false)} />
    </CheatProvider>
  );
}
