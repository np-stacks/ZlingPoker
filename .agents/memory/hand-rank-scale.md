---
name: Hand Rank Scale
description: HAND_RANKS numeric values across all three ZlingPoker modes; ordering rationale for infinite and joker additions.
---

## Rule
HAND_RANKS uses a 100-step base scale (0, 100, 200 … 900) for the 10 standard hands. New mode-specific ranks are inserted at non-round values so they slot into the correct ordering without shifting the existing constants.

## Infinite mode additions (inserted between existing ranks)
- CASTLE: 250 — sits between TWO_PAIR (200) and THREE_OF_A_KIND (300)
- FLUSH_PAIR: 350 — between THREE_OF_A_KIND and STRAIGHT (400)
- TWO_FLUSH_PAIR: 520 — between FLUSH (500) and FLUSH_THREE
- FLUSH_THREE: 560 — between TWO_FLUSH_PAIR and FULL_HOUSE (600)
- FLUSH_FOUR: 950 — between ROYAL_FLUSH (900) and FIVE_OF_A_KIND
- FIVE_OF_A_KIND: 1000, FLUSH_HOUSE: 1100, FLUSH_FIVE: 1200

## Joker mode additions (above ROYAL_FLUSH, separate range from infinite)
- WILD_ROYAL_FLUSH: 1300, NATURAL_ROYAL_FLUSH: 1400, JOKER_FIVE_OF_A_KIND: 1500
- These are intentionally higher than FLUSH_FIVE (1200) — no conflict because joker and infinite modes never coexist.

## Why
Modes never compete against each other in a single room, so absolute values only need to be consistent within one mode. Separate numeric ranges avoid overlap while keeping the HAND_RANKS object flat and typesafe.

## How to apply
When adding a new hand in a specific mode, find the two adjacent standard ranks it sits between, then assign a value between them. Do NOT reuse values across modes unless the hand has identical ranking semantics.
