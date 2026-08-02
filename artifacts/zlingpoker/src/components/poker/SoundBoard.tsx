import React, { useState, useRef, useEffect } from 'react';
import { useSocket } from '@/context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import { playBuiltInSound } from '@/lib/audio';
import { Music2, Upload, X, VolumeX, Volume2, Pencil, Check } from 'lucide-react';

const STORAGE_KEY = 'zling_custom_sounds';

interface BuiltInSound {
  id: string;
  label: string;
  emoji: string;
}

const BUILT_IN_SOUNDS: BuiltInSound[] = [
  { id: 'airhorn',     label: 'Air Horn',     emoji: '📯' },
  { id: 'applause',   label: 'Applause',     emoji: '👏' },
  { id: 'sadtrombone',label: 'Sad Trombone', emoji: '😢' },
  { id: 'drumroll',   label: 'Drum Roll',    emoji: '🥁' },
  { id: 'winjingle',  label: 'Money',        emoji: '💰' },
  { id: 'fail',       label: 'FAHHH',        emoji: '💀' },
  { id: 'ding',       label: 'Fart',         emoji: '💨' },
  { id: 'bruh',       label: 'Bruh',         emoji: '😶' },
];

interface CustomSound {
  id: string;
  label: string;
  emoji: string;
  data: string;
}

interface SoundBoardProps {
  muted: boolean;
  onToggleMute: () => void;
  disabled?: boolean;
}

function loadFromStorage(): CustomSound[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Array<{ id: string; label: string; data: string; emoji?: string }>;
    return parsed.map(s => ({ ...s, emoji: s.emoji ?? '🎵' }));
  } catch {
    return [];
  }
}

function saveToStorage(sounds: CustomSound[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(sounds));
  } catch {}
}

export function SoundBoard({ muted, onToggleMute, disabled = false }: SoundBoardProps) {
  const { socket } = useSocket();
  const [open, setOpen] = useState(false);
  const [customSounds, setCustomSounds] = useState<CustomSound[]>(loadFromStorage);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const panelRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editEmoji, setEditEmoji] = useState('');

  // Anti-spam: exponential backoff (mirrors server logic)
  const spamNextAt    = useRef(0);
  const spamCooldown  = useRef(500);
  const [spamBlocked, setSpamBlocked] = useState(false);
  const spamBlockTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  function spamGuard(): boolean {
    const now = Date.now();
    if (now < spamNextAt.current) {
      spamCooldown.current = Math.min(spamCooldown.current + 750, 8000);
      spamNextAt.current = Math.max(spamNextAt.current, now + spamCooldown.current);
      setSpamBlocked(true);
      if (spamBlockTimer.current) clearTimeout(spamBlockTimer.current);
      spamBlockTimer.current = setTimeout(() => setSpamBlocked(false), 800);
      return false;
    }
    if (now > spamNextAt.current + 10000) spamCooldown.current = 500;
    spamNextAt.current = now + spamCooldown.current;
    return true;
  }

  useEffect(() => { saveToStorage(customSounds); }, [customSounds]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditingId(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  function playBuiltIn(s: BuiltInSound) {
    if (!socket) return;
    if (!spamGuard()) return;
    socket.emit('send-sound', { type: 'builtin', id: s.id, label: s.label, emoji: s.emoji });
  }

  function playCustom(sound: CustomSound) {
    if (!socket) return;
    if (!spamGuard()) return;
    socket.emit('send-sound', { type: 'custom', soundData: sound.data, label: sound.label, emoji: sound.emoji });
  }

  function startEdit(s: CustomSound) {
    setEditingId(s.id);
    setEditLabel(s.label);
    setEditEmoji(s.emoji);
  }

  function saveEdit(id: string) {
    const label = editLabel.trim().slice(0, 24) || 'Sound';
    const emoji = editEmoji.trim().slice(0, 4) || '🎵';
    setCustomSounds(prev => prev.map(s => s.id === id ? { ...s, label, emoji } : s));
    setEditingId(null);
  }

  function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    if (file.size > 800000) { setUploadError('File too large (max ~800 KB)'); return; }
    setUploading(true);
    setUploadError('');
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string;
      const audio = new Audio(dataUrl);
      audio.onloadedmetadata = () => {
        if (audio.duration > 8.5) {
          setUploadError('Sound must be 8 seconds or less');
          setUploading(false);
          return;
        }
        const label = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
        const id = Math.random().toString(36).slice(2);
        setCustomSounds(prev => [...prev, { id, label, emoji: '🎵', data: dataUrl }]);
        setUploading(false);
      };
      audio.onerror = () => { setUploadError('Could not read audio file'); setUploading(false); };
    };
    reader.onerror = () => { setUploadError('Upload failed'); setUploading(false); };
    reader.readAsDataURL(file);
  }

  function removeCustom(id: string) {
    setCustomSounds(prev => prev.filter(s => s.id !== id));
    if (editingId === id) setEditingId(null);
  }

  if (disabled) return null;

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => { setOpen(v => !v); setUploadError(''); setEditingId(null); }}
        className="w-8 h-8 flex items-center justify-center rounded-lg border transition-all"
        style={
          spamBlocked
            ? { background: 'rgba(251,146,60,0.2)', borderColor: 'rgba(251,146,60,0.5)', color: '#fb923c' }
            : open
            ? { background: 'rgba(255,45,120,0.15)', borderColor: 'rgba(255,45,120,0.4)', color: '#ff2d78' }
            : { background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.4)' }
        }
        title={spamBlocked ? 'Slow down…' : 'Soundboard'}
      >
        <Music2 className="w-4 h-4" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 8 }}
            transition={{ duration: 0.15 }}
            className="absolute bottom-10 right-0 z-50 rounded-xl border shadow-2xl overflow-hidden"
            style={{
              width: 280,
              background: 'var(--ui-panel-modal)',
              borderColor: 'rgba(255,255,255,0.12)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {/* Header */}
            <div className="px-3 py-2 border-b flex items-center justify-between gap-2" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              <span className="text-[11px] font-bold uppercase tracking-widest" style={{ color: '#ff2d78' }}>Soundboard</span>
              <div className="flex items-center gap-2">
                <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.3)' }}>plays for everyone</span>
                <button
                  onClick={onToggleMute}
                  className="flex items-center gap-1 h-5 px-1.5 rounded-lg border text-[10px] font-bold transition-all"
                  style={
                    muted
                      ? { background: 'rgba(255,45,120,0.18)', borderColor: 'rgba(255,45,120,0.4)', color: '#ff2d78' }
                      : { background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.4)' }
                  }
                  title={muted ? 'Unmute sounds' : 'Mute sounds'}
                >
                  {muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  {muted ? 'Muted' : 'Mute'}
                </button>
              </div>
            </div>

            {/* Built-in sounds */}
            <div className="p-2 grid grid-cols-4 gap-1.5">
              {BUILT_IN_SOUNDS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => playBuiltIn(s)}
                  className="flex flex-col items-center gap-0.5 py-2 px-1 rounded-lg border transition-all hover:scale-105 active:scale-95"
                  style={{ background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)' }}
                >
                  <span className="text-xl">{s.emoji}</span>
                  <span className="text-[9px] leading-tight text-center" style={{ color: 'rgba(255,255,255,0.45)' }}>{s.label}</span>
                </button>
              ))}
            </div>

            {/* Custom sounds */}
            {customSounds.length > 0 && (
              <div className="px-2 pb-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                <div className="text-[10px] uppercase tracking-widest pt-2 pb-1" style={{ color: 'rgba(255,255,255,0.3)' }}>
                  Your Uploads
                </div>
                <div className="flex flex-col gap-1">
                  {customSounds.map((s) =>
                    editingId === s.id ? (
                      <div key={s.id} className="flex items-center gap-1">
                        <input
                          value={editEmoji}
                          onChange={e => setEditEmoji(e.target.value)}
                          className="w-9 h-7 text-center rounded-lg border text-[14px] bg-transparent outline-none"
                          style={{ borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
                          maxLength={4}
                          placeholder="🎵"
                        />
                        <input
                          value={editLabel}
                          onChange={e => setEditLabel(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Enter') saveEdit(s.id); if (e.key === 'Escape') setEditingId(null); }}
                          className="flex-1 h-7 px-2 rounded-lg border text-[11px] bg-transparent outline-none"
                          style={{ borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
                          maxLength={24}
                          autoFocus
                        />
                        <button onClick={() => saveEdit(s.id)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-green-500/20" style={{ color: '#4ade80' }}>
                          <Check className="w-3 h-3" />
                        </button>
                        <button onClick={() => setEditingId(null)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/10" style={{ color: 'rgba(255,255,255,0.3)' }}>
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <div key={s.id} className="flex items-center gap-1">
                        <button
                          onClick={() => playCustom(s)}
                          className="flex-1 flex items-center gap-2 h-7 px-2 rounded-lg border text-left transition-all hover:scale-[1.02] active:scale-95"
                          style={{ background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)', fontSize: 11 }}
                        >
                          <span className="text-sm">{s.emoji}</span>
                          <span className="truncate">{s.label}</span>
                        </button>
                        <button onClick={() => startEdit(s)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/10" style={{ color: 'rgba(255,255,255,0.25)' }}>
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button onClick={() => removeCustom(s.id)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-red-500/20" style={{ color: 'rgba(255,255,255,0.25)' }}>
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>
            )}

            {/* Upload */}
            <div className="px-2 pb-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              <input ref={fileInputRef} type="file" accept="audio/*" className="hidden" onChange={handleFileUpload} />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="w-full mt-2 flex items-center justify-center gap-1.5 h-7 rounded-lg border text-[11px] font-bold transition-all hover:bg-white/8 disabled:opacity-40"
                style={{ borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.45)' }}
              >
                <Upload className="w-3 h-3" />
                {uploading ? 'Processing...' : 'Upload Sound (max 8s)'}
              </button>
              {uploadError && <p className="text-[10px] text-red-400 text-center mt-1">{uploadError}</p>}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
