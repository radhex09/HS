import React, { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowDown,
  ArrowRight,
  ChevronDown,
  Compass,
  Cpu,
  Eye,
  Gamepad2,
  Gauge,
  Layers,
  Lock,
  Palette,
  Play,
  Radio,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Users,
  Zap,
} from 'lucide-react';
import { GAMES_CATALOG } from '../data/gamesCatalog';
import { Footer } from '../components/layout/Footer';
import { InteractiveBackground } from '../components/ui/InteractiveBackground';
import { MagneticButton } from '../components/ui/MagneticButton';

gsap.registerPlugin(ScrollTrigger);

const DIFFERENCE_PILLARS = [
  {
    icon: Palette,
    number: '01',
    title: 'Obsessive Visual Restraint',
    desc: 'Every shadow, border thickness, spacing ratio, and color transition is tuned by hand so nothing feels noisy or accidental.',
  },
  {
    icon: Radio,
    number: '02',
    title: 'Synchronized Fair Play',
    desc: 'Turn order, dice rolls, and the 10-second Truth or Dare player selector are governed authoritatively so every screen always agrees.',
  },
  {
    icon: Gauge,
    number: '03',
    title: 'Fluid 60fps Choreography',
    desc: 'Scroll choreography, custom cursor physics, and tactile board states run smoothly while honoring reduced-motion preferences.',
  },
  {
    icon: Eye,
    number: '04',
    title: 'Built-In Spectator Culture',
    desc: 'Friends can watch live matches with zero interference — real-time moves, reveals, and events stream strictly read-only.',
  },
];

const HOW_TO_STEPS = [
  {
    step: '01',
    title: 'Sign In Securely',
    desc: 'Create your player profile or sign in to unlock private rooms, saved display names, and live game access.',
    icon: ShieldCheck,
  },
  {
    step: '02',
    title: 'Create or Join a Room',
    desc: 'Pick Truth or Dare, Ludo, or Tic Tac Toe. Host a new party to receive a unique 6-character code or enter a friend’s code.',
    icon: Compass,
  },
  {
    step: '03',
    title: 'Gather Players or Spectators',
    desc: 'Watch every player appear live with ready status badges. Invite up to 15 friends for Truth or Dare, or open spectator slots.',
    icon: Users,
  },
  {
    step: '04',
    title: 'Play in Real Time',
    desc: 'Launch the match and experience instant board sync, animated dice rolls, and synchronized 10-second roulette reveals.',
    icon: Play,
  },
];

const TECH_FEATURES = [
  { icon: Layers, title: 'React 19 + TypeScript', desc: 'Strongly typed component architecture built for speed and maintainability.' },
  { icon: Sparkles, title: 'GSAP & ScrollTrigger', desc: 'Timeline-driven reveals, pinned stages, parallax depth, and horizontal showcases.' },
  { icon: Zap, title: 'Framer Motion', desc: 'Spring-based tab transitions, modals, dice physics, and dramatic reveal overlays.' },
  { icon: Radio, title: 'Supabase Realtime', desc: 'PostgreSQL-backed multiplayer sync with live room events and presence tracking.' },
  { icon: Lock, title: 'Row Level Security', desc: 'Authoritative server rules protect game state and prevent unauthorized actions.' },
  { icon: Cpu, title: 'Server Randomization', desc: 'Fair player selection and dice outcomes computed centrally for consistent lobbies.' },
  { icon: Smartphone, title: 'Touch-First Layouts', desc: 'Responsive boards, adaptive grids, and mobile-safe navigation at every width.' },
  { icon: Eye, title: 'Read-Only Spectators', desc: 'Dedicated spectator views mirror live action without touching gameplay controls.' },
];

const FAQ_ITEMS = [
  {
    q: 'How many players can join a Truth or Dare room?',
    a: 'Every Truth or Dare party supports between 2 and 15 players simultaneously, plus unlimited read-only spectators when the host enables spectator mode.',
  },
  {
    q: 'How does the 10-second roulette guarantee fairness?',
    a: 'When the host presses Start Round, the server randomly chooses exactly one connected player and broadcasts a shared 10-second countdown timestamp. Every participant watches the names shuffle rapidly and stop on that exact same winner together.',
  },
  {
    q: 'Can spectators change game state or roll dice?',
    a: 'No. Spectators join in a strictly read-only role. They see the live board, players, and broadcast events, while all interactive controls are disabled and rejected by backend validation.',
  },
  {
    q: 'What happens if a player disconnects during a session?',
    a: 'Presence heartbeats automatically detect disconnected players and mark their status in the lobby. The Truth or Dare selector skips disconnected participants so rounds never stall.',
  },
  {
    q: 'Does HS CREATION work smoothly on mobile phones?',
    a: 'Yes. Expensive desktop-only cursor and magnetic canvas effects automatically step down on touch screens, while game boards, navigation, and modals scale cleanly with zero horizontal overflow.',
  },
];

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const rootRef = useRef<HTMLDivElement>(null);
  const horizontalWrapRef = useRef<HTMLDivElement>(null);
  const horizontalTrackRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLDivElement>(null);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced || !rootRef.current) return;

    const ctx = gsap.context(() => {
      // Scroll progress bar
      if (progressRef.current) {
        gsap.to(progressRef.current, {
          scaleX: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: rootRef.current,
            start: 'top top',
            end: 'bottom bottom',
            scrub: 0.2,
          },
        });
      }

      // Hero parallax visual
      gsap.to('.hero-parallax-img', {
        yPercent: 18,
        scale: 1.08,
        ease: 'none',
        scrollTrigger: {
          trigger: '.hero-section',
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });

      // Staggered text reveals
      gsap.utils.toArray<HTMLElement>('.reveal-up').forEach((el) => {
        gsap.from(el, {
          y: 42,
          opacity: 0,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 86%',
            once: true,
          },
        });
      });

      // Image mask reveal on Our Perfection visual
      gsap.fromTo(
        '.mask-reveal-box',
        { clipPath: 'inset(18% 12% 18% 12% round 28px)', scale: 1.08 },
        {
          clipPath: 'inset(0% 0% 0% 0% round 24px)',
          scale: 1,
          duration: 1.1,
          ease: 'power4.out',
          scrollTrigger: {
            trigger: '.mask-reveal-box',
            start: 'top 82%',
            once: true,
          },
        }
      );

      // Animated counters
      gsap.utils.toArray<HTMLElement>('.stat-counter').forEach((el) => {
        const targetVal = Number(el.dataset.target || '0');
        const suffix = el.dataset.suffix || '';
        const obj = { val: 0 };
        gsap.to(obj, {
          val: targetVal,
          duration: 1.5,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 88%',
            once: true,
          },
          onUpdate: () => {
            el.textContent = `${Math.round(obj.val)}${suffix}`;
          },
        });
      });

      // Staggered cards
      gsap.utils.toArray<HTMLElement>('.stagger-group').forEach((group) => {
        const items = group.querySelectorAll('.stagger-item');
        if (items.length === 0) return;
        gsap.from(items, {
          y: 34,
          opacity: 0,
          duration: 0.75,
          stagger: 0.1,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: group,
            start: 'top 82%',
            once: true,
          },
        });
      });

      // Desktop pinned horizontal scrolling gallery for Gaming Experiences
      const mm = gsap.matchMedia();
      mm.add('(min-width: 1024px)', () => {
        const wrap = horizontalWrapRef.current;
        const track = horizontalTrackRef.current;
        if (!wrap || !track) return;

        const getScrollDistance = () => Math.max(0, track.scrollWidth - wrap.clientWidth + 64);

        gsap.to(track, {
          x: () => -getScrollDistance(),
          ease: 'none',
          scrollTrigger: {
            trigger: wrap,
            start: 'top 10%',
            end: () => `+=${getScrollDistance() + 260}`,
            pin: true,
            scrub: 0.65,
            invalidateOnRefresh: true,
          },
        });
      });
    }, rootRef);

    return () => ctx.revert();
  }, []);

  return (
    <div ref={rootRef} className="relative bg-obsidian-950 text-white overflow-x-clip">
      <InteractiveBackground intensity="subtle" showLattice={false} />

      {/* Scroll Progress Indicator */}
      <div className="fixed top-0 inset-x-0 z-[70] h-[2px] bg-white/[0.04]">
        <div
          ref={progressRef}
          className="h-full origin-left bg-gradient-to-r from-electric-purple via-electric-indigo to-electric-cyan"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>

      {/* ===================================================================== */}
      {/* 1. HERO SECTION */}
      {/* ===================================================================== */}
      <section className="hero-section relative min-h-screen flex items-center pt-24 pb-16 overflow-hidden">
        <div className="absolute inset-0 z-0 overflow-hidden">
          <img
            src="/images/hero-visual.jpg"
            alt="HS CREATION sculptural obsidian monolith"
            className="hero-parallax-img h-full w-full object-cover object-center lg:object-right opacity-80"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-obsidian-950 via-obsidian-950/85 to-obsidian-950/25" />
          <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950 via-transparent to-obsidian-950/45" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 w-full">
          <motion.div
            initial={{ opacity: 0, y: 28 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-3xl space-y-7"
          >
            <p className="font-mono text-xs sm:text-sm uppercase tracking-[0.32em] text-electric-violet/90">
              HS CREATION • Studio Edition
            </p>

            <h1 className="font-display text-5xl sm:text-6xl lg:text-7xl xl:text-[5.2rem] font-bold tracking-[-0.03em] leading-[1.02] text-white">
              Perfection, Creativity &amp;{' '}
              <span className="accent-text">Interactive Play.</span>
            </h1>

            <p className="max-w-xl text-base sm:text-lg lg:text-xl text-white/65 leading-relaxed">
              An elevated multiplayer arena where timeless tabletop games meet razor-sharp visual
              craft, tactile animation, and instant real-time rooms.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-3">
              <MagneticButton
                onClick={() => navigate('/games')}
                cursorLabel="PLAY"
                className="px-9 py-4 text-sm sm:text-base uppercase tracking-[0.14em]"
              >
                <Gamepad2 className="h-5 w-5" />
                Play Now
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>

              <a
                href="#about"
                data-cursor="SCROLL"
                className="hs-btn-secondary py-4 px-7 text-sm"
              >
                Explore Craft
                <ArrowDown className="h-4 w-4" />
              </a>
            </div>
          </motion.div>
        </div>

        <div className="hidden sm:flex absolute bottom-8 left-1/2 -translate-x-1/2 z-10 flex-col items-center gap-2 text-white/35">
          <span className="font-mono text-[10px] uppercase tracking-[0.28em]">Scroll</span>
          <span className="h-8 w-px bg-gradient-to-b from-white/40 to-transparent" />
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 2. ABOUT HS CREATION */}
      {/* ===================================================================== */}
      <section id="about" className="relative z-10 py-24 sm:py-32 border-t border-white/[0.06]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-16 items-start">
            <div className="lg:col-span-4 reveal-up">
              <span className="font-mono text-xs uppercase tracking-[0.26em] text-electric-violet">
                01 / About HS Creation
              </span>
            </div>
            <div className="lg:col-span-8 space-y-6 reveal-up">
              <h2 className="font-display text-3xl sm:text-4xl lg:text-5xl font-semibold tracking-tight leading-[1.15] text-white">
                Designed like a gallery piece. Engineered like a{' '}
                <span className="accent-text">live game console.</span>
              </h2>
              <p className="text-base sm:text-lg text-white/62 leading-relaxed">
                HS CREATION began with a straightforward conviction: casual multiplayer games
                deserve the same care, visual dignity, and engineering rigor as flagship creative
                websites. No cluttered popups, no generic templates, and no broken mobile boards.
              </p>
              <p className="text-base text-white/50 leading-relaxed">
                From the responsive login spotlight to the exact deceleration curve of our
                10-second Truth or Dare roulette, every interaction is shaped by hand for comfort,
                clarity, and shared excitement.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 3. OUR PERFECTION + COUNTERS */}
      {/* ===================================================================== */}
      <section className="relative z-10 py-20 sm:py-28">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
            <div className="lg:col-span-7">
              <div className="mask-reveal-box overflow-hidden rounded-3xl border border-white/10 shadow-glow-dual">
                <img
                  src="/images/perfection-craft.jpg"
                  alt="Precision crafted dark optical engineering"
                  loading="lazy"
                  className="w-full aspect-[4/3] object-cover"
                />
              </div>
            </div>

            <div className="lg:col-span-5 space-y-8 reveal-up">
              <div>
                <span className="font-mono text-xs uppercase tracking-[0.26em] text-electric-cyan">
                  02 / Our Perfection
                </span>
                <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Precision down to every pixel and millisecond.
                </h2>
                <p className="mt-4 text-sm sm:text-base text-white/60 leading-relaxed">
                  We sweat the details most platforms overlook — balanced typography, crisp state
                  synchronization, accessible keyboard navigation, and reliable reconnect flows.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                {[
                  { target: 15, suffix: '', label: 'Max Party Players' },
                  { target: 10, suffix: 's', label: 'Roulette Spin Time' },
                  { target: 3, suffix: '', label: 'Signature Games' },
                  { target: 60, suffix: 'fps', label: 'Motion Target' },
                ].map((stat) => (
                  <div
                    key={stat.label}
                    className="glass-panel rounded-2xl p-5 space-y-1"
                  >
                    <div
                      className="stat-counter font-display text-3xl sm:text-4xl font-bold accent-text"
                      data-target={stat.target}
                      data-suffix={stat.suffix}
                    >
                      {stat.target}
                      {stat.suffix}
                    </div>
                    <p className="text-xs font-mono uppercase tracking-[0.14em] text-white/45">
                      {stat.label}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 4. WHAT MAKES US DIFFERENT */}
      {/* ===================================================================== */}
      <section className="relative z-10 py-24 sm:py-32 border-t border-white/[0.06]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl reveal-up mb-14">
            <span className="font-mono text-xs uppercase tracking-[0.26em] text-electric-violet">
              03 / What Makes Us Different
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
              Crafted differently from the first click.
            </h2>
          </div>

          <div className="stagger-group grid sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {DIFFERENCE_PILLARS.map((pillar) => {
              const Icon = pillar.icon;
              return (
                <div
                  key={pillar.number}
                  className="stagger-item glass-panel glass-panel-hover rounded-3xl p-7 flex flex-col justify-between min-h-[250px]"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-11 w-11 rounded-2xl bg-gradient-to-br from-electric-purple/25 to-electric-blue/20 border border-white/10 flex items-center justify-center">
                      <Icon className="h-5 w-5 text-electric-violet" />
                    </div>
                    <span className="font-mono text-xs text-white/30">{pillar.number}</span>
                  </div>
                  <div className="space-y-2.5 mt-8">
                    <h3 className="font-display text-xl font-semibold text-white">
                      {pillar.title}
                    </h3>
                    <p className="text-sm leading-relaxed text-white/55">{pillar.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 5. GAMING EXPERIENCES (Horizontal Scroll on Desktop) */}
      {/* ===================================================================== */}
      <section
        ref={horizontalWrapRef}
        className="relative z-10 py-24 lg:py-20 border-t border-white/[0.06] overflow-hidden"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.26em] text-electric-cyan">
              04 / Gaming Experiences
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
              Three worlds. One standard of craft.
            </h2>
          </div>
          <Link
            to="/games"
            data-cursor="OPEN"
            className="hs-btn-secondary self-start sm:self-auto"
          >
            Open Game Lobby
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div
          ref={horizontalTrackRef}
          className="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto lg:max-w-none flex flex-col lg:flex-row gap-7 lg:w-max"
        >
          {GAMES_CATALOG.map((game, idx) => (
            <div
              key={game.slug}
              data-cursor="PLAY"
              onClick={() => navigate(`/games?create=${game.slug}`)}
              className="group glass-panel glass-panel-hover cursor-pointer rounded-3xl overflow-hidden lg:w-[680px] xl:w-[740px] shrink-0 grid md:grid-cols-12"
            >
              <div className="md:col-span-6 relative overflow-hidden bg-obsidian-900">
                <img
                  src={game.image}
                  alt={game.name}
                  loading="lazy"
                  className="h-60 md:h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-obsidian-950/80 via-transparent to-transparent" />
                <span className="absolute top-4 left-4 rounded-full bg-obsidian-950/75 border border-white/15 px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-white/90 backdrop-blur-md">
                  0{idx + 1} • {game.minPlayers}–{game.maxPlayers} Players
                </span>
              </div>

              <div className="md:col-span-6 p-7 sm:p-8 flex flex-col justify-between gap-6">
                <div className="space-y-3">
                  <p className="font-mono text-xs uppercase tracking-[0.2em] text-electric-violet">
                    {game.tagline}
                  </p>
                  <h3 className="font-display text-2xl sm:text-3xl font-bold text-white">
                    {game.name}
                  </h3>
                  <p className="text-sm text-white/60 leading-relaxed">{game.description}</p>
                  <div className="flex flex-wrap gap-2 pt-2">
                    {game.features.map((feat) => (
                      <span
                        key={feat}
                        className="rounded-full bg-white/[0.04] border border-white/10 px-2.5 py-1 text-[11px] text-white/70"
                      >
                        {feat}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 text-sm font-semibold text-white group-hover:text-electric-violet transition-colors">
                  <span>Launch {game.name}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 6. HOW TO USE */}
      {/* ===================================================================== */}
      <section className="relative z-10 py-24 sm:py-32 border-t border-white/[0.06]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl reveal-up mb-14">
            <span className="font-mono text-xs uppercase tracking-[0.26em] text-electric-violet">
              05 / How To Use
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
              From arrival to match night in four simple steps.
            </h2>
          </div>

          <div className="stagger-group grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {HOW_TO_STEPS.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="stagger-item relative glass-panel rounded-3xl p-7 space-y-5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-display text-3xl font-bold text-white/15">
                      {item.step}
                    </span>
                    <div className="h-10 w-10 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-center">
                      <Icon className="h-5 w-5 text-electric-cyan" />
                    </div>
                  </div>
                  <h3 className="font-display text-lg font-semibold text-white">{item.title}</h3>
                  <p className="text-sm leading-relaxed text-white/55">{item.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 7. TECHNOLOGIES & FEATURES */}
      {/* ===================================================================== */}
      <section className="relative z-10 py-24 sm:py-28 border-t border-white/[0.06]">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto reveal-up mb-14">
            <span className="font-mono text-xs uppercase tracking-[0.26em] text-electric-cyan">
              06 / Technologies &amp; Features
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Modern engineering beneath a calm surface.
            </h2>
          </div>

          <div className="stagger-group grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {TECH_FEATURES.map((tech) => {
              const Icon = tech.icon;
              return (
                <div
                  key={tech.title}
                  className="stagger-item rounded-2xl border border-white/[0.08] bg-white/[0.02] p-5 hover:border-electric-purple/35 hover:bg-white/[0.04] transition-all duration-300"
                >
                  <Icon className="h-5 w-5 text-electric-violet mb-3.5" />
                  <h3 className="font-display text-base font-semibold text-white">{tech.title}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-white/55">{tech.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* 8. FAQ */}
      {/* ===================================================================== */}
      <section className="relative z-10 py-24 sm:py-32 border-t border-white/[0.06]">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="text-center reveal-up mb-12">
            <span className="font-mono text-xs uppercase tracking-[0.26em] text-electric-violet">
              07 / FAQ
            </span>
            <h2 className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
              Frequently asked questions.
            </h2>
          </div>

          <div className="space-y-3 reveal-up">
            {FAQ_ITEMS.map((item, idx) => {
              const open = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="glass-panel rounded-2xl overflow-hidden transition-colors"
                  style={{
                    borderColor: open ? 'rgba(139, 92, 246, 0.35)' : undefined,
                  }}
                >
                  <button
                    type="button"
                    aria-expanded={open}
                    onClick={() => setOpenFaq(open ? null : idx)}
                    className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left"
                  >
                    <span className="font-display text-base sm:text-lg font-medium text-white">
                      {item.q}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 text-electric-violet shrink-0 transition-transform duration-300 ${
                        open ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {open && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                        className="overflow-hidden"
                      >
                        <p className="px-6 pb-5 text-sm sm:text-base leading-relaxed text-white/60">
                          {item.a}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Final Call to Action */}
      <section className="relative z-10 py-20 sm:py-28">
        <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
          <div className="glass-panel rounded-[2rem] p-10 sm:p-16 text-center space-y-6 relative overflow-hidden">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 h-64 w-96 rounded-full bg-electric-purple/25 blur-3xl"
            />
            <h2 className="relative font-display text-3xl sm:text-5xl font-bold tracking-tight text-white">
              Ready to step into the <span className="accent-text">arena?</span>
            </h2>
            <p className="relative max-w-xl mx-auto text-sm sm:text-base text-white/60">
              Create a private room code in seconds, bring up to 15 friends together, and let HS
              CREATION handle the spectacle.
            </p>
            <div className="relative pt-2">
              <MagneticButton
                onClick={() => navigate('/games')}
                cursorLabel="PLAY"
                className="px-10 py-4 text-sm uppercase tracking-[0.16em]"
              >
                <Gamepad2 className="h-5 w-5" />
                Play Now
                <ArrowRight className="h-4 w-4" />
              </MagneticButton>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
};
