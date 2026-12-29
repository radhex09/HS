import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Crown,
  Eye,
  LogOut,
  Play,
  Settings,
  UserMinus,
  UserPlus,
  Users,
  WifiOff,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getGameBySlug } from '../data/gamesCatalog';
import { backend } from '../lib/backend';
import type {
  LudoState,
  RoomSnapshot,
  TicTacToeState,
  TruthOrDareState,
} from '../types';
import { TicTacToeGame } from '../components/games/TicTacToeGame';
import { LudoGame } from '../components/games/LudoGame';
import { TruthOrDareGame } from '../components/games/TruthOrDareGame';
import { InteractiveBackground } from '../components/ui/InteractiveBackground';
import { useToast } from '../components/ui/ToastContainer';

export const RoomPage: React.FC = () => {
  const { code = '' } = useParams<{ code: string }>();
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [snapshot, setSnapshot] = useState<RoomSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [customGuestName, setCustomGuestName] = useState('');

  // Host settings draft
  const [draftTitle, setDraftTitle] = useState('');
  const [draftMaxPlayers, setDraftMaxPlayers] = useState(4);
  const [draftSpectators, setDraftSpectators] = useState(true);

  const loadSnapshot = useCallback(async () => {
    try {
      const snap = await backend.getRoomSnapshotByCode(code);
      if (!snap) {
        setNotFound(true);
        setSnapshot(null);
      } else {
        setNotFound(false);
        setSnapshot(snap);
      }
    } catch {
      // keep previous snapshot on transient failure
    } finally {
      setLoading(false);
    }
  }, [code]);

  useEffect(() => {
    void loadSnapshot();
  }, [loadSnapshot]);

  // Subscribe to realtime updates for this room
  useEffect(() => {
    if (!snapshot?.room.id) return;
    const unsub = backend.subscribeRoom(snapshot.room.id, () => {
      void loadSnapshot();
    });
    return unsub;
  }, [snapshot?.room.id, loadSnapshot]);

  // Presence heartbeat every 8 seconds
  useEffect(() => {
    if (!snapshot?.room.id || !user?.id) return;
    void backend.sendHeartbeat(snapshot.room.id, user.id);
    const id = setInterval(() => {
      void backend.sendHeartbeat(snapshot.room.id, user.id);
    }, 8000);
    return () => clearInterval(id);
  }, [snapshot?.room.id, user?.id]);

  // If user opens /room/:code directly without joining yet, auto-join when permitted
  useEffect(() => {
    if (!snapshot || !user) return;
    const isMember = snapshot.members.some((m) => m.userId === user.id);
    if (isMember) return;
    backend
      .joinRoom({
        user,
        code: snapshot.room.code,
        displayName: user.displayName,
        asSpectator: snapshot.room.status === 'playing' && snapshot.room.gameSlug !== 'truth-or-dare',
      })
      .then(() => void loadSnapshot())
      .catch((err) => {
        notify(err instanceof Error ? err.message : 'Unable to join room.', 'error');
        navigate('/games');
      });
  }, [snapshot, user, loadSnapshot, navigate, notify]);

  const handleCopyCode = async () => {
    if (!snapshot) return;
    try {
      await navigator.clipboard.writeText(snapshot.room.code);
      setCopied(true);
      notify(`Room code ${snapshot.room.code} copied!`, 'success');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify(`Share code: ${snapshot.room.code}`, 'info');
    }
  };

  const handleLeave = async () => {
    if (!snapshot || !user) return;
    setBusy(true);
    try {
      await backend.leaveRoom(snapshot.room.id, user.id);
      notify('You left the room.', 'info');
      navigate('/games');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleReady = async () => {
    if (!snapshot || !user) return;
    const me = snapshot.members.find((m) => m.userId === user.id);
    if (!me || me.role !== 'player') return;
    try {
      await backend.toggleReady(snapshot.room.id, user.id, !me.isReady);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not update status.', 'error');
    }
  };

  const handleStartGame = async () => {
    if (!snapshot || !user) return;
    setBusy(true);
    try {
      await backend.startGame(snapshot.room.id, user.id);
      notify('Match launched!', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to start game.', 'error');
    } finally {
      setBusy(false);
    }
  };

  const openSettings = () => {
    if (!snapshot) return;
    setDraftTitle(snapshot.room.title);
    setDraftMaxPlayers(snapshot.room.maxPlayers);
    setDraftSpectators(snapshot.room.allowSpectators);
    setSettingsOpen(true);
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!snapshot || !user) return;
    try {
      await backend.updateRoomSettings({
        roomId: snapshot.room.id,
        userId: user.id,
        title: draftTitle,
        allowSpectators: draftSpectators,
        maxPlayers: draftMaxPlayers,
      });
      setSettingsOpen(false);
      notify('Room settings updated.', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Update failed.', 'error');
    }
  };

  const handleAddPreviewGuest = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!snapshot) return;
    try {
      await backend.addPreviewGuestPlayer(snapshot.room.id, customGuestName);
      setCustomGuestName('');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not add guest.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <span className="h-8 w-8 rounded-full border-2 border-white/15 border-t-electric-purple animate-spin" />
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-white/45">
            Connecting to room {code.toUpperCase()}...
          </p>
        </div>
      </div>
    );
  }

  if (notFound || !snapshot || !user) {
    return (
      <div className="min-h-screen bg-obsidian-950 flex items-center justify-center px-4">
        <div className="glass-panel rounded-3xl p-10 max-w-md w-full text-center space-y-5">
          <h1 className="font-display text-2xl font-bold text-white">Room Not Found</h1>
          <p className="text-sm text-white/55">
            Room <span className="font-mono text-white">{code.toUpperCase()}</span> does not exist
            or has already closed.
          </p>
          <button onClick={() => navigate('/games')} className="hs-btn-primary">
            <ArrowLeft className="h-4 w-4" />
            Back to Game Lobby
          </button>
        </div>
      </div>
    );
  }

  const { room, members, gameState, events } = snapshot;
  const meta = getGameBySlug(room.gameSlug);
  const players = members.filter((m) => m.role === 'player');
  const spectators = members.filter((m) => m.role === 'spectator');
  const myMember = members.find((m) => m.userId === user.id);
  const isHost = room.hostId === user.id;
  const isSpectator = myMember?.role === 'spectator';
  const connectedPlayersCount = players.filter((p) => p.isConnected).length;

  return (
    <div className="relative min-h-screen bg-obsidian-950 text-white pt-24 pb-20">
      <InteractiveBackground intensity="subtle" showLattice={false} />

      <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
        {/* Room Header */}
        <div className="glass-panel rounded-3xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => navigate('/games')}
                className="text-xs font-mono uppercase tracking-[0.14em] text-white/50 hover:text-white inline-flex items-center gap-1"
              >
                <ArrowLeft className="h-3.5 w-3.5" /> Lobby
              </button>
              <span className="text-white/20">/</span>
              <span className="font-mono text-xs text-electric-violet uppercase tracking-[0.14em]">
                {meta.name}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest border ${
                  room.status === 'playing'
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                }`}
              >
                {room.status}
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-white">{room.title}</h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => void handleCopyCode()}
              data-cursor="COPY"
              className="inline-flex items-center gap-2.5 rounded-full border border-electric-purple/45 bg-electric-purple/15 px-4 py-2 font-mono text-sm font-bold tracking-[0.22em] text-white hover:bg-electric-purple/25 transition-colors"
            >
              <span>{room.code}</span>
              {copied ? (
                <Check className="h-4 w-4 text-emerald-400" />
              ) : (
                <Copy className="h-4 w-4 text-white/70" />
              )}
            </button>

            {isHost && !isSpectator && (
              <button
                type="button"
                onClick={openSettings}
                className="hs-btn-secondary px-4 py-2 text-xs"
              >
                <Settings className="h-3.5 w-3.5" />
                Settings
              </button>
            )}

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleLeave()}
              className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/35 bg-rose-500/10 px-4 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20 transition-colors"
            >
              <LogOut className="h-3.5 w-3.5" />
              Leave
            </button>
          </div>
        </div>

        {/* Spectator Mode Banner */}
        {isSpectator && (
          <div className="rounded-2xl border border-sky-400/40 bg-sky-500/10 px-5 py-3.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <Eye className="h-5 w-5 text-sky-400 shrink-0" />
              <p className="text-xs sm:text-sm text-sky-100">
                <strong className="font-mono uppercase tracking-wider">Spectator Mode</strong> —
                Watching live in read-only mode. All gameplay actions are disabled.
              </p>
            </div>
          </div>
        )}

        {/* Main Workspace + Live Event Feed */}
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          {/* LEFT: WAITING LOBBY OR ACTIVE GAME */}
          <div className="lg:col-span-9">
            {room.status === 'playing' && gameState ? (
              room.gameSlug === 'tictactoe' ? (
                <TicTacToeGame
                  room={room}
                  state={gameState.state as TicTacToeState}
                  currentUserId={user.id}
                  isSpectator={isSpectator}
                />
              ) : room.gameSlug === 'ludo' ? (
                <LudoGame
                  room={room}
                  state={gameState.state as LudoState}
                  currentUserId={user.id}
                  isSpectator={isSpectator}
                />
              ) : (
                <TruthOrDareGame
                  room={room}
                  members={members}
                  state={gameState.state as TruthOrDareState}
                  currentUserId={user.id}
                  isSpectator={isSpectator}
                />
              )
            ) : (
              /* WAITING ROOM LOBBY */
              <div className="space-y-6">
                <div className="glass-panel rounded-3xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                      <h2 className="font-display text-2xl font-bold text-white flex items-center gap-2">
                        <Users className="h-5 w-5 text-electric-violet" />
                        Players ({players.length}/{room.maxPlayers})
                      </h2>
                      <p className="text-xs sm:text-sm text-white/55 mt-1">
                        Share room code <strong className="font-mono text-white">{room.code}</strong>{' '}
                        with friends. Minimum {meta.minPlayers} players required to start.
                      </p>
                    </div>

                    {!isSpectator && (
                      <div className="flex flex-wrap gap-2.5">
                        {!isHost && (
                          <button
                            type="button"
                            onClick={() => void handleToggleReady()}
                            className={
                              myMember?.isReady ? 'hs-btn-secondary' : 'hs-btn-primary'
                            }
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            {myMember?.isReady ? 'Ready ✓' : 'Mark Ready'}
                          </button>
                        )}
                        {isHost && (
                          <button
                            type="button"
                            disabled={busy || connectedPlayersCount < meta.minPlayers}
                            onClick={() => void handleStartGame()}
                            data-cursor="START"
                            className="hs-btn-primary px-8"
                          >
                            <Play className="h-4 w-4" />
                            Start {meta.name}
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Players Grid */}
                  <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {players.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3.5 flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className="h-9 w-9 rounded-full flex items-center justify-center text-xs font-bold text-white uppercase shrink-0"
                            style={{ backgroundColor: p.color?.startsWith('#') ? p.color : '#8b5cf6' }}
                          >
                            {p.displayName.slice(0, 2)}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <p className="text-sm font-semibold text-white truncate">
                                {p.displayName}
                              </p>
                              {p.userId === room.hostId && (
                                <Crown className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                              )}
                            </div>
                            <p className="text-[11px] font-mono text-white/50 flex items-center gap-1.5">
                              {!p.isConnected ? (
                                <>
                                  <WifiOff className="h-3 w-3 text-rose-400" />
                                  <span className="text-rose-300">Disconnected</span>
                                </>
                              ) : p.isReady || p.userId === room.hostId ? (
                                <span className="text-emerald-300">Ready</span>
                              ) : (
                                <span>Waiting...</span>
                              )}
                            </p>
                          </div>
                        </div>

                        {isHost && p.userId !== user.id && (
                          <button
                            type="button"
                            onClick={() => void backend.kickMember(room.id, user.id, p.userId)}
                            title="Remove player"
                            aria-label={`Remove ${p.displayName}`}
                            className="rounded-full p-1.5 text-white/35 hover:text-rose-400 hover:bg-rose-500/10 transition-colors"
                          >
                            <UserMinus className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* Preview Guest Helper (Local Preview Mode only) */}
                  {isHost && !backend.isSupabaseMode && players.length < room.maxPlayers && (
                    <form
                      onSubmit={(e) => void handleAddPreviewGuest(e)}
                      className="rounded-2xl border border-dashed border-sky-400/30 bg-sky-500/[0.04] p-4 flex flex-col sm:flex-row sm:items-center gap-3"
                    >
                      <div className="flex-1 text-xs text-sky-200/80">
                        <strong className="text-sky-200">Quick Single-Tab Testing:</strong> Add a
                        guest player (or open a second browser tab with code{' '}
                        <span className="font-mono font-bold text-white">{room.code}</span> for real
                        cross-tab multiplayer).
                      </div>
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          maxLength={18}
                          value={customGuestName}
                          onChange={(e) => setCustomGuestName(e.target.value)}
                          placeholder="Name (optional)"
                          className="hs-input py-2 px-3 text-xs w-36"
                        />
                        <button
                          type="submit"
                          className="hs-btn-secondary py-2 px-4 text-xs shrink-0"
                        >
                          <UserPlus className="h-3.5 w-3.5" />
                          Add Guest
                        </button>
                      </div>
                    </form>
                  )}
                </div>

                {/* Spectators Strip */}
                <div className="glass-panel rounded-2xl px-6 py-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-sm text-white/70">
                    <Eye className="h-4 w-4 text-sky-400" />
                    <span>
                      Spectators ({spectators.length}):{' '}
                      {spectators.length > 0
                        ? spectators.map((s) => s.displayName).join(', ')
                        : room.allowSpectators
                        ? 'None yet — open for live viewers'
                        : 'Disabled by host'}
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* RIGHT: LIVE EVENT TICKER */}
          <aside className="lg:col-span-3 glass-panel rounded-3xl p-5 space-y-4 lg:sticky lg:top-24">
            <div className="flex items-center justify-between">
              <h3 className="font-mono text-xs uppercase tracking-[0.2em] text-white/50 flex items-center gap-2">
                <Activity className="h-3.5 w-3.5 text-electric-violet" />
                Live Events
              </h3>
              <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
            </div>

            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {events.length === 0 ? (
                <p className="text-xs text-white/40 py-4 text-center">No events yet.</p>
              ) : (
                events.map((ev) => (
                  <div
                    key={ev.id}
                    className={`rounded-xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                      ev.eventType === 'tod_choice_revealed'
                        ? 'bg-electric-purple/15 border-electric-purple/40 text-white font-semibold'
                        : 'bg-white/[0.025] border-white/[0.06] text-white/70'
                    }`}
                  >
                    {ev.message}
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      </div>

      {/* Host Room Settings Modal */}
      <AnimatePresence>
        {settingsOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
            onClick={() => setSettingsOpen(false)}
          >
            <motion.form
              onSubmit={(e) => void handleSaveSettings(e)}
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel rounded-3xl p-6 sm:p-8 w-full max-w-md space-y-5"
            >
              <div className="flex items-center justify-between">
                <h2 className="font-display text-xl font-bold text-white">Room Settings</h2>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  className="text-white/50 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs text-white/70">Room Title</label>
                <input
                  type="text"
                  maxLength={40}
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  className="hs-input"
                />
              </div>

              {meta.maxPlayers > meta.minPlayers && (
                <div className="space-y-1.5">
                  <div className="flex justify-between text-xs">
                    <span className="text-white/70">Max Players</span>
                    <span className="font-mono text-electric-violet">{draftMaxPlayers}</span>
                  </div>
                  <input
                    type="range"
                    min={meta.minPlayers}
                    max={meta.maxPlayers}
                    value={draftMaxPlayers}
                    onChange={(e) => setDraftMaxPlayers(Number(e.target.value))}
                    className="w-full accent-electric-purple"
                  />
                </div>
              )}

              <label className="flex items-center justify-between rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 cursor-pointer">
                <span className="text-sm text-white">Allow Spectators</span>
                <input
                  type="checkbox"
                  checked={draftSpectators}
                  onChange={(e) => setDraftSpectators(e.target.checked)}
                  className="h-4 w-4 accent-electric-purple"
                />
              </label>

              <button type="submit" className="hs-btn-primary w-full py-3">
                Save Changes
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
