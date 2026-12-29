import React, { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Eye, Lock, Radio, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getGameBySlug } from '../data/gamesCatalog';
import { backend } from '../lib/backend';
import type { RoomSummary } from '../types';
import { Footer } from '../components/layout/Footer';
import { InteractiveBackground } from '../components/ui/InteractiveBackground';
import { useToast } from '../components/ui/ToastContainer';

export const SpectatorPage: React.FC = () => {
  const { user } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [rooms, setRooms] = useState<RoomSummary[]>([]);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  const loadRooms = useCallback(async () => {
    try {
      const list = await backend.listRooms();
      setRooms(list);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    void loadRooms();
    return backend.subscribeLobby(() => {
      void loadRooms();
    });
  }, [loadRooms]);

  const watchByCode = async (targetCode: string) => {
    if (!user) return;
    setBusy(true);
    try {
      const room = await backend.joinRoom({
        user,
        code: targetCode,
        displayName: user.displayName,
        asSpectator: true,
      });
      notify(`Entered ${room.code} in read-only spectator mode.`, 'info');
      navigate(`/room/${room.code}`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to spectate room.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative min-h-screen bg-obsidian-950 text-white pt-28 flex flex-col">
      <InteractiveBackground intensity="subtle" showLattice={false} />

      <main className="relative z-10 flex-1 mx-auto max-w-6xl w-full px-4 sm:px-6 lg:px-8 pb-24 space-y-12">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <span className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.26em] text-sky-400">
              <Radio className="h-3.5 w-3.5 animate-pulse" />
              Live Spectator Lounge
            </span>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight">
              Watch live matches, <span className="accent-text">zero interference.</span>
            </h1>
            <p className="text-sm sm:text-base text-white/60 leading-relaxed">
              Enter any active room code below to follow board moves, player rosters, and Truth or
              Dare reveals in real time. Spectator sessions are strictly read-only.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void watchByCode(code);
            }}
            className="flex items-center gap-2 w-full md:w-auto"
          >
            <input
              type="text"
              required
              maxLength={8}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
              placeholder="ROOM CODE"
              className="hs-input font-mono tracking-[0.22em] uppercase w-full md:w-44 text-center"
            />
            <button disabled={busy} type="submit" className="hs-btn-primary shrink-0 px-5 py-3">
              <Eye className="h-4 w-4" />
              Watch
            </button>
          </form>
        </div>

        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {rooms.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 glass-panel rounded-3xl p-12 text-center space-y-4">
              <Eye className="h-8 w-8 text-white/35 mx-auto" />
              <h2 className="font-display text-xl font-semibold text-white">
                No live broadcasts right now
              </h2>
              <p className="text-sm text-white/55 max-w-md mx-auto">
                Head to the Game Lobby to host a match with spectator mode enabled.
              </p>
              <button onClick={() => navigate('/games')} className="hs-btn-secondary">
                Go to Game Lobby <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          ) : (
            rooms.map((room) => {
              const meta = getGameBySlug(room.gameSlug);
              return (
                <div
                  key={room.id}
                  className="glass-panel glass-panel-hover rounded-3xl overflow-hidden flex flex-col"
                >
                  <div className="relative h-36 bg-obsidian-900 overflow-hidden">
                    <img
                      src={meta.image}
                      alt={meta.name}
                      className="h-full w-full object-cover opacity-75"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-obsidian-950/40 to-transparent" />
                    <span className="absolute top-3 left-3 rounded-full bg-obsidian-950/80 border border-white/15 px-3 py-1 font-mono text-[11px] text-white tracking-widest">
                      {room.code}
                    </span>
                    <span className="absolute top-3 right-3 rounded-full bg-obsidian-950/80 border border-white/15 px-2.5 py-1 font-mono text-[10px] uppercase tracking-wider text-sky-300">
                      {room.status}
                    </span>
                  </div>

                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <h3 className="font-display text-lg font-bold text-white">{room.title}</h3>
                      <p className="text-xs text-white/50 mt-0.5">
                        {meta.name} • Host: {room.hostName}
                      </p>
                      <div className="flex items-center gap-4 mt-3 text-xs font-mono text-white/60">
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

                    {room.allowSpectators ? (
                      <button
                        onClick={() => void watchByCode(room.code)}
                        className="hs-btn-secondary w-full py-2.5 text-xs"
                      >
                        <Eye className="h-4 w-4" />
                        Enter Live View
                      </button>
                    ) : (
                      <div className="flex items-center justify-center gap-2 rounded-full border border-white/10 bg-white/[0.02] py-2.5 text-xs text-white/40">
                        <Lock className="h-3.5 w-3.5" />
                        Spectating Disabled
                      </div>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </main>

      <Footer />
    </div>
  );
};
