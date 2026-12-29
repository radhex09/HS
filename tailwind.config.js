/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: '#040407',
          900: '#08080e',
          850: '#0d0d16',
          800: '#12121e',
          700: '#1a1a2a',
          600: '#252538',
        },
        electric: {
          purple: '#8b5cf6',
          violet: '#a855f7',
          indigo: '#6366f1',
          blue: '#3b82f6',
          cyan: '#38bdf8',
        },
      },
      fontFamily: {
        display: ['"Space Grotesk"', 'system-ui', 'sans-serif'],
        sans: ['"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
        mono: ['"JetBrains Mono"', 'ui-monospace', 'monospace'],
      },
      boxShadow: {
        'glow-purple': '0 0 40px -8px rgba(139, 92, 246, 0.45)',
        'glow-blue': '0 0 40px -8px rgba(59, 130, 246, 0.45)',
        'glow-dual': '0 0 60px -12px rgba(139, 92, 246, 0.35), 0 0 40px -12px rgba(59, 130, 246, 0.3)',
        glass: 'inset 0 1px 0 rgba(255,255,255,0.08), 0 24px 64px -24px rgba(0,0,0,0.85)',
      },
      animation: {
        'pulse-slow': 'pulse 4s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        float: 'float 6s ease-in-out infinite',
        shimmer: 'shimmer 2.8s linear infinite',
      },
      keyframes: {
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-12px)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
    },
  },
  plugins: [],
};
