import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Crown,
  Flame,
  HelpCircle,
  Play,
  RotateCw,
  SkipForward,
  Sparkles,
  Volume2,
  VolumeX,
  WifiOff,
} from 'lucide-react';
import { backend } from '../../lib/backend';
import type { Room, RoomMember, TodChoice, TruthOrDareState } from '../../types';
import { useToast } from '../ui/ToastContainer';

interface Props {
  room: Room;
  members: RoomMember[];
  state: TruthOrDareState;
  currentUserId: string;
  isSpectator: boolean;
}

function playBeep(freq: number, duration = 0.055, volume = 0.04) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.value = volume;
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore autoplay restriction
  }
}

export const TruthOrDareGame: React.FC<Props> = ({
  room,
  members,
  state,
  currentUserId,
  isSpectator,
}) => {
  const { notify } = useToast();
  const [busy, setBusy] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [showInstructions, setShowInstructions] = useState(false);
  const [shuffledName, setShuffledName] = useState('');
  const [remainingSec, setRemainingSec] = useState(10);
  const [progress, setProgress] = useState(0);
  const revealTriggeredRef = useRef<number | null>(null);

  const players = useMemo(
    () => members.filter((m) => m.role === 'player'),
    [members]
  );
  const connectedPlayers = useMemo(
    () => players.filter((p) => p.isConnected),
    [players]
  );

  const isHost = room.hostId === currentUserId;
  const isSelectedMe = !isSpectator && state.selectedUserId === currentUserId;
  const isSelectedGuest = Boolean(state.selectedUserId?.startsWith('preview-guest-'));
  const hostCanPickForGuest = !backend.isSupabaseMode && isHost && isSelectedGuest;

  // Synchronized 10-second roulette shuffle animation driven strictly by server timestamps
  useEffect(() => {
    if (state.phase !== 'spinning' || !state.spinStartedAt || !state.spinEndsAt) {
      setProgress(state.phase === 'idle' ? 0 : 1);
      setRemainingSec(0);
      return;
    }

    const startMs = new Date(state.spinStartedAt).getTime();
    const endMs = new Date(state.spinEndsAt).getTime();
    const totalMs = Math.max(1000, endMs - startMs);
    const namePool =
      connectedPlayers.length > 0
        ? connectedPlayers.map((p) => p.displayName.toUpperCase())
        : players.map((p) => p.displayName.toUpperCase());

    let cancelled = false;
    let lastTick = 0;
    let idx = 0;

    const frame = () => {
      if (cancelled) return;
      const now = Date.now();
      const elapsed = Math.max(0, now - startMs);
      const pct = Math.min(1, elapsed / totalMs);
      const left = Math.max(0, (endMs - now) / 1000);

      setProgress(pct);
      setRemainingSec(left);

      // Dynamic interval: super fast at start (~55ms), smoothly decelerates to ~380ms near 10s
      const dynamicInterval = 55 + Math.pow(pct, 2.3) * 340;
      if (now - lastTick >= dynamicInterval && pct < 0.99) {
        lastTick = now;
        idx = (idx + 1) % Math.max(1, namePool.length);
        const nextName = namePool[idx] ?? state.selectedDisplayName ?? 'PLAYER';
        setShuffledName(nextName);
        if (soundEnabled) playBeep(320 + pct * 260, 0.035, 0.02);
      }

      if (pct >= 1) {
        setShuffledName((state.selectedDisplayName ?? 'PLAYER').toUpperCase());
        if (soundEnabled) playBeep(740, 0.24, 0.06);
        if (revealTriggeredRef.current !== state.roundNumber) {
          revealTriggeredRef.current = state.roundNumber;
          void backend.todRevealWinner(room.id);
        }
        return;
      }

      requestAnimationFrame(frame);
    };

    const rafId = requestAnimationFrame(frame);
    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [
    state.phase,
    state.spinStartedAt,
    state.spinEndsAt,
    state.roundNumber,
    state.selectedDisplayName,
    connectedPlayers,
    players,
    room.id,
    soundEnabled,
  ]);

  const handleStartRound = async () => {
    if (!isHost || busy) return;
    setBusy(true);
    try {
      await backend.todStartRound(room.id, currentUserId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start roulette.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleChoice = async (choice: TodChoice, forGuest = false) => {
    if (busy) return;
    setBusy(true);
    try {
      await backend.todSelectChoice(room.id, currentUserId, choice, forGuest);
      if (soundEnabled) playBeep(choice === 'TRUTH' ? 523 : 659, 0.18, 0.05);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Choice could not be submitted.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const handleSkip = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await backend.todSkipPrompt(room.id, currentUserId);
      notify('Fresh prompt dealt!', 'info');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not skip challenge.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const ringCircumference = 2 * Math.PI * 108;

  return (
    <div className="space-y-6">
      {/* Top Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="rounded-full bg-electric-purple/20 border border-electric-purple/40 px-3.5 py-1 font-mono text-xs uppercase tracking-[0.18em] text-purple-200">
            Round {state.roundNumber || 1}
          </span>
          <span className="font-mono text-xs text-white/55">
            {connectedPlayers.length}/{players.length} Online • Max 15
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSoundEnabled((v) => !v)}
            className="hs-btn-secondary px-3 py-2 text-xs"
            aria-label={soundEnabled ? 'Mute sound effects' : 'Enable sound effects'}
          >
            {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            {soundEnabled ? 'Sound On' : 'Muted'}
          </button>
          <button
            type="button"
            onClick={() => setShowInstructions((v) => !v)}
            className="hs-btn-secondary px-3 py-2 text-xs"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Rules
          </button>
        </div>
      </div>

      {/* Collapsible Instructions */}
      <AnimatePresence>
        {showInstructions && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
          >
            <div className="glass-panel rounded-2xl p-5 grid sm:grid-cols-3 gap-4 text-xs text-white/65 leading-relaxed">
              <div>
                <p className="font-semibold text-white mb-1">1. Host Spins (10s)</p>
                <p>All connected player names shuffle simultaneously across every screen for 10 full seconds. Disconnected players are skipped.</p>
              </div>
              <div>
                <p className="font-semibold text-white mb-1">2. Server Picks One</p>
                <p>Selection is determined centrally on the server so every participant and spectator sees the exact same name stop on screen.</p>
              </div>
              <div>
                <p className="font-semibold text-white mb-1">3. Choose &amp; Broadcast</p>
                <p>Only the selected player picks TRUTH or DARE. Their choice broadcasts instantaneously to the whole room with a curated challenge.</p>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* =================================================================== */}
      {/* CENTER ROULETTE / CHOICE / REVEAL STAGE */}
      {/* =================================================================== */}
      <div className="glass-panel relative rounded-[2rem] p-6 sm:p-10 lg:p-12 overflow-hidden min-h-[390px] flex flex-col items-center justify-center text-center">
        {/* Ambient stage lighting */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-all duration-700"
          style={{
            background:
              state.phase === 'revealed' && state.choice === 'DARE'
                ? 'radial-gradient(circle at 50% 45%, rgba(168,85,247,0.28), rgba(244,63,94,0.12) 45%, transparent 72%)'
                : state.phase === 'revealed' && state.choice === 'TRUTH'
                ? 'radial-gradient(circle at 50% 45%, rgba(56,189,248,0.26), rgba(59,130,246,0.12) 45%, transparent 72%)'
                : state.phase === 'spinning'
                ? 'radial-gradient(circle at 50% 45%, rgba(139,92,246,0.28), rgba(59,130,246,0.14) 50%, transparent 75%)'
                : 'radial-gradient(circle at 50% 45%, rgba(99,102,241,0.14), transparent 65%)',
          }}
        />

        <AnimatePresence mode="wait">
          {/* PHASE 1: IDLE */}
          {state.phase === 'idle' && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="relative z-10 space-y-6 max-w-lg"
            >
              <div className="mx-auto h-20 w-20 rounded-full border border-electric-purple/40 bg-electric-purple/10 flex items-center justify-center shadow-glow-purple">
                <Sparkles className="h-9 w-9 text-electric-violet" />
              </div>
              <div className="space-y-2">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
                  Ready for the Roulette?
                </h2>
                <p className="text-sm sm:text-base text-white/60">
                  {connectedPlayers.length < 2
                    ? 'Waiting for at least 2 connected players to start spinning.'
                    : isHost
                    ? `${connectedPlayers.length} players are locked in. Launch the 10-second synchronized shuffle!`
                    : 'Waiting for the host to start the next 10-second roulette spin...'}
                </p>
              </div>
              {isHost && !isSpectator && (
                <button
                  type="button"
                  disabled={busy || connectedPlayers.length < 2}
                  onClick={() => void handleStartRound()}
                  data-cursor="SPIN"
                  className="hs-btn-primary px-9 py-4 text-sm uppercase tracking-[0.16em]"
                >
                  <Play className="h-4 w-4" />
                  Start 10s Roulette
                </button>
              )}
            </motion.div>
          )}

          {/* PHASE 2: 10-SECOND SYNCHRONIZED ROULETTE SPIN */}
          {state.phase === 'spinning' && (
            <motion.div
              key="spinning"
              initial={{ opacity: 0, scale: 0.92 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.06 }}
              className="relative z-10 flex flex-col items-center gap-6 w-full"
            >
              <p className="font-mono text-xs uppercase tracking-[0.32em] text-electric-cyan animate-pulse">
                Shuffling Players • Server Locked
              </p>

              <div className="relative h-60 w-60 sm:h-64 sm:w-64 flex items-center justify-center">
                {/* Circular progress ring */}
                <svg className="absolute inset-0 -rotate-90 h-full w-full" viewBox="0 0 240 240">
                  <circle
                    cx="120"
                    cy="120"
                    r="108"
                    fill="none"
                    stroke="rgba(255,255,255,0.08)"
                    strokeWidth="6"
                  />
                  <circle
                    cx="120"
                    cy="120"
                    r="108"
                    fill="none"
                    stroke="url(#todSpinGrad)"
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringCircumference * (1 - progress)}
                  />
                  <defs>
                    <linearGradient id="todSpinGrad" x1="0" y1="0" x2="240" y2="240">
                      <stop offset="0%" stopColor="#a855f7" />
                      <stop offset="50%" stopColor="#6366f1" />
                      <stop offset="100%" stopColor="#38bdf8" />
                    </linearGradient>
                  </defs>
                </svg>

                {/* Spinning inner drum */}
                <div className="px-4 text-center">
                  <motion.div
                    key={shuffledName}
                    initial={{ y: 16, opacity: 0, scale: 0.88 }}
                    animate={{ y: 0, opacity: 1, scale: 1 }}
                    transition={{ duration: 0.08 }}
                    className="font-display text-2xl sm:text-3xl font-bold tracking-wider accent-text break-words"
                  >
                    {shuffledName || '...'}
                  </motion.div>
                  <p className="mt-3 font-mono text-2xl font-bold text-white/90 tabular-nums">
                    {remainingSec.toFixed(1)}s
                  </p>
                </div>
              </div>

              {/* Rapid marquee strip of all eligible names */}
              <div className="flex flex-wrap justify-center gap-2 max-w-2xl">
                {connectedPlayers.map((p) => {
                  const active = p.displayName.toUpperCase() === shuffledName.toUpperCase();
                  return (
                    <span
                      key={p.id}
                      className={`rounded-full px-3 py-1 font-mono text-xs transition-all duration-75 ${
                        active
                          ? 'bg-electric-purple text-white scale-110 shadow-glow-purple'
                          : 'bg-white/[0.04] text-white/45 border border-white/10'
                      }`}
                    >
                      {p.displayName}
                    </span>
                  );
                })}
              </div>
            </motion.div>
          )}

          {/* PHASE 3: SELECTED PLAYER CHOOSES TRUTH OR DARE */}
          {state.phase === 'choosing' && (
            <motion.div
              key="choosing"
              initial={{ opacity: 0, scale: 0.86 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, y: -16 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className="relative z-10 w-full max-w-2xl space-y-7"
            >
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 border border-amber-400/40 px-4 py-1 font-mono text-xs uppercase tracking-[0.22em] text-amber-300">
                  <Crown className="h-3.5 w-3.5" />
                  Selected Player
                </span>
                <h2 className="font-display text-4xl sm:text-6xl font-bold tracking-tight text-white">
                  {(state.selectedDisplayName ?? 'PLAYER').toUpperCase()}
                </h2>
                <p className="text-sm sm:text-base text-white/60">
                  {isSelectedMe
                    ? 'You have been chosen! Select TRUTH or DARE to broadcast your choice to everyone.'
                    : `Waiting for ${state.selectedDisplayName} to pick Truth or Dare...`}
                </p>
              </div>

              {(isSelectedMe || hostCanPickForGuest) && (
                <div className="space-y-3">
                  {hostCanPickForGuest && !isSelectedMe && (
                    <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-sky-300/80">
                      Preview Mode: choose on behalf of guest {state.selectedDisplayName}
                    </p>
                  )}
                  <div className="grid sm:grid-cols-2 gap-4">
                    <motion.button
                      whileHover={{ scale: 1.03, y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleChoice('TRUTH', hostCanPickForGuest && !isSelectedMe)}
                      data-cursor="TRUTH"
                      className="rounded-3xl py-8 sm:py-10 px-6 border border-sky-400/60 bg-gradient-to-br from-sky-500/30 via-blue-600/25 to-indigo-900/40 hover:from-sky-500/45 hover:to-blue-600/40 shadow-glow-blue transition-all"
                    >
                      <span className="font-display text-3xl sm:text-4xl font-bold tracking-[0.14em] text-white block">
                        TRUTH
                      </span>
                      <span className="mt-2 block text-xs font-mono uppercase tracking-[0.2em] text-sky-200/80">
                        Answer Honestly
                      </span>
                    </motion.button>

                    <motion.button
                      whileHover={{ scale: 1.03, y: -2 }}
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleChoice('DARE', hostCanPickForGuest && !isSelectedMe)}
                      data-cursor="DARE"
                      className="rounded-3xl py-8 sm:py-10 px-6 border border-fuchsia-400/60 bg-gradient-to-br from-fuchsia-500/30 via-purple-600/25 to-rose-900/35 hover:from-fuchsia-500/45 hover:to-purple-600/40 shadow-glow-purple transition-all"
                    >
                      <span className="font-display text-3xl sm:text-4xl font-bold tracking-[0.14em] text-white block">
                        DARE
                      </span>
                      <span className="mt-2 block text-xs font-mono uppercase tracking-[0.2em] text-fuchsia-200/80">
                        Take the Challenge
                      </span>
                    </motion.button>
                  </div>
                </div>
              )}

              {!isSelectedMe && !hostCanPickForGuest && (
                <div className="flex justify-center">
                  <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.04] px-5 py-2.5 text-sm text-white/75">
                    <span className="h-2.5 w-2.5 rounded-full bg-electric-violet animate-ping" />
                    Awaiting choice live...
                  </div>
                </div>
              )}
            </motion.div>
          )}

          {/* PHASE 4: DRAMATIC BROADCAST REVEAL */}
          {state.phase === 'revealed' && (
            <motion.div
              key="revealed"
              initial={{ opacity: 0, scale: 0.84 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 22 }}
              className="relative z-10 w-full max-w-2xl space-y-7"
            >
              <motion.div
                initial={{ y: -14, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.08 }}
                className={`inline-flex items-center gap-2 rounded-full px-5 py-2 font-mono text-xs sm:text-sm font-bold uppercase tracking-[0.22em] border ${
                  state.choice === 'DARE'
                    ? 'bg-fuchsia-500/20 border-fuchsia-400/60 text-fuchsia-200 shadow-glow-purple'
                    : 'bg-sky-500/20 border-sky-400/60 text-sky-200 shadow-glow-blue'
                }`}
              >
                {state.choice === 'DARE' ? (
                  <Flame className="h-4 w-4" />
                ) : (
                  <Sparkles className="h-4 w-4" />
                )}
                {state.bannerMessage ??
                  `${(state.selectedDisplayName ?? 'PLAYER').toUpperCase()} SELECTED ${state.choice}`}
              </motion.div>

              <div className="rounded-3xl border border-white/15 bg-obsidian-950/60 p-6 sm:p-9 backdrop-blur-xl">
                <p className="font-mono text-[10px] uppercase tracking-[0.24em] text-white/45 mb-3">
                  {state.choice === 'TRUTH' ? 'Truth Question' : 'Dare Challenge'}
                </p>
                <p className="font-display text-2xl sm:text-3xl font-semibold leading-snug text-white">
                  “{state.prompt}”
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3">
                {!isSpectator && (isHost || isSelectedMe) && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleSkip()}
                    className="hs-btn-secondary"
                  >
                    <SkipForward className="h-4 w-4" />
                    Skip Challenge
                  </button>
                )}
                {isHost && !isSpectator && (
                  <button
                    type="button"
                    disabled={busy || connectedPlayers.length < 2}
                    onClick={() => void handleStartRound()}
                    data-cursor="NEXT"
                    className="hs-btn-primary px-8"
                  >
                    <RotateCw className="h-4 w-4" />
                    Next Round (10s Spin)
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Animated Joined Players Grid (2–15 players) */}
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-mono text-xs uppercase tracking-[0.22em] text-white/50">
            Joined Players ({players.length}/15)
          </h3>
          {isHost && !isSpectator && players.length < 15 && !backend.isSupabaseMode && (
            <button
              type="button"
              onClick={async () => {
                try {
                  await backend.addPreviewGuestPlayer(room.id);
                } catch (err) {
                  notify(err instanceof Error ? err.message : 'Cannot add guest.', 'error');
                }
              }}
              className="text-xs font-mono text-sky-300 hover:text-white transition-colors"
            >
              + Add Preview Guest
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {players.map((p) => {
            const isSelected =
              (state.phase === 'choosing' || state.phase === 'revealed') &&
              state.selectedUserId === p.userId;
            const isHighlightedSpin =
              state.phase === 'spinning' &&
              shuffledName.toUpperCase() === p.displayName.toUpperCase();

            return (
              <motion.div
                key={p.id}
                layout
                animate={{
                  scale: isHighlightedSpin || isSelected ? 1.04 : 1,
                }}
                className={`relative rounded-2xl px-3.5 py-3 border transition-colors ${
                  isSelected
                    ? 'bg-gradient-to-br from-electric-purple/30 to-electric-blue/25 border-white/50 shadow-glow-purple'
                    : isHighlightedSpin
                    ? 'bg-electric-purple/25 border-electric-purple/70'
                    : 'bg-white/[0.03] border-white/[0.08]'
                } ${!p.isConnected ? 'opacity-45' : ''}`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2 w-2 rounded-full shrink-0 ${
                      p.isConnected ? 'bg-emerald-400' : 'bg-rose-400'
                    }`}
                  />
                  <span className="text-xs sm:text-sm font-semibold text-white truncate">
                    {p.displayName}
                  </span>
                </div>
                <div className="mt-1 flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-wider text-white/45">
                  {p.userId === room.hostId && <Crown className="h-3 w-3 text-amber-400" />}
                  {!p.isConnected && <WifiOff className="h-3 w-3 text-rose-400" />}
                  <span>
                    {p.isConnected
                      ? p.userId === room.hostId
                        ? 'Host'
                        : 'Ready'
                      : 'Offline'}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>

      {/* Round History */}
      {state.history.length > 0 && (
        <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
          <h3 className="font-mono text-xs uppercase tracking-[0.22em] text-white/50">
            Recent Reveals
          </h3>
          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {state.history.map((h, i) => (
              <div
                key={`${h.round}-${i}`}
                className="rounded-xl bg-white/[0.03] border border-white/[0.07] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <span className="font-mono font-semibold text-white">
                    R{h.round} • {h.playerName.toUpperCase()} SELECTED{' '}
                    <span className={h.choice === 'DARE' ? 'text-fuchsia-300' : 'text-sky-300'}>
                      {h.choice}
                    </span>
                  </span>
                  <p className="text-white/55">{h.prompt}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
