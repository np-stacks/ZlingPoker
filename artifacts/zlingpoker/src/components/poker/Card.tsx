import React from 'react';
import { Card as CardType } from '@/context/SocketContext';
import { cn } from '@/lib/utils';
import { useCardBackStyle } from '@/context/ThemeContext';

const SUIT_SYMBOL: Record<string, string> = {
  hearts: '♥',
  diamonds: '♦',
  clubs: '♣',
  spades: '♠',
  joker: '★',
  hidden: '',
};

const SUIT_COLOR: Record<string, string> = {
  hearts: 'text-red-600',
  diamonds: 'text-red-600',
  clubs: 'text-gray-900',
  spades: 'text-gray-900',
  joker: '',
  hidden: '',
};

// Unicode suit glyphs render at very different visual sizes; normalize them
const SUIT_SCALE: Record<string, number> = {
  hearts:   0.78,
  diamonds: 1.00,
  clubs:    0.82,
  spades:   0.90,
  joker:    1.00,
  hidden:   1.00,
};

function Suit({ suit, className }: { suit: string; className?: string }) {
  const scale = SUIT_SCALE[suit] ?? 1;
  return (
    <span
      className={className}
      style={{ display: 'inline-block', transform: `scale(${scale})`, transformOrigin: 'center' }}
    >
      {SUIT_SYMBOL[suit] ?? ''}
    </span>
  );
}

// size: 'mini' = 36px wide  (only top-left corner shown)
//       'xs'   = 42px wide  (full face — top, center, bottom — compact)
//       'sm'   = 52px wide  (full face — top, center, bottom)
//       'lg'   = 64px wide  (full, default)
// Height is always derived from aspect-ratio: 2/3 so the ratio is
// locked regardless of screen size or scale transform.
export type CardSize = 'mini' | 'xs' | 'sm' | 'lg';

interface CardProps {
  card: CardType;
  className?: string;
  faceDown?: boolean;
  /** Shorthand for size="mini". Kept for backward compat. */
  mini?: boolean;
  size?: CardSize;
}

// Inline styles enforce exact 2:3 dimensions — cannot be overridden by
// any Tailwind class, flex container, or grid layout.
const SIZE_STYLE: Record<CardSize, React.CSSProperties> = {
  mini: { width: 36, minWidth: 36, height: 54, minHeight: 54, flexShrink: 0 },
  xs:   { width: 42, minWidth: 42, height: 63, minHeight: 63, flexShrink: 0 },
  sm:   { width: 52, minWidth: 52, height: 78, minHeight: 78, flexShrink: 0 },
  lg:   { width: 64, minWidth: 64, height: 96, minHeight: 96, flexShrink: 0 },
};

const RANK_SIZE: Record<CardSize, (rank: string) => string> = {
  mini: (r) => r === '10' ? 'text-[7px]' : 'text-[8px]',
  xs:   (r) => r === '10' ? 'text-[8px]' : 'text-[9px]',
  sm:   (r) => r === '10' ? 'text-[9px]' : 'text-[10px]',
  lg:   (r) => r === '10' ? 'text-sm' : 'text-base',
};

const SUIT_SIZE: Record<CardSize, string> = {
  mini: 'text-[7px]',
  xs:   'text-[7px]',
  sm:   'text-[8px]',
  lg:   'text-xs',
};

const PAD: Record<CardSize, string> = {
  mini: 'p-0.5',
  xs:   'p-1',
  sm:   'p-1.5',
  lg:   'p-1.5',
};

const CENTER_SUIT_SIZE: Record<CardSize, string> = {
  mini: 'text-[16px]',
  xs:   'text-[14px]',
  sm:   'text-xl',
  lg:   'text-4xl',
};

export function Card({ card, className, faceDown = false, mini = false, size: sizeProp }: CardProps) {
  const size: CardSize = sizeProp ?? (mini ? 'mini' : 'lg');
  const showCenter = true;
  const showBottom = size !== 'mini';
  const back = useCardBackStyle();

  if (faceDown || card.suit === 'hidden') {
    return (
      <div
        className={cn("relative rounded-lg shadow-lg overflow-hidden flex-shrink-0", className)}
        style={{
          ...SIZE_STYLE[size],
          background: back.background,
          border: `2px solid ${back.borderColor}`,
        }}
      >
        <div className="absolute rounded-md" style={{ inset: 4, border: `1px solid ${back.innerBorderColor}` }} />
        <div
          className="absolute inset-0 flex items-center justify-center text-2xl"
          style={{ opacity: back.glyphOpacity, color: back.glyphColor ?? '#fff' }}
        >
          🂠
        </div>
        <div
          className="absolute inset-0"
          style={{
            backgroundImage: back.patternImage,
            backgroundSize: back.patternSize ?? 'auto',
            opacity: 0.9,
          }}
        />
      </div>
    );
  }

  const isJoker = card.suit === 'joker';
  const colorClass = SUIT_COLOR[card.suit] ?? '';

  if (isJoker) {
    const labelSize = size === 'lg' ? 'text-sm' : size === 'sm' ? 'text-[9px]' : 'text-[8px]';
    const starSize = size === 'lg' ? 'text-xs' : 'text-[7px]';
    return (
      <div
        className={cn(
          "relative rounded-lg border border-gray-300 bg-white shadow-lg overflow-hidden flex-shrink-0 flex flex-col",
          PAD[size],
          className
        )}
        style={SIZE_STYLE[size]}
      >
        <span className={cn("font-black leading-none bg-gradient-to-br from-purple-600 to-pink-500 bg-clip-text text-transparent", starSize)}>★</span>
        <div className="flex-1 flex items-center justify-center">
          <span className={cn("font-black bg-gradient-to-br from-purple-600 to-pink-500 bg-clip-text text-transparent", labelSize)}>JKR</span>
        </div>
        <span className={cn("font-black leading-none bg-gradient-to-br from-purple-600 to-pink-500 bg-clip-text text-transparent rotate-180 self-end", starSize)}>★</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "relative rounded-lg border border-gray-300 bg-white shadow-md overflow-hidden flex-shrink-0 flex flex-col",
        PAD[size],
        className
      )}
      style={SIZE_STYLE[size]}
    >
      {/* Top-left corner */}
      <div className={cn("flex flex-col items-start leading-none", colorClass)}>
        <span className={cn("font-black leading-none", RANK_SIZE[size](card.rank))}>{card.rank}</span>
        <Suit suit={card.suit} className={cn("leading-none", SUIT_SIZE[size])} />
      </div>

      {/* Center suit */}
      {showCenter && (
        <div className={cn("flex-1 flex items-center justify-center", colorClass)}>
          <Suit suit={card.suit} className={cn("leading-none select-none", CENTER_SUIT_SIZE[size])} />
        </div>
      )}

      {/* Spacer for mini (no center section) */}
      {!showCenter && <div className="flex-1" />}

      {/* Bottom-right corner — rotate-180 + items-start so after rotation it appears bottom-right */}
      {showBottom && (
        <div className={cn("flex flex-col items-start leading-none rotate-180", colorClass)}>
          <span className={cn("font-black leading-none", RANK_SIZE[size](card.rank))}>{card.rank}</span>
          <Suit suit={card.suit} className={cn("leading-none", SUIT_SIZE[size])} />
        </div>
      )}
    </div>
  );
}
