import { Card } from './types.js';

let cheatIdCounter = 9_000_000;
function freshId(): string { return `cheat_${++cheatIdCounter}`; }
function mkCard(suit: string, rank: string): Card { return { suit: suit as any, rank: rank as any, id: freshId() }; }

type CS = { suit: string; rank: string };
function cs(suit: string, rank: string): CS { return { suit, rank }; }
function cKey(c: CS) { return `${c.suit}:${c.rank}`; }

export const HAND_RANKING_NAMES = [
  'Royal Flush', 'Straight Flush', 'Four of a Kind', 'Full House',
  'Flush', 'Straight', 'Three of a Kind', 'Two Pair', 'One Pair', 'High Card',
] as const;

export type HandRankingName = typeof HAND_RANKING_NAMES[number];

type Template = {
  hole: [CS, CS];
  core: [CS, CS, CS];
  fillers: [CS, CS];
};

function T(h0: CS, h1: CS, c0: CS, c1: CS, c2: CS, f0: CS, f1: CS): Template {
  return { hole: [h0, h1], core: [c0, c1, c2], fillers: [f0, f1] };
}

const TEMPLATES: Record<string, Template[]> = {
  'Royal Flush': [
    T(cs('spades','A'), cs('spades','K'),     cs('spades','Q'),   cs('spades','J'),   cs('spades','10'),   cs('hearts','3'),   cs('diamonds','4')),
    T(cs('hearts','A'), cs('hearts','K'),     cs('hearts','Q'),   cs('hearts','J'),   cs('hearts','10'),   cs('clubs','3'),    cs('diamonds','4')),
    T(cs('diamonds','A'), cs('diamonds','K'), cs('diamonds','Q'), cs('diamonds','J'), cs('diamonds','10'), cs('clubs','3'),    cs('hearts','4')),
    T(cs('clubs','A'), cs('clubs','K'),       cs('clubs','Q'),    cs('clubs','J'),    cs('clubs','10'),    cs('hearts','3'),   cs('diamonds','4')),
  ],
  'Straight Flush': [
    T(cs('spades','9'), cs('spades','8'),     cs('spades','7'),   cs('spades','6'),   cs('spades','5'),    cs('hearts','3'),   cs('diamonds','4')),
    T(cs('hearts','9'), cs('hearts','8'),     cs('hearts','7'),   cs('hearts','6'),   cs('hearts','5'),    cs('clubs','3'),    cs('diamonds','4')),
    T(cs('diamonds','9'), cs('diamonds','8'), cs('diamonds','7'), cs('diamonds','6'), cs('diamonds','5'),  cs('clubs','3'),    cs('hearts','4')),
    T(cs('clubs','9'), cs('clubs','8'),       cs('clubs','7'),    cs('clubs','6'),    cs('clubs','5'),     cs('hearts','3'),   cs('diamonds','4')),
  ],
  'Four of a Kind': [
    T(cs('spades','A'), cs('hearts','A'),   cs('diamonds','A'), cs('clubs','A'),   cs('spades','K'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','K'), cs('hearts','K'),   cs('diamonds','K'), cs('clubs','K'),   cs('spades','Q'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','Q'), cs('hearts','Q'),   cs('diamonds','Q'), cs('clubs','Q'),   cs('spades','J'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','J'), cs('hearts','J'),   cs('diamonds','J'), cs('clubs','J'),   cs('spades','10'), cs('hearts','3'),   cs('diamonds','4')),
  ],
  'Full House': [
    T(cs('spades','Q'), cs('hearts','Q'),   cs('diamonds','Q'), cs('spades','J'),  cs('hearts','J'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','J'), cs('hearts','J'),   cs('diamonds','J'), cs('spades','10'), cs('hearts','10'), cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','9'), cs('hearts','9'),   cs('diamonds','9'), cs('spades','8'),  cs('hearts','8'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','8'), cs('hearts','8'),   cs('diamonds','8'), cs('spades','7'),  cs('hearts','7'),  cs('hearts','3'),   cs('diamonds','4')),
  ],
  'Flush': [
    T(cs('clubs','A'), cs('clubs','J'),       cs('clubs','9'),    cs('clubs','6'),    cs('clubs','2'),    cs('hearts','3'),   cs('diamonds','4')),
    T(cs('hearts','A'), cs('hearts','J'),     cs('hearts','9'),   cs('hearts','6'),   cs('hearts','2'),   cs('clubs','3'),    cs('diamonds','4')),
    T(cs('diamonds','A'), cs('diamonds','J'), cs('diamonds','9'), cs('diamonds','6'), cs('diamonds','2'), cs('clubs','3'),    cs('hearts','4')),
    T(cs('spades','A'), cs('spades','J'),     cs('spades','9'),   cs('spades','6'),   cs('spades','2'),   cs('hearts','3'),   cs('diamonds','4')),
  ],
  'Straight': [
    T(cs('spades','A'), cs('hearts','K'),   cs('diamonds','Q'), cs('clubs','J'),  cs('spades','10'), cs('hearts','3'),   cs('diamonds','4')),
    T(cs('diamonds','A'), cs('clubs','K'), cs('hearts','Q'),   cs('spades','J'), cs('diamonds','10'),cs('hearts','3'),   cs('clubs','4')),
    T(cs('spades','9'), cs('hearts','8'),   cs('diamonds','7'), cs('clubs','6'),  cs('hearts','5'),  cs('spades','3'),   cs('diamonds','4')),
    T(cs('diamonds','9'), cs('clubs','8'), cs('hearts','7'),   cs('spades','6'), cs('diamonds','5'), cs('hearts','3'),   cs('clubs','4')),
  ],
  'Three of a Kind': [
    T(cs('spades','A'), cs('hearts','A'),   cs('diamonds','A'), cs('spades','K'),  cs('hearts','Q'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','K'), cs('hearts','K'),   cs('diamonds','K'), cs('spades','Q'),  cs('hearts','J'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','Q'), cs('hearts','Q'),   cs('diamonds','Q'), cs('spades','J'),  cs('hearts','9'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','J'), cs('hearts','J'),   cs('diamonds','J'), cs('spades','10'), cs('hearts','8'),  cs('hearts','3'),   cs('diamonds','4')),
  ],
  'Two Pair': [
    T(cs('spades','A'), cs('hearts','K'),   cs('diamonds','A'), cs('clubs','K'),  cs('spades','Q'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('diamonds','K'), cs('clubs','Q'), cs('hearts','K'),   cs('spades','Q'), cs('diamonds','J'), cs('hearts','3'),   cs('clubs','4')),
    T(cs('spades','J'), cs('hearts','10'), cs('diamonds','J'), cs('clubs','10'), cs('spades','9'),  cs('hearts','3'),   cs('diamonds','4')),
    T(cs('diamonds','9'), cs('clubs','8'), cs('hearts','9'),   cs('spades','8'), cs('diamonds','7'), cs('hearts','3'),   cs('clubs','4')),
  ],
  'One Pair': [
    T(cs('spades','A'), cs('hearts','A'),   cs('spades','K'),  cs('hearts','Q'),  cs('diamonds','J'), cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','K'), cs('hearts','K'),   cs('spades','Q'),  cs('hearts','J'),  cs('diamonds','9'), cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','Q'), cs('hearts','Q'),   cs('spades','J'),  cs('hearts','9'),  cs('diamonds','7'), cs('hearts','3'),   cs('diamonds','4')),
    T(cs('spades','J'), cs('hearts','J'),   cs('spades','10'), cs('hearts','8'),  cs('diamonds','6'), cs('hearts','3'),   cs('diamonds','4')),
  ],
  'High Card': [
    T(cs('spades','A'), cs('hearts','K'),   cs('clubs','Q'),  cs('diamonds','J'), cs('spades','9'),   cs('hearts','3'),   cs('diamonds','4')),
    T(cs('diamonds','A'), cs('clubs','K'), cs('spades','Q'), cs('hearts','J'),  cs('diamonds','9'),  cs('hearts','3'),   cs('clubs','4')),
    T(cs('hearts','A'), cs('diamonds','K'),cs('clubs','Q'),  cs('spades','J'),  cs('hearts','9'),    cs('clubs','3'),    cs('diamonds','4')),
    T(cs('clubs','A'), cs('spades','K'),   cs('hearts','Q'), cs('diamonds','J'), cs('clubs','9'),    cs('hearts','3'),   cs('spades','4')),
  ],
};

/**
 * Given a deck, pull out a card matching suit+rank. If found, remove it and return it.
 * If not found (already removed), synthesize a new card object.
 */
export function pullFromDeck(deck: Card[], suit: string, rank: string): { card: Card; deck: Card[] } {
  const idx = deck.findIndex(d => d.suit === suit && d.rank === rank);
  if (idx >= 0) {
    const card = deck[idx];
    const newDeck = [...deck.slice(0, idx), ...deck.slice(idx + 1)];
    return { card, deck: newDeck };
  }
  return { card: mkCard(suit, rank), deck };
}

export interface RankingAssignment {
  playerId: string;
  ranking: string;
}

export interface GeneratedHands {
  holeCards: Record<string, CS[]>;
  communityCards: CS[];
}

export function generateRankingHands(assignments: RankingAssignment[]): GeneratedHands {
  const usedKeys = new Set<string>();
  const holeResult: Record<string, CS[]> = {};
  let communityCore: CS[] | null = null;
  let communityFillers: CS[] | null = null;

  const sorted = [...assignments].sort((a, b) => {
    const ia = HAND_RANKING_NAMES.indexOf(a.ranking as HandRankingName);
    const ib = HAND_RANKING_NAMES.indexOf(b.ranking as HandRankingName);
    return ia - ib;
  });

  for (const { playerId, ranking } of sorted) {
    const templates = TEMPLATES[ranking] ?? [];
    let assigned = false;

    // Shuffle templates so the same hand type looks different each time
    const shuffledTemplates = [...templates].sort(() => Math.random() - 0.5);
    for (const t of shuffledTemplates) {
      const allCards: CS[] = [...t.hole, ...t.core, ...t.fillers];
      if (allCards.some(c => usedKeys.has(cKey(c)))) continue;

      if (communityCore === null) {
        communityCore = [...t.core];
        communityFillers = [...t.fillers];
        t.core.forEach(c => usedKeys.add(cKey(c)));
        t.fillers.forEach(c => usedKeys.add(cKey(c)));
      } else {
        if (t.hole.some(c => usedKeys.has(cKey(c)))) continue;
      }

      t.hole.forEach(c => usedKeys.add(cKey(c)));
      holeResult[playerId] = [t.hole[0], t.hole[1]];
      assigned = true;
      break;
    }

    if (!assigned) {
      console.warn(`[cheat-engine] No non-conflicting template for "${ranking}" player ${playerId}`);
    }
  }

  // Put fillers BEFORE core so hand-completing cards arrive late:
  //   community[0,1] = fillers (filler cards on flop cards 1&2)
  //   community[2]   = core[0] (1st hand card on flop card 3)
  //   community[3]   = core[1] (2nd hand card on turn)
  //   community[4]   = core[2] (3rd hand card on river — hand complete)
  // This prevents the hand from being achievable before the river.
  const allComm: CS[] = [...(communityFillers ?? []), ...(communityCore ?? [])];

  const extraFillers: CS[] = [
    cs('hearts','2'), cs('diamonds','2'), cs('clubs','2'), cs('spades','2'),
    cs('hearts','3'), cs('diamonds','3'), cs('clubs','3'), cs('spades','3'),
  ];
  for (const f of extraFillers) {
    if (allComm.length >= 5) break;
    if (!usedKeys.has(cKey(f))) { allComm.unshift(f); usedKeys.add(cKey(f)); }
  }

  return {
    holeCards: holeResult,
    communityCards: allComm.slice(0, 5),
  };
}
