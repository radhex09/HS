import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { RotateCcw, Trophy } from 'lucide-react';
import { backend } from '../../lib/backend';
import type { Room, TicTacToeState } from '../../types';
import { useToast } from '../ui/ToastContainer';

interface Props {
  room: Room;
  state: TicTacToeState;
  currentUserId: string;
  isSpectator: boolean;
}

export const TicTacToeGame: React.FC<Props> = ({ room, state, currentUserId, isSpectator }) => {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);

  const myMark: 'X' | 'O' | null =
    currentUserId === state.playerXId
      ? 'X'
      : currentUserId === state.playerOId
      ? 'O'
      : null;

  const isGuestTurn =
    (state.currentTurn === 'X' && state.playerXId.startsWith('preview-guest-')) ||
    (state.currentTurn === 'O' && state.playerOId.startsWith('preview-guest-'));

  const canActAsGuest = !isSpectator && !backend.isSupabaseMode && room.hostId === currentUserId && isGuestTurn;
  const activePlayerId = state.currentTurn === 'X' ? state.playerXId : state.playerOId;
  const activeName = state.currentTurn === 'X' ? state.playerXName : state.playerOName;
  const isMyTurn = !isSpectator && state.winner === null && (myMark === state.currentTurn || canActAsGuest);

  const handleCellClick = async (idx: number) => {
    if (!isMyTurn || busy || state.board[idx] !== null) return;
    setBusy(true);
    try {
      const actorId = canActAsGuest ? activePlayerId : currentUserId;
      await backend.tttMove(room.id, actorId, idx);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Move rejected.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRematch = async () => {
    if (isSpectator || busy) return;
    setBusy(true);
    try {
      await backend.tttRematch(room.id, currentUserId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not restart.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const winningSet = new Set(state.winningLine ?? []);

  return (
    <div className="space-y-6">
      {/* Players & Scoreboard */}
      <div className="grid grid-cols-3 gap-3 items-stretch">
        <div
          className={`glass-panel rounded-2xl p-4 text-center transition-all ${
            state.winner === null && state.currentTurn === 'X'
              ? 'border-sky-400/70 shadow-glow-blue'
              : ''
          }`}
        >
          <span className="font-display text-2xl font-bold text-sky-300">X</span>
          <p className="mt-1 text-xs sm:text-sm font-semibold text-white truncate">
            {state.playerXName}
          </p>
          <p className="mt-1 font-mono text-xs text-white/50">Score: {state.scores.X}</p>
        </div>

        <div className="glass-panel rounded-2xl p-4 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/40">
            Round {state.roundNumber}
          </span>
          <p className="mt-1.5 font-display text-lg font-bold text-white">
            {state.scores.draws} <span className="text-xs font-mono text-white/45">Draws</span>
          </p>
          {myMark && (
            <span className="mt-1 text-[10px] font-mono uppercase tracking-[0.16em] text-electric-violet">
              You are {myMark}
            </span>
          )}
        </div>

        <div
          className={`glass-panel rounded-2xl p-4 text-center transition-all ${
            state.winner === null && state.currentTurn === 'O'
              ? 'border-electric-purple/70 shadow-glow-purple'
              : ''
          }`}
        >
          <span className="font-display text-2xl font-bold text-electric-violet">O</span>
          <p className="mt-1 text-xs sm:text-sm font-semibold text-white truncate">
            {state.playerOName}
          </p>
          <p className="mt-1 font-mono text-xs text-white/50">Score: {state.scores.O}</p>
        </div>
      </div>

      {/* Turn / Outcome Banner */}
      <div className="text-center">
        {state.winner === 'draw' ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/[0.06] px-5 py-2 text-sm font-semibold text-white">
            Round ended in a draw!
          </div>
        ) : state.winner ? (
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/50 bg-emerald-500/15 px-5 py-2 text-sm font-semibold text-emerald-200">
            <Trophy className="h-4 w-4 text-emerald-400" />
            {state.winner === 'X' ? state.playerXName : state.playerOName} ({state.winner}) wins!
          </div>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 py-2 text-sm font-medium text-white/85">
            <span
              className={`h-2.5 w-2.5 rounded-full animate-pulse ${
                state.currentTurn === 'X' ? 'bg-sky-400' : 'bg-electric-purple'
              }`}
            />
            {isMyTurn
              ? canActAsGuest
                ? `Preview turn: place ${state.currentTurn} for ${activeName}`
                : `Your turn — place ${state.currentTurn}`
              : `Waiting for ${activeName} (${state.currentTurn})`}
          </div>
        )}
      </div>

      {/* 3x3 Glassmorphic Board */}
      <div className="mx-auto max-w-[360px] sm:max-w-[400px] aspect-square glass-panel rounded-3xl p-4 sm:p-5">
        <div className="grid grid-cols-3 grid-rows-3 gap-3 h-full w-full">
          {state.board.map((cell, idx) => {
            const isWinCell = winningSet.has(idx);
            const interactive = isMyTurn && cell === null;
            return (
              <button
                key={idx}
                type="button"
                disabled={!interactive}
                onClick={() => void handleCellClick(idx)}
                data-cursor={interactive ? 'PLAY' : undefined}
                aria-label={`Square ${idx + 1}${cell ? `, occupied by ${cell}` : ', empty'}`}
                className={`relative rounded-2xl border flex items-center justify-center transition-all duration-200 ${
                  isWinCell
                    ? 'bg-gradient-to-br from-electric-purple/35 to-electric-blue/35 border-white/45 shadow-glow-dual'
                    : interactive
                    ? 'bg-white/[0.03] border-white/10 hover:bg-white/[0.08] hover:border-electric-purple/50 active:scale-95'
                    : 'bg-white/[0.02] border-white/[0.07]'
                }`}
              >
                {cell === 'X' && (
                  <motion.svg
                    viewBox="0 0 64 64"
                    className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_0_16px_rgba(56,189,248,0.7)]"
                    initial={{ scale: 0.4, opacity: 0, rotate: -20 }}
                    animate={{ scale: 1, opacity: 1, rotate: 0 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  >
                    <path
                      d="M16 16L48 48M48 16L16 48"
                      stroke="#7dd3fc"
                      strokeWidth="7"
                      strokeLinecap="round"
                    />
                  </motion.svg>
                )}
                {cell === 'O' && (
                  <motion.svg
                    viewBox="0 0 64 64"
                    className="w-12 h-12 sm:w-14 sm:h-14 drop-shadow-[0_0_16px_rgba(168,85,247,0.8)]"
                    initial={{ scale: 0.4, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 420, damping: 24 }}
                  >
                    <circle
                      cx="32"
                      cy="32"
                      r="17"
                      fill="none"
                      stroke="#c084fc"
                      strokeWidth="7"
                    />
                  </motion.svg>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Controls */}
      {!isSpectator && (
        <div className="flex justify-center gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleRematch()}
            className={state.winner ? 'hs-btn-primary' : 'hs-btn-secondary'}
          >
            <RotateCcw className="h-4 w-4" />
            {state.winner ? 'Play Rematch' : 'Restart Round'}
          </button>
        </div>
      )}
    </div>
  );
};
