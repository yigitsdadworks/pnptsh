/**
 * @panoptesh/ui — Unified Hospitality Design System CSS Engine
 *
 * High-Craft, Production-Grade Stylesheet inspired by:
 * - ElektraWeb PMS (2D Blokaj Tape Chart, Color-Coded Room Rack, Multi-Window Folio, Night Audit)
 * - Amadeus Hospitality / Opera Cloud (Enterprise Shell, Executive God-View, Statutory Tables)
 * - Four Seasons / Rixos Thermal Resort SuperApps (Obsidian + Warm Gold + Geothermal Teal Luxury Aesthetic)
 * - Micros Symphony / Toast Touch POS, Course-Paced KDS & Staff Mobile PWA Workstations
 */

export const HOSPITALITY_DESIGN_SYSTEM_CSS = `
/* ==========================================================================
   1. DESIGN TOKENS & BASE RESET
   ========================================================================== */
:root {
  --bg-obsidian: #070b14;
  --bg-primary: #090d16;
  --bg-surface: #0f172a;
  --bg-elevated: #1e293b;
  --bg-glass: rgba(15, 23, 42, 0.85);
  --bg-card: #111827;
  --bg-card-hover: #172033;

  --border-subtle: #1e293b;
  --border-default: #334155;
  --border-strong: #475569;

  --text-primary: #f8fafc;
  --text-secondary: #cbd5e1;
  --text-muted: #94a3b8;
  --text-dim: #64748b;

  --accent-sky: #0284c7;
  --accent-sky-bright: #38bdf8;
  --accent-indigo: #4f46e5;
  --accent-indigo-bright: #818cf8;
  --accent-emerald: #10b981;
  --accent-emerald-bright: #34d399;
  --accent-teal: #14b8a6;
  --accent-teal-bright: #2dd4bf;
  --accent-gold: #f59e0b;
  --accent-gold-bright: #fbbf24;
  --accent-rose: #f43f5e;
  --accent-rose-bright: #fb7185;
  --accent-violet: #8b5cf6;
  --accent-violet-bright: #a78bfa;

  --font-sans: -apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  --font-mono: ui-monospace, SFMono-Regular, "JetBrains Mono", Menlo, Monaco, Consolas, monospace;

  --shadow-sm: 0 1px 2px 0 rgba(0, 0, 0, 0.35);
  --shadow-md: 0 4px 12px -2px rgba(0, 0, 0, 0.45), 0 2px 4px -2px rgba(0, 0, 0, 0.3);
  --shadow-lg: 0 10px 25px -4px rgba(0, 0, 0, 0.55), 0 4px 10px -4px rgba(0, 0, 0, 0.4);
  --shadow-xl: 0 20px 40px -8px rgba(0, 0, 0, 0.7), 0 8px 16px -6px rgba(0, 0, 0, 0.5);
  --shadow-glow-gold: 0 0 20px rgba(245, 158, 11, 0.25);
  --shadow-glow-teal: 0 0 20px rgba(20, 184, 166, 0.25);
  --shadow-glow-emerald: 0 0 16px rgba(16, 185, 129, 0.25);
}

*, *::before, *::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

html, body {
  min-height: 100%;
  background-color: var(--bg-primary);
  color: var(--text-primary);
  font-family: var(--font-sans);
  font-size: 13px;
  line-height: 1.45;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  font-variant-numeric: tabular-nums;
}

a {
  color: var(--accent-sky-bright);
  text-decoration: none;
  transition: color 0.15s ease, background-color 0.15s ease;
}

a:hover {
  color: #7dd3fc;
}

button, input, select, textarea {
  font-family: inherit;
  font-size: inherit;
  color: inherit;
}

button {
  cursor: pointer;
}

table {
  border-collapse: collapse;
  width: 100%;
  font-variant-numeric: tabular-nums;
}

/* Custom Scrollbars */
::-webkit-scrollbar, .scrollbar-thin::-webkit-scrollbar {
  width: 6px;
  height: 6px;
}
::-webkit-scrollbar-track, .scrollbar-thin::-webkit-scrollbar-track {
  background: rgba(15, 23, 42, 0.6);
}
::-webkit-scrollbar-thumb, .scrollbar-thin::-webkit-scrollbar-thumb {
  background: #334155;
  border-radius: 9999px;
}
::-webkit-scrollbar-thumb:hover, .scrollbar-thin::-webkit-scrollbar-thumb:hover {
  background: #475569;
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

/* Typography */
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
.font-bold, .bold { font-weight: 700; }
.font-extrabold { font-weight: 800; }
.italic { font-style: italic; }
.line-through { text-decoration: line-through; }
.uppercase { text-transform: uppercase; }
.tracking-tight { letter-spacing: -0.025em; }
.tracking-wide { letter-spacing: 0.025em; }
.tracking-wider { letter-spacing: 0.05em; }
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

/* Borders, Radius & Shadows */
.border { border: 1px solid var(--border-default); }
.border-2 { border: 2px solid var(--border-default); }
.border-b { border-bottom: 1px solid var(--border-default); }
.border-t { border-top: 1px solid var(--border-default); }
.border-l-2 { border-left: 2px solid var(--border-default); }
.border-l-4 { border-left: 4px solid var(--border-default); }
.border-dashed { border-style: dashed; }

.divide-y > * + * { border-top: 1px solid var(--border-subtle); }
.divide-slate-800 > * + * { border-top-color: #1e293b; }
.divide-slate-700\\/50 > * + *, .divide-slate-700\\/60 > * + * { border-top-color: rgba(51, 65, 85, 0.55); }

.rounded { border-radius: 0.25rem; }
.rounded-md { border-radius: 0.375rem; }
.rounded-lg { border-radius: 0.5rem; }
.rounded-xl { border-radius: 0.75rem; }
.rounded-2xl { border-radius: 1rem; }
.rounded-full { border-radius: 9999px; }

.shadow-sm { box-shadow: var(--shadow-sm); }
.shadow { box-shadow: 0 1px 3px 0 rgba(0, 0, 0, 0.4), 0 1px 2px -1px rgba(0, 0, 0, 0.4); }
.shadow-md { box-shadow: var(--shadow-md); }
.shadow-lg { box-shadow: var(--shadow-lg); }
.shadow-xl { box-shadow: var(--shadow-xl); }
.shadow-inner { box-shadow: inset 0 2px 4px 0 rgba(0, 0, 0, 0.35); }

.transition, .transition-all { transition: all 0.16s cubic-bezier(0.4, 0, 0.2, 1); }
.transition-colors { transition: color 0.15s ease, background-color 0.15s ease, border-color 0.15s ease; }

@keyframes panoptesh-pulse {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.55; }
}
@keyframes panoptesh-ping {
  75%, 100% { transform: scale(1.8); opacity: 0; }
}
.animate-pulse { animation: panoptesh-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
.animate-ping { animation: panoptesh-ping 1.2s cubic-bezier(0, 0, 0.2, 1) infinite; }

/* Color Palette — Backgrounds */
.bg-slate-950 { background-color: #020617; }
.bg-slate-950\\/80 { background-color: rgba(2, 6, 23, 0.8); }
.bg-slate-950\\/90 { background-color: rgba(2, 6, 23, 0.9); }
.bg-slate-900 { background-color: #0f172a; }
.bg-slate-900\\/70 { background-color: rgba(15, 23, 42, 0.7); }
.bg-slate-900\\/80 { background-color: rgba(15, 23, 42, 0.8); }
.bg-slate-800 { background-color: #1e293b; }
.bg-slate-800\\/80 { background-color: rgba(30, 41, 59, 0.8); }
.bg-slate-800\\/90 { background-color: rgba(30, 41, 59, 0.9); }
.bg-slate-700 { background-color: #334155; }

.bg-indigo-950 { background-color: #1e1b4b; }
.bg-indigo-950\\/60 { background-color: rgba(30, 27, 75, 0.6); }
.bg-indigo-900 { background-color: #312e81; }
.bg-indigo-900\\/40 { background-color: rgba(49, 46, 129, 0.4); }
.bg-indigo-900\\/50 { background-color: rgba(49, 46, 129, 0.5); }
.bg-indigo-900\\/60 { background-color: rgba(49, 46, 129, 0.6); }
.bg-indigo-700 { background-color: #4338ca; }
.bg-indigo-600 { background-color: #4f46e5; }
.bg-indigo-400 { background-color: #818cf8; }

.bg-sky-950, .bg-sky-950\\/40 { background-color: rgba(8, 47, 73, 0.75); }
.bg-sky-900\\/60 { background-color: rgba(12, 74, 110, 0.6); }
.bg-sky-700 { background-color: #0369a1; }
.bg-sky-600 { background-color: #0284c7; }
.bg-sky-400 { background-color: #38bdf8; }

.bg-blue-950 { background-color: #172554; }
.bg-blue-950\\/70 { background-color: rgba(23, 37, 84, 0.7); }
.bg-blue-900 { background-color: #1e3a8a; }
.bg-blue-600 { background-color: #2563eb; }

.bg-cyan-950 { background-color: #083344; }
.bg-cyan-950\\/70 { background-color: rgba(8, 51, 68, 0.7); }
.bg-cyan-950\\/80 { background-color: rgba(8, 51, 68, 0.8); }
.bg-cyan-900 { background-color: #164e63; }
.bg-cyan-900\\/50 { background-color: rgba(22, 78, 99, 0.5); }

.bg-emerald-950 { background-color: #022c22; }
.bg-emerald-950\\/40 { background-color: rgba(2, 44, 34, 0.45); }
.bg-emerald-950\\/60 { background-color: rgba(2, 44, 34, 0.65); }
.bg-emerald-900 { background-color: #064e3b; }
.bg-emerald-900\\/40 { background-color: rgba(6, 78, 59, 0.4); }
.bg-emerald-900\\/50 { background-color: rgba(6, 78, 59, 0.5); }
.bg-emerald-900\\/60 { background-color: rgba(6, 78, 59, 0.6); }
.bg-emerald-800 { background-color: #065f46; }
.bg-emerald-700 { background-color: #047857; }
.bg-emerald-600 { background-color: #059669; }
.bg-emerald-500 { background-color: #10b981; }
.bg-emerald-400 { background-color: #34d399; }

.bg-teal-950 { background-color: #042f2e; }
.bg-teal-950\\/60 { background-color: rgba(4, 47, 46, 0.6); }
.bg-teal-900 { background-color: #134e4a; }
.bg-teal-700 { background-color: #0f766e; }
.bg-teal-600 { background-color: #0d9488; }
.bg-teal-400 { background-color: #2dd4bf; }

.bg-amber-950 { background-color: #451a03; }
.bg-amber-950\\/40 { background-color: rgba(69, 26, 3, 0.45); }
.bg-amber-950\\/60 { background-color: rgba(69, 26, 3, 0.65); }
.bg-amber-950\\/80 { background-color: rgba(69, 26, 3, 0.8); }
.bg-amber-900 { background-color: #78350f; }
.bg-amber-900\\/50 { background-color: rgba(120, 53, 15, 0.5); }
.bg-amber-900\\/60 { background-color: rgba(120, 53, 15, 0.6); }
.bg-amber-800 { background-color: #92400e; }
.bg-amber-700 { background-color: #b45309; }
.bg-amber-600 { background-color: #d97706; }
.bg-amber-500 { background-color: #f59e0b; }
.bg-amber-400 { background-color: #fbbf24; }

.bg-rose-950 { background-color: #4c0519; }
.bg-rose-950\\/20 { background-color: rgba(76, 5, 25, 0.25); }
.bg-rose-950\\/40, .bg-red-950\\/40 { background-color: rgba(76, 5, 25, 0.45); }
.bg-rose-950\\/70 { background-color: rgba(76, 5, 25, 0.7); }
.bg-rose-950\\/80 { background-color: rgba(76, 5, 25, 0.8); }
.bg-rose-900 { background-color: #881337; }
.bg-rose-900\\/60 { background-color: rgba(136, 19, 55, 0.6); }
.bg-rose-800 { background-color: #9f1239; }
.bg-rose-700 { background-color: #be123c; }
.bg-rose-600 { background-color: #e11d48; }
.bg-rose-500 { background-color: #f43f5e; }
.bg-rose-400 { background-color: #fb7185; }

.bg-purple-950 { background-color: #3b0764; }
.bg-purple-950\\/40 { background-color: rgba(59, 7, 100, 0.45); }
.bg-purple-900 { background-color: #581c87; }
.bg-purple-900\\/50 { background-color: rgba(88, 28, 135, 0.5); }
.bg-purple-900\\/60 { background-color: rgba(88, 28, 135, 0.6); }
.bg-purple-800 { background-color: #6b21a8; }
.bg-purple-700 { background-color: #7e22ce; }
.bg-purple-600 { background-color: #9333ea; }
.bg-purple-400 { background-color: #c084fc; }

.bg-gradient-to-r { background-image: linear-gradient(to right, #0891b2, #2563eb); }

/* Color Palette — Text */
.text-white { color: #ffffff; }
.text-slate-100 { color: #f1f5f9; }
.text-slate-200 { color: #e2e8f0; }
.text-slate-300 { color: #cbd5e1; }
.text-slate-400 { color: #94a3b8; }
.text-slate-500 { color: #64748b; }
.text-slate-900 { color: #0f172a; }

.text-indigo-100 { color: #e0e7ff; }
.text-indigo-200 { color: #c7d2fe; }
.text-indigo-300 { color: #a5b4fc; }
.text-indigo-400 { color: #818cf8; }

.text-sky-200 { color: #bae6fd; }
.text-sky-300 { color: #7dd3fc; }
.text-sky-400, .text-blue { color: #38bdf8; }

.text-blue-100 { color: #dbeafe; }
.text-blue-200 { color: #bfdbfe; }
.text-blue-300 { color: #93c5fd; }
.text-blue-400 { color: #60a5fa; }

.text-cyan-100 { color: #cffafe; }
.text-cyan-200 { color: #a5f3fc; }
.text-cyan-300 { color: #67e8f9; }
.text-cyan-400 { color: #22d3ee; }

.text-emerald-100 { color: #d1fae5; }
.text-emerald-200 { color: #a7f3d0; }
.text-emerald-300, .text-emerald-300\\/80 { color: #6ee7b7; }
.text-emerald-400, .text-green, .text-success { color: #34d399; }
.text-emerald-500 { color: #10b981; }

.text-teal-200 { color: #99f6e4; }
.text-teal-300 { color: #5eead4; }
.text-teal-400 { color: #2dd4bf; }

.text-amber-100 { color: #fef3c7; }
.text-amber-200, .text-amber-200\\/90 { color: #fde68a; }
.text-amber-300, .text-amber-300\\/80, .text-yellow-300 { color: #fcd34d; }
.text-amber-400, .text-yellow-400, .text-amber, .text-warning { color: #fbbf24; }
.text-orange-300 { color: #fdba74; }

.text-rose-100 { color: #ffe4e6; }
.text-rose-200 { color: #fecdd3; }
.text-rose-300, .text-red-300, .text-pink-300 { color: #fda4af; }
.text-rose-400, .text-red { color: #fb7185; }

.text-purple-200 { color: #e9d5ff; }
.text-purple-300 { color: #d8b4fe; }
.text-purple-400 { color: #c084fc; }

/* Color Palette — Borders */
.border-slate-600 { border-color: #475569; }
.border-slate-700, .border-slate-700\\/80 { border-color: #334155; }
.border-slate-700\\/50, .border-slate-700\\/60 { border-color: rgba(51, 65, 85, 0.6); }
.border-slate-800, .border-slate-800\\/80 { border-color: #1e293b; }

.border-indigo-500\\/50 { border-color: rgba(99, 102, 241, 0.5); }
.border-indigo-600 { border-color: #4f46e5; }
.border-indigo-700, .border-indigo-700\\/50, .border-indigo-700\\/60 { border-color: #4338ca; }
.border-indigo-800, .border-indigo-800\\/50 { border-color: #3730a3; }
.border-indigo-900\\/40, .border-indigo-900\\/50, .border-indigo-900\\/60, .border-indigo-950, .border-indigo-950\\/80 { border-color: #312e81; }

.border-sky-600\\/60 { border-color: rgba(2, 132, 199, 0.6); }
.border-sky-700\\/50, .border-sky-700\\/60 { border-color: rgba(3, 105, 161, 0.6); }
.border-sky-900\\/40 { border-color: rgba(12, 74, 110, 0.5); }

.border-blue-500 { border-color: #3b82f6; }
.border-blue-600 { border-color: #2563eb; }
.border-blue-700 { border-color: #1d4ed8; }
.border-blue-800 { border-color: #1e40af; }

.border-cyan-400\\/50, .border-cyan-500 { border-color: #06b6d4; }
.border-cyan-600 { border-color: #0891b2; }
.border-cyan-700, .border-cyan-700\\/50 { border-color: #0e7490; }
.border-cyan-800 { border-color: #155e75; }

.border-emerald-500 { border-color: #10b981; }
.border-emerald-600, .border-emerald-600\\/60 { border-color: #059669; }
.border-emerald-700, .border-emerald-700\\/50, .border-emerald-700\\/60 { border-color: #047857; }
.border-emerald-800, .border-emerald-800\\/80, .border-emerald-900\\/40 { border-color: #065f46; }

.border-teal-600 { border-color: #0d9488; }
.border-teal-700 { border-color: #0f766e; }
.border-teal-800\\/80, .border-teal-900\\/40 { border-color: #115e59; }

.border-amber-500 { border-color: #f59e0b; }
.border-amber-600, .border-amber-600\\/50, .border-amber-600\\/60 { border-color: #d97706; }
.border-amber-700, .border-amber-700\\/50, .border-amber-700\\/60 { border-color: #b45309; }
.border-amber-800, .border-amber-900\\/40 { border-color: #92400e; }

.border-rose-500 { border-color: #f43f5e; }
.border-rose-600 { border-color: #e11d48; }
.border-rose-700, .border-rose-700\\/50 { border-color: #be123c; }
.border-rose-800, .border-red-800\\/60 { border-color: #9f1239; }
.border-rose-900, .border-rose-900\\/40, .border-rose-900\\/60 { border-color: #881337; }

.border-purple-500 { border-color: #a855f7; }
.border-purple-700, .border-purple-700\\/50, .border-purple-700\\/60 { border-color: #7e22ce; }
.border-purple-800, .border-purple-800\\/40, .border-purple-800\\/60, .border-purple-800\\/80, .border-purple-900\\/40 { border-color: #6b21a8; }

/* Hover & Focus Utility States */
.hover\\:bg-slate-600:hover { background-color: #475569; }
.hover\\:bg-slate-700:hover { background-color: #334155; }
.hover\\:bg-slate-800:hover, .hover\\:bg-slate-800\\/50:hover { background-color: #1e293b; }
.hover\\:bg-slate-900:hover, .hover\\:bg-slate-900\\/60:hover { background-color: #0f172a; }
.hover\\:bg-indigo-500:hover { background-color: #6366f1; }
.hover\\:bg-indigo-600:hover { background-color: #4f46e5; }
.hover\\:bg-sky-500:hover { background-color: #0ea5e9; }
.hover\\:bg-sky-600:hover { background-color: #0284c7; }
.hover\\:bg-blue-500:hover { background-color: #3b82f6; }
.hover\\:bg-emerald-500:hover { background-color: #10b981; }
.hover\\:bg-emerald-600:hover { background-color: #059669; }
.hover\\:bg-emerald-700:hover { background-color: #047857; }
.hover\\:bg-teal-500:hover { background-color: #14b8a6; }
.hover\\:bg-teal-600:hover { background-color: #0d9488; }
.hover\\:bg-amber-500:hover { background-color: #f59e0b; }
.hover\\:bg-amber-600:hover { background-color: #d97706; }
.hover\\:bg-amber-700:hover { background-color: #b45309; }
.hover\\:bg-rose-500:hover { background-color: #f43f5e; }
.hover\\:bg-rose-600:hover { background-color: #e11d48; }
.hover\\:bg-rose-700:hover { background-color: #be123c; }
.hover\\:bg-purple-500:hover { background-color: #a855f7; }
.hover\\:bg-purple-600:hover { background-color: #9333ea; }
.hover\\:bg-purple-700:hover { background-color: #7e22ce; }
.hover\\:text-white:hover { color: #ffffff; }
.hover\\:text-slate-300:hover { color: #cbd5e1; }
.hover\\:text-indigo-200:hover { color: #c7d2fe; }
.hover\\:underline:hover { text-decoration: underline; }

.focus\\:outline-none:focus { outline: none; }
.focus\\:border-indigo-500:focus { border-color: #6366f1; }
.focus\\:ring-1:focus { box-shadow: 0 0 0 2px rgba(99, 102, 241, 0.45); }

/* ==========================================================================
   3. COMMON BADGES, PILLS, BUTTONS & CARDS
   ========================================================================== */
.badge, .pill, .status-pill, .telemetry-pill, .meta-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 2px 8px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  background: #1e293b;
  color: #cbd5e1;
  border: 1px solid #334155;
  white-space: nowrap;
}

.badge-green, .tone-green, .pill.tone-green, .badge-verified, .badge-safe, .badge-balanced,
.status-checked-in, .status-completed, .status-ready, .status-open, .status-settled,
.status-home_resort, .status-deposited_rci, .condition-inspected, .condition-clean {
  background: rgba(6, 78, 59, 0.75);
  color: #6ee7b7;
  border-color: #059669;
}

.badge-blue, .tone-blue, .pill.tone-blue, .badge-terminal, .badge-thermal,
.status-confirmed, .status-in_progress, .status-broadcasting, .status-unlocked, .status-parked {
  background: rgba(12, 74, 110, 0.75);
  color: #7dd3fc;
  border-color: #0284c7;
}

.badge-amber, .tone-amber, .pill.tone-amber, .badge-warning, .badge-gold, .badge-effort,
.status-staged, .status-pending, .status-hold, .status-retrieving, .status-requested,
.condition-cleaning_in_progress, .condition-dirty {
  background: rgba(120, 53, 15, 0.75);
  color: #fcd34d;
  border-color: #d97706;
}

.badge-red, .tone-red, .pill.tone-red, .badge-danger, .status-blocked, .status-failed, .status-error {
  background: rgba(136, 19, 55, 0.75);
  color: #fda4af;
  border-color: #e11d48;
}

.badge-token, .badge-offline-queue, .badge-rooms-count, .badge-checks-count, .badge-tickets-count {
  background: rgba(49, 46, 129, 0.7);
  color: #c7d2fe;
  border-color: #4f46e5;
}

/* Interactive Buttons */
.btn, .btn-submit, .execute-screen-action-btn, .submit-rpc-btn, .drawer-mutation-action-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: 6px;
  font-size: 12px;
  font-weight: 600;
  border: 1px solid transparent;
  background: #1e293b;
  color: #f8fafc;
  transition: all 0.15s ease;
  cursor: pointer;
  user-select: none;
}

.btn:hover, .btn-submit:hover {
  transform: translateY(-1px);
  box-shadow: var(--shadow-sm);
}

.btn:active, .btn-submit:active {
  transform: translateY(0);
}

.btn-primary, .btn-submit, .execute-screen-action-btn, .submit-rpc-btn, .drawer-mutation-action-btn {
  background: linear-gradient(135deg, #0284c7 0%, #2563eb 100%);
  color: #ffffff;
  border-color: #38bdf8;
}

.btn-primary:hover, .btn-submit:hover, .execute-screen-action-btn:hover, .submit-rpc-btn:hover {
  background: linear-gradient(135deg, #0369a1 0%, #1d4ed8 100%);
}

.btn-secondary {
  background: #1e293b;
  color: #e2e8f0;
  border-color: #475569;
}

.btn-secondary:hover {
  background: #334155;
  color: #ffffff;
}

.btn-highlight, .btn-unlock-key, .btn-action-fire {
  background: linear-gradient(135deg, #d97706 0%, #f59e0b 100%);
  color: #090d16;
  font-weight: 700;
  border-color: #fbbf24;
}

.btn-book-slot, .btn-express-checkout, .btn-action-fiscal {
  background: linear-gradient(135deg, #059669 0%, #10b981 100%);
  color: #ffffff;
  font-weight: 700;
  border-color: #34d399;
}

.btn-danger, .btn-danger-outline, .btn-ack-interlock {
  background: rgba(159, 18, 57, 0.35);
  color: #fda4af;
  border-color: #f43f5e;
}

.btn-danger:hover, .btn-danger-outline:hover, .btn-ack-interlock:hover {
  background: #e11d48;
  color: #ffffff;
}

.btn-sm {
  padding: 4px 10px;
  font-size: 11px;
}

/* ==========================================================================
   4. ELEKTRAWEB / AMADEUS PMS & ENTERPRISE ERP COMPONENT STYLES
   ========================================================================== */

.pms-screen, .exec-screen, .fin-screen, .rms-screen, .mice-screen, .hr-screen, .rpt-screen,
.tape-chart-container, .express-checkin-container, .folio-studio-container, .night-audit-container,
.god-view-container, .bi-copilot-container, .department-hub-container, .multi-vkn-container,
.bank-pos-logo-container, .elektra-cutover-container, .report-studio-container,
.rms-channel-container, .mice-beo-container, .hr-pdks-container, .med-ftr-clinic-container,
.kids-club-recreation-container, .retail-leasing-container, .cmms-utility-screen,
.industrial-laundry-screen, .security-anpr-screen, .policy-governance-screen {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
  max-width: 1600px;
  margin: 0 auto;
  width: 100%;
}

/* Screen Headers */
.tape-chart-header, .checkin-header, .folio-header, .night-audit-header,
.god-view-header, .hub-header, .screen-header, .canonical-screen-header {
  background: linear-gradient(180deg, #111c33 0%, #0b1324 100%);
  border: 1px solid #1e293b;
  border-left: 4px solid #38bdf8;
  border-radius: 10px;
  padding: 14px 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  box-shadow: var(--shadow-md);
}

.title-row, .header-main {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.title-row h1, .header-main h1, .screen-title {
  font-size: 17px;
  font-weight: 800;
  color: #f8fafc;
  letter-spacing: -0.01em;
}

.subtitle, .sub-title {
  font-size: 12px;
  color: #94a3b8;
  font-weight: 500;
}

/* WAN Lease & Statutory Badges */
.lease-badge, .kbs-pill, .gib-badge, .trial-balance-badge {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 6px 12px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 600;
  font-family: var(--font-mono);
}

.lease-normal, .gib-badge, .trial-balance-badge.badge-balanced {
  background: rgba(6, 78, 59, 0.45);
  border: 1px solid #059669;
  color: #6ee7b7;
}

.lease-partitioned, .kbs-pill.status-staged {
  background: rgba(120, 53, 15, 0.5);
  border: 1px solid #d97706;
  color: #fcd34d;
}

.lease-icon, .kbs-indicator {
  color: #10b981;
  font-size: 10px;
}

/* Lock-Off Coupling DAG Brackets */
.lockoff-dag-section, .tape-timeline-section, .room-rack-section,
.mrz-summary-card, .room-assignment-card, .waterfall-breakdown-section, .waterfall-section,
.audit-stages-section {
  background: #0d1526;
  border: 1px solid #1e293b;
  border-radius: 10px;
  padding: 14px 16px;
  box-shadow: var(--shadow-sm);
}

.lockoff-dag-section h3, .room-rack-section h3, .mrz-summary-card h3,
.room-assignment-card h3, .waterfall-breakdown-section h3, .audit-stages-section h3 {
  font-size: 13px;
  font-weight: 700;
  color: #38bdf8;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  margin-bottom: 10px;
}

.lockoff-brackets-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 12px;
}

.bracket-card, .lockoff-bracket-card {
  background: #111c32;
  border: 1px solid #263554;
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  transition: transform 0.15s ease, border-color 0.15s ease;
}

.bracket-card:hover, .lockoff-bracket-card:hover {
  transform: translateY(-1px);
  border-color: #38bdf8;
}

.bracket-blocked {
  border-left: 4px solid #f59e0b;
  background: linear-gradient(90deg, rgba(120, 53, 15, 0.22) 0%, #111c32 100%);
}

.bracket-open {
  border-left: 4px solid #10b981;
  background: linear-gradient(90deg, rgba(6, 78, 59, 0.22) 0%, #111c32 100%);
}

.bracket-bracket {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-mono);
  font-weight: 700;
  color: #f1f5f9;
  font-size: 12px;
}

.bracket-left, .bracket-right {
  color: #38bdf8;
  font-size: 15px;
}

.bracket-notes {
  color: #94a3b8;
  font-size: 11px;
}

/* 2D Blokaj Tape Chart Timeline Table (ElektraWeb Calendar Style) */
.tape-timeline-table {
  width: 100%;
  border-collapse: separate;
  border-spacing: 0;
  background: #090f1d;
  border: 1px solid #1e293b;
  border-radius: 8px;
  overflow: hidden;
  font-size: 12px;
}

.tape-timeline-table th,
.tape-timeline-table td {
  padding: 8px 10px;
  border-bottom: 1px solid #1e293b;
  border-right: 1px solid #162033;
  text-align: left;
  vertical-align: middle;
}

.tape-timeline-table thead th {
  background: #111a2e;
  color: #94a3b8;
  font-weight: 700;
  font-size: 11px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  position: sticky;
  top: 0;
  z-index: 2;
}

.tape-timeline-table th:first-child,
.tape-timeline-table td:first-child {
  position: sticky;
  left: 0;
  background: #0f172a;
  z-index: 1;
  font-weight: 700;
  border-right: 2px solid #334155;
}

.tape-timeline-table tbody tr:hover td {
  background: rgba(30, 41, 59, 0.45);
}

.tape-res-bar {
  display: inline-flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  width: 100%;
  padding: 4px 10px;
  border-radius: 9999px;
  font-size: 11px;
  font-weight: 700;
  color: #ffffff;
  cursor: pointer;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.35);
  transition: transform 0.12s ease, box-shadow 0.12s ease, filter 0.12s ease;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.tape-res-bar:hover {
  transform: translateY(-1px) scale(1.01);
  filter: brightness(1.1);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
}

.tape-res-bar.status-checked-in {
  background: linear-gradient(90deg, #059669 0%, #10b981 100%);
  border: 1px solid #34d399;
}

.tape-res-bar.status-confirmed {
  background: linear-gradient(90deg, #0284c7 0%, #38bdf8 100%);
  border: 1px solid #7dd3fc;
}

.tape-res-bar.status-vip {
  background: linear-gradient(90deg, #b45309 0%, #f59e0b 100%);
  border: 1px solid #fde68a;
  color: #090d16;
}

.tape-res-bar.status-devremulk {
  background: linear-gradient(90deg, #6d28d9 0%, #8b5cf6 100%);
  border: 1px solid #c4b5fd;
}

.tape-res-bar.status-b2b {
  background: linear-gradient(90deg, #3730a3 0%, #6366f1 100%);
  border: 1px solid #a5b4fc;
}

/* ElektraWeb Room Rack Grid & Unit Cards */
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
  background: linear-gradient(180deg, #131d33 0%, #0c1424 100%);
  border: 1px solid #263554;
  border-top: 4px solid #475569;
  border-radius: 10px;
  padding: 12px 14px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  cursor: pointer;
  transition: transform 0.15s ease, box-shadow 0.15s ease, border-color 0.15s ease;
  position: relative;
}

.unit-card:hover, .room-cell:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-md);
  border-color: #38bdf8;
}

.room-cell.tone-green, .unit-card.tone-green {
  border-top-color: #10b981;
}

.room-cell.tone-blue, .unit-card.tone-blue {
  border-top-color: #0ea5e9;
}

.room-cell.tone-amber, .unit-card.tone-amber {
  border-top-color: #f59e0b;
}

.room-cell.tone-red, .unit-card.tone-red {
  border-top-color: #f43f5e;
}

.room-cell.cell-selected, .unit-card.cell-selected {
  box-shadow: 0 0 0 2px #38bdf8, var(--shadow-md);
}

.unit-header, .room-cell-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.unit-code, .room-number {
  font-size: 16px;
  font-weight: 800;
  font-family: var(--font-mono);
  color: #ffffff;
}

.unit-block, .room-block {
  font-size: 10px;
  font-weight: 600;
  color: #94a3b8;
  background: #1e293b;
  padding: 2px 6px;
  border-radius: 4px;
}

.unit-type-row, .room-type {
  font-size: 11px;
  color: #cbd5e1;
  font-weight: 500;
}

.orthogonal-status-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 6px;
  background: rgba(9, 13, 22, 0.55);
  padding: 6px;
  border-radius: 6px;
  border: 1px solid #1e293b;
}

.status-axis {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.axis-label {
  font-size: 9px;
  text-transform: uppercase;
  color: #64748b;
  font-weight: 700;
}

.axis-val {
  font-size: 11px;
  font-family: var(--font-mono);
  font-weight: 700;
  color: #e2e8f0;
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
  border-radius: 5px;
  font-size: 10px;
  font-family: var(--font-mono);
  font-weight: 700;
  width: 100%;
  text-align: center;
}

.checkin-ready-tag {
  font-size: 11px;
  font-weight: 700;
  color: #34d399;
}

.lockoff-indicator, .lockoff-micro-tag {
  font-size: 10px;
  font-family: var(--font-mono);
  color: #a5b4fc;
  background: rgba(49, 46, 129, 0.35);
  border: 1px solid rgba(99, 102, 241, 0.4);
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
  background: #111c32;
  border: 1px solid #1e293b;
  border-radius: 6px;
  padding: 8px 12px;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.field-label, .spec-label {
  font-size: 10px;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: #94a3b8;
  font-weight: 600;
}

.field-value, .spec-val {
  font-size: 13px;
  color: #f8fafc;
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
  background: #111c32;
  border: 1px solid #263554;
  margin-bottom: 8px;
  font-size: 12px;
}

.escrow-highlight {
  color: #34d399;
  font-family: var(--font-mono);
  font-weight: 700;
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
  background: linear-gradient(180deg, #131d33 0%, #0b1324 100%);
  border: 1px solid #263554;
  border-top: 3px solid #38bdf8;
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  cursor: pointer;
  transition: transform 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease;
  font-variant-numeric: tabular-nums;
}

.folio-window-card:hover {
  transform: translateY(-2px);
  border-color: #38bdf8;
  box-shadow: var(--shadow-md);
}

.folio-window-card.window-active {
  border-color: #10b981;
  border-top-color: #10b981;
  box-shadow: 0 0 0 1px #10b981, var(--shadow-md);
}

.window-card-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.window-card-header h4 {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
}

.window-badge {
  background: #1e293b;
  color: #38bdf8;
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  padding: 2px 7px;
  border-radius: 4px;
  flex-shrink: 0;
}

.vkn-header-box {
  background: rgba(9, 13, 22, 0.65);
  border: 1px solid #1e293b;
  border-radius: 6px;
  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.vkn-label {
  font-size: 10px;
  color: #64748b;
  text-transform: uppercase;
}

.vkn-value {
  font-size: 12px;
  color: #fcd34d;
}

.vkn-title {
  font-size: 11px;
  color: #cbd5e1;
}

.vkn-rule-pill {
  font-size: 10px;
  color: #6ee7b7;
  background: rgba(6, 78, 59, 0.35);
  border: 1px solid rgba(16, 185, 129, 0.35);
  padding: 3px 8px;
  border-radius: 4px;
  text-align: center;
  font-weight: 600;
}

/* 8-Step Waterfall Table */
.waterfall-table-wrapper, .folio-table-container {
  overflow-x: auto;
  border: 1px solid #1e293b;
  border-radius: 8px;
  background: #090f1d;
}

.waterfall-table th, .waterfall-table td,
.folio-table th, .folio-table td,
.live-data-table th, .live-data-table td,
.primary-screen-live-ledger-table th, .primary-screen-live-ledger-table td {
  padding: 9px 12px;
  border-bottom: 1px solid #1e293b;
  text-align: left;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
}

.waterfall-table thead th, .folio-table thead th,
.live-data-table thead th, .primary-screen-live-ledger-table thead th {
  background: #111a2e;
  color: #94a3b8;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.waterfall-table tbody tr:hover, .folio-table tbody tr:hover,
.live-data-table tbody tr:hover, .primary-screen-live-ledger-table tbody tr:hover {
  background: rgba(30, 41, 59, 0.45);
}

.row-subtotal {
  background: rgba(30, 41, 59, 0.55);
}

.row-grand-total {
  background: rgba(6, 78, 59, 0.25);
  font-size: 13px;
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
  background: #111c32;
  border: 1px solid #1e293b;
  border-left: 4px solid #10b981;
  border-radius: 8px;
}

.stage-left {
  display: flex;
  align-items: center;
  gap: 12px;
}

.stage-num-badge {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: #064e3b;
  color: #6ee7b7;
  font-family: var(--font-mono);
  font-weight: 800;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.stage-title {
  font-size: 13px;
  font-weight: 700;
  color: #f8fafc;
}

.stage-desc {
  font-size: 11px;
  color: #94a3b8;
}

.stage-right {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--font-mono);
  font-size: 11px;
  color: #cbd5e1;
}

/* Collapsible Developer / Workbench Drawer (Compact 34px Bar) */
details.portal-workbench-drawer,
details.inspector-drawer {
  background: #0b1120;
  border: 1px solid #1e293b;
  border-radius: 8px;
  margin-top: 12px;
  overflow: hidden;
  transition: all 0.2s ease;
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
  font-size: 11px;
  font-weight: 700;
  font-family: var(--font-mono);
  color: #94a3b8;
  background: linear-gradient(90deg, #0f172a 0%, #111c33 100%);
  list-style: none;
}

details.portal-workbench-drawer > summary::-webkit-details-marker,
details.inspector-drawer > summary::-webkit-details-marker {
  display: none;
}

details.portal-workbench-drawer > summary:hover,
details.inspector-drawer > summary:hover {
  color: #f8fafc;
  background: #1e293b;
}

details.portal-workbench-drawer[open] > summary,
details.inspector-drawer[open] > summary {
  border-bottom: 1px solid #1e293b;
  color: #38bdf8;
}

.live-stateful-workbench {
  padding: 12px 14px;
  background: #090f1d;
  border: 1px solid #1e293b;
  border-radius: 8px;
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
  background: #0f172a;
  border: 1px solid #334155;
  border-radius: 6px;
  padding: 6px 10px;
  color: #f8fafc;
  font-size: 12px;
}

/* ==========================================================================
   5. GUEST & DEVREMÜLK CO-OWNER SUPERAPP STYLES (LUXURY THERMAL RESORT)
   ========================================================================== */
.superapp-container {
  max-width: 1280px;
  margin: 0 auto;
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 20px;
  background: radial-gradient(circle at top right, rgba(20, 184, 166, 0.12), transparent 45%),
              radial-gradient(circle at top left, rgba(245, 158, 11, 0.1), transparent 40%),
              #0b1120;
  border-radius: 16px;
}

.superapp-header, .superapp-hero {
  background: linear-gradient(135deg, rgba(15, 23, 42, 0.92) 0%, rgba(19, 78, 74, 0.55) 100%);
  border: 1px solid rgba(245, 158, 11, 0.35);
  border-radius: 14px;
  padding: 18px 22px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  box-shadow: var(--shadow-lg), var(--shadow-glow-gold);
}

.superapp-brand {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.superapp-brand .brand-title {
  font-size: 18px;
  font-weight: 800;
  color: #fbbf24;
  letter-spacing: 0.03em;
}

.user-greeting {
  font-size: 14px;
  color: #e2e8f0;
  font-weight: 500;
}

.room-pill {
  background: rgba(20, 184, 166, 0.2);
  border: 1px solid #14b8a6;
  color: #5eead4;
  padding: 6px 14px;
  border-radius: 9999px;
  font-weight: 700;
  font-size: 12px;
}

.superapp-tabs-bar, .superapp-nav-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  padding: 8px;
  background: rgba(15, 23, 42, 0.85);
  border: 1px solid #1e293b;
  border-radius: 12px;
}

.superapp-card {
  background: linear-gradient(180deg, rgba(30, 41, 59, 0.75) 0%, rgba(15, 23, 42, 0.9) 100%);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(71, 85, 105, 0.5);
  border-radius: 14px;
  padding: 20px;
  box-shadow: var(--shadow-md);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.superapp-card .card-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 12px;
  border-bottom: 1px solid rgba(51, 65, 85, 0.6);
}

.superapp-card .card-header h3 {
  font-size: 15px;
  font-weight: 800;
  color: #f8fafc;
}

/* Digital Key Card (APP-02) */
.digital-key-card {
  border-color: rgba(245, 158, 11, 0.45);
}

.digital-key-card .card-body {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}

.key-graphics {
  display: flex;
  align-items: center;
  gap: 16px;
}

.key-icon {
  width: 56px;
  height: 56px;
  border-radius: 14px;
  background: radial-gradient(circle, rgba(245, 158, 11, 0.35) 0%, rgba(120, 53, 15, 0.4) 100%);
  border: 1px solid #f59e0b;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 26px;
  box-shadow: var(--shadow-glow-gold);
}

.key-details {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.assigned-unit {
  font-size: 16px;
  color: #ffffff;
}

.key-type {
  font-size: 12px;
  color: #fcd34d;
}

/* Thermal Bath Slot Booker (APP-03) */
.bath-slots-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}

.bath-slot-card {
  background: linear-gradient(160deg, #0f1f2e 0%, #09131d 100%);
  border: 1px solid rgba(20, 184, 166, 0.4);
  border-radius: 12px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
}

.bath-slot-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-glow-teal);
  border-color: #2dd4bf;
}

.slot-name {
  font-size: 14px;
  color: #5eead4;
}

.slot-time {
  font-size: 12px;
  color: #cbd5e1;
}

.slot-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.checkout-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px solid #1e293b;
}

/* Devremülk Owner Governance Panels (APP-06..08) */
.owner-portal-card .card-body {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
  gap: 14px;
}

.owner-grid-panel, .rci-panel, .rental-payout-panel, .deed-card, .assembly-card {
  background: rgba(11, 17, 32, 0.85);
  border: 1px solid #263554;
  border-top: 3px solid #f59e0b;
  border-radius: 10px;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.owner-grid-panel h4 {
  font-size: 13px;
  font-weight: 700;
  color: #fbbf24;
  margin-bottom: 4px;
}

.telemetry-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 5px 0;
  border-bottom: 1px dashed rgba(51, 65, 85, 0.5);
  font-size: 12px;
}

.telemetry-row:last-child {
  border-bottom: none;
}

.telemetry-row .label {
  color: #94a3b8;
}

.telemetry-row .val {
  color: #f8fafc;
}

.deed-cards-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(280px, 1fr));
  gap: 12px;
}

.vote-btn-group {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

/* ==========================================================================
   6. TOUCH POS, COURSE-PACED KDS & STAFF MOBILE PWA STYLES
   ========================================================================== */
.pos-workstation-layout, .touch-pos-terminal-container, .kds-board-container,
.maid-turnover-screen, .maid-turnover-container, .valet-pool-combined-screen {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 14px;
}

.pos-top-bar, .kds-header, .pwa-header {
  background: #0f172a;
  border: 1px solid #1e293b;
  border-radius: 10px;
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
  padding: 5px 12px;
  border-radius: 9999px;
  background: rgba(6, 78, 59, 0.6);
  border: 1px solid #10b981;
  color: #6ee7b7;
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
}

.fiscal-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #10b981;
  box-shadow: 0 0 6px #10b981;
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
  background: #0f172a;
  border: 1px solid #1e293b;
  border-radius: 10px;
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
  background: #1e293b;
  border: 1px solid #334155;
  border-radius: 8px;
  padding: 12px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
  transition: transform 0.12s ease, border-color 0.12s ease;
}

.pos-menu-tile:hover {
  transform: translateY(-2px);
  border-color: #38bdf8;
}

.check-header, .pos-live-checks-header, .kds-live-tickets-header, .buffet-widget-header,
.minibar-header, .valet-header, .pool-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-bottom: 8px;
  border-bottom: 1px solid #1e293b;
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
  background: #111c32;
  border: 1px solid #1e293b;
  border-radius: 6px;
}

.check-summary-footer {
  border-top: 1px solid #334155;
  padding-top: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.summary-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #cbd5e1;
}

.summary-row.total-row {
  font-size: 15px;
  font-weight: 800;
  color: #34d399;
  padding-top: 4px;
}

.nfc-wristband-panel {
  background: linear-gradient(135deg, #111c33 0%, #0d2838 100%);
  border: 1px solid #0284c7;
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.tap-target-area {
  border: 1px dashed #38bdf8;
  border-radius: 8px;
  padding: 14px;
  text-align: center;
  background: rgba(2, 132, 199, 0.1);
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

.pos-live-check-card, .kds-ticket-card, .kds-live-ticket-card,
.turnover-card, .live-room-card, .valet-vehicle-card, .pool-card {
  background: #111c32;
  border: 1px solid #263554;
  border-top: 3px solid #38bdf8;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.eighty-six-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.eighty-six-pill {
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 11px;
  font-weight: 700;
  background: rgba(120, 53, 15, 0.65);
  color: #fcd34d;
  border: 1px solid #d97706;
}

.eighty-six-pill.depleted {
  background: rgba(136, 19, 55, 0.75);
  color: #fda4af;
  border-color: #f43f5e;
}

.minibar-grid, .minibar-items-grid, .pool-plant-grid, .sensor-readings-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 10px;
}

.minibar-tap-card, .sensor-card {
  background: #111c32;
  border: 1px solid #263554;
  border-radius: 8px;
  padding: 12px;
  display: flex;
  flex-direction: column;
  gap: 6px;
  cursor: pointer;
  transition: transform 0.12s ease, border-color 0.12s ease;
}

.minibar-tap-card:hover, .sensor-card:hover {
  transform: translateY(-2px);
  border-color: #2dd4bf;
}

.backwash-alert-banner {
  background: rgba(136, 19, 55, 0.45);
  border: 1px solid #f43f5e;
  border-left: 4px solid #f43f5e;
  border-radius: 8px;
  padding: 12px 14px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  color: #ffe4e6;
}

/* ==========================================================================
   7. INTERACTIVE TOAST & MODAL OVERLAY STYLES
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
    transform: translateX(24px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateX(0) scale(1);
  }
}

.panoptesh-toast {
  pointer-events: auto;
  background: rgba(15, 23, 42, 0.96);
  backdrop-filter: blur(10px);
  border: 1px solid #334155;
  border-left: 4px solid #10b981;
  border-radius: 10px;
  padding: 12px 14px;
  color: #f8fafc;
  box-shadow: var(--shadow-xl);
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
  font-size: 12px;
  animation: panoptesh-toast-in 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}

.panoptesh-toast.toast-amber {
  border-left-color: #f59e0b;
}

.panoptesh-toast.toast-error {
  border-left-color: #f43f5e;
}

.panoptesh-toast.toast-info {
  border-left-color: #38bdf8;
}

.panoptesh-modal-backdrop, .omnibox-modal-overlay, .portal-contextual-drawer-overlay {
  position: fixed;
  inset: 0;
  z-index: 9990;
  background: rgba(2, 6, 23, 0.78);
  backdrop-filter: blur(6px);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
}

.panoptesh-modal-card, .omnibox-modal-dialog {
  background: linear-gradient(180deg, #131d33 0%, #0b1120 100%);
  border: 1px solid #334155;
  border-top: 3px solid #38bdf8;
  border-radius: 14px;
  max-width: 580px;
  width: 100%;
  max-height: 88vh;
  overflow-y: auto;
  padding: 20px;
  box-shadow: var(--shadow-xl);
  display: flex;
  flex-direction: column;
  gap: 14px;
  color: #f8fafc;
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
  border-radius: 12px;
  background: rgba(15, 23, 42, 0.95);
  backdrop-filter: blur(14px);
  color: #f8fafc;
  box-shadow: var(--shadow-xl);
  border-left: 4px solid #10b981;
  border-top: 1px solid rgba(148, 163, 184, 0.22);
  border-right: 1px solid rgba(148, 163, 184, 0.22);
  border-bottom: 1px solid rgba(148, 163, 184, 0.22);
  animation: panoptesh-toast-in 0.22s cubic-bezier(0.16, 1, 0.3, 1);
}

.panoptesh-toast-card[data-tone="success"] {
  border-left-color: #10b981;
  background: linear-gradient(135deg, rgba(6, 78, 59, 0.92), rgba(15, 23, 42, 0.96));
}

.panoptesh-toast-card[data-tone="info"] {
  border-left-color: #0ea5e9;
  background: linear-gradient(135deg, rgba(12, 74, 110, 0.92), rgba(15, 23, 42, 0.96));
}

.panoptesh-toast-card[data-tone="warning"] {
  border-left-color: #f59e0b;
  background: linear-gradient(135deg, rgba(120, 53, 15, 0.92), rgba(15, 23, 42, 0.96));
}

.panoptesh-toast-card[data-tone="error"] {
  border-left-color: #f43f5e;
  background: linear-gradient(135deg, rgba(136, 19, 55, 0.92), rgba(15, 23, 42, 0.96));
}

.panoptesh-toast-content { flex: 1; min-width: 0; }
.panoptesh-toast-title { font-size: 13.5px; font-weight: 700; color: #ffffff; margin-bottom: 3px; }
.panoptesh-toast-message { font-size: 12.5px; color: #cbd5e1; word-break: break-word; }
.panoptesh-toast-close {
  background: transparent;
  border: none;
  color: #94a3b8;
  cursor: pointer;
  font-size: 15px;
  padding: 2px 6px;
  border-radius: 6px;
}
.panoptesh-toast-close:hover { color: #ffffff; background: rgba(255, 255, 255, 0.1); }

.panoptesh-modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 22px 14px;
  border-bottom: 1px solid #334155;
  background: rgba(15, 23, 42, 0.6);
}
.panoptesh-modal-title { font-size: 16px; font-weight: 700; color: #f8fafc; margin: 0; }
.panoptesh-modal-subtitle { font-size: 12px; color: #38bdf8; margin-top: 4px; font-family: var(--font-mono); }
.panoptesh-modal-body { padding: 18px 22px; font-size: 13.5px; color: #e2e8f0; max-height: 70vh; overflow-y: auto; }
.panoptesh-modal-footer {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  padding: 14px 22px;
  border-top: 1px solid #334155;
  background: rgba(15, 23, 42, 0.8);
}
.panoptesh-modal-btn {
  padding: 8px 16px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  border: 1px solid #475569;
  background: #1e293b;
  color: #e2e8f0;
  transition: all 0.15s ease;
}
.panoptesh-modal-btn:hover { background: #334155; }
.panoptesh-modal-btn-primary {
  background: linear-gradient(135deg, #0284c7, #0369a1);
  border-color: #38bdf8;
  color: #ffffff;
}
.panoptesh-modal-btn-primary:hover { background: linear-gradient(135deg, #0369a1, #075985); }
.panoptesh-modal-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 12px; }
.panoptesh-modal-field { display: flex; flex-direction: column; gap: 5px; margin-bottom: 12px; }
.panoptesh-modal-field label { font-size: 11px; font-weight: 700; text-transform: uppercase; color: #94a3b8; letter-spacing: 0.04em; }
.panoptesh-modal-field input, .panoptesh-modal-field select {
  padding: 9px 12px;
  border-radius: 8px;
  border: 1px solid #475569;
  background: #090d16;
  color: #f8fafc;
  font-size: 13.5px;
}
.panoptesh-role-preset-btn {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  padding: 10px 12px;
  border-radius: 8px;
  border: 1px solid #334155;
  background: #0f172a;
  color: #f8fafc;
  cursor: pointer;
  text-align: left;
  transition: all 0.15s ease;
}
.panoptesh-role-preset-btn:hover, .panoptesh-role-preset-btn.selected {
  border-color: #38bdf8;
  background: rgba(2, 132, 199, 0.22);
}
.panoptesh-role-preset-btn .role-title { font-size: 12.5px; font-weight: 700; color: #38bdf8; }
.panoptesh-role-preset-btn .role-code { font-size: 10.5px; color: #94a3b8; font-family: var(--font-mono); }
.unit-card, .tape-res-bar, [data-action], [data-has-onclick="true"] { cursor: pointer; }
`;

export function getHospitalityDesignSystemCss(): string {
  return HOSPITALITY_DESIGN_SYSTEM_CSS;
}
