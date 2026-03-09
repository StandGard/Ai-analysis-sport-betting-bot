/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        'neon-pink': '#FF007A',
        'neon-green': '#39FF14',
        'bs-black': '#000000',
        'bs-dark': '#0A0A0A',
        'bs-panel': '#0D0D0D',
        'bs-border': '#1A1A1A',
        'bs-dim': '#111111',
      },
      fontFamily: {
        'mono': ['JetBrains Mono', 'Fira Code', 'Cascadia Code', 'monospace'],
      },
      animation: {
        'pulse-pink': 'pulse-pink 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'scan-line': 'scan-line 3s linear infinite',
        'blink': 'blink 1s step-end infinite',
        'data-stream': 'data-stream 0.5s ease-in-out',
      },
      keyframes: {
        'pulse-pink': {
          '0%, 100%': { opacity: 1, boxShadow: '0 0 5px #FF007A, 0 0 10px #FF007A' },
          '50%': { opacity: 0.7, boxShadow: '0 0 20px #FF007A, 0 0 40px #FF007A' },
        },
        'scan-line': {
          '0%': { transform: 'translateY(-100%)' },
          '100%': { transform: 'translateY(100vh)' },
        },
        'blink': {
          '0%, 100%': { opacity: 1 },
          '50%': { opacity: 0 },
        },
        'data-stream': {
          '0%': { opacity: 0, transform: 'translateY(-4px)' },
          '100%': { opacity: 1, transform: 'translateY(0)' },
        }
      },
      boxShadow: {
        'neon-pink': '0 0 5px #FF007A, 0 0 10px #FF007A, 0 0 20px #FF007A',
        'neon-green': '0 0 5px #39FF14, 0 0 10px #39FF14, 0 0 20px #39FF14',
        'panel': 'inset 0 0 30px rgba(255, 0, 122, 0.05)',
      }
    },
  },
  plugins: [],
}
