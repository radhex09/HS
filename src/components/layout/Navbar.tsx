import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { Eye, Gamepad2, Home, LogOut, Menu, Shield, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { BrandLogo } from '../ui/BrandLogo';
import { useToast } from '../ui/ToastContainer';

export const Navbar: React.FC = () => {
  const { user, signOut, isSupabaseMode } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const { notify } = useToast();
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 32);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const handleLogout = async () => {
    await signOut();
    notify('Signed out of HS CREATION.', 'info');
    navigate('/auth');
  };

  const navLinks = [
    { to: '/', label: 'Home', icon: Home, cursor: 'VIEW' },
    { to: '/games', label: 'Games', icon: Gamepad2, cursor: 'PLAY' },
    { to: '/spectator', label: 'Spectator', icon: Eye, cursor: 'OPEN' },
    ...(user?.role === 'admin'
      ? [{ to: '/admin', label: 'Admin', icon: Shield, cursor: 'ADMIN' }]
      : []),
  ];

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-all duration-300 ${
        scrolled
          ? 'bg-obsidian-950/75 backdrop-blur-xl border-b border-white/[0.08] py-3'
          : 'bg-transparent py-5'
      }`}
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
        <Link to="/" data-cursor="HOME" className="focus:outline-none">
          <BrandLogo size="sm" />
        </Link>

        {/* Desktop navigation */}
        <nav className="hidden md:flex items-center gap-1 rounded-full bg-white/[0.04] border border-white/[0.08] p-1.5 backdrop-blur-lg">
          {navLinks.map((link) => {
            const active =
              link.to === '/'
                ? location.pathname === '/'
                : location.pathname.startsWith(link.to);
            const Icon = link.icon;
            return (
              <Link
                key={link.to}
                to={link.to}
                data-cursor={link.cursor}
                className={`relative flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold uppercase tracking-[0.14em] transition-colors ${
                  active ? 'text-white' : 'text-white/60 hover:text-white'
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                    className="absolute inset-0 rounded-full bg-gradient-to-r from-electric-purple/40 to-electric-blue/35 border border-white/15"
                  />
                )}
                <Icon className="relative h-3.5 w-3.5" />
                <span className="relative">{link.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Right account controls */}
        <div className="hidden md:flex items-center gap-3">
          {!isSupabaseMode && (
            <span
              title="Running with browser-local cross-tab multiplayer sync. Add Supabase keys in .env for cloud sync."
              className="rounded-full border border-electric-blue/30 bg-electric-blue/10 px-3 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-sky-300"
            >
              Local Preview
            </span>
          )}
          {user && (
            <div className="flex items-center gap-2.5 rounded-full bg-white/[0.04] border border-white/10 pl-1.5 pr-3 py-1">
              <span
                className="flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold text-white uppercase shadow-inner"
                style={{ backgroundColor: user.avatarColor }}
              >
                {user.displayName.slice(0, 2)}
              </span>
              <span className="text-xs font-medium text-white/90 max-w-[110px] truncate">
                {user.displayName}
              </span>
              <button
                onClick={handleLogout}
                data-cursor="EXIT"
                title="Sign out"
                aria-label="Sign out"
                className="ml-1 rounded-full p-1 text-white/50 hover:text-rose-400 hover:bg-white/5 transition-colors"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Mobile drawer toggle */}
        <button
          onClick={() => setMobileOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className="md:hidden rounded-xl border border-white/[0.12] bg-white/[0.05] p-2.5 text-white/90 backdrop-blur-md"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden overflow-hidden border-b border-white/10 bg-obsidian-950/95 backdrop-blur-2xl"
          >
            <div className="px-4 py-5 flex flex-col gap-2">
              {navLinks.map((link) => {
                const active =
                  link.to === '/'
                    ? location.pathname === '/'
                    : location.pathname.startsWith(link.to);
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-electric-purple/25 to-electric-blue/20 text-white border border-white/15'
                        : 'text-white/70 hover:bg-white/[0.05] hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {link.label}
                  </Link>
                );
              })}

              {user && (
                <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between px-2">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="flex h-8 w-8 items-center justify-center rounded-full text-xs font-bold text-white uppercase"
                      style={{ backgroundColor: user.avatarColor }}
                    >
                      {user.displayName.slice(0, 2)}
                    </span>
                    <div>
                      <p className="text-sm font-semibold text-white">{user.displayName}</p>
                      <p className="text-[11px] font-mono text-white/45">
                        {isSupabaseMode ? 'Supabase Connected' : 'Local Preview Mode'}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-1.5 rounded-full border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs font-medium text-rose-300"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Logout
                  </button>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
};
