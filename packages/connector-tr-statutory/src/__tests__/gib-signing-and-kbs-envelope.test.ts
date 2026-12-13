import crypto from 'node:crypto';
import http, { type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Decimal, Money } from '@panoptesh/kernel';
import {
  HttpGibSpecialIntegratorClient,
  HttpKbsSoapTransmitter,
  KbsIncompleteIdentityError,
  KbsNotificationPayloadSchema,
  PemMaliMuhurSigner,
  buildFinalCheckoutInvoice,
  buildGibEAdisyonUblXml,
  buildKbsSoap12EnvelopeXml,
  canonicalizeXmlC14n,
  canonicalizeXmlExcC14n,
  parseAndValidateKbsOutboxPayload,
  parseXmlDocument,
  signUblDocumentWithXadesBes,
  validateGibEnvelopeAckResponse,
  validateKbsSoapAckResponse,
  validatePassport,
  validateTcknChecksum,
  verifyUblTrXadesBesSignature,
} from '../index.js';
import { buildKbsInnerXmlFromPayload } from '@panoptesh/contracts';

function generateEphemeralRsaAndX509(): {
  privateKeyPem: string;
  publicKeyPem: string;
  x509CertBase64: string;
} {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const derTag = (tag: number, content: Buffer): Buffer => {
    const len = content.length;
    const lenBuf =
      len < 0x80
        ? Buffer.from([len])
        : len < 0x100
          ? Buffer.from([0x81, len])
          : Buffer.from([0x82, (len >> 8) & 0xff, len & 0xff]);
    return Buffer.concat([Buffer.from([tag]), lenBuf, content]);
  };
  const spkiDer = crypto.createPublicKey(publicKey).export({ type: 'spki', format: 'der' });
  const algId = derTag(0x30, Buffer.from('06092a864886f70d01010b0500', 'hex'));
  const rdn = derTag(
    0x31,
    derTag(0x30, Buffer.concat([Buffer.from('0603550403', 'hex'), derTag(0x0c, Buffer.from('PanopteshUnitTest', 'utf8'))])),
  );
  const dn = derTag(0x30, rdn);
  const validity = derTag(
    0x30,
    Buffer.concat([derTag(0x17, Buffer.from('260101000000Z', 'ascii')), derTag(0x17, Buffer.from('351231235959Z', 'ascii'))]),
  );
  const tbsCert = derTag(
    0x30,
    Buffer.concat([
      derTag(0xa0, derTag(0x02, Buffer.from([0x02]))),
      derTag(0x02, Buffer.from([0x01])),
      algId,
      dn,
      validity,
      dn,
      spkiDer,
    ]),
  );
  const tbsSig = crypto.sign('sha256', tbsCert, privateKey);
  const x509Der = derTag(0x30, Buffer.concat([tbsCert, algId, derTag(0x03, Buffer.concat([Buffer.from([0x00]), tbsSig]))]));
  return {
    privateKeyPem: privateKey,
    publicKeyPem: publicKey,
    x509CertBase64: x509Der.toString('base64'),
  };
}

describe('@panoptesh/connector-tr-statutory — GİB Exclusive C14N XMLDSig & KBS 1774 Contract', () => {
  const certMaterial = generateEphemeralRsaAndX509();
  const secondaryMaterial = generateEphemeralRsaAndX509();
  const signer = new PemMaliMuhurSigner(certMaterial);

  let server: Server;
  let baseUrl = '';
  let responseMode: 'VALID_1200' | 'EMPTY_BODY' | 'EMPTY_JSON' | 'FAKE_OK_ONLY' | 'HTTP_503' | 'HTTP_400' | 'KBS_OK' | 'KBS_EMPTY' | 'KBS_ERR99' =
    'VALID_1200';

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c: Buffer) => chunks.push(c));
      req.on('end', () => {
        if (req.url?.includes('/kbs')) {
          if (responseMode === 'KBS_EMPTY') {
            res.writeHead(200, { 'Content-Type': 'application/soap+xml' });
            res.end('');
            return;
          }
          if (responseMode === 'KBS_ERR99') {
            res.writeHead(200, { 'Content-Type': 'application/soap+xml' });
            res.end('<soap12:Envelope><soap12:Body><ResultCode>99</ResultCode></soap12:Body></soap12:Envelope>');
            return;
          }
          res.writeHead(200, { 'Content-Type': 'application/soap+xml', 'x-provider-ack-ref': 'KBS-UNIT-ACK-01' });
          res.end('<soap12:Envelope><soap12:Body><BildirimResult><ResultCode>0</ResultCode><AckRef>KBS-UNIT-ACK-01</AckRef></BildirimResult></soap12:Body></soap12:Envelope>');
          return;
        }

        if (responseMode === 'EMPTY_BODY') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('');
          return;
        }
        if (responseMode === 'EMPTY_JSON') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end('{}');
          return;
        }
        if (responseMode === 'FAKE_OK_ONLY') {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true }));
          return;
        }
        if (responseMode === 'HTTP_503') {
          res.writeHead(503, { 'Content-Type': 'text/plain' });
          res.end('GATEWAY_BUSY');
          return;
        }
        if (responseMode === 'HTTP_400') {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'SCHEMA_INVALID' }));
          return;
        }

        res.writeHead(200, { 'Content-Type': 'application/json', 'x-provider-ack-ref': 'GIB-ENV-1200-UNIT' });
        res.end(JSON.stringify({ statusCode: '1200', integratorAckId: 'GIB-ENV-1200-UNIT' }));
      });
    });

    await new Promise<void>((resolve, reject) => {
      server.once('error', reject);
      server.listen(0, '127.0.0.1', () => resolve());
    });
    const addr = server.address() as AddressInfo;
    baseUrl = `http://127.0.0.1:${addr.port}`;
  });

  afterAll(async () => {
    if (server) {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });

  it('canonicalizes UBL-TR via Exclusive C14N and computes XMLDSig DigestValue over final document WITH UBLExtensions', () => {
    // 1. Exclusive C14N renders only visibly utilized namespaces and sorts attributes canonically
    const sampleXml =
      '<Invoice xmlns="urn:invoice" xmlns:unused="urn:unused" xmlns:cbc="urn:cbc" z="2" a="1"><cbc:ID>INV-1</cbc:ID></Invoice>';
    const rootNode = parseXmlDocument(sampleXml)!;
    expect(rootNode).not.toBeNull();
    const exc = canonicalizeXmlExcC14n(rootNode);
    const inc = canonicalizeXmlC14n(rootNode);
    expect(exc).toBe('<Invoice xmlns="urn:invoice" a="1" z="2"><cbc:ID xmlns:cbc="urn:cbc">INV-1</cbc:ID></Invoice>');
    expect(exc).not.toContain('xmlns:unused');
    expect(inc).toContain('xmlns:unused="urn:unused"');

    // 2. Sign full UBL-TR checkout invoice and verify DigestValue covers document WITH <ext:UBLExtensions>
    const invoice = buildFinalCheckoutInvoice({
      invoiceRef: 'INV-UNIT-2026-001',
      sellerVkn: '9990001111',
      sellerPartyName: 'Panoptesh Resort A.S.',
      guestVknOrTckn: '10000000146',
      documentProfile: 'EARSIVFATURA',
      invoiceDate: new Date('2026-10-20T14:30:00Z'),
      grossAccommodationBaseMoney: Money.from('2500.00', 'TRY'),
      statutoryKvRateDecimal: new Decimal('0.02'),
      statutoryKdvRateDecimal: new Decimal('0.10'),
      priorOkcReceipts: [],
      signer,
    });

    expect(invoice.xmlPayload).toContain('<ext:UBLExtensions>');
    expect(invoice.xmlPayload).toContain('http://www.w3.org/2001/10/xml-exc-c14n#');

    const verified = verifyUblTrXadesBesSignature(invoice.xmlPayload);
    expect(verified).toEqual({
      valid: true,
      algorithm: 'RSA-SHA256',
      x509CertPresent: true,
      digestVerified: true,
    });

    // Manually verify <ds:DigestValue> equals SHA-256 of Exc-C14N WITH <ext:UBLExtensions> intact (excluding only <ds:Signature>)
    const parsedSigned = parseXmlDocument(invoice.xmlPayload)!;
    const expectedFullC14n = canonicalizeXmlExcC14n(parsedSigned, new Set(['ds:Signature']));
    const expectedDigestB64 = crypto.createHash('sha256').update(expectedFullC14n, 'utf8').digest('base64');
    expect(invoice.xmlPayload).toContain(`<ds:DigestValue>${expectedDigestB64}</ds:DigestValue>`);

    // Digest WITHOUT <ext:UBLExtensions> MUST differ from the signed DigestValue
    const strippedExtensionsXml = invoice.xmlPayload.replace(/<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/, '');
    const strippedC14n = canonicalizeXmlExcC14n(parseXmlDocument(strippedExtensionsXml)!);
    const strippedDigestB64 = crypto.createHash('sha256').update(strippedC14n, 'utf8').digest('base64');
    expect(strippedDigestB64).not.toBe(expectedDigestB64);

    // 3. Signed e-Adisyon ticket also verifies cleanly
    const adisyon = buildGibEAdisyonUblXml({
      adisyonNumber: 'ADS-UNIT-01',
      issueDateIso: '2026-10-20',
      issueTimeIso: '14:30:00',
      supplierVkn: '9990001111',
      supplierTitle: 'Panoptesh Resort A.S.',
      tableCode: 'T-12',
      checkId: 'CHK-UNIT-01',
      lines: [
        { lineId: '1', itemName: 'Thermal Spa Buffet', quantity: 2, unitPriceTry: '500.00', kdvRatePct: 10 },
      ],
      signer,
      requireSignature: true,
    });
    expect(verifyUblTrXadesBesSignature(adisyon.xml).valid).toBe(true);
  });

  it('rejects tampered payloads, altered signatures, stripped UBLExtensions, and mismatched public keys', () => {
    const rawDocWithExt =
      '<?xml version="1.0" encoding="UTF-8"?>' +
      '<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2" ' +
      'xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2" ' +
      'xmlns:ext="urn:oasis:names:specification:ubl:schema:xsd:CommonExtensionComponents-2" ' +
      'xmlns:ds="http://www.w3.org/2000/09/xmldsig#" ' +
      'xmlns:xades="http://uri.etsi.org/01903/v1.3.2#">' +
      '<ext:UBLExtensions><ext:UBLExtension><ext:ExtensionContent></ext:ExtensionContent></ext:UBLExtension></ext:UBLExtensions>' +
      '<cbc:ID>INV-TAMPER-1</cbc:ID>' +
      '<cbc:PayableAmount currencyID="TRY">1120.00</cbc:PayableAmount>' +
      '</Invoice>';

    const signedXml = signUblDocumentWithXadesBes({
      documentXmlWithEmptyExtensions: rawDocWithExt,
      signatureIdSuffix: 'TAMPER1',
      signingTimeIso: '2026-10-20T14:30:00Z',
      signer,
    });
    expect(verifyUblTrXadesBesSignature(signedXml).valid).toBe(true);

    // 1. Tamper PayableAmount
    const tamperedAmount = signedXml.replace('1120.00', '1.00');
    const amountRes = verifyUblTrXadesBesSignature(tamperedAmount);
    expect(amountRes.valid).toBe(false);
    expect(amountRes.digestVerified).toBe(false);

    // 2. Tamper SignatureValue (corrupt signature bytes while leaving digest intact)
    const tamperedSig = signedXml.replace(
      /<ds:SignatureValue>[^<]+<\/ds:SignatureValue>/,
      `<ds:SignatureValue>${Buffer.from('forged-signature-payload').toString('base64')}</ds:SignatureValue>`,
    );
    const sigRes = verifyUblTrXadesBesSignature(tamperedSig);
    expect(sigRes.valid).toBe(false);
    expect(sigRes.digestVerified).toBe(true);

    // 3. Strip <ext:UBLExtensions> wrapper
    const stripped = signedXml.replace(/<ext:UBLExtensions>[\s\S]*?<\/ext:UBLExtensions>/, '');
    expect(verifyUblTrXadesBesSignature(stripped).valid).toBe(false);

    // 4. Verify against wrong RSA public key
    expect(verifyUblTrXadesBesSignature(signedXml, secondaryMaterial.publicKeyPem).valid).toBe(false);

    // 5. Malformed or missing <ext:UBLExtensions> throws fail-closed error during signing
    expect(() =>
      signUblDocumentWithXadesBes({
        documentXmlWithEmptyExtensions: '<Invoice><cbc:ID>NO-EXT</cbc:ID></Invoice>',
        signatureIdSuffix: 'NOEXT',
        signingTimeIso: '2026-10-20T14:30:00Z',
        signer,
      }),
    ).toThrow('UBL_TR_EXT_WRAPPER_MISSING');
  });

  it('throws retryable error on empty/incomplete GİB responses and never fabricates synthetic ACKs', async () => {
    // 1. Direct protocol validator checks
    expect(validateGibEnvelopeAckResponse('', null)).toMatchObject({
      ok: false,
      retryable: true,
    });
    expect(validateGibEnvelopeAckResponse('   ', null)).toMatchObject({
      ok: false,
      retryable: true,
    });
    expect(validateGibEnvelopeAckResponse('{}', null)).toMatchObject({
      ok: false,
      retryable: true,
    });
    expect(validateGibEnvelopeAckResponse(JSON.stringify({ ok: true }), null)).toMatchObject({
      ok: false,
      retryable: true,
    });
    expect(validateGibEnvelopeAckResponse(JSON.stringify({ statusCode: '1200' }), null)).toMatchObject({
      ok: false,
      retryable: true,
    });
    expect(validateGibEnvelopeAckResponse(JSON.stringify({ statusCode: '1400', integratorAckId: 'X' }), null)).toMatchObject({
      ok: false,
    });

    // 2. Real HTTP client behavior against local HTTP protocol endpoint
    const client = new HttpGibSpecialIntegratorClient({
      integratorBaseUrl: baseUrl,
      bearerToken: 'unit-test-token',
    });

    const sendPayload = {
      ettn: crypto.randomUUID(),
      documentProfile: 'EARSIVFATURA' as const,
      receiverVknOrTckn: '10000000146',
      ublXml: '<Invoice/>',
    };

    responseMode = 'EMPTY_BODY';
    await expect(client.sendUblInvoice(sendPayload)).rejects.toMatchObject({
      code: 'GIB_EMPTY_INTEGRATOR_RESPONSE',
      retryable: true,
    });

    responseMode = 'EMPTY_JSON';
    await expect(client.sendUblInvoice(sendPayload)).rejects.toMatchObject({
      code: 'GIB_EMPTY_INTEGRATOR_RESPONSE',
      retryable: true,
    });

    responseMode = 'FAKE_OK_ONLY';
    await expect(client.sendUblInvoice(sendPayload)).rejects.toMatchObject({
      code: 'GIB_EMPTY_INTEGRATOR_RESPONSE',
      retryable: true,
    });

    responseMode = 'HTTP_503';
    await expect(client.sendUblInvoice(sendPayload)).rejects.toMatchObject({
      code: 'GIB_INTEGRATOR_HTTP_ERROR',
      statusCode: 503,
      retryable: true,
    });

    responseMode = 'HTTP_400';
    await expect(client.sendUblInvoice(sendPayload)).rejects.toMatchObject({
      code: 'GIB_INTEGRATOR_HTTP_ERROR',
      statusCode: 400,
      retryable: false,
    });

    responseMode = 'VALID_1200';
    const ackRes = await client.sendUblInvoice(sendPayload);
    expect(ackRes.statusCode).toBe('1200');
    expect(ackRes.integratorAckId).toBe('GIB-ENV-1200-UNIT');
    expect(ackRes.wireDispatched).toBe(true);
  });

  it('enforces canonical KBS 1774 GIRIS/CIKIS Zod schema, rejects missing citizenship/gender, and validates SOAP 1.2 ACK', async () => {
    // 1. Valid GIRIS (Turkish TCKN)
    const giris = parseAndValidateKbsOutboxPayload({
      eventType: 'GIRIS',
      tckn: '10000000146',
      firstName: 'Ahmet',
      lastName: 'Yilmaz',
      birthDate: '1988-05-14',
      citizenshipCountry: 'TR',
      gender: 'E',
      roomNumber: '402',
      eventTimestampIso: '2026-10-20T14:00:00Z',
      facilityCode: 'FAC-1774-01',
      jurisdiction: 'EGM_POLIS',
    });
    expect(giris.eventType).toBe('GIRIS');
    expect(giris.nationalityIso3).toBe('TUR');
    expect(giris.gender).toBe('M');
    expect(giris.documentType).toBe('TC_KIMLIK_KARTI');

    // 2. Valid CIKIS (Foreign passport)
    const cikis = parseAndValidateKbsOutboxPayload({
      eventType: 'CIKIS',
      passportNumber: 'C01X00T47',
      guestFirstName: 'Elena',
      guestLastName: 'Schmidt',
      birthDateIso: '1991-09-22',
      nationalityCode: 'DE',
      gender: 'FEMALE',
      roomNumber: '403',
      checkedOutAtIso: '2026-10-20T11:30:00Z',
      tesisKodu: 'FAC-1774-01',
      jurisdiction: 'JANDARMA',
    });
    expect(cikis.eventType).toBe('CIKIS');
    expect(cikis.nationalityIso3).toBe('DEU');
    expect(cikis.gender).toBe('F');
    expect(cikis.documentType).toBe('YABANCI_PASAPORT');

    const innerXml = buildKbsInnerXmlFromPayload(cikis, 'idem-kbs-cikis-1');
    expect(innerXml).toContain('<IslemTipi>CIKIS</IslemTipi>');
    expect(innerXml).toContain('<Uyruk>DEU</Uyruk>');
    expect(innerXml).toContain('<Cinsiyet>F</Cinsiyet>');

    const soapEnvelope = buildKbsSoap12EnvelopeXml({
      innerXmlPayload: innerXml,
      jurisdiction: 'JANDARMA',
      facilityCode: 'FAC-1774-01',
      operatorTckn: '10000000146',
      operatorPassword: 'operator-password',
    });
    expect(soapEnvelope).toContain('<kbs:KonaklamaBildirim>');
    expect(soapEnvelope).toContain('<kbs:FacilityAuthHeader>');

    // 3. Reject missing citizenship (never silently defaults to 'DEU')
    expect(() =>
      parseAndValidateKbsOutboxPayload({
        eventType: 'GIRIS',
        tckn: '10000000146',
        firstName: 'No',
        lastName: 'Citizenship',
        birthDate: '1990-01-01',
        gender: 'M',
        roomNumber: '101',
        eventTimestampIso: '2026-10-20T14:00:00Z',
        facilityCode: 'FAC-1774-01',
      }),
    ).toThrow(KbsIncompleteIdentityError);

    // 4. Reject missing gender (never silently defaults to 'M')
    expect(() =>
      parseAndValidateKbsOutboxPayload({
        eventType: 'GIRIS',
        tckn: '10000000146',
        firstName: 'No',
        lastName: 'Gender',
        birthDate: '1990-01-01',
        citizenshipCountry: 'TR',
        roomNumber: '101',
        eventTimestampIso: '2026-10-20T14:00:00Z',
        facilityCode: 'FAC-1774-01',
      }),
    ).toThrow(KbsIncompleteIdentityError);

    // 5. Reject missing eventType (never silently defaults to 'GIRIS')
    expect(() =>
      parseAndValidateKbsOutboxPayload({
        tckn: '10000000146',
        firstName: 'No',
        lastName: 'EventType',
        birthDate: '1990-01-01',
        citizenshipCountry: 'TR',
        gender: 'F',
        roomNumber: '101',
        eventTimestampIso: '2026-10-20T14:00:00Z',
        facilityCode: 'FAC-1774-01',
      }),
    ).toThrow(KbsIncompleteIdentityError);

    // 6. Direct Zod schema rejects invalid ISO3 / invalid gender / invalid birthDate
    expect(
      KbsNotificationPayloadSchema.safeParse({
        eventType: 'GIRIS',
        identityNumber: '10000000146',
        documentType: 'TC_KIMLIK_KARTI',
        firstName: 'Ali',
        lastName: 'Kaya',
        birthDate: '20-10-1990', // wrong format
        nationalityIso3: 'TR', // must be 3-letter ISO
        gender: 'X', // invalid
        roomNumber: '101',
        eventTimestampIso: '2026-10-20T14:00:00Z',
        facilityCode: 'FAC-1774-01',
      }).success,
    ).toBe(false);

    // 7. TCKN & Passport statutory validation helpers
    expect(validateTcknChecksum('10000000146')).toBe(true);
    expect(validateTcknChecksum('10000000147')).toBe(false);
    expect(validateTcknChecksum('01234567890')).toBe(false);
    expect(validatePassport('AB123456', 'DEU')).toBe(true);
    expect(validatePassport('AB123456', 'TUR')).toBe(false);

    // 8. SOAP ACK validator & HttpKbsSoapTransmitter wire round-trip
    expect(validateKbsSoapAckResponse('')).toEqual({ ok: false, error: 'KBS_EMPTY_SOAP_RESPONSE' });
    expect(validateKbsSoapAckResponse('<Response><ResultCode>99</ResultCode></Response>')).toEqual({
      ok: false,
      error: 'KBS_PROTOCOL_ERROR_CODE_99',
    });

    const kbsTx = new HttpKbsSoapTransmitter({
      primaryEndpointUrl: `${baseUrl}/kbs`,
      cellular4gEndpointUrl: `${baseUrl}/kbs`,
      facilityCode: 'FAC-1774-01',
      operatorTckn: '10000000146',
      operatorPassword: 'operator-password',
    });
    responseMode = 'KBS_EMPTY';
    expect((await kbsTx.transmitPrimary(innerXml)).acknowledged).toBe(false);
    responseMode = 'KBS_ERR99';
    expect((await kbsTx.transmitPrimary(innerXml)).acknowledged).toBe(false);
    responseMode = 'KBS_OK';
    const okKbs = await kbsTx.transmitPrimary(innerXml);
    expect(okKbs.acknowledged).toBe(true);
    expect(okKbs.statusCode).toBe('KBS_ACK_200');
  });
});
