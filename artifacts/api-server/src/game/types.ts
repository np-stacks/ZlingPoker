export type Suit = 'hearts' | 'diamonds' | 'clubs' | 'spades';
export type Rank = '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K' | 'A' | 'JOKER';
export type GameMode = 'regular' | 'jokers' | 'infinite';
export type DeckType = 'regular' | 'jokers' | 'infinite';
export type GamePhase = 'waiting' | 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type PlayerAction = 'fold' | 'check' | 'call' | 'raise' | 'all-in';

export interface Card {
  suit: Suit | 'joker';
  rank: Rank;
  id: string;
}

export interface Player {
  id: string;
  deviceId: string;
  name: string;
  seatIndex: number;
  chips: number;
  holeCards: Card[];
  currentBet: number;
  totalBetThisHand: number;
  folded: boolean;
  allIn: boolean;
  afk: boolean;
  isHost: boolean;
  connected: boolean;
  showCards: boolean;
  hasActed: boolean;
  /** Set to Date.now() when the tab is closed. Null for manual-AFK players. */
  disconnectedAt: number | null;
  /** Handle for the 10-second grace timer — delays unseat/fold/host-transfer on disconnect. */
  disconnectGraceHandle: ReturnType<typeof setTimeout> | null;
  /** Handle for the 5-minute auto-kick timeout — stored so we can cancel on reconnect. */
  disconnectKickHandle: ReturnType<typeof setTimeout> | null;
  /** True for AI-controlled bot players */
  isBot?: boolean;
  /** Per-player host-controlled mutes */
  muteChat?: boolean;
  muteReact?: boolean;
  muteSound?: boolean;
  /** Cosmetic name tag shape/pattern ID */
  nameTagId?: string;
  /** Pending seat request — player is waiting for host approval */
  seatRequest?: { seatIndex: number; timestamp: number };
}

export interface SidePot {
  amount: number;
  eligiblePlayerIds: string[];
}

export interface GameState {
  phase: GamePhase;
  communityCards: Card[];
  pot: number;
  sidePots: SidePot[];
  dealerSeatIndex: number;
  smallBlindSeatIndex: number;
  bigBlindSeatIndex: number;
  currentPlayerSeatIndex: number;
  currentBet: number;
  minRaise: number;
  deck: Card[];
  handNumber: number;
  lastAggressorSeatIndex: number;
  turnDeadline: number;
  pendingPhaseAdvance?: boolean;
}

export interface CheatCardSpec {
  suit: string;
  rank: string;
}

export interface CheatConfig {
  mode: 'manual' | 'rankings';
  holeCards: Record<string, CheatCardSpec[]>;
  communityCards: CheatCardSpec[] | null;
  handRankings: Record<string, string>;
}

export interface Room {
  code: string;
  mode: GameMode;
  deckType: DeckType;
  hostId: string;
  players: Player[];
  gameState: GameState | null;
  smallBlind: number;
  bigBlind: number;
  startingChips: number;
  phase: 'lobby' | 'playing';
  chat: ChatMessage[];
  /** Private messages keyed by sorted([fromPlayerId, toPlayerId]).join('-') */
  privateMessages: Record<string, PrivateMessage[]>;
  turnTimeoutHandle: ReturnType<typeof setTimeout> | null;
  cheatConfig: CheatConfig | null;
  /** True for bot-table rooms */
  isBotTable?: boolean;
  botTableWon?: boolean;
  botTableLost?: boolean;
  botDifficulty?: 'easy' | 'medium' | 'hard';
  /** Host-controlled moderation */
  disableSoundBoard?: boolean;
  disableReactions?: boolean;
  disableChat?: boolean;
  /** When false, busted players cannot re-buy; they must wait for the host to give chips */
  allowRebuy?: boolean;
  /** Host has requested a pause after this hand */
  pendingPause?: boolean;
  /** Table is currently paused between hands */
  paused?: boolean;
  /** Room export logs */
  roomLog: RoomLogEntry[];
  chatLog: ChatLogEntry[];
  handLog: HandLogEntry[];
  playerStats: Record<string, PlayerStatEntry>;
}

export interface ChatMessage {
  id: string;
  playerId: string;
  playerName: string;
  text: string;
  timestamp: number;
  isSystem: boolean;
}

export interface PrivateMessage {
  id: string;
  fromPlayerId: string;
  fromName: string;
  toPlayerId: string;
  toName: string;
  text: string;
  timestamp: number;
}

export interface HandResult {
  winners: WinnerInfo[];
  pot: number;
  sidePotResults: SidePotResult[];
  uncontested: boolean;
}

// ── Room Log / Export types ────────────────────────────────────────────────

export interface RoomLogEntry {
  timestamp: number;
  type:
    | 'join' | 'leave' | 'sit' | 'stand'
    | 'name_change' | 'chip_adjust' | 'kick' | 'rebuy'
    | 'out_of_chips' | 'afk' | 'back'
    | 'game_start' | 'game_pause'
    | 'host_transfer' | 'disconnect' | 'reconnect'
    | 'seat_denied';
  playerName: string;
  details?: string;
  chipsAfter?: number;
}

export interface ChatLogEntry {
  timestamp: number;
  playerName: string;
  type: 'chat' | 'reaction' | 'sound';
  content: string;
}

export interface HandPlayerSnapshot {
  name: string;
  holeCards: Card[];
  totalBet: number;
  folded: boolean;
  allIn: boolean;
  chipsAfter: number;
  isBot: boolean;
  showCards: boolean;
  /** Evaluated best-hand name for non-folded players at showdown (e.g. "Full House") */
  handName?: string;
}

export interface HandLogEntry {
  timestamp: number;
  handNumber: number;
  communityCards: Card[];
  players: HandPlayerSnapshot[];
  sidePotResults: SidePotResult[];
  totalPot: number;
  uncontested: boolean;
  dealerName: string;
  smallBlind: number;
  bigBlind: number;
}

export interface PlayerStatEntry {
  deviceId: string;
  name: string;
  totalBuyIn: number;
  hostChipNet: number;
  handsWon: number;
}

export interface WinnerInfo {
  playerId: string;
  playerName: string;
  amount: number;
  handName: string;
  cards: Card[];
  showCards: boolean;
}

export interface SidePotResult {
  winners: WinnerInfo[];
  amount: number;
}

export interface EvaluatedHand {
  rank: number;
  name: string;
  tiebreakers: number[];
  bestCards: Card[];
  jokerAssignments?: { jokerId: string; asCard: Card }[];
}

export const HAND_RANKS = {
  // ── Shared (all modes) ─────────────────────────────────────────────────────
  HIGH_CARD:             0,
  ONE_PAIR:            100,
  TWO_PAIR:            200,
  THREE_OF_A_KIND:     300,
  STRAIGHT:            400,
  FLUSH:               500,
  FULL_HOUSE:          600,
  FOUR_OF_A_KIND:      700,
  STRAIGHT_FLUSH:      800,
  ROYAL_FLUSH:         900,
  // ── Infinite mode additions ────────────────────────────────────────────────
  // Inserted between standard ranks (maintain correct ordering within that mode)
  CASTLE:              250,   // 5 face cards (J/Q/K/A), no three-of-a-kind+
  FLUSH_PAIR:          350,   // a pair, both same suit
  TWO_FLUSH_PAIR:      520,   // two pairs, each pair same suit (> FLUSH)
  FLUSH_THREE:         560,   // three of same rank + same suit (> TWO_FLUSH_PAIR)
  FLUSH_FOUR:          950,   // four of same rank + same suit (> ROYAL_FLUSH)
  FIVE_OF_A_KIND:     1000,   // five of same rank, any suit
  FLUSH_HOUSE:        1100,   // full house, all same suit
  FLUSH_FIVE:         1200,   // five of same rank + same suit (highest infinite hand)
  // ── Joker mode additions ───────────────────────────────────────────────────
  WILD_ROYAL_FLUSH:   1300,   // royal flush with at least one joker
  NATURAL_ROYAL_FLUSH:1400,   // royal flush, no jokers (better than wild)
  JOKER_FIVE_OF_A_KIND:1500,  // five of a kind via jokers (best joker hand)
  // ── 6-card evaluator (legacy) ──────────────────────────────────────────────
  SIX_OF_A_KIND:      2000,
  ROYAL_HOUSE:        2100,
} as const;

export const RANK_VALUE: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8,
  '9': 9, '10': 10, 'J': 11, 'Q': 12, 'K': 13, 'A': 14,
};

export const ALL_RANKS: Rank[] = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
export const ALL_SUITS: Suit[] = ['hearts','diamonds','clubs','spades'];
