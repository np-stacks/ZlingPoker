import { Card, DeckType, ALL_RANKS, ALL_SUITS } from './types.js';

let cardIdCounter = 0;

function makeId(): string {
  return `c${++cardIdCounter}`;
}

const STANDARD_TEMPLATES: Array<{ suit: Card['suit']; rank: Card['rank'] }> =
  ALL_SUITS.flatMap(suit => ALL_RANKS.map(rank => ({ suit: suit as Card['suit'], rank: rank as Card['rank'] })));

const JOKER_TEMPLATES: Array<{ suit: Card['suit']; rank: Card['rank'] }> = [
  ...STANDARD_TEMPLATES,
  { suit: 'joker', rank: 'JOKER' },
  { suit: 'joker', rank: 'JOKER' },
];

export function createDeck(deckType: DeckType): Card[] {
  if (deckType === 'infinite') {
    // 200 cards sampled uniformly from 52 standard cards — no jokers.
    const deck: Card[] = [];
    for (let i = 0; i < 200; i++) {
      const tmpl = STANDARD_TEMPLATES[Math.floor(Math.random() * STANDARD_TEMPLATES.length)];
      deck.push({ suit: tmpl.suit, rank: tmpl.rank, id: makeId() });
    }
    return deck;
  }

  const deck: Card[] = [];
  for (const suit of ALL_SUITS) {
    for (const rank of ALL_RANKS) {
      deck.push({ suit, rank, id: makeId() });
    }
  }

  if (deckType === 'jokers') {
    deck.push({ suit: 'joker', rank: 'JOKER', id: makeId() });
    deck.push({ suit: 'joker', rank: 'JOKER', id: makeId() });
  }

  return shuffle(deck);
}

export function shuffle<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function dealCards(deck: Card[], count: number): { cards: Card[]; remaining: Card[] } {
  const cards = deck.slice(0, count);
  const remaining = deck.slice(count);
  return { cards, remaining };
}
