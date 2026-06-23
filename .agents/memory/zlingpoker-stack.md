---
name: ZlingPoker Stack
description: Monorepo layout, port assignments, and key file locations for the ZlingPoker project
---

## Structure
- `artifacts/zlingpoker/` — React + Vite + Tailwind v4 frontend (port 3000, BASE_PATH=/)
- `artifacts/api-server/` — Express + Socket.io backend (port 8080)

## Key frontend files
- `src/pages/Home.tsx` — lobby/room creation, permanent room creation + join flow
- `src/pages/Room.tsx` — in-game room view (topbar, table, chat, panels)
- `src/context/SocketContext.tsx` — all socket state, event handlers, myPermPlayerId
- `src/components/poker/MembersPanel.tsx` — permanent room members management panel
- `src/components/poker/ShopPanel.tsx` — cosmetic shop panel
- `src/components/poker/Table.tsx` — SVG poker table, seat positions

## Key backend files
- `src/socket.ts` — all socket event handlers
- `src/game/room-manager.ts` — room creation, player management, permanent room functions
- `src/game/game.ts` — hand logic (startNewHand, calculateHandResult, getPublicRoomState)
- `src/game/types.ts` — Room, Player, PermanentPlayer interfaces
- `src/game/shop-catalog.ts` — server-side shop item catalog with costs

## Conventions
- Tailwind v4 (no config file, direct CSS imports) — do NOT use v3 config patterns
- Socket.io rooms: players join both `room.code` and `socket.id` rooms
- Password storage: plain text strings ('' = no password; first non-empty value sets it)

**Why:** Recorded to avoid re-exploring project structure every session.
