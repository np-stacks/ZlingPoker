import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Check, Upload, Trash2, Sun, Moon } from 'lucide-react';
import { useTheme } from '@/context/ThemeContext';
import { useSocket } from '@/context/SocketContext';
import {
  BACKGROUND_OPTIONS, CARD_BACK_OPTIONS, FELT_OPTIONS, NAME_TAG_OPTIONS,
  BackgroundId, CardBackId, FeltId, NameTagId,
} from '@/lib/themes';

type Category = 'background' | 'cardback' | 'felt' | 'nametag';

const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'background', label: 'Background' },
  { id: 'cardback', label: 'Card Backs' },
  { id: 'felt', label: 'Table Felt' },
  { id: 'nametag', label: 'Name Tag' },
];

const BG_TAG_STYLE: Record<string, { bg: string; text: string }> = {
  Dark:    { bg: 'var(--ui-tag-neutral-bg)',  text: 'var(--ui-tag-neutral-text)' },
  Light:   { bg: 'rgba(250,200,50,0.18)',     text: 'rgba(250,210,80,0.95)' },
  Vibrant: { bg: 'rgba(255,80,150,0.18)',     text: 'rgba(255,120,170,0.95)' },
  Scene:   { bg: 'rgba(50,200,120,0.18)',     text: 'rgba(80,220,150,0.95)' },
};

const BG_GROUPS: { tags: string[]; label: string; displayTag: string }[] = [
  { tags: ['Plain', 'Pattern'], label: 'Dark',    displayTag: 'Dark' },
  { tags: ['Light'],            label: 'Light',   displayTag: 'Light' },
  { tags: ['Vibrant'],          label: 'Vibrant', displayTag: 'Vibrant' },
  { tags: ['Scene'],            label: 'Scenes',  displayTag: 'Scene' },
];

function BgSwatch({ opt, selected, onSelect }: {
  opt: typeof BACKGROUND_OPTIONS[0];
  selected: boolean;
  onSelect: () => void;
}) {
  const tagStyle = BG_TAG_STYLE[opt.tag] ?? BG_TAG_STYLE.Dark;
  return (
    <button
      onClick={onSelect}
      className="group flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-all"
      style={{
        background: selected ? 'var(--ui-accent-tint)' : 'transparent',
        outline: selected ? '1.5px solid var(--ui-accent-outline)' : '1.5px solid transparent',
      }}
    >
      <div
        className="rounded-lg overflow-hidden relative"
        style={(() => {
          const isGrad = opt.preview.includes('gradient');
          if (opt.previewImage) {
            return {
              width: 68, height: 44,
              ...(isGrad
                ? { backgroundImage: `${opt.previewImage}, ${opt.preview}`, backgroundSize: opt.previewSize ? `${opt.previewSize}, auto` : '' }
                : { backgroundColor: opt.preview, backgroundImage: opt.previewImage, backgroundSize: opt.previewSize ?? '' }),
            };
          }
          return {
            width: 68, height: 44,
            ...(isGrad ? { backgroundImage: opt.preview } : { backgroundColor: opt.preview }),
          };
        })()}
      >
        {selected && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'var(--ui-swatch-overlay)' }}>
            <Check className="w-3.5 h-3.5 text-cyan-300" />
          </div>
        )}
      </div>
      <span
        className="text-[9px] font-bold uppercase tracking-wide leading-none text-center"
        style={{ color: selected ? 'var(--ui-accent-text)' : 'var(--ui-panel-label)', maxWidth: 72 }}
      >
        {opt.label}
      </span>
    </button>
  );
}

function CardBackSwatch({ opt, selected, onSelect }: {
  opt: typeof CARD_BACK_OPTIONS[0];
  selected: boolean;
  onSelect: () => void;
}) {
  const s = opt.style;
  const tagColor =
    opt.tag === 'Pattern' ? { bg: 'rgba(168,85,247,0.15)', text: 'rgba(192,132,252,0.9)' } :
    opt.tag === 'Luxury'  ? { bg: 'rgba(218,165,32,0.15)',  text: 'rgba(218,165,32,0.9)' } :
                            { bg: 'var(--ui-tag-neutral-bg)', text: 'var(--ui-tag-neutral-text)' };
  return (
    <button
      onClick={onSelect}
      className="group flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-all"
      style={{
        background: selected ? 'var(--ui-accent-tint)' : 'transparent',
        outline: selected ? '1.5px solid var(--ui-accent-outline)' : '1.5px solid transparent',
      }}
    >
      <div
        className="rounded-md relative overflow-hidden"
        style={{
          width: 42,
          height: 62,
          background: s.background,
          border: `1.5px solid ${s.borderColor}`,
          flexShrink: 0,
        }}
      >
        <div
          className="absolute rounded-sm"
          style={{
            inset: 3,
            border: `1px solid ${s.innerBorderColor}`,
          }}
        />
        <div
          className="absolute inset-0 flex items-center justify-center text-[14px]"
          style={{ opacity: s.glyphOpacity, color: s.glyphColor ?? '#fff' }}
        >
          🂠
        </div>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: s.patternImage,
            backgroundSize: s.patternSize ?? 'auto',
            opacity: 0.9,
          }}
        />
        {selected && (
          <div className="absolute inset-0 flex items-center justify-center rounded-md" style={{ background: 'var(--ui-swatch-overlay)' }}>
            <Check className="w-3 h-3 text-cyan-300" />
          </div>
        )}
      </div>
      <span
        className="text-[9px] font-bold uppercase tracking-wide leading-none text-center"
        style={{ color: selected ? 'var(--ui-accent-text)' : 'var(--ui-panel-label)' }}
      >
        {opt.label}
      </span>
    </button>
  );
}

const FELT_TAG_STYLE: Record<string, { bg: string; text: string }> = {
  Classic: { bg: 'var(--ui-tag-neutral-bg)', text: 'var(--ui-tag-neutral-text)' },
  Pattern: { bg: 'rgba(168,85,247,0.15)',    text: 'rgba(192,132,252,0.9)' },
  Luxury:  { bg: 'rgba(218,165,32,0.15)',    text: 'rgba(218,165,32,0.9)' },
  Special: { bg: 'rgba(255,80,150,0.15)',    text: 'rgba(255,120,170,0.9)' },
};

const FELT_GROUPS: { tag: string; label: string }[] = [
  { tag: 'Classic', label: 'Classic' },
  { tag: 'Pattern', label: 'Woven Patterns' },
  { tag: 'Luxury',  label: 'Luxury' },
  { tag: 'Special', label: 'Special' },
];

function FeltSwatch({ opt, selected, onSelect }: {
  opt: typeof FELT_OPTIONS[0];
  selected: boolean;
  onSelect: () => void;
}) {
  const tagStyle = FELT_TAG_STYLE[opt.tag] ?? FELT_TAG_STYLE.Classic;
  const hasOverlay = !!opt.previewOverlay;
  return (
    <button
      onClick={onSelect}
      className="group flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-all"
      style={{
        background: selected ? 'var(--ui-accent-tint)' : 'transparent',
        outline: selected ? '1.5px solid var(--ui-accent-outline)' : '1.5px solid transparent',
      }}
    >
      <div
        style={{
          width: 70,
          height: 44,
          borderRadius: 22,
          position: 'relative',
          overflow: 'hidden',
          border: `3px solid ${opt.rail}`,
          boxShadow: `0 0 0 1px ${opt.railGlow}, 0 3px 8px rgba(0,0,0,0.6)`,
          backgroundImage: hasOverlay
            ? `${opt.previewOverlay}, ${opt.previewBg.includes('gradient') ? opt.previewBg : `linear-gradient(135deg, ${opt.previewBg} 0%, ${opt.previewBg} 100%)`}`
            : undefined,
          backgroundSize: hasOverlay && opt.previewOverlaySize
            ? `${opt.previewOverlaySize}, cover`
            : undefined,
          backgroundColor: !hasOverlay ? opt.previewBg : undefined,
        }}
      >
        <div style={{
          position: 'absolute',
          inset: 2,
          borderRadius: 16,
          border: `1px solid ${opt.innerBorder}`,
          pointerEvents: 'none',
        }} />
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          opacity: 0.18,
          fontSize: 5,
          fontWeight: 900,
          letterSpacing: '0.15em',
          color: 'var(--ui-felt-watermark)',
          fontFamily: 'serif',
          pointerEvents: 'none',
        }}>
          ZLING
        </div>
        {selected && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'var(--ui-swatch-overlay)', borderRadius: 14 }}>
            <Check className="w-3 h-3 text-cyan-300" />
          </div>
        )}
      </div>
      <span
        className="text-[9px] font-bold uppercase tracking-wide leading-none text-center"
        style={{ color: selected ? 'var(--ui-accent-text)' : 'var(--ui-panel-label)', maxWidth: 74 }}
      >
        {opt.label}
      </span>
    </button>
  );
}

const NT_GROUP_STYLE: Record<string, { text: string; divider: string }> = {
  Default:  { text: 'var(--ui-panel-tab-text)', divider: 'var(--ui-divider)' },
  Classic:  { text: 'rgba(200,170,255,0.85)',   divider: 'rgba(200,170,255,0.14)' },
  Nature:   { text: 'rgba(80,220,140,0.85)',    divider: 'rgba(80,220,140,0.14)'  },
  World:    { text: 'rgba(255,200,80,0.85)',     divider: 'rgba(255,200,80,0.14)'  },
  Material: { text: 'rgba(200,200,220,0.85)',   divider: 'rgba(200,200,220,0.14)' },
  Themed:   { text: 'rgba(255,120,170,0.85)',   divider: 'rgba(255,120,170,0.14)' },
};

const NT_GROUPS: { tag: string; label: string }[] = [
  { tag: 'Default',  label: 'Default'  },
  { tag: 'Classic',  label: 'Classic'  },
  { tag: 'Nature',   label: 'Nature'   },
  { tag: 'World',    label: 'World'    },
  { tag: 'Material', label: 'Material' },
  { tag: 'Themed',   label: 'Themed'   },
];

function NameTagSwatch({ opt, selected, onSelect }: {
  opt: typeof NAME_TAG_OPTIONS[0];
  selected: boolean;
  onSelect: () => void;
}) {
  const isDefault = opt.id === 'none';
  // A value is a CSS image if it contains 'gradient' or 'url(' — solid hex/rgb are backgroundColor only
  const bgIsImage = !isDefault && (opt.background.includes('gradient') || opt.background.startsWith('url('));
  const previewBgImage = isDefault
    ? undefined
    : opt.backgroundPattern
      ? (bgIsImage ? `${opt.backgroundPattern}, ${opt.background}` : opt.backgroundPattern)
      : (bgIsImage ? opt.background : undefined);
  const previewBgColor = isDefault
    ? 'var(--ui-tag-neutral-bg)'
    : (!bgIsImage ? opt.background : undefined);
  const previewBgSize = opt.backgroundPatternSize
    ? (bgIsImage ? `${opt.backgroundPatternSize}, auto` : opt.backgroundPatternSize)
    : undefined;

  return (
    <button
      onClick={onSelect}
      className="group flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-all"
      style={{
        background: selected ? 'var(--ui-accent-tint)' : 'transparent',
        outline: selected ? '1.5px solid var(--ui-accent-outline)' : '1.5px solid transparent',
      }}
    >
      <div
        style={{
          width: 80,
          height: 44,
          position: 'relative',
          overflow: 'hidden',
          clipPath: opt.clipPath,
          backgroundImage: previewBgImage,
          backgroundSize: previewBgSize,
          backgroundColor: previewBgColor,
          border: `1.5px solid ${opt.borderColor}`,
          borderRadius: opt.clipPath ? undefined : 6,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 2,
          boxShadow: opt.glowColor ? `0 0 8px ${opt.glowColor}` : undefined,
        }}
      >
        <div style={{
          fontSize: 7,
          fontWeight: 800,
          color: isDefault ? 'var(--ui-panel-label)' : opt.textColor,
          letterSpacing: '0.04em',
          lineHeight: 1,
          textShadow: opt.glowColor ? `0 0 4px ${opt.glowColor}` : undefined,
        }}>
          Name
        </div>
        <div style={{
          fontSize: 6,
          fontWeight: 700,
          color: isDefault ? 'rgba(255,200,50,0.6)' : (opt.chipColor ?? opt.textColor),
          fontFamily: 'monospace',
          lineHeight: 1,
        }}>
          $1,000
        </div>
        {selected && (
          <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'var(--ui-swatch-overlay)' }}>
            <Check className="w-3 h-3 text-cyan-300" />
          </div>
        )}
      </div>
      <span
        className="text-[9px] font-bold uppercase tracking-wide leading-none text-center"
        style={{ color: selected ? 'var(--ui-accent-text)' : 'var(--ui-panel-label)', maxWidth: 84 }}
      >
        {opt.label}
      </span>
    </button>
  );
}

interface ThemePanelProps {
  open: boolean;
  onClose: () => void;
}

export function ThemePanel({ open, onClose }: ThemePanelProps) {
  const { theme, setMode, setBackground, setCardBack, setFelt, customBgUrl, setCustomBackground, nameTagId, setNameTag } = useTheme();
  const { socket } = useSocket();
  const [category, setCategory] = useState<Category>('background');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleCustomUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target?.result as string;
      setCustomBackground(url);
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleNameTagSelect = (id: NameTagId) => {
    setNameTag(id);
    socket?.emit('set-name-tag', { nameTagId: id });
  };

  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open, onClose]);

  const isLocalOnly = category !== 'nametag';

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            ref={panelRef}
            key="theme-sidebar"
            initial={{ x: '100%', opacity: 0 }}
            animate={{ x: 0, opacity: 1 }}
            exit={{ x: '100%', opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.25, 0.46, 0.45, 0.94] }}
            className="fixed top-0 right-0 bottom-0 z-[60] flex flex-col border-l shadow-2xl"
            style={{
              width: 360,
              background: 'var(--ui-panel-modal)',
              borderColor: 'var(--ui-border)',
            }}
            onClick={e => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center gap-3 px-5 py-4 border-b shrink-0" style={{ borderColor: 'var(--ui-divider)' }}>
              <div className="flex items-center gap-2">
                <span className="text-lg select-none">🎨</span>
                <span className="font-black text-sm uppercase tracking-widest" style={{ color: 'var(--ui-text)' }}>Themes</span>
              </div>
              <button
                onClick={onClose}
                className="ml-auto w-6 h-6 rounded-lg flex items-center justify-center transition-colors hover:bg-white/10"
                style={{ color: 'var(--ui-text-dim)' }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Dark / Light mode toggle */}
            <div className="px-5 py-3 border-b shrink-0" style={{ borderColor: 'var(--ui-divider)' }}>
              <div
                className="flex rounded-xl overflow-hidden"
                style={{ background: 'var(--ui-panel-tab-bg)', border: '1px solid var(--ui-border-dim)' }}
              >
                <button
                  onClick={() => setMode('dark')}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[10px] font-bold uppercase tracking-wide transition-all rounded-l-xl"
                  style={
                    theme.mode === 'dark'
                      ? { background: 'var(--ui-accent-tint)', color: 'var(--ui-accent-text)', outline: '1px solid var(--ui-accent-outline)' }
                      : { color: 'var(--ui-panel-tab-text)' }
                  }
                >
                  <Moon className="w-3 h-3" />
                  Dark
                </button>
                <button
                  onClick={() => setMode('light')}
                  className="flex-1 flex items-center justify-center gap-1.5 py-2 text-[10px] font-bold uppercase tracking-wide transition-all rounded-r-xl"
                  style={
                    theme.mode === 'light'
                      ? { background: 'var(--ui-accent-tint)', color: 'var(--ui-accent-text)', outline: '1px solid var(--ui-accent-outline)' }
                      : { color: 'var(--ui-panel-tab-text)' }
                  }
                >
                  <Sun className="w-3 h-3" />
                  Light
                </button>
              </div>
            </div>

            {/* Category tabs */}
            <div className="flex gap-1 px-4 py-2.5 border-b shrink-0" style={{ borderColor: 'var(--ui-divider)' }}>
              {CATEGORIES.map(cat => (
                <button
                  key={cat.id}
                  onClick={() => setCategory(cat.id)}
                  className="flex-1 py-1.5 rounded-lg text-[9px] font-bold uppercase tracking-wide transition-all"
                  style={
                    category === cat.id
                      ? { background: 'var(--ui-accent-tint)', color: 'var(--ui-accent-text)', outline: '1px solid var(--ui-accent-outline)' }
                      : { background: 'var(--ui-panel-tab-bg)', color: 'var(--ui-panel-tab-text)' }
                  }
                >
                  {cat.label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="overflow-y-auto flex-1" style={{ scrollbarWidth: 'thin', scrollbarColor: 'var(--ui-scrollbar-thumb) transparent' }}>

              {/* ── Background ── */}
              {category === 'background' && (
                <div className="p-4 flex flex-col gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: 'rgba(255,200,80,0.9)' }}>Your Image</span>
                      <div className="flex-1 h-px" style={{ background: 'rgba(255,200,80,0.18)' }} />
                    </div>
                    <div className="flex items-start gap-2 flex-wrap">
                      {customBgUrl && (
                        <button
                          onClick={() => setBackground('custom')}
                          className="flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-all"
                          style={{
                            background: theme.backgroundId === 'custom' ? 'var(--ui-accent-tint)' : 'transparent',
                            outline: theme.backgroundId === 'custom' ? '1.5px solid var(--ui-accent-outline)' : '1.5px solid transparent',
                          }}
                        >
                          <div
                            className="rounded-lg overflow-hidden relative"
                            style={{ width: 56, height: 37, backgroundImage: `url("${customBgUrl}")`, backgroundSize: 'cover', backgroundPosition: 'center' }}
                          >
                            {theme.backgroundId === 'custom' && (
                              <div className="absolute inset-0 flex items-center justify-center" style={{ background: 'var(--ui-swatch-overlay)' }}>
                                <Check className="w-3.5 h-3.5 text-cyan-300" />
                              </div>
                            )}
                          </div>
                          <span className="text-[9px] font-bold uppercase tracking-wide leading-none" style={{ color: theme.backgroundId === 'custom' ? 'var(--ui-accent-text)' : 'var(--ui-panel-label)' }}>
                            Active
                          </span>
                        </button>
                      )}
                      <label
                        className="flex flex-col items-center gap-1.5 p-1.5 rounded-xl cursor-pointer transition-all hover:bg-white/5"
                        style={{ outline: '1.5px dashed var(--ui-upload-border)' }}
                      >
                        <div
                          className="rounded-lg flex items-center justify-center"
                          style={{ width: 56, height: 37, background: 'var(--ui-surface)' }}
                        >
                          <Upload className="w-4 h-4" style={{ color: 'var(--ui-panel-label)' }} />
                        </div>
                        <span className="text-[9px] font-bold uppercase tracking-wide leading-none" style={{ color: 'var(--ui-panel-tab-text)' }}>
                          {customBgUrl ? 'Replace' : 'Upload'}
                        </span>
                        <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleCustomUpload} />
                      </label>
                      {customBgUrl && (
                        <button
                          onClick={() => setCustomBackground(null)}
                          className="flex flex-col items-center gap-1.5 p-1.5 rounded-xl transition-all hover:bg-red-500/10"
                          style={{ outline: '1.5px solid transparent' }}
                        >
                          <div
                            className="rounded-lg flex items-center justify-center"
                            style={{ width: 56, height: 37, background: 'var(--ui-surface)' }}
                          >
                            <Trash2 className="w-4 h-4" style={{ color: 'rgba(255,80,80,0.6)' }} />
                          </div>
                          <span className="text-[9px] font-bold uppercase tracking-wide leading-none" style={{ color: 'rgba(255,80,80,0.5)' }}>
                            Remove
                          </span>
                        </button>
                      )}
                    </div>
                  </div>

                  {BG_GROUPS.map(group => {
                    const opts = BACKGROUND_OPTIONS.filter(o => group.tags.includes(o.tag));
                    if (opts.length === 0) return null;
                    const tagStyle = BG_TAG_STYLE[group.displayTag] ?? BG_TAG_STYLE.Dark;
                    return (
                      <div key={group.displayTag}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: tagStyle.text }}>
                            {group.label}
                          </span>
                          <div className="flex-1 h-px" style={{ background: tagStyle.bg }} />
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {opts.map(opt => (
                            <BgSwatch
                              key={opt.id}
                              opt={opt}
                              selected={theme.backgroundId === opt.id}
                              onSelect={() => setBackground(opt.id as BackgroundId)}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ── Card Backs ── */}
              {category === 'cardback' && (
                <div className="p-4">
                  <p className="text-[11px] mb-3" style={{ color: 'var(--ui-text-dim)' }}>
                    Changes the design shown on face-down cards during gameplay.
                  </p>
                  <div className="grid grid-cols-4 gap-1">
                    {CARD_BACK_OPTIONS.map(opt => (
                      <CardBackSwatch
                        key={opt.id}
                        opt={opt}
                        selected={theme.cardBackId === opt.id}
                        onSelect={() => setCardBack(opt.id as CardBackId)}
                      />
                    ))}
                  </div>
                </div>
              )}

              {/* ── Table Felt ── */}
              {category === 'felt' && (
                <div className="p-4 flex flex-col gap-4">
                  <p className="text-[11px]" style={{ color: 'var(--ui-text-dim)' }}>
                    Changes the fabric, color, and pattern of the poker table surface.
                  </p>
                  {FELT_GROUPS.map(group => {
                    const opts = FELT_OPTIONS.filter(o => o.tag === group.tag);
                    if (opts.length === 0) return null;
                    const tagStyle = FELT_TAG_STYLE[group.tag] ?? FELT_TAG_STYLE.Classic;
                    return (
                      <div key={group.tag}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: tagStyle.text }}>
                            {group.label}
                          </span>
                          <div className="flex-1 h-px" style={{ background: tagStyle.bg }} />
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {opts.map(opt => (
                            <FeltSwatch
                              key={opt.id}
                              opt={opt}
                              selected={(theme.feltId ?? 'green') === opt.id}
                              onSelect={() => setFelt(opt.id as FeltId)}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ── Name Tag ── */}
              {category === 'nametag' && (
                <div className="p-4 flex flex-col gap-4">
                  <p className="text-[11px]" style={{ color: 'var(--ui-text-dim)' }}>
                    Choose the shape and style of your name tag on the table. Visible to all players.
                  </p>
                  {NT_GROUPS.map(group => {
                    const opts = NAME_TAG_OPTIONS.filter(o => o.tag === group.tag);
                    if (opts.length === 0) return null;
                    const style = NT_GROUP_STYLE[group.tag] ?? NT_GROUP_STYLE.Themed;
                    return (
                      <div key={group.tag}>
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-[9px] font-black uppercase tracking-widest" style={{ color: style.text }}>
                            {group.label}
                          </span>
                          <div className="flex-1 h-px" style={{ background: style.divider }} />
                        </div>
                        <div className="grid grid-cols-3 gap-1">
                          {opts.map(opt => (
                            <NameTagSwatch
                              key={opt.id}
                              opt={opt}
                              selected={nameTagId === opt.id}
                              onSelect={() => handleNameTagSelect(opt.id as NameTagId)}
                            />
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

            </div>

            {/* Footer */}
            <div className="px-5 py-3 border-t shrink-0 flex items-center gap-2" style={{ borderColor: 'var(--ui-divider)' }}>
              {isLocalOnly ? (
                <span className="text-[9px]" style={{ color: 'var(--ui-text-dim)' }}>
                  Background, card backs, and felt are saved to this device only
                </span>
              ) : (
                <span className="text-[9px]" style={{ color: 'rgba(0,212,255,0.45)' }}>
                  Name tag is synced and visible to everyone at the table
                </span>
              )}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
