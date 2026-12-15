/**
 * @panoptesh/kernel — Strict Outbound HTTP SSRF Guard (Wave-16 Sprint 02: N-P0-2, O-P2-6)
 *
 * Blocks cloud metadata endpoints, link-local ranges, loopback addresses, RFC1918/ULA private
 * networks, and RFC 2606 `.invalid` placeholders on all outbound HTTP/HTTPS fetches unless the
 * exact `host:port` is explicitly allowlisted in `PANOPTES_OUTBOUND_ALLOWLIST`.
 */

import { lookup as dnsLookup } from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import { isIP } from 'node:net';

export class SsrfBlockedError extends Error {
  public readonly code: string;
  public readonly statusCode: number;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'SsrfBlockedError';
    this.code = code;
    this.statusCode = 400;
  }
}

export type DnsLookupAllFn = (
  hostname: string,
  options: { readonly all: true; readonly verbatim?: boolean },
) => Promise<ReadonlyArray<{ readonly address: string; readonly family: number }>>;

export interface OutboundUrlGuardOptions {
  /** Comma/semicolon-separated `host:port` allowlist or pre-parsed Set. Defaults to `process.env.PANOPTES_OUTBOUND_ALLOWLIST`. */
  readonly allowlist?: string | ReadonlySet<string>;
  /** Optional DNS lookup override for deterministic testing of private/rebinding resolutions. */
  readonly lookupFn?: DnsLookupAllFn;
}

export interface ResolvedSafeOutboundUrl {
  readonly url: URL;
  readonly allowlisted: boolean;
  readonly pinnedAddress: string | null;
  readonly pinnedFamily: 4 | 6 | null;
}

const BLOCKED_METADATA_HOSTS = new Set([
  'metadata.google.internal',
  'metadata.goog',
  'metadata',
  'instance-data',
  '169.254.169.254',
  'fd00:ec2::254',
]);

export function parseOutboundAllowlist(envValue?: string): Set<string> {
  const raw = envValue ?? process.env['PANOPTES_OUTBOUND_ALLOWLIST'] ?? '';
  const result = new Set<string>();
  for (const token of raw.split(/[,;\s]+/)) {
    const cleaned = token.trim().toLowerCase();
    if (cleaned.length > 0) {
      result.add(cleaned);
    }
  }
  return result;
}

function isBlockedIpv4(ip: string): boolean {
  const parts = ip.split('.');
  if (parts.length !== 4) return true;
  const octets = parts.map((p) => Number(p));
  if (octets.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) return true;
  const [a, b] = octets as [number, number, number, number];

  // 0.0.0.0/8 (unspecified / current network)
  if (a === 0) return true;
  // 10.0.0.0/8 (RFC1918)
  if (a === 10) return true;
  // 100.64.0.0/10 (CGNAT / shared address space)
  if (a === 100 && b >= 64 && b <= 127) return true;
  // 127.0.0.0/8 (loopback)
  if (a === 127) return true;
  // 169.254.0.0/16 (link-local & AWS/GCP/Azure IMDS 169.254.169.254)
  if (a === 169 && b === 254) return true;
  // 172.16.0.0/12 (RFC1918)
  if (a === 172 && b >= 16 && b <= 31) return true;
  // 192.168.0.0/16 (RFC1918)
  if (a === 192 && b === 168) return true;
  // 224.0.0.0/4 (multicast) & 240.0.0.0/4 (reserved/broadcast)
  if (a >= 224) return true;

  return false;
}

function expandIpv6ToGroups(rawIp: string): number[] | null {
  const ip = rawIp.toLowerCase().split('%')[0] ?? '';
  if (!ip) return null;

  // Handle IPv4-embedded suffix (e.g. ::ffff:127.0.0.1)
  const lastColon = ip.lastIndexOf(':');
  let normalized = ip;
  if (lastColon !== -1 && ip.slice(lastColon + 1).includes('.')) {
    const v4Part = ip.slice(lastColon + 1);
    const v4Parts = v4Part.split('.').map((n) => Number(n));
    if (v4Parts.length !== 4 || v4Parts.some((n) => !Number.isInteger(n) || n < 0 || n > 255)) {
      return null;
    }
    const hi = ((v4Parts[0]! << 8) | v4Parts[1]!).toString(16);
    const lo = ((v4Parts[2]! << 8) | v4Parts[3]!).toString(16);
    normalized = `${ip.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = normalized.split('::');
  if (halves.length > 2) return null;

  const left = halves[0] ? halves[0].split(':').filter(Boolean) : [];
  const right = halves.length === 2 && halves[1] ? halves[1].split(':').filter(Boolean) : [];
  const missing = 8 - (left.length + right.length);
  if (halves.length === 1 && left.length !== 8) return null;
  if (halves.length === 2 && missing < 0) return null;

  const allHex = [
    ...left,
    ...(halves.length === 2 ? Array<string>(missing).fill('0') : []),
    ...right,
  ];
  if (allHex.length !== 8) return null;

  const groups: number[] = [];
  for (const h of allHex) {
    if (!/^[0-9a-f]{1,4}$/.test(h)) return null;
    groups.push(parseInt(h, 16));
  }
  return groups;
}

function isBlockedIpv6(rawIp: string): boolean {
  const groups = expandIpv6ToGroups(rawIp);
  if (!groups) return true;
  const [g0, g1, g2, g3, g4, g5, g6, g7] = groups as [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ];

  // Unspecified ::
  if (groups.every((g) => g === 0)) return true;
  // Loopback ::1
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0 && g6 === 0 && g7 === 1) {
    return true;
  }
  // IPv4-mapped ::ffff:0:0/96
  if (g0 === 0 && g1 === 0 && g2 === 0 && g3 === 0 && g4 === 0 && g5 === 0xffff) {
    const v4 = `${(g6 >> 8) & 0xff}.${g6 & 0xff}.${(g7 >> 8) & 0xff}.${g7 & 0xff}`;
    return isBlockedIpv4(v4);
  }
  // Link-local fe80::/10
  if ((g0 & 0xffc0) === 0xfe80) return true;
  // Unique Local Addresses (ULA) fc00::/7 (includes AWS IMDSv2 IPv6 fd00:ec2::254)
  if ((g0 & 0xfe00) === 0xfc00) return true;
  // Multicast ff00::/8
  if ((g0 & 0xff00) === 0xff00) return true;

  return false;
}

function isAllowlistedHostPort(parsed: URL, allowlist: ReadonlySet<string>): boolean {
  if (allowlist.size === 0) return false;
  const hostBare = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  const defaultPort = parsed.protocol === 'https:' ? '443' : '80';
  const effectivePort = parsed.port || defaultPort;
  const canonicalHostPort = hostBare.includes(':')
    ? `[${hostBare}]:${effectivePort}`
    : `${hostBare}:${effectivePort}`;
  const rawHost = parsed.host.toLowerCase();
  return allowlist.has(canonicalHostPort) || allowlist.has(rawHost);
}

/**
 * Validates that an outbound HTTP/HTTPS URL does not target cloud metadata, loopback,
 * link-local, RFC1918/ULA private networks, or `.invalid` placeholders unless the exact
 * `host:port` is explicitly listed in `PANOPTES_OUTBOUND_ALLOWLIST`.
 */
export function assertSafeOutboundHttpUrl(
  rawUrl: string | null | undefined,
  options?: OutboundUrlGuardOptions,
): URL {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) {
    throw new SsrfBlockedError('SSRF_INVALID_OUTBOUND_URL', 'Outbound URL must not be empty.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new SsrfBlockedError('SSRF_INVALID_OUTBOUND_URL', `Invalid outbound URL: '${trimmed.slice(0, 120)}'.`);
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new SsrfBlockedError(
      'SSRF_UNSUPPORTED_PROTOCOL',
      `Outbound URL protocol '${parsed.protocol}' is forbidden; only http: and https: are permitted.`,
    );
  }

  const rawHost = parsed.hostname.toLowerCase().replace(/\.$/, '');
  const bareHost = rawHost.replace(/^\[|\]$/g, '');
  if (!bareHost) {
    throw new SsrfBlockedError('SSRF_INVALID_OUTBOUND_URL', 'Outbound URL hostname is empty.');
  }

  // RFC 2606 unroutable placeholder domains are never live endpoints
  if (bareHost === 'invalid' || bareHost.endsWith('.invalid')) {
    throw new SsrfBlockedError(
      'SSRF_INVALID_PLACEHOLDER_DOMAIN',
      `Outbound URL domain '${bareHost}' is an RFC 2606 .invalid placeholder.`,
    );
  }

  const allowlist =
    options?.allowlist instanceof Set
      ? options.allowlist
      : parseOutboundAllowlist(typeof options?.allowlist === 'string' ? options.allowlist : undefined);

  if (isAllowlistedHostPort(parsed, allowlist)) {
    return parsed;
  }

  if (
    bareHost === 'localhost' ||
    bareHost.endsWith('.localhost') ||
    bareHost.endsWith('.local') ||
    bareHost.endsWith('.internal') ||
    BLOCKED_METADATA_HOSTS.has(bareHost)
  ) {
    throw new SsrfBlockedError(
      'SSRF_BLOCKED_PRIVATE_OR_METADATA_HOST',
      `Outbound HTTP target '${parsed.host}' is blocked (loopback/metadata/internal host).`,
    );
  }

  const ipVersion = isIP(bareHost);
  if (ipVersion === 4) {
    if (isBlockedIpv4(bareHost)) {
      throw new SsrfBlockedError(
        'SSRF_BLOCKED_PRIVATE_IP',
        `Outbound HTTP target IPv4 '${bareHost}' is in a blocked private, loopback, or link-local range.`,
      );
    }
    return parsed;
  }
  if (ipVersion === 6) {
    if (isBlockedIpv6(bareHost)) {
      throw new SsrfBlockedError(
        'SSRF_BLOCKED_PRIVATE_IP',
        `Outbound HTTP target IPv6 '${bareHost}' is in a blocked private, loopback, or link-local range.`,
      );
    }
    return parsed;
  }

  return parsed;
}

export function isSafeOutboundHttpUrl(
  rawUrl: string | null | undefined,
  options?: OutboundUrlGuardOptions,
): boolean {
  try {
    assertSafeOutboundHttpUrl(rawUrl, options);
    return true;
  } catch {
    return false;
  }
}

/**
 * Resolves DNS for the outbound hostname and rejects if ANY resolved IPv4 or IPv6 address
 * falls in loopback, link-local, cloud metadata (169.254.169.254, fd00:ec2::254), or
 * RFC1918/ULA private ranges (unless exact `host:port` is in `PANOPTES_OUTBOUND_ALLOWLIST`).
 * Returns the validated URL along with the first safe resolved IP for DNS-pinned connections.
 */
export async function resolveAndAssertSafeOutboundUrlAsync(
  rawUrl: string | null | undefined,
  options?: OutboundUrlGuardOptions,
): Promise<ResolvedSafeOutboundUrl> {
  const parsed = assertSafeOutboundHttpUrl(rawUrl, options);
  const bareHost = parsed.hostname.toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');

  const allowlist =
    options?.allowlist instanceof Set
      ? options.allowlist
      : parseOutboundAllowlist(typeof options?.allowlist === 'string' ? options.allowlist : undefined);

  const allowlisted = isAllowlistedHostPort(parsed, allowlist);
  const ipVersion = isIP(bareHost);
  if (ipVersion === 4 || ipVersion === 6) {
    return {
      url: parsed,
      allowlisted,
      pinnedAddress: bareHost,
      pinnedFamily: ipVersion,
    };
  }

  if (allowlisted) {
    return {
      url: parsed,
      allowlisted: true,
      pinnedAddress: null,
      pinnedFamily: null,
    };
  }

  const lookupFn: DnsLookupAllFn =
    options?.lookupFn ??
    ((host, opts) => dnsLookup(host, { all: opts.all, verbatim: opts.verbatim ?? true }));

  let records: ReadonlyArray<{ readonly address: string; readonly family: number }>;
  try {
    records = await lookupFn(bareHost, { all: true, verbatim: true });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new SsrfBlockedError(
      'SSRF_DNS_RESOLUTION_FAILED',
      `Outbound HTTP target '${parsed.host}' failed DNS resolution: ${msg.slice(0, 160)}`,
    );
  }

  if (!Array.isArray(records) || records.length === 0) {
    throw new SsrfBlockedError(
      'SSRF_DNS_RESOLUTION_FAILED',
      `Outbound HTTP target '${parsed.host}' resolved to zero IP addresses.`,
    );
  }

  let firstSafe: { address: string; family: 4 | 6 } | null = null;
  for (const rec of records) {
    const addr = String(rec.address ?? '').trim();
    const ver = isIP(addr);
    if (ver === 4) {
      if (isBlockedIpv4(addr)) {
        throw new SsrfBlockedError(
          'SSRF_BLOCKED_PRIVATE_DNS_RESOLUTION',
          `Outbound HTTP target '${parsed.host}' resolved to blocked private/loopback/metadata IPv4 '${addr}'.`,
        );
      }
      if (!firstSafe) firstSafe = { address: addr, family: 4 };
    } else if (ver === 6) {
      if (isBlockedIpv6(addr)) {
        throw new SsrfBlockedError(
          'SSRF_BLOCKED_PRIVATE_DNS_RESOLUTION',
          `Outbound HTTP target '${parsed.host}' resolved to blocked private/loopback/metadata IPv6 '${addr}'.`,
        );
      }
      if (!firstSafe) firstSafe = { address: addr, family: 6 };
    } else {
      throw new SsrfBlockedError(
        'SSRF_BLOCKED_PRIVATE_DNS_RESOLUTION',
        `Outbound HTTP target '${parsed.host}' resolved to invalid IP address '${addr}'.`,
      );
    }
  }

  if (!firstSafe) {
    throw new SsrfBlockedError(
      'SSRF_DNS_RESOLUTION_FAILED',
      `Outbound HTTP target '${parsed.host}' resolved to no usable IP addresses.`,
    );
  }

  return {
    url: parsed,
    allowlisted: false,
    pinnedAddress: firstSafe.address,
    pinnedFamily: firstSafe.family,
  };
}

/**
 * Async DNS-resolving SSRF guard (Wave-17 Sprint 01: O-P0-2, N-P2-1).
 * Validates URL syntax/host rules AND resolves DNS (`dns.lookup(..., { all: true })`),
 * rejecting if ANY resolved IPv4/IPv6 address is private, loopback, link-local, or cloud metadata.
 */
export async function assertSafeOutboundHttpUrlWithDnsAsync(
  rawUrl: string | null | undefined,
  options?: OutboundUrlGuardOptions,
): Promise<URL> {
  const resolved = await resolveAndAssertSafeOutboundUrlAsync(rawUrl, options);
  return resolved.url;
}

function normalizeRequestHeaders(headersInit?: HeadersInit): Record<string, string> {
  const out: Record<string, string> = {};
  if (!headersInit) return out;
  if (headersInit instanceof Headers) {
    headersInit.forEach((v, k) => {
      out[k] = v;
    });
    return out;
  }
  if (Array.isArray(headersInit)) {
    for (const [k, v] of headersInit) {
      out[k] = v;
    }
    return out;
  }
  for (const [k, v] of Object.entries(headersInit)) {
    if (v !== undefined) {
      out[k] = String(v);
    }
  }
  return out;
}

async function normalizeRequestBody(body: BodyInit | null | undefined): Promise<Buffer | null> {
  if (body === null || body === undefined) return null;
  if (typeof body === 'string') return Buffer.from(body, 'utf8');
  if (Buffer.isBuffer(body)) return body;
  if (body instanceof Uint8Array) return Buffer.from(body.buffer, body.byteOffset, body.byteLength);
  if (body instanceof ArrayBuffer) return Buffer.from(body);
  if (body instanceof URLSearchParams) return Buffer.from(body.toString(), 'utf8');
  if (typeof Blob !== 'undefined' && body instanceof Blob) {
    return Buffer.from(await body.arrayBuffer());
  }
  throw new SsrfBlockedError('SSRF_UNSUPPORTED_BODY_TYPE', 'Unsupported outbound fetch body type.');
}

/**
 * DNS-pinning outbound HTTP/HTTPS fetch helper (Wave-17 Sprint 01: N-P2-1).
 *
 * Resolves and validates all DNS A/AAAA records via `resolveAndAssertSafeOutboundUrlAsync`,
 * then pins the TCP/TLS connection strictly to the validated resolved IP address while
 * preserving TLS SNI (`servername`) and the HTTP `Host` header. Prevents TOCTOU DNS rebinding
 * between SSRF validation and socket connection and does not auto-follow unvalidated redirects.
 */
export async function safePinnedOutboundFetchAsync(
  rawUrl: string,
  init?: RequestInit,
  guardOptions?: OutboundUrlGuardOptions,
): Promise<Response> {
  const resolved = await resolveAndAssertSafeOutboundUrlAsync(rawUrl, guardOptions);
  const targetUrl = resolved.url;
  const bareHost = targetUrl.hostname.replace(/^\[|\]$/g, '');
  const isHttps = targetUrl.protocol === 'https:';
  const method = (init?.method ?? 'GET').toUpperCase();
  const headers = normalizeRequestHeaders(init?.headers);
  const bodyBuf = await normalizeRequestBody(init?.body ?? null);

  if (bodyBuf && !Object.keys(headers).some((k) => k.toLowerCase() === 'content-length')) {
    headers['content-length'] = String(bodyBuf.byteLength);
  }
  if (!Object.keys(headers).some((k) => k.toLowerCase() === 'host')) {
    headers['host'] = targetUrl.host;
  }

  return new Promise<Response>((resolve, reject) => {
    const signal = init?.signal ?? undefined;
    if (signal?.aborted) {
      reject(signal.reason ?? new Error('OUTBOUND_FETCH_ABORTED'));
      return;
    }

    const pinnedLookup: http.RequestOptions['lookup'] =
      resolved.pinnedAddress && resolved.pinnedFamily
        ? ((_hostname: string, opts: unknown, cb: unknown) => {
            const callback =
              typeof opts === 'function'
                ? (opts as (err: NodeJS.ErrnoException | null, address: unknown, family?: number) => void)
                : (cb as (err: NodeJS.ErrnoException | null, address: unknown, family?: number) => void);
            const wantsAll =
              typeof opts === 'object' && opts !== null && (opts as { all?: boolean }).all === true;
            if (wantsAll) {
              callback(null, [{ address: resolved.pinnedAddress!, family: resolved.pinnedFamily! }]);
            } else {
              callback(null, resolved.pinnedAddress!, resolved.pinnedFamily!);
            }
          }) as http.RequestOptions['lookup']
        : undefined;

    const requestOptions: https.RequestOptions = {
      protocol: targetUrl.protocol,
      hostname: bareHost,
      port: targetUrl.port ? Number(targetUrl.port) : isHttps ? 443 : 80,
      path: `${targetUrl.pathname}${targetUrl.search}`,
      method,
      headers,
      ...(pinnedLookup ? { lookup: pinnedLookup } : {}),
      ...(isHttps && isIP(bareHost) === 0 ? { servername: bareHost } : {}),
    };

    const req = (isHttps ? https.request : http.request)(requestOptions, (res) => {
      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer | string) => {
        chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
      });
      res.on('end', () => {
        if (signal && onAbort) {
          signal.removeEventListener('abort', onAbort);
        }
        const status = res.statusCode ?? 502;
        const respHeaders = new Headers();
        for (const [k, v] of Object.entries(res.headers)) {
          if (v === undefined) continue;
          if (Array.isArray(v)) {
            for (const item of v) respHeaders.append(k, item);
          } else {
            respHeaders.set(k, v);
          }
        }
        const payload = Buffer.concat(chunks);
        const nullBodyStatus = status === 101 || status === 204 || status === 205 || status === 304;
        resolve(
          new Response(nullBodyStatus ? null : payload, {
            status,
            statusText: res.statusMessage ?? '',
            headers: respHeaders,
          }),
        );
      });
      res.on('error', (err) => {
        if (signal && onAbort) {
          signal.removeEventListener('abort', onAbort);
        }
        reject(err);
      });
    });

    const onAbort = () => {
      const abortErr = signal?.reason instanceof Error ? signal.reason : new Error('OUTBOUND_FETCH_ABORTED');
      req.destroy(abortErr);
    };
    if (signal) {
      signal.addEventListener('abort', onAbort, { once: true });
    }

    req.on('error', (err) => {
      if (signal) {
        signal.removeEventListener('abort', onAbort);
      }
      reject(err);
    });

    if (bodyBuf && bodyBuf.byteLength > 0) {
      req.write(bodyBuf);
    }
    req.end();
  });
}
