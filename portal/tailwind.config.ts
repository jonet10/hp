import type { Config } from 'tailwindcss'

const config: Config = {
  darkMode: ['class'],
  content: [
    './pages/**/*.{ts,tsx}',
    './components/**/*.{ts,tsx}',
    './app/**/*.{ts,tsx}',
    './src/**/*.{ts,tsx}',
  ],
  theme: {
    container: {
      center: true,
      padding: '1rem',
      screens: {
        '2xl': '1400px',
      },
    },
    extend: {
      colors: {
        // Bleu et rouge repris du logo officiel Haïti Première
        primary: {
          50: '#eef4ff',
          100: '#d9e6ff',
          200: '#b6cbff',
          300: '#86a8ff',
          400: '#4f7ef7',
          500: '#0B2E9E',
          600: '#08237F',
          700: '#061A5F',
          800: '#041240',
          900: '#020A24',
        },
        secondary: {
          50: '#fff1f0',
          100: '#ffd6d3',
          200: '#ffaaa5',
          300: '#ff7a73',
          400: '#f74a42',
          500: '#E1120C',
          600: '#BF0D08',
          700: '#960A06',
        },
        neutral: {
          50: '#f8fafc',
          100: '#f1f5f9',
          200: '#e2e8f0',
          900: '#0f172a',
        },
      },
      fontFamily: {
        sans: ['var(--font-inter)', 'system-ui', 'sans-serif'],
      },
      borderRadius: {
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 2px)',
        sm: 'calc(var(--radius) - 4px)',
      },
    },
  },
  plugins: [],
}

export default config
