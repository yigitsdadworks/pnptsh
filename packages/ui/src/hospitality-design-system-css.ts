/**
 * @panoptesh/ui — "Thermal Atelier" Editorial Minimalist Luxury Design System CSS Engine
 *
 * Dual-Surface Architectural Token System (Aman / Mews / Stripe / Linear):
 * - Warm Travertine Daylight (`:root`, `[data-theme="travertine"]` — default for ERP :4100, Staff PWA :4102, Guest SuperApp :4103)
 * - Dusk Charcoal (`[data-theme="dusk"]`, `[data-theme="obsidian"]` — Touch POS & KDS :4101)
 */

export const HOSPITALITY_DESIGN_SYSTEM_CSS = `
/* ==========================================================================
   1. THERMAL ATELIER DESIGN SYSTEM — SURFACE, TYPOGRAPHY & SEMANTIC TOKENS
   ========================================================================== */
:root,
[data-theme="travertine"] {
  /* 1. Warm Travertine Daylight Surface Hierarchy (Max 1 elevation layer) */
  --bg-canvas:         #F7F5F0;  /* Warm limestone / travertine page backdrop */
  --bg-surface:        #FFFFFF;  /* Crisp hospitality cards, ledger sheets, room timelines */
  --bg-subtle:         #EFECE5;  /* Table headers, well backgrounds, segmented tracks */
  --surface-1:         #FFFFFF;
  --surface-2:         #EFECE5;
  --surface-3:         #E6E0D5;
  --surface-overlay:   #FFFFFF;

  /* 2. Quiet Hairline Borders (1px solid, replacing nested boxes) */
  --border-hairline:   #E6E0D5;
  --border-subtle:     #DDD6C8;
  --border-default:    #E6E0D5;
  --border-strong:     #C9BFAE;
  --border-focus:      #1E4D45;
  --highlight-top:     none;

  /* 3. Whisper-Soft Editorial Elevation */
  --shadow-card:       0 1px 2px rgba(28, 26, 23, 0.04);
  --shadow-elevated:   0 14px 36px -10px rgba(28, 26, 23, 0.14), 0 0 0 1px #E6E0D5;
  --shadow-focus-ring: 0 0 0 2px #FFFFFF, 0 0 0 4px rgba(30, 77, 69, 0.35);

  /* 4. Warm Charcoal Ink Hierarchy */
  --text-primary:      #1C1A17;  /* Deep warm charcoal for headings & figures */
  --text-secondary:    #635D53;  /* Subtitles, metadata, table labels */
  --text-muted:        #91897D;  /* Helper hints, placeholders, inactive icons */
  --text-dim:          #A69E92;
  --text-inverse:      #FFFFFF;
  --tx-on-primary:     #FFFFFF;

  /* 5. Brand & Mineral Hospitality Accents */
  --accent-cypress:    #1E4D45;  /* Deep thermal cypress green for primary CTAs & active nav */
  --accent-bronze:     #9A6B3B;  /* Brushed bronze for VIP tiers, Devremülk deeds & executive cues */
  --accent-primary:    #1E4D45;
  --accent-primary-hv: #163C35;
  --accent-primary-hover: #163C35;
  --accent-primary-bg: rgba(30, 77, 69, 0.08);
  --accent-primary-bd: rgba(30, 77, 69, 0.22);
  --accent-glow:       none;

  --accent-cobalt:     #9A6B3B;
  --accent-cobalt-bg:  rgba(154, 107, 59, 0.10);

  /* 6. Soft Daylight Semantic Status Pills */
  --status-ready-bg:   #E6F0EC;
  --status-ready-text: #1B5E43;
  --status-ok:         #1B5E43;
  --status-ok-text:    #1B5E43;
  --status-ok-fg:      #1B5E43;
  --status-ok-bg:      #E6F0EC;

  --status-warm-bg:    #FBF3E4;
  --status-warm-text:  #8A5A19;
  --status-warn:       #8A5A19;
  --status-warn-text:  #8A5A19;
  --status-warn-fg:    #8A5A19;
  --status-warn-bg:    #FBF3E4;

  --status-alert-bg:   #FAEAE8;
  --status-alert-text: #9E332B;
  --status-danger:     #9E332B;
  --status-danger-bg:  #FAEAE8;
  --status-crit:       #9E332B;
  --status-crit-text:  #9E332B;
  --status-crit-fg:    #9E332B;
  --status-crit-bg:    #FAEAE8;

  --status-info:       #1E4D45;
  --status-info-text:  #1E4D45;
  --status-info-fg:    #1E4D45;
  --status-info-bg:    #E6F0EC;

  /* 7. Typography — Editorial Serif + Crisp Operational UI Sans + Strictly Scoped Mono */
  --font-serif:   'Newsreader', 'Georgia', 'Times New Roman', serif;
  --font-sans:    'Inter', -apple-system, BlinkMacSystemFont, 'SF Pro Text', sans-serif;
  --font-display: 'Newsreader', 'Georgia', 'Times New Roman', serif;
  --font-mono:    'JetBrains Mono', 'SF Mono', ui-monospace, monospace;

  /* Type Scale */
  --text-kpi:      clamp(1.375rem, 1.8vw, 1.75rem);
  --text-h1:       1.5rem;
  --text-h2:       1rem;
  --text-body:     0.875rem;
  --text-ui:       0.8125rem;
  --text-label:    0.75rem;
  --text-micro:    0.75rem;

  /* Spacing & Density Rhythm */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;

  /* Border Radii */
  --radius-sm:   6px;
  --radius-md:   10px;
  --radius-lg:   14px;
  --radius-xl:   16px;
  --radius-full: 9999px;

  /* Target Ergonomics */
  --touch-min:   44px;
  --erp-row-h:   42px;

  /* Legacy Variable Aliases Remapped Cleanly to Warm Travertine Daylight */
  --nv-canvas: var(--bg-canvas);
  --navy-950: var(--bg-canvas);
  --nv-bg: var(--bg-canvas);
  --navy-900: var(--bg-canvas);
  --nv-surface: var(--surface-1);
  --navy-850: var(--surface-1);
  --nv-raised: var(--surface-2);
  --navy-800: var(--surface-2);
  --nv-hover: var(--surface-3);
  --navy-750: var(--surface-3);
  --nv-selected: var(--surface-3);
  --navy-700: var(--surface-3);
  --nv-overlay: rgba(28, 26, 23, 0.42);

  --ln-subtle: var(--border-hairline);
  --ln-default: var(--border-subtle);
  --ln-strong: var(--border-strong);
  --ln-focus: var(--accent-cypress);

  --navy-700-btn: var(--surface-2);
  --navy-600: var(--accent-cypress);
  --navy-500: var(--accent-primary-hv);
  --navy-400: var(--accent-cypress);
  --navy-300: var(--accent-cypress);
  --navy-100: var(--text-primary);

  --tx-1: var(--text-primary);
  --tx-2: var(--text-secondary);
  --tx-3: var(--text-muted);
  --tx-4: var(--text-dim);

  --bg-obsidian: var(--bg-canvas);
  --bg-primary: var(--bg-canvas);
  --bg-elevated: var(--surface-2);
  --bg-glass: rgba(255, 255, 255, 0.94);
  --bg-card: var(--surface-1);
  --bg-card-hover: var(--surface-2);

  --accent-sky: var(--accent-cypress);
  --accent-sky-bright: var(--accent-cypress);
  --accent-indigo: var(--accent-cypress);
  --accent-indigo-bright: var(--accent-cypress);
  --accent-emerald: var(--status-ok);
  --accent-emerald-bright: var(--status-ok-text);
  --accent-teal: var(--accent-cypress);
  --accent-teal-bright: var(--accent-cypress);
  --accent-gold: var(--accent-bronze);
  --accent-gold-bright: var(--accent-bronze);
  --accent-rose: var(--status-danger);
  --accent-rose-bright: var(--status-crit-text);
  --accent-violet: var(--accent-bronze);
  --accent-violet-bright: var(--accent-bronze);

  --shadow-sm: var(--shadow-card);
  --shadow-md: var(--shadow-card);
  --shadow-lg: var(--shadow-elevated);
  --shadow-xl: var(--shadow-elevated);
  --shadow-glow-gold: none;
  --shadow-glow-teal: none;
  --shadow-glow-emerald: none;

  color-scheme: light;
}

/* Secondary Theme: Dusk Charcoal (Dimly Lit Restaurant POS & KDS Terminals :4101) */
[data-theme="dusk"],
[data-theme="obsidian"] {
  --bg-canvas:         #161513;  /* Warm matte obsidian, never cold blue */
  --bg-surface:        #1F1D1A;  /* Elevated tactile card */
  --bg-subtle:         #272420;  /* Recessed track / table header */
  --surface-1:         #1F1D1A;
  --surface-2:         #272420;
  --surface-3:         #312D28;
  --surface-overlay:   #1F1D1A;

  --border-hairline:   #2F2B25;
  --border-subtle:     #3A352E;
  --border-default:    #2F2B25;
  --border-strong:     #4D463D;
  --border-focus:      #5DA38E;
  --highlight-top:     none;

  --shadow-card:       0 1px 2px rgba(0, 0, 0, 0.28);
  --shadow-elevated:   0 14px 36px -10px rgba(0, 0, 0, 0.55), 0 0 0 1px #2F2B25;
  --shadow-focus-ring: 0 0 0 2px #161513, 0 0 0 4px rgba(93, 163, 142, 0.45);

  --text-primary:      #F3EFE7;
  --text-secondary:    #B4ACA0;
  --text-muted:        #847C70;
  --text-dim:          #6E675C;
  --text-inverse:      #161513;
  --tx-on-primary:     #161513;

  --accent-cypress:    #5DA38E;  /* Muted sage-jade */
  --accent-bronze:     #C4935E;
  --accent-primary:    #5DA38E;
  --accent-primary-hv: #4D8F7B;
  --accent-primary-hover: #4D8F7B;
  --accent-primary-bg: rgba(93, 163, 142, 0.14);
  --accent-primary-bd: rgba(93, 163, 142, 0.30);
  --accent-glow:       none;

  --accent-cobalt:     #C4935E;
  --accent-cobalt-bg:  rgba(196, 147, 94, 0.14);

  --status-ready-bg:   rgba(93, 163, 142, 0.14);
  --status-ready-text: #86C5B2;
  --status-ok:         #5DA38E;
  --status-ok-text:    #86C5B2;
  --status-ok-fg:      #86C5B2;
  --status-ok-bg:      rgba(93, 163, 142, 0.14);

  --status-warm-bg:    rgba(212, 161, 94, 0.14);
  --status-warm-text:  #E2B87D;
  --status-warn:       #D4A15E;
  --status-warn-text:  #E2B87D;
  --status-warn-fg:    #E2B87D;
  --status-warn-bg:    rgba(212, 161, 94, 0.14);

  --status-alert-bg:   rgba(212, 106, 98, 0.14);
  --status-alert-text: #E58C85;
  --status-danger:     #D46A62;
  --status-danger-bg:  rgba(212, 106, 98, 0.14);
  --status-crit:       #D46A62;
  --status-crit-text:  #E58C85;
  --status-crit-fg:    #E58C85;
  --status-crit-bg:    rgba(212, 106, 98, 0.14);

  --status-info:       #5DA38E;
  --status-info-text:  #86C5B2;
  --status-info-fg:    #86C5B2;
  --status-info-bg:    rgba(93, 163, 142, 0.14);

  --nv-canvas: var(--bg-canvas);
  --navy-950: var(--bg-canvas);
  --nv-bg: var(--bg-canvas);
  --navy-900: var(--bg-canvas);
  --nv-surface: var(--surface-1);
  --navy-850: var(--surface-1);
  --nv-raised: var(--surface-2);
  --navy-800: var(--surface-2);
  --nv-hover: var(--surface-3);
  --navy-750: var(--surface-3);
  --nv-selected: var(--surface-3);
  --navy-700: var(--surface-3);
  --nv-overlay: rgba(10, 9, 8, 0.72);

  --ln-subtle: var(--border-hairline);
  --ln-default: var(--border-subtle);
  --ln-strong: var(--border-strong);
  --ln-focus: var(--accent-primary);

  --navy-700-btn: var(--surface-2);
  --navy-600: var(--accent-primary);
  --navy-500: var(--accent-primary-hv);
  --navy-400: var(--accent-primary);
  --navy-300: var(--status-ok-text);
  --navy-100: var(--text-primary);

  --tx-1: var(--text-primary);
  --tx-2: var(--text-secondary);
  --tx-3: var(--text-muted);
  --tx-4: var(--text-dim);

  --bg-obsidian: var(--bg-canvas);
  --bg-primary: var(--bg-canvas);
  --bg-elevated: var(--surface-2);
  --bg-glass: rgba(31, 29, 26, 0.94);
  --bg-card: var(--surface-1);
  --bg-card-hover: var(--surface-2);

  color-scheme: dark;
}

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html, body {
  min-height: 100%;
  background-color: var(--bg-canvas);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 14px;
  line-height: 1.48;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  font-variant-numeric: tabular-nums;
  overflow-x: hidden;
}

a {
  color: var(--accent-primary);
  text-decoration: none;
  transition: color 0.15s ease, background-color 0.15s ease;
}

a:hover {
  color: var(--text-primary);
}

button {
  background-color: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  padding: 6px 12px;
  font-family: inherit;
  font-size: 13px;
  font-weight: 500;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

button:hover {
  background-color: var(--surface-3);
  border-color: var(--border-strong);
}

button:focus-visible,
a:focus-visible {
  outline: none;
  box-shadow: var(--shadow-focus-ring);
}

input, select, textarea {
  background-color: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  padding: 7px 10px;
  font-family: inherit;
  font-size: 13px;
}

input:focus, select:focus, textarea:focus {
  outline: none;
  border-color: var(--border-focus);
  box-shadow: var(--shadow-focus-ring);
}

table {
  border-collapse: collapse;
  width: 100%;
  font-variant-numeric: tabular-nums;
}

th {
  text-transform: none;
  letter-spacing: 0.01em;
  font-weight: 600;
  color: var(--text-secondary);
}

/* Custom Scrollbars */
::-webkit-scrollbar, .scrollbar-thin::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track, .scrollbar-thin::-webkit-scrollbar-track {
  background: var(--navy-950);
}
::-webkit-scrollbar-thumb, .scrollbar-thin::-webkit-scrollbar-thumb {
  background: var(--border-default);
  border-radius: 4px;
}
::-webkit-scrollbar-thumb:hover, .scrollbar-thin::-webkit-scrollbar-thumb:hover {
  background: var(--border-strong);
}

/* ==========================================================================
   2. COMPLETE UTILITY CLASS ENGINE (TAILWIND-COMPATIBLE)
   ========================================================================== */

/* Display & Layout */
.flex { display: flex; }
.inline-flex { display: inline-flex; }
.grid { display: grid; }
.block { display: block; }
.inline-block { display: inline-block; }
.hidden { display: none !important; }

.flex-row { flex-direction: row; }
.flex-col { flex-direction: column; }
.flex-wrap { flex-wrap: wrap; }
.flex-1 { flex: 1 1 0%; }
.shrink-0 { flex-shrink: 0; }

.items-center { align-items: center; }
.items-start { align-items: flex-start; }
.items-end { align-items: flex-end; }
.self-center { align-self: center; }

.justify-between { justify-content: space-between; }
.justify-center { justify-content: center; }
.justify-end { justify-content: flex-end; }

/* Grid Columns & Spans */
.grid-cols-1 { grid-template-columns: repeat(1, minmax(0, 1fr)); }
.grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
.grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
.grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
.grid-cols-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.grid-cols-6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
.grid-cols-12 { grid-template-columns: repeat(12, minmax(0, 1fr)); }

.col-span-1 { grid-column: span 1 / span 1; }
.col-span-2 { grid-column: span 2 / span 2; }
.col-span-3 { grid-column: span 3 / span 3; }
.col-span-4 { grid-column: span 4 / span 4; }

@media (min-width: 640px) {
  .sm\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sm\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
}

@media (min-width: 768px) {
  .md\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .md\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .md\\:grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .md\\:grid-cols-5 { grid-template-columns: repeat(5, minmax(0, 1fr)); }
  .md\\:grid-cols-6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .md\\:grid-cols-9 { grid-template-columns: repeat(9, minmax(0, 1fr)); }
}

@media (min-width: 1024px) {
  .lg\\:grid-cols-2 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .lg\\:grid-cols-3 { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .lg\\:grid-cols-4 { grid-template-columns: repeat(4, minmax(0, 1fr)); }
  .lg\\:grid-cols-6 { grid-template-columns: repeat(6, minmax(0, 1fr)); }
  .lg\\:grid-cols-7 { grid-template-columns: repeat(7, minmax(0, 1fr)); }
  .lg\\:grid-cols-9 { grid-template-columns: repeat(9, minmax(0, 1fr)); }
}

@media (min-width: 1280px) {
  .xl\\:inline { display: inline; }
}

/* Gap, Space, Padding & Margin */
.gap-1 { gap: 0.25rem; }
.gap-1\\.5 { gap: 0.375rem; }
.gap-2 { gap: 0.5rem; }
.gap-3 { gap: 0.75rem; }
.gap-4 { gap: 1rem; }
.gap-6 { gap: 1.5rem; }

.space-x-2 > * + * { margin-left: 0.5rem; }
.space-y-0\\.5 > * + * { margin-top: 0.125rem; }
.space-y-1 > * + * { margin-top: 0.25rem; }
.space-y-1\\.5 > * + * { margin-top: 0.375rem; }
.space-y-2 > * + * { margin-top: 0.5rem; }
.space-y-2\\.5 > * + * { margin-top: 0.625rem; }
.space-y-3 > * + * { margin-top: 0.75rem; }
.space-y-4 > * + * { margin-top: 1rem; }
.space-y-6 > * + * { margin-top: 1.5rem; }

.p-1 { padding: 0.25rem; }
.p-1\\.5 { padding: 0.375rem; }
.p-2 { padding: 0.5rem; }
.p-2\\.5 { padding: 0.625rem; }
.p-3 { padding: 0.75rem; }
.p-3\\.5 { padding: 0.875rem; }
.p-4 { padding: 1rem; }
.p-5 { padding: 1.25rem; }
.p-6 { padding: 1.5rem; }

.px-1 { padding-left: 0.25rem; padding-right: 0.25rem; }
.px-1\\.5 { padding-left: 0.375rem; padding-right: 0.375rem; }
.px-2 { padding-left: 0.5rem; padding-right: 0.5rem; }
.px-2\\.5 { padding-left: 0.625rem; padding-right: 0.625rem; }
.px-3 { padding-left: 0.75rem; padding-right: 0.75rem; }
.px-3\\.5 { padding-left: 0.875rem; padding-right: 0.875rem; }
.px-4 { padding-left: 1rem; padding-right: 1rem; }
.px-5 { padding-left: 1.25rem; padding-right: 1.25rem; }

.py-0\\.5 { padding-top: 0.125rem; padding-bottom: 0.125rem; }
.py-1 { padding-top: 0.25rem; padding-bottom: 0.25rem; }
.py-1\\.5 { padding-top: 0.375rem; padding-bottom: 0.375rem; }
.py-2 { padding-top: 0.5rem; padding-bottom: 0.5rem; }
.py-2\\.5 { padding-top: 0.625rem; padding-bottom: 0.625rem; }
.py-3 { padding-top: 0.75rem; padding-bottom: 0.75rem; }
.py-4 { padding-top: 1rem; padding-bottom: 1rem; }

.pt-1 { padding-top: 0.25rem; }
.pt-2 { padding-top: 0.5rem; }
.pt-4 { padding-top: 1rem; }
.pb-2 { padding-bottom: 0.5rem; }
.pb-3 { padding-bottom: 0.75rem; }
.pb-4 { padding-bottom: 1rem; }
.pl-6 { padding-left: 1.5rem; }

.m-0 { margin: 0; }
.mx-auto { margin-left: auto; margin-right: auto; }
.mx-6 { margin-left: 1.5rem; margin-right: 1.5rem; }
.my-2 { margin-top: 0.5rem; margin-bottom: 0.5rem; }
.my-3 { margin-top: 0.75rem; margin-bottom: 0.75rem; }
.my-4 { margin-top: 1rem; margin-bottom: 1rem; }
.my-6 { margin-top: 1.5rem; margin-bottom: 1.5rem; }

.mt-0\\.5 { margin-top: 0.125rem; }
.mt-1 { margin-top: 0.25rem; }
.mt-2 { margin-top: 0.5rem; }
.mt-3 { margin-top: 0.75rem; }
.mt-4 { margin-top: 1rem; }
.mt-6 { margin-top: 1.5rem; }

.mb-0\\.5 { margin-bottom: 0.125rem; }
.mb-1 { margin-bottom: 0.25rem; }
.mb-2 { margin-bottom: 0.5rem; }
.mb-3 { margin-bottom: 0.75rem; }
.mb-4 { margin-bottom: 1rem; }
.mb-5 { margin-bottom: 1.25rem; }
.mb-6 { margin-bottom: 1.5rem; }

.ml-2 { margin-left: 0.5rem; }
.mr-2 { margin-right: 0.5rem; }

/* Sizing & Overflow */
.w-2 { width: 0.5rem; }
.w-2\\.5 { width: 0.625rem; }
.w-3 { width: 0.75rem; }
.w-full { width: 100%; }
.w-\\[18\\%\\] { width: 18%; }
.w-\\[60\\%\\] { width: 60%; }
.w-\\[70\\%\\] { width: 70%; }
.w-\\[71\\%\\] { width: 71%; }
.w-\\[75\\%\\] { width: 75%; }
.w-\\[76\\%\\] { width: 76%; }
.w-\\[85\\%\\] { width: 85%; }
.w-\\[91\\%\\] { width: 91%; }

.h-2 { height: 0.5rem; }
.h-2\\.5 { height: 0.625rem; }
.h-3 { height: 0.75rem; }
.h-16 { height: 4rem; }
.h-full { height: 100%; }
.min-h-screen { min-height: 100vh; }
.max-w-xs { max-width: 20rem; }
.max-w-7xl { max-width: 80rem; }
.max-h-\\[680px\\] { max-height: 680px; }

.overflow-hidden { overflow: hidden; }
.overflow-x-auto { overflow-x: auto; }
.overflow-y-auto { overflow-y: auto; }

/* Typography & Bug #5 Fix: Disable Turkish Locale Dotted-İ Uppercase Corruption */
.text-\\[10px\\] { font-size: 10px; line-height: 1.35; }
.text-\\[11px\\] { font-size: 11px; line-height: 1.4; }
.text-xs { font-size: 0.75rem; line-height: 1rem; }
.text-sm { font-size: 0.875rem; line-height: 1.25rem; }
.text-base { font-size: 1rem; line-height: 1.5rem; }
.text-lg { font-size: 1.125rem; line-height: 1.75rem; }
.text-xl { font-size: 1.25rem; line-height: 1.75rem; }
.text-2xl { font-size: 1.5rem; line-height: 2rem; }

.font-sans { font-family: var(--font-sans); }
.font-mono { font-family: var(--font-mono); font-variant-numeric: tabular-nums; }
.font-medium { font-weight: 500; }
.font-semibold { font-weight: 600; }
.font-bold, .bold { font-weight: 600; }
.font-extrabold { font-weight: 600; }
.italic { font-style: italic; }
.line-through { text-decoration: line-through; }

/* Bug #5 Fix: Never apply CSS uppercase transforms so lang="tr" never corrupts English I -> İ */
.uppercase, .kpi-label, .field-label {
  text-transform: none;
  letter-spacing: 0.02em;
  font-weight: 600;
}

.tracking-tight { letter-spacing: -0.015em; }
.tracking-wide { letter-spacing: 0.02em; }
.tracking-wider { letter-spacing: 0.03em; }
.truncate { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.whitespace-nowrap { white-space: nowrap; }

.text-left { text-align: left; }
.text-center { text-align: center; }
.text-right { text-align: right; }

.list-disc { list-style-type: disc; }
.list-inside { list-style-position: inside; }
.select-none { user-select: none; }
.cursor-pointer { cursor: pointer; }
.cursor-not-allowed { cursor: not-allowed; }
.opacity-75 { opacity: 0.75; }

/* Borders, Strict 3-Tier Radius & Shadows */
.border { border: 1px solid var(--border-default); }
.border-2 { border: 1px solid var(--border-strong); }
.border-b { border-bottom: 1px solid var(--border-default); }
.border-t { border-top: 1px solid var(--border-default); }
.border-l-2 { border-left: 2px solid var(--border-default); }
.border-l-4 { border-left: 3px solid var(--border-default); }
.border-dashed { border-style: dashed; }

.divide-y > * + * { border-top: 1px solid var(--border-subtle); }
.divide-slate-800 > * + *,
.divide-slate-700\\/50 > * + *,
.divide-slate-700\\/60 > * + * {
  border-top-color: var(--border-subtle);
}

.rounded { border-radius: var(--radius-sm); }
.rounded-md { border-radius: var(--radius-md); }
.rounded-lg { border-radius: var(--radius-lg); }
.rounded-xl { border-radius: var(--radius-xl); }
.rounded-2xl { border-radius: var(--radius-xl); }
.rounded-full { border-radius: 4px; }

.shadow-sm { box-shadow: var(--shadow-sm); }
.shadow { box-shadow: var(--shadow-sm); }
.shadow-md { box-shadow: var(--shadow-md); }
.shadow-lg { box-shadow: var(--shadow-lg); }
.shadow-xl { box-shadow: var(--shadow-xl); }
.shadow-inner { box-shadow: inset 0 1px 2px 0 rgba(4, 9, 18, 0.45); }

.transition, .transition-all { transition: all 0.15s cubic-bezier(0.4, 0, 0.2, 1); }
.transition-colors { transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease; }

@keyframes panoptesh-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.6; }
}
@keyframes panoptesh-ping {
  75%, 100% { transform: scale(1.6); opacity: 0; }
}
.animate-pulse { animation: panoptesh-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
.animate-ping { animation: panoptesh-ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite; }

/* ==========================================================================
   5. COLOR PALETTE UTILITIES — RAINBOW NEUTRALIZER (90 / 8 / 2 NAVY BUDGET)
   ========================================================================== */

/* Deep Chrome & Canvas Surfaces -> Panoptesh Navy 950 / 850 / 800 */
.bg-slate-950,
.bg-slate-950\\/80,
.bg-slate-950\\/90 {
  background-color: var(--navy-950);
}

.bg-slate-900,
.bg-slate-900\\/60,
.bg-slate-900\\/70,
.bg-slate-900\\/80,
.bg-slate-900\\/95,
.bg-indigo-950,
.bg-indigo-950\\/20,
.bg-indigo-950\\/30,
.bg-indigo-950\\/40,
.bg-indigo-950\\/50,
.bg-indigo-950\\/60,
.bg-purple-950,
.bg-purple-950\\/20,
.bg-purple-950\\/30,
.bg-purple-950\\/40,
.bg-purple-950\\/50,
.bg-purple-950\\/60,
.bg-violet-950,
.bg-violet-950\\/20,
.bg-violet-950\\/30,
.bg-violet-950\\/40,
.bg-violet-950\\/50,
.bg-violet-950\\/60,
.bg-cyan-950,
.bg-cyan-950\\/20,
.bg-cyan-950\\/30,
.bg-cyan-950\\/40,
.bg-cyan-950\\/50,
.bg-cyan-950\\/60,
.bg-cyan-950\\/70,
.bg-cyan-950\\/80,
.bg-teal-950,
.bg-teal-950\\/20,
.bg-teal-950\\/30,
.bg-teal-950\\/40,
.bg-teal-950\\/50,
.bg-teal-950\\/60,
.bg-sky-950,
.bg-sky-950\\/20,
.bg-sky-950\\/30,
.bg-sky-950\\/40,
.bg-sky-950\\/50,
.bg-sky-950\\/60,
.bg-blue-950,
.bg-blue-950\\/70,
.bg-blue-950\\/80,
.bg-emerald-950,
.bg-emerald-950\\/20,
.bg-emerald-950\\/30,
.bg-emerald-950\\/40,
.bg-emerald-950\\/50,
.bg-emerald-950\\/60,
.bg-emerald-950\\/80,
.bg-amber-950,
.bg-amber-950\\/20,
.bg-amber-950\\/30,
.bg-amber-950\\/40,
.bg-amber-950\\/50,
.bg-amber-950\\/60,
.bg-amber-950\\/80 {
  background-color: var(--navy-850);
}

.bg-slate-800,
.bg-slate-800\\/20,
.bg-slate-800\\/30,
.bg-slate-800\\/40,
.bg-slate-800\\/50,
.bg-slate-800\\/60,
.bg-slate-800\\/80,
.bg-slate-800\\/90,
.bg-indigo-900,
.bg-indigo-900\\/20,
.bg-indigo-900\\/30,
.bg-indigo-900\\/40,
.bg-indigo-900\\/50,
.bg-indigo-900\\/60,
.bg-purple-900,
.bg-purple-900\\/20,
.bg-purple-900\\/30,
.bg-purple-900\\/40,
.bg-purple-900\\/50,
.bg-purple-900\\/60,
.bg-purple-800,
.bg-violet-900,
.bg-violet-900\\/20,
.bg-violet-900\\/30,
.bg-violet-900\\/40,
.bg-violet-900\\/50,
.bg-violet-900\\/60,
.bg-sky-900,
.bg-sky-900\\/20,
.bg-sky-900\\/30,
.bg-sky-900\\/40,
.bg-sky-900\\/50,
.bg-sky-900\\/60,
.bg-blue-900,
.bg-cyan-900,
.bg-cyan-900\\/20,
.bg-cyan-900\\/30,
.bg-cyan-900\\/40,
.bg-cyan-900\\/50,
.bg-cyan-900\\/60,
.bg-teal-900,
.bg-teal-900\\/20,
.bg-teal-900\\/30,
.bg-teal-900\\/40,
.bg-teal-900\\/50,
.bg-teal-900\\/60,
.bg-emerald-900,
.bg-emerald-900\\/20,
.bg-emerald-900\\/30,
.bg-emerald-900\\/40,
.bg-emerald-900\\/50,
.bg-emerald-900\\/60,
.bg-emerald-800,
.bg-amber-900,
.bg-amber-900\\/20,
.bg-amber-900\\/30,
.bg-amber-900\\/40,
.bg-amber-900\\/50,
.bg-amber-900\\/60,
.bg-amber-800 {
  background-color: var(--navy-800);
}

.bg-slate-700,
.bg-slate-600 {
  background-color: var(--navy-750);
}

/* Genuine Blocking Danger Alert Tints Retained at Desaturated Navy Alpha */
.bg-rose-950,
.bg-rose-950\\/20,
.bg-rose-950\\/40,
.bg-red-950,
.bg-red-950\\/40,
.bg-rose-950\\/70,
.bg-rose-950\\/80,
.bg-rose-900,
.bg-rose-900\\/60,
.bg-rose-800 {
  background-color: var(--status-crit-bg);
}

/* Solid CTA Button Utilities Unified to Panoptesh Brand Navy (#1F4E8C) */
.bg-indigo-700,
.bg-indigo-600,
.bg-indigo-500,
.bg-indigo-400,
.bg-purple-700,
.bg-purple-600,
.bg-purple-500,
.bg-purple-400,
.bg-violet-700,
.bg-violet-600,
.bg-violet-500,
.bg-sky-700,
.bg-sky-600,
.bg-sky-500,
.bg-sky-400,
.bg-blue-600,
.bg-blue-500,
.bg-teal-700,
.bg-teal-600,
.bg-teal-500,
.bg-teal-400,
.bg-emerald-700,
.bg-emerald-600,
.bg-emerald-500,
.bg-emerald-400,
.bg-amber-700,
.bg-amber-600,
.bg-amber-500,
.bg-amber-400,
.bg-gradient-to-r {
  background-color: var(--navy-600);
  background-image: none;
  border-color: var(--border-strong);
  color: #ffffff;
}

.bg-rose-700,
.bg-rose-600,
.bg-rose-500,
.bg-rose-400 {
  background-color: var(--status-crit);
  color: #ffffff;
}

/* Text Utilities — Decorative Hues Neutralized to Navy Typography; Semantic Variance Preserved */
.text-white,
.text-slate-100,
.text-slate-200,
.text-indigo-100,
.text-indigo-200,
.text-sky-200,
.text-blue-100,
.text-blue-200,
.text-cyan-100,
.text-cyan-200,
.text-teal-200,
.text-purple-200,
.text-violet-200,
.text-pink-200 {
  color: var(--text-primary);
}

.text-slate-300,
.text-indigo-300,
.text-indigo-400,
.text-sky-300,
.text-sky-400,
.text-blue,
.text-blue-300,
.text-blue-400,
.text-cyan-300,
.text-cyan-400,
.text-teal-300,
.text-teal-400,
.text-purple-300,
.text-purple-400,
.text-violet-300,
.text-violet-400,
.text-pink-300,
.text-pink-400 {
  color: var(--text-secondary);
}

.text-slate-400 {
  color: var(--text-muted);
}

.text-slate-500 {
  color: var(--text-dim);
}

.text-slate-900 {
  color: var(--text-primary);
}

/* Semantic Status & Variance Text (Strictly Desaturated for Navy Harmony) */
.text-emerald-100,
.text-emerald-200,
.text-emerald-300,
.text-emerald-300\\/80,
.text-emerald-400,
.text-emerald-500,
.text-green,
.text-success {
  color: var(--status-ok-text);
}

.text-amber-100,
.text-amber-200,
.text-amber-200\\/90,
.text-amber-300,
.text-amber-300\\/80,
.text-amber-400,
.text-yellow-300,
.text-yellow-400,
.text-orange-300,
.text-amber,
.text-warning {
  color: var(--status-warn-text);
}

.text-rose-100,
.text-rose-200,
.text-rose-300,
.text-rose-300\\/80,
.text-rose-400,
.text-red-300,
.text-red-400,
.text-red {
  color: var(--status-crit-text);
}

/* Borders — 100% Unified onto 1px solid #213B5E (--border-default) */
.border-slate-600,
.border-slate-700,
.border-slate-700\\/50,
.border-slate-700\\/60,
.border-slate-700\\/80,
.border-slate-800,
.border-slate-800\\/70,
.border-slate-800\\/80,
.border-indigo-500,
.border-indigo-500\\/50,
.border-indigo-600,
.border-indigo-700,
.border-indigo-700\\/50,
.border-indigo-700\\/60,
.border-indigo-800,
.border-indigo-800\\/50,
.border-indigo-800\\/70,
.border-indigo-900,
.border-indigo-900\\/40,
.border-indigo-900\\/50,
.border-indigo-900\\/60,
.border-indigo-950,
.border-indigo-950\\/80,
.border-purple-500,
.border-purple-600,
.border-purple-700,
.border-purple-700\\/50,
.border-purple-700\\/60,
.border-purple-800,
.border-purple-800\\/40,
.border-purple-800\\/60,
.border-purple-800\\/70,
.border-purple-800\\/80,
.border-purple-900,
.border-purple-900\\/40,
.border-violet-500,
.border-violet-600,
.border-violet-700,
.border-violet-800,
.border-violet-900,
.border-sky-500,
.border-sky-600,
.border-sky-600\\/60,
.border-sky-700,
.border-sky-700\\/50,
.border-sky-700\\/60,
.border-sky-800,
.border-sky-900,
.border-sky-900\\/40,
.border-blue-500,
.border-blue-600,
.border-blue-700,
.border-blue-800,
.border-blue-800\\/70,
.border-cyan-400,
.border-cyan-400\\/50,
.border-cyan-500,
.border-cyan-600,
.border-cyan-700,
.border-cyan-700\\/50,
.border-cyan-800,
.border-cyan-800\\/70,
.border-teal-500,
.border-teal-600,
.border-teal-700,
.border-teal-800,
.border-teal-800\\/70,
.border-teal-800\\/80,
.border-teal-900,
.border-teal-900\\/40,
.border-emerald-500,
.border-emerald-600,
.border-emerald-600\\/60,
.border-emerald-700,
.border-emerald-700\\/50,
.border-emerald-700\\/60,
.border-emerald-800,
.border-emerald-800\\/70,
.border-emerald-800\\/80,
.border-emerald-900,
.border-emerald-900\\/40,
.border-amber-500,
.border-amber-600,
.border-amber-600\\/50,
.border-amber-600\\/60,
.border-amber-700,
.border-amber-700\\/50,
.border-amber-700\\/60,
.border-amber-800,
.border-amber-800\\/70,
.border-amber-900,
.border-amber-900\\/40 {
  border-color: var(--border-default);
}

.border-rose-500,
.border-rose-600,
.border-rose-700,
.border-rose-700\\/50,
.border-rose-800,
.border-rose-800\\/70,
.border-red-800,
.border-red-800\\/60,
.border-rose-900,
.border-rose-900\\/40,
.border-rose-900\\/60 {
  border-color: rgba(194, 80, 80, 0.45);
}

/* Hover & Focus Utility States */
.hover\\:bg-slate-600:hover,
.hover\\:bg-slate-700:hover,
.hover\\:bg-slate-800:hover,
.hover\\:bg-slate-800\\/50:hover,
.hover\\:bg-slate-900:hover,
.hover\\:bg-slate-900\\/60:hover {
  background-color: var(--navy-750);
}

.hover\\:bg-indigo-500:hover,
.hover\\:bg-indigo-600:hover,
.hover\\:bg-sky-500:hover,
.hover\\:bg-sky-600:hover,
.hover\\:bg-blue-500:hover,
.hover\\:bg-emerald-500:hover,
.hover\\:bg-emerald-600:hover,
.hover\\:bg-emerald-700:hover,
.hover\\:bg-teal-500:hover,
.hover\\:bg-teal-600:hover,
.hover\\:bg-amber-500:hover,
.hover\\:bg-amber-600:hover,
.hover\\:bg-amber-700:hover,
.hover\\:bg-purple-500:hover,
.hover\\:bg-purple-600:hover,
.hover\\:bg-purple-700:hover {
  background-color: var(--navy-500);
}

.hover\\:bg-rose-500:hover,
.hover\\:bg-rose-600:hover,
.hover\\:bg-rose-700:hover {
  background-color: var(--status-crit);
}

.hover\\:text-white:hover,
.hover\\:text-slate-300:hover,
.hover\\:text-indigo-200:hover {
  color: #ffffff;
}
.hover\\:underline:hover { text-decoration: underline; }

.focus\\:outline-none:focus { outline: none; }
.focus\\:border-indigo-500:focus { border-color: var(--border-focus); }
.focus\\:ring-1:focus { box-shadow: 0 0 0 2px rgba(91, 139, 208, 0.35); }

/* ==========================================================================
   6. COMPONENT STYLES — COMMON BADGES, PILLS, BUTTONS & CARDS
   ========================================================================== */
.badge, .pill, .status-pill, .telemetry-pill, .meta-pill, .spec-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.4;
  background: var(--navy-800);
  color: var(--text-secondary);
  border: 1px solid var(--border-default);
  white-space: nowrap;
}

.badge-green, .tone-green, .pill.tone-green, .badge-verified, .badge-safe, .badge-balanced,
.status-checked-in, .status-completed, .status-ready, .status-open, .status-settled,
.status-home_resort, .status-deposited_rci, .condition-inspected, .condition-clean {
  background: var(--status-ok-bg);
  color: var(--status-ok-text);
  border-color: rgba(62, 156, 118, 0.35);
}

.badge-blue, .tone-blue, .pill.tone-blue, .badge-terminal, .badge-thermal,
.status-confirmed, .status-in_progress, .status-broadcasting, .status-unlocked, .status-parked {
  background: var(--status-info-bg);
  color: var(--status-info-text);
  border-color: rgba(91, 139, 208, 0.35);
}

.badge-amber, .tone-amber, .pill.tone-amber, .badge-warning, .badge-gold, .badge-effort,
.status-staged, .status-pending, .status-hold, .status-retrieving, .status-requested,
.condition-cleaning_in_progress, .condition-dirty {
  background: var(--status-warn-bg);
  color: var(--status-warn-text);
  border-color: rgba(194, 149, 58, 0.35);
}

.badge-red, .tone-red, .pill.tone-red, .badge-danger, .status-blocked, .status-failed, .status-error {
  background: var(--status-crit-bg);
  color: var(--status-crit-text);
  border-color: rgba(194, 80, 80, 0.4);
}

.badge-token, .badge-offline-queue, .badge-rooms-count, .badge-checks-count, .badge-tickets-count {
  background: var(--navy-800);
  color: var(--text-secondary);
  border-color: var(--border-default);
}

/* Interactive Buttons — Unified Institutional Primary CTA (#1F4E8C) */
.btn, .btn-submit, .execute-screen-action-btn, .submit-rpc-btn, .drawer-mutation-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 500;
  border: 1px solid var(--border-strong);
  background: var(--navy-800);
  color: var(--text-primary);
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
  cursor: pointer;
  user-select: none;
}

.btn:hover, .btn-submit:hover {
  background: var(--navy-750);
  border-color: var(--navy-400);
}

.btn-primary, .btn-submit, .execute-screen-action-btn, .submit-rpc-btn, .drawer-mutation-action-btn,
.btn-highlight, .btn-unlock-key, .btn-action-fire, .btn-book-slot, .btn-express-checkout,
.btn-action-fiscal, .btn-owner-action, .btn-sm-action, .btn-action {
  background: var(--navy-600);
  color: #ffffff;
  border: 1px solid var(--border-strong);
  font-weight: 600;
}

.btn-primary:hover, .btn-submit:hover, .execute-screen-action-btn:hover, .submit-rpc-btn:hover,
.btn-highlight:hover, .btn-unlock-key:hover, .btn-action-fire:hover, .btn-book-slot:hover,
.btn-express-checkout:hover, .btn-action-fiscal:hover, .btn-owner-action:hover,
.btn-sm-action:hover, .btn-action:hover {
  background: var(--navy-500);
  border-color: var(--navy-400);
  color: #ffffff;
}

.btn-primary:active, .btn-submit:active {
  background: var(--navy-700-btn);
}

.btn-secondary {
  background: var(--navy-800);
  color: var(--text-primary);
  border: 1px solid var(--border-strong);
}

.btn-secondary:hover {
  background: var(--navy-750);
  color: #ffffff;
}

.btn-danger, .btn-danger-outline, .btn-ack-interlock {
  background: var(--status-crit-bg);
  color: var(--status-crit-text);
  border: 1px solid rgba(194, 80, 80, 0.45);
}

.btn-danger:hover, .btn-danger-outline:hover, .btn-ack-interlock:hover {
  background: var(--status-crit);
  color: #ffffff;
}

.btn-sm {
  padding: 5px 10px;
  font-size: 11.5px;
}

/* ==========================================================================
   7. ELEKTRAWEB / AMADEUS PMS & ENTERPRISE ERP COMPONENT STYLES
   ========================================================================== */

.pms-screen, .exec-screen, .fin-screen, .rms-screen, .mice-screen, .hr-screen, .rpt-screen,
.tape-chart-container, .express-checkin-container, .folio-studio-container, .night-audit-container,
.god-view-container, .bi-copilot-container, .department-hub-container, .multi-vkn-container,
.bank-pos-logo-container, .elektra-cutover-container, .report-studio-container,
.rms-channel-container, .mice-beo-container, .hr-pdks-container, .med-ftr-clinic-container,
.kids-club-recreation-container, .retail-leasing-container, .cmms-utility-screen,
.industrial-laundry-screen, .security-anpr-screen, .policy-governance-screen, .dept-hub-container {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  max-width: 1600px;
  margin: 0 auto;
  width: 100%;
}

/* Screen Headers — Clean 1px Navy-Steel Border (No 4px Neon Left Stripes) */
.tape-chart-header, .checkin-header, .folio-header, .night-audit-header,
.god-view-header, .hub-header, .screen-header, .canonical-screen-header {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.title-row, .header-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.title-row h1, .header-main h1, .screen-title, .screen-header h1, .hub-header h1 {
  font-size: 17px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: -0.01em;
}

.subtitle, .sub-title {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 500;
}

/* WAN Lease & Statutory Badges */
.lease-badge, .kbs-pill, .gib-badge, .trial-balance-badge, .wan-banner {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 11.5px;
  font-weight: 500;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  color: var(--text-secondary);
}

.lease-normal, .gib-badge, .trial-balance-badge.badge-balanced, .wan-banner.banner-healthy {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  color: var(--text-secondary);
}

.lease-partitioned, .kbs-pill.status-staged, .wan-banner.banner-amber {
  background: var(--status-warn-bg);
  border: 1px solid rgba(194, 149, 58, 0.4);
  color: var(--status-warn-text);
}

.lease-icon, .kbs-indicator {
  color: var(--status-ok-text);
  font-size: 10px;
}

/* Bug #1 Fix: PMS-01 Tape Chart KPI & Filter Toolbar */
.tape-kpi-filter-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  margin-bottom: 12px;
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}

.tape-kpi-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.kpi-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 4px;
  font-size: 12px;
  color: var(--text-secondary);
}

.kpi-pill strong {
  color: var(--text-primary);
  font-weight: 600;
}

.tape-block-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.filter-pill {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  color: var(--text-secondary);
  padding: 5px 12px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 500;
  cursor: pointer;
}

.filter-pill.active, .filter-pill:hover {
  background: var(--navy-600);
  border-color: var(--navy-400);
  color: #ffffff;
}

/* Lock-Off Coupling DAG Sections & Panels */
.lockoff-dag-section, .tape-timeline-section, .room-rack-section,
.mrz-summary-card, .room-assignment-card, .waterfall-breakdown-section, .waterfall-section,
.audit-stages-section {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px 16px;
}

.lockoff-dag-section h3, .room-rack-section h3, .mrz-summary-card h3,
.room-assignment-card h3, .waterfall-breakdown-section h3, .audit-stages-section h3 {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  text-transform: none;
  letter-spacing: 0.02em;
  margin-bottom: 10px;
}

.lockoff-brackets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 12px;
}

.bracket-card, .lockoff-bracket-card {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.bracket-card:hover, .lockoff-bracket-card:hover {
  border-color: var(--border-strong);
}

.bracket-blocked {
  border-left: 3px solid var(--status-warn);
  background: var(--navy-800);
}

.bracket-open {
  border-left: 3px solid var(--status-ok);
  background: var(--navy-800);
}

.bracket-bracket {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--text-primary);
  font-size: 12px;
}

.bracket-left, .bracket-right {
  color: var(--navy-300);
  font-size: 14px;
}

.bracket-notes {
  color: var(--text-muted);
  font-size: 11.5px;
}

/* 2D Blokaj Tape Chart Timeline Table (ElektraWeb Calendar Style) */
.tape-timeline-table-wrapper {
  overflow-x: auto;
}

.tape-timeline-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  overflow: hidden;
  font-size: 12px;
}

.tape-timeline-table th,
.tape-timeline-table td {
  padding: 6px 10px;
  border-bottom: 1px solid var(--border-subtle);
  border-right: 1px solid var(--border-subtle);
  text-align: left;
  vertical-align: middle;
}

.tape-timeline-table thead th {
  background: var(--navy-950);
  color: var(--text-muted);
  font-weight: 600;
  font-size: 11px;
  text-transform: none;
  letter-spacing: 0.02em;
  position: sticky;
  top: 0;
  z-index: 2;
}

.tape-timeline-table th:first-child,
.tape-timeline-table td:first-child {
  position: sticky;
  left: 0;
  background: var(--navy-850);
  z-index: 1;
  font-weight: 600;
  border-right: 1px solid var(--border-default);
}

.tape-timeline-table tbody tr:hover td {
  background: var(--navy-750);
}

.unit-col-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.unit-code-label {
  color: var(--text-primary);
  font-family: var(--font-mono);
}

.unit-block-tag {
  font-size: 10.5px;
  color: var(--text-muted);
  background: var(--navy-950);
  border: 1px solid var(--border-subtle);
  padding: 1px 6px;
  border-radius: 4px;
}

.unit-type-sub {
  font-size: 11px;
  color: var(--text-secondary);
}

.unit-fo-hk-mini {
  font-size: 10.5px;
  color: var(--text-muted);
  font-family: var(--font-mono);
}

/* Crisp 4px-Radius Architectural Navy Reservation Bars */
.tape-res-bar {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 26px;
  height: auto;
  padding: 3px 10px;
  border-radius: 5px;
  font-size: 11.5px;
  line-height: 1.35;
  font-weight: 600;
  color: #ffffff;
  background: #2C534C;
  border: 1px solid rgba(28, 26, 23, 0.14);
  border-left: 3px solid #1E4D45;
  cursor: pointer;
  box-shadow: none;
  transform: none;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tape-res-bar:hover {
  background: #163C35;
  box-shadow: none;
  transform: none;
}

.tape-res-bar.status-checked-in {
  background: #1E4D45;
  border-color: rgba(28, 26, 23, 0.16);
  border-left: 3px solid #63B796;
  color: #ffffff;
}

.tape-res-bar.status-confirmed,
.tape-res-bar.status-b2b {
  background: #8B6135;
  border-color: rgba(28, 26, 23, 0.16);
  border-left: 3px solid #E5C08D;
  color: #ffffff;
}

.tape-res-bar.status-vip,
.tape-res-bar.status-devremulk {
  background: #5A4535;
  border-color: rgba(28, 26, 23, 0.16);
  border-left: 3px solid #D4A373;
  color: #ffffff;
}

.tape-res-bar.status-checked-out {
  background: #475569;
  border-color: rgba(28, 26, 23, 0.16);
  border-left: 3px solid #94A3B8;
  color: #ffffff;
}

.tape-bar-pill {
  display: inline-flex;
  align-items: center;
  padding: 1px 6px;
  border-radius: 9999px;
  background: rgba(255, 255, 255, 0.18);
  color: #ffffff;
  font-size: 10.5px;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
}

.tape-res-bar .res-resize-handle {
  background: rgba(255, 255, 255, 0.16);
  color: #ffffff;
  border: 1px solid rgba(255, 255, 255, 0.24);
  border-radius: 4px;
  padding: 1px 5px;
  font-size: 10px;
  line-height: 1.2;
  cursor: pointer;
  flex-shrink: 0;
}

.tape-res-bar .res-resize-handle:hover {
  background: rgba(255, 255, 255, 0.28);
}

.slot-avail-dot {
  display: none;
}

.tape-unassigned-ribbon {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
  padding: 10px 14px;
  margin-bottom: 12px;
  background: var(--status-warm-bg);
  border: 1px solid var(--border-subtle);
  border-left: 3px solid var(--accent-bronze);
  border-radius: var(--radius-md);
  color: var(--text-primary);
}

.tape-unassigned-chips {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
}

.tape-unassigned-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: var(--radius-full);
  background: var(--bg-surface);
  border: 1px solid var(--border-subtle);
  color: var(--text-primary);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}

.tape-unassigned-chip:hover {
  border-color: var(--accent-bronze);
  background: var(--bg-subtle);
}

/* ElektraWeb Room Rack Grid & Unit Cards — Clean 1px Navy Border (No Neon Top Stripes) */
.section-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.legend-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.room-rack-grid, .room-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 12px;
}

.unit-card, .room-cell {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  position: relative;
}

.unit-card:hover, .room-cell:hover {
  background: var(--navy-750);
  border-color: var(--border-strong);
}

.room-cell.cell-selected, .unit-card.cell-selected {
  background: var(--navy-700);
  border-color: var(--border-focus);
}

.unit-header, .room-cell-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.unit-code, .room-number {
  font-size: 15px;
  font-weight: 600;
  font-family: var(--font-mono);
  color: var(--text-primary);
}

.unit-block, .room-block {
  font-size: 10.5px;
  font-weight: 500;
  color: var(--text-muted);
  background: var(--navy-850);
  border: 1px solid var(--border-subtle);
  padding: 2px 6px;
  border-radius: 4px;
}

.unit-type-row, .room-type {
  font-size: 11.5px;
  color: var(--text-secondary);
  font-weight: 500;
}

.orthogonal-status-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: var(--navy-850);
  padding: 6px;
  border-radius: 4px;
  border: 1px solid var(--border-subtle);
}

.status-axis {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.axis-label {
  font-size: 10px;
  text-transform: none;
  color: var(--text-muted);
  font-weight: 600;
}

.axis-val {
  font-size: 11px;
  font-family: var(--font-mono);
  font-weight: 600;
  color: var(--text-primary);
}

.room-badge-container, .badge-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.orthogonal-badge {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 10.5px;
  font-family: var(--font-mono);
  font-weight: 600;
  width: 100%;
  text-align: center;
}

.checkin-ready-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--status-ok-text);
}

.lockoff-indicator, .lockoff-micro-tag {
  font-size: 10.5px;
  font-family: var(--font-mono);
  color: var(--text-secondary);
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  padding: 2px 6px;
  border-radius: 4px;
}

/* Express Check-In Console (PMS-03) */
.mrz-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}

.mrz-field, .room-spec, .room-state {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.field-label, .spec-label {
  font-size: 11px;
  text-transform: none;
  letter-spacing: 0.02em;
  color: var(--text-muted);
  font-weight: 600;
}

.field-value, .spec-val {
  font-size: 13px;
  color: var(--text-primary);
}

.assignment-details {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}

.bellboy-badge, .wristband-escrow-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 12px;
  border-radius: 6px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  margin-bottom: 8px;
  font-size: 12px;
}

.escrow-highlight {
  color: var(--status-ok-text);
  font-family: var(--font-mono);
  font-weight: 600;
}

.actions-button-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 10px;
}

/* N-Window Split Folio Studio (PMS-05 — 4-Column Multi-VKN Layout) */
.folio-windows-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(220px, 1fr));
  gap: 12px;
}

@media (max-width: 1100px) {
  .folio-windows-grid {
    grid-template-columns: repeat(2, minmax(220px, 1fr));
  }
}

@media (max-width: 640px) {
  .folio-windows-grid {
    grid-template-columns: 1fr;
  }
}

.folio-window-card {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease;
  font-variant-numeric: tabular-nums;
}

.folio-window-card:hover {
  background: var(--navy-750);
  border-color: var(--border-strong);
}

.folio-window-card.window-active {
  background: var(--navy-750);
  border-color: var(--border-focus);
  box-shadow: inset 0 2px 0 0 var(--navy-600);
}

.window-card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
  position: relative;
}

.window-card-header h4 {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.window-badge {
  background: var(--navy-850);
  color: var(--text-secondary);
  border: 1px solid var(--border-default);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 4px;
  flex-shrink: 0;
}

.vkn-header-box {
  background: var(--navy-850);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.vkn-label {
  font-size: 10.5px;
  color: var(--text-muted);
  text-transform: none;
  font-weight: 500;
}

.vkn-value {
  font-size: 12px;
  color: var(--text-primary);
  font-family: var(--font-mono);
}

.vkn-title {
  font-size: 11px;
  color: var(--text-secondary);
}

.vkn-rule-pill {
  font-size: 10.5px;
  color: var(--text-secondary);
  background: var(--navy-850);
  border: 1px solid var(--border-subtle);
  padding: 3px 8px;
  border-radius: 4px;
  text-align: center;
  font-weight: 500;
}

/* 8-Step Waterfall & Ledger Tables */
.waterfall-table-wrapper, .folio-table-container {
  overflow-x: auto;
  border: 1px solid var(--border-default);
  border-radius: 6px;
  background: var(--navy-850);
}

.waterfall-table th, .waterfall-table td,
.folio-table th, .folio-table td,
.live-data-table th, .live-data-table td,
.primary-screen-live-ledger-table th, .primary-screen-live-ledger-table td {
  padding: 9px 12px;
  border-bottom: 1px solid var(--border-subtle);
  text-align: left;
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
}

.waterfall-table thead th, .folio-table thead th,
.live-data-table thead th, .primary-screen-live-ledger-table thead th {
  background: var(--navy-950);
  color: var(--text-muted);
  font-size: 11px;
  font-weight: 600;
  text-transform: none;
  letter-spacing: 0.02em;
}

.waterfall-table tbody tr:hover, .folio-table tbody tr:hover,
.live-data-table tbody tr:hover, .primary-screen-live-ledger-table tbody tr:hover {
  background: var(--navy-750);
}

.row-subtotal {
  background: var(--navy-800);
}

.row-grand-total {
  background: var(--navy-800);
  font-size: 13px;
  font-weight: 600;
}

/* Night Audit 13-Stage Pipeline (PMS-10) */
.audit-stages-grid, .stages-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.stage-card, .stage-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}

.stage-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stage-num-badge {
  width: 24px;
  height: 24px;
  border-radius: 4px;
  background: var(--navy-850);
  border: 1px solid var(--border-strong);
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-weight: 600;
  font-size: 11.5px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stage-title {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.stage-desc {
  font-size: 11.5px;
  color: var(--text-muted);
}

.stage-right {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 11.5px;
  color: var(--text-secondary);
}

/* ==========================================================================
   8. BUG #3 FIX: GOD-VIEW (EXEC-01B), BI STUDIO (EXEC-02) & DEPT HUB (SPA-01)
   ========================================================================== */

/* EXEC-01B: 18-Widget Command Wall & Flight Recorder Scrubber */
.time-machine-scrubber-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 14px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}

.scrubber-controls, .scrubber-actions, .speed-controls, .speed-buttons {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.mode-badge, .scrubber-mode-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--navy-600);
  color: #ffffff;
  font-size: 11px;
  font-weight: 600;
}

.timestamp-display, .scrubber-timestamp {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--text-primary);
  padding: 3px 8px;
  background: var(--navy-950);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
}

.speed-label {
  font-size: 11.5px;
  color: var(--text-muted);
  font-weight: 500;
}

.speed-pill, .speed-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 3px 9px;
  border-radius: 4px;
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
}

.speed-pill:hover, .speed-btn:hover, .speed-pill.active, .speed-btn.active {
  background: var(--navy-600);
  border-color: var(--navy-400);
  color: #ffffff;
}

.widgets-grid-18 {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}

.godview-widget-card {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.widget-card-header, .widget-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.widget-id, .widget-id-badge {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-primary);
  background: var(--navy-850);
  border: 1px solid var(--border-subtle);
  padding: 2px 6px;
  border-radius: 4px;
}

.widget-dept {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-muted);
}

.widget-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.widget-desc, .widget-card-body {
  font-size: 12px;
  color: var(--text-secondary);
  line-height: 1.4;
}

.widget-metric {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.widget-live-telemetry, .widget-footer, .widget-card-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding-top: 6px;
  margin-top: auto;
  border-top: 1px solid var(--border-subtle);
  font-size: 11px;
  color: var(--text-muted);
}

.telemetry-dot {
  color: var(--status-ok-text);
  font-size: 10px;
}

.telemetry-value {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--text-secondary);
}

.widget-action-btn {
  background: var(--navy-850);
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  color: var(--text-primary);
  padding: 4px 10px;
  font-size: 11.5px;
}

.action-drawer, .action-drawer-overlay, .drawer-card {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.drawer-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.drawer-header h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.drawer-context {
  font-size: 11.5px;
  color: var(--text-secondary);
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  padding: 2px 8px;
  border-radius: 4px;
}

.drawer-intro {
  font-size: 12px;
  color: var(--text-secondary);
}

.drawer-action-buttons {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

/* EXEC-02: USALI Waterfall, Maker-Checker & Frontier Inspector */
.usali-waterfall-card,
.maker-checker-card,
.frontier-inspector-card,
.copilot-omnibox-card {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.usali-waterfall-card h3,
.maker-checker-card h3,
.frontier-inspector-card h3,
.copilot-omnibox-card h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.three-margin-columns {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 12px;
}

@media (max-width: 900px) {
  .three-margin-columns {
    grid-template-columns: 1fr;
  }
}

.margin-column {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.margin-column h4 {
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
  padding-bottom: 6px;
  border-bottom: 1px solid var(--border-subtle);
}

.margin-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.six-variances-bar {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(170px, 1fr));
  gap: 8px;
  margin-top: 10px;
}

.variance-pill, .variance-item, .var-item {
  background: var(--navy-850);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  padding: 8px 10px;
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-family: var(--font-mono);
  color: var(--text-secondary);
}

.rule-note {
  font-size: 12px;
  color: var(--text-secondary);
}

.proposals-list, .proposal-item-box {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.proposal-row {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.prop-label {
  font-size: 12px;
  color: var(--text-muted);
  font-weight: 500;
}

.prop-val {
  font-size: 12.5px;
  color: var(--text-primary);
}

.proposal-btn-row {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: 4px;
}

.frontier-details {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.frontier-window-row, .frontier-field {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 10px 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
}

.omnibox-search-row, .payload-test-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.copilot-input {
  flex: 1;
  min-width: 240px;
  background: var(--navy-950);
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  padding: 8px 12px;
  color: var(--text-primary);
  font-size: 13px;
}

.gate-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.gate-pill {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 4px;
  padding: 4px 10px;
  font-size: 11.5px;
  color: var(--text-secondary);
}

/* SPA-01 / TS-04 / WMS-04 / OPS-01: Department Hub Specializations */
.dept-hub-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 14px;
}

.dept-card {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.dept-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.dept-header h3 {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.dept-badge {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 4px;
  padding: 3px 8px;
  font-size: 11px;
  font-weight: 500;
  color: var(--text-secondary);
}

.dept-summary {
  font-size: 12px;
  color: var(--text-secondary);
  margin-bottom: 10px;
}

.spa-gantt-slots, .suite-slots-grid, .timeshare-vault-grid,
.senet-aging-grid, .butchery-yield-grid, .fefo-lots-grid, .hk-dispatch-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 10px;
}

.gantt-slot, .suite-slot-card, .vault-contract-item, .yield-item, .hk-attendant-card {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.slot-title, .contract-code, .lot-tag, .attendant-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
}

.slot-timing, .slot-guest, .slot-water-temp, .contract-holder,
.senet-status, .yield-metrics, .chiller-temp, .discrepancy-status {
  font-size: 12px;
  color: var(--text-secondary);
}

.delivery-proofs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  font-size: 11.5px;
  color: var(--status-ok-text);
}

.attendant-info {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.credits-badge {
  font-size: 11.5px;
  color: var(--text-secondary);
  background: var(--navy-850);
  border: 1px solid var(--border-subtle);
  padding: 2px 8px;
  border-radius: 4px;
}

.attendant-rooms {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.room-chip {
  padding: 4px 10px;
  border-radius: 4px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  font-size: 12px;
  color: var(--text-secondary);
}

/* Collapsible Developer / Workbench Drawer (Compact 34px Bar) */
details.portal-workbench-drawer,
details.inspector-drawer {
  background: var(--navy-950);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  margin-top: 12px;
  overflow: hidden;
}

details.portal-workbench-drawer > summary,
details.inspector-drawer > summary {
  height: 34px;
  padding: 0 14px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  cursor: pointer;
  user-select: none;
  font-size: 11.5px;
  font-weight: 600;
  font-family: var(--font-mono);
  color: var(--text-muted);
  background: var(--navy-950);
  list-style: none;
}

details.portal-workbench-drawer > summary::-webkit-details-marker,
details.inspector-drawer > summary::-webkit-details-marker {
  display: none;
}

details.portal-workbench-drawer > summary:hover,
details.inspector-drawer > summary:hover {
  color: var(--text-primary);
  background: var(--navy-850);
}

details.portal-workbench-drawer[open] > summary,
details.inspector-drawer[open] > summary {
  border-bottom: 1px solid var(--border-default);
  color: var(--text-primary);
}

.live-stateful-workbench {
  padding: 12px 14px;
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.live-telemetry-header, .live-counters-strip {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.interactive-rpc-form .form-fields-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(190px, 1fr));
  gap: 10px;
  margin-bottom: 10px;
}

.field-control-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.form-input-control, .form-select-control, .drawer-input-control, .drawer-select-control {
  background: var(--navy-950);
  border: 1px solid var(--border-strong);
  border-radius: 4px;
  padding: 6px 10px;
  color: var(--text-primary);
  font-size: 12.5px;
}

/* ==========================================================================
   9. BUG #4 FIX: GUEST & DEVREMÜLK CO-OWNER SUPERAPP STYLES (MARITIME NAVY)
   ========================================================================== */
.superapp-container {
  max-width: 1280px;
  margin: 0 auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  background: var(--navy-900);
  border-radius: 6px;
}

.superapp-screen-shell {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.superapp-header, .superapp-hero {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 18px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: none;
}

.hero-top-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.resort-campus-badge {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.02em;
  color: var(--text-muted);
}

.spring-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 4px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  color: var(--text-secondary);
  font-size: 11.5px;
}

.hero-main-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.superapp-brand {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.superapp-brand .brand-title {
  font-size: 20px;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: -0.01em;
}

.user-greeting {
  font-size: 13px;
  color: var(--text-secondary);
  font-weight: 400;
}

.room-pill {
  display: inline-flex;
  align-self: flex-start;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  color: var(--text-primary);
  padding: 4px 12px;
  border-radius: 4px;
  font-weight: 600;
  font-size: 12px;
}

.hero-metrics-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
  gap: 12px;
  margin-top: 10px;
}

.hero-metric-box {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.metric-label {
  font-size: 11px;
  color: var(--text-muted);
  font-weight: 500;
}

.metric-val, .metric-value {
  font-size: 16px;
  color: var(--text-primary);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.metric-sub {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.superapp-tabs-bar, .superapp-nav-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px;
  background: var(--navy-950);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}

.superapp-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 12px;
  border-radius: 4px;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-secondary);
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  transition: background-color 0.15s ease, color 0.15s ease, border-color 0.15s ease;
}

.superapp-tab-btn:hover,
.superapp-tab-btn.active {
  background: var(--navy-600);
  border-color: var(--navy-400);
  color: #ffffff;
}

.superapp-card {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.superapp-card .card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--border-subtle);
}

.section-eyebrow {
  display: block;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
  margin-bottom: 2px;
}

.superapp-card .card-header h3 {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

/* Digital Key Card (APP-02) */
.digital-key-card {
  border-color: var(--border-default);
}

.digital-key-card .card-body,
.digital-key-body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.smart-keycard-visual, .key-graphics {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.key-icon {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  background: var(--navy-800);
  border: 1px solid var(--border-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 22px;
  box-shadow: none;
}

.key-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.key-resort-tag {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.assigned-unit {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}

.key-type {
  font-size: 12px;
  color: var(--text-secondary);
}

.key-badges-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  margin-top: 4px;
}

.badge-door-state {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--status-ok-bg);
  border: 1px solid rgba(62, 156, 118, 0.35);
  color: var(--status-ok-text);
  font-size: 11.5px;
}

/* Thermal Bath Slot Booker (APP-03) */
.bath-slots-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

.bath-slot-card {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.bath-slot-card:hover {
  border-color: var(--border-strong);
}

.slot-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.slot-name {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
}

.slot-time {
  font-size: 12px;
  color: var(--text-secondary);
}

.slot-meta, .slot-amenities, .tax-compliance-strip {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.amenity-tag, .tax-pill, .folio-cat-badge, .balance-badge, .revision-badge {
  display: inline-flex;
  align-items: center;
  padding: 3px 8px;
  border-radius: 4px;
  background: var(--navy-850);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
  font-size: 11.5px;
}

.checkout-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid var(--border-subtle);
}

.checkout-note {
  font-size: 12px;
  color: var(--text-muted);
}

/* Devremülk Owner Governance Panels (APP-06..08) — Clean 1px Navy Borders (No Gold Top Stripes) */
.owner-portal-card .card-body,
.owner-portal-grid,
.live-ledgers-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
}

.owner-grid-panel, .rci-panel, .rental-payout-panel, .deed-card, .assembly-card, .live-subpanel {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.panel-header-row, .deed-card-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.tkgm-crest {
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.owner-grid-panel h4, .live-subpanel h4 {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
  margin-bottom: 4px;
}

.deed-card-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
  font-size: 12px;
  color: var(--text-secondary);
}

.telemetry-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 0;
  border-bottom: 1px solid var(--border-subtle);
  font-size: 12px;
}

.telemetry-row:last-child {
  border-bottom: none;
}

.telemetry-row .label {
  color: var(--text-muted);
}

.telemetry-row .val {
  color: var(--text-primary);
}

.statutory-footnote {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 4px;
}

.aidat-progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.aidat-progress-bar {
  height: 6px;
  border-radius: 4px;
  background: var(--navy-950);
  overflow: hidden;
}

.aidat-progress-fill {
  height: 100%;
  background: var(--navy-400);
}

.aidat-progress-caption {
  font-size: 11px;
  color: var(--text-secondary);
}

.deed-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}

.assembly-quick-vote-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}

.quick-vote-label {
  font-size: 11.5px;
  color: var(--text-secondary);
}

.vote-btn-group, .quick-vote-buttons {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* ==========================================================================
   10. TOUCH POS, COURSE-PACED KDS & STAFF MOBILE PWA STYLES
   ========================================================================== */
.pos-workstation-layout, .touch-pos-terminal-container, .kds-board-container,
.maid-turnover-screen, .maid-turnover-container, .valet-pool-combined-screen {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 14px;
}

.pos-top-bar, .kds-header, .pwa-header {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px 16px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.pos-waiter-info, .station-meta, .pwa-title-row, .pwa-status-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}

.okc-fiscal-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 4px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  color: var(--text-secondary);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
}

.fiscal-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--status-ok);
}

.pos-body-layout {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 16px;
}

@media (max-width: 900px) {
  .pos-body-layout {
    grid-template-columns: 1fr;
  }
}

.pos-check-panel, .pos-action-panel, .pos-live-checks-section,
.kds-live-tickets-section, .buffet-monitor-widget,
.turnover-stage-section, .minibar-logger-section, .staff-mobile-live-section,
.valet-panel, .pool-telemetry-panel {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.pos-table-grid, .pos-menu-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.pos-menu-tile {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}

.pos-menu-tile:hover {
  background: var(--navy-750);
  border-color: var(--border-strong);
}

.check-header, .pos-live-checks-header, .kds-live-tickets-header, .buffet-widget-header,
.minibar-header, .valet-header, .pool-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid var(--border-subtle);
}

.split-controls, .pos-action-buttons, .stage-action-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.check-lines-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 120px;
}

.check-line-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 10px;
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
}

.check-summary-footer {
  border-top: 1px solid var(--border-default);
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  font-size: 12.5px;
  color: var(--text-secondary);
}

.summary-row.total-row {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
  padding-top: 4px;
}

.nfc-wristband-panel {
  background: var(--navy-850);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tap-target-area {
  border: 1px dashed var(--border-strong);
  border-radius: 6px;
  padding: 14px;
  text-align: center;
  background: var(--navy-800);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.pos-live-checks-grid, .kds-tickets-grid, .kds-live-tickets-grid,
.turnover-grid, .live-turnover-cards, .valet-grid, .valet-vehicles-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 12px;
}

/* Clean 1px Navy Border on POS/KDS/Staff Cards (No 3px Neon Top Stripes) */
.pos-live-check-card, .kds-ticket-card, .kds-live-ticket-card,
.turnover-card, .live-room-card, .valet-card, .valet-vehicle-card, .pool-card {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.check-card-meta, .chk-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.eighty-six-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.eighty-six-pill {
  padding: 3px 8px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 600;
  background: var(--status-warn-bg);
  color: var(--status-warn-text);
  border: 1px solid rgba(194, 149, 58, 0.35);
}

.eighty-six-pill.depleted {
  background: var(--status-crit-bg);
  color: var(--status-crit-text);
  border-color: rgba(194, 80, 80, 0.4);
}

.minibar-grid, .minibar-items-grid, .pool-plant-grid, .sensor-readings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 10px;
}

.minibar-tap-card, .sensor-card {
  background: var(--navy-800);
  border: 1px solid var(--border-default);
  border-radius: 6px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
}

.minibar-tap-card:hover, .sensor-card:hover {
  background: var(--navy-750);
  border-color: var(--border-strong);
}

.backwash-alert-banner {
  background: var(--status-crit-bg);
  border: 1px solid rgba(194, 80, 80, 0.45);
  border-left: 4px solid var(--status-crit);
  border-radius: 6px;
  padding: 12px 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: var(--text-primary);
}

/* ==========================================================================
   11. BUG #2 FIX: INTERACTIVE TOAST, MODAL & RIGHT-DOCKED SLIDE-OVER DRAWER
   ========================================================================== */
.panoptesh-toast-container {
  position: fixed;
  top: 16px;
  right: 16px;
  z-index: 9999;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 380px;
  width: calc(100vw - 32px);
  pointer-events: none;
}

@keyframes panoptesh-toast-in {
  from {
    opacity: 0;
    transform: translateX(24px) scale(0.98);
  }
  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

.panoptesh-toast {
  pointer-events: auto;
  background: var(--navy-850);
  border: 1px solid var(--border-strong);
  border-left: 3px solid var(--status-ok);
  border-radius: 6px;
  padding: 12px 14px;
  color: var(--text-primary);
  box-shadow: var(--shadow-xl);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  animation: panoptesh-toast-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.panoptesh-toast.toast-amber {
  border-left-color: var(--status-warn);
}

.panoptesh-toast.toast-error {
  border-left-color: var(--status-crit);
}

.panoptesh-toast.toast-info {
  border-left-color: var(--status-info);
}

/* Centered Modal Backdrop ONLY (Drawer Removed from Centered Rule!) */
.panoptesh-modal-backdrop, .omnibox-modal-overlay {
  position: fixed;
  inset: 0;
  z-index: 9990;
  background: var(--nv-overlay);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

/* Bug #2 Fix: Strictly Right-Docked Slide-Over Contextual Drawer */
.portal-contextual-drawer-overlay {
  position: fixed;
  top: 48px;
  right: 0;
  bottom: 0;
  left: auto !important;
  width: 520px;
  max-width: 92vw;
  background: var(--navy-850);
  border-left: 1px solid var(--border-strong);
  box-shadow: -16px 0 48px rgba(4, 9, 18, 0.78);
  display: flex;
  flex-direction: column;
  justify-content: flex-start;
  align-items: stretch;
  padding: 0;
  z-index: 9990;
  overflow: hidden;
}

.panoptesh-modal-card, .omnibox-modal-dialog {
  background: var(--navy-850);
  border: 1px solid var(--border-strong);
  border-radius: 6px;
  max-width: 580px;
  width: 100%;
  max-height: 88vh;
  overflow-y: auto;
  padding: 20px;
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: var(--text-primary);
}

#panoptesh-toast-container {
  position: fixed;
  top: 20px;
  right: 20px;
  z-index: 99999;
  display: flex;
  flex-direction: column;
  gap: 10px;
  max-width: 420px;
  width: calc(100vw - 40px);
  pointer-events: none;
}

.panoptesh-toast-card {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 14px 16px;
  border-radius: 6px;
  background: var(--navy-850);
  color: var(--text-primary);
  box-shadow: var(--shadow-xl);
  border: 1px solid var(--border-strong);
  border-left: 3px solid var(--status-ok);
  animation: panoptesh-toast-in 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.panoptesh-toast-card[data-tone="success"] {
  border-left-color: var(--status-ok);
}

.panoptesh-toast-card[data-tone="info"] {
  border-left-color: var(--status-info);
}

.panoptesh-toast-card[data-tone="warning"] {
  border-left-color: var(--status-warn);
}

.panoptesh-toast-card[data-tone="error"] {
  border-left-color: var(--status-crit);
}

.panoptesh-toast-content { flex: 1; min-width: 0; }
.panoptesh-toast-title { font-size: 13px; font-weight: 600; color: var(--text-primary); margin-bottom: 3px; }
.panoptesh-toast-message { font-size: 12px; color: var(--text-secondary); word-break: break-word; }
.panoptesh-toast-close {
  background: transparent;
  border: none;
  color: var(--text-muted);
  cursor: pointer;
  font-size: 15px;
  padding: 2px 6px;
  border-radius: 4px;
}
.panoptesh-toast-close:hover { color: #ffffff; background: var(--navy-750); }

.panoptesh-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 16px 20px 12px;
  border-bottom: 1px solid var(--border-default);
  background: var(--navy-950);
}
.panoptesh-modal-title { font-size: 16px; font-weight: 600; color: var(--text-primary); margin: 0; }
.panoptesh-modal-subtitle { font-size: 12px; color: var(--text-secondary); margin-top: 4px; font-family: var(--font-mono); }
.panoptesh-modal-body { padding: 16px 20px; font-size: 13px; color: var(--text-secondary); max-height: 70vh; overflow-y: auto; }
.panoptesh-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 12px 20px;
  border-top: 1px solid var(--border-default);
  background: var(--navy-950);
}
.panoptesh-modal-btn {
  padding: 7px 14px;
  border-radius: 6px;
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  border: 1px solid var(--border-strong);
  background: var(--navy-800);
  color: var(--text-primary);
  transition: all 0.15s ease;
}
.panoptesh-modal-btn:hover { background: var(--navy-750); }
.panoptesh-modal-btn-primary {
  background: var(--navy-600);
  border-color: var(--border-strong);
  color: #ffffff;
  font-weight: 600;
}
.panoptesh-modal-btn-primary:hover { background: var(--navy-500); border-color: var(--navy-400); }
.panoptesh-modal-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 12px; }
.panoptesh-modal-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }
.panoptesh-modal-field label { font-size: 11px; font-weight: 600; text-transform: none; color: var(--text-muted); letter-spacing: 0.02em; }
.panoptesh-modal-field input, .panoptesh-modal-field select {
  padding: 8px 10px;
  border-radius: 4px;
  border: 1px solid var(--border-strong);
  background: var(--navy-950);
  color: var(--text-primary);
  font-size: 13px;
}
.panoptesh-role-preset-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 10px 12px;
  border-radius: 6px;
  border: 1px solid var(--border-default);
  background: var(--navy-800);
  color: var(--text-primary);
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}
.panoptesh-role-preset-btn:hover, .panoptesh-role-preset-btn.selected {
  border-color: var(--border-focus);
  background: var(--navy-700);
}
.panoptesh-role-preset-btn .role-title { font-size: 12.5px; font-weight: 600; color: var(--text-primary); }
.panoptesh-role-preset-btn .role-code { font-size: 11px; color: var(--text-muted); font-family: var(--font-mono); }
.unit-card, .tape-res-bar, [data-action], [data-has-onclick="true"] { cursor: pointer; }

/* ==========================================================================
   12. INTERACTIVE TAPE CHART DRAG-AND-DROP, HORIZON PANNING & FOLIO ACTIONS
   ========================================================================== */
.tape-bar-dragging {
  opacity: 0.72;
  outline: 2px dashed var(--accent-primary);
  background-color: var(--accent-primary) !important;
  border-color: var(--accent-primary) !important;
  color: var(--tx-on-primary) !important;
  cursor: grabbing !important;
  box-shadow: var(--shadow-elevated);
}

.tape-drop-target-hover {
  background-color: var(--accent-primary-bg) !important;
  outline: 2px solid var(--accent-primary);
  border-color: var(--accent-primary) !important;
  transition: background-color 0.12s ease, border-color 0.12s ease;
}

.tape-horizon-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 8px;
  background-color: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: 6px;
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 11.5px;
}

.tape-horizon-controls button {
  padding: 4px 10px;
  background-color: var(--surface-1);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  color: var(--text-primary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}

.tape-horizon-controls button:hover {
  background-color: var(--accent-primary);
  border-color: var(--accent-primary);
  color: var(--tx-on-primary);
}

.folio-line-actions {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.folio-line-actions button {
  padding: 3px 8px;
  background-color: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  color: var(--text-primary);
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.folio-line-actions button:hover {
  background-color: var(--accent-primary);
  border-color: var(--accent-primary);
  color: var(--tx-on-primary);
}

.sharer-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 7px;
  background-color: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: 4px;
  color: var(--text-primary);
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 600;
}

/* ============================================================================
   PANOPTESH ATELIER v2 — Next-Gen Hospitality OS Design System (Scoped Prototype)
   Applied to PMS-01, PMS-05, SPA-01 showcase screens for user approval.
   Standards: @container queries, sticky semantic tables, color-mix(in oklab),
   native <details> progressive disclosure, WCAG 4.5:1 / 3:1 & Forced Colors.
   ============================================================================ */

.v2-canvas {
  --v2-bg: #0c0e14;
  --v2-surface-1: #141824;
  --v2-surface-2: #1b2131;
  --v2-surface-3: #232b40;
  --v2-border: color-mix(in oklab, #94a3b8 24%, #141824);
  --v2-border-strong: color-mix(in oklab, #cbd5e1 40%, #141824);
  --v2-text-primary: #f8fafc;
  --v2-text-secondary: #a8b3c9;
  --v2-text-muted: #8290ab;
  --v2-accent: #14b8a6;
  --v2-accent-strong: #0d9488;
  --v2-accent-text: #ccfbf1;
  --v2-success: #10b981;
  --v2-warning: #f59e0b;
  --v2-danger: #f43f5e;
  --v2-violet: #a855f7;
  --v2-copper: #f97316;
  --v2-radius-lg: 14px;
  --v2-radius-md: 10px;
  --v2-radius-sm: 7px;
  --v2-shadow-card: 0 1px 2px rgba(0, 0, 0, 0.4), 0 10px 28px -12px rgba(0, 0, 0, 0.6);

  color-scheme: dark;
  container-type: inline-size;
  background:
    radial-gradient(920px 340px at 8% -12%, color-mix(in oklab, var(--v2-accent) 16%, transparent), transparent 62%),
    radial-gradient(640px 260px at 92% -10%, color-mix(in oklab, var(--v2-violet) 9%, transparent), transparent 60%),
    var(--v2-bg);
  color: var(--v2-text-primary);
  border-radius: var(--v2-radius-lg);
  padding: 20px 22px 26px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  font-variant-numeric: tabular-nums;
  border: 1px solid var(--v2-border);
}

/* Domain Accent Signatures (breaks monotone — distinct identity per vertical) */
.v2-theme-frontoffice {
  --v2-accent: #14b8a6;
  --v2-accent-strong: #0d9488;
  --v2-accent-text: #99f6e4;
}

.v2-theme-finance {
  --v2-accent: #eab308;
  --v2-accent-strong: #ca8a04;
  --v2-accent-text: #fef08a;
}

.v2-theme-thermal {
  --v2-accent: #f97316;
  --v2-accent-strong: #ea580c;
  --v2-accent-text: #fed7aa;
}

/* Single-Row Compact Command Hero (content-first-noise-reduction) */
.v2-hero {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--v2-border);
}

@container (min-width: 780px) {
  .v2-hero {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }
}

.v2-hero-heading {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}

.v2-eyebrow-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.v2-code-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 10px;
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.04em;
  background: color-mix(in oklab, var(--v2-accent) 18%, var(--v2-surface-2));
  color: var(--v2-accent-text);
  border: 1px solid color-mix(in oklab, var(--v2-accent) 52%, var(--v2-surface-2));
}

.v2-status-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  border: 1px solid var(--v2-border-strong);
  background: var(--v2-surface-2);
  color: var(--v2-text-secondary);
}

.v2-status-pill--ok {
  background: var(--status-ready-bg);
  border-color: var(--border-hairline);
  color: var(--status-ready-text);
}

.v2-status-pill--warn {
  background: var(--status-warm-bg);
  border-color: var(--border-hairline);
  color: var(--status-warm-text);
}

.v2-hero-title {
  margin: 0;
  font-size: 21px;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1.2;
  color: var(--v2-text-primary);
}

.v2-hero-subtitle {
  margin: 0;
  font-size: 13px;
  color: var(--v2-text-secondary);
  line-height: 1.45;
}

.v2-action-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.v2-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--v2-radius-sm);
  font-size: 12.5px;
  font-weight: 600;
  line-height: 1.2;
  cursor: pointer;
  border: 1px solid var(--v2-border-strong);
  background: var(--v2-surface-2);
  color: var(--v2-text-primary);
  transition: background-color 0.14s ease, border-color 0.14s ease, transform 0.1s ease;
  white-space: nowrap;
}

.v2-btn:hover {
  background: var(--v2-surface-3);
  border-color: color-mix(in oklab, var(--v2-accent) 55%, var(--v2-surface-3));
}

.v2-btn:focus-visible {
  outline: 2px solid var(--v2-accent);
  outline-offset: 2px;
}

.v2-btn--primary {
  background: linear-gradient(180deg, var(--v2-accent) 0%, var(--v2-accent-strong) 100%);
  border-color: color-mix(in oklab, var(--v2-accent) 70%, #ffffff);
  color: #0b0e14;
  font-weight: 700;
  box-shadow: 0 3px 14px -3px color-mix(in oklab, var(--v2-accent) 60%, transparent);
}

.v2-btn--primary:hover {
  filter: brightness(1.08);
}

.v2-btn--sm {
  padding: 5px 10px;
  font-size: 11.5px;
}

.v2-segmented {
  display: inline-flex;
  align-items: center;
  background: var(--v2-surface-1);
  border: 1px solid var(--v2-border-strong);
  border-radius: var(--v2-radius-sm);
  padding: 2px;
  gap: 2px;
}

.v2-segmented .v2-btn {
  border-color: transparent;
  background: transparent;
  padding: 5px 10px;
  font-size: 11.5px;
}

.v2-segmented .v2-btn:hover {
  background: var(--v2-surface-3);
}

/* Container-Aware 4-Tile KPI Signal Strip */
.v2-kpi-grid {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 12px;
}

@container (min-width: 520px) {
  .v2-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@container (min-width: 900px) {
  .v2-kpi-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

.v2-kpi-card {
  --kpi-accent: var(--v2-accent);
  background: linear-gradient(180deg, color-mix(in oklab, var(--kpi-accent) 9%, var(--v2-surface-1)) 0%, var(--v2-surface-1) 48%);
  border: 1px solid var(--v2-border);
  border-top: 3px solid var(--kpi-accent);
  border-radius: var(--v2-radius-md);
  padding: 13px 15px;
  display: flex;
  flex-direction: column;
  gap: 5px;
  box-shadow: var(--v2-shadow-card);
}

.v2-kpi-card--emerald { --kpi-accent: #10b981; }
.v2-kpi-card--amber { --kpi-accent: #f59e0b; }
.v2-kpi-card--teal { --kpi-accent: #14b8a6; }
.v2-kpi-card--violet { --kpi-accent: #a855f7; }
.v2-kpi-card--copper { --kpi-accent: #f97316; }
.v2-kpi-card--rose { --kpi-accent: #f43f5e; }

.v2-kpi-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  color: var(--v2-text-muted);
}

.v2-kpi-value {
  font-size: 20px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--v2-text-primary);
  font-family: var(--font-mono);
}

.v2-kpi-meta {
  font-size: 11.5px;
  color: var(--v2-text-secondary);
}

/* Elevated Panel & Sticky Semantic Responsive Table (responsive-table guide) */
.v2-panel {
  background: var(--v2-surface-1);
  border: 1px solid var(--v2-border);
  border-radius: var(--v2-radius-md);
  padding: 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: var(--v2-shadow-card);
}

.v2-panel-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.v2-panel-title {
  margin: 0;
  font-size: 14.5px;
  font-weight: 650;
  color: var(--v2-text-primary);
}

.v2-panel-desc {
  margin: 2px 0 0;
  font-size: 12px;
  color: var(--v2-text-secondary);
}

.v2-table-region {
  overflow: auto;
  max-inline-size: 100%;
  max-block-size: min(560px, 72vh);
  container-type: inline-size;
  border: 1px solid var(--v2-border);
  border-radius: var(--v2-radius-sm);
  background: var(--v2-surface-1);
}

.v2-table-region:focus-visible {
  outline: 2px solid var(--v2-accent);
  outline-offset: 2px;
}

.v2-table {
  width: 100%;
  min-width: 720px;
  border-collapse: separate;
  border-spacing: 0;
  font-size: 12.5px;
  text-align: left;
}

.v2-table thead {
  position: sticky;
  inset-block-start: 0;
  z-index: 2;
}

.v2-table thead th {
  background: var(--v2-surface-2);
  color: var(--v2-text-secondary);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  padding: 10px 12px;
  border-bottom: 1px solid var(--v2-border-strong);
  white-space: nowrap;
}

.v2-table tbody th {
  position: sticky;
  inset-inline-start: 0;
  z-index: 1;
  background: var(--v2-surface-1);
  color: var(--v2-text-primary);
  font-weight: 600;
  padding: 10px 14px;
  border-bottom: 1px solid var(--v2-border);
  border-right: 1px solid var(--v2-border);
  white-space: nowrap;
}

.v2-table tbody td {
  padding: 8px 10px;
  border-bottom: 1px solid var(--v2-border);
  vertical-align: middle;
}

.v2-slot-btn {
  width: 100%;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--v2-radius-sm);
  font-family: var(--font-mono);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid transparent;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}

.v2-slot-btn--available {
  background: color-mix(in oklab, var(--v2-success) 13%, var(--v2-surface-1));
  border-color: color-mix(in oklab, var(--v2-success) 48%, var(--v2-surface-1));
  color: #a7f3d0;
}

.v2-slot-btn--available:hover {
  background: color-mix(in oklab, var(--v2-success) 24%, var(--v2-surface-1));
}

.v2-slot-btn--cleaning {
  background: color-mix(in oklab, var(--v2-warning) 14%, var(--v2-surface-1));
  border-color: color-mix(in oklab, var(--v2-warning) 50%, var(--v2-surface-1));
  color: #fde68a;
}

.v2-slot-btn--cleaning:hover {
  background: color-mix(in oklab, var(--v2-warning) 25%, var(--v2-surface-1));
}

.v2-slot-booked {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-radius: var(--v2-radius-sm);
  background: color-mix(in oklab, var(--v2-violet) 14%, var(--v2-surface-1));
  border: 1px solid color-mix(in oklab, var(--v2-violet) 40%, var(--v2-surface-1));
  color: #e9d5ff;
  font-family: var(--font-mono);
  font-size: 11.5px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Folio 2x2 Container-Aware Grid with 4 Distinct Legal-Entity VKN Color Signatures */
.v2-canvas .folio-windows-grid {
  display: grid;
  grid-template-columns: repeat(1, minmax(0, 1fr));
  gap: 14px;
}

@container (min-width: 820px) {
  .v2-canvas .folio-windows-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

.v2-canvas .folio-window-card {
  background: var(--v2-surface-1);
  border: 1px solid var(--v2-border);
  border-top: 3px solid #3b82f6;
  border-radius: var(--v2-radius-md);
  padding: 16px;
  box-shadow: var(--v2-shadow-card);
}

.v2-canvas [data-testid="folio-window-1"] { border-top-color: #3b82f6; }
.v2-canvas [data-testid="folio-window-2"] { border-top-color: #14b8a6; }
.v2-canvas [data-testid="folio-window-3"] { border-top-color: #a855f7; }
.v2-canvas [data-testid="folio-window-4"] { border-top-color: #f59e0b; }

.v2-canvas .folio-window-card.window-active {
  background: var(--v2-surface-2);
  border-color: color-mix(in oklab, var(--v2-accent) 60%, var(--v2-surface-2));
  box-shadow: inset 0 2px 0 0 var(--v2-accent), var(--v2-shadow-card);
}

.v2-canvas .vkn-header-box {
  background: var(--v2-bg);
  border: 1px solid var(--v2-border);
  border-radius: var(--v2-radius-sm);
  padding: 8px 11px;
  font-size: 11.5px;
}

/* Native <details> Progressive Disclosure (accordion & content-first-noise-reduction guides) */
.v2-disclosure {
  background: var(--v2-surface-1);
  border: 1px solid var(--v2-border);
  border-radius: var(--v2-radius-md);
  overflow: hidden;
}

.v2-disclosure > summary {
  list-style: none;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 16px;
  font-size: 13px;
  font-weight: 600;
  color: var(--v2-text-primary);
  cursor: pointer;
  user-select: none;
}

.v2-disclosure > summary::-webkit-details-marker {
  display: none;
}

.v2-disclosure > summary::before {
  content: "";
  inline-size: 14px;
  block-size: 14px;
  flex-shrink: 0;
  background-color: currentColor;
  mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 20 20' fill='currentColor'%3E%3Cpath fill-rule='evenodd' d='M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z' clip-rule='evenodd'/%3E%3C/svg%3E") no-repeat center / contain;
  rotate: -90deg;
}

.v2-disclosure[open] > summary::before {
  rotate: 0deg;
}

.v2-disclosure > summary:hover {
  background: var(--v2-surface-2);
}

.v2-disclosure > summary:focus-visible {
  outline: 2px solid var(--v2-accent);
  outline-offset: -2px;
}

.v2-disclosure-body {
  padding: 0 16px 16px;
  border-top: 1px solid var(--v2-border);
  padding-top: 14px;
}

.v2-disclosure::details-content {
  interpolate-size: allow-keywords;
  overflow: clip;
  contain: layout;
}

.v2-disclosure:not([open])::details-content {
  block-size: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .v2-disclosure > summary::before {
    transition: rotate 0.2s ease;
  }
  .v2-disclosure::details-content {
    transition: block-size 0.25s ease, content-visibility 0.25s ease, display 0.25s ease;
    transition-behavior: allow-discrete;
  }
}

/* Forced Colors Mode (High Contrast) System Fallbacks */
@media (forced-colors: active) {
  .v2-canvas,
  .v2-panel,
  .v2-kpi-card,
  .v2-disclosure,
  .v2-btn,
  .v2-slot-btn,
  .v2-code-pill,
  .v2-status-pill {
    background: Canvas;
    color: CanvasText;
    border: 1px solid ButtonBorder;
    box-shadow: none;
  }
  .v2-btn--primary {
    border: 2px solid Highlight;
  }
}

/* ============================================================================
   NEON HOSPITALITY OVERHAUL LAYER — Obsidian & Travertine Precision
   Kills navy box-in-box soup, 2px/3px colored top stripes, ALL-CAPS badge spam,
   and adds complete responsive layouts for ERP, POS, Staff PWA, and Guest App.
   ============================================================================ */

.v2-system-shell,
.v2-canvas {
  --v2-bg: var(--bg-canvas);
  --v2-surface-1: var(--surface-1);
  --v2-surface-2: var(--surface-2);
  --v2-surface-3: var(--surface-3);
  --v2-border: var(--border-hairline);
  --v2-border-strong: var(--border-subtle);
  --v2-text-primary: var(--text-primary);
  --v2-text-secondary: var(--text-secondary);
  --v2-text-muted: var(--text-muted);
  --v2-accent: var(--accent-primary);
  --v2-accent-strong: var(--accent-primary-hv);
  --v2-accent-text: var(--accent-primary);
  background: var(--bg-canvas) !important;
  color: var(--text-primary);
  border: none !important;
  box-shadow: none !important;
  padding: 0 !important;
  font-variant-numeric: tabular-nums;
}

/* Kill ALL decorative 2px / 3px colored top-edge stripes across all cards & headers */
.v2-kpi-card,
.kpi-card,
.v2-system-shell header[data-testid^="canonical-header-"],
.v2-system-shell .canonical-screen-header,
.v2-canvas .folio-window-card,
.guest-superapp-shell,
.guest-hero-card,
.superapp-shell,
.superapp-card {
  border-top: 1px solid var(--border-hairline) !important;
  background-image: none !important;
}

.v2-kpi-card,
.kpi-card {
  background: var(--surface-1) !important;
  border: 1px solid var(--border-hairline) !important;
  border-radius: var(--radius-md) !important;
  padding: 12px 14px !important;
  box-shadow: var(--shadow-card) !important;
  min-height: 64px;
}

.v2-kpi-label,
.kpi-label,
.v2-table thead th,
.v2-system-shell table thead th,
.badge,
.pill,
.status-pill,
.v2-status-pill {
  text-transform: none !important;
  letter-spacing: 0.01em !important;
}

.v2-kpi-label,
.kpi-label {
  font-size: var(--text-label) !important;
  font-weight: 500 !important;
  color: var(--text-secondary) !important;
}

.v2-kpi-value,
.kpi-value {
  font-family: var(--font-display) !important;
  font-size: var(--text-kpi) !important;
  font-weight: 600 !important;
  letter-spacing: -0.025em !important;
  font-variant-numeric: tabular-nums;
  color: var(--text-primary) !important;
}

.v2-panel,
.panel-card,
.erp-card {
  background: var(--surface-1) !important;
  border: 1px solid var(--border-hairline) !important;
  border-radius: var(--radius-md) !important;
  box-shadow: var(--shadow-card) !important;
}

.v2-system-shell .bg-slate-900,
.v2-system-shell .bg-slate-950,
.bg-slate-900,
.bg-slate-950 {
  background-color: var(--surface-1) !important;
  border-color: var(--border-hairline) !important;
}

.v2-system-shell .bg-slate-800,
.bg-slate-800 {
  background-color: var(--surface-2) !important;
  border-color: var(--border-hairline) !important;
}

.v2-system-shell .border-slate-700,
.v2-system-shell .border-slate-800,
.border-slate-700,
.border-slate-800 {
  border-color: var(--border-hairline) !important;
}

.v2-system-shell .btn.btn-primary,
.v2-system-shell button.btn-primary,
.btn-primary,
.v2-btn--primary,
.neon-btn-primary {
  background: var(--accent-primary) !important;
  background-image: none !important;
  border: 1px solid var(--accent-primary) !important;
  color: var(--text-inverse) !important;
  font-weight: 600 !important;
  border-radius: var(--radius-sm) !important;
  box-shadow: none !important;
}

.v2-system-shell .btn.btn-primary:hover,
.v2-system-shell button.btn-primary:hover,
.btn-primary:hover,
.v2-btn--primary:hover,
.neon-btn-primary:hover {
  background: var(--accent-primary-hv) !important;
  border-color: var(--accent-primary-hv) !important;
  filter: none;
}

.v2-system-shell .btn.btn-secondary,
.v2-system-shell button.btn-secondary,
.btn-secondary,
.neon-btn-secondary {
  background: var(--surface-2) !important;
  border: 1px solid var(--border-subtle) !important;
  color: var(--text-primary) !important;
  border-radius: var(--radius-sm) !important;
  font-weight: 500 !important;
}

.v2-system-shell .btn.btn-secondary:hover,
.v2-system-shell button.btn-secondary:hover,
.btn-secondary:hover,
.neon-btn-secondary:hover {
  background: var(--surface-3) !important;
  border-color: var(--border-strong) !important;
}

/* Compact 32px ghost action buttons for table rows */
.neon-row-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  height: 30px;
  padding: 0 10px;
  font-size: 12px;
  font-weight: 500;
  background: transparent;
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-sm);
  color: var(--text-secondary);
  white-space: nowrap;
  cursor: pointer;
}
.neon-row-btn:hover {
  background: var(--surface-3);
  color: var(--text-primary);
  border-color: var(--border-strong);
}
.neon-row-btn--accent {
  color: var(--accent-primary);
  border-color: var(--accent-primary-bd);
  background: var(--accent-primary-bg);
}
.neon-row-btn--accent:hover {
  background: var(--accent-primary);
  color: var(--text-inverse);
}

/* Unified 52px Command Header (ERP :4100) */
.neon-topbar {
  position: sticky;
  top: 0;
  z-index: 60;
  height: 52px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 0 16px;
  background: var(--surface-1);
  border-bottom: 1px solid var(--border-hairline);
  box-shadow: var(--highlight-top);
}
.neon-topbar-left,
.neon-topbar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.neon-topbar-center {
  flex: 1;
  max-width: 440px;
  min-width: 0;
}
.neon-brand-mark {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 14px;
  color: var(--text-primary);
  white-space: nowrap;
}
.neon-brand-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: var(--accent-primary);
  box-shadow: 0 0 10px var(--accent-primary);
}
.neon-app-switcher {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
}
.neon-app-switcher a {
  padding: 4px 10px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
  border-radius: 4px;
  white-space: nowrap;
}
.neon-app-switcher a.active,
.neon-app-switcher a[aria-current="page"] {
  background: var(--surface-3);
  color: var(--text-primary);
}
.neon-cmd-trigger {
  width: 100%;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 12px;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  color: var(--text-muted);
  font-size: 12.5px;
  cursor: pointer;
}
.neon-cmd-trigger:hover {
  border-color: var(--border-strong);
  color: var(--text-secondary);
}
.neon-kbd {
  font-family: var(--font-mono);
  font-size: 11px;
  padding: 1px 6px;
  border-radius: 4px;
  background: var(--surface-3);
  border: 1px solid var(--border-subtle);
  color: var(--text-secondary);
}
.neon-sync-dot {
  width: 8px;
  height: 8px;
  border-radius: 9999px;
  background: var(--status-ok);
  display: inline-block;
  flex-shrink: 0;
}
.neon-sync-dot--warn { background: var(--status-warn); }
.neon-sync-dot--crit { background: var(--status-danger); }

.neon-role-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 32px;
  padding: 0 10px 0 4px;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
  border-radius: 9999px;
  font-size: 12px;
  font-weight: 500;
  color: var(--text-primary);
  white-space: nowrap;
}
.neon-avatar {
  width: 24px;
  height: 24px;
  border-radius: 9999px;
  background: var(--accent-primary-bg);
  color: var(--accent-primary);
  border: 1px solid var(--accent-primary-bd);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 11px;
  font-weight: 600;
}

/* Top-Right Accessible User Menu Dropdown & Submenu */
.portal-user-menu {
  position: relative;
  display: inline-flex;
  align-items: center;
}
.portal-user-menu-trigger {
  cursor: pointer;
  transition: border-color 120ms ease, background-color 120ms ease;
}
.portal-user-menu-trigger:hover,
.portal-user-menu-trigger[aria-expanded="true"] {
  border-color: var(--border-strong);
  background: var(--surface-3);
}
.portal-user-menu-trigger:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 2px;
}
.portal-user-menu-caret {
  font-size: 10px;
  color: var(--text-muted);
  margin-inline-start: 2px;
  transition: transform 120ms ease;
}
.portal-user-menu-trigger[aria-expanded="true"] .portal-user-menu-caret {
  transform: rotate(180deg);
}
.portal-user-menu-dropdown {
  position: absolute;
  top: calc(100% + 6px);
  inset-inline-end: 0;
  min-width: 264px;
  max-width: min(320px, calc(100vw - 24px));
  padding: 6px;
  background: var(--surface-1);
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md, 10px);
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.22);
  z-index: 120;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.portal-user-menu-dropdown[hidden] {
  display: none;
}
.portal-user-menu-header {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 8px 10px 10px;
}
.portal-user-menu-header-meta {
  display: flex;
  flex-direction: column;
  min-width: 0;
  gap: 2px;
}
.portal-user-menu-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.portal-user-menu-role {
  font-size: 11.5px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.portal-user-menu-badges {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: 4px;
}
.portal-user-menu-shift-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 1px 7px;
  border-radius: 9999px;
  font-size: 10.5px;
  font-weight: 600;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
  color: var(--text-secondary);
}
.portal-user-menu-sep {
  border: 0;
  border-top: 1px solid var(--border-hairline);
  margin: 4px 2px;
}
.portal-user-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 10px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--text-primary);
  font-size: 12.5px;
  font-weight: 500;
  text-align: start;
  text-decoration: none;
  cursor: pointer;
}
.portal-user-menu-item:hover,
.portal-user-menu-item:focus-visible {
  background: var(--surface-2);
  outline: none;
}
.portal-user-menu-item:focus-visible {
  box-shadow: inset 0 0 0 1.5px var(--accent-primary);
}
.portal-user-menu-item .hint {
  margin-inline-start: auto;
  font-size: 11px;
  color: var(--text-muted);
}
.portal-user-menu-item--danger {
  color: var(--status-danger, #dc2626);
}
.portal-user-menu-item--danger:hover,
.portal-user-menu-item--danger:focus-visible {
  background: rgba(220, 38, 38, 0.1);
}
.portal-user-submenu-wrap {
  position: relative;
}
.portal-user-submenu-panel {
  margin-top: 2px;
  margin-inline-start: 10px;
  padding: 4px 0 4px 8px;
  border-inline-start: 2px solid var(--border-hairline);
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.portal-user-submenu-panel[hidden] {
  display: none;
}
.portal-user-menu-lang-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 10px;
}
.portal-user-menu-lang-label {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-primary);
}
.portal-user-menu-lang-pills {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 2px;
  border-radius: 6px;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
}
.portal-lang-btn {
  padding: 2px 8px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: var(--text-secondary);
  font-size: 11.5px;
  font-weight: 600;
  cursor: pointer;
}
.portal-lang-btn:hover {
  color: var(--text-primary);
}
.portal-lang-btn.is-active,
.portal-lang-btn[aria-checked="true"] {
  background: var(--accent-primary);
  color: var(--text-inverse, #ffffff);
}
.portal-lang-btn:focus-visible {
  outline: 2px solid var(--accent-primary);
  outline-offset: 1px;
}
.portal-user-menu-pill {
  padding: 1px 7px;
  border-radius: 9999px;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
}

/* Single 44px Page Header Strip (Replaces giant Workspace Hero Metadata Cards) */
.neon-page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  min-height: 44px;
  padding: 6px 0 12px;
  margin-bottom: 12px;
  border-bottom: 1px solid var(--border-hairline);
}
.neon-page-header-left,
.neon-page-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
  flex: 1 1 auto;
}
.neon-page-title-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
  min-width: 0;
}
.neon-page-subtitle {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.4;
  color: var(--text-muted);
  max-width: 86ch;
}
.neon-page-title {
  font-family: var(--font-display);
  font-size: var(--text-h1);
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.25;
  margin: 0;
}
.neon-page-code {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 4px;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
  color: var(--text-secondary);
  white-space: nowrap;
  flex-shrink: 0;
}
.neon-page-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

/* Right-aligned numeric / financial columns */
.num-col,
td.num-col,
th.num-col {
  text-align: right !important;
  font-variant-numeric: tabular-nums;
  font-family: var(--font-mono);
}

/* Clean Table Styling (No nested box soup) */
.v2-system-shell table thead th,
table.neon-table thead th {
  background: var(--surface-2) !important;
  color: var(--text-secondary) !important;
  font-family: var(--font-sans) !important;
  font-size: 12px !important;
  font-weight: 500 !important;
  text-transform: none !important;
  letter-spacing: 0 !important;
  padding: 9px 12px !important;
  border-bottom: 1px solid var(--border-subtle) !important;
}
.v2-system-shell table tbody td,
table.neon-table tbody td {
  padding: 9px 12px;
  height: var(--erp-row-h);
  border-bottom: 1px solid var(--border-hairline);
  color: var(--text-primary);
  font-size: 13px;
}
.v2-system-shell table tbody tr:hover,
table.neon-table tbody tr:hover {
  background: var(--surface-2) !important;
}

/* Form Field Labeling Standard */
.neon-field {
  display: flex;
  flex-direction: column;
  gap: 5px;
  min-width: 0;
}
.neon-field label {
  font-size: 12px;
  font-weight: 500;
  color: var(--text-secondary);
}
.neon-field input,
.neon-field select,
.neon-field textarea {
  width: 100%;
  min-height: 36px;
}

/* On-Demand Modal / Disclosure Wrapper (Replaces Always-Open CRUD Walls) */
.neon-form-disclosure {
  background: var(--surface-1);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  margin-bottom: 14px;
}
.neon-form-disclosure > summary {
  list-style: none;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 14px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  cursor: pointer;
}
.neon-form-disclosure > summary::-webkit-details-marker { display: none; }
.neon-form-disclosure[open] > summary {
  border-bottom: 1px solid var(--border-hairline);
}
.neon-form-disclosure-body {
  padding: 14px;
}

/* Mobile Hamburger & Slide-Over Sidebar Drawer (< 1024px) */
.neon-mobile-menu-btn {
  display: none;
  align-items: center;
  justify-content: center;
  width: 36px;
  height: 36px;
  padding: 0;
  background: var(--surface-2);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  color: var(--text-primary);
  font-size: 18px;
}
.neon-drawer-backdrop {
  display: none;
  position: fixed;
  inset: 0;
  z-index: 90;
  background: rgba(28, 26, 23, 0.42);
  backdrop-filter: blur(2px);
}

@media (max-width: 1023px) {
  .neon-mobile-menu-btn {
    display: inline-flex;
  }
  .neon-app-switcher,
  .neon-desktop-only {
    display: none !important;
  }
  .neon-topbar-center {
    max-width: none;
  }
  .erp-sidebar,
  aside.portal-sidebar,
  .portal-left-rail {
    position: fixed !important;
    top: 52px;
    left: 0;
    bottom: 0;
    z-index: 100;
    width: 272px !important;
    max-width: 82vw;
    transform: translateX(-105%);
    transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
    background: var(--surface-1) !important;
    border-right: 1px solid var(--border-subtle) !important;
    overflow-y: auto;
  }
  body.neon-mobile-drawer-open .erp-sidebar,
  body.neon-mobile-drawer-open aside.portal-sidebar,
  body.neon-mobile-drawer-open .portal-left-rail {
    transform: translateX(0);
  }
  body.neon-mobile-drawer-open .neon-drawer-backdrop {
    display: block;
  }
  .erp-layout-grid,
  .portal-body-grid {
    grid-template-columns: 1fr !important;
    padding-left: 0 !important;
  }
  .portal-main-content,
  main.erp-main {
    width: 100% !important;
    max-width: 100vw !important;
    padding: 12px 14px !important;
    margin-left: 0 !important;
  }
  /* Full-screen single-column drawers on mobile */
  .drawer-overlay-panel,
  .slide-over-drawer,
  .portal-contextual-drawer-overlay,
  [data-testid^="drawer-"] {
    inset: 0 !important;
    top: 0 !important;
    width: 100vw !important;
    max-width: 100vw !important;
    left: 0 !important;
    right: 0 !important;
    box-sizing: border-box !important;
  }
  .drawer-overlay-panel .grid-cols-2,
  .portal-contextual-drawer-overlay .grid-cols-2,
  [data-testid^="drawer-"] .grid-cols-2 {
    grid-template-columns: 1fr !important;
  }
}

@media (max-width: 767px) {
  .v2-kpi-grid,
  .kpi-strip,
  .neon-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr)) !important;
    gap: 8px !important;
  }
  .neon-page-header {
    padding: 4px 0 10px;
  }
  .neon-page-header-left,
  .neon-page-main {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
  .neon-page-title {
    font-size: 18px !important;
    line-height: 1.25;
  }
  .neon-scroll-chips {
    display: flex;
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;
    gap: 6px;
    padding-bottom: 4px;
  }
  .neon-scroll-chips::-webkit-scrollbar { display: none; }
  .neon-responsive-table-wrap {
    overflow-x: auto;
    -webkit-overflow-scrolling: touch;
    max-width: 100%;
  }
}

/* ============================================================================
   TOUCH POS & KDS (:4101) — 2-Pane Split Grid & Handheld Mobile Layout
   ============================================================================ */
.neon-pos-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
  background: var(--bg-canvas);
  color: var(--text-primary);
}
.neon-pos-split {
  flex: 1;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 400px;
  gap: 16px;
  padding: 16px;
  max-width: 1600px;
  width: 100%;
  margin: 0 auto;
  align-items: start;
}
.neon-pos-menu-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 10px;
}
.neon-pos-tile {
  min-height: 92px;
  padding: 12px;
  background: var(--surface-1);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-start;
  text-align: left;
  cursor: pointer;
  transition: background-color 0.14s ease, border-color 0.14s ease;
}
.neon-pos-tile:hover {
  background: var(--surface-2);
  border-color: var(--accent-primary-bd);
}
.neon-pos-cart {
  position: sticky;
  top: 68px;
  background: var(--surface-1);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  display: flex;
  flex-direction: column;
  max-height: calc(100vh - 84px);
  overflow: hidden;
  box-shadow: var(--shadow-card);
}
.neon-pos-line-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-width: 0;
  padding: 10px 14px;
  border-bottom: 1px solid var(--border-hairline);
}
.neon-pos-line-title {
  flex: 1;
  min-width: 0;
  font-size: 13px;
  font-weight: 500;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.neon-pos-line-meta {
  flex-shrink: 0;
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
}
.neon-pos-mobile-bar {
  display: none;
}

@media (max-width: 1023px) {
  .neon-pos-split {
    grid-template-columns: 1fr;
    padding: 12px;
    padding-bottom: 76px;
  }
  .neon-pos-menu-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .neon-pos-cart {
    position: static;
    max-height: none;
  }
  .neon-pos-mobile-bar {
    display: flex;
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 80;
    padding: 10px 14px;
    background: var(--surface-1);
    border-top: 1px solid var(--border-subtle);
    align-items: center;
    justify-content: space-between;
    gap: 10px;
  }
}

/* ============================================================================
   STAFF MOBILE PWA (:4102) — Desktop 2-Col Supervisor Grid + Mobile Bottom Bar
   ============================================================================ */
.neon-staff-shell {
  min-height: 100vh;
  background: var(--bg-canvas);
  color: var(--text-primary);
  padding-bottom: 88px;
}
.neon-staff-container {
  max-width: 1360px;
  margin: 0 auto;
  padding: 20px 24px 96px;
  display: grid;
  grid-template-columns: 320px minmax(0, 1fr);
  gap: 20px;
  align-items: start;
}
.neon-staff-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 14px;
}
.staff-kpi-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 12px;
}
.neon-progress-track {
  width: 100%;
  height: 6px;
  background: var(--surface-3);
  border-radius: 9999px;
  overflow: hidden;
}
.neon-progress-fill {
  height: 100%;
  background: var(--accent-primary);
  border-radius: 9999px;
  transition: width 0.25s ease;
}
.neon-bottom-nav {
  display: none;
}

@media (max-width: 900px) {
  .neon-staff-container {
    grid-template-columns: 1fr;
    padding: 12px 12px 96px;
    gap: 12px;
  }
  .neon-staff-cards-grid {
    grid-template-columns: 1fr;
  }
  .staff-kpi-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px;
  }
  .neon-bottom-nav {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 85;
    height: 60px;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background: var(--surface-1);
    border-top: 1px solid var(--border-subtle);
  }
  .neon-bottom-nav a,
  .neon-bottom-nav button {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    background: transparent;
    border: none;
    border-radius: 0;
    color: var(--text-muted);
    font-size: 11px;
    font-weight: 500;
    padding: 4px;
    text-decoration: none;
  }
  .neon-bottom-nav a.active,
  .neon-bottom-nav button.active {
    color: var(--accent-primary);
    font-weight: 600;
  }
}

/* ============================================================================
   GUEST & OWNER SUPERAPP (:4103) — Dual-Theme Hospitality Header & Bento
   ============================================================================ */
[data-theme="travertine"] body,
body[data-theme="travertine"],
[data-theme="dusk"] body,
body[data-theme="dusk"] {
  background: var(--bg-canvas);
  color: var(--text-primary);
}
.neon-guest-header {
  position: sticky;
  top: 0;
  z-index: 60;
  height: 60px;
  background: var(--bg-glass);
  backdrop-filter: blur(10px);
  border-bottom: 1px solid var(--border-hairline);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 0 24px;
}
.neon-guest-bento {
  max-width: 1280px;
  margin: 0 auto;
  padding: 20px 24px 96px;
  display: grid;
  grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
  gap: 20px;
  align-items: start;
}
.neon-guest-key-card {
  background: var(--surface-1);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-lg);
  padding: 24px;
  box-shadow: var(--shadow-card);
}
.neon-guest-unlock-btn {
  width: 100%;
  min-height: 52px;
  border-radius: var(--radius-md);
  background: var(--accent-primary);
  border: 1px solid var(--accent-primary);
  color: var(--tx-on-primary);
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  box-shadow: var(--accent-glow);
  cursor: pointer;
}
.neon-guest-unlock-btn:hover {
  background: var(--accent-primary-hv);
  border-color: var(--accent-primary-hv);
}

@media (max-width: 860px) {
  .neon-guest-header {
    height: 52px;
    padding: 0 12px;
  }
  .neon-guest-desktop-nav {
    display: none !important;
  }
  .neon-guest-bento {
    grid-template-columns: 1fr;
    padding: 14px 14px 84px;
    gap: 14px;
  }
  .neon-guest-key-card {
    padding: 18px;
  }
}

/* ============================================================================
   THERMAL ATELIER — EDITORIAL MINIMALIST LUXURY OVERRIDES & VISUAL COMPONENTS
   (Zero neon strips, zero Russian-doll box nesting, single 56px editorial bar,
    Editorial Serif hospitality headlines, tabular UI sans, 3-pane Dusk POS)
   ============================================================================ */

/* Editorial Display Serif reserved for welcoming hospitality headlines */
.editorial-serif,
.atelier-serif-heading {
  font-family: var(--font-serif) !important;
  font-weight: 400 !important;
  letter-spacing: -0.02em !important;
  line-height: 1.18 !important;
  color: var(--text-primary);
}

/* Tabular figures in crisp UI sans (Stripe invoice discipline — never raw monospace for currency) */
.tabular-nums,
.num-col,
td.num-col,
th.num-col,
.neon-kpi-value,
.kpi-value,
.metric-value {
  font-family: var(--font-sans) !important;
  font-variant-numeric: tabular-nums !important;
}

/* Strict Monospace Rule: ONLY short reference codes */
.ref-code,
.pnr-code,
.ticket-code,
.neon-page-code {
  font-family: var(--font-mono) !important;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.01em;
}

/* Eliminate ALL legacy neon glow and colored card top-border accent strips */
.card,
.v2-card,
.v2-kpi-card,
.neon-kpi-card,
.superapp-card,
.turnover-card,
.pos-live-check-card,
.kpi-card,
.metric-card,
.pms-card,
.exec-card,
.panel-card {
  background: var(--bg-surface) !important;
  border: 1px solid var(--border-hairline) !important;
  border-top: 1px solid var(--border-hairline) !important;
  box-shadow: var(--shadow-card) !important;
  border-radius: var(--radius-md);
}

/* Max 1 card elevation layer: flatten nested Russian-doll cards inside cards */
.card .card,
.superapp-card .superapp-card,
.v2-card .v2-card,
.pms-screen-container .card .card {
  background: var(--bg-subtle) !important;
  box-shadow: none !important;
  border-color: var(--border-hairline) !important;
}

/* Single 56px Editorial Topbar */
.neon-topbar {
  height: 56px !important;
  min-height: 56px !important;
  background: var(--bg-surface) !important;
  border-bottom: 1px solid var(--border-hairline) !important;
  padding: 0 20px !important;
  box-shadow: none !important;
}

.neon-brand-mark {
  font-family: var(--font-serif) !important;
  font-size: 18px !important;
  font-weight: 500 !important;
  letter-spacing: -0.015em !important;
  color: var(--text-primary) !important;
}

.neon-brand-dot {
  background: var(--accent-cypress) !important;
  box-shadow: none !important;
}

.neon-app-switcher {
  background: var(--bg-subtle) !important;
  border: 1px solid var(--border-hairline) !important;
  border-radius: var(--radius-full) !important;
  padding: 3px !important;
}

.neon-app-switcher a {
  border-radius: var(--radius-full) !important;
  color: var(--text-secondary) !important;
  font-size: 12.5px !important;
  font-weight: 500 !important;
  padding: 5px 12px !important;
}

.neon-app-switcher a.active {
  background: var(--accent-cypress) !important;
  color: var(--tx-on-primary) !important;
  font-weight: 600 !important;
}

.neon-cmd-trigger {
  background: var(--bg-subtle) !important;
  border: 1px solid var(--border-hairline) !important;
  border-radius: var(--radius-full) !important;
  height: 36px !important;
}

.neon-cmd-trigger:focus-within {
  background: var(--bg-surface) !important;
  border-color: var(--accent-cypress) !important;
}

/* Single Primary CTA Rule (#1E4D45 Cypress in Travertine, #5DA38E Sage in Dusk) */
.neon-btn-primary,
.btn-primary,
.submit-rpc-btn,
.drawer-sheet-submit-btn {
  background: var(--accent-cypress) !important;
  border: 1px solid var(--accent-cypress) !important;
  color: var(--tx-on-primary) !important;
  box-shadow: none !important;
  font-weight: 500 !important;
  border-radius: var(--radius-sm) !important;
}
.neon-btn-primary:hover,
.btn-primary:hover,
.submit-rpc-btn:hover,
.drawer-sheet-submit-btn:hover {
  background: var(--accent-primary-hv) !important;
  border-color: var(--accent-primary-hv) !important;
}

/* Quiet Secondary & Row Buttons */
.neon-row-btn,
.btn-secondary {
  background: var(--bg-surface) !important;
  border: 1px solid var(--border-hairline) !important;
  color: var(--text-primary) !important;
  box-shadow: none !important;
}
.neon-row-btn:hover,
.btn-secondary:hover {
  background: var(--bg-subtle) !important;
  border-color: var(--border-strong) !important;
}

/* Soft Daylight Status Pills */
.atelier-pill,
.status-badge,
.neon-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 9px;
  border-radius: var(--radius-full);
  font-size: 12px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  border: none;
}
.atelier-pill--ready { background: var(--status-ready-bg); color: var(--status-ready-text); }
.atelier-pill--warm  { background: var(--status-warm-bg);  color: var(--status-warm-text); }
.atelier-pill--alert { background: var(--status-alert-bg); color: var(--status-alert-text); }
.atelier-pill--bronze { background: rgba(154, 107, 59, 0.12); color: var(--accent-bronze); }
.atelier-pill--neutral { background: var(--bg-subtle); color: var(--text-secondary); }

/* Editorial Page Header */
.neon-page-header {
  padding: 8px 0 16px !important;
  margin-bottom: 18px !important;
  border-bottom: 1px solid var(--border-hairline) !important;
}
.neon-page-title {
  font-family: var(--font-serif) !important;
  font-size: 26px !important;
  font-weight: 400 !important;
  letter-spacing: -0.02em !important;
  color: var(--text-primary) !important;
}

/* Mobile 4-item Bottom Navigation Bar for ERP + Staff + Guest */
.atelier-erp-bottom-nav {
  display: none;
}
@media (max-width: 1023px) {
  .neon-topbar {
    height: 48px !important;
    min-height: 48px !important;
    padding: 0 12px !important;
  }
  .atelier-erp-bottom-nav {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    z-index: 88;
    height: 58px;
    padding-bottom: env(safe-area-inset-bottom, 0px);
    background: var(--bg-surface);
    border-top: 1px solid var(--border-hairline);
  }
  .atelier-erp-bottom-nav a {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    color: var(--text-muted);
    font-size: 11px;
    font-weight: 500;
    text-decoration: none;
  }
  .atelier-erp-bottom-nav a.active {
    color: var(--accent-cypress);
    font-weight: 600;
  }
  .viewport-canvas {
    padding-bottom: 76px !important;
  }
}

/* ============================================================================
   POS & KDS (:4101) — 3-PANE DUSK CHARCOAL HOSPITALITY TERMINAL
   Left (24%): Floor Plan / Tables | Center (46%): Tactile Menu | Right (30%): Check
   ============================================================================ */
.atelier-pos-3pane {
  display: grid;
  grid-template-columns: minmax(250px, 280px) minmax(0, 1fr) minmax(360px, 420px);
  gap: 16px;
  align-items: stretch;
  min-height: calc(100dvh - 108px);
  width: 100%;
}
@media (min-width: 1101px) {
  .atelier-pos-3pane [data-pos-pane="check"] {
    position: sticky;
    top: 68px;
    max-height: calc(100dvh - 88px);
    overflow-y: auto;
  }
}
.atelier-pos-pane {
  background: var(--bg-surface);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  padding: 16px;
  min-width: 0;
}
.atelier-pos-floor-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.atelier-pos-table-tile {
  padding: 11px 12px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  display: flex;
  flex-direction: column;
  gap: 4px;
  text-align: left;
  cursor: pointer;
  color: var(--text-primary);
  text-decoration: none;
  transition: border-color 0.14s ease, background-color 0.14s ease;
}
.atelier-pos-table-tile:hover,
.atelier-pos-table-tile.is-active {
  border-color: var(--accent-primary);
  background: var(--accent-primary-bg);
}
.atelier-pos-menu-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.atelier-pos-dish-tile {
  min-height: 92px;
  padding: 12px 14px;
  background: var(--bg-subtle);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
  text-align: left;
  cursor: pointer;
  color: var(--text-primary);
  transition: border-color 0.14s ease, background-color 0.14s ease;
}
.atelier-pos-dish-tile:hover {
  border-color: var(--accent-primary);
  background: var(--surface-3);
}
.atelier-pos-mobile-tabs {
  display: none;
}

@media (max-width: 1100px) {
  .atelier-pos-3pane {
    grid-template-columns: 1fr;
    gap: 12px;
  }
  .atelier-pos-menu-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .atelier-pos-mobile-tabs {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 4px;
    padding: 4px;
    background: var(--bg-surface);
    border: 1px solid var(--border-hairline);
    border-radius: var(--radius-md);
    margin-bottom: 12px;
  }
  .atelier-pos-mobile-tab {
    padding: 8px 10px;
    border-radius: var(--radius-sm);
    background: transparent;
    border: none;
    color: var(--text-secondary);
    font-size: 13px;
    font-weight: 500;
    cursor: pointer;
    text-align: center;
  }
  .atelier-pos-mobile-tab.is-active {
    background: var(--accent-primary);
    color: var(--tx-on-primary);
    font-weight: 600;
  }
  .atelier-pos-3pane[data-mobile-tab="tables"] [data-pos-pane="menu"],
  .atelier-pos-3pane[data-mobile-tab="tables"] [data-pos-pane="check"],
  .atelier-pos-3pane[data-mobile-tab="menu"] [data-pos-pane="tables"],
  .atelier-pos-3pane[data-mobile-tab="menu"] [data-pos-pane="check"],
  .atelier-pos-3pane[data-mobile-tab="check"] [data-pos-pane="tables"],
  .atelier-pos-3pane[data-mobile-tab="check"] [data-pos-pane="menu"] {
    display: none !important;
  }
}

/* ============================================================================
   THERMAL SPA 5D GANTT & SANITIZATION BUFFER HATCHING + TAPE CHART RACK
   ============================================================================ */
.atelier-sanitization-hatch {
  background: repeating-linear-gradient(
    -45deg,
    rgba(154, 107, 59, 0.12),
    rgba(154, 107, 59, 0.12) 5px,
    rgba(239, 236, 229, 0.65) 5px,
    rgba(239, 236, 229, 0.65) 10px
  );
  border: 1px dashed rgba(154, 107, 59, 0.45);
  color: var(--accent-bronze);
}

.atelier-stay-bar {
  background: var(--accent-cypress);
  color: var(--tx-on-primary);
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.atelier-stay-bar--bronze {
  background: var(--accent-bronze);
}

/* ============================================================================
   GUEST SUPERAPP — APPLE-WALLET DIGITAL KEY CARD & 4-TILE CONCIERGE GRID
   ============================================================================ */
.atelier-wallet-key {
  background: linear-gradient(155deg, #1E4D45 0%, #153832 100%);
  color: #F7F5F0;
  border-radius: 16px;
  padding: 24px;
  border: 1px solid rgba(255, 255, 255, 0.12);
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.atelier-wallet-key .atelier-unlock-cta {
  width: 100%;
  min-height: 52px;
  border-radius: 10px;
  background: #F7F5F0;
  color: #1C1A17;
  border: none;
  font-family: var(--font-sans);
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  transition: background-color 0.15s ease;
}
.atelier-wallet-key .atelier-unlock-cta:hover {
  background: #FFFFFF;
}
.atelier-concierge-4grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}
@media (max-width: 600px) {
  .atelier-concierge-4grid {
    grid-template-columns: 1fr;
  }
}

/* ============================================================================
   WARM TRAVERTINE DAYLIGHT — AUTOMATIC LEGACY DARK-UTILITY REMAPPING
   Ensures all 192 ERP screens, 32 reports, Staff PWA & Guest SuperApp views
   render cleanly on #F7F5F0 canvas + #FFFFFF linen cards with #1C1A17 ink.
   ============================================================================ */
[data-theme="travertine"] .bg-slate-950,
[data-theme="travertine"] .bg-gray-950,
[data-theme="travertine"] .bg-zinc-950 {
  background-color: var(--bg-canvas) !important;
  color: var(--text-primary) !important;
}
[data-theme="travertine"] .bg-slate-900,
[data-theme="travertine"] .bg-gray-900,
[data-theme="travertine"] .bg-zinc-900,
[data-theme="travertine"] .bg-slate-900\/80,
[data-theme="travertine"] .bg-slate-900\/90 {
  background-color: var(--bg-surface) !important;
  color: var(--text-primary) !important;
}
[data-theme="travertine"] .bg-slate-800,
[data-theme="travertine"] .bg-gray-800,
[data-theme="travertine"] .bg-zinc-800,
[data-theme="travertine"] .bg-slate-800\\/50,
[data-theme="travertine"] .bg-slate-800\\/60,
[data-theme="travertine"] .bg-slate-800\\/80 {
  background-color: var(--bg-subtle) !important;
  color: var(--text-primary) !important;
}
[data-theme="travertine"] .bg-slate-700,
[data-theme="travertine"] .bg-gray-700 {
  background-color: var(--surface-3) !important;
  color: var(--text-primary) !important;
}
[data-theme="travertine"] .border-slate-800,
[data-theme="travertine"] .border-slate-700,
[data-theme="travertine"] .border-slate-600,
[data-theme="travertine"] .border-gray-800,
[data-theme="travertine"] .border-gray-700 {
  border-color: var(--border-hairline) !important;
}
[data-theme="travertine"] .text-slate-100,
[data-theme="travertine"] .text-slate-50,
[data-theme="travertine"] .text-gray-100,
[data-theme="travertine"] .text-slate-200,
[data-theme="travertine"] .text-gray-200 {
  color: var(--text-primary) !important;
}
[data-theme="travertine"] .text-slate-300,
[data-theme="travertine"] .text-gray-300 {
  color: var(--text-secondary) !important;
}
[data-theme="travertine"] .text-slate-400,
[data-theme="travertine"] .text-slate-500,
[data-theme="travertine"] .text-gray-400 {
  color: var(--text-muted) !important;
}
[data-theme="travertine"] .text-emerald-400,
[data-theme="travertine"] .text-emerald-300,
[data-theme="travertine"] .text-emerald-200,
[data-theme="travertine"] .text-teal-400,
[data-theme="travertine"] .text-teal-300,
[data-theme="travertine"] .text-cyan-400,
[data-theme="travertine"] .text-cyan-300,
[data-theme="travertine"] .text-cyan-200,
[data-theme="travertine"] .text-sky-400,
[data-theme="travertine"] .text-sky-300,
[data-theme="travertine"] .text-sky-200,
[data-theme="travertine"] .text-purple-400,
[data-theme="travertine"] .text-purple-300,
[data-theme="travertine"] .text-purple-200,
[data-theme="travertine"] .text-indigo-300 {
  color: var(--accent-cypress) !important;
}
[data-theme="travertine"] .text-amber-400,
[data-theme="travertine"] .text-amber-300,
[data-theme="travertine"] .text-amber-200,
[data-theme="travertine"] .text-yellow-400,
[data-theme="travertine"] .text-yellow-300,
[data-theme="travertine"] .text-orange-400,
[data-theme="travertine"] .text-orange-300 {
  color: var(--accent-bronze) !important;
}
[data-theme="travertine"] .text-rose-400,
[data-theme="travertine"] .text-rose-300,
[data-theme="travertine"] .text-rose-200,
[data-theme="travertine"] .text-red-400,
[data-theme="travertine"] .text-red-300 {
  color: var(--status-alert-text) !important;
}
[data-theme="travertine"] .bg-emerald-950,
[data-theme="travertine"] .bg-teal-950,
[data-theme="travertine"] .bg-sky-950,
[data-theme="travertine"] .bg-indigo-950,
[data-theme="travertine"] .bg-emerald-900\\/40 {
  background-color: var(--status-ready-bg) !important;
  color: var(--status-ready-text) !important;
}
[data-theme="travertine"] .bg-amber-950,
[data-theme="travertine"] .bg-amber-900\\/40,
[data-theme="travertine"] .bg-purple-950,
[data-theme="travertine"] .bg-orange-950 {
  background-color: var(--status-warm-bg) !important;
  color: var(--status-warm-text) !important;
}
[data-theme="travertine"] .bg-rose-950,
[data-theme="travertine"] .bg-red-950,
[data-theme="travertine"] .bg-rose-900\\/40 {
  background-color: var(--status-alert-bg) !important;
  color: var(--status-alert-text) !important;
}
[data-theme="travertine"] .v2-hero,
[data-theme="travertine"] .v2-panel,
[data-theme="travertine"] .v2-kpi-card {
  background: var(--bg-surface) !important;
  border: 1px solid var(--border-hairline) !important;
  border-top: 1px solid var(--border-hairline) !important;
  color: var(--text-primary) !important;
  box-shadow: var(--shadow-card) !important;
}
[data-theme="travertine"] .v2-hero-title,
[data-theme="travertine"] .v2-panel-title,
[data-theme="travertine"] .v2-kpi-value {
  color: var(--text-primary) !important;
}
[data-theme="travertine"] .v2-hero-subtitle,
[data-theme="travertine"] .v2-panel-desc,
[data-theme="travertine"] .v2-kpi-label,
[data-theme="travertine"] .v2-kpi-meta {
  color: var(--text-secondary) !important;
}
[data-theme="travertine"] .v2-code-pill {
  background: var(--bg-subtle) !important;
  border: 1px solid var(--border-hairline) !important;
  color: var(--accent-cypress) !important;
}

/* ============================================================================
   TRAVERTINE WIDE-DESKTOP, DRAWER, TABLE & BUTTON CONTRAST GUARANTEES
   ============================================================================ */
[data-theme="travertine"] .v2-canvas {
  --v2-bg: var(--bg-canvas);
  --v2-surface-1: var(--bg-surface);
  --v2-surface-2: var(--bg-subtle);
  --v2-surface-3: var(--surface-3);
  --v2-border: var(--border-hairline);
  --v2-border-strong: var(--border-strong);
  --v2-text-primary: var(--text-primary);
  --v2-text-secondary: var(--text-secondary);
  --v2-text-muted: var(--text-muted);
  --v2-accent: var(--accent-cypress);
  --v2-accent-strong: var(--accent-primary-hv);
}

/* Remove arbitrary max-width & double nested padding inside ERP viewport */
.viewport-canvas .pms-screen,
.viewport-canvas .exec-screen,
.viewport-canvas .fin-screen,
.viewport-canvas .rms-screen,
.viewport-canvas .mice-screen,
.viewport-canvas .hr-screen,
.viewport-canvas .rpt-screen,
.viewport-canvas .tape-chart-container,
.viewport-canvas .express-checkin-container,
.viewport-canvas .folio-studio-container,
.viewport-canvas .night-audit-container,
.viewport-canvas .god-view-container,
.viewport-canvas .bi-copilot-container,
.viewport-canvas .department-hub-container,
.viewport-canvas .multi-vkn-container,
.viewport-canvas .bank-pos-logo-container,
.viewport-canvas .elektra-cutover-container,
.viewport-canvas .report-studio-container,
.viewport-canvas .rms-channel-container,
.viewport-canvas .mice-beo-container,
.viewport-canvas .hr-pdks-container,
.viewport-canvas .med-ftr-clinic-container,
.viewport-canvas .kids-club-recreation-container,
.viewport-canvas .retail-leasing-container,
.viewport-canvas .cmms-utility-screen,
.viewport-canvas .industrial-laundry-screen,
.viewport-canvas .security-anpr-screen,
.viewport-canvas .policy-governance-screen,
.viewport-canvas .dept-hub-container {
  max-width: none !important;
  padding: 0 !important;
  margin: 0 !important;
}

/* Ensure opaque dark slate opacity variants also remap cleanly on Travertine */
[data-theme="travertine"] .bg-slate-950\\/60,
[data-theme="travertine"] .bg-slate-950\\/80,
[data-theme="travertine"] .bg-slate-950\\/90,
[data-theme="travertine"] .bg-slate-900\\/50,
[data-theme="travertine"] .bg-slate-900\\/60,
[data-theme="travertine"] .bg-slate-900\\/70 {
  background-color: var(--bg-surface) !important;
  color: var(--text-primary) !important;
}

/* CRITICAL CONTRAST FIX: Solid CTA & Status Buttons MUST always keep pure white #FFFFFF text */
[data-theme="travertine"] button.bg-slate-900,
[data-theme="travertine"] button.bg-slate-800,
[data-theme="travertine"] button.bg-slate-700,
[data-theme="travertine"] a.bg-slate-900,
[data-theme="travertine"] a.bg-slate-800,
[data-theme="travertine"] button.bg-emerald-600,
[data-theme="travertine"] button.bg-emerald-700,
[data-theme="travertine"] button.bg-emerald-800,
[data-theme="travertine"] button.bg-teal-600,
[data-theme="travertine"] button.bg-teal-700,
[data-theme="travertine"] button.bg-sky-600,
[data-theme="travertine"] button.bg-sky-700,
[data-theme="travertine"] button.bg-indigo-600,
[data-theme="travertine"] button.bg-purple-600,
[data-theme="travertine"] button.bg-purple-700,
[data-theme="travertine"] button.bg-amber-600,
[data-theme="travertine"] button.bg-amber-700,
[data-theme="travertine"] button.bg-rose-600,
[data-theme="travertine"] button.bg-rose-700,
[data-theme="travertine"] button.bg-red-600,
[data-theme="travertine"] button.bg-red-700,
[data-theme="travertine"] .bg-emerald-600.text-white,
[data-theme="travertine"] .bg-emerald-700.text-white,
[data-theme="travertine"] .bg-emerald-800.text-white,
[data-theme="travertine"] .bg-purple-600.text-white,
[data-theme="travertine"] .bg-rose-600.text-white,
[data-theme="travertine"] .bg-rose-700.text-white,
[data-theme="travertine"] .bg-red-600.text-white,
[data-theme="travertine"] .bg-red-700.text-white,
[data-theme="travertine"] .bg-sky-600.text-white,
[data-theme="travertine"] .bg-amber-600.text-white,
[data-theme="travertine"] .btn-primary,
[data-theme="travertine"] .btn-submit,
[data-theme="travertine"] .neon-btn-primary,
[data-theme="travertine"] .submit-rpc-btn,
[data-theme="travertine"] .execute-screen-action-btn,
[data-theme="travertine"] .drawer-mutation-action-btn,
[data-theme="travertine"] .drawer-sheet-submit-btn {
  color: #FFFFFF !important;
}

[data-theme="travertine"] button.bg-slate-900,
[data-theme="travertine"] button.bg-slate-800,
[data-theme="travertine"] button.bg-slate-700,
[data-theme="travertine"] a.bg-slate-900,
[data-theme="travertine"] a.bg-slate-800 {
  background-color: var(--accent-cypress) !important;
  border-color: var(--accent-cypress) !important;
}

[data-theme="travertine"] button.bg-slate-900:hover,
[data-theme="travertine"] button.bg-slate-800:hover,
[data-theme="travertine"] button.bg-slate-700:hover {
  background-color: var(--accent-primary-hv) !important;
  border-color: var(--accent-primary-hv) !important;
}

/* POS Multi-Column KDS Board on Wide Desktop (1600px) */
.kds-station-columns-grid,
.kds-tickets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 14px;
  align-items: start;
}

@media (max-width: 767px) {
  .overflow-x-auto,
  .folio-table-container {
    max-width: 100% !important;
    overflow-x: auto !important;
    -webkit-overflow-scrolling: touch;
  }
  .pb-mobile-safe {
    padding-bottom: 96px !important;
  }
}

/* ============================================================================
   PERSISTENT LIGHT / DARK THEME TOGGLE BUTTON (ALL 4 PORTS)
   ============================================================================ */
.theme-toggle-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 32px;
  padding: 0 10px;
  background: var(--surface-2);
  border: 1px solid var(--border-subtle);
  border-radius: var(--radius-full);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 12px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
  transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
}
.theme-toggle-btn:hover {
  background: var(--surface-3);
  border-color: var(--border-strong);
  color: var(--text-primary);
}
.theme-toggle-btn .theme-toggle-icon {
  font-size: 13px;
  line-height: 1;
}
@media (max-width: 480px) {
  .theme-toggle-btn {
    padding: 0 8px;
    min-width: 32px;
  }
  .theme-toggle-btn .theme-toggle-label {
    display: none;
  }
}

/* ============================================================================
   DUSK CHARCOAL DARK — AUTOMATIC LIGHT-UTILITY REMAPPING & HIGH-CONTRAST PARITY
   Ensures ERP (:4100), POS/KDS (:4101), Staff PWA (:4102) & Guest SuperApp (:4103)
   render cleanly on #161513 canvas + #1F1D1A cards with #F3EFE7 ink in Dark mode.
   ============================================================================ */
[data-theme="dusk"] .bg-white,
[data-theme="dusk"] .bg-\\[\\#FFFFFF\\],
[data-theme="dusk"] .bg-\\[\\#ffffff\\],
[data-theme="obsidian"] .bg-white {
  background-color: var(--surface-1) !important;
  color: var(--text-primary) !important;
}
[data-theme="dusk"] .bg-slate-50,
[data-theme="dusk"] .bg-slate-50\\/50,
[data-theme="dusk"] .bg-slate-100,
[data-theme="dusk"] .bg-gray-50,
[data-theme="dusk"] .bg-gray-100,
[data-theme="dusk"] .bg-zinc-50,
[data-theme="dusk"] .bg-zinc-100,
[data-theme="dusk"] .bg-\\[\\#F7F5F0\\],
[data-theme="dusk"] .bg-\\[\\#EFECE5\\],
[data-theme="obsidian"] .bg-slate-50,
[data-theme="obsidian"] .bg-slate-100 {
  background-color: var(--surface-2) !important;
  color: var(--text-primary) !important;
}
[data-theme="dusk"] .bg-slate-200,
[data-theme="dusk"] .bg-gray-200,
[data-theme="dusk"] .hover\\:bg-slate-50:hover,
[data-theme="dusk"] .hover\\:bg-slate-100:hover,
[data-theme="dusk"] .hover\\:bg-slate-200:hover {
  background-color: var(--surface-3) !important;
}
[data-theme="dusk"] .border-slate-100,
[data-theme="dusk"] .border-slate-200,
[data-theme="dusk"] .border-slate-300,
[data-theme="dusk"] .border-gray-200,
[data-theme="dusk"] .border-gray-300,
[data-theme="dusk"] .border-zinc-200,
[data-theme="dusk"] .border-\\[\\#E6E0D5\\] {
  border-color: var(--border-subtle) !important;
}
[data-theme="dusk"] .divide-slate-200 > * + *,
[data-theme="dusk"] .divide-gray-200 > * + * {
  border-top-color: var(--border-hairline) !important;
}
[data-theme="dusk"] .text-slate-900,
[data-theme="dusk"] .text-slate-800,
[data-theme="dusk"] .text-gray-900,
[data-theme="dusk"] .text-gray-800,
[data-theme="dusk"] .text-zinc-900,
[data-theme="dusk"] .text-\\[\\#1C1A17\\] {
  color: var(--text-primary) !important;
}
[data-theme="dusk"] .text-slate-700,
[data-theme="dusk"] .text-slate-600,
[data-theme="dusk"] .text-gray-700,
[data-theme="dusk"] .text-gray-600,
[data-theme="dusk"] .text-\\[\\#635D53\\] {
  color: var(--text-secondary) !important;
}
[data-theme="dusk"] .text-slate-500,
[data-theme="dusk"] .text-gray-500 {
  color: var(--text-muted) !important;
}
[data-theme="dusk"] input,
[data-theme="dusk"] select,
[data-theme="dusk"] textarea {
  background-color: var(--surface-2);
  border-color: var(--border-subtle);
  color: var(--text-primary);
}
[data-theme="dusk"] input::placeholder,
[data-theme="dusk"] textarea::placeholder {
  color: var(--text-muted);
}
[data-theme="dusk"] table thead th {
  background-color: var(--surface-2);
  color: var(--text-secondary);
  border-color: var(--border-hairline);
}
[data-theme="dusk"] table tbody td {
  border-color: var(--border-hairline);
  color: var(--text-primary);
}
[data-theme="dusk"] .v2-canvas {
  --v2-bg: var(--bg-canvas);
  --v2-surface-1: var(--bg-surface);
  --v2-surface-2: var(--bg-subtle);
  --v2-surface-3: var(--surface-3);
  --v2-border: var(--border-hairline);
  --v2-border-strong: var(--border-strong);
  --v2-text-primary: var(--text-primary);
  --v2-text-secondary: var(--text-secondary);
  --v2-text-muted: var(--text-muted);
  --v2-accent: var(--accent-cypress);
  --v2-accent-strong: var(--accent-primary-hv);
}
[data-theme="dusk"] .v2-hero,
[data-theme="dusk"] .v2-panel,
[data-theme="dusk"] .v2-kpi-card {
  background: var(--bg-surface) !important;
  border: 1px solid var(--border-hairline) !important;
  color: var(--text-primary) !important;
  box-shadow: var(--shadow-card) !important;
}
[data-theme="dusk"] .v2-hero-title,
[data-theme="dusk"] .v2-panel-title,
[data-theme="dusk"] .v2-kpi-value {
  color: var(--text-primary) !important;
}
[data-theme="dusk"] .v2-hero-subtitle,
[data-theme="dusk"] .v2-panel-desc,
[data-theme="dusk"] .v2-kpi-label,
[data-theme="dusk"] .v2-kpi-meta {
  color: var(--text-secondary) !important;
}
[data-theme="dusk"] .v2-code-pill {
  background: var(--bg-subtle) !important;
  border: 1px solid var(--border-hairline) !important;
  color: var(--accent-cypress) !important;
}
[data-theme="dusk"] .atelier-sanitization-hatch {
  background: repeating-linear-gradient(
    -45deg,
    rgba(196, 147, 94, 0.16),
    rgba(196, 147, 94, 0.16) 5px,
    rgba(39, 36, 32, 0.72) 5px,
    rgba(39, 36, 32, 0.72) 10px
  );
  border: 1px dashed rgba(196, 147, 94, 0.48);
  color: var(--accent-bronze);
}

/* ============================================================================
   UNIVERSAL SINGLE-CANVAS ERP NORMALIZATION (ALL 192 SCREENS IDENTICAL SHELL)
   Eliminates outer white-box vs bare-canvas divergence so EXEC-01A, PMS-01,
   and all 192 screens share identical (32px, 24px) header coordinates,
   identical #F7F5F0/#161513 canvas, and crisp 1st-level white/surface cards.
   ============================================================================ */
main.portal-main-content {
  background: var(--bg-canvas) !important;
  padding: 24px 32px 48px 32px !important;
  min-height: calc(100dvh - 56px);
  box-sizing: border-box;
}
@media (max-width: 767px) {
  main.portal-main-content {
    padding: 16px 14px 96px 14px !important;
  }
}

/* Strip outer screen-level box wrappers so every screen sits directly on canvas */
main.portal-main-content > div,
main.portal-main-content > section,
main.portal-main-content > [data-testid^="screen-"],
main.portal-main-content > .v2-canvas,
main.portal-main-content > div > [data-testid^="screen-"] {
  background: transparent !important;
  border: none !important;
  box-shadow: none !important;
  padding: 0 !important;
  margin: 0 !important;
  border-radius: 0 !important;
  max-width: 100% !important;
}

/* Identical canonical page header coordinates & rhythm across all 192 screens */
main.portal-main-content .neon-page-header {
  display: flex !important;
  flex-wrap: wrap;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px 20px;
  padding: 0 0 18px 0 !important;
  margin: 0 0 22px 0 !important;
  background: transparent !important;
  border: none !important;
  border-bottom: 1px solid var(--border-hairline) !important;
  border-radius: 0 !important;
  box-shadow: none !important;
}
main.portal-main-content .neon-page-title-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
main.portal-main-content .neon-page-title {
  font-family: var(--font-display) !important;
  font-size: 24px !important;
  font-weight: 500 !important;
  line-height: 1.2 !important;
  letter-spacing: -0.015em;
  color: var(--text-primary) !important;
  margin: 0 !important;
}
main.portal-main-content .neon-page-subtitle {
  font-family: var(--font-sans) !important;
  font-size: 13px !important;
  line-height: 1.45 !important;
  color: var(--text-secondary) !important;
  margin: 6px 0 0 0 !important;
  max-width: 820px;
}

/* Promote 1st-level KPI & section cards inside stripped screen roots to crisp surface-1 (#FFFFFF / #1F1D1A) */
main.portal-main-content [data-testid^="screen-"] > .bg-slate-800,
main.portal-main-content [data-testid^="screen-"] > .bg-slate-800\\/90,
main.portal-main-content [data-testid^="screen-"] > .bg-slate-900,
main.portal-main-content [data-testid^="screen-"] > .grid > .bg-slate-800,
main.portal-main-content [data-testid^="screen-"] > .grid > .bg-slate-900,
main.portal-main-content [data-testid^="screen-"] > div > .bg-slate-800,
main.portal-main-content [data-testid^="screen-"] > div > .bg-slate-900 {
  background-color: var(--bg-surface) !important;
  border: 1px solid var(--border-hairline) !important;
  border-radius: 10px !important;
  box-shadow: var(--shadow-card) !important;
}

/* Prevent block/wing badges in Room Rack cards from wrapping onto 2 lines */
.v2-rack-card .v2-badge,
.v2-rack-card span[class*="badge"],
.tape-chart-container .v2-chip {
  white-space: nowrap !important;
  flex-shrink: 0 !important;
}

/* ============================================================================
   SPA-01: THERMAL CABIN × HOUR (09:00–22:00) GANTT TIMELINE
   ============================================================================ */
.spa-gantt-scroll {
  overflow-x: auto;
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  background: var(--bg-surface);
}

.spa-gantt-grid {
  min-width: 880px;
  display: flex;
  flex-direction: column;
}

.spa-gantt-header,
.spa-gantt-row {
  display: grid;
  grid-template-columns: 190px minmax(690px, 1fr);
  border-bottom: 1px solid var(--border-hairline);
}

.spa-gantt-row:last-child {
  border-bottom: none;
}

.spa-gantt-cabin-col {
  position: sticky;
  left: 0;
  z-index: 2;
  background: var(--bg-surface);
  border-right: 1px solid var(--border-hairline);
  padding: 10px 12px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 3px;
}

.spa-gantt-header .spa-gantt-cabin-col {
  background: var(--bg-subtle);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.03em;
}

.spa-gantt-hours-track {
  display: grid;
  grid-template-columns: repeat(13, minmax(0, 1fr));
  background: var(--bg-subtle);
}

.spa-gantt-hour-cell {
  padding: 8px 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--text-secondary);
  border-right: 1px solid var(--border-hairline);
  font-variant-numeric: tabular-nums;
}

.spa-gantt-hour-cell:last-child {
  border-right: none;
}

.spa-gantt-lane {
  position: relative;
  min-height: 58px;
  display: grid;
  grid-template-columns: repeat(13, minmax(0, 1fr));
  background: var(--bg-surface);
}

.spa-gantt-slot-bg {
  border-right: 1px dashed var(--border-hairline);
  min-height: 58px;
}

.spa-gantt-slot-bg:last-child {
  border-right: none;
}

.spa-gantt-appt-block {
  position: absolute;
  top: 7px;
  bottom: 7px;
  border-radius: 6px;
  padding: 4px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 11.5px;
  font-weight: 600;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
  z-index: 1;
  background: var(--accent-cypress);
  color: var(--tx-on-primary);
  border: 1px solid rgba(28, 26, 23, 0.14);
}

.spa-gantt-appt-block--warm {
  background: var(--accent-bronze);
  color: #ffffff;
}

.spa-gantt-appt-block--done {
  background: var(--bg-subtle);
  color: var(--text-primary);
  border: 1px solid var(--border-strong);
}

.spa-gantt-buffer-block {
  position: absolute;
  top: 10px;
  bottom: 10px;
  border-radius: 0 5px 5px 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  font-size: 10px;
  font-weight: 600;
  overflow: hidden;
  white-space: nowrap;
  z-index: 1;
}

/* ============================================================================
   TS-01: 24-PERIOD ANNUAL DEVREMÜLK MATRIX
   ============================================================================ */
.ts-matrix-panel {
  background: var(--bg-surface);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  padding: 16px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ts-quarter-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(265px, 1fr));
  gap: 12px;
}

.ts-quarter-card {
  background: var(--bg-subtle);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.ts-period-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.ts-period-cell {
  background: var(--bg-surface);
  border: 1px solid var(--border-hairline);
  border-left: 3px solid var(--border-strong);
  border-radius: var(--radius-sm);
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.ts-season--winter { border-left-color: var(--accent-cypress); }
.ts-season--spring { border-left-color: var(--status-ok); }
.ts-season--summer { border-left-color: var(--accent-bronze); }
.ts-season--autumn { border-left-color: var(--text-secondary); }
.ts-season--maint  { border-left-color: var(--status-warn); background: var(--status-warm-bg); }

/* ============================================================================
   EXEC-01B: LIVE SVG EXECUTIVE TELEMETRY VISUALIZATIONS
   ============================================================================ */
.exec-viz-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
  gap: 14px;
  margin: 12px 0;
}

.exec-viz-card {
  background: var(--bg-surface);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-md);
  padding: 16px;
  box-shadow: var(--shadow-card);
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-width: 0;
}

.exec-donut-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 16px;
}

.exec-legend-list {
  display: flex;
  flex-direction: column;
  gap: 7px;
  flex: 1;
  min-width: 150px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.exec-legend-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  color: var(--text-secondary);
}

.exec-legend-swatch {
  display: inline-block;
  width: 9px;
  height: 9px;
  border-radius: 2px;
  flex-shrink: 0;
}

.exec-pulse-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

@media (max-width: 520px) {
  .exec-pulse-grid {
    grid-template-columns: 1fr;
  }
}

.exec-pulse-item {
  background: var(--bg-subtle);
  border: 1px solid var(--border-hairline);
  border-radius: var(--radius-sm);
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
`;

export function getHospitalityDesignSystemCss(): string {
  return HOSPITALITY_DESIGN_SYSTEM_CSS;
}
