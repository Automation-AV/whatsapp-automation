import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/hooks/**/*.{js,ts,jsx,tsx,mdx}',
    './src/lib/**/*.{js,ts,jsx,tsx,mdx}',
  ],

  theme: {
    extend: {

      colors: {

        ava: {

          background: 'var(--ava-background)',

          surface: 'var(--ava-surface)',

          panel: 'var(--ava-panel)',

          panelHover: 'var(--ava-panel-hover)',

          border: 'var(--ava-border)',

          primary: 'var(--ava-primary)',

          primaryHover: 'var(--ava-primary-hover)',

          secondary: 'var(--ava-secondary)',

          accent: 'var(--ava-accent)',

          success: 'var(--ava-success)',

          warning: 'var(--ava-warning)',

          danger: 'var(--ava-danger)',

          text: 'var(--ava-text)',

          textSecondary: 'var(--ava-text-secondary)',

          textMuted: 'var(--ava-text-muted)',

        },

      },

    },
  },

  plugins: [
    require('tailwindcss-animate'),
  ],
}

export default config
