# Zlingpoker

Multiplayer poker website supporting two modes: classic Texas Hold'em and ZlingPoker™ (a wilder variant with 3 hole cards, 6 community cards, Joker wildcards, pot-limit post-flop, and 6-card hands).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm --filter @workspace/zlingpoker run dev` — run the frontend (port from $PORT)
- `pnpm run typecheck` — full typecheck across all packages

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5 + Socket.io (in-memory game state, no DB needed)
- Frontend: React + Vite + Tailwind v4 + shadcn/ui + Framer Motion
- Routing: Wouter

## Where things live

- `artifacts/api-server/src/game/` — game engine (types, deck, evaluator, game flow, room manager)
- `artifacts/api-server/src/socket.ts` — all Socket.io event handlers
- `artifacts/zlingpoker/src/context/SocketContext.tsx` — shared types + socket state
- `artifacts/zlingpoker/src/components/poker/` — Table, PlayerSeat, Card, BettingControls, ChatPanel, HowToPlay, HandDisplay

## Architecture decisions

- Game state is fully in-memory on the API server (no database). Rooms are lost on server restart.
- Socket.io is served at path `/api/socket.io` to fit under the existing `/api` proxy route.
- All hand evaluation (including Joker wildcard substitution) happens server-side; the frontend has a simplified display-only evaluator.
- ZlingPoker™ uses 6-card evaluation: Jokers try "sensible candidate" substitutions for performance.
- Room codes use the character set 0-9, J, Q, K, A (no vowels/ambiguous chars); 6 chars → ~16M combinations.

## Product

- Create or join a room with a 6-character code
- Choose a seat (up to 8 players), set a display name, toggle AFK
- Play Regular Poker (Texas Hold'em, No-Limit) or ZlingPoker™
- In-game chat with system win announcements (🏆)
- Show or muck cards at showdown
- How To Play tab with full rules for both modes
- Host controls: start game, deal next hand

## User preferences

- Dark casino aesthetic with neon blue/pink accents

## Gotchas

- Always restart both workflows after server changes: api-server first, then zlingpoker frontend.
- The `bg-table-felt` Tailwind class is defined via `--color-table-felt` in `index.css` under `@theme inline`.
- `bigBlind`/`smallBlind` live on `roomState`, not `gameState`.

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
