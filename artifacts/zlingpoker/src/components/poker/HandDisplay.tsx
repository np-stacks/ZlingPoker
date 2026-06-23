import { Card as CardType } from '@/context/SocketContext';

export function evaluateHandName(
  holeCards: CardType[],
  communityCards: CardType[],
): string {
  const cards = [...holeCards, ...communityCards].filter(
    (c) => c.suit !== 'hidden' && c.rank !== 'HIDDEN'
  );
  if (cards.length < 2) return '';

  const jokers = cards.filter((c) => c.suit === 'joker');
  const stdCards = cards.filter((c) => c.suit !== 'joker');
  const jc = jokers.length;

  const rankCounts: Record<string, number> = {};
  const suitCounts: Record<string, number> = {};
  for (const c of stdCards) {
    rankCounts[c.rank] = (rankCounts[c.rank] || 0) + 1;
    suitCounts[c.suit] = (suitCounts[c.suit] || 0) + 1;
  }

  const counts = Object.values(rankCounts).sort((a, b) => b - a);
  const maxOfAKind = (counts[0] ?? 0) + jc;
  const secondOfAKind = counts[1] ?? 0;
  const maxSuit = Math.max(0, ...Object.values(suitCounts));

  // Check for straights
  const rankOrder = ['A', 'K', 'Q', 'J', '10', '9', '8', '7', '6', '5', '4', '3', '2'];
  const rankSet = new Set<string>(stdCards.map((c) => c.rank));
  let hasStraight = false;
  let hasFlushStraight = false;

  for (let i = 0; i <= rankOrder.length - 5; i++) {
    const window = rankOrder.slice(i, i + 5);
    const missing = window.filter((r) => !rankSet.has(r)).length;
    if (missing <= jc) {
      hasStraight = true;
      const suitWindow = stdCards.filter((c) => window.includes(c.rank));
      const suitFreq: Record<string, number> = {};
      for (const c of suitWindow) suitFreq[c.suit] = (suitFreq[c.suit] || 0) + 1;
      const maxSuitInWindow = Math.max(0, ...Object.values(suitFreq));
      if (maxSuitInWindow + missing + jc >= 5) hasFlushStraight = true;
      break;
    }
  }

  if (hasFlushStraight) {
    if (rankSet.has('A') && rankSet.has('K') && rankSet.has('Q') && rankSet.has('J') && rankSet.has('10')) {
      return 'Royal Flush';
    }
    return 'Straight Flush';
  }

  if (maxOfAKind >= 4) return 'Four of a Kind';

  const threes = counts.filter((c) => c >= 3).length;
  const twos = counts.filter((c) => c >= 2).length;

  if (threes >= 1 && twos >= 2) return 'Full House';
  if (threes >= 1 && jc >= 1) return 'Full House';

  if (maxSuit + jc >= 5) return 'Flush';
  if (hasStraight) return 'Straight';
  if (maxOfAKind >= 3) return 'Three of a Kind';
  if (twos >= 2 || (twos >= 1 && jc >= 1)) return 'Two Pair';
  if (twos >= 1 || jc >= 1) return 'One Pair';

  for (const r of rankOrder) {
    if (rankCounts[r]) return `${r} High`;
  }
  return 'High Card';
}
