import { Room, Card, HandLogEntry, RoomLogEntry, ChatLogEntry, PlayerStatEntry } from './game/types.js';

function formatCard(card: Card): string {
  if (card.rank === 'JOKER') return 'JOKER';
  const s = { hearts: 'h', diamonds: 'd', clubs: 'c', spades: 's', joker: '*' }[card.suit] ?? '?';
  return `${card.rank}${s}`;
}

function formatCards(cards: Card[]): string {
  return cards.map(formatCard).join(' ');
}

function formatTs(ms: number): string {
  const d = new Date(ms);
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function csvCell(val: string | number | undefined | null): string {
  const s = String(val ?? '');
  if (s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}

function csvRow(cells: (string | number | undefined | null)[]): string {
  return cells.map(csvCell).join(',');
}

function eventLabel(type: RoomLogEntry['type']): string {
  const map: Record<string, string> = {
    join: 'Player Joined',
    leave: 'Player Left',
    sit: 'Sat Down',
    stand: 'Stood Up',
    name_change: 'Name Changed',
    chip_adjust: 'Chip Adjustment',
    kick: 'Kicked',
    rebuy: 'Re-buy',
    out_of_chips: 'Out of Chips',
    afk: 'Went Away',
    back: 'Came Back',
    game_start: 'Game Started',
    game_pause: 'Game Paused',
    host_transfer: 'Host Transferred',
    disconnect: 'Disconnected',
    reconnect: 'Reconnected',
  };
  return map[type] ?? type;
}

export function generateRoomLogCsv(room: Room): string {
  const lines: string[] = [];

  const fullLogRows: (string | number | undefined | null)[][] = [];
  const playerRows: (string | number | undefined | null)[][] = [];
  const chatRows: (string | number | undefined | null)[][] = [];

  // ── Full Log header ─────────────────────────────────────────────────────
  fullLogRows.push(['Timestamp', 'Event', 'Player', 'Details', 'Chips After']);

  // Merge room log events and hand log entries, sorted by timestamp
  type MergedEntry =
    | { kind: 'event'; entry: RoomLogEntry }
    | { kind: 'hand'; entry: HandLogEntry };

  const merged: MergedEntry[] = [
    ...room.roomLog.map(e => ({ kind: 'event' as const, entry: e })),
    ...room.handLog.map(e => ({ kind: 'hand' as const, entry: e })),
  ].sort((a, b) => a.entry.timestamp - b.entry.timestamp);

  for (const item of merged) {
    if (item.kind === 'event') {
      const e = item.entry;
      fullLogRows.push([
        formatTs(e.timestamp),
        eventLabel(e.type),
        e.playerName,
        e.details ?? '',
        e.chipsAfter !== undefined ? `$${e.chipsAfter.toLocaleString()}` : '',
      ]);
    } else {
      const h = item.entry;
      const ts = formatTs(h.timestamp);

      // Hand header
      fullLogRows.push([ts, `── HAND #${h.handNumber} ──`, '', `Dealer: ${h.dealerName} | Blinds: $${h.smallBlind}/$${h.bigBlind} | Pot: $${h.totalPot.toLocaleString()}`, '']);

      // Community cards
      const commStr = h.communityCards.length > 0 ? formatCards(h.communityCards) : '(none dealt)';
      fullLogRows.push([ts, '  Community Cards', '', commStr, '']);

      // Player hands
      for (const p of h.players) {
        if (p.isBot) continue;
        let handInfo = '';
        if (p.folded) {
          handInfo = 'Folded';
        } else if (p.holeCards.length > 0) {
          handInfo = formatCards(p.holeCards);
          // Prefer the pre-evaluated handName stored in the snapshot; fall back to
          // searching sidePotResults (winners only) for backwards compatibility.
          if (p.handName) {
            handInfo += ` (${p.handName})`;
          } else {
            for (const sp of h.sidePotResults) {
              const w = sp.winners.find(w => w.playerName === p.name);
              if (w?.handName) { handInfo += ` (${w.handName})`; break; }
            }
          }
        } else {
          handInfo = h.uncontested ? '(not shown)' : '(mucked)';
        }
        const allInTag = p.allIn ? ' [ALL-IN]' : '';
        fullLogRows.push([
          ts,
          `  Player Hand`,
          p.name,
          `${handInfo}${allInTag} | Bet: $${p.totalBet.toLocaleString()}`,
          `$${p.chipsAfter.toLocaleString()}`,
        ]);
      }

      // Winners per pot
      if (h.sidePotResults.length > 0) {
        h.sidePotResults.forEach((sp, idx) => {
          const potLabel = idx === 0 ? 'Main Pot' : `Side Pot ${idx}`;
          for (const w of sp.winners) {
            const split = sp.winners.length > 1 ? ' (Split)' : '';
            fullLogRows.push([ts, `  ${potLabel} Winner`, w.playerName, `$${w.amount.toLocaleString()}${split} — ${w.showCards ? w.handName : 'uncontested'}`, '']);
          }
        });
      }

      // Spacer between hands
      fullLogRows.push(['', '', '', '', '']);
    }
  }

  // ── Player Details header ────────────────────────────────────────────────
  playerRows.push(['Player', 'Total Buy-In', 'Host Chip Adj.', 'Net from Games', 'Hands Won', 'Final Balance']);

  // Compute final balances from current player list
  const finalBalances: Record<string, number> = {};
  for (const p of room.players) {
    if (!p.isBot) finalBalances[p.deviceId] = p.chips;
  }

  // Compute net from games per player
  // Net = (finalBalance + total chips lost in hands) - totalBuyIn - hostChipNet
  // Simpler: net = sum of amounts won in hands - sum of bets lost
  // Actually: net from games = finalBalance - totalBuyIn - hostChipNet
  // But we also need to handle players who already left (no finalBalance)

  // Build set of all device IDs that were ever in the room (from playerStats)
  const allDeviceIds = Object.keys(room.playerStats);

  // Also include current players not yet in playerStats
  for (const p of room.players) {
    if (!p.isBot && !room.playerStats[p.deviceId]) {
      allDeviceIds.push(p.deviceId);
    }
  }

  const seen = new Set<string>();
  const orderedDeviceIds: string[] = [];
  for (const did of allDeviceIds) {
    if (!seen.has(did)) { seen.add(did); orderedDeviceIds.push(did); }
  }

  for (const did of orderedDeviceIds) {
    const stats = room.playerStats[did];
    const currentPlayer = room.players.find(p => p.deviceId === did);
    const name = stats?.name ?? currentPlayer?.name ?? 'Unknown';
    const totalBuyIn = stats?.totalBuyIn ?? 0;
    const hostAdj = stats?.hostChipNet ?? 0;
    const handsWon = stats?.handsWon ?? 0;
    const finalBalance = finalBalances[did] ?? 0;
    const netFromGames = finalBalance - totalBuyIn - hostAdj;

    playerRows.push([
      name,
      `$${totalBuyIn.toLocaleString()}`,
      hostAdj >= 0 ? `+$${hostAdj.toLocaleString()}` : `-$${Math.abs(hostAdj).toLocaleString()}`,
      netFromGames >= 0 ? `+$${netFromGames.toLocaleString()}` : `-$${Math.abs(netFromGames).toLocaleString()}`,
      handsWon,
      `$${finalBalance.toLocaleString()}`,
    ]);
  }

  // ── Chat Log header ──────────────────────────────────────────────────────
  chatRows.push(['Timestamp', 'Player', 'Type', 'Message']);
  for (const msg of room.chatLog) {
    chatRows.push([formatTs(msg.timestamp), msg.playerName, msg.type, msg.content]);
  }

  // ── Stitch three sections side-by-side ──────────────────────────────────
  const maxRows = Math.max(fullLogRows.length, playerRows.length, chatRows.length);

  const emptyFull = ['', '', '', '', ''];
  const emptyPlayer = ['', '', '', '', '', ''];
  const emptyChat = ['', '', '', ''];

  // Room metadata header at very top
  const exportedAt = formatTs(Date.now());
  lines.push(csvRow([`Room: ${room.code}`, `Exported: ${exportedAt}`, `Hands Played: ${room.handLog.length}`, `Players Ever: ${orderedDeviceIds.length}`, '', '', '', '', '', '', '', '', '', '', '', '', '', '']));
  lines.push(csvRow(['', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '']));

  for (let i = 0; i < maxRows; i++) {
    const f = fullLogRows[i] ?? emptyFull;
    const p = playerRows[i] ?? emptyPlayer;
    const c = chatRows[i] ?? emptyChat;
    lines.push(csvRow([...f, '', ...p, '', ...c]));
  }

  return lines.join('\n');
}
