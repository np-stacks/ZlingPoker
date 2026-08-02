import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useSocket } from '@/context/SocketContext';
import { Palette } from 'lucide-react';
import { ThemePanel } from '@/components/poker/ThemePanel';

type Mode = 'join' | 'create' | 'bot' | null;
type DeckType = 'regular' | 'jokers' | 'infinite';
type Difficulty = 'easy' | 'medium' | 'hard';

const DECK_OPTIONS: { value: DeckType; label: string; sub: string; icon: string; color: string; rgb: string }[] = [
  { value: 'regular',  label: 'Regular',  sub: 'Standard 52-card deck',       icon: '♠', color: '#00d4ff', rgb: '0,212,255' },
  { value: 'jokers',   label: 'Jokers',   sub: '52 cards + 2 wild Jokers',    icon: '★', color: '#a855f7', rgb: '168,85,247' },
  { value: 'infinite', label: 'Infinite', sub: 'Unlimited cards, equal odds', icon: '∞', color: '#f59e0b', rgb: '245,158,11' },
];

// Characters allowed in display names beyond alphanumeric + emoji:
// space, ~ ! # ( ) [ ] { } / ? : ; , . = _ - + < >
const ALLOWED_NAME_RE = /[^a-zA-Z0-9 ~!#()[\]{}\/?:;,.=_\-+<>\u00A0-\u{10FFFF}]/gu;

function sanitiseName(raw: string): string {
  return raw.replace(ALLOWED_NAME_RE, '');
}

function NameInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div className="w-full">
      <label className="block text-[10px] uppercase tracking-[0.25em] font-bold mb-1.5" style={{ color: 'var(--ui-text-faint)' }}>
        Your Name
      </label>
      <input
        type="text"
        placeholder={placeholder || 'Enter display name…'}
        value={value}
        onChange={e => onChange(sanitiseName(e.target.value))}
        maxLength={20}
        autoFocus
        className="w-full rounded-xl px-3 py-2 sm:px-4 sm:py-3 text-sm sm:text-base font-semibold outline-none transition-all"
        style={{ background: 'var(--ui-input-bg)', border: '1.5px solid var(--ui-border)', color: 'var(--ui-text)', caretColor: '#00d4ff' }}
        onFocus={e => (e.currentTarget.style.borderColor = 'rgba(0,212,255,0.5)')}
        onBlur={e => (e.currentTarget.style.borderColor = 'var(--ui-border)')}
      />
    </div>
  );
}

function DeckPicker({ value, onChange }: { value: DeckType; onChange: (v: DeckType) => void }) {
  return (
    <div>
      <label className="block text-[10px] uppercase tracking-[0.25em] font-bold mb-2" style={{ color: 'var(--ui-text-faint)' }}>
        Deck Type
      </label>
      <div className="flex flex-col sm:grid sm:grid-cols-3 gap-1.5 sm:gap-2">
        {DECK_OPTIONS.map(opt => {
          const sel = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className="relative rounded-xl transition-all duration-200 flex sm:flex-col items-center sm:items-start gap-3 sm:gap-0.5 px-3 py-2.5 sm:p-3 text-left"
              style={{
                border: `1.5px solid ${sel ? opt.color : 'var(--ui-border-dim)'}`,
                background: sel ? `rgba(${opt.rgb},0.1)` : 'var(--ui-surface)',
                boxShadow: sel ? `0 0 18px rgba(${opt.rgb},0.2)` : 'none',
              }}
            >
              <div className="flex items-center gap-2 shrink-0 sm:w-full sm:gap-1.5">
                <span className="text-base sm:text-sm" style={{ color: sel ? opt.color : 'var(--ui-text-icon)' }}>{opt.icon}</span>
                <span className="text-[12px] sm:text-[10px] font-bold" style={{ color: sel ? opt.color : 'var(--ui-text)' }}>{opt.label}</span>
              </div>
              <span className="text-[10px] sm:text-[8px] leading-snug" style={{ color: 'var(--ui-text-faint)' }}>{opt.sub}</span>
              {sel && <div className="ml-auto sm:hidden w-2 h-2 rounded-full shrink-0" style={{ background: opt.color }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const DIFFICULTY_OPTIONS: { value: Difficulty; label: string; sub: string; icon: string; color: string; rgb: string }[] = [
  { value: 'easy',   label: 'Easy',   sub: 'Bots play conservatively',   icon: '🌱', color: '#22c55e', rgb: '34,197,94'  },
  { value: 'medium', label: 'Medium', sub: 'Balanced AI opponents',      icon: '⚡', color: '#f59e0b', rgb: '245,158,11' },
  { value: 'hard',   label: 'Hard',   sub: 'Aggressive & unpredictable', icon: '🔥', color: '#ef4444', rgb: '239,68,68'  },
];

function DifficultyPicker({ value, onChange }: { value: Difficulty; onChange: (v: Difficulty) => void }) {
  return (
    <div>
      <label className="block text-[10px] uppercase tracking-[0.25em] font-bold mb-2" style={{ color: 'var(--ui-text-faint)' }}>
        Difficulty
      </label>
      <div className="flex flex-col sm:grid sm:grid-cols-3 gap-1.5 sm:gap-2">
        {DIFFICULTY_OPTIONS.map(opt => {
          const sel = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              className="relative rounded-xl transition-all duration-200 flex sm:flex-col items-center sm:items-start gap-3 sm:gap-0.5 px-3 py-2.5 sm:p-3 text-left"
              style={{
                border: `1.5px solid ${sel ? opt.color : 'var(--ui-border-dim)'}`,
                background: sel ? `rgba(${opt.rgb},0.1)` : 'var(--ui-surface)',
                boxShadow: sel ? `0 0 18px rgba(${opt.rgb},0.2)` : 'none',
              }}
            >
              <div className="flex items-center gap-2 shrink-0 sm:w-full sm:gap-1.5">
                <span className="text-base sm:text-sm">{opt.icon}</span>
                <span className="text-[12px] sm:text-[10px] font-bold" style={{ color: sel ? opt.color : 'var(--ui-text)' }}>{opt.label}</span>
              </div>
              <span className="text-[10px] sm:text-[8px] leading-snug" style={{ color: 'var(--ui-text-faint)' }}>{opt.sub}</span>
              {sel && <div className="ml-auto sm:hidden w-2 h-2 rounded-full shrink-0" style={{ background: opt.color }} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function NumberFields({ fields }: { fields: { label: string; value: number; set: (v: number) => void; min: number; step?: number }[] }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {fields.map(({ label, value, set, min, step }) => (
        <div key={label}>
          <label className="block text-[9px] uppercase tracking-wide font-bold mb-1" style={{ color: 'var(--ui-text-faint)' }}>
            {label}
          </label>
          <input
            type="number"
            value={value}
            onChange={e => set(Number(e.target.value))}
            min={min}
            step={step ?? 1}
            className="w-full rounded-lg text-center text-sm font-bold px-2 py-2 outline-none transition-all [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
            style={{ background: 'var(--ui-surface-md)', border: '1px solid var(--ui-border-faint)', color: 'var(--ui-text)', caretColor: '#00d4ff' }}
            onFocus={e => (e.currentTarget.style.borderColor = 'rgba(0,212,255,0.4)')}
            onBlur={e => (e.currentTarget.style.borderColor = 'var(--ui-border-faint)')}
          />
        </div>
      ))}
    </div>
  );
}

const MODES = [
  {
    id: 'join' as const,
    label: 'Join Table',
    sub: 'Enter a code to join a friend\'s game',
    icon: '♠',
    color: '#00d4ff',
    rgb: '0,212,255',
    grad: 'linear-gradient(135deg, rgba(0,212,255,0.12) 0%, rgba(14,165,233,0.05) 100%)',
    btnLabel: 'Join Table →',
    btnGrad: 'linear-gradient(135deg, #00d4ff, #0ea5e9)',
    btnColor: '#000',
  },
  {
    id: 'create' as const,
    label: 'Create Table',
    sub: 'Set up your own private poker room',
    icon: '⊞',
    color: '#a855f7',
    rgb: '168,85,247',
    grad: 'linear-gradient(135deg, rgba(168,85,247,0.12) 0%, rgba(109,40,217,0.05) 100%)',
    btnLabel: 'Create Table →',
    btnGrad: 'linear-gradient(135deg, #7c3aed, #6d28d9)',
    btnColor: '#fff',
  },
  {
    id: 'bot' as const,
    label: 'Bot Table',
    sub: 'Play solo against 7 AI opponents',
    icon: '◈',
    color: '#22c55e',
    rgb: '34,197,94',
    grad: 'linear-gradient(135deg, rgba(34,197,94,0.12) 0%, rgba(21,128,61,0.05) 100%)',
    btnLabel: '◈ Start Bot Table →',
    btnGrad: 'linear-gradient(135deg, #16a34a, #15803d)',
    btnColor: '#fff',
  },
];

export default function Home() {
  const { socket, playerName, setPlayerName, deviceId } = useSocket();
  const [activeMode, setActiveMode] = useState<Mode>(null);
  const [themePanelOpen, setThemePanelOpen] = useState(false);

  // Always start blank — saved name is shown as placeholder hint only
  const [inputName, setInputName] = useState('');

  const [joinCode, setJoinCode] = useState('');
  const [deckType, setDeckType] = useState<DeckType>('regular');
  const [smallBlind, setSmallBlind] = useState(5);
  const [bigBlind, setBigBlind] = useState(10);
  const [startingChips, setStartingChips] = useState(1000);
  const [difficulty, setDifficulty] = useState<Difficulty>('medium');

  // Resolve the name to use: typed value, or fall back to saved name if blank
  const resolvedName = inputName.trim() || playerName.trim();

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedName || joinCode.length !== 6 || !socket) return;
    setPlayerName(resolvedName);
    socket.emit('join-room', { code: joinCode.toUpperCase(), name: resolvedName, deviceId });
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedName || !socket) return;
    setPlayerName(resolvedName);
    socket.emit('create-room', {
      name: resolvedName,
      mode: 'regular',
      deckType,
      smallBlind,
      bigBlind,
      startingChips,
      deviceId,
    });
  };

  const handleBot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!resolvedName || !socket) return;
    setPlayerName(resolvedName);
    socket.emit('create-bot-table', { name: resolvedName, deckType, smallBlind, bigBlind, startingChips, deviceId, difficulty });
  };

  const modeInfo = MODES.find(m => m.id === activeMode);
  const canSubmit = resolvedName.length > 0;
  const canJoin = canSubmit && joinCode.length === 6;

  return (
    <div className="min-h-screen flex flex-col items-center justify-start pt-[5vh] sm:pt-[10vh] pb-8 sm:pb-12 px-3 sm:px-4 relative overflow-hidden">

      {/* Theme fade overlay — dims the custom background ~40% on the home screen */}
      <div className="pointer-events-none absolute inset-0" style={{ background: 'rgba(0,0,0,0.42)', zIndex: 0 }} />

      {/* Background blobs */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -top-40 -left-40 w-[500px] h-[500px] rounded-full opacity-30"
          style={{ background: 'radial-gradient(circle, #1a4dff 0%, transparent 70%)', filter: 'blur(60px)' }} />
        <div className="absolute -bottom-40 -right-40 w-[500px] h-[500px] rounded-full opacity-22"
          style={{ background: 'radial-gradient(circle, #ff2d78 0%, transparent 70%)', filter: 'blur(60px)' }} />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] opacity-[0.12]"
          style={{ background: 'radial-gradient(ellipse, #00d4ff 0%, transparent 60%)', filter: 'blur(80px)' }} />
      </div>

      {/* Watermarks */}
      <div className="pointer-events-none absolute inset-0 select-none overflow-hidden">
        <span className="absolute top-8 left-8 text-[160px] font-black opacity-[0.035] text-white -rotate-12">♠</span>
        <span className="absolute top-4 right-6 text-[140px] font-black opacity-[0.035] text-white rotate-12">♥</span>
        <span className="absolute bottom-6 left-4 text-[140px] font-black opacity-[0.035] text-white rotate-12">♦</span>
        <span className="absolute bottom-8 right-8 text-[160px] font-black opacity-[0.035] text-white -rotate-12">♣</span>
      </div>

      {/* Theme button — top-right corner */}
      <button
        onClick={() => setThemePanelOpen(true)}
        className="absolute top-4 right-4 z-20 w-8 h-8 flex items-center justify-center rounded-xl border transition-all"
        style={{ background: 'var(--ui-surface-md)', borderColor: 'var(--ui-border)', color: 'var(--ui-text-dim)' }}
        title="Themes"
      >
        <Palette className="w-4 h-4" />
      </button>

      <ThemePanel open={themePanelOpen} onClose={() => setThemePanelOpen(false)} />

      <div className="relative z-10 w-full max-w-2xl flex flex-col items-center gap-4 sm:gap-6">

        {/* Logo */}
        <div className="text-center">
          <a href="https://zlingpoker.s.gy/" target="_blank" rel="noreferrer" className="inline-flex items-baseline gap-0.5 mb-1 cursor-pointer">
            <span className="text-3xl sm:text-5xl font-black tracking-tight leading-none"
              style={{ color: '#00d4ff', textShadow: '0 0 40px rgba(0,212,255,0.6)' }}>ZLING</span>
            <span className="text-3xl sm:text-5xl font-black tracking-tight leading-none"
              style={{ color: '#ff2d78', textShadow: '0 0 40px rgba(255,45,120,0.6)' }}>POKER</span>
          </a>
          <p className="text-[9px] sm:text-[11px] uppercase tracking-[0.45em] font-semibold" style={{ color: 'var(--ui-text-muted)' }}>
            Private Table Poker
          </p>
        </div>

        {/* Name input */}
        <div className="w-full max-w-sm">
          <NameInput
            value={inputName}
            onChange={setInputName}
            placeholder={playerName ? `${playerName} (saved)` : 'Enter display name…'}
          />
        </div>

        {/* Mode cards */}
        <div className="w-full flex flex-col sm:grid sm:grid-cols-3 gap-2 sm:gap-3">
          {MODES.map(m => {
            const isActive = activeMode === m.id;
            return (
              <motion.button
                key={m.id}
                onClick={() => setActiveMode(isActive ? null : m.id)}
                whileTap={{ scale: 0.98 }}
                transition={{ duration: 0.1 }}
                className="relative w-full rounded-xl overflow-hidden text-left transition-all duration-200"
                style={{
                  background: isActive ? m.grad : 'var(--ui-surface)',
                  border: `1.5px solid ${isActive ? m.color : 'var(--ui-border-faint)'}`,
                  boxShadow: isActive ? `0 0 24px rgba(${m.rgb},0.2)` : 'none',
                }}
              >
                {/* Mobile layout: horizontal bar */}
                <div className="flex sm:hidden items-center gap-0">
                  <div className="w-1 self-stretch rounded-l-xl shrink-0 transition-all duration-200"
                    style={{ background: isActive ? m.color : 'var(--ui-border-faint)' }} />
                  <div className="flex items-center gap-3 flex-1 px-3 py-3">
                    <span className="text-xl shrink-0" style={{ color: isActive ? m.color : 'var(--ui-text-dim)' }}>{m.icon}</span>
                    <div className="flex-1 min-w-0">
                      <div className="text-[12px] font-black uppercase tracking-wide leading-tight"
                        style={{ color: isActive ? m.color : 'var(--ui-text)' }}>
                        {m.label}
                      </div>
                      <div className="text-[10px] mt-0.5 leading-tight" style={{ color: 'var(--ui-text-dim)' }}>
                        {m.sub}
                      </div>
                    </div>
                    <div className="shrink-0 text-[10px] font-bold transition-all duration-200"
                      style={{ color: isActive ? m.color : 'var(--ui-text-ghost)' }}>
                      {isActive ? '▲' : '▶'}
                    </div>
                  </div>
                </div>

                {/* Desktop layout: vertical card */}
                <div className="hidden sm:flex flex-col items-center gap-2.5 p-5 text-center">
                  <div className="absolute top-0 left-0 right-0 h-0.5 rounded-t-xl transition-all duration-200"
                    style={{ background: isActive ? m.color : 'transparent', boxShadow: isActive ? `0 0 10px ${m.color}` : 'none' }} />
                  <span className="text-3xl leading-none" style={{ color: isActive ? m.color : 'var(--ui-text-icon)' }}>{m.icon}</span>
                  <div>
                    <div className="text-sm font-black uppercase tracking-widest mb-0.5"
                      style={{ color: isActive ? m.color : 'var(--ui-text)' }}>
                      {m.label}
                    </div>
                    <div className="text-[10px] leading-snug" style={{ color: 'var(--ui-text-dim)' }}>{m.sub}</div>
                  </div>
                  {isActive && (
                    <div className="text-[9px] font-bold uppercase tracking-widest" style={{ color: m.color }}>▲ selected</div>
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>

        {/* Form panel */}
        <AnimatePresence mode="wait">
          {activeMode && modeInfo && (
            <motion.div
              key={activeMode}
              initial={{ opacity: 0, y: -8, scale: 0.99 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.99 }}
              transition={{ duration: 0.18 }}
              className="w-full rounded-2xl overflow-hidden"
              style={{
                background: 'var(--ui-surface)',
                border: `1.5px solid rgba(${modeInfo.rgb},0.3)`,
                boxShadow: `0 0 40px rgba(${modeInfo.rgb},0.1), 0 16px 60px rgba(0,0,0,0.5)`,
              }}
            >
              <div className="flex items-center gap-2 px-4 py-2.5 sm:px-6 sm:py-4" style={{ borderBottom: '1px solid var(--ui-divider)' }}>
                <div className="w-1 h-4 rounded-full" style={{ background: modeInfo.color }} />
                <span className="text-[11px] sm:text-sm font-black uppercase tracking-widest" style={{ color: modeInfo.color }}>
                  {modeInfo.label}
                </span>
              </div>

              <div className="p-4 sm:p-6">
                {/* ── Join ── */}
                {activeMode === 'join' && (
                  <form onSubmit={handleJoin} className="flex flex-col gap-3 sm:gap-4">
                    <div>
                      <label className="block text-[9px] sm:text-[10px] uppercase tracking-[0.25em] font-bold mb-1.5"
                        style={{ color: 'var(--ui-text-dim)' }}>
                        Room Code
                      </label>
                      <input
                        type="text"
                        placeholder="AK3QJ2"
                        value={joinCode}
                        onChange={e => setJoinCode(e.target.value.toUpperCase().replace(/[^0-9JQKA]/g, ''))}
                        maxLength={6}
                        autoFocus
                        className="w-full rounded-xl text-center font-mono font-black text-2xl sm:text-3xl tracking-[0.4em] uppercase px-3 py-2.5 sm:py-4 outline-none transition-all"
                        style={{ background: 'var(--ui-surface-md)', border: '1.5px solid var(--ui-border-faint)', color: 'var(--ui-text)', caretColor: '#00d4ff' }}
                        onFocus={e => (e.currentTarget.style.borderColor = 'rgba(0,212,255,0.5)')}
                        onBlur={e => (e.currentTarget.style.borderColor = 'var(--ui-border-faint)')}
                      />
                      <p className="text-center mt-1 text-[9px]" style={{ color: 'var(--ui-text-ghost)' }}>
                        Characters: 0–9, J, Q, K, A
                      </p>
                    </div>
                    <button type="submit" disabled={!canJoin}
                      className="w-full py-2.5 sm:py-3.5 rounded-xl font-black text-sm uppercase tracking-widest transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed hover:brightness-110"
                      style={{ background: modeInfo.btnGrad, color: modeInfo.btnColor, boxShadow: `0 4px 20px rgba(${modeInfo.rgb},0.4)` }}>
                      {modeInfo.btnLabel}
                    </button>
                  </form>
                )}

                {/* ── Create ── */}
                {activeMode === 'create' && (
                  <form onSubmit={handleCreate} className="flex flex-col gap-3 sm:gap-5">
                    <DeckPicker value={deckType} onChange={setDeckType} />
                    <NumberFields fields={[
                      { label: 'Sm Blind', value: smallBlind, set: setSmallBlind, min: 1 },
                      { label: 'Bg Blind', value: bigBlind, set: setBigBlind, min: 2 },
                      { label: 'Starting Balance', value: startingChips, set: setStartingChips, min: 100, step: 100 },
                    ]} />
                    <button type="submit" disabled={!canSubmit}
                      className="w-full py-2.5 sm:py-3.5 rounded-xl font-black text-sm uppercase tracking-widest transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed hover:brightness-110"
                      style={{ background: modeInfo.btnGrad, color: modeInfo.btnColor, boxShadow: `0 4px 20px rgba(${modeInfo.rgb},0.4)` }}>
                      {modeInfo.btnLabel}
                    </button>
                  </form>
                )}

                {/* ── Bot ── */}
                {activeMode === 'bot' && (
                  <form onSubmit={handleBot} className="flex flex-col gap-3 sm:gap-5">
                    <DifficultyPicker value={difficulty} onChange={setDifficulty} />
                    <DeckPicker value={deckType} onChange={setDeckType} />
                    <NumberFields fields={[
                      { label: 'Sm Blind', value: smallBlind, set: setSmallBlind, min: 1 },
                      { label: 'Bg Blind', value: bigBlind, set: setBigBlind, min: 2 },
                      { label: 'Starting Balance', value: startingChips, set: setStartingChips, min: 100, step: 100 },
                    ]} />
                    <button type="submit" disabled={!canSubmit}
                      className="w-full py-2.5 sm:py-3.5 rounded-xl font-black text-sm uppercase tracking-widest transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed hover:brightness-110"
                      style={{ background: modeInfo.btnGrad, color: modeInfo.btnColor, boxShadow: `0 4px 20px rgba(${modeInfo.rgb},0.4)` }}>
                      {modeInfo.btnLabel}
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        <p className="text-[10px]" style={{ color: 'var(--ui-text-ghost)' }}>
          Share the room code with friends to play together
        </p>
      </div>
    </div>
  );
}
