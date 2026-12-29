import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Dices, RotateCcw, Star, Trophy } from 'lucide-react';
import { backend } from '../../lib/backend';
import {
  getTokenCoord,
  HOME_COLUMNS,
  LUDO_COLOR_META,
  OUTER_TRACK,
  SAFE_OUTER_INDICES,
} from '../../lib/ludoEngine';
import type { LudoColor, LudoState, Room } from '../../types';
import { useToast } from '../ui/ToastContainer';

interface Props {
  room: Room;
  state: LudoState;
  currentUserId: string;
  isSpectator: boolean;
}

const PIP_POSITIONS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]],
};

const COLOR_START_CELL_KEYS: Record<string, LudoColor> = {
  '6-1': 'red',
  '1-8': 'green',
  '8-13': 'yellow',
  '13-6': 'blue',
};

const HOME_COL_KEYS = new Map<string, LudoColor>();
(['red', 'green', 'yellow', 'blue'] as LudoColor[]).forEach((c) => {
  HOME_COLUMNS[c].forEach((coord) => HOME_COL_KEYS.set(`${coord.row}-${coord.col}`, c));
});

const OUTER_SAFE_KEYS = new Set<string>();
SAFE_OUTER_INDICES.forEach((idx) => {
  const c = OUTER_TRACK[idx];
  OUTER_SAFE_KEYS.add(`${c.row}-${c.col}`);
});

export const LudoGame: React.FC<Props> = ({ room, state, currentUserId, isSpectator }) => {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const [rollingAnim, setRollingAnim] = useState(false);

  const activePlayer = state.players[state.currentTurnIndex];
  const isGuestTurn = Boolean(activePlayer?.userId.startsWith('preview-guest-'));
  const canActAsGuest = !isSpectator && !backend.isSupabaseMode && room.hostId === currentUserId && isGuestTurn;
  const isMyTurn = !isSpectator && state.phase !== 'finished' && (activePlayer?.userId === currentUserId || canActAsGuest);
  const activeActorId = canActAsGuest ? activePlayer.userId : currentUserId;

  useEffect(() => {
    if (state.diceRollId === 0) return;
    setRollingAnim(true);
    const t = setTimeout(() => setRollingAnim(false), 380);
    return () => clearTimeout(t);
  }, [state.diceRollId]);

  const handleRoll = async () => {
    if (!isMyTurn || state.phase !== 'roll' || busy) return;
    setBusy(true);
    try {
      await backend.ludoRoll(room.id, activeActorId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to roll dice.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleMove = async (tokenIdx: number) => {
    if (!isMyTurn || state.phase !== 'move' || busy) return;
    if (!state.movableTokenIndices.includes(tokenIdx)) return;
    setBusy(true);
    try {
      await backend.ludoMove(room.id, activeActorId, tokenIdx);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Invalid token move.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleRestart = async () => {
    if (isSpectator || busy) return;
    setBusy(true);
    try {
      await backend.ludoRestart(room.id, currentUserId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not restart Ludo.', 'error');
    } finally {
      setBusy(false);
    }
  };

  // Compute rendered tokens with slight offsets if stacked on the same cell
  const placedTokens: {
    playerColor: LudoColor;
    playerId: string;
    tokenIdx: number;
    leftPct: number;
    topPct: number;
    movable: boolean;
    key: string;
  }[] = [];

  const cellBuckets = new Map<string, number>();

  state.players.forEach((player) => {
    player.tokens.forEach((progress, tokenIdx) => {
      const coord = getTokenCoord(player.color, progress, tokenIdx);
      const bucketKey = `${Math.round(coord.row * 10)}-${Math.round(coord.col * 10)}`;
      const stackIdx = cellBuckets.get(bucketKey) ?? 0;
      cellBuckets.set(bucketKey, stackIdx + 1);

      const offsetX = stackIdx === 0 ? 0 : (stackIdx % 2 === 1 ? 0.14 : -0.14);
      const offsetY = stackIdx <= 1 ? 0 : 0.14;

      const movable =
        isMyTurn &&
        state.phase === 'move' &&
        player.userId === activePlayer.userId &&
        state.movableTokenIndices.includes(tokenIdx);

      placedTokens.push({
        playerColor: player.color,
        playerId: player.userId,
        tokenIdx,
        leftPct: ((coord.col + 0.5 + offsetX) / 15) * 100,
        topPct: ((coord.row + 0.5 + offsetY) / 15) * 100,
        movable,
        key: `${player.color}-${tokenIdx}`,
      });
    });
  });

  const activeMeta = activePlayer ? LUDO_COLOR_META[activePlayer.color] : LUDO_COLOR_META.red;

  return (
    <div className="grid xl:grid-cols-12 gap-6 items-start">
      {/* LEFT: 15x15 RESPONSIVE BOARD */}
      <div className="xl:col-span-8">
        <div className="glass-panel rounded-3xl p-2 sm:p-4 mx-auto max-w-[600px]">
          <div className="relative aspect-square w-full overflow-hidden rounded-2xl border border-white/15 bg-[#0b0b15]">
            {/* 15x15 Base Cells */}
            <div className="grid grid-cols-15 grid-rows-15 h-full w-full" style={{ gridTemplateColumns: 'repeat(15, minmax(0, 1fr))', gridTemplateRows: 'repeat(15, minmax(0, 1fr))' }}>
              {Array.from({ length: 225 }).map((_, i) => {
                const row = Math.floor(i / 15);
                const col = i % 15;
                const key = `${row}-${col}`;

                // Corner yards
                if (row < 6 && col < 6) {
                  const isInner = row >= 1 && row <= 4 && col >= 1 && col <= 4;
                  return (
                    <div
                      key={key}
                      style={{
                        backgroundColor: isInner ? 'rgba(10,10,18,0.85)' : 'rgba(244, 63, 94, 0.28)',
                        borderColor: 'rgba(244, 63, 94, 0.14)',
                      }}
                      className={isInner ? '' : 'border-[0.5px]'}
                    />
                  );
                }
                if (row < 6 && col > 8) {
                  const isInner = row >= 1 && row <= 4 && col >= 10 && col <= 13;
                  return (
                    <div
                      key={key}
                      style={{
                        backgroundColor: isInner ? 'rgba(10,10,18,0.85)' : 'rgba(16, 185, 129, 0.26)',
                        borderColor: 'rgba(16, 185, 129, 0.14)',
                      }}
                      className={isInner ? '' : 'border-[0.5px]'}
                    />
                  );
                }
                if (row > 8 && col > 8) {
                  const isInner = row >= 10 && row <= 13 && col >= 10 && col <= 13;
                  return (
                    <div
                      key={key}
                      style={{
                        backgroundColor: isInner ? 'rgba(10,10,18,0.85)' : 'rgba(245, 158, 11, 0.25)',
                        borderColor: 'rgba(245, 158, 11, 0.14)',
                      }}
                      className={isInner ? '' : 'border-[0.5px]'}
                    />
                  );
                }
                if (row > 8 && col < 6) {
                  const isInner = row >= 10 && row <= 13 && col >= 1 && col <= 4;
                  return (
                    <div
                      key={key}
                      style={{
                        backgroundColor: isInner ? 'rgba(10,10,18,0.85)' : 'rgba(59, 130, 246, 0.26)',
                        borderColor: 'rgba(59, 130, 246, 0.14)',
                      }}
                      className={isInner ? '' : 'border-[0.5px]'}
                    />
                  );
                }

                // Center 3x3 reserved for SVG home triangles
                if (row >= 6 && row <= 8 && col >= 6 && col <= 8) {
                  return <div key={key} className="bg-obsidian-900/90" />;
                }

                const startColor = COLOR_START_CELL_KEYS[key];
                const homeColColor = HOME_COL_KEYS.get(key);
                const isSafe = OUTER_SAFE_KEYS.has(key);

                let bg = 'rgba(255,255,255,0.035)';
                if (homeColColor) bg = `${LUDO_COLOR_META[homeColColor].hex}38`;
                if (startColor) bg = `${LUDO_COLOR_META[startColor].hex}55`;

                return (
                  <div
                    key={key}
                    style={{ backgroundColor: bg }}
                    className="relative border-[0.5px] border-white/[0.1] flex items-center justify-center"
                  >
                    {isSafe && (
                      <Star className="h-[55%] w-[55%] text-white/35 fill-white/10" />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Center Finish Triangles SVG */}
            <svg
              viewBox="0 0 100 100"
              className="pointer-events-none absolute"
              style={{ left: '40%', top: '40%', width: '20%', height: '20%' }}
            >
              <polygon points="0,0 50,50 0,100" fill="rgba(244,63,94,0.58)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <polygon points="0,0 100,0 50,50" fill="rgba(16,185,129,0.58)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <polygon points="100,0 100,100 50,50" fill="rgba(245,158,11,0.58)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <polygon points="0,100 100,100 50,50" fill="rgba(59,130,246,0.58)" stroke="rgba(255,255,255,0.22)" strokeWidth="1" />
              <circle cx="50" cy="50" r="10" fill="#08080e" stroke="rgba(255,255,255,0.35)" strokeWidth="1.5" />
            </svg>

            {/* Yard Token Slot Rings */}
            {(['red', 'green', 'yellow', 'blue'] as LudoColor[]).map((color) => {
              const slots = [
                [1.75, 1.75], [1.75, 3.75], [3.75, 1.75], [3.75, 3.75],
              ];
              const baseR = color === 'red' || color === 'green' ? 0 : 9;
              const baseC = color === 'red' || color === 'blue' ? 0 : 9;
              return slots.map(([r, c], i) => (
                <div
                  key={`slot-${color}-${i}`}
                  className="pointer-events-none absolute rounded-full border border-dashed"
                  style={{
                    left: `${((baseC + c + 0.5) / 15) * 100}%`,
                    top: `${((baseR + r + 0.5) / 15) * 100}%`,
                    width: '6.8%',
                    height: '6.8%',
                    transform: 'translate(-50%, -50%)',
                    borderColor: `${LUDO_COLOR_META[color].hex}55`,
                    backgroundColor: `${LUDO_COLOR_META[color].hex}10`,
                  }}
                />
              ));
            })}

            {/* Playable Animated Tokens */}
            {placedTokens.map((tk) => {
              const meta = LUDO_COLOR_META[tk.playerColor];
              return (
                <motion.button
                  key={tk.key}
                  type="button"
                  disabled={!tk.movable || busy}
                  onClick={() => void handleMove(tk.tokenIdx)}
                  animate={{
                    left: `${tk.leftPct}%`,
                    top: `${tk.topPct}%`,
                    scale: tk.movable ? [1, 1.24, 1] : 1,
                  }}
                  transition={{
                    left: { type: 'spring', stiffness: 280, damping: 24 },
                    top: { type: 'spring', stiffness: 280, damping: 24 },
                    scale: tk.movable ? { repeat: Infinity, duration: 1.05 } : { duration: 0.2 },
                  }}
                  aria-label={`${meta.name} token ${tk.tokenIdx + 1}${tk.movable ? ' (clickable move)' : ''}`}
                  data-cursor={tk.movable ? 'MOVE' : undefined}
                  style={{
                    width: '5.5%',
                    height: '5.5%',
                    transform: 'translate(-50%, -50%)',
                    background: `radial-gradient(circle at 35% 30%, #ffffff99, ${meta.hex} 58%, #090910 100%)`,
                    boxShadow: tk.movable
                      ? `0 0 0 3px #ffffff, 0 0 18px ${meta.hex}`
                      : `0 2px 6px rgba(0,0,0,0.8), 0 0 8px ${meta.hex}80`,
                    zIndex: tk.movable ? 30 : 20,
                  }}
                  className={`absolute rounded-full border border-white/80 flex items-center justify-center ${
                    tk.movable ? 'cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span className="h-[34%] w-[34%] rounded-full bg-white/85" />
                </motion.button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT: CONTROLS, DICE & PLAYERS */}
      <div className="xl:col-span-4 space-y-4">
        {/* Turn & Dice Panel */}
        <div className="glass-panel rounded-3xl p-6 space-y-5 text-center">
          {state.phase === 'finished' ? (
            <div className="space-y-3">
              <Trophy className="h-10 w-10 text-amber-400 mx-auto" />
              <h3 className="font-display text-2xl font-bold text-white">Match Finished!</h3>
              <p className="text-sm text-white/65">{state.lastAction}</p>
            </div>
          ) : (
            <>
              <div className="space-y-1">
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-white/45">
                  Round {state.roundNumber} • Active Turn
                </span>
                <div className="flex items-center justify-center gap-2">
                  <span
                    className="h-3 w-3 rounded-full"
                    style={{ backgroundColor: activeMeta.hex, boxShadow: activeMeta.glow }}
                  />
                  <h3 className="font-display text-xl font-bold text-white">
                    {activePlayer?.displayName}
                  </h3>
                </div>
                <p className="text-xs text-white/55">{state.lastAction}</p>
              </div>

              {/* Animated Die Face */}
              <div className="flex justify-center py-2">
                <motion.div
                  animate={
                    rollingAnim
                      ? { rotate: [0, 180, 360], scale: [1, 1.15, 1] }
                      : { rotate: 0, scale: 1 }
                  }
                  transition={{ duration: 0.38 }}
                  className="h-24 w-24 rounded-2xl border border-white/20 bg-gradient-to-br from-white/15 to-obsidian-900 shadow-glow-dual flex items-center justify-center"
                >
                  {state.diceValue ? (
                    <svg viewBox="0 0 100 100" className="h-16 w-16">
                      {PIP_POSITIONS[state.diceValue].map(([cx, cy], i) => (
                        <circle
                          key={i}
                          cx={cx}
                          cy={cy}
                          r="9"
                          fill="#ffffff"
                          style={{ filter: `drop-shadow(0 0 6px ${activeMeta.hex})` }}
                        />
                      ))}
                    </svg>
                  ) : (
                    <Dices className="h-10 w-10 text-white/40" />
                  )}
                </motion.div>
              </div>

              {!isSpectator && (
                <button
                  type="button"
                  disabled={!isMyTurn || state.phase !== 'roll' || busy}
                  onClick={() => void handleRoll()}
                  data-cursor="ROLL"
                  className="hs-btn-primary w-full py-3.5"
                >
                  <Dices className="h-4 w-4" />
                  {state.phase === 'move' && isMyTurn
                    ? 'Tap a Pulsing Token!'
                    : isMyTurn
                    ? canActAsGuest
                      ? `Roll for ${activePlayer.displayName}`
                      : 'Roll Dice'
                    : `Waiting for ${activePlayer?.displayName}`}
                </button>
              )}
            </>
          )}

          {!isSpectator && room.hostId === currentUserId && (
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRestart()}
              className="hs-btn-secondary w-full py-2.5 text-xs"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              New Ludo Match
            </button>
          )}
        </div>

        {/* Player Progress List */}
        <div className="glass-panel rounded-3xl p-5 space-y-3">
          <h4 className="font-mono text-xs uppercase tracking-[0.2em] text-white/45">
            Players &amp; Progress
          </h4>
          {state.players.map((p, idx) => {
            const meta = LUDO_COLOR_META[p.color];
            const homeCount = p.tokens.filter((t) => t === 56).length;
            const isTurn = idx === state.currentTurnIndex && state.phase !== 'finished';
            return (
              <div
                key={p.userId}
                className={`rounded-2xl px-4 py-3 border transition-all flex items-center justify-between ${
                  isTurn ? 'bg-white/[0.06]' : 'bg-white/[0.02] border-white/[0.07]'
                }`}
                style={{ borderColor: isTurn ? meta.border : undefined }}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className="h-3.5 w-3.5 rounded-full shrink-0"
                    style={{ backgroundColor: meta.hex, boxShadow: isTurn ? meta.glow : undefined }}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{p.displayName}</p>
                    <p className="text-[11px] font-mono text-white/45">
                      {meta.name} {p.finished ? '• Finished!' : ''}
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-white/70 shrink-0">
                  {homeCount}/4 Home
                </span>
              </div>
            );
          })}
        </div>

        {/* Quick Ludo Rules */}
        <div className="rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 text-xs text-white/50 leading-relaxed space-y-1">
          <p className="font-semibold text-white/75">Quick Rules</p>
          <p>• Roll a 6 to deploy a token from your yard onto the board.</p>
          <p>• Star squares and color start squares are safe from capture.</p>
          <p>• Rolling a 6, capturing a rival, or reaching Home grants an extra turn.</p>
          <p>• Three consecutive 6s pass the turn automatically.</p>
        </div>
      </div>
    </div>
  );
};
