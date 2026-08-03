import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ThemeSettings, DEFAULT_THEME, THEME_STORAGE_KEY,
  BackgroundId, CardBackId, FeltId, LightDark, NameTagId,
  getBgOption, getCardBackOption, getFeltOption,
} from '@/lib/themes';

const NAME_TAG_STORAGE_KEY = 'zling_nametag_id';

const CUSTOM_BG_KEY = 'zp-custom-bg';

interface ThemeContextValue {
  theme: ThemeSettings;
  setMode: (m: LightDark) => void;
  setBackground: (id: BackgroundId) => void;
  setCardBack: (id: CardBackId) => void;
  setFelt: (id: FeltId) => void;
  customBgUrl: string | null;
  setCustomBackground: (url: string | null) => void;
  nameTagId: NameTagId;
  setNameTag: (id: NameTagId) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function loadTheme(): ThemeSettings {
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ThemeSettings>;
      const merged = { ...DEFAULT_THEME, ...parsed };
      // Always derive mode from the saved background so light backgrounds
      // restore light mode correctly even on first load after a page refresh.
      merged.mode = modeForBg(merged.backgroundId);
      return merged;
    }
  } catch {}
  return DEFAULT_THEME;
}

function loadCustomBgUrl(): string | null {
  try { return localStorage.getItem(CUSTOM_BG_KEY); } catch { return null; }
}

function saveTheme(t: ThemeSettings) {
  try { localStorage.setItem(THEME_STORAGE_KEY, JSON.stringify(t)); } catch {}
}

function applyCustomBackground(url: string) {
  document.body.style.backgroundColor = '';
  document.body.style.backgroundImage = `url("${url}")`;
  document.body.style.backgroundSize = 'cover';
  document.body.style.backgroundPosition = 'center center';
  document.body.style.backgroundRepeat = 'no-repeat';
  document.body.style.backgroundAttachment = 'fixed';
}

function applyBackground(id: BackgroundId) {
  if (id === 'custom') return;
  const bg = getBgOption(id);
  const isGrad = (s: string) => s.includes('gradient');

  document.body.style.backgroundColor = '';
  document.body.style.backgroundImage = '';
  document.body.style.backgroundSize = '';

  if (bg.bodyImage) {
    if (isGrad(bg.body)) {
      document.body.style.backgroundImage = `${bg.bodyImage}, ${bg.body}`;
      document.body.style.backgroundSize = bg.bodySize ? `${bg.bodySize}, auto` : '';
    } else {
      document.body.style.backgroundColor = bg.body;
      document.body.style.backgroundImage = bg.bodyImage;
      document.body.style.backgroundSize = bg.bodySize ?? '';
    }
  } else {
    if (isGrad(bg.body)) {
      document.body.style.backgroundImage = bg.body;
    } else {
      document.body.style.backgroundColor = bg.body;
    }
    document.body.style.backgroundSize = bg.bodySize ?? '';
  }

  document.body.style.backgroundRepeat = bg.bodyRepeat ?? 'repeat';
  document.body.style.backgroundAttachment = 'fixed';
}

function applyMode(mode: LightDark) {
  if (mode === 'light') {
    document.documentElement.classList.add('zp-light');
    document.documentElement.classList.remove('zp-dark');
  } else {
    document.documentElement.classList.add('zp-dark');
    document.documentElement.classList.remove('zp-light');
  }
}

/** Derive the correct mode purely from the background id. */
function modeForBg(id: BackgroundId): LightDark {
  if (id === 'custom') return 'dark';
  return getBgOption(id).tag === 'Light' ? 'light' : 'dark';
}

function loadNameTagId(): NameTagId {
  try { return (localStorage.getItem(NAME_TAG_STORAGE_KEY) as NameTagId) || 'none'; } catch { return 'none'; }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setTheme] = useState<ThemeSettings>(loadTheme);
  const [customBgUrl, setCustomBgUrl] = useState<string | null>(loadCustomBgUrl);
  const [nameTagId, setNameTagState] = useState<NameTagId>(loadNameTagId);

  // Apply saved mode on mount, then track changes
  useEffect(() => {
    applyMode(theme.mode);
  }, [theme.mode]);

  useEffect(() => {
    if (theme.backgroundId === 'custom' && customBgUrl) {
      applyCustomBackground(customBgUrl);
    } else if (theme.backgroundId !== 'custom') {
      applyBackground(theme.backgroundId);
    }
  }, [theme.backgroundId, customBgUrl]);

  const update = (patch: Partial<ThemeSettings>) => {
    setTheme(prev => {
      const next = { ...prev, ...patch };
      saveTheme(next);
      return next;
    });
  };

  const setCustomBackground = (url: string | null) => {
    try {
      if (url) {
        localStorage.setItem(CUSTOM_BG_KEY, url);
      } else {
        localStorage.removeItem(CUSTOM_BG_KEY);
      }
    } catch {}
    setCustomBgUrl(url);
    update({ backgroundId: url ? 'custom' : DEFAULT_THEME.backgroundId });
  };

  const setNameTag = (id: NameTagId) => {
    try { localStorage.setItem(NAME_TAG_STORAGE_KEY, id); } catch {}
    setNameTagState(id);
  };

  return (
    <ThemeContext.Provider value={{
      theme,
      setMode: (m) => update({ mode: m }),
      setBackground: (id) => update({ backgroundId: id, mode: modeForBg(id) }),
      setCardBack: (id) => update({ cardBackId: id }),
      setFelt: (id) => update({ feltId: id }),
      customBgUrl,
      setCustomBackground,
      nameTagId,
      setNameTag,
    }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used inside ThemeProvider');
  return ctx;
}

export function useCardBackStyle() {
  const { theme } = useTheme();
  return getCardBackOption(theme.cardBackId).style;
}

export function useFeltOption() {
  const { theme } = useTheme();
  return getFeltOption(theme.feltId ?? 'green');
}
