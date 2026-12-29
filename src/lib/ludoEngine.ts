import type { LudoColor, LudoPlayerState, LudoState, RoomMember } from '../types';
import { secureRandomInt } from './cryptoAuth';

export interface GridCoord {
  row: number;
  col: number;
}

export const LUDO_COLORS: LudoColor[] = ['red', 'green', 'yellow', 'blue'];

export const LUDO_START_INDEX: Record<LudoColor, number> = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

export const LUDO_COLOR_META: Record<
  LudoColor,
  { name: string; hex: string; softBg: string; border: string; glow: string }
> = {
  red: {
    name: 'Ruby',
    hex: '#f43f5e',
    softBg: 'rgba(244, 63, 94, 0.16)',
    border: 'rgba(244, 63, 94, 0.55)',
    glow: '0 0 18px rgba(244, 63, 94, 0.65)',
  },
  green: {
    name: 'Emerald',
    hex: '#10b981',
    softBg: 'rgba(16, 185, 129, 0.16)',
    border: 'rgba(16, 185, 129, 0.55)',
    glow: '0 0 18px rgba(16, 185, 129, 0.65)',
  },
  yellow: {
    name: 'Amber',
    hex: '#f59e0b',
    softBg: 'rgba(245, 158, 11, 0.16)',
    border: 'rgba(245, 158, 11, 0.55)',
    glow: '0 0 18px rgba(245, 158, 11, 0.65)',
  },
  blue: {
    name: 'Sapphire',
    hex: '#3b82f6',
    softBg: 'rgba(59, 130, 246, 0.16)',
    border: 'rgba(59, 130, 246, 0.55)',
    glow: '0 0 18px rgba(59, 130, 246, 0.65)',
  },
};

// 52-cell clockwise outer track on a 15x15 grid
export const OUTER_TRACK: GridCoord[] = [
  // 0..4 (Red arm moving right)
  { row: 6, col: 1 }, { row: 6, col: 2 }, { row: 6, col: 3 }, { row: 6, col: 4 }, { row: 6, col: 5 },
  // 5..10 (Green arm moving up)
  { row: 5, col: 6 }, { row: 4, col: 6 }, { row: 3, col: 6 }, { row: 2, col: 6 }, { row: 1, col: 6 }, { row: 0, col: 6 },
  // 11..12 (Top edge)
  { row: 0, col: 7 }, { row: 0, col: 8 },
  // 13..17 (Green start & moving down)
  { row: 1, col: 8 }, { row: 2, col: 8 }, { row: 3, col: 8 }, { row: 4, col: 8 }, { row: 5, col: 8 },
  // 18..23 (Yellow arm top moving right)
  { row: 6, col: 9 }, { row: 6, col: 10 }, { row: 6, col: 11 }, { row: 6, col: 12 }, { row: 6, col: 13 }, { row: 6, col: 14 },
  // 24..25 (Right edge)
  { row: 7, col: 14 }, { row: 8, col: 14 },
  // 26..30 (Yellow start & moving left)
  { row: 8, col: 13 }, { row: 8, col: 12 }, { row: 8, col: 11 }, { row: 8, col: 10 }, { row: 8, col: 9 },
  // 31..36 (Blue arm right moving down)
  { row: 9, col: 8 }, { row: 10, col: 8 }, { row: 11, col: 8 }, { row: 12, col: 8 }, { row: 13, col: 8 }, { row: 14, col: 8 },
  // 37..38 (Bottom edge)
  { row: 14, col: 7 }, { row: 14, col: 6 },
  // 39..43 (Blue start & moving up)
  { row: 13, col: 6 }, { row: 12, col: 6 }, { row: 11, col: 6 }, { row: 10, col: 6 }, { row: 9, col: 6 },
  // 44..49 (Red arm bottom moving left)
  { row: 8, col: 5 }, { row: 8, col: 4 }, { row: 8, col: 3 }, { row: 8, col: 2 }, { row: 8, col: 1 }, { row: 8, col: 0 },
  // 50..51 (Left edge)
  { row: 7, col: 0 }, { row: 6, col: 0 },
];

// Start cells (0, 13, 26, 39) + star safe cells (8, 21, 34, 47)
export const SAFE_OUTER_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);

export const HOME_COLUMNS: Record<LudoColor, GridCoord[]> = {
  red: [
    { row: 7, col: 1 }, { row: 7, col: 2 }, { row: 7, col: 3 }, { row: 7, col: 4 }, { row: 7, col: 5 },
  ],
  green: [
    { row: 1, col: 7 }, { row: 2, col: 7 }, { row: 3, col: 7 }, { row: 4, col: 7 }, { row: 5, col: 7 },
  ],
  yellow: [
    { row: 7, col: 13 }, { row: 7, col: 12 }, { row: 7, col: 11 }, { row: 7, col: 10 }, { row: 7, col: 9 },
  ],
  blue: [
    { row: 13, col: 7 }, { row: 12, col: 7 }, { row: 11, col: 7 }, { row: 10, col: 7 }, { row: 9, col: 7 },
  ],
};

export const FINISH_SLOT: Record<LudoColor, GridCoord> = {
  red: { row: 7, col: 6 },
  green: { row: 6, col: 7 },
  yellow: { row: 7, col: 8 },
  blue: { row: 8, col: 7 },
};

export const YARD_SLOTS: Record<LudoColor, GridCoord[]> = {
  red: [
    { row: 1.75, col: 1.75 },
    { row: 1.75, col: 3.75 },
    { row: 3.75, col: 1.75 },
    { row: 3.75, col: 3.75 },
  ],
  green: [
    { row: 1.75, col: 10.75 },
    { row: 1.75, col: 12.75 },
    { row: 3.75, col: 10.75 },
    { row: 3.75, col: 12.75 },
  ],
  yellow: [
    { row: 10.75, col: 10.75 },
    { row: 10.75, col: 12.75 },
    { row: 12.75, col: 10.75 },
    { row: 12.75, col: 12.75 },
  ],
  blue: [
    { row: 10.75, col: 1.75 },
    { row: 10.75, col: 3.75 },
    { row: 12.75, col: 1.75 },
    { row: 12.75, col: 3.75 },
  ],
};

export function getTokenOuterIndex(color: LudoColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (LUDO_START_INDEX[color] + progress) % 52;
}

export function getTokenCoord(color: LudoColor, progress: number, tokenIdx: number): GridCoord {
  if (progress === -1) return YARD_SLOTS[color][tokenIdx];
  if (progress >= 0 && progress <= 50) {
    const outerIdx = getTokenOuterIndex(color, progress)!;
    return OUTER_TRACK[outerIdx];
  }
  if (progress >= 51 && progress <= 55) {
    return HOME_COLUMNS[color][progress - 51];
  }
  return FINISH_SLOT[color];
}

export function getMovableTokenIndices(tokens: number[], dice: number): number[] {
  const movable: number[] = [];
  tokens.forEach((pos, idx) => {
    if (pos === -1) {
      if (dice === 6) movable.push(idx);
    } else if (pos < 56 && pos + dice <= 56) {
      movable.push(idx);
    }
  });
  return movable;
}

export function createInitialLudoState(members: RoomMember[], roundNumber = 1): LudoState {
  const seated = members.slice(0, 4);
  const colorOrder: LudoColor[] =
    seated.length === 2 ? ['red', 'yellow'] : ['red', 'green', 'yellow', 'blue'];

  const players: LudoPlayerState[] = seated.map((m, i) => ({
    userId: m.userId,
    displayName: m.displayName,
    color: colorOrder[i],
    tokens: [-1, -1, -1, -1],
    finished: false,
  }));

  return {
    players,
    currentTurnIndex: 0,
    diceValue: null,
    diceRollId: 0,
    phase: 'roll',
    consecutiveSixes: 0,
    movableTokenIndices: [],
    winners: [],
    lastAction: `${players[0].displayName} (${LUDO_COLOR_META[players[0].color].name}) rolls first!`,
    roundNumber,
  };
}

function findNextActivePlayer(players: LudoPlayerState[], currentIndex: number): number {
  for (let offset = 1; offset <= players.length; offset++) {
    const idx = (currentIndex + offset) % players.length;
    if (!players[idx].finished) return idx;
  }
  return currentIndex;
}

export function rollLudoDice(
  state: LudoState,
  userId: string
): { next: LudoState; message: string; rolled: number } {
  if (state.phase === 'finished') {
    throw new Error('The match has finished. Start a new match.');
  }
  if (state.phase !== 'roll') {
    throw new Error('Select a highlighted token to move first.');
  }
  const active = state.players[state.currentTurnIndex];
  if (active.userId !== userId) {
    throw new Error(`It is ${active.displayName}'s turn to roll.`);
  }

  const rolled = secureRandomInt(6) + 1;
  const nextSixes = rolled === 6 ? state.consecutiveSixes + 1 : 0;

  // Classic three-sixes rule forfeits turn
  if (nextSixes >= 3) {
    const nextIdx = findNextActivePlayer(state.players, state.currentTurnIndex);
    const message = `${active.displayName} rolled three 6s in a row — turn passes to ${state.players[nextIdx].displayName}!`;
    return {
      rolled,
      message,
      next: {
        ...state,
        diceValue: rolled,
        diceRollId: state.diceRollId + 1,
        consecutiveSixes: 0,
        movableTokenIndices: [],
        phase: 'roll',
        currentTurnIndex: nextIdx,
        lastAction: message,
      },
    };
  }

  const movable = getMovableTokenIndices(active.tokens, rolled);
  if (movable.length === 0) {
    const nextIdx = findNextActivePlayer(state.players, state.currentTurnIndex);
    const message = `${active.displayName} rolled ${rolled} — no valid moves. ${state.players[nextIdx].displayName}'s turn.`;
    return {
      rolled,
      message,
      next: {
        ...state,
        diceValue: rolled,
        diceRollId: state.diceRollId + 1,
        consecutiveSixes: 0,
        movableTokenIndices: [],
        phase: 'roll',
        currentTurnIndex: nextIdx,
        lastAction: message,
      },
    };
  }

  const message = `${active.displayName} rolled a ${rolled}! Pick a token to move.`;
  return {
    rolled,
    message,
    next: {
      ...state,
      diceValue: rolled,
      diceRollId: state.diceRollId + 1,
      consecutiveSixes: nextSixes,
      movableTokenIndices: movable,
      phase: 'move',
      lastAction: message,
    },
  };
}

export function moveLudoToken(
  state: LudoState,
  userId: string,
  tokenIndex: number
): { next: LudoState; message: string } {
  if (state.phase !== 'move' || state.diceValue === null) {
    throw new Error('Roll the dice before moving a token.');
  }
  const active = state.players[state.currentTurnIndex];
  if (active.userId !== userId) {
    throw new Error(`It is ${active.displayName}'s turn.`);
  }
  if (!state.movableTokenIndices.includes(tokenIndex)) {
    throw new Error('That token cannot move with the current dice roll.');
  }

  const dice = state.diceValue;
  const players: LudoPlayerState[] = state.players.map((p) => ({
    ...p,
    tokens: [...p.tokens],
  }));
  const mover = players[state.currentTurnIndex];
  const prevPos = mover.tokens[tokenIndex];
  const newPos = prevPos === -1 ? 0 : prevPos + dice;
  mover.tokens[tokenIndex] = newPos;

  let capturedText = '';
  let earnedExtraTurn = dice === 6;

  // Check capture on non-safe outer cell
  const outerIdx = getTokenOuterIndex(mover.color, newPos);
  if (outerIdx !== null && !SAFE_OUTER_INDICES.has(outerIdx)) {
    for (const other of players) {
      if (other.color === mover.color) continue;
      other.tokens.forEach((otherPos, oIdx) => {
        const otherOuter = getTokenOuterIndex(other.color, otherPos);
        if (otherOuter === outerIdx) {
          other.tokens[oIdx] = -1;
          earnedExtraTurn = true;
          capturedText = ` and captured ${other.displayName}'s token!`;
        }
      });
    }
  }

  // Check reached home triangle
  let homeText = '';
  if (newPos === 56) {
    earnedExtraTurn = true;
    homeText = ` — token reached Home!`;
  }

  const winners = [...state.winners];
  if (mover.tokens.every((t) => t === 56) && !mover.finished) {
    mover.finished = true;
    winners.push(mover.color);
    homeText = ` and finished all 4 tokens!`;
  }

  const remaining = players.filter((p) => !p.finished);
  if (remaining.length <= 1) {
    if (remaining.length === 1 && !winners.includes(remaining[0].color)) {
      winners.push(remaining[0].color);
    }
    const champion = players.find((p) => p.color === winners[0]);
    const message = `${champion?.displayName ?? 'Winner'} wins the Ludo match!`;
    return {
      message,
      next: {
        ...state,
        players,
        phase: 'finished',
        winners,
        movableTokenIndices: [],
        lastAction: message,
      },
    };
  }

  const nextIdx =
    earnedExtraTurn && !mover.finished
      ? state.currentTurnIndex
      : findNextActivePlayer(players, state.currentTurnIndex);

  const actionBase =
    prevPos === -1
      ? `${mover.displayName} deployed token #${tokenIndex + 1} onto the track`
      : `${mover.displayName} moved token #${tokenIndex + 1} forward ${dice}`;

  const suffix =
    earnedExtraTurn && !mover.finished
      ? ' Extra turn!'
      : ` ${players[nextIdx].displayName}'s turn.`;

  const message = `${actionBase}${capturedText}${homeText}${suffix}`;

  return {
    message,
    next: {
      ...state,
      players,
      currentTurnIndex: nextIdx,
      phase: 'roll',
      movableTokenIndices: [],
      consecutiveSixes: earnedExtraTurn && dice === 6 ? state.consecutiveSixes : 0,
      winners,
      lastAction: message,
    },
  };
}
