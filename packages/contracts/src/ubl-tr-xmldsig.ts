/**
 * NOT USED IN PRODUCTION since Wave-7 Sprint 02 (owner decision D7: Logo ERP is the sole issuer of legal documents). Known defects, unfixed: C14N entity handling (N2a), missing XAdES IssuerSerial (N2b), missing cbc:CopyIndicator (N2c), GİB 1200 treated as final (P2-1). Do not wire back into a production path without fixing all four. KBS helpers in this package remain in use.
 */
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { Decimal, Money } from '@panoptesh/kernel';

// =============================================================================
// 1. Structural XML DOM Parser, Inclusive C14N 1.1 & Exclusive C14N (xml-exc-c14n#)
// =============================================================================

export interface XmlElementNode {
  readonly kind: 'element';
  readonly tagName: string;
  readonly attrs: ReadonlyArray<{ readonly name: string; readonly value: string }>;
  readonly children: ReadonlyArray<XmlNode>;
}

export interface XmlTextNode {
  readonly kind: 'text';
  readonly value: string;
}

export type XmlNode = XmlElementNode | XmlTextNode;

export function escapeXmlText(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function parseXmlDocument(xml: string): XmlElementNode | null {
  let pos = 0;
  const len = xml.length;

  const skipProlog = (): void => {
    while (pos < len) {
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      if (xml.startsWith('<?', pos)) {
        const end = xml.indexOf('?>', pos + 2);
        if (end === -1) return;
        pos = end + 2;
        continue;
      }
      if (xml.startsWith('<!--', pos)) {
        const end = xml.indexOf('-->', pos + 4);
        if (end === -1) return;
        pos = end + 3;
        continue;
      }
      break;
    }
  };

  const readElement = (): XmlElementNode | null => {
    if (xml[pos] !== '<' || xml[pos + 1] === '/') return null;
    pos += 1;
    const tagStart = pos;
    while (pos < len && !/[\s/>]/.test(xml[pos]!)) pos += 1;
    const tagName = xml.slice(tagStart, pos);
    if (!tagName) return null;

    const attrs: Array<{ name: string; value: string }> = [];
    while (pos < len) {
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      if (xml.startsWith('/>', pos)) {
        pos += 2;
        return { kind: 'element', tagName, attrs, children: [] };
      }
      if (xml[pos] === '>') {
        pos += 1;
        break;
      }
      const attrStart = pos;
      while (pos < len && !/[\s=/>]/.test(xml[pos]!)) pos += 1;
      const attrName = xml.slice(attrStart, pos);
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      if (xml[pos] !== '=') return null;
      pos += 1;
      while (pos < len && /\s/.test(xml[pos]!)) pos += 1;
      const quote = xml[pos];
      if (quote !== '"' && quote !== "'") return null;
      pos += 1;
      const valStart = pos;
      while (pos < len && xml[pos] !== quote) pos += 1;
      if (pos >= len) return null;
      const attrValue = xml.slice(valStart, pos);
      pos += 1;
      attrs.push({ name: attrName, value: attrValue });
    }

    const children: XmlNode[] = [];
    while (pos < len) {
      if (xml.startsWith('<!--', pos)) {
        const end = xml.indexOf('-->', pos + 4);
        if (end === -1) return null;
        pos = end + 3;
        continue;
      }
      if (xml.startsWith(`</${tagName}`, pos)) {
        const closeStart = pos + 2 + tagName.length;
        let closeCursor = closeStart;
        while (closeCursor < len && /\s/.test(xml[closeCursor]!)) closeCursor += 1;
        if (xml[closeCursor] !== '>') return null;
        pos = closeCursor + 1;
        return { kind: 'element', tagName, attrs, children };
      }
      if (xml[pos] === '<') {
        if (xml[pos + 1] === '/') {
          return null;
        }
        const childEl = readElement();
        if (!childEl) return null;
        children.push(childEl);
      } else {
        const textStart = pos;
        while (pos < len && xml[pos] !== '<') pos += 1;
        const textVal = xml.slice(textStart, pos);
        if (textVal.length > 0) {
          children.push({ kind: 'text', value: textVal });
        }
      }
    }
    return null;
  };

  skipProlog();
  const root = readElement();
  if (!root) return null;
  skipProlog();
  return pos === len ? root : null;
}

export function findFirstElementByTag(
  node: XmlElementNode,
  tagName: string,
): XmlElementNode | null {
  if (node.tagName === tagName) return node;
  for (const child of node.children) {
    if (child.kind === 'element') {
      const found = findFirstElementByTag(child, tagName);
      if (found) return found;
    }
  }
  return null;
}

export function findElementsByTag(
  node: XmlElementNode,
  tagName: string,
): XmlElementNode[] {
  const matches: XmlElementNode[] = [];
  if (node.tagName === tagName) matches.push(node);
  for (const child of node.children) {
    if (child.kind === 'element') {
      matches.push(...findElementsByTag(child, tagName));
    }
  }
  return matches;
}

export function getElementTextContent(node: XmlElementNode | null): string {
  if (!node) return '';
  let out = '';
  for (const child of node.children) {
    if (child.kind === 'text') out += child.value;
    else out += getElementTextContent(child);
  }
  return out;
}

export function getElementAttr(node: XmlElementNode, name: string): string | undefined {
  return node.attrs.find((a) => a.name === name)?.value;
}

/**
 * Finds the first matching element and the cumulative ancestor namespace map
 * (`prefix -> uri`, where `''` represents default `xmlns`).
 */
export function findElementWithAncestors(
  root: XmlElementNode,
  tagName: string,
  inheritedNs: ReadonlyMap<string, string> = new Map(),
): { readonly node: XmlElementNode; readonly ancestorNs: ReadonlyMap<string, string> } | null {
  if (root.tagName === tagName) {
    return { node: root, ancestorNs: inheritedNs };
  }
  const currentScope = new Map(inheritedNs);
  for (const a of root.attrs) {
    if (a.name === 'xmlns') {
      currentScope.set('', a.value);
    } else if (a.name.startsWith('xmlns:')) {
      currentScope.set(a.name.slice('xmlns:'.length), a.value);
    }
  }
  for (const child of root.children) {
    if (child.kind === 'element') {
      const found = findElementWithAncestors(child, tagName, currentScope);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Produces W3C Canonical XML (C14N 1.1) serialization for an element subtree.
 */
export function canonicalizeXmlC14n(
  node: XmlElementNode,
  excludeTagNames: ReadonlySet<string> = new Set(),
): string {
  const nsAttrs = node.attrs
    .filter((a) => a.name === 'xmlns' || a.name.startsWith('xmlns:'))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const stdAttrs = node.attrs
    .filter((a) => a.name !== 'xmlns' && !a.name.startsWith('xmlns:'))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  const renderedAttrs = [...nsAttrs, ...stdAttrs]
    .map((a) => ` ${a.name}="${a.value}"`)
    .join('');

  const filteredChildren = node.children.filter(
    (c) => c.kind !== 'element' || !excludeTagNames.has(c.tagName),
  );

  const innerParts: string[] = [];
  for (const child of filteredChildren) {
    if (child.kind === 'text') {
      innerParts.push(child.value.replace(/\r\n?/g, '\n'));
    } else {
      innerParts.push(canonicalizeXmlC14n(child, excludeTagNames));
    }
  }

  return `<${node.tagName}${renderedAttrs}>${innerParts.join('')}</${node.tagName}>`;
}

/**
 * Produces W3C Exclusive XML Canonicalization (`http://www.w3.org/2001/10/xml-exc-c14n#`)
 * over an element subtree, rendering only visibly utilized namespace prefixes (or those in
 * `inclusivePrefixes`) that are not already identically rendered in-scope by an ancestor.
 */
export function canonicalizeXmlExcC14n(
  node: XmlElementNode,
  excludeTagNames: ReadonlySet<string> = new Set(),
  declaredAncestorNs: ReadonlyMap<string, string> = new Map(),
  renderedInScopeNs: ReadonlyMap<string, string> = new Map(),
  inclusivePrefixes: ReadonlySet<string> = new Set(),
): string {
  const effectiveNs = new Map(declaredAncestorNs);
  for (const a of node.attrs) {
    if (a.name === 'xmlns') {
      effectiveNs.set('', a.value);
    } else if (a.name.startsWith('xmlns:')) {
      effectiveNs.set(a.name.slice('xmlns:'.length), a.value);
    }
  }

  const visiblyUtilized = new Set<string>();
  const colonIdx = node.tagName.indexOf(':');
  const elPrefix = colonIdx > 0 ? node.tagName.slice(0, colonIdx) : '';
  visiblyUtilized.add(elPrefix);

  const stdAttrs = node.attrs
    .filter((a) => a.name !== 'xmlns' && !a.name.startsWith('xmlns:'))
    .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));

  for (const attr of stdAttrs) {
    const aColon = attr.name.indexOf(':');
    if (aColon > 0) {
      const attrPrefix = attr.name.slice(0, aColon);
      if (attrPrefix !== 'xml') {
        visiblyUtilized.add(attrPrefix);
      }
    }
  }

  for (const inc of inclusivePrefixes) {
    if (effectiveNs.has(inc)) {
      visiblyUtilized.add(inc);
    }
  }

  const nextRenderedInScope = new Map(renderedInScopeNs);
  const renderedNsAttrs: Array<{ name: string; value: string }> = [];

  for (const prefix of visiblyUtilized) {
    const uri = effectiveNs.get(prefix);
    if (prefix === '') {
      const prevDefault = renderedInScopeNs.get('');
      if (uri === undefined || uri === '') {
        if (prevDefault !== undefined && prevDefault !== '') {
          renderedNsAttrs.push({ name: 'xmlns', value: '' });
          nextRenderedInScope.set('', '');
        }
      } else if (prevDefault !== uri) {
        renderedNsAttrs.push({ name: 'xmlns', value: uri });
        nextRenderedInScope.set('', uri);
      }
    } else if (uri !== undefined && uri !== '') {
      if (renderedInScopeNs.get(prefix) !== uri) {
        renderedNsAttrs.push({ name: `xmlns:${prefix}`, value: uri });
        nextRenderedInScope.set(prefix, uri);
      }
    }
  }

  renderedNsAttrs.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const renderedAllAttrs = [...renderedNsAttrs, ...stdAttrs]
    .map((a) => ` ${a.name}="${a.value}"`)
    .join('');

  const filteredChildren = node.children.filter(
    (c) => c.kind !== 'element' || !excludeTagNames.has(c.tagName),
  );

  const innerParts: string[] = [];
  for (const child of filteredChildren) {
    if (child.kind === 'text') {
      innerParts.push(child.value.replace(/\r\n?/g, '\n'));
    } else {
      innerParts.push(
        canonicalizeXmlExcC14n(
          child,
          excludeTagNames,
          effectiveNs,
          nextRenderedInScope,
          inclusivePrefixes,
        ),
      );
    }
  }

  return `<${node.tagName}${renderedAllAttrs}>${innerParts.join('')}</${node.tagName}>`;
}

// =============================================================================
// 2. Mali Mühür Signer & X.509 Public Key Extraction
// =============================================================================

function readAsn1DerElement(
  buf: Buffer,
  offset: number,
): { readonly tag: number; readonly headerLen: number; readonly contentLen: number; readonly totalLen: number } | null {
  if (offset >= buf.length) return null;
  const tag = buf[offset]!;
  if (offset + 1 >= buf.length) return null;
  const firstLenByte = buf[offset + 1]!;
  if ((firstLenByte & 0x80) === 0) {
    const contentLen = firstLenByte;
    const headerLen = 2;
    const totalLen = headerLen + contentLen;
    return offset + totalLen <= buf.length ? { tag, headerLen, contentLen, totalLen } : null;
  }
  const numLenBytes = firstLenByte & 0x7f;
  if (numLenBytes === 0 || numLenBytes > 4 || offset + 2 + numLenBytes > buf.length) {
    return null;
  }
  let contentLen = 0;
  for (let i = 0; i < numLenBytes; i += 1) {
    contentLen = (contentLen << 8) | buf[offset + 2 + i]!;
  }
  const headerLen = 2 + numLenBytes;
  const totalLen = headerLen + contentLen;
  return offset + totalLen <= buf.length ? { tag, headerLen, contentLen, totalLen } : null;
}

export function extractPublicKeyFromX509CertBase64(certBase64: string): crypto.KeyObject | null {
  try {
    const certDer = Buffer.from(certBase64.trim(), 'base64');
    try {
      const x509 = new crypto.X509Certificate(certDer);
      if (x509.publicKey) {
        return x509.publicKey;
      }
    } catch {
      // Fallback to direct ASN.1 DER walk
    }

    const outerSeq = readAsn1DerElement(certDer, 0);
    if (!outerSeq || outerSeq.tag !== 0x30) return null;
    const tbsOffset = outerSeq.headerLen;
    const tbsSeq = readAsn1DerElement(certDer, tbsOffset);
    if (!tbsSeq || tbsSeq.tag !== 0x30) return null;

    let cursor = tbsOffset + tbsSeq.headerLen;
    const tbsEnd = tbsOffset + tbsSeq.totalLen;

    const firstField = readAsn1DerElement(certDer, cursor);
    if (!firstField) return null;
    if (firstField.tag === 0xa0) {
      cursor += firstField.totalLen;
    }

    for (let i = 0; i < 5; i += 1) {
      const el = readAsn1DerElement(certDer, cursor);
      if (!el || cursor + el.totalLen > tbsEnd) return null;
      cursor += el.totalLen;
    }

    const spkiEl = readAsn1DerElement(certDer, cursor);
    if (!spkiEl || spkiEl.tag !== 0x30 || cursor + spkiEl.totalLen > tbsEnd) return null;
    const spkiDer = certDer.subarray(cursor, cursor + spkiEl.totalLen);
    return crypto.createPublicKey({ key: spkiDer, format: 'der', type: 'spki' });
  } catch {
    return null;
  }
}

export class MaliMuhurSignerError extends Error {
  readonly code: string;
  constructor(code: string, message: string) {
    super(`[${code}] ${message}`);
    this.code = code;
    this.name = 'MaliMuhurSignerError';
  }
}

export interface MaliMuhurSigner {
  readonly signerKind: 'PKCS11_HSM' | 'PEM_KEY';
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;
  signSha256(payload: Buffer): Buffer;
}

export interface Pkcs11BindingLike {
  load(modulePath: string): void;
  C_Initialize(): void;
  C_Finalize(): void;
  C_GetSlotList(tokenPresent: boolean): unknown[];
  C_OpenSession(slot: unknown, flags: number): unknown;
  C_Login(session: unknown, userType: number, pin: string): void;
  C_FindObjectsInit(session: unknown, template: Array<{ type: number; value: unknown }>): void;
  C_FindObjects(session: unknown, maxObjectCount: number): unknown[];
  C_FindObjectsFinal(session: unknown): void;
  C_SignInit(session: unknown, mechanism: { mechanism: number }, key: unknown): void;
  C_Sign(session: unknown, input: Buffer, output: Buffer): Buffer;
  C_Logout(session: unknown): void;
  C_CloseSession(session: unknown): void;
}

export interface Pkcs11MaliMuhurSignerConfig {
  readonly modulePath: string;
  readonly slotIndex?: number | undefined;
  readonly pin: string;
  readonly keyLabel?: string | undefined;
  readonly publicKeyPem?: string | undefined;
  readonly x509CertBase64: string;
  readonly pkcs11ModuleFactory?: (() => Pkcs11BindingLike) | undefined;
}

export class Pkcs11MaliMuhurSigner implements MaliMuhurSigner {
  readonly signerKind = 'PKCS11_HSM' as const;
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;
  private readonly modulePath: string;
  private readonly slotIndex: number;
  private readonly pin: string;
  private readonly keyLabel: string | undefined;
  private readonly pkcs11ModuleFactory: (() => Pkcs11BindingLike) | undefined;

  constructor(config: Pkcs11MaliMuhurSignerConfig) {
    if (!config.modulePath.trim() || !config.pin.trim() || !config.x509CertBase64.trim()) {
      throw new MaliMuhurSignerError(
        'MALI_MUHUR_PKCS11_CONFIG_INVALID',
        'Pkcs11MaliMuhurSigner requires modulePath, pin, and x509CertBase64.',
      );
    }
    this.modulePath = config.modulePath.trim();
    this.slotIndex = config.slotIndex ?? 0;
    this.pin = config.pin;
    this.keyLabel = config.keyLabel?.trim();
    this.x509CertBase64 = config.x509CertBase64.trim();
    const extracted = extractPublicKeyFromX509CertBase64(this.x509CertBase64);
    this.publicKeyPem =
      config.publicKeyPem?.trim() ||
      (extracted ? extracted.export({ type: 'spki', format: 'pem' }).toString() : '');
    if (!this.publicKeyPem) {
      throw new MaliMuhurSignerError(
        'MALI_MUHUR_CERT_INVALID',
        'Unable to extract SPKI public key from x509CertBase64.',
      );
    }
    this.pkcs11ModuleFactory = config.pkcs11ModuleFactory;
  }

  private loadPkcs11(): Pkcs11BindingLike {
    if (this.pkcs11ModuleFactory) {
      return this.pkcs11ModuleFactory();
    }
    const req = createRequire(import.meta.url);
    const mod = req('pkcs11js') as { PKCS11: new () => Pkcs11BindingLike };
    return new mod.PKCS11();
  }

  signSha256(payload: Buffer): Buffer {
    const pkcs11 = this.loadPkcs11();
    pkcs11.load(this.modulePath);
    pkcs11.C_Initialize();
    let session: unknown;
    try {
      const slots = pkcs11.C_GetSlotList(true);
      const slot = slots[this.slotIndex];
      if (!slot) {
        throw new MaliMuhurSignerError(
          'MALI_MUHUR_PKCS11_SLOT_MISSING',
          `PKCS#11 slot index ${this.slotIndex} not available.`,
        );
      }
      session = pkcs11.C_OpenSession(slot, 0x00000004);
      pkcs11.C_Login(session, 1, this.pin);

      const template: Array<{ type: number; value: unknown }> = [
        { type: 0x00000000, value: 3 },
        { type: 0x00000108, value: true },
      ];
      if (this.keyLabel) {
        template.push({ type: 0x00000003, value: this.keyLabel });
      }
      pkcs11.C_FindObjectsInit(session, template);
      const objs = pkcs11.C_FindObjects(session, 1);
      pkcs11.C_FindObjectsFinal(session);
      const privKey = objs[0];
      if (!privKey) {
        throw new MaliMuhurSignerError(
          'MALI_MUHUR_PKCS11_KEY_NOT_FOUND',
          'No Mali Muhur signing private key found in PKCS#11 HSM slot.',
        );
      }

      pkcs11.C_SignInit(session, { mechanism: 0x00000040 }, privKey);
      return pkcs11.C_Sign(session, payload, Buffer.alloc(512));
    } finally {
      if (session !== undefined) {
        try {
          pkcs11.C_Logout(session);
        } catch {
          // ignore
        }
        try {
          pkcs11.C_CloseSession(session);
        } catch {
          // ignore
        }
      }
      try {
        pkcs11.C_Finalize();
      } catch {
        // ignore
      }
    }
  }
}

export class PemMaliMuhurSigner implements MaliMuhurSigner {
  readonly signerKind = 'PEM_KEY' as const;
  readonly privateKeyPem: string;
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;

  constructor(material: {
    readonly privateKeyPem: string;
    readonly publicKeyPem: string;
    readonly x509CertBase64: string;
  }) {
    this.privateKeyPem = material.privateKeyPem;
    this.publicKeyPem = material.publicKeyPem;
    this.x509CertBase64 = material.x509CertBase64;
  }

  signSha256(payload: Buffer): Buffer {
    return crypto.sign('sha256', payload, this.privateKeyPem);
  }
}

export function buildMaliMuhurRsa2048AndX509Material(config?: {
  readonly privateKeyPem?: string | undefined;
  readonly publicKeyPem?: string | undefined;
  readonly x509CertBase64?: string | undefined;
  readonly x509CertPem?: string | undefined;
}): {
  readonly privateKeyPem: string;
  readonly publicKeyPem: string;
  readonly x509CertBase64: string;
} {
  const envPrivPem = (
    config?.privateKeyPem ?? process.env['PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM']
  )?.trim();
  const envPubPem = (
    config?.publicKeyPem ?? process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM']
  )?.trim();

  if (!envPrivPem || !envPrivPem.includes('PRIVATE KEY')) {
    throw new MaliMuhurSignerError(
      'MALI_MUHUR_SIGNER_NOT_CONFIGURED',
      'PANOPTESH_MALI_MUHUR_PRIVATE_KEY_PEM (or PKCS#11 HSM signer) must be configured.',
    );
  }

  const privateKey = envPrivPem;
  const publicKey =
    envPubPem && envPubPem.includes('PUBLIC KEY')
      ? envPubPem
      : crypto.createPublicKey(envPrivPem).export({ type: 'spki', format: 'pem' }).toString();

  const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });

  const rawCertPem = (
    config?.x509CertPem ?? process.env['PANOPTESH_MALI_MUHUR_CERT_PEM']
  )?.trim();
  const rawCertB64 = (
    config?.x509CertBase64 ?? process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64']
  )?.trim();

  let x509CertDer: Buffer | null = null;
  if (rawCertPem && rawCertPem.includes('BEGIN CERTIFICATE')) {
    const parsedCert = new crypto.X509Certificate(rawCertPem);
    x509CertDer = parsedCert.raw;
  } else if (rawCertB64 && rawCertB64.length > 0) {
    const cleanB64 = rawCertB64
      .replace(/-----BEGIN CERTIFICATE-----/g, '')
      .replace(/-----END CERTIFICATE-----/g, '')
      .replace(/\s+/g, '');
    const parsedCert = new crypto.X509Certificate(Buffer.from(cleanB64, 'base64'));
    x509CertDer = parsedCert.raw;
  }

  if (!x509CertDer) {
    throw new MaliMuhurSignerError(
      'MALI_MUHUR_CERT_NOT_CONFIGURED',
      'CA-issued Mali Mühür X.509 certificate (PANOPTESH_MALI_MUHUR_CERT_BASE64 or PANOPTESH_MALI_MUHUR_CERT_PEM) is required; self-signed KamuSM cert fabrication is prohibited.',
    );
  }

  const verifiedCert = new crypto.X509Certificate(x509CertDer);
  const certSpkiDer = verifiedCert.publicKey.export({ type: 'spki', format: 'der' });
  if (!certSpkiDer.equals(spkiDer)) {
    throw new MaliMuhurSignerError(
      'MALI_MUHUR_CERT_SPKI_MISMATCH',
      'Configured Mali Mühür X.509 certificate public key does not match the configured private key.',
    );
  }

  return {
    privateKeyPem: privateKey,
    publicKeyPem: publicKey,
    x509CertBase64: x509CertDer.toString('base64'),
  };
}

export function resolveMaliMuhurSigner(override?: {
  readonly privateKeyPem?: string | undefined;
  readonly publicKeyPem?: string | undefined;
  readonly x509CertBase64?: string | undefined;
  readonly x509CertPem?: string | undefined;
}): MaliMuhurSigner {
  if (override?.privateKeyPem && (override.x509CertBase64 || override.x509CertPem)) {
    return new PemMaliMuhurSigner(buildMaliMuhurRsa2048AndX509Material(override));
  }

  const pkcs11Lib = process.env['PANOPTESH_MALI_MUHUR_PKCS11_LIB']?.trim();
  const pkcs11Pin = process.env['PANOPTESH_MALI_MUHUR_PKCS11_PIN']?.trim();
  const pkcs11Cert = process.env['PANOPTESH_MALI_MUHUR_CERT_BASE64']?.trim();
  if (pkcs11Lib && pkcs11Pin && pkcs11Cert) {
    return new Pkcs11MaliMuhurSigner({
      modulePath: pkcs11Lib,
      slotIndex: Math.trunc(Number(process.env['PANOPTESH_MALI_MUHUR_PKCS11_SLOT'] ?? 0) || 0),
      pin: pkcs11Pin,
      keyLabel: process.env['PANOPTESH_MALI_MUHUR_PKCS11_LABEL'],
      x509CertBase64: pkcs11Cert,
    });
  }

  return new PemMaliMuhurSigner(buildMaliMuhurRsa2048AndX509Material(override));
}

// =============================================================================
// 3. UBL-TR 1.2.1 XAdES-BES Signing & Verification (Exc-C14N + Enveloped Signature)
// =============================================================================

export interface UblTrXadesVerificationResult {
  readonly valid: boolean;
  readonly algorithm: 'RSA-SHA256';
  readonly x509CertPresent: boolean;
  readonly digestVerified: boolean;
}

/**
 * Signs a UBL-TR document (Invoice or Ticket) whose XML already contains the
 * `<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>`
 * wrapper.
 *
 * Computes `<ds:DigestValue>` over the **final UBL-TR document WITH `<ext:UBLExtensions>` present**
 * using Exclusive XML Canonicalization (`http://www.w3.org/2001/10/xml-exc-c14n#`) with
 * `http://www.w3.org/2000/09/xmldsig#enveloped-signature` (excluding only `<ds:Signature>`).
 */
export function signUblDocumentWithXadesBes(params: {
  readonly documentXmlWithEmptyExtensions: string;
  readonly signatureIdSuffix: string;
  readonly signingTimeIso: string;
  readonly signer: MaliMuhurSigner;
}): string {
  const parsedDoc = parseXmlDocument(params.documentXmlWithEmptyExtensions);
  if (!parsedDoc) {
    throw new Error('UBL_TR_XML_MALFORMED: Unable to parse UBL-TR document prior to XAdES signing.');
  }
  const extNode = findFirstElementByTag(parsedDoc, 'ext:UBLExtensions');
  const extContentNode = extNode ? findFirstElementByTag(extNode, 'ext:ExtensionContent') : null;
  if (!extNode || !extContentNode) {
    throw new Error(
      'UBL_TR_EXT_WRAPPER_MISSING: UBL-TR document must contain <ext:UBLExtensions>/<ext:ExtensionContent> wrapper.',
    );
  }

  const rootNsMap = new Map<string, string>();
  for (const attr of parsedDoc.attrs) {
    if (attr.name === 'xmlns') {
      rootNsMap.set('', attr.value);
    } else if (attr.name.startsWith('xmlns:')) {
      rootNsMap.set(attr.name.slice('xmlns:'.length), attr.value);
    }
  }
  if (!rootNsMap.has('ext')) {
    rootNsMap.set('ext', 'urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2');
  }
  if (!rootNsMap.has('ds')) {
    rootNsMap.set('ds', 'http://www.w3.org/2000/09/xmldsig#');
  }
  if (!rootNsMap.has('xades')) {
    rootNsMap.set('xades', 'http://uri.etsi.org/01903/v1.3.2#');
  }

  // Canonicalize the FULL document WITH <ext:UBLExtensions> wrapper intact (excluding ds:Signature only)
  const docExcC14n = canonicalizeXmlExcC14n(parsedDoc, new Set(['ds:Signature']));
  const docDigestBase64 = crypto
    .createHash('sha256')
    .update(docExcC14n, 'utf8')
    .digest('base64');

  const safeSuffix = params.signatureIdSuffix.replace(/[^A-Za-z0-9_-]/g, '');
  const signatureId = `Signature_${safeSuffix}`;
  const signedPropsId = `XAdES-SignedProps-${safeSuffix}`;

  const certDigestBase64 = crypto
    .createHash('sha256')
    .update(Buffer.from(params.signer.x509CertBase64, 'base64'))
    .digest('base64');

  const rawSignedPropsXml = `<xades:SignedProperties Id="${signedPropsId}"><xades:SignedSignatureProperties><xades:SigningTime>${escapeXmlText(params.signingTimeIso)}</xades:SigningTime><xades:SigningCertificate><xades:Cert><xades:CertDigest><ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/><ds:DigestValue>${certDigestBase64}</ds:DigestValue></xades:CertDigest></xades:Cert></xades:SigningCertificate></xades:SignedSignatureProperties></xades:SignedProperties>`;

  const parsedSignedProps = parseXmlDocument(rawSignedPropsXml);
  const signedPropsExcC14n = parsedSignedProps
    ? canonicalizeXmlExcC14n(parsedSignedProps, new Set(), rootNsMap)
    : rawSignedPropsXml;

  const signedPropsDigestBase64 = crypto
    .createHash('sha256')
    .update(signedPropsExcC14n, 'utf8')
    .digest('base64');

  const rawSignedInfoXml = `<ds:SignedInfo><ds:CanonicalizationMethod Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/><ds:SignatureMethod Algorithm="http://www.w3.org/2001/04/xmldsig-more#rsa-sha256"/><ds:Reference URI=""><ds:Transforms><ds:Transform Algorithm="http://www.w3.org/2000/09/xmldsig#enveloped-signature"/><ds:Transform Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/></ds:Transforms><ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/><ds:DigestValue>${docDigestBase64}</ds:DigestValue></ds:Reference><ds:Reference Type="http://uri.etsi.org/01903#SignedProperties" URI="#${signedPropsId}"><ds:Transforms><ds:Transform Algorithm="http://www.w3.org/2001/10/xml-exc-c14n#"/></ds:Transforms><ds:DigestMethod Algorithm="http://www.w3.org/2001/04/xmlenc#sha256"/><ds:DigestValue>${signedPropsDigestBase64}</ds:DigestValue></ds:Reference></ds:SignedInfo>`;

  const parsedSignedInfo = parseXmlDocument(rawSignedInfoXml);
  const signedInfoExcC14n = parsedSignedInfo
    ? canonicalizeXmlExcC14n(parsedSignedInfo, new Set(), rootNsMap)
    : rawSignedInfoXml;

  const signatureValueBase64 = params.signer
    .signSha256(Buffer.from(signedInfoExcC14n, 'utf8'))
    .toString('base64');

  const signatureXml = `<ds:Signature Id="${signatureId}">${rawSignedInfoXml}<ds:SignatureValue>${signatureValueBase64}</ds:SignatureValue><ds:KeyInfo><ds:X509Data><ds:X509Certificate>${params.signer.x509CertBase64}</ds:X509Certificate></ds:X509Data></ds:KeyInfo><ds:Object><xades:QualifyingProperties Target="#${signatureId}">${rawSignedPropsXml}</xades:QualifyingProperties></ds:Object></ds:Signature>`;

  const emptyExtRe = /<ext:ExtensionContent>\s*<\/ext:ExtensionContent>/;
  if (!emptyExtRe.test(params.documentXmlWithEmptyExtensions)) {
    throw new Error('UBL_TR_EXT_CONTENT_SLOT_NOT_FOUND');
  }
  return params.documentXmlWithEmptyExtensions.replace(
    emptyExtRe,
    `<ext:ExtensionContent>${signatureXml}</ext:ExtensionContent>`,
  );
}

/**
 * Verifies the UBL-TR 1.2.1 XAdES-BES digital signature & SHA-256 reference digests
 * using Exclusive XML Canonicalization (`http://www.w3.org/2001/10/xml-exc-c14n#`) over
 * the full document WITH `<ext:UBLExtensions>` present (excluding only `<ds:Signature>`).
 */
export function verifyUblTrXadesBesSignature(
  ublXml: string,
  publicKeyPem?: string,
): UblTrXadesVerificationResult {
  const parsedRoot = parseXmlDocument(ublXml);
  if (!parsedRoot) {
    return {
      valid: false,
      algorithm: 'RSA-SHA256',
      x509CertPresent: false,
      digestVerified: false,
    };
  }

  const ublExtensionsNode = findFirstElementByTag(parsedRoot, 'ext:UBLExtensions');
  const signedInfoFound = findElementWithAncestors(parsedRoot, 'ds:SignedInfo');
  const sigValNode = findFirstElementByTag(parsedRoot, 'ds:SignatureValue');
  const x509Node = findFirstElementByTag(parsedRoot, 'ds:X509Certificate');
  const signedPropsFound = findElementWithAncestors(parsedRoot, 'xades:SignedProperties');

  const x509B64 = getElementTextContent(x509Node).trim();
  const x509CertPresent = x509B64.length > 64;

  if (!ublExtensionsNode || !signedInfoFound || !sigValNode || !signedPropsFound) {
    return {
      valid: false,
      algorithm: 'RSA-SHA256',
      x509CertPresent,
      digestVerified: false,
    };
  }

  const signedInfoNode = signedInfoFound.node;
  const signedPropsNode = signedPropsFound.node;

  const refs = findElementsByTag(signedInfoNode, 'ds:Reference');
  const invoiceRefNode = refs.find((r) => getElementAttr(r, 'URI') === '');
  const signedPropsRefNode = refs.find(
    (r) => getElementAttr(r, 'Type') === 'http://uri.etsi.org/01903#SignedProperties',
  );

  const claimedInvoiceDigest = getElementTextContent(
    invoiceRefNode ? findFirstElementByTag(invoiceRefNode, 'ds:DigestValue') : null,
  ).trim();
  const claimedSignedPropsDigest = getElementTextContent(
    signedPropsRefNode ? findFirstElementByTag(signedPropsRefNode, 'ds:DigestValue') : null,
  ).trim();

  if (!claimedInvoiceDigest || !claimedSignedPropsDigest) {
    return {
      valid: false,
      algorithm: 'RSA-SHA256',
      x509CertPresent,
      digestVerified: false,
    };
  }

  // Enveloped-signature + Exclusive C14N: keep <ext:UBLExtensions>, exclude ONLY <ds:Signature>
  const envelopedInvoiceExcC14n = canonicalizeXmlExcC14n(
    parsedRoot,
    new Set(['ds:Signature']),
  );
  const recomputedInvoiceDigest = crypto
    .createHash('sha256')
    .update(envelopedInvoiceExcC14n, 'utf8')
    .digest('base64');

  const signedPropsExcC14n = canonicalizeXmlExcC14n(
    signedPropsNode,
    new Set(),
    signedPropsFound.ancestorNs,
  );
  const recomputedSignedPropsDigest = crypto
    .createHash('sha256')
    .update(signedPropsExcC14n, 'utf8')
    .digest('base64');

  const digestVerified =
    recomputedInvoiceDigest === claimedInvoiceDigest &&
    recomputedSignedPropsDigest === claimedSignedPropsDigest;

  const sigValBase64 = getElementTextContent(sigValNode).trim();
  const signedInfoExcC14n = canonicalizeXmlExcC14n(
    signedInfoNode,
    new Set(),
    signedInfoFound.ancestorNs,
  );

  let rsaSignatureVerified = false;
  try {
    const envFallbackPubKey = process.env['PANOPTESH_MALI_MUHUR_PUBLIC_KEY_PEM']?.trim() || null;
    const resolvedPublicKey =
      publicKeyPem ??
      (x509B64 ? extractPublicKeyFromX509CertBase64(x509B64) : null) ??
      envFallbackPubKey;

    if (resolvedPublicKey) {
      rsaSignatureVerified = crypto.verify(
        'sha256',
        Buffer.from(signedInfoExcC14n, 'utf8'),
        resolvedPublicKey,
        Buffer.from(sigValBase64, 'base64'),
      );
    }
  } catch {
    rsaSignatureVerified = false;
  }

  return {
    valid: Boolean(rsaSignatureVerified && digestVerified && x509CertPresent),
    algorithm: 'RSA-SHA256',
    x509CertPresent,
    digestVerified,
  };
}

export function verifyUblTrXadesSignature(ublXml: string, publicKeyPem?: string): boolean {
  return verifyUblTrXadesBesSignature(ublXml, publicKeyPem).valid;
}

// =============================================================================
// 4. Shared Signed UBL-TR Invoice & e-Adisyon Builders
// =============================================================================

export interface SharedSignedGibInvoiceLineInput {
  readonly id: string;
  readonly name: string;
  readonly qty: number;
  readonly unitCode?: string | undefined;
  readonly netMoney: Money;
}

export interface SharedSignedGibInvoiceInput {
  readonly invoiceRef: string;
  readonly ettnUuid: string;
  readonly documentProfile: 'TEMELFATURA' | 'TICARIFATURA' | 'EARSIVFATURA';
  readonly issueDateIso: string;
  readonly signingTimeIso: string;
  readonly invoiceTypeCode: 'SATIS' | 'ISTISNA';
  readonly currencyCode: 'TRY' | 'EUR' | 'USD' | 'GBP' | 'CHF' | 'AED' | 'SAR' | 'RUB';
  readonly sellerVkn: string;
  readonly sellerPartyName: string;
  readonly sellerTaxOffice?: string | undefined;
  readonly buyerIdentifier: string;
  readonly buyerPartyName: string;
  readonly baseMoney: Money;
  readonly kdvMoney: Money;
  readonly kvMoney: Money;
  readonly kdvPercentStr: string;
  readonly kvPercentStr: string;
  readonly priorOkcPrepaidMoney: Money;
  readonly netPayableMoney: Money;
  readonly unadjustedGrossMoney: Money;
  readonly isCode325Exempt: boolean;
  readonly prepaymentFragmentsXml?: readonly string[] | undefined;
  readonly lines: readonly SharedSignedGibInvoiceLineInput[];
  readonly signer?: MaliMuhurSigner | undefined;
  readonly requireSignature?: boolean | undefined;
}

export function buildSignedGibInvoiceXml(input: SharedSignedGibInvoiceInput): string {
  const cur = input.currencyCode;
  const totalTax = input.kdvMoney.add(input.kvMoney);
  const buyerScheme = input.buyerIdentifier.length === 11 ? 'TCKN' : 'VKN';
  const safeRef = input.invoiceRef.replace(/[^A-Za-z0-9_-]/g, '') || 'INV';

  const linesXml = input.lines
    .map((line, idx) => {
      const lineId = escapeXmlText(line.id || String(idx + 1));
      const qtyDec = Decimal.max(new Decimal(1), new Decimal(String(line.qty || 1)));
      const unitCode = escapeXmlText(line.unitCode ?? 'DAY');
      const unitVal = line.netMoney.amount.dividedBy(qtyDec).toFixed(2);
      return `  <cac:InvoiceLine>
    <cbc:ID>${lineId}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="${unitCode}">${qtyDec.toFixed(2)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${cur}">${line.netMoney.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${escapeXmlText(line.name)}</cbc:Name>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${cur}">${unitVal}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`;
    })
    .join('\n');

  const omitKvSubtotal = input.kvMoney.isZero() && input.isCode325Exempt;
  const kvSubtotalXml = omitKvSubtotal
    ? ''
    : `
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${cur}">${input.baseMoney.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${cur}">${input.kvMoney.amount.toFixed(2)}</cbc:TaxAmount>
      <cbc:Percent>${escapeXmlText(input.kvPercentStr)}</cbc:Percent>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:Name>Konaklama Vergisi</cbc:Name>
          <cbc:TaxTypeCode>0059</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>`;

  const prepayBlock =
    input.prepaymentFragmentsXml && input.prepaymentFragmentsXml.length > 0
      ? `\n${input.prepaymentFragmentsXml.join('\n')}`
      : '';

  const unsignedDocXmlWithEmptyExtensions = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2" xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#">
  <ext:UBLExtensions>
    <ext:UBLExtension>
      <ext:ExtensionContent></ext:ExtensionContent>
    </ext:UBLExtension>
  </ext:UBLExtensions>
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>${input.documentProfile}</cbc:ProfileID>
  <cbc:ID>${escapeXmlText(input.invoiceRef)}</cbc:ID>
  <cbc:UUID>${escapeXmlText(input.ettnUuid)}</cbc:UUID>
  <cbc:IssueDate>${escapeXmlText(input.issueDateIso)}</cbc:IssueDate>
  <cbc:InvoiceTypeCode>${input.invoiceTypeCode}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${cur}</cbc:DocumentCurrencyCode>
  <cac:Signature>
    <cbc:ID schemeID="VKN_TCKN">${escapeXmlText(input.sellerVkn)}</cbc:ID>
    <cac:SignatoryParty>
      <cac:PartyIdentification>
        <cbc:ID schemeID="VKN">${escapeXmlText(input.sellerVkn)}</cbc:ID>
      </cac:PartyIdentification>
    </cac:SignatoryParty>
    <cac:DigitalSignatureAttachment>
      <cac:ExternalReference>
        <cbc:URI>#Signature_${safeRef}</cbc:URI>
      </cac:ExternalReference>
    </cac:DigitalSignatureAttachment>
  </cac:Signature>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="VKN">${escapeXmlText(input.sellerVkn)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${escapeXmlText(input.sellerPartyName)}</cbc:Name>
      </cac:PartyName>
      <cac:PostalAddress>
        <cbc:CitySubdivisionName>Merkez</cbc:CitySubdivisionName>
        <cbc:CityName>Türkiye</cbc:CityName>
        <cac:Country>
          <cbc:Name>Türkiye</cbc:Name>
        </cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cac:TaxScheme>
          <cbc:Name>${escapeXmlText(input.sellerTaxOffice || 'Vergi Dairesi')}</cbc:Name>
        </cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="${buyerScheme}">${escapeXmlText(input.buyerIdentifier)}</cbc:ID>
        <cbc:ID schemeID="VKN_OR_TCKN">${escapeXmlText(input.buyerIdentifier)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${escapeXmlText(input.buyerPartyName)}</cbc:Name>
      </cac:PartyName>
    </cac:Party>
  </cac:AccountingCustomerParty>${prepayBlock}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${cur}">${totalTax.amount.toFixed(2)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${cur}">${input.baseMoney.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${cur}">${input.kdvMoney.amount.toFixed(2)}</cbc:TaxAmount>
      <cbc:Percent>${escapeXmlText(input.kdvPercentStr)}</cbc:Percent>
      <cac:TaxCategory>
        ${input.isCode325Exempt ? '<cbc:TaxExemptionReasonCode>325</cbc:TaxExemptionReasonCode>' : ''}
        <cac:TaxScheme>
          <cbc:Name>KDV</cbc:Name>
          <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>${kvSubtotalXml}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${cur}">${input.baseMoney.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${cur}">${input.baseMoney.amount.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${cur}">${input.unadjustedGrossMoney.amount.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PrepaidAmount currencyID="${cur}">${input.priorOkcPrepaidMoney.amount.toFixed(2)}</cbc:PrepaidAmount>
    <cbc:PayableAmount currencyID="${cur}">${input.netPayableMoney.amount.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${linesXml}
</Invoice>`;

  const shouldSign = input.requireSignature !== false;
  if (!shouldSign && !input.signer) {
    return unsignedDocXmlWithEmptyExtensions;
  }
  const activeSigner = input.signer ?? resolveMaliMuhurSigner();
  return signUblDocumentWithXadesBes({
    documentXmlWithEmptyExtensions: unsignedDocXmlWithEmptyExtensions,
    signatureIdSuffix: safeRef,
    signingTimeIso: input.signingTimeIso,
    signer: activeSigner,
  });
}

export interface SharedEAdisyonLineItem {
  readonly lineId: string;
  readonly itemName: string;
  readonly quantity: number;
  readonly unitPriceTry: string;
  readonly kdvRatePct: number;
}

export interface SharedEAdisyonInput {
  readonly ettnUuid?: string | undefined;
  readonly adisyonNumber: string;
  readonly issueDateIso: string;
  readonly issueTimeIso: string;
  readonly supplierVkn: string;
  readonly supplierTitle: string;
  readonly tableCode: string;
  readonly checkId: string;
  readonly lines: readonly SharedEAdisyonLineItem[];
  readonly signer?: MaliMuhurSigner | undefined;
  readonly signingTimeIso?: string | undefined;
  readonly requireSignature?: boolean | undefined;
}

export interface SharedEAdisyonXmlResult {
  readonly ettnUuid: string;
  readonly adisyonNumber: string;
  readonly xml: string;
  readonly sha256Digest: string;
  readonly totalNetTry: string;
  readonly totalKdvTry: string;
  readonly totalGrossTry: string;
}

/**
 * Ensures an e-Adisyon `<Ticket>` UBL-TR XML document includes `<ext:UBLExtensions>`
 * and is signed with XMLDSig/XAdES-BES when a Mali Mühür signer is configured or passed.
 */
export function signGibEAdisyonTicketXml(params: {
  readonly rawTicketXml: string;
  readonly adisyonNumber: string;
  readonly signingTimeIso: string;
  readonly signer?: MaliMuhurSigner | undefined;
}): string {
  const activeSigner = params.signer ?? resolveMaliMuhurSigner();
  let preparedXml = params.rawTicketXml;
  if (preparedXml.includes('<ds:Signature')) {
    const check = verifyUblTrXadesBesSignature(preparedXml);
    if (check.valid) return preparedXml;
  }

  if (!preparedXml.includes('xmlns:ext=')) {
    preparedXml = preparedXml.replace(
      /<Ticket\b([^>]*)>/,
      `<Ticket$1 xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" xmlns:ds="http://www.w3.org/2000/09/xmldsig#" xmlns:xades="http://uri.etsi.org/01903/v1.3.2#">`,
    );
  }
  if (!preparedXml.includes('<ext:UBLExtensions>')) {
    preparedXml = preparedXml.replace(
      /(<Ticket\b[^>]*>)/,
      `$1\n  <ext:UBLExtensions>\n    <ext:UBLExtension>\n      <ext:ExtensionContent></ext:ExtensionContent>\n    </ext:UBLExtension>\n  </ext:UBLExtensions>`,
    );
  }

  return signUblDocumentWithXadesBes({
    documentXmlWithEmptyExtensions: preparedXml,
    signatureIdSuffix: params.adisyonNumber,
    signingTimeIso: params.signingTimeIso,
    signer: activeSigner,
  });
}

export function buildSharedGibEAdisyonUblXml(input: SharedEAdisyonInput): SharedEAdisyonXmlResult {
  const ettnUuid = input.ettnUuid ?? crypto.randomUUID();
  let totalNet = new Decimal('0');
  let totalKdv = new Decimal('0');

  const lineXmlBlocks = input.lines.map((line, idx) => {
    const qty = new Decimal(String(line.quantity));
    const unitPrice = new Decimal(line.unitPriceTry);
    const lineNet = qty.times(unitPrice);
    const kdvRate = new Decimal(String(line.kdvRatePct));
    const lineKdv = lineNet.times(kdvRate).dividedBy(new Decimal('100'));
    totalNet = totalNet.plus(lineNet);
    totalKdv = totalKdv.plus(lineKdv);
    return `  <cac:TicketLine>
    <cbc:ID>${escapeXmlText(line.lineId || String(idx + 1))}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">${qty.toFixed(2)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="TRY">${lineNet.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="TRY">${lineKdv.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="TRY">${lineNet.toFixed(2)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="TRY">${lineKdv.toFixed(2)}</cbc:TaxAmount>
        <cbc:Percent>${kdvRate.toFixed(2)}</cbc:Percent>
        <cac:TaxCategory><cac:TaxScheme><cbc:Name>KDV</cbc:Name><cbc:TaxTypeCode>0015</cbc:TaxTypeCode></cac:TaxScheme></cac:TaxCategory>
      </cac:TaxSubtotal>
    </cac:TaxTotal>
    <cac:Item><cbc:Name>${escapeXmlText(line.itemName)}</cbc:Name></cac:Item>
    <cac:Price><cbc:PriceAmount currencyID="TRY">${unitPrice.toFixed(2)}</cbc:PriceAmount></cac:Price>
  </cac:TicketLine>`;
  });

  const totalGross = totalNet.plus(totalKdv);
  const rawTicketXml = `<?xml version="1.0" encoding="UTF-8"?>
<Ticket xmlns="urn:oasis:names:specification:ubl:schema:xsd:Ticket-2"
        xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
        xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2</cbc:CustomizationID>
  <cbc:ProfileID>EADISYON</cbc:ProfileID>
  <cbc:ID>${escapeXmlText(input.adisyonNumber)}</cbc:ID>
  <cbc:UUID>${escapeXmlText(ettnUuid)}</cbc:UUID>
  <cbc:IssueDate>${escapeXmlText(input.issueDateIso)}</cbc:IssueDate>
  <cbc:IssueTime>${escapeXmlText(input.issueTimeIso)}</cbc:IssueTime>
  <cbc:TicketTypeCode>ADISYON</cbc:TicketTypeCode>
  <cbc:Note>TABLE:${escapeXmlText(input.tableCode)}|CHECK:${escapeXmlText(input.checkId)}</cbc:Note>
  <cbc:DocumentCurrencyCode>TRY</cbc:DocumentCurrencyCode>
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification><cbc:ID schemeID="VKN">${escapeXmlText(input.supplierVkn)}</cbc:ID></cac:PartyIdentification>
      <cac:PartyName><cbc:Name>${escapeXmlText(input.supplierTitle)}</cbc:Name></cac:PartyName>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="TRY">${totalKdv.toFixed(2)}</cbc:TaxAmount>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="TRY">${totalNet.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="TRY">${totalNet.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="TRY">${totalGross.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="TRY">${totalGross.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${lineXmlBlocks.join('\n')}
</Ticket>`;

  const xml =
    input.signer || input.requireSignature
      ? signGibEAdisyonTicketXml({
          rawTicketXml,
          adisyonNumber: input.adisyonNumber,
          signingTimeIso: input.signingTimeIso ?? `${input.issueDateIso}T${input.issueTimeIso}Z`,
          signer: input.signer,
        })
      : rawTicketXml;

  const sha256Digest = crypto.createHash('sha256').update(xml, 'utf8').digest('hex');
  return {
    ettnUuid,
    adisyonNumber: input.adisyonNumber,
    xml,
    sha256Digest,
    totalNetTry: totalNet.toFixed(2),
    totalKdvTry: totalKdv.toFixed(2),
    totalGrossTry: totalGross.toFixed(2),
  };
}

// =============================================================================
// 5. Protocol-Level ACK Validators (GİB 1200/1300 & Logo LOGICALREF)
// =============================================================================

export type GibIntegratorProfile = 'UYUMSOFT' | 'LOGO_ELOGO' | 'IZIBIZ' | 'GENERIC_SOAP';

export function resolveGibIntegratorProfileFromCredential(
  providerName?: string | null,
  metadata?: Record<string, unknown> | null,
): GibIntegratorProfile {
  const raw = String(
    metadata?.['integratorProfile'] ??
      metadata?.['profile'] ??
      metadata?.['gibIntegrator'] ??
      providerName ??
      '',
  )
    .toUpperCase()
    .trim();
  if (raw.includes('UYUMSOFT')) return 'UYUMSOFT';
  if (raw.includes('ELOGO') || raw.includes('LOGO_ELOGO') || raw.includes('LOGO-ELOGO')) {
    return 'LOGO_ELOGO';
  }
  if (raw.includes('IZIBIZ') || raw.includes('İZİBİZ')) return 'IZIBIZ';
  return 'GENERIC_SOAP';
}

export function buildGibIntegratorSoapEnvelope(params: {
  readonly profile: GibIntegratorProfile;
  readonly ettn: string;
  readonly documentProfile: 'TEMELFATURA' | 'TICARIFATURA' | 'EARSIVFATURA' | 'EADISYON';
  readonly receiverVknOrTckn: string;
  readonly receiverAlias?: string | undefined;
  readonly ublXml: string;
}): { readonly contentType: string; readonly soapAction?: string; readonly body: string } {
  const base64Xml = Buffer.from(params.ublXml, 'utf8').toString('base64');
  if (params.profile === 'UYUMSOFT') {
    return {
      contentType: 'text/xml; charset=utf-8',
      soapAction: '"http://tempuri.org/IIntegration/SendInvoice"',
      body: `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tem="http://tempuri.org/">
  <soapenv:Header/>
  <soapenv:Body>
    <tem:SendInvoice>
      <tem:invoices>
        <tem:InvoiceInfo>
          <tem:LocalDocumentId>${escapeXmlText(params.ettn)}</tem:LocalDocumentId>
          <tem:TargetCustomerVknTckn>${escapeXmlText(params.receiverVknOrTckn)}</tem:TargetCustomerVknTckn>
          <tem:TargetAlias>${escapeXmlText(params.receiverAlias ?? '')}</tem:TargetAlias>
          <tem:Scenario>${params.documentProfile}</tem:Scenario>
          <tem:BinaryData>${base64Xml}</tem:BinaryData>
        </tem:InvoiceInfo>
      </tem:invoices>
    </tem:SendInvoice>
  </soapenv:Body>
</soapenv:Envelope>`,
    };
  }
  if (params.profile === 'LOGO_ELOGO') {
    return {
      contentType: 'text/xml; charset=utf-8',
      soapAction: '"http://schemas.logo.com.tr/elogo/IPostBoxService/SendDocument"',
      body: `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:elog="http://schemas.logo.com.tr/elogo">
  <soapenv:Header/>
  <soapenv:Body>
    <elog:SendDocument>
      <elog:documentType>${params.documentProfile === 'EARSIVFATURA' ? 'EARCHIVE' : 'EINVOICE'}</elog:documentType>
      <elog:uuid>${escapeXmlText(params.ettn)}</elog:uuid>
      <elog:alias>${escapeXmlText(params.receiverAlias ?? '')}</elog:alias>
      <elog:binaryData>${base64Xml}</elog:binaryData>
    </elog:SendDocument>
  </soapenv:Body>
</soapenv:Envelope>`,
    };
  }
  if (params.profile === 'IZIBIZ') {
    return {
      contentType: 'text/xml; charset=utf-8',
      soapAction: '"http://schemas.izibiz.com.tr/ei/SendInvoice"',
      body: `<?xml version="1.0" encoding="utf-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ei="http://schemas.izibiz.com.tr/ei">
  <soapenv:Header/>
  <soapenv:Body>
    <ei:SendInvoiceRequest>
      <ei:RECEIVER vkn="${escapeXmlText(params.receiverVknOrTckn)}" alias="${escapeXmlText(params.receiverAlias ?? '')}"/>
      <ei:INVOICE UUID="${escapeXmlText(params.ettn)}" PROFILE="${params.documentProfile}">
        <ei:CONTENT>${base64Xml}</ei:CONTENT>
      </ei:INVOICE>
    </ei:SendInvoiceRequest>
  </soapenv:Body>
</soapenv:Envelope>`,
    };
  }
  return {
    contentType: 'application/xml; charset=utf-8',
    body: params.ublXml,
  };
}

export function validateGibEnvelopeAckResponse(
  responseText: string,
  headerAckRef?: string | null,
):
  | { readonly ok: true; readonly statusCode: string; readonly ackRef: string }
  | { readonly ok: false; readonly error: string; readonly retryable: boolean } {
  const trimmed = responseText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'GIB_EMPTY_INTEGRATOR_RESPONSE: Integrator returned an empty response body.',
      retryable: true,
    };
  }

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: Record<string, unknown>;
    try {
      parsed = JSON.parse(trimmed) as Record<string, unknown>;
    } catch {
      return {
        ok: false,
        error: 'GIB_MALFORMED_INTEGRATOR_RESPONSE: Unable to parse JSON response from GİB integrator.',
        retryable: true,
      };
    }

    const rawCode = String(
      parsed['envelopeCode'] ??
        parsed['gibCode'] ??
        parsed['statusCode'] ??
        parsed['code'] ??
        parsed['resultCode'] ??
        '',
    ).trim();
    const rawAck = String(
      parsed['integratorAckId'] ??
        parsed['envelopeId'] ??
        parsed['ackRef'] ??
        parsed['refId'] ??
        parsed['id'] ??
        headerAckRef ??
        '',
    ).trim();
    if (!rawCode) {
      return {
        ok: false,
        error: 'GIB_EMPTY_INTEGRATOR_RESPONSE: Integrator response omitted envelope/status code (expected 1200 or 1300).',
        retryable: true,
      };
    }
    const isValidGibCode = /^(?:GIB_)?(1200|1300)(?:_|$)/i.test(rawCode);
    if (!isValidGibCode) {
      return {
        ok: false,
        error: `GIB_PROTOCOL_ACK_MISSING_OR_REJECTED: Expected GİB envelope code 1200 or 1300, received '${rawCode}'.`,
        retryable: rawCode.startsWith('11') || rawCode === '503',
      };
    }

    if (!rawAck) {
      return {
        ok: false,
        error: 'GIB_EMPTY_INTEGRATOR_RESPONSE: Integrator response omitted real integratorAckId/envelopeId.',
        retryable: true,
      };
    }

    return { ok: true, statusCode: rawCode, ackRef: rawAck };
  }

  if (/<(?:\w+:)?Fault\b/i.test(trimmed)) {
    return {
      ok: false,
      error: `GIB_SOAP_FAULT: ${trimmed.slice(0, 240)}`,
      retryable: true,
    };
  }

  const xmlCodeMatch =
    trimmed.match(/<(?:\w+:)?(?:Code|EnvelopeCode|StatusCode|ResultCode|ResponseCode|ERROR_CODE)[^>]*>\s*([^<\s]+)\s*<\/(?:\w+:)?(?:Code|EnvelopeCode|StatusCode|ResultCode|ResponseCode|ERROR_CODE)>/i) ??
    trimmed.match(/\bCode="(1200|1300)"/i);

  const xmlCode = xmlCodeMatch?.[1]?.trim() ?? '';
  if (!xmlCode) {
    return {
      ok: false,
      error: 'GIB_EMPTY_INTEGRATOR_RESPONSE: XML integrator response omitted GİB envelope/status code (1200/1300).',
      retryable: true,
    };
  }
  if (!/^(?:GIB_)?(1200|1300)(?:_|$)/i.test(xmlCode)) {
    return {
      ok: false,
      error: `GIB_PROTOCOL_ACK_MISSING_OR_REJECTED: Expected GİB envelope code 1200/1300 in XML response, received '${xmlCode}'.`,
      retryable: xmlCode.startsWith('11'),
    };
  }

  const xmlAckMatch = trimmed.match(
    /<(?:\w+:)?(?:EnvelopeId|IntegratorAckId|RefId|Value|Id|UUID|ENVELOPE_ID)[^>]*>\s*([^<\s]+)\s*<\/(?:\w+:)?(?:EnvelopeId|IntegratorAckId|RefId|Value|Id|UUID|ENVELOPE_ID)>/i,
  );
  const ackRef = headerAckRef?.trim() || xmlAckMatch?.[1]?.trim() || '';
  if (!ackRef) {
    return {
      ok: false,
      error: 'GIB_EMPTY_INTEGRATOR_RESPONSE: XML integrator response omitted EnvelopeId/IntegratorAckId.',
      retryable: true,
    };
  }

  return { ok: true, statusCode: xmlCode, ackRef };
}

export function validateLogoLogicalRefAckResponse(
  responseText: string,
  headerAckRef?: string | null,
):
  | { readonly ok: true; readonly logicalRef: number; readonly ackRef: string }
  | { readonly ok: false; readonly error: string; readonly retryable: boolean } {
  const trimmed = responseText.trim();
  if (!trimmed) {
    return {
      ok: false,
      error: 'LOGO_EMPTY_RESPONSE: Logo REST returned an empty response body.',
      retryable: true,
    };
  }

  let rawRef: unknown = null;
  let statusStr = '';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      rawRef = parsed['LOGICALREF'] ?? parsed['logicalRef'] ?? parsed['INTERNAL_REFERENCE'];
      statusStr = String(parsed['status'] ?? '').toUpperCase();
    } catch {
      return {
        ok: false,
        error: 'LOGO_MALFORMED_RESPONSE: Invalid JSON returned from Logo REST.',
        retryable: true,
      };
    }
  } else {
    const xmlRef = trimmed.match(/<(?:\w+:)?LOGICALREF[^>]*>\s*(\d+)\s*<\/(?:\w+:)?LOGICALREF>/i);
    if (xmlRef?.[1]) {
      rawRef = parseInt(xmlRef[1], 10);
    }
  }

  if (statusStr === 'ERROR') {
    return {
      ok: false,
      error: `LOGO_REST_REJECTED: ${trimmed.slice(0, 200)}`,
      retryable: false,
    };
  }

  const logicalRef =
    typeof rawRef === 'number'
      ? rawRef
      : typeof rawRef === 'string' && /^\d+$/.test(rawRef.trim())
        ? parseInt(rawRef.trim(), 10)
        : 0;
  if (!Number.isFinite(logicalRef) || logicalRef <= 0) {
    return {
      ok: false,
      error: 'LOGO_LOGICALREF_MISSING: Logo REST response omitted positive LOGICALREF/INTERNAL_REFERENCE.',
      retryable: true,
    };
  }

  return {
    ok: true,
    logicalRef,
    ackRef: headerAckRef?.trim() || `LOGO-LOGICALREF-${logicalRef}`,
  };
}
