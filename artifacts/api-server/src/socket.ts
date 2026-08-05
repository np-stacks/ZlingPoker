import { Server, Socket } from 'socket.io';
import http from 'http';
import { logger } from './lib/logger.js';
import {
  createRoom, createBotRoom, getRoom, getRoomByPlayerId, addPlayerToRoom, removePlayerFromRoom, getPlayer, transferHost,
  getPlayerByDeviceId, remapPlayerId,
} from './game/room-manager.js';
import { startNewHand, processAction, advancePhase, calculateHandResult, getPublicRoomState, TURN_TIMEOUT_MS } from './game/game.js';
import { evaluateBestHand } from './game/evaluator.js';
import { decideBotAction } from './game/bot-engine.js';
import { Room, ChatMessage, RoomLogEntry, HandResult, Player, PrivateMessage } from './game/types.js';
import { generateRoomLogCsv } from './room-log.js';
import { filterChat } from './game/chat-filter.js';
import { nanoid } from 'nanoid';

const PHASE_ADVANCE_DELAY_MS = 2000;

// ── Rate-limit configuration ──────────────────────────────────────────────
const RATE_LIMIT_MS = 300; // minimum ms between sends (reactions, sounds, chat)

export function setupSocketIO(httpServer: http.Server): Server {
  const io = new Server(httpServer, {
    path: '/api/socket.io',
    cors: { origin: '*', methods: ['GET', 'POST'] },
    pingTimeout: 60000,
  });

  // ── Per-player rate-limit state (keyed by socket/player ID) ─────────────
  const reactionLastSent = new Map<string, number>();
  const soundLastSent    = new Map<string, number>();
  const chatLastSent     = new Map<string, number>();
  // AFK system-message cooldown: suppress "went away / is back" chat noise
  // when the player toggles faster than this interval.
  const AFK_MSG_COOLDOWN_MS = 5_000;
  const afkMsgLastSent = new Map<string, number>();

  function tryAfkMsgSend(playerId: string): boolean {
    const now = Date.now();
    if (now - (afkMsgLastSent.get(playerId) ?? 0) < AFK_MSG_COOLDOWN_MS) return false;
    afkMsgLastSent.set(playerId, now);
    return true;
  }

  function tryReactionSend(playerId: string): boolean {
    const now = Date.now();
    if (now - (reactionLastSent.get(playerId) ?? 0) < RATE_LIMIT_MS) return false;
    reactionLastSent.set(playerId, now);
    return true;
  }

  function trySoundSend(playerId: string): boolean {
    const now = Date.now();
    if (now - (soundLastSent.get(playerId) ?? 0) < RATE_LIMIT_MS) return false;
    soundLastSent.set(playerId, now);
    return true;
  }

  function tryChatSend(playerId: string): boolean {
    const now = Date.now();
    if (now - (chatLastSent.get(playerId) ?? 0) < RATE_LIMIT_MS) return false;
    chatLastSent.set(playerId, now);
    return true;
  }

  function broadcastRoomState(room: Room) {
    for (const player of room.players) {
      if (player.isBot) continue;
      const state = getPublicRoomState(room, player.id);
      io.to(player.id).emit('room-state', state);
    }
  }

  function addChatMessage(room: Room, playerId: string, playerName: string, text: string, isSystem = false) {
    const msg: ChatMessage = {
      id: nanoid(),
      playerId,
      playerName,
      text,
      timestamp: Date.now(),
      isSystem,
    };
    room.chat.push(msg);
    if (room.chat.length > 200) room.chat = room.chat.slice(-200);
    io.to(room.code).emit('chat-message', msg);
  }

  function systemMessage(room: Room, text: string) {
    addChatMessage(room, 'system', 'System', text, true);
  }

  function addRoomLog(room: Room, entry: Omit<RoomLogEntry, 'timestamp'>) {
    room.roomLog.push({ timestamp: Date.now(), ...entry });
  }

  function ensurePlayerStats(room: Room, player: Player) {
    if (!room.playerStats[player.deviceId]) {
      room.playerStats[player.deviceId] = {
        deviceId: player.deviceId,
        name: player.name,
        totalBuyIn: 0,
        hostChipNet: 0,
        handsWon: 0,
      };
    }
    room.playerStats[player.deviceId].name = player.name;
  }

  function captureHandLog(room: Room, result: HandResult) {
    const gs = room.gameState;
    if (!gs) return;
    const dealer = room.players.find(p => p.seatIndex === gs.dealerSeatIndex);
    const allSeated = room.players.filter(p => p.seatIndex >= 0);

    // Evaluate best-hand name for every non-folded player who has hole cards and
    // enough community cards to form a hand. Stored in the snapshot so the CSV
    // export can label losers' hands too (not just winners from sidePotResults).
    const communityForEval = gs.communityCards;
    room.handLog.push({
      timestamp: Date.now(),
      handNumber: gs.handNumber,
      communityCards: [...communityForEval],
      players: allSeated.map(p => {
        let handName: string | undefined;
        if (!p.folded && p.holeCards.length > 0 && communityForEval.length >= 3) {
          try {
            handName = evaluateBestHand([...p.holeCards, ...communityForEval], room.mode).name;
          } catch { /* ignore evaluation errors */ }
        }
        return {
          name: p.name,
          holeCards: [...p.holeCards],
          totalBet: p.totalBetThisHand,
          folded: p.folded,
          allIn: p.allIn,
          chipsAfter: p.chips,
          isBot: p.isBot ?? false,
          showCards: p.showCards,
          handName,
        };
      }),
      sidePotResults: result.sidePotResults,
      totalPot: result.pot,
      uncontested: result.uncontested,
      dealerName: dealer?.name ?? 'Unknown',
      smallBlind: room.smallBlind,
      bigBlind: room.bigBlind,
    });

    const countedWinners = new Set<string>();
    for (const sp of result.sidePotResults) {
      for (const w of sp.winners) {
        if (countedWinners.has(w.playerId)) continue;
        countedWinners.add(w.playerId);
        const p = room.players.find(x => x.id === w.playerId);
        if (p && !p.isBot) {
          ensurePlayerStats(room, p);
          room.playerStats[p.deviceId].handsWon++;
        }
      }
    }
  }

  function scheduleAutoNextHand(room: Room) {
    const code = room.code;

    // Step 1 — after 8 s, clear all hole cards so the table goes blank
    setTimeout(() => {
      const r = getRoom(code);
      if (!r || r.phase !== 'playing') return;
      if (!r.gameState || r.gameState.phase !== 'showdown') return;

      for (const p of r.players) {
        p.holeCards = [];
      }
      broadcastRoomState(r);

      // Step 2 — after another 1 s, advance state
      setTimeout(() => {
        const r2 = getRoom(code);
        if (!r2 || r2.phase !== 'playing') return;
        if (!r2.gameState || r2.gameState.phase !== 'showdown') return;

        // Evict players who disconnected during the hand and never came back
        for (const p of r2.players) {
          if (p.seatIndex >= 0 && !p.isBot && !p.connected) {
            logger.info({ name: p.name, roomCode: r2.code }, 'Removing player who disconnected during hand');
            systemMessage(r2, `${p.name} left during the hand — removed`);
            if (p.disconnectGraceHandle) { clearTimeout(p.disconnectGraceHandle); p.disconnectGraceHandle = null; }
            if (p.disconnectKickHandle) { clearTimeout(p.disconnectKickHandle); p.disconnectKickHandle = null; }
            removePlayerFromRoom(r2, p.id);
          }
        }

        // Unseat any player who has run out of chips.
        // Use < 1 (not <= 0) so sub-chip floating-point dust (e.g. 2.2e-16)
        // doesn't let a busted player stay seated with ghost chips.
        for (const p of r2.players) {
          if (p.seatIndex >= 0 && p.chips < 1) {
            p.chips = 0; // normalise — wipe any ghost-chip dust
            if (!p.isBot) {
              logger.info({ name: p.name, roomCode: r2.code }, 'Player unseated — out of chips');
              systemMessage(r2, `${p.name} is out of chips and has left their seat`);
              addRoomLog(r2, { type: 'out_of_chips', playerName: p.name, chipsAfter: 0 });
            } else {
              systemMessage(r2, `${p.name} has been eliminated`);
            }
            p.seatIndex = -1;
          }
        }

        // ── Pause requested by host ──
        if (r2.pendingPause) {
          r2.phase = 'lobby';
          r2.gameState = null;
          r2.paused = true;
          r2.pendingPause = false;
          addRoomLog(r2, { type: 'game_pause', playerName: 'Host', details: 'Game paused by host' });
          systemMessage(r2, 'Game paused by host');
          broadcastRoomState(r2);
          return;
        }

        // ── Bot table: don't auto-start; check win/loss condition ──
        if (r2.isBotTable) {
          const botsAlive = r2.players.some(p => p.isBot && p.chips > 0);
          const humanPlayer = r2.players.find(p => !p.isBot);
          const humanBusted = humanPlayer && humanPlayer.chips <= 0;
          r2.phase = 'lobby';
          r2.gameState = null;
          if (!botsAlive) {
            r2.botTableWon = true;
            systemMessage(r2, 'All bots eliminated — you win!');
          } else if (humanBusted) {
            r2.botTableLost = true;
            systemMessage(r2, 'You ran out of chips — game over!');
          }
          broadcastRoomState(r2);
          return;
        }

        // Normal multiplayer: check active players
        const activePlayers = r2.players.filter(p => p.seatIndex >= 0 && p.chips > 0 && !p.afk);
        if (activePlayers.length < 2) {
          r2.phase = 'lobby';
          r2.gameState = null;
          systemMessage(r2, 'Not enough active players — returning to lobby');
          broadcastRoomState(r2);
          return;
        }

        const started = startNewHand(r2);
        if (started) {
          systemMessage(r2, `Hand #${r2.gameState!.handNumber} started`);
          broadcastRoomState(r2);
          scheduleOrArmNext(r2);
        } else {
          r2.phase = 'lobby';
          r2.gameState = null;
          broadcastRoomState(r2);
        }
      }, 1000);
    }, 8000);
  }

  function armTurnTimeout(room: Room) {
    if (room.turnTimeoutHandle) {
      clearTimeout(room.turnTimeoutHandle);
      room.turnTimeoutHandle = null;
    }
    const gs = room.gameState;
    if (!gs || gs.phase === 'showdown' || room.phase !== 'playing') return;

    const expectedSeat = gs.currentPlayerSeatIndex;
    const code = room.code;

    room.turnTimeoutHandle = setTimeout(() => {
      const r = getRoom(code);
      if (!r || !r.gameState) return;
      if (r.gameState.phase === 'showdown') return;
      if (r.gameState.currentPlayerSeatIndex !== expectedSeat) return;

      const timedOutPlayer = r.players.find(
        (p) => p.seatIndex === expectedSeat && !p.folded && !p.allIn,
      );
      if (!timedOutPlayer) return;

      const toCall = r.gameState.currentBet - timedOutPlayer.currentBet;
      const action: 'fold' | 'check' = toCall > 0 ? 'fold' : 'check';

      if (r.isBotTable) {
        // Bot tables: just silently auto check/fold — no AFK marking
        const noticeText = toCall > 0 ? 'Folded' : 'Checked';
        io.to(r.code).emit('action-notice', { seatIndex: timedOutPlayer.seatIndex, text: noticeText, type: 'action' });
      } else if (toCall > 0) {
        timedOutPlayer.afk = true;
        systemMessage(r, `${timedOutPlayer.name} timed out — marked AFK (folded)`);
        broadcastRoomState(r);
        io.to(r.code).emit('action-notice', { seatIndex: timedOutPlayer.seatIndex, text: 'AFK', type: 'action' });
      } else {
        systemMessage(r, `${timedOutPlayer.name} timed out — auto-checked`);
      }

      const result = processAction(r, timedOutPlayer.id, action);
      if (!result.valid) return;

      r.turnTimeoutHandle = null;

      if (result.advancePhase) {
        const nonFolded = r.players.filter((p) => p.seatIndex >= 0 && !p.folded);
        if (nonFolded.length <= 1) {
          handleShowdown(r);
        } else {
          advanceAllInPhasesAsync(r).then((newPhase) => {
            if (newPhase === 'showdown') {
              handleShowdown(r);
            } else {
              scheduleOrArmNext(r);
            }
          });
        }
      } else {
        scheduleOrArmNext(r);
        broadcastRoomState(r);
      }
    }, TURN_TIMEOUT_MS);
  }

  // ── Bot action scheduling ──────────────────────────────────────────────────

  function scheduleBotAction(room: Room, botPlayerId: string) {
    const code = room.code;
    const expectedSeat = room.gameState!.currentPlayerSeatIndex;
    const bot0 = room.players.find(p => p.id === botPlayerId && p.isBot);
    // Decide up front so "thinking time" reflects how tough the decision is,
    // not a flat random window — the actual action executes after that delay.
    const decision = bot0 ? decideBotAction(room, bot0) : null;
    const delay = decision ? decision.thinkMs : 700 + Math.random() * 1200;

    setTimeout(() => {
      const r = getRoom(code);
      if (!r || !r.gameState || r.gameState.phase === 'showdown') return;
      if (r.gameState.currentPlayerSeatIndex !== expectedSeat) return;
      if (r.phase !== 'playing') return;

      const bot = r.players.find(p => p.id === botPlayerId && p.isBot);
      if (!bot || bot.folded || bot.allIn) return;

      const { action, amount } = decision ?? decideBotAction(r, bot);
      const toCallBefore = r.gameState.currentBet - bot.currentBet;

      let result = processAction(r, botPlayerId, action, amount);
      if (!result.valid) {
        result = toCallBefore > 0
          ? processAction(r, botPlayerId, 'fold')
          : processAction(r, botPlayerId, 'check');
      }
      if (!result.valid) return;

      const actionText = formatAction(bot.name, action, amount);
      systemMessage(r, actionText);

      const noticeText = getNoticeText(action, amount, toCallBefore);
      io.to(r.code).emit('action-notice', { seatIndex: bot.seatIndex, text: noticeText, type: 'action', persist: true });

      if (result.advancePhase) {
        r.gameState!.pendingPhaseAdvance = true;
        broadcastRoomState(r);

        setTimeout(() => {
          if (!getRoom(code)) return;
          if (r.gameState) r.gameState.pendingPhaseAdvance = false;
          const nonFolded = r.players.filter(p => p.seatIndex >= 0 && !p.folded);

          if (nonFolded.length <= 1 || r.gameState!.phase === 'showdown') {
            handleShowdown(r);
          } else {
            advanceAllInPhasesAsync(r).then(newPhase => {
              if (newPhase === 'showdown') {
                handleShowdown(r);
              } else {
                const stillActive = r.players.filter(p => p.seatIndex >= 0 && !p.folded);
                if (stillActive.length <= 1) handleShowdown(r);
                else scheduleOrArmNext(r);
              }
            });
          }
        }, PHASE_ADVANCE_DELAY_MS);
      } else {
        scheduleOrArmNext(r);
        broadcastRoomState(r);
      }
    }, delay);
  }

  /** Dispatch turn to the right handler: bot → scheduleBotAction, human → armTurnTimeout */
  function scheduleOrArmNext(room: Room) {
    const gs = room.gameState;
    if (!gs || gs.phase === 'showdown' || room.phase !== 'playing') return;

    const currentPlayer = room.players.find(
      p => p.seatIndex === gs.currentPlayerSeatIndex && !p.folded && !p.allIn
    );

    if (currentPlayer?.isBot) {
      scheduleBotAction(room, currentPlayer.id);
    } else {
      armTurnTimeout(room);
    }
  }

  function handleShowdown(room: Room) {
    if (room.turnTimeoutHandle) {
      clearTimeout(room.turnTimeoutHandle);
      room.turnTimeoutHandle = null;
    }
    room.gameState!.phase = 'showdown';

    const seated = room.players.filter((p) => p.seatIndex >= 0 && !p.folded);

    if (seated.length === 1) {
      const result = calculateHandResult(room);
      captureHandLog(room, result);
      const winner = result.winners[0];
      if (winner) {
        systemMessage(room, `${winner.playerName} wins $${winner.amount} (Uncontested Pot)`);
        const winnerSeat = room.players.find(p => p.id === winner.playerId)?.seatIndex ?? -1;
        io.to(room.code).emit('action-notice', { seatIndex: winnerSeat, text: `Won $${winner.amount}`, type: 'win' });
      }
      broadcastRoomState(room);
      io.to(room.code).emit('hand-result', result);
      scheduleAutoNextHand(room);
      return;
    }

    for (const p of room.players) {
      if (p.seatIndex >= 0 && !p.folded) {
        p.showCards = true; // all non-folded players must show at contested showdown
      }
    }

    broadcastRoomState(room);
    const result = calculateHandResult(room);
    captureHandLog(room, result);

    // --- System chat messages ---
    // If only ONE player wins across ALL pots (e.g. best hand overall), collapse
    // into a single message to avoid confusing "side pot" noise.
    const allWinnerIds = new Set(result.sidePotResults.flatMap(sp => sp.winners.map(w => w.playerId)));
    const singleWinner = allWinnerIds.size === 1 ? [...allWinnerIds][0] : null;

    if (singleWinner && result.sidePotResults.length > 0) {
      // One player won everything — show one clean message
      const totalWon = result.sidePotResults.reduce((sum, sp) => {
        return sum + sp.winners.filter(w => w.playerId === singleWinner).reduce((s, w) => s + w.amount, 0);
      }, 0);
      const winnerInfo = result.sidePotResults[0].winners.find(w => w.playerId === singleWinner);
      const showInfo = winnerInfo?.showCards ? ` (${winnerInfo.handName})` : '';
      const winnerName = winnerInfo?.playerName ?? '';
      systemMessage(room, `${winnerName} wins $${totalWon}${showInfo}`);
    } else {
      result.sidePotResults.forEach((sp, potIdx) => {
        const isMainPot = potIdx === 0;
        if (sp.winners.length > 1) {
          const names = sp.winners.map(w => w.playerName).join(' & ');
          const share = sp.winners[0].amount;
          systemMessage(room, `${names} split the ${isMainPot ? 'pot' : 'side pot'} ($${share} each)`);
        } else {
          for (const w of sp.winners) {
            const showInfo = w.showCards ? ` (${w.handName})` : '';
            if (isMainPot) {
              systemMessage(room, `${w.playerName} wins $${w.amount}${showInfo}`);
            } else {
              systemMessage(room, `${w.playerName} takes $${w.amount} from side pot${showInfo}`);
            }
          }
        }
      });
    }

    // --- Aggregate all winnings per player → ONE notice per player ---
    const perPlayer = new Map<string, { seatIndex: number; total: number; wonMainPotSolo: boolean; allSplit: boolean }>();
    result.sidePotResults.forEach((sp, potIdx) => {
      const isMain = potIdx === 0;
      const isSplit = sp.winners.length > 1;
      for (const w of sp.winners) {
        const p = room.players.find(x => x.id === w.playerId);
        if (!p) continue;
        const existing = perPlayer.get(w.playerId);
        if (existing) {
          existing.total += w.amount;
          if (isMain && !isSplit) existing.wonMainPotSolo = true;
          if (!isSplit) existing.allSplit = false;
        } else {
          perPlayer.set(w.playerId, {
            seatIndex: p.seatIndex,
            total: w.amount,
            wonMainPotSolo: isMain && !isSplit,
            allSplit: isSplit,
          });
        }
      }
    });

    for (const [, info] of perPlayer) {
      let type: 'win' | 'side-win';
      let text: string;
      if (info.allSplit) {
        type = 'side-win';
        text = `Split $${info.total}`;
      } else if (info.wonMainPotSolo) {
        type = 'win';
        text = `Won $${info.total}`;
      } else {
        type = 'side-win';
        text = `SP $${info.total}`;
      }
      io.to(room.code).emit('action-notice', { seatIndex: info.seatIndex, text, type });
    }

    io.to(room.code).emit('hand-result', result);
    broadcastRoomState(room);
    scheduleAutoNextHand(room);
  }

  function checkGameEnd(room: Room): boolean {
    if (!room.gameState || room.gameState.phase === 'showdown') return false;
    const seated = room.players.filter((p) => p.seatIndex >= 0);
    const nonFolded = seated.filter((p) => !p.folded);
    if (nonFolded.length <= 1) {
      handleShowdown(room);
      return true;
    }
    return false;
  }

  async function advanceAllInPhasesAsync(room: Room): Promise<string> {
    let newPhase = advancePhase(room);
    broadcastRoomState(room);

    let safety = 8;
    while (newPhase !== 'showdown' && safety-- > 0) {
      const canAct = room.players.filter((p) => p.seatIndex >= 0 && !p.folded && !p.allIn);
      // Only stop when 2+ players can actually bet against each other.
      // A single non-all-in player with all opponents all-in has no meaningful
      // action — standard poker rules say run the board and show all cards.
      if (canAct.length > 1) break;

      // Flip every remaining non-folded player's cards face-up for the runout.
      for (const p of room.players) {
        if (p.seatIndex >= 0 && !p.folded) p.showCards = true;
      }
      broadcastRoomState(room);

      await new Promise<void>(resolve => setTimeout(resolve, 1800));
      if (!getRoom(room.code)) break;
      newPhase = advancePhase(room);
      if (newPhase !== 'showdown') broadcastRoomState(room);
    }
    return newPhase;
  }

  io.on('connection', (socket: Socket) => {
    logger.info({ socketId: socket.id }, 'Socket connected');

    socket.on('create-room', (data: { name: string; deckType?: 'regular' | 'jokers' | 'infinite'; smallBlind: number; bigBlind: number; startingChips: number; deviceId?: string }) => {
      const name = data.name?.trim().slice(0, 20) || 'Anonymous';
      const deviceId = data.deviceId?.trim().slice(0, 64) || socket.id;
      const deckTypeVal = data.deckType ?? 'regular';
      const gameModeVal = deckTypeVal === 'jokers' ? 'jokers' : deckTypeVal === 'infinite' ? 'infinite' : 'regular';
      const room = createRoom(socket.id, name, gameModeVal, deckTypeVal, data.smallBlind ?? 5, data.bigBlind ?? 10, data.startingChips ?? 1000, deviceId);
      socket.join(room.code);
      socket.join(socket.id);
      socket.emit('room-joined', { code: room.code, reconnected: false });
      logger.info({ socketId: socket.id, name, roomCode: room.code }, 'Player created and joined room');
      const hostPlayer = room.players[0];
      if (hostPlayer) ensurePlayerStats(room, hostPlayer);
      addRoomLog(room, { type: 'join', playerName: name, details: 'Created room (host)' });
      broadcastRoomState(room);
    });

    socket.on('create-bot-table', (data: { name: string; deckType?: 'regular' | 'jokers' | 'infinite'; smallBlind: number; bigBlind: number; startingChips: number; deviceId?: string; difficulty?: 'easy' | 'medium' | 'hard' }) => {
      const name = data.name?.trim().slice(0, 20) || 'Anonymous';
      const deviceId = data.deviceId?.trim().slice(0, 64) || socket.id;
      const room = createBotRoom(socket.id, name, data.deckType ?? 'regular', data.smallBlind ?? 5, data.bigBlind ?? 10, data.startingChips ?? 1000, deviceId, data.difficulty ?? 'medium');
      socket.join(room.code);
      socket.join(socket.id);
      socket.emit('room-joined', { code: room.code, reconnected: false });
      logger.info({ socketId: socket.id, name, roomCode: room.code }, 'Player created bot table');
      // Track the human player's initial chips as their first buy-in so the CSV
      // export shows correct net-from-games figures.
      const humanPlayer = room.players.find(p => !p.isBot);
      if (humanPlayer) {
        ensurePlayerStats(room, humanPlayer);
        room.playerStats[humanPlayer.deviceId].totalBuyIn = room.startingChips;
      }
      systemMessage(room, `${name} started a Bot Table — 7 AI opponents ready`);
      broadcastRoomState(room);
    });

    socket.on('join-room', (data: { code: string; name: string; deviceId?: string }) => {
      const code = data.code?.toUpperCase().trim();
      const room = getRoom(code);
      if (!room) return void socket.emit('error', { message: 'Room not found' });

      const name = data.name?.trim().slice(0, 20) || 'Anonymous';
      const deviceId = data.deviceId?.trim().slice(0, 64) || socket.id;

      // ── Reconnect by device ID ──────────────────────────────────────
      const existingByDevice = getPlayerByDeviceId(room, deviceId);
      if (existingByDevice) {
        const oldSocketId = existingByDevice.id;

        if (existingByDevice.connected && oldSocketId !== socket.id) {
          io.to(oldSocketId).emit('duplicate-session');
          logger.info({ oldSocketId, newSocketId: socket.id, name: existingByDevice.name }, 'Displacing duplicate session');
        }

        if (existingByDevice.disconnectGraceHandle) {
          clearTimeout(existingByDevice.disconnectGraceHandle);
          existingByDevice.disconnectGraceHandle = null;
        }
        if (existingByDevice.disconnectKickHandle) {
          clearTimeout(existingByDevice.disconnectKickHandle);
          existingByDevice.disconnectKickHandle = null;
        }

        remapPlayerId(room, oldSocketId, socket.id);
        existingByDevice.connected = true;
        addRoomLog(room, { type: 'reconnect', playerName: existingByDevice.name, chipsAfter: existingByDevice.chips });
        // Only show "I'm Back" if the player was disconnected for more than 3 s.
        // Brief network blips reconnect faster and should not trigger the overlay.
        const RECONNECT_NOTICE_THRESHOLD_MS = 3_000;
        const wasTabClosed = existingByDevice.disconnectedAt !== null &&
          (Date.now() - existingByDevice.disconnectedAt) >= RECONNECT_NOTICE_THRESHOLD_MS;
        existingByDevice.disconnectedAt = null;

        socket.join(room.code);
        socket.join(socket.id);
        socket.emit('room-joined', { code: room.code, reconnected: wasTabClosed });
        logger.info({ socketId: socket.id, name: existingByDevice.name, roomCode: code }, 'Player reconnected to room (device match)');
        broadcastRoomState(room);
        return;
      }

      // ── New player ──────────────────────────────────────────────────
      if (room.isBotTable) return void socket.emit('error', { message: 'Bot tables are private — cannot join with a code' });

      const nameTaken = room.players.some(p => p.name.toLowerCase() === name.toLowerCase());
      if (nameTaken) return void socket.emit('error', { message: `The name "${name}" is already taken in this room` });

      const newPlayer = addPlayerToRoom(room, socket.id, name, deviceId);
      logger.info({ socketId: socket.id, name, roomCode: code }, 'Player joined room');
      systemMessage(room, `${name} joined the table`);
      ensurePlayerStats(room, newPlayer);
      addRoomLog(room, { type: 'join', playerName: name });

      socket.join(room.code);
      socket.join(socket.id);
      socket.emit('room-joined', { code: room.code, reconnected: false });
      broadcastRoomState(room);
    });

    socket.on('choose-seat', (data: { seatIndex: number; buyIn?: number }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });

      const player = getPlayer(room, socket.id);
      if (!player) return void socket.emit('error', { message: 'Player not found' });

      const handActive = room.gameState && room.gameState.phase !== 'showdown';
      // Only block seat changes for already-seated players mid-hand.
      // Spectators (seatIndex === -1) may claim an empty seat at any time;
      // they will be dealt into the *next* hand automatically.
      if (handActive && player.seatIndex >= 0) {
        return void socket.emit('error', { message: 'Cannot change seat during active hand' });
      }

      const { seatIndex } = data;
      if (seatIndex < -1 || seatIndex > 7) return void socket.emit('error', { message: 'Invalid seat' });

      const taken = seatIndex >= 0 && room.players.find((p) => p.seatIndex === seatIndex && p.id !== socket.id);
      if (taken) return void socket.emit('error', { message: 'Seat already taken' });

      // ── Pending seat request: non-host spectators in multiplayer rooms ──
      // Instead of seating immediately, store a request for the host to approve.
      if (!room.isBotTable && !player.isHost && player.seatIndex < 0 && seatIndex >= 0) {
        player.seatRequest = { seatIndex, timestamp: Date.now() };
        logger.info({ socketId: socket.id, name: player.name, roomCode: room.code, seatIndex }, 'Player requested seat');
        systemMessage(room, `${player.name} is requesting seat ${seatIndex + 1}`);
        broadcastRoomState(room);
        return;
      }

      // ── Immediate seating: host, bot tables, or standing up ──
      const wasSeated = player.seatIndex >= 0;
      const nowSeating = seatIndex >= 0;

      // Clear any pending request when standing up
      if (!nowSeating) player.seatRequest = undefined;

      player.seatIndex = seatIndex;

      if (nowSeating && player.chips <= 0) {
        if (room.allowRebuy === false) {
          return void socket.emit('error', { message: 'Re-buying is disabled — wait for the host to give you chips' });
        }
        player.chips = room.startingChips;
        systemMessage(room, `${player.name} sat down with ${room.startingChips.toLocaleString()} chips`);
        ensurePlayerStats(room, player);
        room.playerStats[player.deviceId].totalBuyIn += room.startingChips;
        addRoomLog(room, { type: 'rebuy', playerName: player.name, details: `+$${room.startingChips.toLocaleString()}`, chipsAfter: player.chips });
      }

      if (!wasSeated && nowSeating) {
        // If a hand is already in progress, the player has no hole cards — mark them
        // folded+hasActed so they sit out this hand and join normally from the next one.
        if (handActive) {
          player.folded = true;
          player.hasActed = true;
        }
        logger.info({ socketId: socket.id, name: player.name, roomCode: room.code, seatIndex }, 'Player sat down');
        systemMessage(room, `${player.name} sat at seat ${seatIndex + 1}${handActive ? ' (joining next hand)' : ''}`);
        addRoomLog(room, { type: 'sit', playerName: player.name, details: `Seat ${seatIndex + 1}`, chipsAfter: player.chips });
      } else if (wasSeated && !nowSeating) {
        logger.info({ socketId: socket.id, name: player.name, roomCode: room.code }, 'Player stood up');
        systemMessage(room, `${player.name} left their seat`);
        addRoomLog(room, { type: 'stand', playerName: player.name, chipsAfter: player.chips });
      } else if (wasSeated && nowSeating) {
        logger.info({ socketId: socket.id, name: player.name, roomCode: room.code, seatIndex }, 'Player changed seat');
        addRoomLog(room, { type: 'sit', playerName: player.name, details: `Moved to seat ${seatIndex + 1}`, chipsAfter: player.chips });
      }

      broadcastRoomState(room);
    });

    // ── Approve a pending seat request ────────────────────────────────────
    socket.on('approve-seat-request', (data: { playerId: string; chips?: number }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });
      if (room.hostId !== socket.id) return void socket.emit('error', { message: 'Only the host can approve seat requests' });

      const target = getPlayer(room, data.playerId);
      if (!target) return void socket.emit('error', { message: 'Player not found' });
      if (!target.seatRequest) return void socket.emit('error', { message: 'No pending seat request from this player' });

      const { seatIndex } = target.seatRequest;

      // Make sure the seat is still free
      const taken = room.players.find(p => p.seatIndex === seatIndex && p.id !== target.id);
      if (taken) {
        target.seatRequest = undefined;
        broadcastRoomState(room);
        return void socket.emit('error', { message: 'That seat was just taken by someone else' });
      }

      // Assign chips
      if (room.startingChips === 0) {
        // Host must provide chips when starting balance is 0
        const chips = typeof data.chips === 'number' ? data.chips : 0;
        if (chips <= 0) {
          return void socket.emit('error', { message: 'Starting balance is 0 — you must assign chips (> 0) when approving' });
        }
        target.chips = chips;
        ensurePlayerStats(room, target);
        room.playerStats[target.deviceId].totalBuyIn += chips;
        addRoomLog(room, { type: 'rebuy', playerName: target.name, details: `+$${chips.toLocaleString()}`, chipsAfter: target.chips });
      } else if (target.chips <= 0) {
        if (room.allowRebuy === false) {
          target.seatRequest = undefined;
          broadcastRoomState(room);
          return void socket.emit('error', { message: 'Re-buying is disabled — give this player chips manually first' });
        }
        target.chips = room.startingChips;
        ensurePlayerStats(room, target);
        room.playerStats[target.deviceId].totalBuyIn += room.startingChips;
        addRoomLog(room, { type: 'rebuy', playerName: target.name, details: `+$${room.startingChips.toLocaleString()}`, chipsAfter: target.chips });
      }

      target.seatIndex = seatIndex;
      target.seatRequest = undefined;

      const handActive = room.gameState && room.gameState.phase !== 'showdown';
      if (handActive) {
        target.folded = true;
        target.hasActed = true;
      }

      ensurePlayerStats(room, target);
      logger.info({ socketId: target.id, name: target.name, roomCode: room.code, seatIndex }, 'Seat request approved by host');
      systemMessage(room, `${target.name} sat at seat ${seatIndex + 1}${handActive ? ' (joining next hand)' : ''}`);
      addRoomLog(room, { type: 'sit', playerName: target.name, details: `Seat ${seatIndex + 1} (approved)`, chipsAfter: target.chips });

      broadcastRoomState(room);
      io.to(target.id).emit('seat-request-approved');
    });

    // ── Deny a pending seat request ───────────────────────────────────────
    socket.on('deny-seat-request', (data: { playerId: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });
      if (room.hostId !== socket.id) return void socket.emit('error', { message: 'Only the host can deny seat requests' });

      const target = getPlayer(room, data.playerId);
      if (!target) return void socket.emit('error', { message: 'Player not found' });

      target.seatRequest = undefined;
      logger.info({ socketId: target.id, name: target.name, roomCode: room.code }, 'Seat request denied by host');
      systemMessage(room, `${target.name}'s seat request was denied`);
      addRoomLog(room, { type: 'seat_denied', playerName: target.name });

      broadcastRoomState(room);
      io.to(target.id).emit('seat-request-denied');
    });

    socket.on('kick-player', (data: { playerId: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });
      if (room.hostId !== socket.id) return void socket.emit('error', { message: 'Only host can kick players' });

      const target = getPlayer(room, data.playerId);
      if (!target) return void socket.emit('error', { message: 'Player not found' });

      if (room.gameState && room.gameState.phase !== 'showdown' && !target.folded) {
        if (room.gameState.currentPlayerSeatIndex === target.seatIndex) {
          processAction(room, data.playerId, 'fold');
        } else {
          target.folded = true;
        }
      }

      addRoomLog(room, { type: 'kick', playerName: target.name, details: 'Removed by host', chipsAfter: target.chips });
      systemMessage(room, `${target.name} was removed from the table`);
      removePlayerFromRoom(room, data.playerId);
      io.to(data.playerId).emit('kicked');

      if (!checkGameEnd(room)) {
        broadcastRoomState(room);
      }
    });

    socket.on('transfer-host', (data: { playerId: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });
      if (room.hostId !== socket.id) return void socket.emit('error', { message: 'Only host can transfer hosting' });

      const target = getPlayer(room, data.playerId);
      if (!target) return void socket.emit('error', { message: 'Player not found' });

      transferHost(room, data.playerId);
      addRoomLog(room, { type: 'host_transfer', playerName: target.name, details: 'Became host' });
      systemMessage(room, `${target.name} is now the host`);
      broadcastRoomState(room);
    });

    socket.on('update-room-settings', (data: {
      bigBlind?: number;
      smallBlind?: number;
      startingChips?: number;
      deckType?: 'regular' | 'jokers' | 'infinite';
      disableSoundBoard?: boolean;
      disableReactions?: boolean;
      disableChat?: boolean;
      allowRebuy?: boolean;
    }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });
      if (room.hostId !== socket.id) return void socket.emit('error', { message: 'Only the host can change table settings' });

      const changes: string[] = [];

      if (data.bigBlind !== undefined && data.bigBlind >= 2 && data.bigBlind !== room.bigBlind) {
        room.bigBlind = data.bigBlind;
        changes.push(`Big Blind → $${data.bigBlind}`);
      }
      if (data.smallBlind !== undefined && data.smallBlind >= 1 && data.smallBlind !== room.smallBlind) {
        room.smallBlind = data.smallBlind;
        changes.push(`Small Blind → $${data.smallBlind}`);
      }
      if (data.startingChips !== undefined && data.startingChips >= 0 && data.startingChips !== room.startingChips) {
        room.startingChips = data.startingChips;
        changes.push(`Starting Balance → ${data.startingChips}`);
      }
      if (data.deckType && data.deckType !== room.deckType) {
        room.deckType = data.deckType;
        room.mode = data.deckType === 'jokers' ? 'jokers' : data.deckType === 'infinite' ? 'infinite' : 'regular';
        const labels: Record<string, string> = { regular: '♠ Regular', jokers: '★ Jokers', infinite: '∞ Infinite' };
        changes.push(`Deck → ${labels[data.deckType] ?? data.deckType}`);
      }
      if (data.disableSoundBoard !== undefined && data.disableSoundBoard !== (room.disableSoundBoard ?? false)) {
        room.disableSoundBoard = data.disableSoundBoard;
        changes.push(`Soundboard ${data.disableSoundBoard ? 'disabled' : 'enabled'}`);
      }
      if (data.disableReactions !== undefined && data.disableReactions !== (room.disableReactions ?? false)) {
        room.disableReactions = data.disableReactions;
        changes.push(`Reactions ${data.disableReactions ? 'disabled' : 'enabled'}`);
      }
      if (data.disableChat !== undefined && data.disableChat !== (room.disableChat ?? false)) {
        room.disableChat = data.disableChat;
        changes.push(`Chat ${data.disableChat ? 'disabled' : 'enabled'}`);
      }
      if (data.allowRebuy !== undefined && data.allowRebuy !== (room.allowRebuy ?? true)) {
        room.allowRebuy = data.allowRebuy;
        changes.push(`Re-buy ${data.allowRebuy ? 'enabled' : 'disabled'}`);
      }

      if (changes.length > 0) {
        systemMessage(room, `Host updated table settings (next round): ${changes.join(' · ')}`);
        broadcastRoomState(room);
      }
    });

    socket.on('set-name-tag', (data: { nameTagId: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;
      const id = typeof data.nameTagId === 'string' ? data.nameTagId.slice(0, 64) : 'none';
      player.nameTagId = id;
      broadcastRoomState(room);
    });

    socket.on('set-name', (data: { name: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;
      const newName = data.name?.trim().slice(0, 20);
      if (!newName) return void socket.emit('error', { message: 'Name required' });
      const nameTaken = room.players.some(p => p.id !== socket.id && p.name.toLowerCase() === newName.toLowerCase());
      if (nameTaken) return void socket.emit('error', { message: `The name "${newName}" is already taken in this room` });
      const oldName = player.name;
      player.name = newName;
      logger.info({ socketId: socket.id, oldName, newName, roomCode: room.code }, 'Player changed name');
      ensurePlayerStats(room, player);
      addRoomLog(room, { type: 'name_change', playerName: newName, details: `was: ${oldName}`, chipsAfter: player.chips });
      broadcastRoomState(room);
    });

    socket.on('toggle-afk', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;

      player.afk = !player.afk;
      if (player.afk) {
        addRoomLog(room, { type: 'afk', playerName: player.name, chipsAfter: player.chips });
      } else {
        addRoomLog(room, { type: 'back', playerName: player.name, chipsAfter: player.chips });
      }

      if (player.afk && room.gameState && room.gameState.phase !== 'showdown' && !player.folded && !player.allIn) {
        if (room.gameState.currentPlayerSeatIndex === player.seatIndex) {
          const result = processAction(room, socket.id, 'fold');
          if (result.valid) {
            if (tryAfkMsgSend(socket.id)) systemMessage(room, `${player.name} went away`);
            if (result.advancePhase) {
              const nonFolded = room.players.filter((p) => p.seatIndex >= 0 && !p.folded);
              if (nonFolded.length <= 1) {
                handleShowdown(room);
                return;
              } else {
                advanceAllInPhasesAsync(room).then((newPhase) => {
                  if (newPhase === 'showdown') handleShowdown(room);
                  else scheduleOrArmNext(room);
                });
                return;
              }
            } else {
              scheduleOrArmNext(room);
            }
          }
        } else {
          player.folded = true;
          if (tryAfkMsgSend(socket.id)) systemMessage(room, `${player.name} went away`);
          if (!checkGameEnd(room)) {
            broadcastRoomState(room);
          }
          return;
        }
      } else if (!player.afk) {
        if (tryAfkMsgSend(socket.id)) systemMessage(room, `${player.name} is back`);
      }

      broadcastRoomState(room);
    });

    socket.on('update-settings', (data: { smallBlind?: number; bigBlind?: number; startingChips?: number; deckType?: 'regular' | 'jokers' | 'infinite' }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      if (room.hostId !== socket.id) return void socket.emit('error', { message: 'Only host can change settings' });
      if (room.phase === 'playing') return void socket.emit('error', { message: 'Cannot change settings during game' });

      if (data.smallBlind !== undefined) room.smallBlind = Math.max(1, data.smallBlind);
      if (data.bigBlind !== undefined) room.bigBlind = Math.max(1, data.bigBlind);
      if (data.startingChips !== undefined) room.startingChips = Math.max(10, data.startingChips);
      if (data.deckType !== undefined) {
        room.deckType = data.deckType;
        room.mode = data.deckType === 'jokers' ? 'jokers' : data.deckType === 'infinite' ? 'infinite' : 'regular';
      }

      broadcastRoomState(room);
    });

    socket.on('pause-game', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      if (room.hostId !== socket.id) return;
      if (room.phase !== 'playing') return;
      room.pendingPause = true;
      broadcastRoomState(room);
    });

    socket.on('start-game', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });
      if (room.hostId !== socket.id) return void socket.emit('error', { message: 'Only host can start the game' });
      room.paused = false;
      room.pendingPause = false;

      // In bot tables: re-seat everyone who can still play
      if (room.isBotTable) {
        // Human rebuy if needed — track as buy-in so the CSV export stays accurate
        const human = room.players.find(p => !p.isBot);
        if (human && human.chips <= 0) {
          human.chips = room.startingChips;
          ensurePlayerStats(room, human);
          room.playerStats[human.deviceId].totalBuyIn += room.startingChips;
        }

        const taken = new Set<number>(room.players.map(p => p.seatIndex).filter(s => s >= 0));
        for (const p of room.players) {
          if (p.seatIndex < 0) {
            if (!p.isBot) {
              if (!taken.has(0)) { p.seatIndex = 0; taken.add(0); }
            } else if (p.chips > 0) {
              for (let s = 1; s <= 7; s++) {
                if (!taken.has(s)) { p.seatIndex = s; taken.add(s); break; }
              }
            }
          }
        }
      }

      const seated = room.players.filter((p) => p.seatIndex >= 0 && p.chips > 0 && !p.afk);
      if (seated.length < 2) return void socket.emit('error', { message: 'Need at least 2 active (non-AFK) seated players with chips' });

      const started = startNewHand(room);
      if (!started) return void socket.emit('error', { message: 'Could not start hand' });
      addRoomLog(room, { type: 'game_start', playerName: 'Host', details: `Hand #${room.gameState!.handNumber}` });
      systemMessage(room, `Hand #${room.gameState!.handNumber} started`);
      broadcastRoomState(room);
      scheduleOrArmNext(room);
    });

    socket.on('player-action', (data: { action: 'fold' | 'check' | 'call' | 'raise' | 'all-in'; amount?: number }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return void socket.emit('error', { message: 'Not in a room' });
      if (!room.gameState) return void socket.emit('error', { message: 'No game in progress' });

      const player = getPlayer(room, socket.id);
      if (!player) return;

      const amountToCall = room.gameState.currentBet - (player.currentBet ?? 0);

      const result = processAction(room, socket.id, data.action, data.amount);
      if (!result.valid) return void socket.emit('error', { message: result.error });

      const actionText = formatAction(player.name, data.action, data.amount);
      systemMessage(room, actionText);

      const noticeText = getNoticeText(data.action, data.amount, amountToCall);
      io.to(room.code).emit('action-notice', { seatIndex: player.seatIndex, text: noticeText, type: 'action', persist: true });

      if (result.advancePhase) {
        room.gameState!.pendingPhaseAdvance = true;
        broadcastRoomState(room);

        setTimeout(() => {
          if (!getRoom(room.code)) return;
          if (room.gameState) room.gameState.pendingPhaseAdvance = false;
          const nonFolded = room.players.filter((p) => p.seatIndex >= 0 && !p.folded);

          if (nonFolded.length <= 1 || room.gameState!.phase === 'showdown') {
            handleShowdown(room);
          } else {
            advanceAllInPhasesAsync(room).then(newPhase => {
              if (newPhase === 'showdown') {
                handleShowdown(room);
              } else {
                const stillActive = room.players.filter((p) => p.seatIndex >= 0 && !p.folded);
                if (stillActive.length <= 1) {
                  handleShowdown(room);
                } else {
                  scheduleOrArmNext(room);
                }
              }
            });
          }
        }, PHASE_ADVANCE_DELAY_MS);
      } else {
        scheduleOrArmNext(room);
        broadcastRoomState(room);
      }
    });

    socket.on('set-cheat-config', (config: unknown) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      if (config && typeof config === 'object' && 'mode' in config) {
        room.cheatConfig = config as any;
      } else {
        room.cheatConfig = null;
      }
    });

    socket.on('clear-cheat-config', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      room.cheatConfig = null;
    });

    socket.on('cheat-set-community-card', (data: { index: number; suit: string; rank: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room?.gameState) return;
      const gs = room.gameState;
      const shown = gs.communityCards.length;
      const deckIdx = data.index - shown;
      const upcomingCount = 5 - shown;
      if (deckIdx < 0 || deckIdx >= upcomingCount) return;
      const newDeck = [...gs.deck];
      newDeck[deckIdx] = { suit: data.suit as any, rank: data.rank as any, id: `cheat_${Date.now()}_${data.index}` };
      gs.deck = newDeck;
      broadcastRoomState(room);
    });

    socket.on('cheat-set-my-holes', (data: { cards: { suit: string; rank: string }[] }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room?.gameState) return;
      const player = getPlayer(room, socket.id);
      if (!player || player.seatIndex < 0 || player.folded) return;
      player.holeCards = data.cards.map((c, i) => ({
        suit: c.suit as any,
        rank: c.rank as any,
        id: `cheat_hole_${Date.now()}_${i}`,
      }));
      broadcastRoomState(room);
    });

    socket.on('cheat-peek', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) {
        socket.emit('cheat-peek-result', { players: [], currentCommunity: [] });
        return;
      }
      const gs = room.gameState;
      const maxCommunity = 5;
      let currentCommunity: { suit: string; rank: string; upcoming: boolean }[] = [];
      if (gs) {
        const revealed = gs.communityCards.map(c => ({ suit: c.suit, rank: c.rank, upcoming: false }));
        const needed = maxCommunity - revealed.length;
        const upcoming = gs.deck.slice(0, needed).map(c => ({ suit: c.suit, rank: c.rank, upcoming: true }));
        currentCommunity = [...revealed, ...upcoming];
      }
      const players = room.players.map(p => ({
        id: p.id,
        holeCards: p.holeCards.map(c => ({ suit: c.suit, rank: c.rank, id: c.id })),
      }));
      socket.emit('cheat-peek-result', { players, currentCommunity });
    });

    socket.on('show-cards', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      if (room.gameState?.phase !== 'showdown') return;
      const player = getPlayer(room, socket.id);
      if (!player) return;
      player.showCards = true;
      broadcastRoomState(room);
    });

    socket.on('muck-cards', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      if (room.gameState?.phase !== 'showdown') return;
      const player = getPlayer(room, socket.id);
      if (!player) return;
      player.showCards = false;
      broadcastRoomState(room);
    });

    socket.on('set-player-chips', (data: { targetId: string; chips: number }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room || room.hostId !== socket.id) return;
      if (typeof data.chips !== 'number' || data.chips < 0) return;
      const target = getPlayer(room, data.targetId);
      if (!target || target.isBot) return;
      const oldChips = target.chips;
      const chips = Math.floor(Math.max(0, data.chips));
      target.chips = chips;
      const delta = chips - oldChips;
      ensurePlayerStats(room, target);
      room.playerStats[target.deviceId].hostChipNet += delta;
      addRoomLog(room, { type: 'chip_adjust', playerName: target.name, details: `Host set balance (${delta >= 0 ? '+' : ''}${delta.toLocaleString()})`, chipsAfter: chips });
      systemMessage(room, `Host set ${target.name}'s balance to $${chips.toLocaleString()}`);
      broadcastRoomState(room);
    });

    socket.on('set-player-perm', (data: { targetId: string; perm: 'chat' | 'react' | 'sound'; muted: boolean }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room || room.hostId !== socket.id) return;
      const target = getPlayer(room, data.targetId);
      if (!target || target.isBot) return;
      if (data.perm === 'chat') {
        target.muteChat = data.muted;
        systemMessage(room, data.muted ? `${target.name} has been muted` : `${target.name} has been unmuted`);
      } else if (data.perm === 'react') target.muteReact = data.muted;
      else if (data.perm === 'sound') target.muteSound = data.muted;
      broadcastRoomState(room);
    });

    socket.on('send-reaction', (data: { emoji?: string; imageData?: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;
      if (player.muteReact) return;
      if (!tryReactionSend(socket.id)) return void socket.emit('spam-throttle', { type: 'reaction' });
      if (data.imageData) {
        if (typeof data.imageData !== 'string' || data.imageData.length > 300000) return;
        io.to(room.code).emit('reaction', { emoji: '🖼️', playerName: player.name, imageData: data.imageData });
        room.chatLog.push({ timestamp: Date.now(), playerName: player.name, type: 'reaction', content: '[image reaction]' });
      } else {
        const emoji = String(data.emoji ?? '').slice(0, 8);
        if (!emoji) return;
        io.to(room.code).emit('reaction', { emoji, playerName: player.name });
        room.chatLog.push({ timestamp: Date.now(), playerName: player.name, type: 'reaction', content: emoji });
      }
    });

    socket.on('send-sound', (data: { type: 'builtin' | 'custom'; id?: string; soundData?: string; label?: string; emoji?: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;
      if (player.muteSound) return;
      if (!trySoundSend(socket.id)) return void socket.emit('spam-throttle', { type: 'sound' });
      if (data.type === 'custom' && data.soundData && data.soundData.length > 800000) return;
      io.to(room.code).emit('room-sound', {
        type: data.type,
        id: data.id,
        soundData: data.soundData,
        label: data.label,
        emoji: data.emoji,
        playerName: player.name,
      });
      const soundLabel = data.label ?? data.id ?? 'sound';
      const soundEmoji = data.emoji ? `${data.emoji} ` : '';
      room.chatLog.push({ timestamp: Date.now(), playerName: player.name, type: 'sound', content: `${soundEmoji}${soundLabel}` });
    });

    socket.on('chat-message', (data: { text: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;
      if (player.muteChat && room.hostId !== socket.id) return;
      const rawText = data.text?.trim().slice(0, 200);
      if (!rawText) return;
      if (!tryChatSend(socket.id)) return void socket.emit('spam-throttle', { type: 'chat' });
      const text = filterChat(rawText);
      addChatMessage(room, socket.id, player.name, text, false);
      room.chatLog.push({ timestamp: Date.now(), playerName: player.name, type: 'chat', content: text });
    });

    socket.on('pm-send', (data: { toPlayerId: string; text: string }) => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const sender = getPlayer(room, socket.id);
      if (!sender) return;
      const recipient = getPlayer(room, data.toPlayerId);
      if (!recipient || recipient.isBot) return;
      if (recipient.id === socket.id) return; // no self-messages
      const rawText = data.text?.trim().slice(0, 500);
      if (!rawText) return;
      if (!tryChatSend(socket.id)) return void socket.emit('spam-throttle', { type: 'chat' });
      const text = filterChat(rawText);

      const msg: PrivateMessage = {
        id: nanoid(),
        fromPlayerId: socket.id,
        fromName: sender.name,
        toPlayerId: recipient.id,
        toName: recipient.name,
        text,
        timestamp: Date.now(),
      };

      const key = [socket.id, recipient.id].sort().join('-');
      if (!room.privateMessages[key]) room.privateMessages[key] = [];
      room.privateMessages[key].push(msg);
      if (room.privateMessages[key].length > 200) {
        room.privateMessages[key] = room.privateMessages[key].slice(-200);
      }

      // Deliver to both parties
      io.to(socket.id).emit('pm-message', msg);
      io.to(recipient.id).emit('pm-message', msg);
    });

    socket.on('leave-room', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;

      let needsGameEndCheck = false;
      if (room.gameState && room.gameState.phase !== 'showdown' && !player.folded) {
        if (room.gameState.currentPlayerSeatIndex === player.seatIndex) {
          const leaveResult = processAction(room, socket.id, 'fold');
          if (leaveResult.valid && leaveResult.advancePhase) {
            logger.info({ socketId: socket.id, name: player.name, roomCode: room.code }, 'Player left room');
            removePlayerFromRoom(room, socket.id);
            systemMessage(room, `${player.name} left the table`);
            socket.leave(room.code);
            const nonFolded = room.players.filter((p) => p.seatIndex >= 0 && !p.folded);
            if (nonFolded.length <= 1 || room.gameState.phase === 'showdown') {
              handleShowdown(room);
            } else {
              advanceAllInPhasesAsync(room).then(newPhase => {
                if (newPhase === 'showdown') handleShowdown(room);
                else scheduleOrArmNext(room);
              });
            }
            return;
          }
        } else {
          player.folded = true;
          needsGameEndCheck = true;
        }
      }

      const wasHost = room.hostId === socket.id;

      logger.info({ socketId: socket.id, name: player.name, roomCode: room.code }, 'Player left room');
      addRoomLog(room, { type: 'leave', playerName: player.name, chipsAfter: player.chips });
      removePlayerFromRoom(room, socket.id);
      systemMessage(room, `${player.name} left the table`);
      socket.leave(room.code);

      // Transfer host if the leaving player was the host
      if (wasHost) {
        const nextHost = room.players.find(p => p.connected && !p.isBot);
        if (nextHost) {
          transferHost(room, nextHost.id);
          io.to(nextHost.id).emit('room-state', getPublicRoomState(room, nextHost.id));
          systemMessage(room, `Host transferred to ${nextHost.name}`);
        }
      }

      if (!needsGameEndCheck || !checkGameEnd(room)) {
        broadcastRoomState(room);
      }
    });

    socket.on('im-back', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      const player = getPlayer(room, socket.id);
      if (!player) return;

      player.afk = false;
      player.disconnectedAt = null;
      addRoomLog(room, { type: 'back', playerName: player.name, chipsAfter: player.chips });
      if (tryAfkMsgSend(socket.id)) systemMessage(room, `${player.name} is back`);
      broadcastRoomState(room);
    });

    socket.on('export-room-log', () => {
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;
      try {
        const csv = generateRoomLogCsv(room);
        socket.emit('room-log-csv', { csv, roomCode: room.code });
      } catch (err) {
        logger.error({ err }, 'Failed to generate room log CSV');
        socket.emit('error', { message: 'Failed to generate room log' });
      }
    });

    socket.on('disconnect', () => {
      reactionLastSent.delete(socket.id);
      soundLastSent.delete(socket.id);
      chatLastSent.delete(socket.id);
      logger.info({ socketId: socket.id }, 'Socket disconnected');
      const room = getRoomByPlayerId(socket.id);
      if (!room) return;

      const player = getPlayer(room, socket.id);
      if (!player) return;

      player.connected = false;
      player.disconnectedAt = Date.now();
      if (!player.isBot) {
        addRoomLog(room, { type: 'disconnect', playerName: player.name, chipsAfter: player.chips });
      }

      // Broadcast immediately so others see the player as disconnected
      broadcastRoomState(room);

      // ── 10-second grace period ───────────────────────────────────────────────
      // Give the player 10 s to reconnect before unseating, auto-folding, or
      // transferring host. This tolerates page refreshes and brief network blips.
      const UNSEAT_GRACE_MS = 10_000;
      const graceHandle = setTimeout(() => {
        const r = getRoomByPlayerId(player.id);
        if (!r) return;
        const p = getPlayer(r, player.id);
        if (!p || p.connected) return; // Reconnected — nothing to do

        p.disconnectGraceHandle = null;

        const savedSeat = p.seatIndex;
        const wasSeated = savedSeat >= 0;
        const inActiveHand = !!(r.gameState && r.gameState.phase !== 'showdown' && wasSeated);

        if (inActiveHand) {
          const isCurrentTurn = r.gameState!.currentPlayerSeatIndex === savedSeat;
          const toCall = r.gameState!.currentBet - (p.currentBet ?? 0);

          if (isCurrentTurn && !p.folded && !p.allIn) {
            const action: 'fold' | 'check' = toCall > 0 ? 'fold' : 'check';
            const noticeText = toCall > 0 ? 'Folded' : 'Checked';
            systemMessage(r, `${p.name} disconnected — auto-${action}ed`);
            io.to(r.code).emit('action-notice', { seatIndex: savedSeat, text: noticeText, type: 'action' });
            const result = processAction(r, p.id, action);
            if (result.valid && result.advancePhase) {
              const nonFolded = r.players.filter(q => q.seatIndex >= 0 && !q.folded);
              if (nonFolded.length <= 1 || r.gameState?.phase === 'showdown') {
                handleShowdown(r);
              } else {
                advanceAllInPhasesAsync(r).then(newPhase => {
                  if (newPhase === 'showdown') handleShowdown(r);
                  else scheduleOrArmNext(r);
                });
              }
            } else {
              scheduleOrArmNext(r);
              broadcastRoomState(r);
            }
          } else if (!p.folded && !p.allIn) {
            p.folded = true;
            systemMessage(r, `${p.name} disconnected — folded`);
            if (!checkGameEnd(r)) broadcastRoomState(r);
          } else {
            broadcastRoomState(r);
          }
        } else {
          if (wasSeated && !r.isBotTable) {
            p.seatIndex = -1;
            systemMessage(r, `${p.name} disconnected — seat freed`);
          }
          broadcastRoomState(r);
        }

        // Auto-transfer host after grace period
        if (r.hostId === p.id) {
          const nextHost = r.players.find(q => q.id !== p.id && q.connected && !q.isBot);
          if (nextHost) {
            transferHost(r, nextHost.id);
            io.to(nextHost.id).emit('room-state', getPublicRoomState(r, nextHost.id));
            systemMessage(r, `Host transferred to ${nextHost.name}`);
            broadcastRoomState(r);
          }
        }
      }, UNSEAT_GRACE_MS);

      player.disconnectGraceHandle = graceHandle;

      // Schedule auto-kick after 5 minutes if they haven't reconnected
      const AUTO_KICK_MS = 5 * 60 * 1000;
      const kickHandle = setTimeout(() => {
        const r = getRoomByPlayerId(player.id);
        if (!r) return;
        const p = getPlayer(r, player.id);
        if (p && p.disconnectedAt !== null) {
          logger.info({ playerId: p.id, name: p.name, roomCode: r.code }, 'Auto-kicking disconnected player after 5 min');
          systemMessage(r, `${p.name} was removed (away for 5 minutes)`);
          removePlayerFromRoom(r, p.id);
          if (!checkGameEnd(r)) broadcastRoomState(r);
        }
      }, AUTO_KICK_MS);

      player.disconnectKickHandle = kickHandle;
    });
  });

  return io;
}

function formatAction(name: string, action: string, amount?: number): string {
  switch (action) {
    case 'fold': return `${name} folds`;
    case 'check': return `${name} checks`;
    case 'call': return `${name} calls`;
    case 'raise': return `${name} raises to $${amount}`;
    case 'all-in': return `${name} goes ALL IN`;
    default: return `${name} ${action}`;
  }
}

function getNoticeText(action: string, amount?: number, callAmount?: number): string {
  switch (action) {
    case 'fold':   return 'Folded';
    case 'check':  return 'Checked';
    case 'call':   return `Called $${callAmount ?? 0}`;
    case 'raise':  return `Raised $${amount ?? 0}`;
    case 'all-in': return 'All-In';
    default: return action;
  }
}

function phaseLabel(phase: string): string {
  const labels: Record<string, string> = {
    flop: 'The Flop',
    turn: 'The Turn',
    river: 'The River',
    showdown: 'Showdown',
  };
  return labels[phase] ?? phase;
}
