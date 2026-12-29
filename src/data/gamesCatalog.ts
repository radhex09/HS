import type { GameCatalogItem } from '../types';

export const GAMES_CATALOG: GameCatalogItem[] = [
  {
    slug: 'truth-or-dare',
    name: 'Truth or Dare',
    tagline: '2–15 Player Party Roulette',
    description:
      'Gather up to 15 friends under one room code. Trigger the 10-second synchronized roulette shuffle, lock onto a server-selected player, and broadcast their Truth or Dare reveal live to every screen.',
    minPlayers: 2,
    maxPlayers: 15,
    image: '/images/game-tod.jpg',
    accentFrom: '#a855f7',
    accentTo: '#38bdf8',
    features: ['10s Synchronized Roulette', 'Server-Side Selection', 'Live Reveal Broadcast', 'Skip & Next Round'],
  },
  {
    slug: 'ludo',
    name: 'Ludo',
    tagline: '2–4 Player Classic Strategy',
    description:
      'Precision-crafted four-color board game featuring animated dice rolls, safe star cells, dramatic captures, home columns, extra turns on sixes, and a mobile-friendly responsive board.',
    minPlayers: 2,
    maxPlayers: 4,
    image: '/images/game-ludo.jpg',
    accentFrom: '#f43f5e',
    accentTo: '#8b5cf6',
    features: ['4 Jewel Color Yards', 'Safe Cells & Captures', 'Turn & Extra-Roll Rules', 'Spectator Live View'],
  },
  {
    slug: 'tictactoe',
    name: 'Tic Tac Toe',
    tagline: '2 Player Tactical Duel',
    description:
      'Sharp, instantaneous head-to-head strategy rendered on smoked obsidian tiles. Features live turn indicators, laser win highlights, cumulative score tracking, and one-click rematches.',
    minPlayers: 2,
    maxPlayers: 2,
    image: '/images/game-tictactoe.jpg',
    accentFrom: '#6366f1',
    accentTo: '#3b82f6',
    features: ['Real-Time Turn Sync', 'Win / Draw Detection', 'Instant Rematch', 'Live Spectators'],
  },
];

export function getGameBySlug(slug: string) {
  return GAMES_CATALOG.find((g) => g.slug === slug) ?? GAMES_CATALOG[0];
}
