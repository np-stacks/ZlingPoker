import React, { createContext, useContext, useState } from 'react';
import type { Card } from './SocketContext';

export interface PeekedPlayer {
  id: string;
  holeCards: Card[];
}

interface CheatContextValue {
  peekEnabled: boolean;
  setPeekEnabled: (v: boolean) => void;
  peekedPlayers: PeekedPlayer[];
  setPeekedPlayers: (players: PeekedPlayer[]) => void;
}

const CheatContext = createContext<CheatContextValue>({
  peekEnabled: false,
  setPeekEnabled: () => {},
  peekedPlayers: [],
  setPeekedPlayers: () => {},
});

export function CheatProvider({ children }: { children: React.ReactNode }) {
  const [peekEnabled, setPeekEnabled] = useState(false);
  const [peekedPlayers, setPeekedPlayers] = useState<PeekedPlayer[]>([]);

  return (
    <CheatContext.Provider value={{ peekEnabled, setPeekEnabled, peekedPlayers, setPeekedPlayers }}>
      {children}
    </CheatContext.Provider>
  );
}

export const useCheat = () => useContext(CheatContext);
