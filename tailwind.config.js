/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        empire: {
          bg: '#020506',
          'bg-secondary': '#0a0f12',
          'bg-tertiary': '#0e1419',
          'bg-card': 'rgba(14, 20, 25, 0.85)',
          'bg-glass': 'rgba(14, 20, 25, 0.6)',
          border: 'rgba(255, 255, 255, 0.06)',
          'border-green': 'rgba(34, 197, 94, 0.3)',
          'border-green-strong': 'rgba(34, 197, 94, 0.5)',
          green: '#22c55e',
          'green-bright': '#4ade80',
          'green-dim': '#16a34a',
          'green-glow': 'rgba(34, 197, 94, 0.4)',
          cyan: '#06b6d4',
          purple: '#a855f7',
          amber: '#f59e0b',
          red: '#ef4444',
          text: {
            DEFAULT: '#f5f7f6',
            secondary: '#a1aba8',
            dim: '#6b7573',
            muted: '#4d5654',
          },
        }
      },
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        mono: ['JetBrains Mono', 'monospace'],
      },
      animation: {
        'fade-in': 'fadeIn 0.4s ease forwards',
        'fade-in-scale': 'fadeInScale 0.4s ease forwards',
        'slide-in-right': 'slideInRight 0.3s ease forwards',
        'slide-in-left': 'slideInLeft 0.3s ease forwards',
        'pulse-glow': 'pulseGlow 2s infinite',
        'float': 'float 4s ease-in-out infinite',
        'crown-pulse': 'crownPulse 3s ease-in-out infinite',
        'orbit': 'orbit 60s linear infinite',
        'orbit-reverse': 'orbitReverse 80s linear infinite',
        'particle': 'particleFloat 4s ease-in-out infinite',
        'toast-in': 'toastIn 0.3s ease forwards',
        'toast-out': 'toastOut 0.3s ease forwards',
        'spin-slow': 'spin 3s linear infinite',
        'breathe': 'breathe 3s ease-in-out infinite',
      },
      keyframes: {
        fadeIn: {
          '0%': { opacity: '0', transform: 'translateY(8px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        fadeInScale: {
          '0%': { opacity: '0', transform: 'scale(0.95)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        slideInRight: {
          '0%': { opacity: '0', transform: 'translateX(20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        slideInLeft: {
          '0%': { opacity: '0', transform: 'translateX(-20px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        pulseGlow: {
          '0%, 100%': { boxShadow: '0 0 8px rgba(34,197,94,0.4)' },
          '50%': { boxShadow: '0 0 20px rgba(34,197,94,0.4), 0 0 40px rgba(34,197,94,0.15)' },
        },
        float: {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-6px)' },
        },
        crownPulse: {
          '0%, 100%': { filter: 'drop-shadow(0 0 15px rgba(34,197,94,0.5))' },
          '50%': { filter: 'drop-shadow(0 0 30px rgba(34,197,94,0.8)) drop-shadow(0 0 60px rgba(34,197,94,0.3))' },
        },
        orbit: {
          '0%': { transform: 'rotate(0deg)' },
          '100%': { transform: 'rotate(360deg)' },
        },
        orbitReverse: {
          '0%': { transform: 'rotate(360deg)' },
          '100%': { transform: 'rotate(0deg)' },
        },
        particleFloat: {
          '0%, 100%': { transform: 'translateY(0) scale(1)', opacity: '0.6' },
          '50%': { transform: 'translateY(-20px) scale(1.2)', opacity: '1' },
        },
        toastIn: {
          '0%': { transform: 'translateX(120%)', opacity: '0' },
          '100%': { transform: 'translateX(0)', opacity: '1' },
        },
        toastOut: {
          '0%': { transform: 'translateX(0)', opacity: '1' },
          '100%': { transform: 'translateX(120%)', opacity: '0' },
        },
        breathe: {
          '0%, 100%': { opacity: '0.4' },
          '50%': { opacity: '0.8' },
        },
      },
    },
  },
  plugins: [],
}