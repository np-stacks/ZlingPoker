import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useSocket } from '@/context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import { SmilePlus, Upload, X, Pencil, Check, BellOff, Bell } from 'lucide-react';

const IMAGE_STORAGE_KEY = 'zling_custom_images';
const REACTIONS_MUTED_KEY = 'zling_reactions_muted';
const IMAGE_MAX_DIM = 200;

const RANKS = ['A','2','3','4','5','6','7','8','9','10','J','Q','K'];
const SUITS: { sym: string; color: string }[] = [
  { sym: '♠', color: '#e2e8f0' },
  { sym: '♥', color: '#f87171' },
  { sym: '♦', color: '#fb923c' },
  { sym: '♣', color: '#86efac' },
];

const ALL_CARDS = SUITS.flatMap(({ sym, color }) =>
  RANKS.map(r => ({ label: `${r}${sym}`, color }))
);

const EMOJI_CATEGORIES = [
  {
    label: '😀 Faces',
    emojis: ['😂','🤣','😭','😱','😤','😎','🥸','🤩','😏','🥹','😬','🤯','🫡','🥳','😈','😇','🫠','🙃'],
  },
  {
    label: '👋 Gestures',
    emojis: ['👏','👍','👎','🙌','🤌','🫶','👋','🤙','🫵','✌️','🤞','🫰','🤦','🤷','💪'],
  },
  {
    label: '🎉 Hype',
    emojis: ['🎉','🎊','🏆','💰','🤑','🔥','⚡','💥','🚀','💎','👑','🌟','⭐','✨','💯'],
  },
  {
    label: '🃏 Poker',
    emojis: ['🃏','🎰','🎲','♠️','♥️','♦️','♣️','💸','🎴','🀄'],
  },
  {
    label: '❤️ Hearts',
    emojis: ['❤️','🧡','💛','💚','💙','💜','🖤','🤍','💔','💕','💘','💝'],
  },
  {
    label: '🐾 Animals',
    emojis: ['🦁','🐯','🦊','🐸','🐔','🦆','🦅','🦈','🐺','🦝','🐢','🦄','🐉','🦍'],
  },
  {
    label: '💀 Dark',
    emojis: ['💀','👻','🤡','😵','🤮','💩','🥀','🙄','😒','🗿','🫳','😐'],
  },
  { label: '🂠 Cards', emojis: [] },
  { label: '📸 Images', emojis: [] },
];

const CARDS_IDX = 7;
const IMAGES_IDX = 8;

interface CustomImage {
  id: string;
  name: string;
  data: string;
}

function loadCustomImages(): CustomImage[] {
  try {
    const raw = localStorage.getItem(IMAGE_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CustomImage[]) : [];
  } catch { return []; }
}

function saveCustomImages(images: CustomImage[]) {
  try { localStorage.setItem(IMAGE_STORAGE_KEY, JSON.stringify(images)); } catch {}
}

function resizeImageFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.naturalWidth;
        let h = img.naturalHeight;
        while (w > IMAGE_MAX_DIM || h > IMAGE_MAX_DIM) {
          w = Math.max(1, Math.floor(w / 2));
          h = Math.max(1, Math.floor(h / 2));
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('canvas')); return; }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.88));
      };
      img.onerror = () => reject(new Error('load'));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error('read'));
    reader.readAsDataURL(file);
  });
}

export function ReactionPanel({ disabled = false }: { disabled?: boolean }) {
  const { socket } = useSocket();
  const [open, setOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(0);
  const panelRef = useRef<HTMLDivElement>(null);
  const imgFileRef = useRef<HTMLInputElement>(null);

  const [locallyMuted, setLocallyMuted] = useState(() => {
    try { return localStorage.getItem(REACTIONS_MUTED_KEY) === 'true'; } catch { return false; }
  });
  const toggleLocalMute = () => setLocallyMuted(v => {
    const next = !v;
    try { localStorage.setItem(REACTIONS_MUTED_KEY, String(next)); } catch {}
    return next;
  });

  const [customImages, setCustomImages] = useState<CustomImage[]>(loadCustomImages);
  const [imgUploading, setImgUploading] = useState(false);
  const [imgError, setImgError] = useState('');
  const [editImgId, setEditImgId] = useState<string | null>(null);
  const [editImgName, setEditImgName] = useState('');

  useEffect(() => { saveCustomImages(customImages); }, [customImages]);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
        setEditImgId(null);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const sendReaction = useCallback((emoji: string) => {
    if (!socket || locallyMuted) return;
    socket.emit('send-reaction', { emoji });
  }, [socket, locallyMuted]);

  const sendImageReaction = useCallback((imageData: string) => {
    if (!socket || locallyMuted) return;
    socket.emit('send-reaction', { emoji: '🖼️', imageData });
  }, [socket, locallyMuted]);

  function handleImgUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';
    setImgError('');
    setImgUploading(true);
    resizeImageFile(file)
      .then(data => {
        const name = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
        const id = Math.random().toString(36).slice(2);
        setCustomImages(prev => [...prev, { id, name, data }]);
        setImgUploading(false);
      })
      .catch(() => { setImgError('Could not process image'); setImgUploading(false); });
  }

  function removeImg(id: string) {
    setCustomImages(prev => prev.filter(i => i.id !== id));
    if (editImgId === id) setEditImgId(null);
  }

  function saveImgName(id: string) {
    const name = editImgName.trim().slice(0, 24) || 'Image';
    setCustomImages(prev => prev.map(i => i.id === id ? { ...i, name } : i));
    setEditImgId(null);
  }

  const categories = EMOJI_CATEGORIES;

  if (disabled) return null;

  return (
    <div className="relative" ref={panelRef}>
      <button
        onClick={() => { setOpen(v => !v); setEditImgId(null); setImgError(''); }}
        className="w-8 h-8 flex items-center justify-center rounded-lg border transition-all"
        style={
          locallyMuted
            ? { background: 'rgba(255,255,255,0.04)', borderColor: 'rgba(255,255,255,0.08)', color: 'rgba(255,255,255,0.2)' }
            : open
            ? { background: 'rgba(0,212,255,0.15)', borderColor: 'rgba(0,212,255,0.4)', color: '#00d4ff' }
            : { background: 'rgba(255,255,255,0.06)', borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.4)' }
        }
        title={locallyMuted ? 'Reactions muted' : 'Reactions'}
      >
        <SmilePlus className="w-4 h-4" />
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
              width: 290,
              background: 'var(--ui-panel-modal)',
              borderColor: 'var(--ui-border)',
              backdropFilter: 'blur(12px)',
            }}
          >
            {/* Category tabs */}
            <div className="flex gap-0.5 p-1.5 border-b overflow-x-auto scrollbar-none" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              {categories.map((cat, i) => (
                <button
                  key={i}
                  onClick={() => setActiveCategory(i)}
                  className="shrink-0 text-[13px] px-2 py-1 rounded-lg transition-colors"
                  style={
                    activeCategory === i
                      ? { background: 'rgba(0,212,255,0.18)', color: '#00d4ff' }
                      : { color: 'rgba(255,255,255,0.4)', background: 'transparent' }
                  }
                >
                  {cat.label.split(' ')[0]}
                </button>
              ))}
            </div>

            {/* Emoji grid */}
            {activeCategory < CARDS_IDX && (
              <div className="p-2 grid grid-cols-9 gap-0.5" style={{ maxHeight: 160, overflowY: 'auto' }}>
                {categories[activeCategory].emojis.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => sendReaction(emoji)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-[18px] transition-all hover:bg-white/10 hover:scale-125 active:scale-100"
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            )}

            {/* Cards grid */}
            {activeCategory === CARDS_IDX && (
              <div className="p-2" style={{ maxHeight: 180, overflowY: 'auto' }}>
                {SUITS.map(({ sym, color }) => (
                  <div key={sym} className="flex flex-wrap gap-[3px] mb-1.5">
                    {RANKS.map(r => {
                      const label = `${r}${sym}`;
                      return (
                        <button
                          key={label}
                          onClick={() => sendReaction(label)}
                          className="h-6 px-1 rounded border font-bold transition-all hover:scale-110 active:scale-95"
                          style={{
                            fontSize: r === '10' ? 9 : 10,
                            color,
                            borderColor: 'rgba(255,255,255,0.12)',
                            background: 'rgba(255,255,255,0.05)',
                            minWidth: r === '10' ? 22 : 18,
                          }}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}

            {/* Images grid */}
            {activeCategory === IMAGES_IDX && (
              <div>
                {customImages.length > 0 && (
                  <div className="p-2 grid grid-cols-4 gap-1.5" style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {customImages.map(img =>
                      editImgId === img.id ? (
                        <div key={img.id} className="col-span-4 flex items-center gap-1">
                          <input
                            value={editImgName}
                            onChange={e => setEditImgName(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') saveImgName(img.id); if (e.key === 'Escape') setEditImgId(null); }}
                            className="flex-1 h-7 px-2 rounded-lg border text-[11px] bg-transparent outline-none"
                            style={{ borderColor: 'rgba(255,255,255,0.2)', color: '#fff' }}
                            maxLength={24}
                            autoFocus
                          />
                          <button onClick={() => saveImgName(img.id)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-green-500/20" style={{ color: '#4ade80' }}>
                            <Check className="w-3 h-3" />
                          </button>
                          <button onClick={() => setEditImgId(null)} className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-white/10" style={{ color: 'rgba(255,255,255,0.3)' }}>
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div key={img.id} className="relative group">
                          <button
                            onClick={() => sendImageReaction(img.data)}
                            className="w-full aspect-square rounded-lg border overflow-hidden transition-all hover:scale-105 active:scale-95 flex items-center justify-center"
                            style={{ borderColor: 'rgba(255,255,255,0.12)', background: 'rgba(255,255,255,0.04)' }}
                          >
                            <img src={img.data} alt={img.name} className="max-w-full max-h-full object-contain" />
                          </button>
                          <div className="text-center text-[8px] mt-0.5 truncate px-0.5" style={{ color: 'rgba(255,255,255,0.4)' }}>{img.name}</div>
                          <div className="absolute top-0.5 right-0.5 hidden group-hover:flex gap-0.5">
                            <button onClick={() => { setEditImgId(img.id); setEditImgName(img.name); }}
                              className="w-4 h-4 flex items-center justify-center rounded bg-black/60 hover:bg-blue-500/40"
                              style={{ color: 'rgba(255,255,255,0.7)' }}>
                              <Pencil className="w-2.5 h-2.5" />
                            </button>
                            <button onClick={() => removeImg(img.id)}
                              className="w-4 h-4 flex items-center justify-center rounded bg-black/60 hover:bg-red-500/40"
                              style={{ color: 'rgba(255,255,255,0.7)' }}>
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </div>
                        </div>
                      )
                    )}
                  </div>
                )}
                {customImages.length === 0 && (
                  <div className="px-3 py-4 text-center text-[11px]" style={{ color: 'rgba(255,255,255,0.3)' }}>
                    Upload images to use as reactions
                  </div>
                )}
                <div className="px-2 pb-2 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
                  <input ref={imgFileRef} type="file" accept="image/*" className="hidden" onChange={handleImgUpload} />
                  <button
                    onClick={() => imgFileRef.current?.click()}
                    disabled={imgUploading}
                    className="w-full mt-2 flex items-center justify-center gap-1.5 h-7 rounded-lg border text-[11px] font-bold transition-all hover:bg-white/8 disabled:opacity-40"
                    style={{ borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.45)' }}
                  >
                    <Upload className="w-3 h-3" />
                    {imgUploading ? 'Processing...' : 'Upload Image'}
                  </button>
                  {imgError && <p className="text-[10px] text-red-400 text-center mt-1">{imgError}</p>}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between px-3 py-1.5 border-t" style={{ borderColor: 'rgba(255,255,255,0.08)' }}>
              <span className="text-[10px]" style={{ color: 'rgba(255,255,255,0.25)' }}>
                {activeCategory < CARDS_IDX ? 'Reactions appear on everyone\'s screen' : ''}
              </span>
              <button
                onClick={toggleLocalMute}
                className="flex items-center gap-1 h-6 px-2 rounded-lg border text-[10px] font-bold transition-all"
                style={
                  locallyMuted
                    ? { background: 'rgba(239,68,68,0.12)', borderColor: 'rgba(239,68,68,0.35)', color: 'rgba(239,68,68,0.8)' }
                    : { background: 'rgba(255,255,255,0.05)', borderColor: 'rgba(255,255,255,0.12)', color: 'rgba(255,255,255,0.4)' }
                }
                title={locallyMuted ? 'Enable reactions' : 'Disable reactions locally'}
              >
                {locallyMuted ? <BellOff className="w-3 h-3" /> : <Bell className="w-3 h-3" />}
                {locallyMuted ? 'Muted' : 'Mute'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
