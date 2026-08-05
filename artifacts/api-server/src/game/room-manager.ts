import { Room, Player, GameMode, DeckType } from './types.js';

const rooms = new Map<string, Room>();

const CODE_CHARS = '0123456789JQKA';

export function generateRoomCode(): string {
  let code: string;
  do {
    code = Array.from({ length: 6 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

export function createRoom(
  hostId: string,
  hostName: string,
  mode: GameMode,
  deckType: DeckType,
  smallBlind: number,
  bigBlind: number,
  startingChips: number,
  deviceId: string,
): Room {
  const code = generateRoomCode();
  const host: Player = {
    id: hostId,
    deviceId,
    name: hostName,
    seatIndex: -1,
    chips: 0,
    holeCards: [],
    currentBet: 0,
    totalBetThisHand: 0,
    folded: false,
    allIn: false,
    afk: false,
    isHost: true,
    connected: true,
    showCards: false,
    hasActed: false,
    disconnectedAt: null,
    disconnectGraceHandle: null,
    disconnectKickHandle: null,
  };
  const room: Room = {
    code,
    mode,
    deckType,
    hostId,
    players: [host],
    gameState: null,
    smallBlind,
    bigBlind,
    startingChips,
    phase: 'lobby',
    chat: [],
    privateMessages: {},
    turnTimeoutHandle: null,
    cheatConfig: null,
    allowRebuy: true,
    roomLog: [],
    chatLog: [],
    handLog: [],
    playerStats: {},
  };

  rooms.set(code, room);
  return room;
}

const BOT_NAMES_POOL = [
  'Atlas', 'Nova', 'Viper', 'Echo', 'Phantom', 'Rogue', 'Zenith',
  'Blaze', 'Frost', 'Cipher', 'Onyx', 'Titan', 'Storm', 'Nexus',
  'Flux', 'Drake', 'Sparx', 'Comet', 'Lynx', 'Dusk', 'Flint',
  'Bolt', 'Raven', 'Surge', 'Ghost', 'Pixel', 'Vapor', 'Glitch',
  'Axiom', 'Neon', 'Cobalt', 'Sigma', 'Vector', 'Pulse', 'Orbit',
  'Helix', 'Apex', 'Quasar', 'Flare', 'Prism', 'Sable', 'Hex',
  'Iris', 'Volt', 'Shade', 'Ember', 'Cruz', 'Jinx', 'Talon',
  'Wren', 'Koda', 'Plex', 'Zane', 'Ryx', 'Caden', 'Orion',
];

function pickBotNames(n: number): string[] {
  const pool = [...BOT_NAMES_POOL];
  const result: string[] = [];
  for (let i = 0; i < n && pool.length > 0; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    result.push(pool.splice(idx, 1)[0]);
  }
  return result;
}

export function createBotRoom(
  hostId: string,
  hostName: string,
  deckType: DeckType,
  smallBlind: number,
  bigBlind: number,
  startingChips: number,
  deviceId: string,
  difficulty: 'easy' | 'medium' | 'hard' = 'medium',
): Room {
  const mode: GameMode = deckType === 'jokers' ? 'jokers' : deckType === 'infinite' ? 'infinite' : 'regular';
  const room = createRoom(hostId, hostName, mode, deckType, smallBlind, bigBlind, startingChips, deviceId);
  room.isBotTable = true;
  room.botDifficulty = difficulty;

  const host = room.players[0];
  host.seatIndex = 0;
  host.chips = startingChips;

  const botNames = pickBotNames(7);
  for (let i = 0; i < 7; i++) {
    const botId = `bot-${room.code}-${i}`;
    const bot: Player = {
      id: botId,
      deviceId: `bot-device-${room.code}-${i}`,
      name: botNames[i],
      seatIndex: i + 1,
      chips: startingChips,
      holeCards: [],
      currentBet: 0,
      totalBetThisHand: 0,
      folded: false,
      allIn: false,
      afk: false,
      isHost: false,
      connected: true,
      showCards: false,
      hasActed: false,
      disconnectedAt: null,
      disconnectGraceHandle: null,
      disconnectKickHandle: null,
      isBot: true,
    };
    room.players.push(bot);
  }

  return room;
}

export function getRoom(code: string): Room | undefined {
  return rooms.get(code);
}

export function getRoomByPlayerId(playerId: string): Room | undefined {
  for (const room of rooms.values()) {
    if (room.players.some((p) => p.id === playerId)) return room;
  }
  return undefined;
}

export function getPlayer(room: Room, playerId: string): Player | undefined {
  return room.players.find((p) => p.id === playerId);
}

export function addPlayerToRoom(
  room: Room,
  playerId: string,
  name: string,
  deviceId: string,
): Player {
  const player: Player = {
    id: playerId,
    deviceId,
    name,
    seatIndex: -1,
    chips: 0,
    holeCards: [],
    currentBet: 0,
    totalBetThisHand: 0,
    folded: false,
    allIn: false,
    afk: false,
    isHost: false,
    connected: true,
    showCards: false,
    hasActed: false,
    disconnectedAt: null,
    disconnectGraceHandle: null,
    disconnectKickHandle: null,
  };
  room.players.push(player);
  return player;
}

export function removePlayerFromRoom(room: Room, playerId: string): void {
  const player = room.players.find((p) => p.id === playerId);
  if (player?.disconnectGraceHandle) clearTimeout(player.disconnectGraceHandle);
  if (player?.disconnectKickHandle) clearTimeout(player.disconnectKickHandle);
  room.players = room.players.filter((p) => p.id !== playerId);
}

export function transferHost(room: Room, newHostId: string): void {
  for (const p of room.players) {
    p.isHost = p.id === newHostId;
  }
  room.hostId = newHostId;
}

export function getRoomAndPlayerByDeviceId(deviceId: string): { room: Room; player: Player } | undefined {
  for (const room of rooms.values()) {
    const player = room.players.find((p) => p.deviceId === deviceId);
    if (player) return { room, player };
  }
  return undefined;
}

export function getPlayerByDeviceId(room: Room, deviceId: string): Player | undefined {
  return room.players.find((p) => p.deviceId === deviceId);
}

export function remapPlayerId(room: Room, oldId: string, newId: string): void {
  for (const p of room.players) {
    if (p.id === oldId) {
      p.id = newId;
    }
  }
  if (room.hostId === oldId) room.hostId = newId;
}

export function deleteRoom(code: string): void {
  rooms.delete(code);
}
