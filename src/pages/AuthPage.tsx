import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from '../components/ui/BrandLogo';
import { InteractiveBackground } from '../components/ui/InteractiveBackground';
import { MagneticButton } from '../components/ui/MagneticButton';
import { useToast } from '../components/ui/ToastContainer';

type AuthMode = 'login' | 'signup' | 'forgot';

function passwordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score, label: 'Weak', color: '#f43f5e' };
  if (score === 2) return { score, label: 'Fair', color: '#f59e0b' };
  if (score === 3) return { score, label: 'Strong', color: '#3b82f6' };
  return { score, label: 'Fortress', color: '#10b981' };
}

export const AuthPage: React.FC = () => {
  const { signIn, signUp, requestPasswordReset, isSupabaseMode } = useAuth();
  const { notify } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const strength = useMemo(() => passwordStrength(password), [password]);

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setInfoMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMsg(null);
    setSubmitting(true);

    try {
      if (mode === 'login') {
        await signIn(identifier, password, rememberMe);
        notify('Welcome back to HS CREATION.', 'success');
        navigate('/');
      } else if (mode === 'signup') {
        if (password !== confirmPassword) {
          throw new Error('Passwords do not match.');
        }
        await signUp(email, username, password);
        notify('Account created! Entering HS CREATION.', 'success');
        navigate('/');
      } else {
        const msg = await requestPasswordReset(email);
        setInfoMsg(msg);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-obsidian-950 flex items-center justify-center px-4 py-10 sm:py-14">
      <InteractiveBackground intensity="strong" showLattice />

      {/* Cinematic background hero glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 opacity-25 mix-blend-screen"
        style={{
          backgroundImage: 'url(/images/hero-visual.jpg)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
          filter: 'blur(36px) saturate(1.15)',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 bg-gradient-to-b from-obsidian-950/70 via-obsidian-950/80 to-obsidian-950"
      />

      <div className="relative z-10 w-full max-w-6xl mx-auto grid lg:grid-cols-12 gap-10 lg:gap-14 items-center">
        {/* Left brand showcase column */}
        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.85, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 space-y-7 text-center lg:text-left"
        >
          <div className="inline-flex justify-center lg:justify-start">
            <BrandLogo size="hero" showTagline />
          </div>

          <h1 className="font-display text-4xl sm:text-5xl xl:text-6xl font-bold tracking-tight leading-[1.06] text-white">
            Crafted for players who expect{' '}
            <span className="accent-text">perfection.</span>
          </h1>

          <p className="max-w-lg mx-auto lg:mx-0 text-base sm:text-lg text-white/60 leading-relaxed">
            Step inside an architectural multiplayer lounge where every move, spin, and reveal is
            synchronized in real time across desktop, tablet, and mobile.
          </p>

          <div className="flex flex-wrap items-center justify-center lg:justify-start gap-3 pt-1">
            {['Truth or Dare (2–15)', 'Ludo 4-Color', 'Tic Tac Toe', 'Spectator Rooms'].map(
              (item) => (
                <span
                  key={item}
                  className="rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-white/75 backdrop-blur-md"
                >
                  {item}
                </span>
              )
            )}
          </div>

          <div className="hidden lg:flex items-center gap-3 pt-4 text-xs text-white/45">
            <ShieldCheck className="h-4 w-4 text-electric-violet" />
            <span>
              {isSupabaseMode
                ? 'Protected by Supabase Authentication & Row Level Security.'
                : 'Local Preview Mode uses salted PBKDF2-SHA256 hashing — passwords are never stored in plain text.'}
            </span>
          </div>
        </motion.div>

        {/* Right glassmorphic authentication card */}
        <motion.div
          initial={{ opacity: 0, y: 30, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.85, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
          className="lg:col-span-6 w-full max-w-md mx-auto"
        >
          <div className="glass-panel relative rounded-3xl p-6 sm:p-9 overflow-hidden">
            {/* Subtle top electric light seam */}
            <div className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-electric-purple/75 to-transparent" />

            {/* Mode tabs */}
            <div className="grid grid-cols-2 gap-1.5 rounded-full bg-obsidian-900/90 p-1.5 border border-white/[0.08] mb-7">
              {(['login', 'signup'] as const).map((tab) => {
                const active = mode === tab || (mode === 'forgot' && tab === 'login');
                return (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => switchMode(tab)}
                    data-cursor="OPEN"
                    className={`relative rounded-full py-2.5 text-xs font-semibold uppercase tracking-[0.16em] transition-colors ${
                      active ? 'text-white' : 'text-white/50 hover:text-white/80'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="auth-tab-bg"
                        transition={{ type: 'spring', stiffness: 450, damping: 34 }}
                        className="absolute inset-0 rounded-full bg-gradient-to-r from-electric-purple/45 to-electric-blue/40 border border-white/15"
                      />
                    )}
                    <span className="relative">
                      {tab === 'login' ? 'Sign In' : 'Create Account'}
                    </span>
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.form
                key={mode}
                onSubmit={handleSubmit}
                initial={{ opacity: 0, x: mode === 'signup' ? 18 : -18 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: mode === 'signup' ? -18 : 18 }}
                transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
                className="space-y-4"
                noValidate
              >
                <div className="mb-5">
                  <h2 className="font-display text-2xl font-bold text-white">
                    {mode === 'login'
                      ? 'Welcome back'
                      : mode === 'signup'
                      ? 'Join the arena'
                      : 'Reset access'}
                  </h2>
                  <p className="mt-1 text-sm text-white/55">
                    {mode === 'login'
                      ? 'Enter your credentials to enter the lounge.'
                      : mode === 'signup'
                      ? 'Create your profile to host and join live parties.'
                      : 'Enter your registered email to receive recovery steps.'}
                  </p>
                </div>

                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-200"
                  >
                    {error}
                  </div>
                )}

                {infoMsg && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs font-medium text-emerald-200"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {mode === 'login' && (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="auth-identifier" className="text-xs font-medium text-white/70">
                        Email or Username
                      </label>
                      <div className="relative">
                        <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                        <input
                          id="auth-identifier"
                          type="text"
                          autoComplete="username"
                          required
                          value={identifier}
                          onChange={(e) => setIdentifier(e.target.value)}
                          placeholder="you@domain.com or gamer_tag"
                          className="hs-input pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="auth-password" className="text-xs font-medium text-white/70">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                        <input
                          id="auth-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="current-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="hs-input pl-10 pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1">
                      <label className="inline-flex items-center gap-2 text-xs text-white/60 select-none cursor-pointer">
                        <input
                          type="checkbox"
                          checked={rememberMe}
                          onChange={(e) => setRememberMe(e.target.checked)}
                          className="h-3.5 w-3.5 rounded border-white/20 bg-obsidian-900 text-electric-purple focus:ring-electric-purple/40"
                        />
                        Keep me signed in
                      </label>
                      <button
                        type="button"
                        onClick={() => switchMode('forgot')}
                        className="text-xs font-medium text-electric-violet hover:text-white transition-colors"
                      >
                        Forgot password?
                      </button>
                    </div>
                  </>
                )}

                {mode === 'signup' && (
                  <>
                    <div className="space-y-1.5">
                      <label htmlFor="signup-username" className="text-xs font-medium text-white/70">
                        Display Name / Username
                      </label>
                      <div className="relative">
                        <Sparkles className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                        <input
                          id="signup-username"
                          type="text"
                          autoComplete="nickname"
                          required
                          value={username}
                          onChange={(e) => setUsername(e.target.value)}
                          placeholder="e.g. RADHE"
                          className="hs-input pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="signup-email" className="text-xs font-medium text-white/70">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                        <input
                          id="signup-email"
                          type="email"
                          autoComplete="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="player@hscreat.io"
                          className="hs-input pl-10"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="signup-password" className="text-xs font-medium text-white/70">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                        <input
                          id="signup-password"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Minimum 8 characters"
                          className="hs-input pl-10 pr-11"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-white/40 hover:text-white transition-colors"
                        >
                          {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                      {password.length > 0 && (
                        <div className="pt-1 space-y-1">
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((lvl) => (
                              <span
                                key={lvl}
                                className="h-1 rounded-full transition-colors duration-300"
                                style={{
                                  backgroundColor:
                                    strength.score >= lvl ? strength.color : 'rgba(255,255,255,0.08)',
                                }}
                              />
                            ))}
                          </div>
                          <p className="text-[11px] font-mono text-white/50">
                            Strength: <span style={{ color: strength.color }}>{strength.label}</span>
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <label htmlFor="signup-confirm" className="text-xs font-medium text-white/70">
                        Confirm Password
                      </label>
                      <div className="relative">
                        <KeyRound className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                        <input
                          id="signup-confirm"
                          type={showPassword ? 'text' : 'password'}
                          autoComplete="new-password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="Re-enter password"
                          className="hs-input pl-10"
                        />
                      </div>
                    </div>
                  </>
                )}

                {mode === 'forgot' && (
                  <div className="space-y-1.5">
                    <label htmlFor="forgot-email" className="text-xs font-medium text-white/70">
                      Registered Email
                    </label>
                    <div className="relative">
                      <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-white/35" />
                      <input
                        id="forgot-email"
                        type="email"
                        autoComplete="email"
                        required
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="you@domain.com"
                        className="hs-input pl-10"
                      />
                    </div>
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className="text-xs text-white/55 hover:text-white transition-colors"
                      >
                        ← Back to Sign In
                      </button>
                    </div>
                  </div>
                )}

                <MagneticButton
                  type="submit"
                  disabled={submitting}
                  cursorLabel={mode === 'login' ? 'ENTER' : mode === 'signup' ? 'JOIN' : 'SEND'}
                  className="w-full mt-2 py-3.5"
                >
                  {submitting ? (
                    <span className="inline-flex items-center gap-2">
                      <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      Processing...
                    </span>
                  ) : (
                    <>
                      <span>
                        {mode === 'login'
                          ? 'Enter HS CREATION'
                          : mode === 'signup'
                          ? 'Create Account'
                          : 'Send Reset Instructions'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </MagneticButton>
              </motion.form>
            </AnimatePresence>

            <p className="mt-6 text-center text-[11px] font-mono text-white/40 uppercase tracking-[0.12em]">
              {isSupabaseMode ? 'Supabase Auth Active' : 'Local Encrypted Preview Mode'}
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
};
