/**
 * Wave-19 P2-5 — shared HTTP security headers + strict production CORS resolution.
 * Used by portal-server, staff-pwa-server, pos-kds-server and guest-superapp-server.
 */

export interface SecurityHeaderTarget {
  setHeader(name: string, value: string): unknown;
}

export interface CorsEnv {
  readonly NODE_ENV?: string | undefined;
  readonly VERCEL?: string | undefined;
  readonly VERCEL_URL?: string | undefined;
  readonly PANOPTESH_ALLOWED_ORIGINS?: string | undefined;
}

const DEV_ORIGINS: readonly string[] = [
  'http://127.0.0.1:4100',
  'http://127.0.0.1:4101',
  'http://127.0.0.1:4102',
  'http://127.0.0.1:4103',
  'http://localhost:4100',
  'http://localhost:4101',
  'http://localhost:4102',
  'http://localhost:4103',
];

export function isProductionRuntime(env: CorsEnv = process.env as CorsEnv): boolean {
  return env.NODE_ENV === 'production' || Boolean(env.VERCEL);
}

function parseConfiguredOrigins(env: CorsEnv): string[] {
  return (env.PANOPTESH_ALLOWED_ORIGINS ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Production: ONLY PANOPTESH_ALLOWED_ORIGINS (+ exact https://${VERCEL_URL}).
 * Never reflects the Host header and never trusts localhost dev origins.
 * Non-production: configured origins, else local dev origins plus same-host origin.
 */
export function resolveAllowedCorsOriginStrict(
  origin: string | undefined,
  host: string | undefined,
  env: CorsEnv = process.env as CorsEnv,
): string | null {
  if (!origin || typeof origin !== 'string') return null;
  const configured = parseConfiguredOrigins(env);
  const allowed = new Set<string>(configured);
  if (isProductionRuntime(env)) {
    const vercelUrl = env.VERCEL_URL?.trim();
    if (vercelUrl) allowed.add(`https://${vercelUrl}`);
    return allowed.has(origin) ? origin : null;
  }
  if (configured.length === 0) {
    for (const o of DEV_ORIGINS) allowed.add(o);
  }
  if (host) {
    allowed.add(`http://${host}`);
    allowed.add(`https://${host}`);
  }
  return allowed.has(origin) ? origin : null;
}

export function buildContentSecurityPolicy(env: CorsEnv = process.env as CorsEnv): string {
  const connectOrigins = ["'self'", ...parseConfiguredOrigins(env)];
  return [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src ${connectOrigins.join(' ')}`,
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "object-src 'none'",
  ].join('; ');
}

export function applySecurityHeaders(res: SecurityHeaderTarget, env: CorsEnv = process.env as CorsEnv): void {
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy', buildContentSecurityPolicy(env));
}
