import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getHospitalityDesignSystemCss } from './hospitality-design-system-css.js';
import {
  getHospitalityClientStyles,
  getHospitalityInteractiveClientScript,
  type HospitalityAppSuite,
} from './hospitality-client-runtime.js';

const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const SAFE_FONT_FILE_PATTERN = /^(fonts\.css|font-[0-9]{2}\.woff2)$/;

let cachedFontsDir: string | null | undefined;
const fontBufferCache = new Map<string, Buffer>();

let cachedCssBuffer: Buffer | null = null;
let cachedCssVersion: string | null = null;

const jsBufferCache = new Map<HospitalityAppSuite, Buffer>();
const jsVersionCache = new Map<HospitalityAppSuite, string>();

function resolveFontsDirectory(): string | null {
  if (cachedFontsDir !== undefined) {
    return cachedFontsDir;
  }
  const candidates = [
    path.resolve(MODULE_DIR, '../assets/fonts'),
    path.resolve(MODULE_DIR, '../../packages/ui/assets/fonts'),
    path.resolve(MODULE_DIR, '../../../packages/ui/assets/fonts'),
    path.resolve(process.cwd(), 'packages/ui/assets/fonts'),
    path.resolve(process.cwd(), '../../packages/ui/assets/fonts'),
    path.resolve(process.cwd(), '../packages/ui/assets/fonts'),
  ];
  for (const dir of candidates) {
    try {
      if (fs.existsSync(path.join(dir, 'fonts.css'))) {
        cachedFontsDir = dir;
        return dir;
      }
    } catch {
      // Skip inaccessible candidate directories
    }
  }
  cachedFontsDir = null;
  return null;
}

function getDesignSystemCssPayload(): { buffer: Buffer; version: string } {
  if (cachedCssBuffer && cachedCssVersion) {
    return { buffer: cachedCssBuffer, version: cachedCssVersion };
  }
  const cssSource = `${getHospitalityDesignSystemCss()}\n${getHospitalityClientStyles()}`;
  const buffer = Buffer.from(cssSource, 'utf-8');
  const version = createHash('sha1').update(buffer).digest('hex').slice(0, 12);
  cachedCssBuffer = buffer;
  cachedCssVersion = version;
  return { buffer, version };
}

function getClientRuntimePayload(appSuite: HospitalityAppSuite): {
  buffer: Buffer;
  version: string;
} {
  const existingBuffer = jsBufferCache.get(appSuite);
  const existingVersion = jsVersionCache.get(appSuite);
  if (existingBuffer && existingVersion) {
    return { buffer: existingBuffer, version: existingVersion };
  }
  const jsSource = getHospitalityInteractiveClientScript(appSuite);
  const buffer = Buffer.from(jsSource, 'utf-8');
  const version = createHash('sha1').update(buffer).digest('hex').slice(0, 12);
  jsBufferCache.set(appSuite, buffer);
  jsVersionCache.set(appSuite, version);
  return { buffer, version };
}

/**
 * Returns the deterministic startup content hash for the shared CSS bundle.
 */
export function getDesignSystemAssetVersion(): string {
  return getDesignSystemCssPayload().version;
}

/**
 * Returns the deterministic startup content hash for a suite's JS runtime bundle.
 */
export function getClientRuntimeAssetVersion(appSuite: HospitalityAppSuite = 'web-enterprise'): string {
  return getClientRuntimePayload(appSuite).version;
}

/**
 * Renders `<link>` tags for self-hosted local `.woff2` fonts and the cached external CSS bundle.
 */
export function renderHospitalityAssetHeadLinks(): string {
  const cssVersion = getDesignSystemAssetVersion();
  return [
    '<link rel="stylesheet" href="/assets/fonts/fonts.css" />',
    `<link rel="stylesheet" href="/assets/design-system.css?v=${cssVersion}" />`,
  ].join('\n  ');
}

/**
 * Renders the external cached client runtime `<script>` tag for an app suite.
 */
export function renderHospitalityExternalScriptTag(appSuite: HospitalityAppSuite = 'web-enterprise'): string {
  const jsVersion = getClientRuntimeAssetVersion(appSuite);
  return `<script src="/assets/client-runtime.js?v=${jsVersion}"></script>`;
}

/**
 * Serves static self-hosted fonts (`/assets/fonts/*`), CSS bundle (`/assets/design-system.css`),
 * and JS runtime (`/assets/client-runtime.js`) before authentication redirects.
 * Returns `true` if the response was handled, `false` otherwise.
 */
export function tryServeStaticUiAsset(
  req: IncomingMessage,
  res: ServerResponse,
  pathname: string,
  appSuite: HospitalityAppSuite = 'web-enterprise',
): boolean {
  const method = (req.method ?? 'GET').toUpperCase();
  if (method !== 'GET' && method !== 'HEAD') {
    return false;
  }

  if (pathname.startsWith('/assets/fonts/')) {
    const fileName = pathname.slice('/assets/fonts/'.length);
    if (!SAFE_FONT_FILE_PATTERN.test(fileName)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Font asset not found');
      return true;
    }
    const fontsDir = resolveFontsDirectory();
    if (!fontsDir) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Fonts directory unavailable');
      return true;
    }
    let fileBuffer = fontBufferCache.get(fileName);
    if (!fileBuffer) {
      const fullPath = path.join(fontsDir, fileName);
      if (!fs.existsSync(fullPath)) {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('Font file not found');
        return true;
      }
      fileBuffer = fs.readFileSync(fullPath);
      fontBufferCache.set(fileName, fileBuffer);
    }
    const contentType = fileName.endsWith('.css')
      ? 'text/css; charset=utf-8'
      : 'font/woff2';
    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': String(fileBuffer.byteLength),
      'Cache-Control': 'public, max-age=31536000, immutable',
    });
    res.end(method === 'HEAD' ? undefined : fileBuffer);
    return true;
  }

  if (pathname === '/assets/design-system.css') {
    const { buffer, version } = getDesignSystemCssPayload();
    const etag = `"css-${version}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, {
        'Cache-Control': 'public, max-age=3600',
        ETag: etag,
      });
      res.end();
      return true;
    }
    res.writeHead(200, {
      'Content-Type': 'text/css; charset=utf-8',
      'Content-Length': String(buffer.byteLength),
      'Cache-Control': 'public, max-age=3600',
      ETag: etag,
    });
    res.end(method === 'HEAD' ? undefined : buffer);
    return true;
  }

  if (pathname === '/assets/client-runtime.js') {
    const { buffer, version } = getClientRuntimePayload(appSuite);
    const etag = `"js-${appSuite}-${version}"`;
    if (req.headers['if-none-match'] === etag) {
      res.writeHead(304, {
        'Cache-Control': 'public, max-age=3600',
        ETag: etag,
      });
      res.end();
      return true;
    }
    res.writeHead(200, {
      'Content-Type': 'application/javascript; charset=utf-8',
      'Content-Length': String(buffer.byteLength),
      'Cache-Control': 'public, max-age=3600',
      ETag: etag,
    });
    res.end(method === 'HEAD' ? undefined : buffer);
    return true;
  }

  return false;
}
