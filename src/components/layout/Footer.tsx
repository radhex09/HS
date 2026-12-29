import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, Database, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';

export const Footer: React.FC = () => {
  const { isSupabaseMode } = useAuth();

  return (
    <footer className="relative z-10 border-t border-white/[0.08] bg-obsidian-950/90 backdrop-blur-xl">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 sm:py-16">
        <div className="grid gap-10 md:grid-cols-12 items-start">
          <div className="md:col-span-5 space-y-5">
            <BrandLogo size="md" showTagline />
            <p className="max-w-md text-sm leading-relaxed text-white/55">
              A precision-engineered digital playground crafted with obsessive care for typography,
              tactile motion, and seamless real-time multiplayer sessions across every screen.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] px-3.5 py-1.5 text-xs font-mono text-white/65">
              {isSupabaseMode ? (
                <>
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                  <span>Supabase Cloud Sync Active</span>
                </>
              ) : (
                <>
                  <Database className="h-3.5 w-3.5 text-sky-400" />
                  <span>Local Preview Mode — Cross-Tab Realtime Ready</span>
                </>
              )}
            </div>
          </div>

          <div className="md:col-span-3 space-y-3">
            <h4 className="font-mono text-xs uppercase tracking-[0.2em] text-white/40">
              Platform
            </h4>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li>
                <Link to="/" className="hover:text-white transition-colors inline-flex items-center gap-1">
                  Home Experience <ArrowUpRight className="h-3.5 w-3.5 opacity-50" />
                </Link>
              </li>
              <li>
                <Link to="/games" className="hover:text-white transition-colors inline-flex items-center gap-1">
                  Game Lobby <ArrowUpRight className="h-3.5 w-3.5 opacity-50" />
                </Link>
              </li>
              <li>
                <Link to="/spectator" className="hover:text-white transition-colors inline-flex items-center gap-1">
                  Spectator Rooms <ArrowUpRight className="h-3.5 w-3.5 opacity-50" />
                </Link>
              </li>
            </ul>
          </div>

          <div className="md:col-span-4 space-y-3">
            <h4 className="font-mono text-xs uppercase tracking-[0.2em] text-white/40">
              Experiences
            </h4>
            <ul className="space-y-2.5 text-sm text-white/70">
              <li>Truth or Dare — 2 to 15 Player Roulette</li>
              <li>Ludo — Classic 4-Color Strategy</li>
              <li>Tic Tac Toe — Instant 2-Player Duel</li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-white/40">
          <p>© {new Date().getFullYear()} HS CREATION. Handcrafted with precision and passion.</p>
          <p className="font-mono tracking-wider uppercase">
            Built for Desktop • Tablet • Mobile
          </p>
        </div>
      </div>
    </footer>
  );
};
