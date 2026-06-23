export type LightDark = 'dark' | 'light';

// ─── Name Tag options ─────────────────────────────────────────────────────────

export type NameTagId =
  | 'none'
  // Patterns (original 10)
  | 'stripes' | 'holographic' | 'marble' | 'neon' | 'gold-foil'
  | 'galaxy' | 'camo' | 'blueprint' | 'checkerboard' | 'candy'
  // Patterns (new 20)
  | 'road' | 'city' | 'science' | 'math' | 'sky' | 'sunset'
  | 'phone' | 'rain' | 'earth' | 'ocean' | 'lava' | 'ice'
  | 'desert' | 'forest' | 'space' | 'toxic' | 'coral' | 'vintage'
  | 'aurora' | 'prism';

export interface NameTagOption {
  id: NameTagId;
  label: string;
  tag: 'Default' | 'Pattern';
  clipPath?: string;
  background: string;
  backgroundPattern?: string;
  backgroundPatternSize?: string;
  borderColor: string;
  textColor: string;
  chipColor?: string;
  glowColor?: string;
}

export const NAME_TAG_OPTIONS: NameTagOption[] = [
  {
    id: 'none',
    label: 'Default',
    tag: 'Default',
    background: 'var(--ui-seat-bg)',
    borderColor: 'rgba(255,255,255,0.1)',
    textColor: 'var(--ui-text)',
  },

  // ── Patterns ───────────────────────────────────────────────────────────────
  {
    id: 'stripes',
    label: 'Stripes',
    tag: 'Pattern',
    background: 'repeating-linear-gradient(45deg, #ff4080 0px, #ff4080 8px, #ff8040 8px, #ff8040 16px, #ffcc00 16px, #ffcc00 24px, #40dd80 24px, #40dd80 32px, #40b8ff 32px, #40b8ff 40px, #9040ff 40px, #9040ff 48px)',
    borderColor: 'rgba(255,255,255,0.4)',
    textColor: '#ffffff',
    chipColor: '#ffffff',
    glowColor: 'rgba(255,255,255,0.15)',
  },
  {
    id: 'holographic',
    label: 'Holographic',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #ff0080 0%, #ff8000 15%, #ffff00 30%, #00ff80 45%, #0080ff 60%, #8000ff 75%, #ff0080 100%)',
    backgroundPattern: 'repeating-linear-gradient(60deg, rgba(255,255,255,0.08) 0px, rgba(255,255,255,0.08) 1px, transparent 1px, transparent 6px)',
    borderColor: 'rgba(255,255,255,0.5)',
    textColor: '#ffffff',
    chipColor: '#ffffff',
    glowColor: 'rgba(200,100,255,0.35)',
  },
  {
    id: 'marble',
    label: 'Marble',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #e8e4e0 0%, #d0ccc8 40%, #e8e4e0 60%, #c8c4c0 100%)',
    backgroundPattern: 'repeating-linear-gradient(70deg, rgba(80,70,60,0.08) 0px, rgba(80,70,60,0.08) 1px, transparent 1px, transparent 18px), repeating-linear-gradient(40deg, rgba(60,50,40,0.06) 0px, rgba(60,50,40,0.06) 1px, transparent 1px, transparent 22px)',
    borderColor: 'rgba(120,100,80,0.5)',
    textColor: '#2a2020',
    chipColor: '#402820',
    glowColor: 'rgba(120,100,80,0.2)',
  },
  {
    id: 'neon',
    label: 'Neon',
    tag: 'Pattern',
    background: '#04020c',
    backgroundPattern: 'linear-gradient(rgba(0,255,120,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(255,0,200,0.08) 1px, transparent 1px)',
    backgroundPatternSize: '16px 16px',
    borderColor: 'rgba(0,255,120,0.6)',
    textColor: '#00ff90',
    chipColor: '#40ffb0',
    glowColor: 'rgba(0,255,120,0.4)',
  },
  {
    id: 'gold-foil',
    label: 'Gold Foil',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #b8860b 0%, #daa520 20%, #ffd700 40%, #daa520 60%, #b8860b 80%, #ffd700 100%)',
    backgroundPattern: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 8px)',
    borderColor: 'rgba(255,230,100,0.7)',
    textColor: '#3a2000',
    chipColor: '#5a3000',
    glowColor: 'rgba(218,165,32,0.4)',
  },
  {
    id: 'galaxy',
    label: 'Galaxy',
    tag: 'Pattern',
    background: 'radial-gradient(ellipse at 30% 40%, #200860 0%, #0a0430 50%, #020108 100%)',
    backgroundPattern: 'radial-gradient(circle, rgba(255,255,255,0.65) 1px, transparent 1px)',
    backgroundPatternSize: '20px 20px',
    borderColor: 'rgba(140,80,220,0.6)',
    textColor: '#c8a0ff',
    chipColor: '#e0c8ff',
    glowColor: 'rgba(120,60,200,0.35)',
  },
  {
    id: 'camo',
    label: 'Camo',
    tag: 'Pattern',
    background: '#4a5a28',
    backgroundPattern: 'radial-gradient(ellipse at 20% 30%, #3a4a18 25%, transparent 26%), radial-gradient(ellipse at 60% 10%, #2a3a10 20%, transparent 21%), radial-gradient(ellipse at 80% 60%, #3a4a18 22%, transparent 23%), radial-gradient(ellipse at 40% 80%, #5a6a38 20%, transparent 21%)',
    borderColor: 'rgba(100,120,50,0.65)',
    textColor: '#e0f0c0',
    chipColor: '#ffffff',
    glowColor: 'rgba(80,100,40,0.25)',
  },
  {
    id: 'blueprint',
    label: 'Blueprint',
    tag: 'Pattern',
    background: '#0a1a40',
    backgroundPattern: 'linear-gradient(rgba(100,160,255,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(100,160,255,0.2) 1px, transparent 1px)',
    backgroundPatternSize: '12px 12px',
    borderColor: 'rgba(100,160,255,0.55)',
    textColor: '#80b8ff',
    chipColor: '#b0d0ff',
    glowColor: 'rgba(80,140,255,0.3)',
  },
  {
    id: 'checkerboard',
    label: 'Checkered',
    tag: 'Pattern',
    background: '#1a1a1a',
    backgroundPattern: 'repeating-conic-gradient(#2c2c2c 0% 25%, #0a0a0a 0% 50%)',
    backgroundPatternSize: '14px 14px',
    borderColor: 'rgba(255,255,255,0.3)',
    textColor: '#f0f0f0',
    chipColor: '#ffffff',
    glowColor: 'rgba(200,200,200,0.15)',
  },
  {
    id: 'candy',
    label: 'Candy',
    tag: 'Pattern',
    background: 'repeating-linear-gradient(90deg, #ff6eb4 0px, #ff6eb4 12px, #ffffff 12px, #ffffff 24px)',
    borderColor: 'rgba(255,180,220,0.7)',
    textColor: '#6a0030',
    chipColor: '#8b0040',
    glowColor: 'rgba(255,100,180,0.3)',
  },

  // ── New patterns ────────────────────────────────────────────────────────────
  {
    id: 'road',
    label: 'Road',
    tag: 'Pattern',
    background: 'linear-gradient(180deg, #2a2a2a 0%, #1a1a1a 100%)',
    backgroundPattern: 'repeating-linear-gradient(90deg, rgba(255,200,0,0.9) 0px, rgba(255,200,0,0.9) 12px, transparent 12px, transparent 30px)',
    backgroundPatternSize: '42px 3px',
    borderColor: 'rgba(255,200,0,0.5)',
    textColor: '#f0f0f0',
    chipColor: '#ffd700',
    glowColor: 'rgba(255,200,0,0.15)',
  },
  {
    id: 'city',
    label: 'City',
    tag: 'Pattern',
    background: '#050d1a',
    backgroundPattern: 'repeating-linear-gradient(0deg, rgba(255,200,80,0.22) 0px, rgba(255,200,80,0.22) 2px, transparent 2px, transparent 12px), repeating-linear-gradient(90deg, rgba(255,200,80,0.22) 0px, rgba(255,200,80,0.22) 2px, transparent 2px, transparent 14px)',
    backgroundPatternSize: '14px 14px',
    borderColor: 'rgba(255,200,80,0.4)',
    textColor: '#ffd060',
    chipColor: '#fff080',
    glowColor: 'rgba(255,180,60,0.2)',
  },
  {
    id: 'science',
    label: 'Science',
    tag: 'Pattern',
    background: '#020e14',
    backgroundPattern: 'radial-gradient(circle, rgba(0,220,180,0.55) 1.5px, transparent 1.5px)',
    backgroundPatternSize: '10px 10px',
    borderColor: 'rgba(0,220,180,0.55)',
    textColor: '#00ddb4',
    chipColor: '#80ffe8',
    glowColor: 'rgba(0,200,160,0.3)',
  },
  {
    id: 'math',
    label: 'Math',
    tag: 'Pattern',
    background: '#02080e',
    backgroundPattern: 'linear-gradient(rgba(100,160,255,0.14) 1px, transparent 1px), linear-gradient(90deg, rgba(100,160,255,0.14) 1px, transparent 1px), linear-gradient(rgba(100,160,255,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(100,160,255,0.05) 1px, transparent 1px)',
    backgroundPatternSize: '50px 50px, 50px 50px, 10px 10px, 10px 10px',
    borderColor: 'rgba(100,160,255,0.4)',
    textColor: '#80a8ff',
    chipColor: '#b0c8ff',
    glowColor: 'rgba(80,120,255,0.2)',
  },
  {
    id: 'sky',
    label: 'Sky',
    tag: 'Pattern',
    background: 'linear-gradient(180deg, #1a6abf 0%, #4a9de0 50%, #6abcf0 100%)',
    backgroundPattern: 'radial-gradient(ellipse at 20% 40%, rgba(255,255,255,0.4) 0%, transparent 40%), radial-gradient(ellipse at 72% 60%, rgba(255,255,255,0.3) 0%, transparent 35%)',
    borderColor: 'rgba(200,230,255,0.5)',
    textColor: '#ffffff',
    chipColor: '#e0f0ff',
    glowColor: 'rgba(100,180,255,0.25)',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #1a0628 0%, #6a1060 25%, #c04020 55%, #f08020 80%, #ffd040 100%)',
    backgroundPattern: 'repeating-linear-gradient(180deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 20px)',
    borderColor: 'rgba(255,150,50,0.65)',
    textColor: '#ffe0b0',
    chipColor: '#ffd060',
    glowColor: 'rgba(240,100,30,0.35)',
  },
  {
    id: 'phone',
    label: 'Phone',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #0a0a14 0%, #101826 100%)',
    backgroundPattern: 'linear-gradient(135deg, rgba(100,160,255,0.14) 0%, transparent 50%, rgba(80,140,220,0.08) 100%), repeating-linear-gradient(90deg, rgba(100,160,255,0.05) 0px, rgba(100,160,255,0.05) 1px, transparent 1px, transparent 18px)',
    borderColor: 'rgba(100,160,255,0.4)',
    textColor: '#a0c0ff',
    chipColor: '#c0d8ff',
    glowColor: 'rgba(80,140,255,0.25)',
  },
  {
    id: 'rain',
    label: 'Rain',
    tag: 'Pattern',
    background: '#060e18',
    backgroundPattern: 'repeating-linear-gradient(100deg, transparent 0px, transparent 4px, rgba(100,160,220,0.35) 4px, rgba(100,160,220,0.35) 5px, transparent 5px, transparent 14px)',
    backgroundPatternSize: '14px 40px',
    borderColor: 'rgba(80,140,200,0.5)',
    textColor: '#a0c4e8',
    chipColor: '#c0d8f8',
    glowColor: 'rgba(60,120,200,0.25)',
  },
  {
    id: 'earth',
    label: 'Earth',
    tag: 'Pattern',
    background: 'radial-gradient(ellipse at 40% 50%, #1a5a28 0%, #0a3050 50%, #080c28 100%)',
    backgroundPattern: 'radial-gradient(ellipse at 30% 40%, rgba(30,160,80,0.5) 0%, transparent 35%), radial-gradient(ellipse at 70% 60%, rgba(20,120,200,0.4) 0%, transparent 40%)',
    borderColor: 'rgba(60,180,100,0.5)',
    textColor: '#a0f0c0',
    chipColor: '#c0ffd8',
    glowColor: 'rgba(40,160,80,0.25)',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    tag: 'Pattern',
    background: 'linear-gradient(180deg, #001428 0%, #002448 50%, #001830 100%)',
    backgroundPattern: 'repeating-linear-gradient(180deg, transparent 0px, transparent 8px, rgba(0,160,220,0.14) 8px, rgba(0,160,220,0.14) 10px)',
    borderColor: 'rgba(0,160,220,0.5)',
    textColor: '#60c8f0',
    chipColor: '#a0e0ff',
    glowColor: 'rgba(0,140,200,0.3)',
  },
  {
    id: 'lava',
    label: 'Lava',
    tag: 'Pattern',
    background: '#0a0400',
    backgroundPattern: 'radial-gradient(ellipse at 50% 50%, rgba(200,60,0,0.45) 0%, transparent 60%), repeating-linear-gradient(45deg, rgba(255,80,0,0.1) 0px, rgba(255,80,0,0.1) 1px, transparent 1px, transparent 15px)',
    borderColor: 'rgba(255,80,0,0.7)',
    textColor: '#ff9040',
    chipColor: '#ffcc80',
    glowColor: 'rgba(220,60,0,0.4)',
  },
  {
    id: 'ice',
    label: 'Ice',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #c8e8ff 0%, #a0d0f8 50%, #d0f0ff 100%)',
    backgroundPattern: 'repeating-linear-gradient(30deg, rgba(255,255,255,0.5) 0px, rgba(255,255,255,0.5) 1px, transparent 1px, transparent 12px), repeating-linear-gradient(-30deg, rgba(180,220,255,0.35) 0px, rgba(180,220,255,0.35) 1px, transparent 1px, transparent 12px)',
    borderColor: 'rgba(160,200,240,0.6)',
    textColor: '#082040',
    chipColor: '#0a3060',
    glowColor: 'rgba(160,200,240,0.3)',
  },
  {
    id: 'desert',
    label: 'Desert',
    tag: 'Pattern',
    background: 'linear-gradient(180deg, #c8943a 0%, #a06820 50%, #c89040 100%)',
    backgroundPattern: 'repeating-linear-gradient(5deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 1px, transparent 1px, transparent 8px)',
    borderColor: 'rgba(200,150,60,0.6)',
    textColor: '#3a2000',
    chipColor: '#5a3000',
    glowColor: 'rgba(180,120,40,0.25)',
  },
  {
    id: 'forest',
    label: 'Forest',
    tag: 'Pattern',
    background: 'radial-gradient(ellipse at 50% 20%, #1a4a10 0%, #0a2808 60%, #060e04 100%)',
    backgroundPattern: 'radial-gradient(ellipse at 20% 30%, rgba(40,180,30,0.22) 0%, transparent 40%), radial-gradient(ellipse at 80% 70%, rgba(20,140,20,0.16) 0%, transparent 35%)',
    borderColor: 'rgba(60,200,50,0.5)',
    textColor: '#80f060',
    chipColor: '#b0ff90',
    glowColor: 'rgba(40,180,30,0.25)',
  },
  {
    id: 'space',
    label: 'Space',
    tag: 'Pattern',
    background: 'radial-gradient(ellipse at 30% 50%, #180a28 0%, #080418 60%, #020108 100%)',
    backgroundPattern: 'radial-gradient(circle, rgba(255,255,255,0.8) 1px, transparent 1px)',
    backgroundPatternSize: '15px 15px',
    borderColor: 'rgba(160,80,255,0.5)',
    textColor: '#e0c0ff',
    chipColor: '#f0d8ff',
    glowColor: 'rgba(140,60,220,0.35)',
  },
  {
    id: 'toxic',
    label: 'Toxic',
    tag: 'Pattern',
    background: '#030a02',
    backgroundPattern: 'radial-gradient(ellipse at 50% 50%, rgba(100,255,0,0.22) 0%, transparent 60%), repeating-linear-gradient(60deg, rgba(80,220,0,0.14) 0px, rgba(80,220,0,0.14) 1px, transparent 1px, transparent 8px)',
    borderColor: 'rgba(100,255,0,0.7)',
    textColor: '#80ff00',
    chipColor: '#b8ff60',
    glowColor: 'rgba(80,220,0,0.4)',
  },
  {
    id: 'coral',
    label: 'Coral',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #f0603a 0%, #e84060 50%, #ff8060 100%)',
    backgroundPattern: 'repeating-linear-gradient(135deg, rgba(255,255,255,0.12) 0px, rgba(255,255,255,0.12) 1px, transparent 1px, transparent 10px)',
    borderColor: 'rgba(255,200,180,0.6)',
    textColor: '#ffffff',
    chipColor: '#fff0e8',
    glowColor: 'rgba(240,80,60,0.35)',
  },
  {
    id: 'vintage',
    label: 'Vintage',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #c8a860 0%, #b09040 40%, #d0b870 100%)',
    backgroundPattern: 'repeating-linear-gradient(45deg, rgba(80,40,0,0.09) 0px, rgba(80,40,0,0.09) 1px, transparent 1px, transparent 10px), repeating-linear-gradient(-45deg, rgba(80,40,0,0.07) 0px, rgba(80,40,0,0.07) 1px, transparent 1px, transparent 10px)',
    borderColor: 'rgba(100,60,10,0.65)',
    textColor: '#2a1400',
    chipColor: '#4a2800',
    glowColor: 'rgba(120,80,20,0.2)',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    tag: 'Pattern',
    background: 'linear-gradient(180deg, #000d18 0%, #001a10 50%, #000810 100%)',
    backgroundPattern: 'radial-gradient(ellipse at 30% 0%, rgba(0,255,100,0.28) 0%, transparent 50%), radial-gradient(ellipse at 70% 0%, rgba(0,100,255,0.22) 0%, transparent 45%), radial-gradient(ellipse at 50% 20%, rgba(200,0,255,0.12) 0%, transparent 40%)',
    borderColor: 'rgba(0,220,120,0.5)',
    textColor: '#80ffb0',
    chipColor: '#c0ffd8',
    glowColor: 'rgba(0,200,100,0.3)',
  },
  {
    id: 'prism',
    label: 'Prism',
    tag: 'Pattern',
    background: 'linear-gradient(135deg, #ff0060 0%, #ff8000 20%, #ffee00 40%, #00cc44 60%, #0066ff 80%, #aa00ff 100%)',
    backgroundPattern: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.14) 0px, rgba(255,255,255,0.14) 1px, transparent 1px, transparent 8px)',
    borderColor: 'rgba(255,255,255,0.45)',
    textColor: '#ffffff',
    chipColor: '#ffffff',
    glowColor: 'rgba(200,200,255,0.25)',
  },
];

export function getNameTagOption(id: NameTagId | string): NameTagOption {
  return NAME_TAG_OPTIONS.find(o => o.id === id) ?? NAME_TAG_OPTIONS[0];
}

export type BackgroundId =
  // Dark (plain & patterned — one merged group)
  | 'charcoal'
  | 'midnight' | 'abyss' | 'nebula' | 'obsidian' | 'steel' | 'wine' | 'ink'
  | 'cosmos' | 'aurora' | 'velvet' | 'ember' | 'circuit' | 'deco'
  | 'galactic' | 'blood-moon' | 'emerald-depths' | 'midnight-frost'
  | 'deep-crimson' | 'astral' | 'dark-sapphire' | 'shadow-grove'
  | 'cryptic' | 'void-matter'
  // Light
  | 'pearl' | 'mist' | 'cream' | 'linen' | 'sky'
  // Vibrant
  | 'sunset' | 'tropical' | 'neon' | 'ocean' | 'rose' | 'electric'
  | 'galaxy' | 'inferno' | 'aurora-vib' | 'plasma'
  | 'indigo-mist' | 'sage' | 'slate-blue' | 'twilight-vib' | 'jade'
  | 'denim' | 'merlot' | 'glacier' | 'graphite-warm'
  // Scene
  | 'beach' | 'tiles' | 'forest' | 'dusk'
  | 'casino' | 'rooftop' | 'mountain' | 'deep-ocean'
  | 'savanna' | 'storm' | 'volcano' | 'underwater'
  | 'space-view' | 'night-market'
  | 'jungle' | 'arctic' | 'tokyo' | 'ancient-ruins' | 'coastal' | 'autumn' | 'martian'
  // Custom upload
  | 'custom';

export type CardBackId =
  | 'navy' | 'crimson' | 'emerald' | 'midnight'
  | 'violet' | 'slate' | 'amber' | 'teal'
  | 'wheel' | 'harlequin' | 'deco' | 'cosmos'
  | 'waves' | 'chevron' | 'hex' | 'sunburst' | 'rings' | 'tartan'
  | 'circuit' | 'platinum' | 'rose-gold' | 'sapphire' | 'marble' | 'gemstone' | 'filigree' | 'brocade';

export interface ThemeSettings {
  mode: LightDark;
  backgroundId: BackgroundId;
  cardBackId: CardBackId;
  feltId: FeltId;
}

export const DEFAULT_THEME: ThemeSettings = {
  mode: 'dark',
  backgroundId: 'charcoal',
  cardBackId: 'navy',
  feltId: 'green',
};

export const THEME_STORAGE_KEY = 'zling_theme_v1';

// ─── Background options ──────────────────────────────────────────────────────

export interface BgOption {
  id: BackgroundId;
  label: string;
  tag: 'Plain' | 'Pattern' | 'Light' | 'Vibrant' | 'Scene';
  preview: string;        // inline CSS for preview swatch (background shorthand)
  previewImage?: string;  // backgroundImage for preview swatch
  previewSize?: string;
  body: string;           // applied to document.body background
  bodyImage?: string;
  bodySize?: string;
  bodyRepeat?: string;
}

export const BACKGROUND_OPTIONS: BgOption[] = [
  // Dark ────────────────────────────────────────────────────────────────────────
  {
    id: 'charcoal',
    label: 'Charcoal',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 50% 0%, #2a2b32 0%, #1c1d24 55%, #141518 100%)',
    body: 'radial-gradient(ellipse at 50% 0%, #2a2b32 0%, #1c1d24 55%, #141518 100%)',
  },
  {
    id: 'midnight',
    label: 'Midnight',
    tag: 'Plain',
    preview: '#090b14',
    body: '#090b14',
  },
  {
    id: 'abyss',
    label: 'Abyss',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 50% 110%, #0e2244 0%, #061228 55%, #020710 100%)',
    body: 'radial-gradient(ellipse at 50% 110%, #0e2244 0%, #061228 55%, #020710 100%)',
  },
  {
    id: 'nebula',
    label: 'Nebula',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 38% 28%, #2e1060 0%, #160830 55%, #060112 100%)',
    body: 'radial-gradient(ellipse at 38% 28%, #2e1060 0%, #160830 55%, #060112 100%)',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 30% 40%, #1c1824 0%, #0e0c14 55%, #060408 100%)',
    previewImage: 'repeating-linear-gradient(125deg, rgba(160,160,200,0.12) 0px, rgba(160,160,200,0.12) 1px, transparent 1px, transparent 28px), repeating-linear-gradient(45deg, rgba(100,100,160,0.07) 0px, rgba(100,100,160,0.07) 1px, transparent 1px, transparent 18px)',
    body: 'radial-gradient(ellipse at 25% 35%, #181420 0%, #0c0a12 50%, #040308 100%)',
    bodyImage: 'repeating-linear-gradient(125deg, rgba(150,150,190,0.06) 0px, rgba(150,150,190,0.06) 1px, transparent 1px, transparent 36px), repeating-linear-gradient(45deg, rgba(90,90,150,0.04) 0px, rgba(90,90,150,0.04) 1px, transparent 1px, transparent 24px)',
  },
  {
    id: 'steel',
    label: 'Steel',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 30% 60%, #141e2e 0%, #080e1c 55%, #030510 100%)',
    previewImage: 'repeating-linear-gradient(0deg, rgba(180,190,220,0.12) 0px, rgba(180,190,220,0.12) 1px, transparent 1px, transparent 5px)',
    body: 'radial-gradient(ellipse at 30% 60%, #141e2e 0%, #080e1c 55%, #030510 100%)',
    bodyImage: 'repeating-linear-gradient(0deg, rgba(180,190,220,0.055) 0px, rgba(180,190,220,0.055) 1px, transparent 1px, transparent 4px)',
  },
  {
    id: 'wine',
    label: 'Wine',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 60% 40%, #2c0a12 0%, #160508 55%, #070102 100%)',
    body: 'radial-gradient(ellipse at 60% 40%, #2c0a12 0%, #160508 55%, #070102 100%)',
  },
  {
    id: 'ink',
    label: 'Ink',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 40% 65%, #0d3a26 0%, #071c10 55%, #030e06 100%)',
    body: 'radial-gradient(ellipse at 40% 65%, #0d3a26 0%, #071c10 55%, #030e06 100%)',
  },
  {
    id: 'cosmos',
    label: 'Cosmos',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 70% 20%, rgba(100,20,220,0.45) 0%, rgba(20,5,60,0.7) 45%, #020208 100%)',
    previewImage: 'radial-gradient(circle, rgba(255,255,255,0.55) 1px, transparent 1px)',
    previewSize: '18px 18px',
    body: 'radial-gradient(ellipse at 70% 15%, rgba(88,20,210,0.3) 0%, rgba(15,5,50,0.8) 45%, #020208 100%)',
    bodyImage: 'radial-gradient(circle, rgba(255,255,255,0.4) 1px, transparent 1px)',
    bodySize: '28px 28px',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    tag: 'Pattern',
    preview: 'linear-gradient(160deg, #030e08 0%, #051a0f 45%, #050e18 80%, #030810 100%)',
    previewImage: 'linear-gradient(to right, transparent 0%, rgba(0,230,120,0.1) 30%, rgba(0,200,180,0.14) 55%, rgba(0,120,255,0.08) 80%, transparent 100%)',
    body: 'linear-gradient(160deg, #030e08 0%, #051a0f 45%, #050e18 80%, #030810 100%)',
    bodyImage: 'linear-gradient(to right, transparent 0%, rgba(0,230,120,0.07) 30%, rgba(0,200,180,0.1) 55%, rgba(0,120,255,0.06) 80%, transparent 100%)',
  },
  {
    id: 'velvet',
    label: 'Velvet',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 50% 0%, rgba(110,5,220,0.55) 0%, rgba(55,0,100,0.5) 40%, #060009 80%)',
    previewImage: 'repeating-linear-gradient(135deg, rgba(160,40,255,0.07) 0px, rgba(160,40,255,0.07) 1px, transparent 1px, transparent 10px)',
    body: 'radial-gradient(ellipse at 50% 0%, rgba(100,5,200,0.35) 0%, rgba(40,0,75,0.6) 45%, #050008 80%)',
    bodyImage: 'repeating-linear-gradient(135deg, rgba(140,30,230,0.05) 0px, rgba(140,30,230,0.05) 1px, transparent 1px, transparent 14px)',
  },
  {
    id: 'ember',
    label: 'Ember',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 35% 65%, rgba(200,30,10,0.45) 0%, rgba(100,20,5,0.5) 40%, #0a0202 85%)',
    previewImage: 'repeating-linear-gradient(-45deg, rgba(255,80,30,0.06) 0px, rgba(255,80,30,0.06) 1px, transparent 1px, transparent 10px)',
    body: 'radial-gradient(ellipse at 30% 70%, rgba(180,25,8,0.28) 0%, rgba(90,15,4,0.5) 45%, #070101 85%)',
    bodyImage: 'repeating-linear-gradient(-45deg, rgba(255,70,20,0.04) 0px, rgba(255,70,20,0.04) 1px, transparent 1px, transparent 16px)',
  },
  {
    id: 'circuit',
    label: 'Circuit',
    tag: 'Pattern',
    preview: '#020c08',
    previewImage: 'linear-gradient(rgba(0,220,90,0.12) 1px, transparent 1px), linear-gradient(90deg, rgba(0,220,90,0.12) 1px, transparent 1px)',
    previewSize: '14px 14px',
    body: '#020c08',
    bodyImage: 'linear-gradient(rgba(0,220,90,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(0,220,90,0.07) 1px, transparent 1px)',
    bodySize: '36px 36px',
  },
  {
    id: 'deco',
    label: 'Art Deco',
    tag: 'Pattern',
    preview: '#0b0905',
    previewImage: 'repeating-linear-gradient(45deg, rgba(200,160,50,0.18) 0px, rgba(200,160,50,0.18) 1px, transparent 1px, transparent 12px), repeating-linear-gradient(-45deg, rgba(200,160,50,0.18) 0px, rgba(200,160,50,0.18) 1px, transparent 1px, transparent 12px)',
    body: '#0a0804',
    bodyImage: 'repeating-linear-gradient(45deg, rgba(200,160,50,0.07) 0px, rgba(200,160,50,0.07) 1px, transparent 1px, transparent 18px), repeating-linear-gradient(-45deg, rgba(200,160,50,0.07) 0px, rgba(200,160,50,0.07) 1px, transparent 1px, transparent 18px)',
  },
  {
    id: 'galactic',
    label: 'Galactic',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 60% 40%, #1a0840 0%, #0a0820 50%, #020208 100%)',
    previewImage: 'radial-gradient(circle, rgba(255,255,255,0.6) 1px, transparent 1px)',
    previewSize: '20px 20px',
    body: 'radial-gradient(ellipse at 60% 35%, #160636 0%, #08061c 45%, #020108 100%)',
    bodyImage: 'radial-gradient(circle, rgba(255,255,255,0.45) 1px, transparent 1px), radial-gradient(ellipse at 60% 35%, rgba(120,60,220,0.22) 0%, transparent 50%)',
    bodySize: '50px 50px',
  },
  {
    id: 'blood-moon',
    label: 'Blood Moon',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 70% 25%, #3a0808 0%, #1a0404 45%, #080202 100%)',
    previewImage: 'radial-gradient(circle at 70% 25%, rgba(255,60,0,0.5) 0%, transparent 40%)',
    body: 'radial-gradient(ellipse at 70% 20%, #2e0606 0%, #150303 45%, #060101 100%)',
    bodyImage: 'radial-gradient(circle at 70% 18%, rgba(255,50,0,0.3) 0%, rgba(200,20,0,0.14) 40%, transparent 65%)',
  },
  {
    id: 'emerald-depths',
    label: 'Emerald',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 40% 60%, #0a2a18 0%, #051408 50%, #020a04 100%)',
    body: 'radial-gradient(ellipse at 40% 55%, #091e12 0%, #04100a 45%, #010806 100%)',
    bodyImage: 'radial-gradient(ellipse at 40% 60%, rgba(0,100,40,0.22) 0%, transparent 50%)',
  },
  {
    id: 'midnight-frost',
    label: 'Frost',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 50% 30%, #0a1c30 0%, #040e1c 50%, #020810 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 30%, rgba(100,200,255,0.35) 0%, transparent 55%)',
    body: 'radial-gradient(ellipse at 50% 25%, #081828 0%, #030c18 45%, #010810 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 25%, rgba(100,200,255,0.16) 0%, transparent 52%), repeating-linear-gradient(60deg, rgba(150,210,255,0.04) 0px, rgba(150,210,255,0.04) 1px, transparent 1px, transparent 24px)',
  },
  {
    id: 'deep-crimson',
    label: 'Crimson',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 50% 50%, #2a0812 0%, #140408 50%, #080204 100%)',
    body: 'radial-gradient(ellipse at 50% 45%, #220610 0%, #10030a 45%, #060204 100%)',
  },
  {
    id: 'astral',
    label: 'Astral',
    tag: 'Pattern',
    preview: 'linear-gradient(170deg, #040a10 0%, #060c14 30%, #040c12 60%, #040a0e 100%)',
    previewImage: 'linear-gradient(to right, transparent 0%, rgba(0,200,120,0.26) 30%, rgba(0,180,200,0.32) 55%, rgba(0,80,200,0.2) 80%, transparent 100%)',
    body: 'linear-gradient(170deg, #030810 0%, #050a12 28%, #030a10 55%, #03080c 100%)',
    bodyImage: 'linear-gradient(to right, transparent 0%, rgba(0,180,100,0.14) 25%, rgba(0,160,190,0.18) 50%, rgba(0,70,200,0.11) 75%, transparent 100%)',
  },
  {
    id: 'dark-sapphire',
    label: 'Sapphire',
    tag: 'Plain',
    preview: 'radial-gradient(ellipse at 50% 40%, #081c3a 0%, #040e1e 50%, #020810 100%)',
    body: 'radial-gradient(ellipse at 50% 35%, #061630 0%, #030c18 45%, #010808 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 35%, rgba(30,100,220,0.2) 0%, transparent 55%)',
  },
  {
    id: 'shadow-grove',
    label: 'Shadow Grove',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 30% 70%, #0e2010 0%, #070e08 50%, #030604 100%)',
    previewImage: 'radial-gradient(ellipse at 30% 70%, rgba(30,80,20,0.45) 0%, transparent 50%)',
    body: 'radial-gradient(ellipse at 30% 70%, #0a1a0c 0%, #05090a 45%, #020405 100%)',
    bodyImage: 'radial-gradient(ellipse at 25% 75%, rgba(20,70,15,0.25) 0%, transparent 45%), radial-gradient(ellipse at 70% 30%, rgba(10,40,20,0.18) 0%, transparent 40%)',
  },
  {
    id: 'cryptic',
    label: 'Cryptic',
    tag: 'Pattern',
    preview: '#040808',
    previewImage: 'linear-gradient(rgba(0,180,100,0.2) 1px, transparent 1px), linear-gradient(90deg, rgba(0,180,100,0.14) 1px, transparent 1px)',
    previewSize: '16px 16px',
    body: '#030606',
    bodyImage: 'linear-gradient(rgba(0,160,80,0.09) 1px, transparent 1px), linear-gradient(90deg, rgba(0,160,80,0.06) 1px, transparent 1px)',
    bodySize: '40px 40px',
  },
  {
    id: 'void-matter',
    label: 'Void Matter',
    tag: 'Pattern',
    preview: 'radial-gradient(ellipse at 40% 30%, #1a0840 0%, #0c041e 50%, #040208 100%)',
    previewImage: 'radial-gradient(ellipse at 40% 30%, rgba(100,40,200,0.45) 0%, transparent 55%)',
    body: 'radial-gradient(ellipse at 35% 25%, #14063a 0%, #09031a 45%, #030108 100%)',
    bodyImage: 'radial-gradient(ellipse at 35% 25%, rgba(90,35,190,0.28) 0%, transparent 55%), radial-gradient(ellipse at 65% 75%, rgba(60,20,150,0.18) 0%, transparent 40%)',
  },

  // Light ──────────────────────────────────────────────────────────────────────
  {
    id: 'pearl',
    label: 'Pearl',
    tag: 'Light',
    preview: 'linear-gradient(160deg, #f8f9ff 0%, #eef0f8 100%)',
    body: 'linear-gradient(160deg, #f8f9ff 0%, #eef0f8 100%)',
  },
  {
    id: 'mist',
    label: 'Mist',
    tag: 'Light',
    preview: 'linear-gradient(135deg, #dce8f0 0%, #c8d8e8 50%, #d8e4f0 100%)',
    body: 'linear-gradient(135deg, #dce8f0 0%, #c8d8e8 50%, #d8e4f0 100%)',
  },
  {
    id: 'cream',
    label: 'Cream',
    tag: 'Light',
    preview: 'linear-gradient(160deg, #fdf6ec 0%, #f5e8d0 100%)',
    body: 'linear-gradient(160deg, #fdf6ec 0%, #f5e8d0 100%)',
  },
  {
    id: 'linen',
    label: 'Linen',
    tag: 'Light',
    preview: '#f0ece4',
    previewImage: 'repeating-linear-gradient(45deg, rgba(180,160,120,0.07) 0px, rgba(180,160,120,0.07) 1px, transparent 1px, transparent 10px)',
    body: '#f0ece4',
    bodyImage: 'repeating-linear-gradient(45deg, rgba(180,160,120,0.05) 0px, rgba(180,160,120,0.05) 1px, transparent 1px, transparent 18px)',
  },
  {
    id: 'sky',
    label: 'Sky',
    tag: 'Light',
    preview: 'linear-gradient(180deg, #b8d8f8 0%, #d8ecfc 50%, #eef6ff 100%)',
    previewImage: 'radial-gradient(ellipse at 30% 20%, rgba(255,255,255,0.6) 0%, transparent 60%)',
    body: 'linear-gradient(180deg, #b8d8f8 0%, #d8ecfc 50%, #eef6ff 100%)',
    bodyImage: 'radial-gradient(ellipse at 30% 15%, rgba(255,255,255,0.5) 0%, transparent 55%)',
  },

  // Vibrant ────────────────────────────────────────────────────────────────────
  {
    id: 'sunset',
    label: 'Sunset',
    tag: 'Vibrant',
    preview: 'linear-gradient(160deg, #1a0530 0%, #6b0f3a 30%, #c94040 60%, #f07030 85%, #f5b942 100%)',
    body: 'linear-gradient(160deg, #1a0530 0%, #6b0f3a 30%, #c94040 60%, #f07030 85%, #f5b942 100%)',
  },
  {
    id: 'tropical',
    label: 'Tropical',
    tag: 'Vibrant',
    preview: 'linear-gradient(140deg, #003d2e 0%, #006b4f 35%, #00a87a 65%, #00c8a0 100%)',
    previewImage: 'radial-gradient(ellipse at 80% 20%, rgba(0,255,200,0.25) 0%, transparent 55%)',
    body: 'linear-gradient(140deg, #003d2e 0%, #006b4f 35%, #00a87a 65%, #00c8a0 100%)',
    bodyImage: 'radial-gradient(ellipse at 80% 15%, rgba(0,255,200,0.15) 0%, transparent 50%)',
  },
  {
    id: 'neon',
    label: 'Neon City',
    tag: 'Vibrant',
    preview: '#06040f',
    previewImage: 'linear-gradient(rgba(0,255,180,0.15) 1px, transparent 1px), linear-gradient(90deg, rgba(255,0,200,0.1) 1px, transparent 1px), radial-gradient(ellipse at 70% 30%, rgba(0,200,255,0.2) 0%, transparent 50%)',
    previewSize: '14px 14px',
    body: '#06040f',
    bodyImage: 'linear-gradient(rgba(0,255,180,0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(255,0,200,0.06) 1px, transparent 1px), radial-gradient(ellipse at 70% 30%, rgba(0,200,255,0.15) 0%, transparent 50%)',
    bodySize: '36px 36px',
  },
  {
    id: 'ocean',
    label: 'Ocean',
    tag: 'Vibrant',
    preview: 'linear-gradient(180deg, #001a3a 0%, #003080 35%, #0060c0 65%, #0090e0 100%)',
    previewImage: 'repeating-linear-gradient(0deg, rgba(0,180,255,0.06) 0px, rgba(0,180,255,0.06) 1px, transparent 1px, transparent 18px)',
    body: 'linear-gradient(180deg, #001a3a 0%, #003080 35%, #0060c0 65%, #0090e0 100%)',
    bodyImage: 'repeating-linear-gradient(0deg, rgba(0,180,255,0.04) 0px, rgba(0,180,255,0.04) 1px, transparent 1px, transparent 28px)',
  },
  {
    id: 'rose',
    label: 'Rose Garden',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #1a0010 0%, #4a0828 40%, #8b1a40 70%, #c43060 100%)',
    previewImage: 'radial-gradient(ellipse at 60% 40%, rgba(255,100,150,0.2) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #1a0010 0%, #4a0828 40%, #8b1a40 70%, #c43060 100%)',
    bodyImage: 'radial-gradient(ellipse at 60% 35%, rgba(255,100,150,0.12) 0%, transparent 50%)',
  },
  {
    id: 'electric',
    label: 'Electric',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #000820 0%, #0020a0 40%, #2050f0 70%, #4090ff 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 50%, rgba(80,180,255,0.25) 0%, transparent 60%), repeating-linear-gradient(60deg, rgba(100,160,255,0.06) 0px, rgba(100,160,255,0.06) 1px, transparent 1px, transparent 12px)',
    body: 'linear-gradient(135deg, #000820 0%, #0020a0 40%, #2050f0 70%, #4090ff 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 45%, rgba(80,180,255,0.15) 0%, transparent 55%), repeating-linear-gradient(60deg, rgba(100,160,255,0.04) 0px, rgba(100,160,255,0.04) 1px, transparent 1px, transparent 20px)',
  },
  {
    id: 'galaxy',
    label: 'Galaxy',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #5500ff 0%, #cc00ff 35%, #ff0088 65%, #ff6600 100%)',
    body: 'linear-gradient(135deg, #4400dd 0%, #bb00ee 35%, #ee0077 65%, #ff5500 100%)',
  },
  {
    id: 'inferno',
    label: 'Inferno',
    tag: 'Vibrant',
    preview: 'linear-gradient(155deg, #ff0000 0%, #ff4400 25%, #ff8800 55%, #ffcc00 80%, #ffee44 100%)',
    body: 'linear-gradient(155deg, #ee0000 0%, #ff4400 25%, #ff8800 55%, #ffcc00 80%, #ffee44 100%)',
  },
  {
    id: 'aurora-vib',
    label: 'Aurora',
    tag: 'Vibrant',
    preview: 'linear-gradient(150deg, #00ff88 0%, #00ffcc 28%, #00ddff 55%, #aa00ff 80%, #ff00cc 100%)',
    body: 'linear-gradient(150deg, #00ee77 0%, #00eebb 28%, #00ccff 55%, #9900ee 80%, #ee00bb 100%)',
  },
  {
    id: 'plasma',
    label: 'Plasma',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #00ffee 0%, #0088ff 30%, #8800ff 60%, #ff00cc 100%)',
    body: 'linear-gradient(135deg, #00eedd 0%, #0077ee 30%, #7700ee 60%, #ee00bb 100%)',
  },
  {
    id: 'indigo-mist',
    label: 'Indigo',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #1a1040 0%, #2a1a60 45%, #1e1450 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 30%, rgba(100,80,200,0.35) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #14082e 0%, #200e4a 40%, #180c40 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 30%, rgba(100,80,200,0.2) 0%, transparent 55%)',
  },
  {
    id: 'sage',
    label: 'Sage',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #142a1a 0%, #1e3828 45%, #162e20 100%)',
    previewImage: 'radial-gradient(ellipse at 60% 40%, rgba(60,140,80,0.35) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #0e2014 0%, #182e20 40%, #102218 100%)',
    bodyImage: 'radial-gradient(ellipse at 60% 40%, rgba(60,140,80,0.18) 0%, transparent 55%)',
  },
  {
    id: 'slate-blue',
    label: 'Slate',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #101828 0%, #1c2840 45%, #141e34 100%)',
    previewImage: 'radial-gradient(ellipse at 40% 60%, rgba(40,80,160,0.35) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #0a1020 0%, #141e34 40%, #0e1828 100%)',
    bodyImage: 'radial-gradient(ellipse at 40% 60%, rgba(40,80,160,0.2) 0%, transparent 55%)',
  },
  {
    id: 'twilight-vib',
    label: 'Twilight',
    tag: 'Vibrant',
    preview: 'linear-gradient(150deg, #1a1030 0%, #2a1a50 35%, #1e2048 70%, #141828 100%)',
    previewImage: 'radial-gradient(ellipse at 60% 30%, rgba(100,80,200,0.3) 0%, transparent 45%)',
    body: 'linear-gradient(150deg, #140c28 0%, #221640 32%, #181a3e 65%, #10162a 100%)',
    bodyImage: 'radial-gradient(ellipse at 60% 30%, rgba(100,80,200,0.16) 0%, transparent 45%), radial-gradient(ellipse at 30% 70%, rgba(60,80,180,0.1) 0%, transparent 40%)',
  },
  {
    id: 'jade',
    label: 'Jade',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #0a2a24 0%, #143a30 45%, #0e3028 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 50%, rgba(0,140,100,0.4) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #071e1a 0%, #0e2e26 42%, #0a261e 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 50%, rgba(0,140,100,0.22) 0%, transparent 55%)',
  },
  {
    id: 'denim',
    label: 'Denim',
    tag: 'Vibrant',
    preview: 'linear-gradient(155deg, #0a1828 0%, #142238 40%, #0e1c30 100%)',
    previewImage: 'repeating-linear-gradient(0deg, rgba(60,100,180,0.16) 0px, rgba(60,100,180,0.16) 1px, transparent 1px, transparent 5px)',
    body: 'linear-gradient(155deg, #081220 0%, #101c30 38%, #0c162a 100%)',
    bodyImage: 'repeating-linear-gradient(0deg, rgba(60,100,180,0.08) 0px, rgba(60,100,180,0.08) 1px, transparent 1px, transparent 5px)',
  },
  {
    id: 'merlot',
    label: 'Merlot',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #1a0818 0%, #2c1028 45%, #200c20 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 40%, rgba(140,40,100,0.4) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #140612 0%, #220c20 40%, #180a1a 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 40%, rgba(140,40,100,0.22) 0%, transparent 55%)',
  },
  {
    id: 'glacier',
    label: 'Glacier',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #08202a 0%, #102e38 45%, #0c2830 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 30%, rgba(0,160,180,0.4) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #061820 0%, #0c2530 40%, #082028 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 30%, rgba(0,160,180,0.22) 0%, transparent 55%)',
  },
  {
    id: 'graphite-warm',
    label: 'Graphite',
    tag: 'Vibrant',
    preview: 'linear-gradient(135deg, #1a1410 0%, #2a2018 45%, #1e1a14 100%)',
    previewImage: 'radial-gradient(ellipse at 40% 50%, rgba(140,100,60,0.35) 0%, transparent 55%)',
    body: 'linear-gradient(135deg, #14100c 0%, #201a12 40%, #181410 100%)',
    bodyImage: 'radial-gradient(ellipse at 40% 50%, rgba(140,100,60,0.2) 0%, transparent 55%)',
  },
  // Scene ─────────────────────────────────────────────────────────────────────
  {
    id: 'beach',
    label: 'Beach',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #87ceeb 0%, #4cb8d8 28%, #2aaac8 42%, #e8d899 55%, #d4ba70 78%, #c4a85a 100%)',
    body: 'linear-gradient(180deg, #87ceeb 0%, #5bbcdc 22%, #2aaac8 38%, #18b8c0 46%, #e8d490 54%, #dcc878 70%, #c8b460 85%, #bca84e 100%)',
  },
  {
    id: 'tiles',
    label: 'Tiles',
    tag: 'Scene',
    preview: '#c4956a',
    previewImage: 'repeating-linear-gradient(rgba(0,0,0,0) 0px, rgba(0,0,0,0) 11px, rgba(80,40,10,0.55) 11px, rgba(80,40,10,0.55) 14px), repeating-linear-gradient(90deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 11px, rgba(80,40,10,0.55) 11px, rgba(80,40,10,0.55) 14px)',
    body: '#c4956a',
    bodyImage: 'repeating-linear-gradient(rgba(0,0,0,0) 0px, rgba(0,0,0,0) 37px, rgba(70,35,8,0.5) 37px, rgba(70,35,8,0.5) 41px), repeating-linear-gradient(90deg, rgba(0,0,0,0) 0px, rgba(0,0,0,0) 37px, rgba(70,35,8,0.5) 37px, rgba(70,35,8,0.5) 41px)',
    bodyRepeat: 'repeat',
  },
  {
    id: 'forest',
    label: 'Forest',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #1a4a1a 0%, #2a6a28 30%, #3a8030 55%, #4a9840 75%, #2a5a20 100%)',
    body: 'linear-gradient(180deg, #0e2e0e 0%, #1a4e18 22%, #246624 42%, #2e7a2a 58%, #387c32 72%, #245020 88%, #16380e 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 0%, rgba(100,200,60,0.18) 0%, transparent 60%), radial-gradient(ellipse at 20% 80%, rgba(30,120,20,0.22) 0%, transparent 50%), radial-gradient(ellipse at 80% 70%, rgba(20,100,10,0.2) 0%, transparent 50%)',
  },
  {
    id: 'dusk',
    label: 'Dusk',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #1a0a3a 0%, #3a1060 25%, #7a2060 50%, #cc5030 72%, #ee8828 88%, #ffbb44 100%)',
    body: 'linear-gradient(180deg, #0e0620 0%, #22083e 18%, #4a0e5a 34%, #881848 50%, #c84828 65%, #e87018 80%, #f5a030 92%, #ffcc55 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 95%, rgba(255,200,80,0.35) 0%, transparent 45%)',
  },
  {
    id: 'casino',
    label: 'Casino Floor',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #0e0404 0%, #1e0808 35%, #2a1008 60%, #1a0a04 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 0%, rgba(255,160,20,0.4) 0%, transparent 55%), radial-gradient(ellipse at 20% 50%, rgba(220,60,20,0.2) 0%, transparent 35%)',
    body: 'linear-gradient(180deg, #0a0202 0%, #160606 22%, #241008 45%, #180c06 70%, #0e0604 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 0%, rgba(255,160,20,0.22) 0%, transparent 50%), radial-gradient(ellipse at 18% 45%, rgba(220,60,20,0.12) 0%, transparent 35%), radial-gradient(ellipse at 82% 60%, rgba(200,80,10,0.1) 0%, transparent 30%), repeating-linear-gradient(90deg, rgba(180,100,20,0.045) 0px, rgba(180,100,20,0.045) 1px, transparent 1px, transparent 80px)',
  },
  {
    id: 'rooftop',
    label: 'Rooftop Night',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #020510 0%, #060d22 35%, #0c1630 65%, #101a2a 100%)',
    previewImage: 'radial-gradient(ellipse at 30% 65%, rgba(255,140,0,0.3) 0%, transparent 30%), radial-gradient(ellipse at 70% 55%, rgba(0,100,255,0.25) 0%, transparent 28%)',
    body: 'linear-gradient(180deg, #01030c 0%, #040a1a 25%, #080f24 52%, #0a1220 78%, #060e18 100%)',
    bodyImage: 'radial-gradient(ellipse at 25% 70%, rgba(255,150,10,0.18) 0%, transparent 25%), radial-gradient(ellipse at 72% 58%, rgba(0,90,255,0.16) 0%, transparent 22%), radial-gradient(ellipse at 50% 85%, rgba(255,200,60,0.09) 0%, transparent 28%), radial-gradient(ellipse at 10% 40%, rgba(255,80,0,0.08) 0%, transparent 18%)',
  },
  {
    id: 'mountain',
    label: 'Mountain Dawn',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #1a2a40 0%, #2e3e55 22%, #7a6060 40%, #e8b898 54%, #f0d0a8 65%, #c8a870 82%, #907050 100%)',
    body: 'linear-gradient(180deg, #101c2e 0%, #1e2c42 16%, #3a3248 32%, #806055 44%, #c89870 54%, #e8c090 62%, #d4a870 74%, #a88050 86%, #806040 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 54%, rgba(255,220,170,0.35) 0%, transparent 28%), radial-gradient(ellipse at 20% 30%, rgba(180,160,220,0.12) 0%, transparent 35%)',
  },
  {
    id: 'deep-ocean',
    label: 'Deep Ocean',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #001428 0%, #001e40 28%, #002a58 55%, #001e40 80%, #000e20 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 95%, rgba(0,100,200,0.4) 0%, transparent 50%)',
    body: 'linear-gradient(180deg, #000c1c 0%, #001428 20%, #001e3c 42%, #002850 62%, #001e3c 80%, #000c1c 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 100%, rgba(0,100,200,0.28) 0%, transparent 48%), radial-gradient(ellipse at 25% 55%, rgba(0,150,200,0.1) 0%, transparent 28%), radial-gradient(ellipse at 75% 40%, rgba(0,80,180,0.1) 0%, transparent 25%), repeating-linear-gradient(180deg, rgba(0,100,180,0.05) 0px, rgba(0,100,180,0.05) 2px, transparent 2px, transparent 42px)',
  },
  {
    id: 'savanna',
    label: 'Savanna',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #2a0a00 0%, #8a2200 18%, #d06000 38%, #e8a020 56%, #f0c040 66%, #c49030 80%, #907030 100%)',
    body: 'linear-gradient(180deg, #1c0600 0%, #6e1800 14%, #b05000 32%, #d88018 50%, #eea030 62%, #f0b838 70%, #c09030 82%, #806020 92%, #604a18 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 62%, rgba(255,200,50,0.45) 0%, transparent 40%), radial-gradient(ellipse at 80% 40%, rgba(255,120,0,0.15) 0%, transparent 30%)',
  },
  {
    id: 'storm',
    label: 'Thunderstorm',
    tag: 'Scene',
    preview: 'linear-gradient(175deg, #060810 0%, #0e1220 28%, #181e2e 55%, #101620 80%, #080c16 100%)',
    previewImage: 'radial-gradient(ellipse at 38% 25%, rgba(120,150,200,0.25) 0%, transparent 40%), repeating-linear-gradient(92deg, rgba(140,170,220,0.06) 0px, rgba(140,170,220,0.06) 1px, transparent 1px, transparent 55px)',
    body: 'linear-gradient(175deg, #040608 0%, #0a0e18 22%, #141828 46%, #0e1420 70%, #080c16 100%)',
    bodyImage: 'radial-gradient(ellipse at 35% 28%, rgba(110,140,200,0.18) 0%, transparent 38%), radial-gradient(ellipse at 70% 55%, rgba(80,110,170,0.12) 0%, transparent 30%), repeating-linear-gradient(92deg, rgba(140,170,220,0.04) 0px, rgba(140,170,220,0.04) 2px, transparent 2px, transparent 60px)',
  },
  {
    id: 'volcano',
    label: 'Volcano',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #040202 0%, #100404 28%, #200808 55%, #140604 80%, #080402 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 100%, rgba(255,80,0,0.55) 0%, rgba(180,20,0,0.3) 30%, transparent 60%)',
    body: 'linear-gradient(180deg, #020100 0%, #0c0202 20%, #180404 42%, #100402 65%, #080302 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 100%, rgba(255,90,0,0.45) 0%, rgba(200,30,0,0.25) 28%, transparent 55%), radial-gradient(ellipse at 28% 85%, rgba(255,120,0,0.18) 0%, transparent 28%), radial-gradient(ellipse at 72% 80%, rgba(220,50,0,0.15) 0%, transparent 25%)',
  },
  {
    id: 'underwater',
    label: 'Underwater',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #001828 0%, #002240 28%, #003055 55%, #002845 80%, #001828 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 0%, rgba(0,180,220,0.35) 0%, transparent 45%)',
    body: 'linear-gradient(180deg, #001020 0%, #001a34 22%, #002848 44%, #002240 65%, #001830 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 0%, rgba(0,180,220,0.22) 0%, transparent 42%), radial-gradient(ellipse at 20% 50%, rgba(0,150,200,0.12) 0%, transparent 28%), radial-gradient(ellipse at 80% 35%, rgba(0,120,180,0.1) 0%, transparent 25%), repeating-linear-gradient(180deg, rgba(0,120,200,0.04) 0px, rgba(0,120,200,0.04) 1px, transparent 1px, transparent 38px)',
    bodyRepeat: 'repeat',
  },
  {
    id: 'space-view',
    label: 'Deep Space',
    tag: 'Scene',
    preview: '#02010a',
    previewImage: 'radial-gradient(circle, rgba(255,255,255,0.7) 1px, transparent 1px), radial-gradient(ellipse at 65% 35%, rgba(140,70,220,0.3) 0%, transparent 50%)',
    previewSize: '22px 22px',
    body: '#01000a',
    bodyImage: 'radial-gradient(circle, rgba(255,255,255,0.55) 1px, transparent 1px), radial-gradient(ellipse at 65% 30%, rgba(120,55,200,0.2) 0%, transparent 48%), radial-gradient(ellipse at 20% 70%, rgba(0,80,200,0.14) 0%, transparent 38%)',
    bodySize: '55px 55px',
  },
  {
    id: 'night-market',
    label: 'Night Market',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #040102 0%, #0e0404 30%, #1a0808 58%, #120604 82%, #080302 100%)',
    previewImage: 'radial-gradient(circle at 28% 38%, rgba(255,100,0,0.4) 0%, transparent 28%), radial-gradient(circle at 65% 30%, rgba(255,140,0,0.3) 0%, transparent 22%), radial-gradient(circle at 50% 65%, rgba(255,80,0,0.25) 0%, transparent 20%)',
    body: 'linear-gradient(180deg, #030101 0%, #0c0303 22%, #160606 46%, #0e0402 70%, #060201 100%)',
    bodyImage: 'radial-gradient(circle at 22% 38%, rgba(255,110,0,0.22) 0%, transparent 22%), radial-gradient(circle at 62% 28%, rgba(255,150,0,0.18) 0%, transparent 18%), radial-gradient(circle at 80% 60%, rgba(255,90,0,0.16) 0%, transparent 20%), radial-gradient(circle at 12% 70%, rgba(255,120,50,0.14) 0%, transparent 18%), radial-gradient(circle at 50% 55%, rgba(200,60,0,0.12) 0%, transparent 24%)',
  },
  {
    id: 'jungle',
    label: 'Jungle',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #041508 0%, #0a2410 28%, #102c12 55%, #081e0e 80%, #040e06 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 0%, rgba(0,150,30,0.45) 0%, transparent 45%), radial-gradient(ellipse at 20% 65%, rgba(0,120,20,0.28) 0%, transparent 35%)',
    body: 'linear-gradient(180deg, #030e06 0%, #071a0c 22%, #0d2610 45%, #071808 70%, #030c04 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 0%, rgba(0,150,30,0.3) 0%, transparent 42%), radial-gradient(ellipse at 18% 65%, rgba(0,120,20,0.2) 0%, transparent 32%), radial-gradient(ellipse at 82% 45%, rgba(0,100,30,0.16) 0%, transparent 28%)',
  },
  {
    id: 'arctic',
    label: 'Arctic Aurora',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #030a18 0%, #060e22 32%, #0a1432 60%, #06101e 100%)',
    previewImage: 'linear-gradient(to right, transparent 10%, rgba(0,220,140,0.32) 30%, rgba(0,200,200,0.38) 55%, rgba(0,100,220,0.28) 78%, transparent 90%)',
    body: 'linear-gradient(180deg, #020810 0%, #050c1e 24%, #08122e 48%, #060e1c 72%, #030810 100%)',
    bodyImage: 'linear-gradient(to right, transparent 10%, rgba(0,200,130,0.2) 28%, rgba(0,180,200,0.24) 52%, rgba(0,90,210,0.18) 76%, transparent 92%)',
  },
  {
    id: 'tokyo',
    label: 'Tokyo Night',
    tag: 'Scene',
    preview: '#04020c',
    previewImage: 'radial-gradient(circle at 30% 50%, rgba(255,0,100,0.38) 0%, transparent 30%), radial-gradient(circle at 70% 40%, rgba(0,200,255,0.32) 0%, transparent 28%)',
    body: '#030108',
    bodyImage: 'radial-gradient(circle at 25% 55%, rgba(255,0,100,0.22) 0%, transparent 28%), radial-gradient(circle at 68% 38%, rgba(0,180,255,0.2) 0%, transparent 24%), radial-gradient(circle at 50% 75%, rgba(200,0,255,0.16) 0%, transparent 22%), linear-gradient(rgba(0,220,160,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,0,150,0.04) 1px, transparent 1px)',
    bodySize: 'auto, auto, auto, 40px 40px, 60px 60px',
  },
  {
    id: 'ancient-ruins',
    label: 'Ancient Ruins',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #1a1008 0%, #2a1c10 30%, #3a2818 55%, #241808 80%, #140e04 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 0%, rgba(200,150,50,0.32) 0%, transparent 40%)',
    body: 'linear-gradient(180deg, #140c06 0%, #201408 22%, #301e10 45%, #1c1006 70%, #100804 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 0%, rgba(200,150,50,0.2) 0%, transparent 38%), radial-gradient(ellipse at 20% 80%, rgba(160,100,30,0.14) 0%, transparent 30%), repeating-linear-gradient(90deg, rgba(180,120,40,0.04) 0px, rgba(180,120,40,0.04) 1px, transparent 1px, transparent 60px)',
  },
  {
    id: 'coastal',
    label: 'Coastal',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #0a2040 0%, #1a3860 25%, #6080a0 45%, #809060 62%, #a09040 78%, #706020 100%)',
    body: 'linear-gradient(180deg, #061630 0%, #122848 18%, #1e3a60 35%, #506080 48%, #708060 60%, #988040 74%, #705c20 88%, #504010 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 46%, rgba(200,220,255,0.22) 0%, transparent 22%)',
  },
  {
    id: 'autumn',
    label: 'Autumn',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #0a1008 0%, #1a1a0a 25%, #3a2808 55%, #501c04 78%, #380c02 100%)',
    previewImage: 'radial-gradient(ellipse at 50% 0%, rgba(220,120,0,0.38) 0%, transparent 45%)',
    body: 'linear-gradient(180deg, #080c06 0%, #141408 20%, #2e2006 42%, #421804 64%, #2e0a02 82%, #180602 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 0%, rgba(220,120,0,0.24) 0%, transparent 42%), radial-gradient(ellipse at 20% 60%, rgba(180,80,0,0.18) 0%, transparent 30%), radial-gradient(ellipse at 80% 40%, rgba(200,100,0,0.15) 0%, transparent 28%)',
  },
  {
    id: 'martian',
    label: 'Mars',
    tag: 'Scene',
    preview: 'linear-gradient(180deg, #c85028 0%, #e06030 22%, #d05828 42%, #805028 60%, #603820 80%, #3a2010 100%)',
    body: 'linear-gradient(180deg, #b04820 0%, #d05828 18%, #c05028 38%, #784820 55%, #5a3418 72%, #3a2010 85%, #28180c 100%)',
    bodyImage: 'radial-gradient(ellipse at 50% 0%, rgba(255,180,100,0.22) 0%, transparent 35%), radial-gradient(ellipse at 30% 70%, rgba(200,100,40,0.16) 0%, transparent 30%)',
  },
];

// ─── Card back options ────────────────────────────────────────────────────────

export interface CardBackStyle {
  background: string;
  borderColor: string;
  innerBorderColor: string;
  patternImage: string;
  patternSize?: string;
  glyphOpacity: number;
  glyphColor?: string;
}

export interface CardBackOption {
  id: CardBackId;
  label: string;
  tag: 'Classic' | 'Pattern' | 'Luxury';
  style: CardBackStyle;
}

export const CARD_BACK_OPTIONS: CardBackOption[] = [
  // Classic ───────────────────────────────────────────────────────────────────
  {
    id: 'navy',
    label: 'Royal Navy',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #1e3a5f 0%, #1d4ed8 50%, #1e1b4b 100%)',
      borderColor: 'rgba(255,255,255,0.25)',
      innerBorderColor: 'rgba(255,255,255,0.2)',
      patternImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.08) 4px, rgba(255,255,255,0.08) 5px)',
      glyphOpacity: 0.2,
    },
  },
  {
    id: 'crimson',
    label: 'Crimson',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #7f1d1d 0%, #dc2626 50%, #450a0a 100%)',
      borderColor: 'rgba(255,255,255,0.22)',
      innerBorderColor: 'rgba(255,255,255,0.18)',
      patternImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.08) 4px, rgba(255,255,255,0.08) 5px)',
      glyphOpacity: 0.2,
    },
  },
  {
    id: 'emerald',
    label: 'Emerald',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #064e3b 0%, #059669 50%, #022c22 100%)',
      borderColor: 'rgba(255,255,255,0.2)',
      innerBorderColor: 'rgba(255,255,255,0.16)',
      patternImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.07) 4px, rgba(255,255,255,0.07) 5px)',
      glyphOpacity: 0.18,
    },
  },
  {
    id: 'midnight',
    label: 'Midnight',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #040817 0%, #0a1628 55%, #020510 100%)',
      borderColor: 'rgba(100,149,237,0.4)',
      innerBorderColor: 'rgba(100,149,237,0.22)',
      patternImage: 'radial-gradient(circle, rgba(255,255,255,0.45) 1px, transparent 1px)',
      patternSize: '12px 12px',
      glyphOpacity: 0.15,
      glyphColor: 'rgba(150,180,255,1)',
    },
  },
  {
    id: 'violet',
    label: 'Violet',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #2e1065 0%, #7c3aed 50%, #1a0a3e 100%)',
      borderColor: 'rgba(255,255,255,0.22)',
      innerBorderColor: 'rgba(255,255,255,0.16)',
      patternImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.07) 4px, rgba(255,255,255,0.07) 5px)',
      glyphOpacity: 0.2,
      glyphColor: 'rgba(220,200,255,1)',
    },
  },
  {
    id: 'slate',
    label: 'Slate',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #1e293b 0%, #475569 50%, #0f172a 100%)',
      borderColor: 'rgba(255,255,255,0.2)',
      innerBorderColor: 'rgba(255,255,255,0.14)',
      patternImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.06) 4px, rgba(255,255,255,0.06) 5px)',
      glyphOpacity: 0.18,
    },
  },
  {
    id: 'amber',
    label: 'Amber',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #451a03 0%, #b45309 50%, #292524 100%)',
      borderColor: 'rgba(255,220,100,0.3)',
      innerBorderColor: 'rgba(255,220,100,0.18)',
      patternImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,200,50,0.09) 4px, rgba(255,200,50,0.09) 5px)',
      glyphOpacity: 0.2,
      glyphColor: 'rgba(255,210,80,1)',
    },
  },
  {
    id: 'teal',
    label: 'Teal',
    tag: 'Classic',
    style: {
      background: 'linear-gradient(135deg, #042f2e 0%, #0d9488 50%, #021c1c 100%)',
      borderColor: 'rgba(255,255,255,0.2)',
      innerBorderColor: 'rgba(255,255,255,0.15)',
      patternImage: 'repeating-linear-gradient(45deg, transparent, transparent 4px, rgba(255,255,255,0.07) 4px, rgba(255,255,255,0.07) 5px)',
      glyphOpacity: 0.18,
      glyphColor: 'rgba(160,240,230,1)',
    },
  },
  {
    id: 'wheel',
    label: 'Bicycle Wheel',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #4a0a0a 0%, #8b1414 50%, #2e0606 100%)',
      borderColor: 'rgba(255,255,255,0.28)',
      innerBorderColor: 'rgba(255,255,255,0.18)',
      patternImage: 'repeating-conic-gradient(rgba(255,255,255,0.14) 0deg 6deg, transparent 6deg 12deg)',
      glyphOpacity: 0.22,
      glyphColor: 'rgba(255,220,220,1)',
    },
  },
  // Pattern ───────────────────────────────────────────────────────────────────
  {
    id: 'sunburst',
    label: 'Sunburst',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #180800 0%, #3d1400 50%, #0c0400 100%)',
      borderColor: 'rgba(255,160,0,0.5)',
      innerBorderColor: 'rgba(255,160,0,0.25)',
      patternImage: 'repeating-conic-gradient(rgba(255,140,0,0.2) 0deg 10deg, transparent 10deg 20deg)',
      glyphOpacity: 0.28,
      glyphColor: 'rgba(255,180,40,1)',
    },
  },
  {
    id: 'harlequin',
    label: 'Harlequin',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #1e0533 0%, #3b0764 50%, #170228 100%)',
      borderColor: 'rgba(200,80,255,0.4)',
      innerBorderColor: 'rgba(200,80,255,0.2)',
      patternImage: 'linear-gradient(45deg, rgba(160,50,240,0.3) 25%, transparent 25%, transparent 75%, rgba(160,50,240,0.3) 75%), linear-gradient(45deg, rgba(160,50,240,0.3) 25%, transparent 25%, transparent 75%, rgba(160,50,240,0.3) 75%)',
      patternSize: '14px 14px',
      glyphOpacity: 0.25,
      glyphColor: 'rgba(220,160,255,1)',
    },
  },
  {
    id: 'deco',
    label: 'Art Deco',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #0a0a1a 0%, #16102a 55%, #070710 100%)',
      borderColor: 'rgba(218,165,32,0.55)',
      innerBorderColor: 'rgba(218,165,32,0.3)',
      patternImage: 'repeating-linear-gradient(45deg, rgba(218,165,32,0.14) 0px, rgba(218,165,32,0.14) 1px, transparent 1px, transparent 12px), repeating-linear-gradient(-45deg, rgba(218,165,32,0.14) 0px, rgba(218,165,32,0.14) 1px, transparent 1px, transparent 12px)',
      glyphOpacity: 0.2,
      glyphColor: 'rgba(218,165,32,1)',
    },
  },
  {
    id: 'cosmos',
    label: 'Cosmos',
    tag: 'Pattern',
    style: {
      background: 'radial-gradient(ellipse at 50% 50%, #1a0840 0%, #0a0520 55%, #020210 100%)',
      borderColor: 'rgba(140,80,255,0.4)',
      innerBorderColor: 'rgba(140,80,255,0.2)',
      patternImage: 'radial-gradient(circle, rgba(255,255,255,0.5) 1px, transparent 1px)',
      patternSize: '18px 18px',
      glyphOpacity: 0.18,
      glyphColor: 'rgba(180,150,255,1)',
    },
  },
  {
    id: 'waves',
    label: 'Waves',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #0c1a2e 0%, #163352 50%, #080f1c 100%)',
      borderColor: 'rgba(80,180,255,0.35)',
      innerBorderColor: 'rgba(80,180,255,0.18)',
      patternImage: 'repeating-linear-gradient(0deg, transparent, transparent 6px, rgba(80,180,255,0.1) 6px, rgba(80,180,255,0.1) 7px), repeating-linear-gradient(90deg, transparent, transparent 12px, rgba(80,180,255,0.06) 12px, rgba(80,180,255,0.06) 13px)',
      glyphOpacity: 0.2,
      glyphColor: 'rgba(100,200,255,1)',
    },
  },
  {
    id: 'chevron',
    label: 'Chevron',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #1a0a08 0%, #3d1a14 50%, #0e0604 100%)',
      borderColor: 'rgba(255,120,80,0.35)',
      innerBorderColor: 'rgba(255,120,80,0.18)',
      patternImage: 'repeating-linear-gradient(120deg, rgba(255,100,60,0.12) 0px, rgba(255,100,60,0.12) 1px, transparent 1px, transparent 10px), repeating-linear-gradient(60deg, rgba(255,100,60,0.12) 0px, rgba(255,100,60,0.12) 1px, transparent 1px, transparent 10px)',
      glyphOpacity: 0.22,
      glyphColor: 'rgba(255,150,100,1)',
    },
  },
  {
    id: 'rings',
    label: 'Rings',
    tag: 'Pattern',
    style: {
      background: 'radial-gradient(ellipse at 50% 50%, #1e0045 0%, #0a0020 55%, #030010 100%)',
      borderColor: 'rgba(180,60,255,0.5)',
      innerBorderColor: 'rgba(180,60,255,0.25)',
      patternImage: 'repeating-radial-gradient(circle at 50% 50%, transparent 0px, transparent 9px, rgba(180,60,255,0.2) 9px, rgba(180,60,255,0.2) 11px)',
      glyphOpacity: 0.25,
      glyphColor: 'rgba(210,130,255,1)',
    },
  },
  {
    id: 'hex',
    label: 'Hex Grid',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #050e08 0%, #0d2014 50%, #020808 100%)',
      borderColor: 'rgba(0,200,120,0.35)',
      innerBorderColor: 'rgba(0,200,120,0.18)',
      patternImage: 'repeating-linear-gradient(60deg, rgba(0,200,120,0.1) 0px, rgba(0,200,120,0.1) 1px, transparent 1px, transparent 12px), repeating-linear-gradient(-60deg, rgba(0,200,120,0.1) 0px, rgba(0,200,120,0.1) 1px, transparent 1px, transparent 12px), repeating-linear-gradient(0deg, rgba(0,200,120,0.07) 0px, rgba(0,200,120,0.07) 1px, transparent 1px, transparent 12px)',
      glyphOpacity: 0.2,
      glyphColor: 'rgba(0,220,140,1)',
    },
  },
  {
    id: 'tartan',
    label: 'Tartan',
    tag: 'Pattern',
    style: {
      background: 'linear-gradient(135deg, #050d10 0%, #0a1820 55%, #030810 100%)',
      borderColor: 'rgba(180,220,200,0.3)',
      innerBorderColor: 'rgba(180,220,200,0.15)',
      patternImage: 'repeating-linear-gradient(0deg, rgba(20,80,40,0.55) 0px, rgba(20,80,40,0.55) 5px, transparent 5px, transparent 16px, rgba(0,40,110,0.45) 16px, rgba(0,40,110,0.45) 20px, transparent 20px, transparent 32px), repeating-linear-gradient(90deg, rgba(20,80,40,0.55) 0px, rgba(20,80,40,0.55) 5px, transparent 5px, transparent 16px, rgba(0,40,110,0.45) 16px, rgba(0,40,110,0.45) 20px, transparent 20px, transparent 32px)',
      glyphOpacity: 0.2,
      glyphColor: 'rgba(180,230,200,1)',
    },
  },
  // Luxury ────────────────────────────────────────────────────────────────────
  {
    id: 'gemstone',
    label: 'Gemstone',
    tag: 'Luxury',
    style: {
      background: 'radial-gradient(ellipse at 40% 35%, #1a003a 0%, #08001e 55%, #020008 100%)',
      borderColor: 'rgba(200,100,255,0.65)',
      innerBorderColor: 'rgba(200,100,255,0.3)',
      patternImage: 'repeating-conic-gradient(rgba(200,80,255,0.18) 0deg 30deg, rgba(100,0,200,0.1) 30deg 60deg, rgba(160,20,255,0.14) 60deg 90deg, rgba(80,0,160,0.08) 90deg 120deg)',
      glyphOpacity: 0.32,
      glyphColor: 'rgba(220,150,255,1)',
    },
  },
  {
    id: 'circuit',
    label: 'Circuit Board',
    tag: 'Luxury',
    style: {
      background: 'linear-gradient(135deg, #020c06 0%, #031508 55%, #020a05 100%)',
      borderColor: 'rgba(0,255,100,0.45)',
      innerBorderColor: 'rgba(0,255,100,0.2)',
      patternImage: 'linear-gradient(rgba(0,255,100,0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(0,255,100,0.1) 1px, transparent 1px)',
      patternSize: '10px 10px',
      glyphOpacity: 0.25,
      glyphColor: 'rgba(0,255,100,1)',
    },
  },
  {
    id: 'platinum',
    label: 'Platinum',
    tag: 'Luxury',
    style: {
      background: 'linear-gradient(135deg, #2a2a2e 0%, #8a8a96 50%, #14141a 100%)',
      borderColor: 'rgba(220,220,240,0.6)',
      innerBorderColor: 'rgba(220,220,240,0.3)',
      patternImage: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.07) 0px, rgba(255,255,255,0.07) 1px, transparent 1px, transparent 9px)',
      glyphOpacity: 0.35,
      glyphColor: 'rgba(230,230,245,1)',
    },
  },
  {
    id: 'rose-gold',
    label: 'Rose Gold',
    tag: 'Luxury',
    style: {
      background: 'linear-gradient(135deg, #1a0a0a 0%, #6b2737 40%, #b5606a 75%, #1a0a0a 100%)',
      borderColor: 'rgba(220,150,140,0.6)',
      innerBorderColor: 'rgba(220,150,140,0.3)',
      patternImage: 'repeating-linear-gradient(45deg, rgba(220,150,140,0.1) 0px, rgba(220,150,140,0.1) 1px, transparent 1px, transparent 9px)',
      glyphOpacity: 0.3,
      glyphColor: 'rgba(240,180,170,1)',
    },
  },
  {
    id: 'sapphire',
    label: 'Sapphire',
    tag: 'Luxury',
    style: {
      background: 'linear-gradient(135deg, #020816 0%, #0a1e50 40%, #1a3a9a 75%, #020816 100%)',
      borderColor: 'rgba(100,160,255,0.65)',
      innerBorderColor: 'rgba(100,160,255,0.3)',
      patternImage: 'repeating-linear-gradient(45deg, rgba(100,160,255,0.1) 0px, rgba(100,160,255,0.1) 1px, transparent 1px, transparent 9px)',
      glyphOpacity: 0.3,
      glyphColor: 'rgba(140,190,255,1)',
    },
  },
  {
    id: 'marble',
    label: 'Black Marble',
    tag: 'Luxury',
    style: {
      background: 'linear-gradient(120deg, #0a0a0a 0%, #1e1e1e 30%, #101010 55%, #252525 75%, #0a0a0a 100%)',
      borderColor: 'rgba(255,255,255,0.35)',
      innerBorderColor: 'rgba(255,255,255,0.15)',
      patternImage: 'repeating-linear-gradient(105deg, transparent 0px, transparent 10px, rgba(255,255,255,0.04) 10px, rgba(255,255,255,0.04) 11px, transparent 11px, transparent 22px, rgba(255,255,255,0.02) 22px, rgba(255,255,255,0.02) 23px)',
      glyphOpacity: 0.28,
      glyphColor: 'rgba(240,240,240,1)',
    },
  },
  {
    id: 'filigree',
    label: 'Filigree',
    tag: 'Luxury',
    style: {
      background: 'linear-gradient(135deg, #150300 0%, #2c0700 55%, #0a0100 100%)',
      borderColor: 'rgba(218,165,32,0.6)',
      innerBorderColor: 'rgba(218,165,32,0.28)',
      patternImage: 'repeating-linear-gradient(45deg, rgba(218,165,32,0.22) 0px, rgba(218,165,32,0.22) 1px, transparent 1px, transparent 22px), repeating-linear-gradient(-45deg, rgba(218,165,32,0.22) 0px, rgba(218,165,32,0.22) 1px, transparent 1px, transparent 22px)',
      glyphOpacity: 0.3,
      glyphColor: 'rgba(218,165,32,1)',
    },
  },
  {
    id: 'brocade',
    label: 'Brocade',
    tag: 'Luxury',
    style: {
      background: 'linear-gradient(135deg, #1a0008 0%, #3c0018 50%, #0e0005 100%)',
      borderColor: 'rgba(220,130,160,0.55)',
      innerBorderColor: 'rgba(220,130,160,0.25)',
      patternImage: 'conic-gradient(from 45deg at 50% 50%, transparent 0deg 40deg, rgba(200,80,120,0.28) 40deg 50deg, transparent 50deg 130deg, rgba(200,80,120,0.28) 130deg 140deg, transparent 140deg 220deg, rgba(200,80,120,0.28) 220deg 230deg, transparent 230deg 310deg, rgba(200,80,120,0.28) 310deg 320deg, transparent 320deg 360deg)',
      patternSize: '34px 34px',
      glyphOpacity: 0.28,
      glyphColor: 'rgba(240,170,195,1)',
    },
  },
];

export function getBgOption(id: BackgroundId): BgOption {
  return BACKGROUND_OPTIONS.find(o => o.id === id) ?? BACKGROUND_OPTIONS[0];
}

export function getCardBackOption(id: CardBackId): CardBackOption {
  return CARD_BACK_OPTIONS.find(o => o.id === id) ?? CARD_BACK_OPTIONS[0];
}

// ─── Table felt options ───────────────────────────────────────────────────────

export type FeltId =
  | 'green' | 'blue' | 'burgundy' | 'obsidian'
  | 'pinstripe' | 'diamond' | 'herringbone' | 'stipple' | 'crosshatch'
  | 'gold-velvet' | 'midnight-purple' | 'rose-silk' | 'teal-silk'
  | 'neon-vegas' | 'lava' | 'arctic';

export interface FeltOption {
  id: FeltId;
  label: string;
  tag: 'Classic' | 'Pattern' | 'Luxury' | 'Special';
  felt: string;
  feltOverlay?: string;
  feltOverlaySize?: string;
  rail: string;
  railGlow: string;
  innerBorder: string;
  previewBg: string;
  previewOverlay?: string;
  previewOverlaySize?: string;
}

export const FELT_OPTIONS: FeltOption[] = [
  // Classic ──────────────────────────────────────────────────────────────────
  {
    id: 'green',
    label: 'Casino Green',
    tag: 'Classic',
    felt: 'radial-gradient(ellipse at 50% 35%, #1e5c3a 0%, #0f3322 55%, #0a2218 100%)',
    rail: '#1c1208',
    railGlow: 'rgba(255,255,255,0.06)',
    innerBorder: 'rgba(255,255,255,0.06)',
    previewBg: '#0f3322',
  },
  {
    id: 'blue',
    label: 'Ocean Blue',
    tag: 'Classic',
    felt: 'radial-gradient(ellipse at 50% 35%, #0f3a5c 0%, #092233 55%, #040e1a 100%)',
    rail: '#080c18',
    railGlow: 'rgba(0,150,255,0.12)',
    innerBorder: 'rgba(0,150,255,0.1)',
    previewBg: '#092233',
  },
  {
    id: 'burgundy',
    label: 'Burgundy',
    tag: 'Classic',
    felt: 'radial-gradient(ellipse at 50% 35%, #5c1a24 0%, #3a0f14 55%, #200a0d 100%)',
    rail: '#1a0808',
    railGlow: 'rgba(255,100,100,0.08)',
    innerBorder: 'rgba(255,255,255,0.06)',
    previewBg: '#3a0f14',
  },
  {
    id: 'obsidian',
    label: 'Obsidian',
    tag: 'Classic',
    felt: 'radial-gradient(ellipse at 50% 35%, #1e1e24 0%, #101014 55%, #080808 100%)',
    rail: '#040404',
    railGlow: 'rgba(255,255,255,0.09)',
    innerBorder: 'rgba(255,255,255,0.08)',
    previewBg: '#101014',
  },

  // Pattern ──────────────────────────────────────────────────────────────────
  {
    id: 'pinstripe',
    label: 'Pinstripe',
    tag: 'Pattern',
    felt: 'radial-gradient(ellipse at 50% 35%, #0e2a1e 0%, #081814 55%, #040c0a 100%)',
    feltOverlay: 'repeating-linear-gradient(0deg, transparent, transparent 11px, rgba(255,255,255,0.045) 11px, rgba(255,255,255,0.045) 12px)',
    rail: '#0c1208',
    railGlow: 'rgba(255,255,255,0.06)',
    innerBorder: 'rgba(255,255,255,0.08)',
    previewBg: '#081814',
    previewOverlay: 'repeating-linear-gradient(0deg, transparent, transparent 4px, rgba(255,255,255,0.18) 4px, rgba(255,255,255,0.18) 5px)',
  },
  {
    id: 'diamond',
    label: 'Diamond Weave',
    tag: 'Pattern',
    felt: 'radial-gradient(ellipse at 50% 35%, #122810 0%, #0a1a09 55%, #050e04 100%)',
    feltOverlay: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 1px, transparent 1px, transparent 14px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 1px, transparent 1px, transparent 14px)',
    rail: '#0c1008',
    railGlow: 'rgba(255,255,255,0.06)',
    innerBorder: 'rgba(255,255,255,0.07)',
    previewBg: '#0a1a09',
    previewOverlay: 'repeating-linear-gradient(45deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 8px), repeating-linear-gradient(-45deg, rgba(255,255,255,0.22) 0px, rgba(255,255,255,0.22) 1px, transparent 1px, transparent 8px)',
  },
  {
    id: 'herringbone',
    label: 'Herringbone',
    tag: 'Pattern',
    felt: 'radial-gradient(ellipse at 50% 35%, #1a2a10 0%, #0e1a09 55%, #060e04 100%)',
    feltOverlay: 'repeating-linear-gradient(60deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 10px), repeating-linear-gradient(-60deg, rgba(255,255,255,0.04) 0px, rgba(255,255,255,0.04) 1px, transparent 1px, transparent 10px)',
    rail: '#0e1008',
    railGlow: 'rgba(255,255,255,0.06)',
    innerBorder: 'rgba(255,255,255,0.07)',
    previewBg: '#0e1a09',
    previewOverlay: 'repeating-linear-gradient(60deg, rgba(255,255,255,0.2) 0px, rgba(255,255,255,0.2) 1px, transparent 1px, transparent 6px), repeating-linear-gradient(-60deg, rgba(255,255,255,0.2) 0px, rgba(255,255,255,0.2) 1px, transparent 1px, transparent 6px)',
  },
  {
    id: 'stipple',
    label: 'Stipple',
    tag: 'Pattern',
    felt: 'radial-gradient(ellipse at 50% 35%, #1c4a30 0%, #0e2a1c 55%, #081814 100%)',
    feltOverlay: 'radial-gradient(circle, rgba(255,255,255,0.1) 1px, transparent 1px)',
    feltOverlaySize: '10px 10px',
    rail: '#120e08',
    railGlow: 'rgba(255,255,255,0.06)',
    innerBorder: 'rgba(255,255,255,0.06)',
    previewBg: '#0e2a1c',
    previewOverlay: 'radial-gradient(circle, rgba(255,255,255,0.35) 1px, transparent 1px)',
    previewOverlaySize: '6px 6px',
  },
  {
    id: 'crosshatch',
    label: 'Crosshatch',
    tag: 'Pattern',
    felt: 'radial-gradient(ellipse at 50% 35%, #0a2218 0%, #061410 55%, #030a08 100%)',
    feltOverlay: 'linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
    feltOverlaySize: '18px 18px',
    rail: '#0a0e08',
    railGlow: 'rgba(255,255,255,0.06)',
    innerBorder: 'rgba(255,255,255,0.07)',
    previewBg: '#061410',
    previewOverlay: 'linear-gradient(rgba(255,255,255,0.25) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.25) 1px, transparent 1px)',
    previewOverlaySize: '8px 8px',
  },

  // Luxury ───────────────────────────────────────────────────────────────────
  {
    id: 'gold-velvet',
    label: 'Gold Velvet',
    tag: 'Luxury',
    felt: 'radial-gradient(ellipse at 50% 35%, #3a2800 0%, #201600 55%, #100b00 100%)',
    feltOverlay: 'repeating-linear-gradient(135deg, rgba(255,200,50,0.09) 0px, rgba(255,200,50,0.09) 1px, transparent 1px, transparent 10px)',
    rail: '#1c1408',
    railGlow: 'rgba(200,160,20,0.25)',
    innerBorder: 'rgba(200,160,20,0.18)',
    previewBg: '#201600',
    previewOverlay: 'repeating-linear-gradient(135deg, rgba(255,200,50,0.35) 0px, rgba(255,200,50,0.35) 1px, transparent 1px, transparent 6px)',
  },
  {
    id: 'midnight-purple',
    label: 'Midnight Purple',
    tag: 'Luxury',
    felt: 'radial-gradient(ellipse at 50% 35%, #2a1060 0%, #160830 55%, #080418 100%)',
    feltOverlay: 'repeating-linear-gradient(135deg, rgba(160,80,255,0.08) 0px, rgba(160,80,255,0.08) 1px, transparent 1px, transparent 14px)',
    rail: '#100820',
    railGlow: 'rgba(120,60,200,0.22)',
    innerBorder: 'rgba(160,100,255,0.14)',
    previewBg: '#160830',
    previewOverlay: 'repeating-linear-gradient(135deg, rgba(160,80,255,0.4) 0px, rgba(160,80,255,0.4) 1px, transparent 1px, transparent 7px)',
  },
  {
    id: 'rose-silk',
    label: 'Rose Silk',
    tag: 'Luxury',
    felt: 'radial-gradient(ellipse at 50% 35%, #4a1830 0%, #2a0d1c 55%, #160810 100%)',
    feltOverlay: 'repeating-linear-gradient(135deg, rgba(255,100,150,0.07) 0px, rgba(255,100,150,0.07) 1px, transparent 1px, transparent 12px)',
    rail: '#1a0810',
    railGlow: 'rgba(200,60,100,0.22)',
    innerBorder: 'rgba(255,100,140,0.14)',
    previewBg: '#2a0d1c',
    previewOverlay: 'repeating-linear-gradient(135deg, rgba(255,100,150,0.4) 0px, rgba(255,100,150,0.4) 1px, transparent 1px, transparent 6px)',
  },
  {
    id: 'teal-silk',
    label: 'Teal Silk',
    tag: 'Luxury',
    felt: 'radial-gradient(ellipse at 50% 35%, #063a38 0%, #032020 55%, #011010 100%)',
    feltOverlay: 'repeating-linear-gradient(135deg, rgba(0,200,180,0.07) 0px, rgba(0,200,180,0.07) 1px, transparent 1px, transparent 12px)',
    rail: '#081818',
    railGlow: 'rgba(0,180,160,0.22)',
    innerBorder: 'rgba(0,200,180,0.14)',
    previewBg: '#032020',
    previewOverlay: 'repeating-linear-gradient(135deg, rgba(0,200,180,0.4) 0px, rgba(0,200,180,0.4) 1px, transparent 1px, transparent 6px)',
  },

  // Special ──────────────────────────────────────────────────────────────────
  {
    id: 'neon-vegas',
    label: 'Neon Vegas',
    tag: 'Special',
    felt: '#060408',
    feltOverlay: 'linear-gradient(rgba(0,255,100,0.07) 1px, transparent 1px), linear-gradient(90deg, rgba(255,0,200,0.05) 1px, transparent 1px)',
    feltOverlaySize: '24px 24px',
    rail: '#0c0414',
    railGlow: 'rgba(0,255,150,0.28)',
    innerBorder: 'rgba(0,255,150,0.14)',
    previewBg: '#060408',
    previewOverlay: 'linear-gradient(rgba(0,255,100,0.3) 1px, transparent 1px), linear-gradient(90deg, rgba(255,0,200,0.22) 1px, transparent 1px)',
    previewOverlaySize: '8px 8px',
  },
  {
    id: 'lava',
    label: 'Lava',
    tag: 'Special',
    felt: 'radial-gradient(ellipse at 50% 35%, #5a1000 0%, #300800 55%, #180400 100%)',
    feltOverlay: 'radial-gradient(ellipse at 30% 60%, rgba(255,100,0,0.18) 0%, transparent 50%), radial-gradient(ellipse at 70% 30%, rgba(255,50,0,0.12) 0%, transparent 45%)',
    rail: '#1c0800',
    railGlow: 'rgba(255,80,0,0.35)',
    innerBorder: 'rgba(255,80,0,0.18)',
    previewBg: '#300800',
    previewOverlay: 'radial-gradient(ellipse at 30% 70%, rgba(255,120,0,0.5) 0%, transparent 55%)',
  },
  {
    id: 'arctic',
    label: 'Arctic',
    tag: 'Special',
    felt: 'radial-gradient(ellipse at 50% 35%, #0a2030 0%, #061422 55%, #030a14 100%)',
    feltOverlay: 'radial-gradient(ellipse at 50% 30%, rgba(150,220,255,0.15) 0%, transparent 60%), repeating-linear-gradient(60deg, rgba(150,220,255,0.035) 0px, rgba(150,220,255,0.035) 1px, transparent 1px, transparent 20px)',
    rail: '#08101c',
    railGlow: 'rgba(100,200,255,0.25)',
    innerBorder: 'rgba(100,200,255,0.14)',
    previewBg: '#061422',
    previewOverlay: 'radial-gradient(ellipse at 50% 30%, rgba(150,220,255,0.5) 0%, transparent 60%)',
  },
];

export function getFeltOption(id: FeltId): FeltOption {
  return FELT_OPTIONS.find(o => o.id === id) ?? FELT_OPTIONS[0];
}
