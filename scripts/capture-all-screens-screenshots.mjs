/**
 * Captures screenshots of all Panoptesh Hospitality ERP screens across all 4 live apps (:4100 - :4103):
 * 1. `screenshots/01-flagship-screens/*.png` (33 flagship screens, modals, drawers & sister apps in crisp PNG)
 * 2. `screenshots/02-all-192-catalogue-screens/*.jpg` (All 192 canonical screens from SCREEN_CATALOGUE)
 *
 * Uses the centralized shared Playwright Chromium binary at $PLAYWRIGHT_BROWSERS_PATH.
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const OUT_ROOT = path.join(REPO_ROOT, 'screenshots');
const OUT_FLAGSHIP = path.join(OUT_ROOT, '01-flagship-screens');
const OUT_CATALOGUE = path.join(OUT_ROOT, '02-all-192-catalogue-screens');

function resolveSharedChromiumExecutablePath() {
  const browserPath =
    process.env.PLAYWRIGHT_BROWSERS_PATH ||
    path.join(os.homedir(), 'Library', 'Caches', 'ms-playwright');

  const candidatePaths = [
    path.join(browserPath, 'Google Chrome.app/Contents/MacOS/Google Chrome'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    path.join(browserPath, 'chromium-1254/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing'),
  ];

  for (const candidate of candidatePaths) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

const FLAGSHIP_TARGETS = [
  // App 1 (:4100) — Enterprise PMS & ERP
  { id: '01-PMS-01-tape-chart', url: 'http://127.0.0.1:4100/?screen=PMS-01', fullPage: true },
  {
    id: '02-PMS-01-room-modal-open',
    url: 'http://127.0.0.1:4100/?screen=PMS-01',
    fullPage: false,
    action: async (page) => {
      await page.click('[data-testid="room-cell-101"]');
      await page.waitForSelector('#panoptesh-modal-backdrop', { state: 'visible', timeout: 3000 });
    },
  },
  {
    id: '03-PMS-01-badge-switch-modal',
    url: 'http://127.0.0.1:4100/?screen=PMS-01',
    fullPage: false,
    action: async (page) => {
      await page.click('[data-testid="portal-fast-badge-switch-btn"]');
      await page.waitForSelector('#panoptesh-modal-backdrop', { state: 'visible', timeout: 3000 });
    },
  },
  { id: '04-PMS-03-express-checkin', url: 'http://127.0.0.1:4100/?screen=PMS-03', fullPage: true },
  { id: '05-PMS-05-4window-folio', url: 'http://127.0.0.1:4100/?screen=PMS-05', fullPage: true },
  { id: '06-PMS-10-night-audit', url: 'http://127.0.0.1:4100/?screen=PMS-10', fullPage: true },
  { id: '07-EXEC-01-god-view-wall', url: 'http://127.0.0.1:4100/?screen=EXEC-01', fullPage: true },
  { id: '08-EXEC-02-bi-copilot', url: 'http://127.0.0.1:4100/?screen=EXEC-02', fullPage: true },
  { id: '09-EXEC-04C-policy-governance', url: 'http://127.0.0.1:4100/?screen=EXEC-04C', fullPage: true },
  { id: '10-EXEC-08-report-studio', url: 'http://127.0.0.1:4100/?screen=EXEC-08', fullPage: true },
  { id: '11-EXEC-10-elektra-cutover', url: 'http://127.0.0.1:4100/?screen=EXEC-10', fullPage: true },
  { id: '12-FIN-01-multi-vkn-gib', url: 'http://127.0.0.1:4100/?screen=FIN-01', fullPage: true },
  { id: '13-FIN-04-bank-pos-logo', url: 'http://127.0.0.1:4100/?screen=FIN-04', fullPage: true },
  { id: '14-RMS-01-channel-rms', url: 'http://127.0.0.1:4100/?screen=RMS-01', fullPage: true },
  { id: '15-MICE-01-banquet-mice', url: 'http://127.0.0.1:4100/?screen=MICE-01', fullPage: true },
  { id: '16-HR-01-pdks-kvkk', url: 'http://127.0.0.1:4100/?screen=HR-01', fullPage: true },
  { id: '17-MED-01-medical-ftr', url: 'http://127.0.0.1:4100/?screen=MED-01', fullPage: true },
  { id: '18-REC-01-kids-club', url: 'http://127.0.0.1:4100/?screen=REC-01', fullPage: true },
  { id: '19-FNB-09-retail-leasing', url: 'http://127.0.0.1:4100/?screen=FNB-09', fullPage: true },
  { id: '20-ENG-01-cmms-utility-plant', url: 'http://127.0.0.1:4100/?screen=ENG-01', fullPage: true },
  { id: '21-OPS-04-laundry-rfid', url: 'http://127.0.0.1:4100/?screen=OPS-04', fullPage: true },
  { id: '22-SEC-01-security-anpr', url: 'http://127.0.0.1:4100/?screen=SEC-01', fullPage: true },
  { id: '23-SPA-01-dept-hubs', url: 'http://127.0.0.1:4100/?screen=SPA-01', fullPage: true },
  { id: '24-DEPT-TEMPLATE-EXEC-01A', url: 'http://127.0.0.1:4100/?screen=EXEC-01A', fullPage: true },
  { id: '25-DRAWER-OVERLAY-PMS-DRW-01', url: 'http://127.0.0.1:4100/?screen=PMS-01&drawer=PMS-DRW-01', fullPage: false },

  // App 2 (:4101) — Touch POS & Course KDS
  { id: '26-POS-4101-touch-workstation', url: 'http://127.0.0.1:4101/pos', fullPage: true },
  { id: '27-KDS-4101-expediter-wall', url: 'http://127.0.0.1:4101/kds', fullPage: true },

  // App 3 (:4102) — Staff Mobile PWA
  { id: '28-STAFF-4102-hk-turnover-minibar', url: 'http://127.0.0.1:4102/hk', fullPage: true },
  { id: '29-STAFF-4102-valet-pool-plant', url: 'http://127.0.0.1:4102/valet', fullPage: true },

  // App 4 (:4103) — Guest & Devremülk Co-Owner SuperApp
  { id: '30-SUPERAPP-4103-all-home', url: 'http://127.0.0.1:4103/', fullPage: true },
  { id: '31-SUPERAPP-4103-guest-key-spa', url: 'http://127.0.0.1:4103/guest', fullPage: true },
  { id: '32-SUPERAPP-4103-owner-portal', url: 'http://127.0.0.1:4103/owner-portal', fullPage: true },
  { id: '33-SUPERAPP-4103-general-assembly', url: 'http://127.0.0.1:4103/general-assembly', fullPage: true },
];

async function main() {
  fs.mkdirSync(OUT_FLAGSHIP, { recursive: true });
  fs.mkdirSync(OUT_CATALOGUE, { recursive: true });

  // Fetch all 192 screen codes from live portal /api/screens
  const screensRes = await fetch('http://127.0.0.1:4100/api/screens');
  if (!screensRes.ok) {
    throw new Error(`Failed to fetch /api/screens from :4100 (${screensRes.status})`);
  }
  const screensManifest = await screensRes.json();
  const allScreens = screensManifest.screens || [];
  console.log(`[Screenshot Capture] Loaded ${allScreens.length} screens from /api/screens.`);

  const executablePath = resolveSharedChromiumExecutablePath();
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-gpu', '--disable-software-rasterizer'],
    ...(executablePath ? { executablePath } : {}),
  });

  try {
    const context = await browser.newContext({
      viewport: { width: 1600, height: 1400 },
      deviceScaleFactor: 1,
    });

    // Prevent persistent SSE connections from saturating Chromium's 6-socket HTTP/1.1 pool per origin
    await context.route('**/api/events/stream*', (route) => route.abort());

    // 1. Capture the 33 Flagship Screens in PNG
    console.log(`[Screenshot Capture] Capturing ${FLAGSHIP_TARGETS.length} Flagship Screens (PNG)...`);
    const CONCURRENCY = 4;
    const pages = await Promise.all(
      Array.from({ length: CONCURRENCY }, () => context.newPage()),
    );

    let flagshipIdx = 0;
    await Promise.all(
      pages.map(async (page) => {
        while (flagshipIdx < FLAGSHIP_TARGETS.length) {
          const currentIdx = flagshipIdx++;
          const target = FLAGSHIP_TARGETS[currentIdx];
          if (!target) break;
          await page.goto(target.url, { waitUntil: 'domcontentloaded', timeout: 15000 });
          if (target.action) {
            await target.action(page);
          }
          const outPath = path.join(OUT_FLAGSHIP, `${target.id}.png`);
          await page.screenshot({ path: outPath, fullPage: false });
        }
      }),
    );
    console.log(`[Screenshot Capture] Completed ${FLAGSHIP_TARGETS.length} Flagship PNGs in ${OUT_FLAGSHIP}`);

    // 2. Capture all 192 Catalogue Screens in JPEG
    console.log(`[Screenshot Capture] Capturing all ${allScreens.length} Catalogue Screens (JPEG)...`);
    let catIdx = 0;
    await Promise.all(
      pages.map(async (page) => {
        while (catIdx < allScreens.length) {
          const currentIdx = catIdx++;
          const scr = allScreens[currentIdx];
          if (!scr) break;
          const code = scr.code || scr.screenCode;
          const kind = scr.kind || scr.screenType || 'WORKSPACE';
          const numStr = String(currentIdx + 1).padStart(3, '0');
          const safeCode = String(code).replace(/[^a-zA-Z0-9_-]/g, '_');
          const url =
            kind === 'DRAWER'
              ? `http://127.0.0.1:4100/?screen=PMS-01&drawer=${encodeURIComponent(code)}`
              : `http://127.0.0.1:4100/?screen=${encodeURIComponent(code)}`;
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 15000 });
          const outPath = path.join(OUT_CATALOGUE, `${numStr}-${safeCode}-${kind}.jpg`);
          await page.screenshot({
            path: outPath,
            type: 'jpeg',
            quality: 80,
            fullPage: false,
          });
        }
      }),
    );
    console.log(`[Screenshot Capture] Completed ${allScreens.length} Catalogue JPEGs in ${OUT_CATALOGUE}`);

    // Write an index manifest in screenshots/README.md
    const readmeLines = [
      '# Panoptesh Hospitality ERP — Full Screen Screenshot Archive',
      '',
      `- **Generated At**: ${new Date().toISOString()}`,
      `- **Flagship Screens & Modals (\`01-flagship-screens/\`)**: ${FLAGSHIP_TARGETS.length} high-resolution PNG screenshots across \`:4100\`, \`:4101\`, \`:4102\`, and \`:4103\``,
      `- **Complete 192-Screen Catalogue (\`02-all-192-catalogue-screens/\`)**: ${allScreens.length} viewport screenshots (129 Workspaces + 63 Drawers)`,
      '',
      '## 1. Flagship Screens (`screenshots/01-flagship-screens/`)',
      ...FLAGSHIP_TARGETS.map((t) => `- \`01-flagship-screens/${t.id}.png\` — \`${t.url}\``),
      '',
    ];
    fs.writeFileSync(path.join(OUT_ROOT, 'README.md'), readmeLines.join('\n'), 'utf-8');
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error('[Screenshot Capture Error]:', err);
  process.exit(1);
});
