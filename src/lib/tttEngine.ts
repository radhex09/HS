import type { RoomMember, TicTacToeState, TTTMark } from '../types';

export const WIN_LINES: number[][] = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

export function createInitialTicTacToeState(players: RoomMember[]): TicTacToeState {
  const [p1, p2] = players;
  return {
    board: Array<TTTMark>(9).fill(null),
    currentTurn: 'X',
    playerXId: p1.userId,
    playerXName: p1.displayName,
    playerOId: p2.userId,
    playerOName: p2.displayName,
    winner: null,
    winningLine: null,
    scores: { X: 0, O: 0, draws: 0 },
    roundNumber: 1,
  };
}

export function evaluateTTTBoard(board: TTTMark[]): {
  winner: 'X' | 'O' | 'draw' | null;
  winningLine: number[] | null;
} {
  for (const line of WIN_LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], winningLine: line };
    }
  }
  if (board.every((cell) => cell !== null)) {
    return { winner: 'draw', winningLine: null };
  }
  return { winner: null, winningLine: null };
}

export function applyTTTMove(
  state: TicTacToeState,
  userId: string,
  cellIndex: number
): { next: TicTacToeState; message: string } {
  if (state.winner !== null) {
    throw new Error('This round has already ended. Start a rematch.');
  }
  if (cellIndex < 0 || cellIndex > 8 || state.board[cellIndex] !== null) {
    throw new Error('That square is already occupied.');
  }

  const activeUserId = state.currentTurn === 'X' ? state.playerXId : state.playerOId;
  const activeName = state.currentTurn === 'X' ? state.playerXName : state.playerOName;
  if (userId !== activeUserId) {
    throw new Error(`It is ${activeName}'s turn.`);
  }

  const nextBoard = [...state.board];
  nextBoard[cellIndex] = state.currentTurn;
  const { winner, winningLine } = evaluateTTTBoard(nextBoard);
  const scores = { ...state.scores };

  let message = `${activeName} placed ${state.currentTurn}.`;
  if (winner === 'X' || winner === 'O') {
    scores[winner] += 1;
    message = `${activeName} (${winner}) wins Round ${state.roundNumber}!`;
  } else if (winner === 'draw') {
    scores.draws += 1;
    message = `Round ${state.roundNumber} ended in a draw.`;
  }

  return {
    next: {
      ...state,
      board: nextBoard,
      currentTurn: winner ? state.currentTurn : state.currentTurn === 'X' ? 'O' : 'X',
      winner,
      winningLine,
      scores,
    },
    message,
  };
}

export function rematchTicTacToe(state: TicTacToeState): TicTacToeState {
  // Swap starting seats for fairness on rematch
  return {
    board: Array<TTTMark>(9).fill(null),
    currentTurn: 'X',
    playerXId: state.playerOId,
    playerXName: state.playerOName,
    playerOId: state.playerXId,
    playerOName: state.playerXName,
    winner: null,
    winningLine: null,
    scores: {
      X: state.scores.O,
      O: state.scores.X,
      draws: state.scores.draws,
    },
    roundNumber: state.roundNumber + 1,
  };
}
