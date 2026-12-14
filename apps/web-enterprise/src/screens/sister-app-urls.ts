/**
 * @panoptesh/web-enterprise — Configurable Sister-App Public URL Resolvers
 *
 * Replaces hardcoded `http://127.0.0.1:4101/4102/4103` launcher links with
 * environment-configurable public base URLs:
 *   - `PANOPTESH_POS_PUBLIC_URL`       (fallback: `/pos`, KDS fallback: `/kds`)
 *   - `PANOPTESH_STAFF_PWA_PUBLIC_URL` (fallback: `/hk`)
 *   - `PANOPTESH_GUEST_APP_PUBLIC_URL` (fallback: `/guest`)
 *
 * When running behind a reverse proxy or Vercel unified entrypoint without
 * explicit env overrides, falls back cleanly to relative paths.
 */

function normalizeBaseUrl(raw: string | undefined): string {
  return (raw ?? '').trim().replace(/\/+$/, '');
}

function normalizeSubPath(subPath: string | undefined): string {
  if (!subPath) return '';
  const trimmed = subPath.trim();
  if (!trimmed || trimmed === '/') return '';
  return trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
}

export function resolvePosPublicUrl(subPath: string = ''): string {
  const base = normalizeBaseUrl(process.env['PANOPTESH_POS_PUBLIC_URL']);
  const normSub = normalizeSubPath(subPath);
  if (base) {
    return `${base}${normSub}`;
  }
  return normSub || '/pos';
}

export function resolveKdsPublicUrl(): string {
  const base = normalizeBaseUrl(process.env['PANOPTESH_POS_PUBLIC_URL']);
  if (base) {
    return `${base}/kds`;
  }
  return '/kds';
}

export function resolveStaffPwaPublicUrl(subPath: string = ''): string {
  const base = normalizeBaseUrl(process.env['PANOPTESH_STAFF_PWA_PUBLIC_URL']);
  const normSub = normalizeSubPath(subPath);
  if (base) {
    return `${base}${normSub}`;
  }
  return normSub || '/hk';
}

export function resolveGuestAppPublicUrl(subPath: string = ''): string {
  const base = normalizeBaseUrl(process.env['PANOPTESH_GUEST_APP_PUBLIC_URL']);
  const normSub = normalizeSubPath(subPath);
  if (base) {
    return `${base}${normSub}`;
  }
  return normSub || '/guest';
}
