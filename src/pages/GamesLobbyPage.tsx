import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  DoorOpen,
  Eye,
  Gamepad2,
  Plus,
  RefreshCw,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GAMES_CATALOG, getGameBySlug } from '../data/gamesCatalog';
import { backend } from '../lib/backend';
import type { GameSlug, RoomSummary } from '../types';
import { Footer } from '../components/layout/Footer';
import { InteractiveBackground } from '../components/ui/InteractiveBackground';
import { MagneticButton } from '../components/ui/MagneticButton';
import { useToast } from '../components/ui/ToastContainer';

export const GamesLobbyPage: React.FC = () => {
  const { user, isSupabaseMode } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [loadingRooms, setLoadingRooms] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);

  // Create form state
  const [selectedGame, setSelectedGame] = useState<GameSlug>('truth-or-dare');
  const [roomTitle, setRoomTitle] = useState('');
  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [maxPlayers, setMaxPlayers] = useState(10);
  const [allowSpectators, setAllowSpectators] = useState(true);
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Join form state
  const [joinCode, setJoinCode] = useState('');
  const [joinName, setJoinName] = useState(user?.displayName ?? '');
  const [joinAsSpectator, setJoinAsSpectator] = useState(false);

  useEffect(() => {
    if (user?.displayName) {
      setDisplayName((d) => d || user.displayName);
      setJoinName((d) => d || user.displayName);
    }
  }, [user]);

  const loadRooms = useCallback(async () => {
    try {
      const list = await backend.listRooms();
      setRooms(list);
    } catch {
      // Quiet retry
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    void loadRooms();
    const unsub = backend.subscribeLobby(() => {
      void loadRooms();
    });
    return unsub;
  }, [loadRooms]);

  // Support deep links like /games?create=truth-or-dare
  useEffect(() => {
    const createSlug = searchParams.get('create') as GameSlug | null;
    if (createSlug && ['truth-or-dare', 'ludo', 'tictactoe'].includes(createSlug)) {
      const meta = getGameBySlug(createSlug);
      setSelectedGame(createSlug);
      setMaxPlayers(createSlug === 'truth-or-dare' ? 15 : meta.maxPlayers);
      setCreateOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const openCreateModal = (slug: GameSlug) => {
    const meta = getGameBySlug(slug);
    setSelectedGame(slug);
    setMaxPlayers(slug === 'truth-or-dare' ? 15 : meta.maxPlayers);
    setRoomTitle('');
    setFormError(null);
    setCreateOpen(true);
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setBusy(true);
    try {
      const room = await backend.createRoom({
        user,
        gameSlug: selectedGame,
        displayName,
        roomTitle,
        allowSpectators,
        maxPlayers,
      });
      notify(`Room ${room.code} created! Share the code to invite friends.`, 'success');
      setCreateOpen(false);
      navigate(`/room/${room.code}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to create room.');
    } finally {
      setBusy(false);
    }
  };

  const handleJoinRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setFormError(null);
    setBusy(true);
    try {
      const room = await backend.joinRoom({
        user,
        code: joinCode,
        displayName: joinName,
        asSpectator: joinAsSpectator,
      });
      notify(
        joinAsSpectator ? `Watching ${room.code} live.` : `Joined room ${room.code}!`,
        'success'
      );
      setJoinOpen(false);
      navigate(`/room/${room.code}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not join room.');
    } finally {
      setBusy(false);
    }
  };

  const quickJoin = async (room: RoomSummary, asSpectator: boolean) => {
    if (!user) return;
    try {
      await backend.joinRoom({
        user,
        code: room.code,
        displayName: user.displayName,
        asSpectator,
      });
      navigate(`/room/${room.code}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not enter room.', 'error');
    }
  };

  const selectedMeta = getGameBySlug(selectedGame);

  return (
    <div className="relative min-h-screen bg-obsidian-950 text-white pt-28 flex flex-col">
      <InteractiveBackground intensity="subtle" showLattice={false} />

      <main className="relative z-10 flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 pb-24 space-y-16">
        {/* Header & Primary Party Controls */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-8">
          <div className="space-y-4 max-w-2xl">
            <span className="font-mono text-xs uppercase tracking-[0.28em] text-electric-violet">
              Multiplayer Lobby
            </span>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight leading-[1.06]">
              Choose your <span className="accent-text">party arena.</span>
            </h1>
            <p className="text-sm sm:text-base text-white/60 leading-relaxed">
              Launch a fresh room with a unique 6-character code, join a friend’s match in seconds,
              or drop into a live spectator room with zero interference.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <MagneticButton
              onClick={() => openCreateModal('truth-or-dare')}
              cursorLabel="HOST"
            >
              <Plus className="h-4 w-4" />
              Create Party
            </MagneticButton>
            <MagneticButton
              variant="secondary"
              onClick={() => {
                setFormError(null);
                setJoinAsSpectator(false);
                setJoinOpen(true);
              }}
              cursorLabel="JOIN"
            >
              <DoorOpen className="h-4 w-4" />
              Join Party
            </MagneticButton>
            <MagneticButton
              variant="secondary"
              onClick={() => navigate('/spectator')}
              cursorLabel="WATCH"
            >
              <Eye className="h-4 w-4" />
              Spectator Room
            </MagneticButton>
          </div>
        </section>

        {/* Preview mode notice */}
        {!isSupabaseMode && (
          <div className="glass-panel rounded-2xl px-5 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-electric-blue/30">
            <div className="flex items-start gap-3">
              <Shield className="h-4 w-4 text-sky-400 shrink-0 mt-0.5" />
              <p className="text-xs sm:text-sm text-white/75 leading-relaxed">
                <strong className="text-white">Local Preview Mode active:</strong> Open a second
                browser tab at the same URL to test real-time multiplayer across tabs, or add
                preview guest players directly inside a room. Configure{' '}
                <code className="font-mono text-sky-300">.env</code> with Supabase keys for cloud
                sync across devices.
              </p>
            </div>
          </div>
        )}

        {/* Flagship Game Cards */}
        <section className="grid md:grid-cols-3 gap-6">
          {GAMES_CATALOG.map((game, i) => (
            <motion.article
              key={game.slug}
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: i * 0.08, ease: [0.22, 1, 0.36, 1] }}
              className="group glass-panel glass-panel-hover rounded-3xl overflow-hidden flex flex-col"
            >
              <div className="relative h-56 overflow-hidden bg-obsidian-900">
                <img
                  src={game.image}
                  alt={game.name}
                  className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/25 to-transparent" />
                <div className="absolute top-4 left-4 flex items-center gap-2">
                  <span className="rounded-full bg-obsidian-950/75 border border-white/15 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.12em] text-white/90 backdrop-blur-md">
                    {game.minPlayers}–{game.maxPlayers} Players
                  </span>
                </div>
                <div className="absolute bottom-4 left-5 right-5">
                  <p className="font-mono text-[10px] uppercase tracking-[0.22em] text-electric-violet">
                    {game.tagline}
                  </p>
                  <h2 className="font-display text-2xl font-bold text-white mt-0.5">{game.name}</h2>
                </div>
              </div>

              <div className="p-6 flex-1 flex flex-col justify-between gap-6">
                <div className="space-y-4">
                  <p className="text-sm leading-relaxed text-white/60">{game.description}</p>
                  <div className="flex flex-wrap gap-1.5">
                    {game.features.map((feat) => (
                      <span
                        key={feat}
                        className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-white/70"
                      >
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2">
                  <button
                    onClick={() => openCreateModal(game.slug)}
                    data-cursor="PLAY"
                    className="hs-btn-primary flex-1 py-3 text-xs uppercase tracking-[0.14em]"
                  >
                    <Gamepad2 className="h-4 w-4" />
                    Create Room
                  </button>
                  <button
                    onClick={() => {
                      setFormError(null);
                      setJoinAsSpectator(false);
                      setJoinOpen(true);
                    }}
                    data-cursor="JOIN"
                    className="hs-btn-secondary px-4 py-3 text-xs"
                  >
                    Join
                  </button>
                </div>
              </div>
            </motion.article>
          ))}
        </section>

        {/* Live Rooms Directory */}
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white">
                Active Rooms
              </h2>
              <p className="text-sm text-white/50 mt-1">
                Live player counts, room statuses, and open spectator seats.
              </p>
            </div>
            <button
              onClick={() => void loadRooms()}
              className="hs-btn-secondary px-4 py-2 text-xs"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
          </div>

          {loadingRooms ? (
            <div className="glass-panel rounded-3xl p-12 flex items-center justify-center">
              <span className="h-6 w-6 rounded-full border-2 border-white/20 border-t-electric-violet animate-spin" />
            </div>
          ) : rooms.length === 0 ? (
            <div className="glass-panel rounded-3xl p-12 text-center space-y-4">
              <div className="mx-auto h-14 w-14 rounded-2xl bg-white/[0.04] border border-white/10 flex items-center justify-center">
                <Users className="h-6 w-6 text-white/40" />
              </div>
              <h3 className="font-display text-xl font-semibold text-white">
                No active rooms yet
              </h3>
              <p className="text-sm text-white/55 max-w-md mx-auto">
                Be the first to host! Create a party room to generate a unique shareable code for
                your friends.
              </p>
              <button
                onClick={() => openCreateModal('truth-or-dare')}
                className="hs-btn-primary mt-2"
              >
                <Plus className="h-4 w-4" />
                Host First Party
              </button>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {rooms.map((room) => {
                const meta = getGameBySlug(room.gameSlug);
                const full = room.playerCount >= room.maxPlayers;
                return (
                  <div
                    key={room.id}
                    className="glass-panel glass-panel-hover rounded-2xl p-5 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-white/[0.05] border border-white/10 px-2.5 py-1 font-mono text-[11px] font-semibold tracking-[0.14em] text-electric-violet">
                          {room.code}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-[0.14em] ${
                            room.status === 'playing'
                              ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                              : room.status === 'waiting'
                              ? 'bg-sky-500/15 text-sky-300 border border-sky-500/30'
                              : 'bg-white/10 text-white/60 border border-white/15'
                          }`}
                        >
                          {room.status}
                        </span>
                      </div>

                      <div>
                        <h3 className="font-display text-lg font-semibold text-white truncate">
                          {room.title}
                        </h3>
                        <p className="text-xs text-white/50 mt-0.5">
                          {meta.name} • Hosted by {room.hostName}
                        </p>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono text-white/60">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-electric-violet" />
                          {room.playerCount}/{room.maxPlayers}
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <Eye className="h-3.5 w-3.5 text-sky-400" />
                          {room.spectatorCount} watching
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        disabled={full && room.gameSlug !== 'truth-or-dare'}
                        onClick={() => void quickJoin(room, false)}
                        className="hs-btn-primary flex-1 py-2.5 text-xs"
                      >
                        {full ? 'Full' : 'Join'}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                      {room.allowSpectators && (
                        <button
                          onClick={() => void quickJoin(room, true)}
                          className="hs-btn-secondary py-2.5 px-3.5 text-xs"
                          title="Watch as spectator"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Watch
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* CREATE PARTY MODAL */}
      <AnimatePresence>
        {createOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
            onClick={() => setCreateOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 18 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel w-full max-w-lg rounded-3xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-electric-violet">
                    Host Session
                  </span>
                  <h2 className="font-display text-2xl font-bold text-white mt-1">
                    Create a Party Room
                  </h2>
                </div>
                <button
                  onClick={() => setCreateOpen(false)}
                  aria-label="Close modal"
                  className="rounded-full p-2 text-white/50 hover:text-white hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleCreateRoom} className="space-y-4">
                {formError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                    {formError}
                  </div>
                )}

                <div className="space-y-2">
                  <label className="text-xs font-medium text-white/70">Select Game</label>
                  <div className="grid grid-cols-3 gap-2">
                    {GAMES_CATALOG.map((g) => (
                      <button
                        type="button"
                        key={g.slug}
                        onClick={() => {
                          setSelectedGame(g.slug);
                          setMaxPlayers(g.slug === 'truth-or-dare' ? 15 : g.maxPlayers);
                        }}
                        className={`rounded-xl px-2 py-2.5 text-xs font-semibold border transition-all ${
                          selectedGame === g.slug
                            ? 'bg-gradient-to-br from-electric-purple/35 to-electric-blue/30 border-electric-purple/60 text-white'
                            : 'bg-white/[0.03] border-white/10 text-white/60 hover:text-white'
                        }`}
                      >
                        {g.name}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="create-name" className="text-xs font-medium text-white/70">
                    Your Display Name
                  </label>
                  <input
                    id="create-name"
                    type="text"
                    required
                    maxLength={24}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. RADHE"
                    className="hs-input"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="create-title" className="text-xs font-medium text-white/70">
                    Room Name (optional)
                  </label>
                  <input
                    id="create-title"
                    type="text"
                    maxLength={40}
                    value={roomTitle}
                    onChange={(e) => setRoomTitle(e.target.value)}
                    placeholder={`e.g. Friday Night ${selectedMeta.name}`}
                    className="hs-input"
                  />
                </div>

                {selectedMeta.maxPlayers > selectedMeta.minPlayers && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs">
                      <span className="text-white/70">Maximum Players</span>
                      <span className="font-mono text-electric-violet font-semibold">
                        {maxPlayers} players
                      </span>
                    </div>
                    <input
                      type="range"
                      min={selectedMeta.minPlayers}
                      max={selectedMeta.maxPlayers}
                      value={maxPlayers}
                      onChange={(e) => setMaxPlayers(Number(e.target.value))}
                      className="w-full accent-electric-purple"
                    />
                  </div>
                )}

                <label className="flex items-center justify-between gap-4 rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 cursor-pointer">
                  <div>
                    <p className="text-sm font-medium text-white">Allow Spectators</p>
                    <p className="text-xs text-white/45">
                      Let guests watch live in read-only mode.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={allowSpectators}
                    onChange={(e) => setAllowSpectators(e.target.checked)}
                    className="h-4 w-4 rounded accent-electric-purple"
                  />
                </label>

                <button type="submit" disabled={busy} className="hs-btn-primary w-full py-3.5">
                  {busy ? 'Creating Room...' : `Create ${selectedMeta.name} Room`}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* JOIN PARTY MODAL */}
      <AnimatePresence>
        {joinOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[90] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
            onClick={() => setJoinOpen(false)}
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 18 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.94, y: 18 }}
              onClick={(e) => e.stopPropagation()}
              className="glass-panel w-full max-w-md rounded-3xl p-6 sm:p-8 space-y-6"
            >
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="font-mono text-[10px] uppercase tracking-[0.24em] text-electric-cyan">
                    Enter Code
                  </span>
                  <h2 className="font-display text-2xl font-bold text-white mt-1">
                    Join an Existing Room
                  </h2>
                </div>
                <button
                  onClick={() => setJoinOpen(false)}
                  aria-label="Close modal"
                  className="rounded-full p-2 text-white/50 hover:text-white hover:bg-white/10"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <form onSubmit={handleJoinRoom} className="space-y-4">
                {formError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
                    {formError}
                  </div>
                )}

                <div className="space-y-1.5">
                  <label htmlFor="join-code" className="text-xs font-medium text-white/70">
                    Room Code
                  </label>
                  <input
                    id="join-code"
                    type="text"
                    required
                    maxLength={8}
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                    placeholder="e.g. X7K9P2"
                    className="hs-input font-mono text-center text-lg tracking-[0.28em] uppercase"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="join-name" className="text-xs font-medium text-white/70">
                    Your Display Name
                  </label>
                  <input
                    id="join-name"
                    type="text"
                    required
                    maxLength={24}
                    value={joinName}
                    onChange={(e) => setJoinName(e.target.value)}
                    placeholder="Enter your name for the lobby"
                    className="hs-input"
                  />
                </div>

                <label className="flex items-center gap-3 rounded-xl bg-white/[0.03] border border-white/10 px-4 py-3 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={joinAsSpectator}
                    onChange={(e) => setJoinAsSpectator(e.target.checked)}
                    className="h-4 w-4 rounded accent-electric-blue"
                  />
                  <span className="text-xs text-white/75">
                    Join as Spectator (read-only live view)
                  </span>
                </label>

                <button type="submit" disabled={busy} className="hs-btn-primary w-full py-3.5">
                  {busy ? 'Joining...' : joinAsSpectator ? 'Enter Spectator View' : 'Join Party'}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <Footer />
    </div>
  );
};
