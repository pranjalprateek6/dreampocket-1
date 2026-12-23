import type { Config } from 'tailwindcss';

const token = (name: string) => `var(--${name})`;
const colours = [
  'ground', 'surface', 'raised', 'line', 'field-line', 'ink', 'muted', 'accent', 'accent-hover', 'on-accent', 'accent-ink', 'accent-bar',
  'coin', 'warn', 'danger', 'danger-solid', 'on-danger', 'tone', 'tone-ink',
];

/**
 * DreamPocket design tokens.
 * Colours live as CSS variables in src/styles/tokens.css, so both themes and all ten pocket
 * fields share one set of utility classes.
 */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: Object.fromEntries(colours.map((name) => [name, token(name)])),
      // Text sizes, named by use. The large ones grow with the window.
      fontSize: {
        caption: '13px',
        small: '14px',
        label: '15px',
        body: '17px',
        title: '21px',
        heading: '28px',
        figure: 'clamp(30px, 3.2vw, 40px)',
        page: 'clamp(44px, 6vw, 76px)',
        display: 'clamp(60px, 9vw, 128px)',
        hero: 'clamp(68px, 14.5vw, 212px)',
      },
      borderRadius: { control: '16px', thumb: '14px', sheet: '32px' },
      fontFamily: {
        sans: ['"Anek Latin Variable"', 'system-ui', 'sans-serif'],
      },
      screens: { xs: '420px' },
    },
  },
} satisfies Config;
