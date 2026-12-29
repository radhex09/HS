import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ChevronDown,
  ChevronUp,
  Crown,
  Database,
  Eye,
  Flame,
  Gamepad2,
  LayoutDashboard,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getGameBySlug } from '../data/gamesCatalog';
import { backend } from '../lib/backend';
import type {
  AdminEventRecord,
  AdminGameRecord,
  AdminOverview,
  AdminPromptRecord,
  AdminRoomRecord,
  RoomStatus,
  UserProfile,
} from '../types';
import { Footer } from '../components/layout/Footer';
import { InteractiveBackground } from '../components/ui/InteractiveBackground';
import { useToast } from '../components/ui/ToastContainer';

type AdminTab = 'overview' | 'rooms' | 'users' | 'prompts' | 'games';

const TABS: { id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'rooms', label: 'Rooms', icon: Gamepad2 },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'prompts', label: 'Prompts', icon: Sparkles },
  { id: 'games', label: 'Games', icon: Shield },
];

export const AdminPage: React.FC = () => {
  const { user, isSupabaseMode } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [rooms, setRooms] = useState<AdminRoomRecord[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [prompts, setPrompts] = useState<AdminPromptRecord[]>([]);
  const [games, setGames] = useState<AdminGameRecord[]>([]);
  const [events, setEvents] = useState<AdminEventRecord[]>([]);

  // Filters / UI controls
  const [expandedRoomId, setExpandedRoomId] = useState<string | null>(null);
  const [userSearch, setUserSearch] = useState('');
  const [promptSearch, setPromptSearch] = useState('');
  const [promptFilter, setPromptFilter] = useState<'ALL' | 'TRUTH' | 'DARE'>('ALL');
  const [newPromptKind, setNewPromptKind] = useState<'TRUTH' | 'DARE'>('TRUTH');
  const [newPromptIntensity, setNewPromptIntensity] = useState<'friendly' | 'fun' | 'creative'>('fun');
  const [newPromptText, setNewPromptText] = useState('');
  const [submittingPrompt, setSubmittingPrompt] = useState(false);

  const loadAll = useCallback(async (quiet = false) => {
    if (!quiet) setLoading(true);
    else setRefreshing(true);
    try {
      const [ov, rm, us, pr, gm, ev] = await Promise.all([
        backend.adminGetOverview(),
        backend.adminListRooms(),
        backend.adminListUsers(),
        backend.adminListPrompts(),
        backend.adminListGames(),
        backend.adminListEvents(60),
      ]);
      setOverview(ov);
      setRooms(rm);
      setUsers(us);
      setPrompts(pr);
      setGames(gm);
      setEvents(ev);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to load admin data.', 'error');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [notify]);

  useEffect(() => {
    void loadAll();
    const unsub = backend.subscribeLobby(() => {
      void loadAll(true);
    });
    return unsub;
  }, [loadAll]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
    );
  }, [users, userSearch]);

  const filteredPrompts = useMemo(() => {
    const q = promptSearch.trim().toLowerCase();
    return prompts.filter((p) => {
      if (promptFilter !== 'ALL' && p.kind !== promptFilter) return false;
      if (!q) return true;
      return p.prompt.toLowerCase().includes(q) || p.intensity.toLowerCase().includes(q);
    });
  }, [prompts, promptFilter, promptSearch]);

  const handleCloseRoom = async (room: AdminRoomRecord) => {
    try {
      await backend.adminCloseRoom(room.id);
      notify(`Room ${room.code} closed.`, 'info');
      void loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not close room.', 'error');
    }
  };

  const handleRoomStatus = async (roomId: string, status: RoomStatus) => {
    try {
      await backend.adminUpdateRoomStatus(roomId, status);
      notify(`Room status set to ${status}.`, 'success');
      void loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to update status.', 'error');
    }
  };

  const handleKick = async (roomId: string, targetUserId: string, name: string) => {
    try {
      await backend.adminKickMember(roomId, targetUserId);
      notify(`Removed ${name} from room.`, 'info');
      void loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Could not remove member.', 'error');
    }
  };

  const handleToggleRole = async (target: UserProfile) => {
    if (!user) return;
    const nextRole = target.role === 'admin' ? 'user' : 'admin';
    try {
      await backend.adminSetUserRole(user.id, target.id, nextRole);
      notify(`${target.displayName} is now ${nextRole}.`, 'success');
      void loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Role update failed.', 'error');
    }
  };

  const handleToggleGame = async (game: AdminGameRecord) => {
    try {
      await backend.adminToggleGame(game.slug, !game.isActive);
      notify(`${game.name} ${!game.isActive ? 'enabled' : 'set to maintenance'}.`, 'success');
      void loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Game toggle failed.', 'error');
    }
  };

  const handleAddPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPromptText.trim()) return;
    setSubmittingPrompt(true);
    try {
      await backend.adminAddPrompt(newPromptKind, newPromptText, newPromptIntensity);
      setNewPromptText('');
      notify(`Added new ${newPromptKind} prompt.`, 'success');
      void loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to add prompt.', 'error');
    } finally {
      setSubmittingPrompt(false);
    }
  };

  const handleDeletePrompt = async (id: string) => {
    try {
      await backend.adminDeletePrompt(id);
      notify('Prompt removed.', 'info');
      void loadAll(true);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Failed to delete prompt.', 'error');
    }
  };

  return (
    <div className="relative min-h-screen bg-obsidian-950 text-white pt-28 flex flex-col">
      <InteractiveBackground intensity="subtle" showLattice={false} />

      <main className="relative z-10 flex-1 mx-auto max-w-7xl w-full px-4 sm:px-6 lg:px-8 pb-24 space-y-8">
        {/* Header */}
        <section className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.26em] text-electric-violet">
              <ShieldCheck className="h-4 w-4" />
              Command Center • Admin Access
            </span>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight">
              HS CREATION <span className="accent-text">Admin Panel</span>
            </h1>
            <p className="text-sm text-white/55">
              Signed in as <strong className="text-white">{user?.displayName}</strong> ({user?.email}) •{' '}
              {isSupabaseMode ? 'Supabase Live PostgreSQL' : 'Local Preview Mode'}
            </p>
          </div>

          <button
            type="button"
            onClick={() => void loadAll(true)}
            className="hs-btn-secondary self-start lg:self-auto px-4 py-2.5 text-xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </section>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                data-cursor="OPEN"
                className={`relative shrink-0 inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.14em] transition-colors border ${
                  active
                    ? 'text-white border-electric-purple/60'
                    : 'text-white/60 border-white/10 bg-white/[0.02] hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="admin-tab-bg"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-electric-purple/40 to-electric-blue/35"
                  />
                )}
                <Icon className="relative h-3.5 w-3.5" />
                <span className="relative">{t.label}</span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="glass-panel rounded-3xl p-16 flex items-center justify-center">
            <span className="h-7 w-7 rounded-full border-2 border-white/15 border-t-electric-violet animate-spin" />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {/* ============================================================= */}
            {/* OVERVIEW TAB */}
            {/* ============================================================= */}
            {tab === 'overview' && overview && (
              <motion.div
                key="overview"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-6"
              >
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {[
                    { label: 'Total Users', value: overview.totalUsers, sub: `${overview.totalAdmins} admin`, icon: Users, color: '#a855f7' },
                    { label: 'Active Rooms', value: overview.totalRooms, sub: `${overview.activePlayingRooms} playing • ${overview.waitingRooms} waiting`, icon: Gamepad2, color: '#38bdf8' },
                    { label: 'Live Presence', value: overview.livePlayers + overview.liveSpectators, sub: `${overview.livePlayers} players • ${overview.liveSpectators} spectators`, icon: Activity, color: '#10b981' },
                    { label: 'Prompt Bank', value: overview.totalPrompts, sub: `${overview.truthPrompts} truth • ${overview.darePrompts} dare`, icon: Sparkles, color: '#f59e0b' },
                  ].map((kpi) => {
                    const Icon = kpi.icon;
                    return (
                      <div key={kpi.label} className="glass-panel rounded-3xl p-5 sm:p-6 space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
                            {kpi.label}
                          </span>
                          <Icon className="h-4 w-4" style={{ color: kpi.color }} />
                        </div>
                        <p className="font-display text-3xl sm:text-4xl font-bold text-white">
                          {kpi.value}
                        </p>
                        <p className="text-[11px] font-mono text-white/50">{kpi.sub}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Global Activity Feed */}
                <div className="glass-panel rounded-3xl p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-xl font-bold text-white flex items-center gap-2">
                      <Activity className="h-4 w-4 text-electric-violet" />
                      Platform-Wide Event Stream
                    </h2>
                    <span className="font-mono text-xs text-white/45">
                      {overview.totalEvents} total events
                    </span>
                  </div>

                  {events.length === 0 ? (
                    <p className="text-sm text-white/45 py-8 text-center">
                      No room events logged yet.
                    </p>
                  ) : (
                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                      {events.slice(0, 25).map((ev) => (
                        <div
                          key={ev.id}
                          className="rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {ev.roomCode && (
                              <span className="shrink-0 rounded-md bg-electric-purple/15 border border-electric-purple/30 px-2 py-0.5 font-mono text-[10px] text-purple-200">
                                {ev.roomCode}
                              </span>
                            )}
                            <span className="text-white/85 truncate">{ev.message}</span>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-white/40">
                            {new Date(ev.createdAt).toLocaleTimeString()}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {/* ============================================================= */}
            {/* ROOMS CONTROL TAB */}
            {/* ============================================================= */}
            {tab === 'rooms' && (
              <motion.div
                key="rooms"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-4"
              >
                {rooms.length === 0 ? (
                  <div className="glass-panel rounded-3xl p-12 text-center text-sm text-white/50">
                    No active rooms right now.
                  </div>
                ) : (
                  rooms.map((room) => {
                    const meta = getGameBySlug(room.gameSlug);
                    const expanded = expandedRoomId === room.id;
                    return (
                      <div key={room.id} className="glass-panel rounded-3xl p-5 space-y-4">
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full bg-electric-purple/20 border border-electric-purple/40 px-3 py-0.5 font-mono text-xs font-bold tracking-[0.16em] text-purple-100">
                                {room.code}
                              </span>
                              <span className="font-mono text-xs text-white/55">{meta.name}</span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider border ${
                                  room.status === 'playing'
                                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                                    : room.status === 'waiting'
                                    ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                                    : 'bg-white/10 text-white/60 border-white/15'
                                }`}
                              >
                                {room.status}
                              </span>
                            </div>
                            <h3 className="font-display text-lg font-bold text-white">
                              {room.title}
                            </h3>
                            <p className="text-xs font-mono text-white/50">
                              Host: {room.hostName} • {room.playerCount}/{room.maxPlayers} players •{' '}
                              {room.spectatorCount} spectators
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              aria-label={`Change status for room ${room.code}`}
                              value={room.status}
                              onChange={(e) =>
                                void handleRoomStatus(room.id, e.target.value as RoomStatus)
                              }
                              className="rounded-full bg-obsidian-900 border border-white/15 px-3 py-2 text-xs text-white focus:outline-none focus:border-electric-purple"
                            >
                              <option value="waiting">waiting</option>
                              <option value="playing">playing</option>
                              <option value="finished">finished</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => navigate(`/room/${room.code}`)}
                              className="hs-btn-secondary px-3.5 py-2 text-xs"
                            >
                              <Eye className="h-3.5 w-3.5" />
                              Inspect
                            </button>

                            <button
                              type="button"
                              onClick={() => setExpandedRoomId(expanded ? null : room.id)}
                              className="hs-btn-secondary px-3.5 py-2 text-xs"
                            >
                              Members
                              {expanded ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleCloseRoom(room)}
                              className="inline-flex items-center gap-1.5 rounded-full border border-rose-500/40 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/20"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Close
                            </button>
                          </div>
                        </div>

                        {expanded && (
                          <div className="pt-3 border-t border-white/10 grid sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                            {room.members.map((m) => (
                              <div
                                key={m.id}
                                className="rounded-xl border border-white/10 bg-white/[0.025] px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                              >
                                <div className="min-w-0">
                                  <p className="font-semibold text-white truncate">{m.displayName}</p>
                                  <p className="font-mono text-[10px] text-white/45">
                                    {m.role} • {m.isConnected ? 'online' : 'offline'}
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => void handleKick(room.id, m.userId, m.displayName)}
                                  title="Kick from room"
                                  className="rounded-full p-1.5 text-white/40 hover:text-rose-400 hover:bg-rose-500/10"
                                >
                                  <UserMinus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </motion.div>
            )}

            {/* ============================================================= */}
            {/* USERS & ROLES TAB */}
            {/* ============================================================= */}
            {tab === 'users' && (
              <motion.div
                key="users"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-4"
              >
                <div className="relative max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search users by name, username, or email..."
                    className="hs-input pl-10"
                  />
                </div>

                <div className="glass-panel rounded-3xl overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-white/10 font-mono text-[11px] uppercase tracking-[0.16em] text-white/45">
                        <tr>
                          <th className="px-5 py-4">User</th>
                          <th className="px-5 py-4">Email</th>
                          <th className="px-5 py-4">Role</th>
                          <th className="px-5 py-4">Joined</th>
                          <th className="px-5 py-4 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06]">
                        {filteredUsers.map((u) => {
                          const isMe = u.id === user?.id;
                          return (
                            <tr key={u.id} className="hover:bg-white/[0.02] transition-colors">
                              <td className="px-5 py-4">
                                <div className="flex items-center gap-3">
                                  <span
                                    className="h-8 w-8 rounded-full flex items-center justify-center text-xs font-bold text-white uppercase shrink-0"
                                    style={{ backgroundColor: u.avatarColor }}
                                  >
                                    {u.displayName.slice(0, 2)}
                                  </span>
                                  <div>
                                    <p className="font-semibold text-white">{u.displayName}</p>
                                    <p className="font-mono text-[11px] text-white/45">@{u.username}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-4 text-xs font-mono text-white/70">{u.email}</td>
                              <td className="px-5 py-4">
                                <span
                                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-widest border ${
                                    u.role === 'admin'
                                      ? 'bg-electric-purple/20 text-purple-200 border-electric-purple/50'
                                      : 'bg-white/[0.04] text-white/60 border-white/10'
                                  }`}
                                >
                                  {u.role === 'admin' && <Crown className="h-3 w-3 text-amber-300" />}
                                  {u.role}
                                </span>
                              </td>
                              <td className="px-5 py-4 text-xs font-mono text-white/50">
                                {new Date(u.createdAt).toLocaleDateString()}
                              </td>
                              <td className="px-5 py-4 text-right">
                                <button
                                  type="button"
                                  disabled={isMe}
                                  onClick={() => void handleToggleRole(u)}
                                  className="hs-btn-secondary px-3.5 py-1.5 text-xs disabled:opacity-40"
                                >
                                  {u.role === 'admin' ? 'Demote' : 'Make Admin'}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </motion.div>
            )}

            {/* ============================================================= */}
            {/* TRUTH OR DARE PROMPTS TAB */}
            {/* ============================================================= */}
            {tab === 'prompts' && (
              <motion.div
                key="prompts"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-6"
              >
                {/* Add Prompt Form */}
                <form onSubmit={(e) => void handleAddPrompt(e)} className="glass-panel rounded-3xl p-6 space-y-4">
                  <h2 className="font-display text-lg font-bold text-white flex items-center gap-2">
                    <Plus className="h-4 w-4 text-electric-violet" />
                    Add Truth or Dare Prompt
                  </h2>
                  <div className="grid sm:grid-cols-12 gap-3">
                    <select
                      aria-label="Prompt kind"
                      value={newPromptKind}
                      onChange={(e) => setNewPromptKind(e.target.value as 'TRUTH' | 'DARE')}
                      className="hs-input sm:col-span-3"
                    >
                      <option value="TRUTH">TRUTH</option>
                      <option value="DARE">DARE</option>
                    </select>
                    <select
                      aria-label="Prompt intensity"
                      value={newPromptIntensity}
                      onChange={(e) =>
                        setNewPromptIntensity(e.target.value as 'friendly' | 'fun' | 'creative')
                      }
                      className="hs-input sm:col-span-3"
                    >
                      <option value="friendly">Friendly</option>
                      <option value="fun">Fun</option>
                      <option value="creative">Creative</option>
                    </select>
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={newPromptText}
                      onChange={(e) => setNewPromptText(e.target.value)}
                      placeholder="Write a clean, creative question or dare..."
                      className="hs-input sm:col-span-6"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={submittingPrompt}
                    className="hs-btn-primary px-6 py-2.5 text-xs"
                  >
                    <Plus className="h-4 w-4" />
                    {submittingPrompt ? 'Adding...' : 'Add Prompt'}
                  </button>
                </form>

                {/* Filter + Search */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    {(['ALL', 'TRUTH', 'DARE'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setPromptFilter(f)}
                        className={`rounded-full px-4 py-1.5 font-mono text-xs uppercase tracking-wider border transition-colors ${
                          promptFilter === f
                            ? 'bg-electric-purple/25 border-electric-purple/60 text-white'
                            : 'bg-white/[0.03] border-white/10 text-white/55 hover:text-white'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className="relative w-full sm:w-72">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                    <input
                      type="text"
                      value={promptSearch}
                      onChange={(e) => setPromptSearch(e.target.value)}
                      placeholder="Filter prompts..."
                      className="hs-input pl-10 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-3">
                  {filteredPrompts.map((p) => (
                    <div
                      key={p.id}
                      className="glass-panel rounded-2xl p-4 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider border ${
                              p.kind === 'DARE'
                                ? 'bg-fuchsia-500/15 border-fuchsia-400/40 text-fuchsia-200'
                                : 'bg-sky-500/15 border-sky-400/40 text-sky-200'
                            }`}
                          >
                            {p.kind === 'DARE' ? (
                              <Flame className="h-3 w-3" />
                            ) : (
                              <Sparkles className="h-3 w-3" />
                            )}
                            {p.kind}
                          </span>
                          <span className="font-mono text-[10px] uppercase text-white/40">
                            {p.intensity}
                          </span>
                        </div>
                        <p className="text-sm text-white/85 leading-relaxed">{p.prompt}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleDeletePrompt(p.id)}
                        aria-label="Delete prompt"
                        className="rounded-full p-2 text-white/35 hover:text-rose-400 hover:bg-rose-500/10 shrink-0"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </motion.div>
            )}

            {/* ============================================================= */}
            {/* GAMES & SYSTEM TAB */}
            {/* ============================================================= */}
            {tab === 'games' && (
              <motion.div
                key="games"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                className="space-y-6"
              >
                <div className="grid md:grid-cols-3 gap-5">
                  {games.map((g) => (
                    <div key={g.slug} className="glass-panel rounded-3xl p-6 space-y-5 flex flex-col justify-between">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-electric-violet">
                            {g.minPlayers}–{g.maxPlayers} Players
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider border ${
                              g.isActive
                                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                            }`}
                          >
                            {g.isActive ? 'Live' : 'Maintenance'}
                          </span>
                        </div>
                        <h3 className="font-display text-2xl font-bold text-white">{g.name}</h3>
                        <p className="text-xs text-white/55 leading-relaxed">{g.description}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => void handleToggleGame(g)}
                        className={g.isActive ? 'hs-btn-secondary w-full py-2.5 text-xs' : 'hs-btn-primary w-full py-2.5 text-xs'}
                      >
                        {g.isActive ? 'Set to Maintenance' : 'Enable Game'}
                      </button>
                    </div>
                  ))}
                </div>

                <div className="glass-panel rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start gap-3">
                    <Database className="h-5 w-5 text-electric-cyan shrink-0 mt-0.5" />
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">Backend Engine</h3>
                      <p className="text-xs text-white/55 mt-0.5">
                        {isSupabaseMode
                          ? 'Connected to Supabase PostgreSQL with RLS & Realtime sync.'
                          : 'Running in Local Preview Mode. Add VITE_SUPABASE_ANON_KEY to .env to connect live Supabase Cloud Sync.'}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-white/15 bg-white/[0.04] px-4 py-1.5 font-mono text-xs text-white/80 shrink-0">
                    {isSupabaseMode ? 'CLOUD LIVE' : 'LOCAL PREVIEW'}
                  </span>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      <Footer />
    </div>
  );
};
