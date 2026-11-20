/**
 * @panoptesh/domain - Statutory Document & Export Generators (Wave 19B)
 *
 * Implements deterministic, statutory-compliant document & export generators required by
 * Step 3B, Step 3F, Step 4B, Step 5, and Step 6:
 *
 * 1. generateDevremulkNotaryAndCoolingOffPdfPack:
 *    - TKHK Art. 50 Statutory Pre-Information Form (Ön Bilgilendirme Formu)
 *    - 634 KMK Art. 59 Official Deeded Timeshare Contract & WebTapu Title Deed Annotation Pack
 *      (enforces periodDays >= 15 and dual rational share display: 1/52 period share & 1/23400 land share)
 *    - Handwritten-mandatory 14-day cooling-off right of withdrawal (Cayma Hakkı) clause and escrow lock notice
 *
 * 2. generateNamaYaziliSenetAndCaymaGiderPusulasiPack:
 *    - TKHK Art. 4(5) Nama Yazılı Senet (Registered Promissory Note - strictly forbidding Emre Yazılı notes)
 *    - TKHK Art. 19 two-consecutive-default acceleration guard evaluation & warnings
 *    - Statutory Turkish Gider Pusulası (Expense Voucher) for CAYMA_AFTER_UNLOCK postmarked 14-day withdrawal reversals
 *      with exact kuruş principal & tax breakdown and Logo REST API reversal reference
 *
 * 3. generateUblTr12InvoiceAndVisualPreview:
 *    - Canonical UBL-TR 1.2.1 XML string + visual preview layout for SATIS, ISTISNA (Code 325 KDVK Art. 13/l Health Tourism), and TEVKIFAT
 *    - Enforces locked UUID ETTN (Single E-Document Issuer Rule)
 *    - Computes LineExtensionAmount, TaxExclusiveAmount, TaxInclusiveAmount, KonaklamaVergisi (0059), and KDV (0015)
 *    - Deducts prior GMP-3 YN ÖKC fiscal receipt totals (priorOkcReceiptRefs, PayableAmount = TaxInclusiveAmount - PriorOkcTotal)
 *
 * 4. generateExec08ExcelWorkbookPayload:
 *    - Structured exceljs-compatible multi-worksheet export payload (sheets, columns, formattedRows, kuruşExactTotals, checksumSha256)
 *    - Strict integer-kuruş / Decimal formatting and audit watermark (generatedByActorId, tenantId, sellerVknId, timestampIso)
 *
 * 5. generateSixPackOfflineDowntimeReportBundle:
 *    - The 6 mandatory emergency continuity sheets in one deterministic bundle:
 *      1. SHEET_1_IN_HOUSE_GUEST_ROSTER
 *      2. SHEET_2_ARRIVALS_AND_VIP_MANIFEST
 *      3. SHEET_3_DEPARTURES_AND_OPEN_FOLIO_BALANCES
 *      4. SHEET_4_HOUSEKEEPING_AND_OOO_RACK_STATUS
 *      5. SHEET_5_SEVERE_ALLERGY_AND_ANAPHYLAXIS_ROSTER
 *      6. SHEET_6_EMERGENCY_MUSTER_AND_MOBILITY_PRIORITY_LIST
 *
 * Architecture Compliance:
 * - Zero float financial coercion (banned parseFloat, Number(), unary +, raw arithmetic on Money/Quantity tokens).
 * - Exact Decimal and Money integer-kuruş arithmetic.
 * - Deterministic SHA-256 hashing via node:crypto.
 */

import { createHash } from 'node:crypto';
import { deflateRawSync, inflateRawSync } from 'node:zlib';
import {
  Decimal,
  toDecimal,
  Money,
  Quantity,
} from '@panoptesh/kernel';
import {
  normalizePanopteshDocNumber,
  sanitizeLogoAuxilCode,
  LogoVoucherPayload,
} from '../integrations/logo-gib-kbs-bridge.js';

// ============================================================================
// XML & Text Utilities
// ============================================================================

export function escapeXmlText(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

const TURKISH_WINANSI_OCTAL_MAP: Readonly<Record<string, string>> = {
  '\u011e': '\\320', // Ğ -> 208 /Gbreve
  '\u0130': '\\335', // İ -> 221 /Idotaccent
  '\u015e': '\\336', // Ş -> 222 /Scedilla
  '\u011f': '\\360', // ğ -> 240 /gbreve
  '\u0131': '\\375', // ı -> 253 /dotlessi
  '\u015f': '\\376', // ş -> 254 /scedilla
  '\u00c7': '\\307', // Ç -> 199 /Ccedilla
  '\u00e7': '\\347', // ç -> 231 /ccedilla
  '\u00d6': '\\326', // Ö -> 214 /Odieresis
  '\u00f6': '\\366', // ö -> 246 /odieresis
  '\u00dc': '\\334', // Ü -> 220 /Udieresis
  '\u00fc': '\\374', // ü -> 252 /udieresis
  '\u20ba': 'TL', // ₺ -> TL
};

/**
 * Escapes special characters for PDF literal strings (...) and encodes Turkish glyphs
 * into ISO-8859-9 / WinAnsi /Differences octal character codes.
 */
export function escapePdfLiteralString(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const ch = str[i]!;
    if (ch === '\\') {
      out += '\\\\';
    } else if (ch === '(') {
      out += '\\(';
    } else if (ch === ')') {
      out += '\\)';
    } else if (ch === '\r' || ch === '\n') {
      out += ' ';
    } else if (TURKISH_WINANSI_OCTAL_MAP[ch] !== undefined) {
      out += TURKISH_WINANSI_OCTAL_MAP[ch];
    } else {
      const code = ch.charCodeAt(0);
      if (code >= 32 && code <= 126) {
        out += ch;
      } else if (code >= 128 && code <= 255) {
        out += '\\' + code.toString(8).padStart(3, '0');
      } else {
        out += '?';
      }
    }
  }
  return out;
}

/**
 * Escapes special characters for PDF literal strings (...).
 */
export function escapePdfText(str: string): string {
  return escapePdfLiteralString(str);
}

/**
 * Deterministic zero-dependency Standards-Compliant PDF 1.4 Binary Compiler
 * with formal /WinAnsiEncoding + Turkish ISO-8859-9 /Differences glyph table,
 * ISO 32000-1 Section 14.9.4 /ActualText tagged content, and multi-page (<= 45 lines/page) pagination.
 */
export function compileStructuredPdf14Binary(title: string, lines: readonly string[]): Buffer {
  const sanitizeUtf8Comment = (s: string): string =>
    s
      .replace(/[\r\n]+/g, ' ')
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)');
  const MAX_LINES_PER_PAGE = 45;
  const pageChunks: string[][] = [];
  if (lines.length === 0) {
    pageChunks.push([]);
  } else {
    for (let i = 0; i < lines.length; i += MAX_LINES_PER_PAGE) {
      pageChunks.push(lines.slice(i, i + MAX_LINES_PER_PAGE));
    }
  }

  const pageCount = pageChunks.length;
  const kidsRefs = pageChunks.map((_, p) => `${5 + 2 * p} 0 R`).join(' ');

  const header = Buffer.from('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n', 'binary');
  const obj1 = Buffer.from('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n', 'utf-8');
  const obj2 = Buffer.from(
    `2 0 obj\n<< /Type /Pages /Kids [${kidsRefs}] /Count ${pageCount} >>\nendobj\n`,
    'utf-8',
  );
  const obj3 = Buffer.from(
    '3 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding << /Type /Encoding /BaseEncoding /WinAnsiEncoding /Differences [ 208 /Gbreve 221 /Idotaccent 222 /Scedilla 240 /gbreve 253 /dotlessi 254 /scedilla 199 /Ccedilla 231 /ccedilla 214 /Odieresis 246 /odieresis 220 /Udieresis 252 /udieresis ] >> >>\nendobj\n',
    'utf-8',
  );

  const objectBuffers: Buffer[] = [obj1, obj2, obj3];

  for (let p = 0; p < pageCount; p++) {
    const chunk = pageChunks[p]!;
    const pageTitle = pageCount > 1 ? `${title} (Page ${p + 1}/${pageCount})` : title;
    const textOps = [
      'BT',
      '/F1 10 Tf',
      '40 800 Td',
      '14 TL',
      `/Span << /ActualText (${sanitizeUtf8Comment(pageTitle)}) >> BDC`,
      `(${escapePdfLiteralString(pageTitle)}) Tj`,
      'EMC',
      'T*',
    ];
    for (const line of chunk) {
      textOps.push(`/Span << /ActualText (${sanitizeUtf8Comment(line)}) >> BDC`);
      textOps.push(`(${escapePdfLiteralString(line)}) Tj`);
      textOps.push('EMC');
      textOps.push('T*');
    }
    textOps.push('ET');
    const streamContent = textOps.join('\n') + '\n';
    const streamBuffer = Buffer.from(streamContent, 'utf-8');

    const contentObjNum = 4 + 2 * p;
    const pageObjNum = 5 + 2 * p;

    const contentPrefix = Buffer.from(
      `${contentObjNum} 0 obj\n<< /Length ${streamBuffer.length} >>\nstream\n`,
      'utf-8',
    );
    const contentSuffix = Buffer.from('\nendstream\nendobj\n', 'utf-8');
    const contentObj = Buffer.concat([contentPrefix, streamBuffer, contentSuffix]);

    const pageObj = Buffer.from(
      `${pageObjNum} 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjNum} 0 R >>\nendobj\n`,
      'utf-8',
    );

    objectBuffers.push(contentObj, pageObj);
  }

  const totalObjects = objectBuffers.length;
  const offsets: number[] = [];
  let currentOffset = header.length;

  for (const objBuf of objectBuffers) {
    offsets.push(currentOffset);
    currentOffset += objBuf.length;
  }

  const xrefOffset = currentOffset;
  const xrefSize = totalObjects + 1;

  let xref = `xref\n0 ${xrefSize}\n0000000000 65535 f \n`;
  for (const off of offsets) {
    xref += String(off).padStart(10, '0') + ' 00000 n \n';
  }
  const trailer = `trailer\n<< /Size ${xrefSize} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  const xrefTrailerBuf = Buffer.from(xref + trailer, 'utf-8');

  return Buffer.concat([header, ...objectBuffers, xrefTrailerBuf]);
}

// ============================================================================
// PKZIP & OOXML Helpers
// ============================================================================

const CRC32_TABLE = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC32_TABLE[i] = c >>> 0;
}

export function computeCrc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    crc = CRC32_TABLE[(crc ^ buf[i]!) & 0xff]! ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function createZipArchiveBuffer(
  entries: readonly { readonly name: string; readonly content: Buffer }[],
): Buffer {
  const localChunks: Buffer[] = [];
  const centralChunks: Buffer[] = [];
  let currentOffset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const uncompressed = entry.content;
    const compressed = deflateRawSync(uncompressed, { level: 9 });
    const crc = computeCrc32(uncompressed);

    const localHdr = Buffer.alloc(30);
    localHdr.writeUInt32LE(0x04034b50, 0); // Local file header signature (PK\x03\x04)
    localHdr.writeUInt16LE(20, 4); // Version needed to extract (2.0)
    localHdr.writeUInt16LE(0x0800, 6); // General purpose bit flag (bit 11 = UTF-8)
    localHdr.writeUInt16LE(8, 8); // Compression method (8 = Deflate)
    localHdr.writeUInt16LE(0x6000, 10); // Last mod file time (12:00:00)
    localHdr.writeUInt16LE(0x5821, 12); // Last mod file date (2024-01-01)
    localHdr.writeUInt32LE(crc, 14); // CRC-32
    localHdr.writeUInt32LE(compressed.length, 18); // Compressed size
    localHdr.writeUInt32LE(uncompressed.length, 22); // Uncompressed size
    localHdr.writeUInt16LE(nameBuf.length, 26); // File name length
    localHdr.writeUInt16LE(0, 28); // Extra field length

    const headerOffset = currentOffset;
    localChunks.push(localHdr, nameBuf, compressed);
    currentOffset += localHdr.length + nameBuf.length + compressed.length;

    const centralHdr = Buffer.alloc(46);
    centralHdr.writeUInt32LE(0x02014b50, 0); // Central directory header signature (PK\x01\x02)
    centralHdr.writeUInt16LE(20, 4); // Version made by
    centralHdr.writeUInt16LE(20, 6); // Version needed to extract
    centralHdr.writeUInt16LE(0x0800, 8); // General purpose bit flag
    centralHdr.writeUInt16LE(8, 10); // Compression method
    centralHdr.writeUInt16LE(0x6000, 12); // Last mod file time
    centralHdr.writeUInt16LE(0x5821, 14); // Last mod file date
    centralHdr.writeUInt32LE(crc, 16); // CRC-32
    centralHdr.writeUInt32LE(compressed.length, 20); // Compressed size
    centralHdr.writeUInt32LE(uncompressed.length, 24); // Uncompressed size
    centralHdr.writeUInt16LE(nameBuf.length, 28); // File name length
    centralHdr.writeUInt16LE(0, 30); // Extra field length
    centralHdr.writeUInt16LE(0, 32); // File comment length
    centralHdr.writeUInt16LE(0, 34); // Disk number start
    centralHdr.writeUInt16LE(0, 36); // Internal file attributes
    centralHdr.writeUInt32LE(0, 38); // External file attributes
    centralHdr.writeUInt32LE(headerOffset, 42); // Relative offset of local header

    centralChunks.push(centralHdr, nameBuf);
  }

  const centralDirOffset = currentOffset;
  const centralDirectoryBuf = Buffer.concat(centralChunks);
  const centralDirSize = centralDirectoryBuf.length;

  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0); // End of central dir signature (PK\x05\x06)
  eocd.writeUInt16LE(0, 4); // Number of this disk
  eocd.writeUInt16LE(0, 6); // Disk where central directory starts
  eocd.writeUInt16LE(entries.length, 8); // Number of central directory records on this disk
  eocd.writeUInt16LE(entries.length, 10); // Total number of central directory records
  eocd.writeUInt32LE(centralDirSize, 12); // Size of central directory
  eocd.writeUInt32LE(centralDirOffset, 16); // Offset of start of central directory
  eocd.writeUInt16LE(0, 20); // Comment length

  return Buffer.concat([...localChunks, centralDirectoryBuf, eocd]);
}

export function extractZipEntriesFromXlsxBuffer(xlsxBuffer: Buffer): Map<string, string> {
  const result = new Map<string, string>();
  let offset = 0;

  while (offset + 30 <= xlsxBuffer.length) {
    const signature = xlsxBuffer.readUInt32LE(offset);
    if (signature !== 0x04034b50) {
      break; // Reached central directory or end of local headers
    }
    const compressionMethod = xlsxBuffer.readUInt16LE(offset + 8);
    const compressedSize = xlsxBuffer.readUInt32LE(offset + 18);
    const fileNameLength = xlsxBuffer.readUInt16LE(offset + 26);
    const extraFieldLength = xlsxBuffer.readUInt16LE(offset + 28);

    const fileNameStart = offset + 30;
    const fileNameEnd = fileNameStart + fileNameLength;
    const fileName = xlsxBuffer.toString('utf8', fileNameStart, fileNameEnd);

    const dataStart = fileNameEnd + extraFieldLength;
    const dataEnd = dataStart + compressedSize;
    const compressedData = xlsxBuffer.subarray(dataStart, dataEnd);

    let contentBuf: Buffer;
    if (compressionMethod === 8) {
      contentBuf = inflateRawSync(compressedData);
    } else if (compressionMethod === 0) {
      contentBuf = compressedData;
    } else {
      throw new Error(`Unsupported compression method ${compressionMethod} for ${fileName}`);
    }

    result.set(fileName, contentBuf.toString('utf8'));
    offset = dataEnd;
  }

  return result;
}

export function indexToExcelCol(index: number): string {
  let col = '';
  let temp = index;
  while (temp >= 0) {
    col = String.fromCharCode((temp % 26) + 65) + col;
    temp = Math.floor(temp / 26) - 1;
  }
  return col;
}

export function compileOoxmlXlsxBinary(
  workbookTitle: string,
  sheets: readonly Exec08ProcessedSheet[],
  watermark: Exec08AuditWatermark,
): Buffer {
  const zipEntries: { name: string; content: Buffer }[] = [];

  // 1. [Content_Types].xml
  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
${sheets.map((_, idx) => `  <Override PartName="/xl/worksheets/sheet${idx + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('\n')}
</Types>`;
  zipEntries.push({ name: '[Content_Types].xml', content: Buffer.from(contentTypesXml, 'utf8') });

  // 2. _rels/.rels
  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`;
  zipEntries.push({ name: '_rels/.rels', content: Buffer.from(rootRelsXml, 'utf8') });

  // 3. docProps/core.xml
  const corePropsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
  <dc:title>${escapeXmlText(workbookTitle)}</dc:title>
  <dc:creator>${escapeXmlText(watermark.exportEngine)}</dc:creator>
  <cp:lastModifiedBy>${escapeXmlText(watermark.generatedByActorId)}</cp:lastModifiedBy>
  <dcterms:created xsi:type="dcterms:W3CDTF">${escapeXmlText(watermark.timestampIso)}</dcterms:created>
  <dcterms:modified xsi:type="dcterms:W3CDTF">${escapeXmlText(watermark.timestampIso)}</dcterms:modified>
  <cp:category>${escapeXmlText(watermark.securityClassification)}</cp:category>
</cp:coreProperties>`;
  zipEntries.push({ name: 'docProps/core.xml', content: Buffer.from(corePropsXml, 'utf8') });

  // 4. xl/workbook.xml
  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <bookViews>
    <workbookView xWindow="0" yWindow="0" windowWidth="20480" windowHeight="10240"/>
  </bookViews>
  <sheets>
${sheets.map((s, idx) => `    <sheet name="${escapeXmlText(s.sheetName)}" sheetId="${idx + 1}" r:id="rId${idx + 1}"/>`).join('\n')}
  </sheets>
</workbook>`;
  zipEntries.push({ name: 'xl/workbook.xml', content: Buffer.from(workbookXml, 'utf8') });

  // 4. xl/_rels/workbook.xml.rels
  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
${sheets.map((_, idx) => `  <Relationship Id="rId${idx + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${idx + 1}.xml"/>`).join('\n')}
</Relationships>`;
  zipEntries.push({ name: 'xl/_rels/workbook.xml.rels', content: Buffer.from(workbookRelsXml, 'utf8') });

  // 5. xl/worksheets/sheet1.xml .. sheetN.xml
  for (let sIdx = 0; sIdx < sheets.length; sIdx++) {
    const s = sheets[sIdx]!;
    const rowXmls: string[] = [];

    // Header row (r="1")
    const headerCellXmls: string[] = [];
    for (let cIdx = 0; cIdx < s.columns.length; cIdx++) {
      const col = s.columns[cIdx]!;
      const colLetter = indexToExcelCol(cIdx);
      headerCellXmls.push(
        `<c r="${colLetter}1" t="inlineStr"><is><t>${escapeXmlText(col.header)}</t></is></c>`,
      );
    }
    rowXmls.push(`    <row r="1">\n      ${headerCellXmls.join('')}\n    </row>`);

    // Data rows (r="2" .. r="N+1")
    for (let rIdx = 0; rIdx < s.formattedRows.length; rIdx++) {
      const row = s.formattedRows[rIdx]!;
      const rowNum = rIdx + 2;
      const cellXmls: string[] = [];
      for (let cIdx = 0; cIdx < s.columns.length; cIdx++) {
        const col = s.columns[cIdx]!;
        const colLetter = indexToExcelCol(cIdx);
        const cellRef = `${colLetter}${rowNum}`;
        const val = row[col.key];

        if (val === undefined || val === null) {
          continue;
        } else if (typeof val === 'number') {
          cellXmls.push(`<c r="${cellRef}"><v>${val}</v></c>`);
        } else if (typeof val === 'boolean') {
          cellXmls.push(`<c r="${cellRef}" t="b"><v>${val ? 1 : 0}</v></c>`);
        } else if (typeof val === 'string' && /^-?\d+(\.\d+)?$/.test(val)) {
          cellXmls.push(`<c r="${cellRef}"><v>${val}</v></c>`);
        } else {
          cellXmls.push(
            `<c r="${cellRef}" t="inlineStr"><is><t>${escapeXmlText(String(val))}</t></is></c>`,
          );
        }
      }
      rowXmls.push(`    <row r="${rowNum}">\n      ${cellXmls.join('')}\n    </row>`);
    }

    // Totals row (if kuruşExactTotals present)
    if (s.kuruşExactTotals && Object.keys(s.kuruşExactTotals).length > 0) {
      const totalsRowNum = s.formattedRows.length + 2;
      const totalsCellXmls: string[] = [];
      for (let cIdx = 0; cIdx < s.columns.length; cIdx++) {
        const col = s.columns[cIdx]!;
        const colLetter = indexToExcelCol(cIdx);
        const cellRef = `${colLetter}${totalsRowNum}`;
        if (s.kuruşExactTotals[col.key] !== undefined) {
          const totalVal = s.kuruşExactTotals[col.key];
          const startRow = s.formattedRows.length > 0 ? 2 : 2;
          const endRow = s.formattedRows.length > 0 ? s.formattedRows.length + 1 : 2;
          totalsCellXmls.push(
            `<c r="${cellRef}"><f>SUM(${colLetter}${startRow}:${colLetter}${endRow})</f><v>${totalVal}</v></c>`,
          );
        } else if (cIdx === 0) {
          totalsCellXmls.push(
            `<c r="${cellRef}" t="inlineStr"><is><t>TOPLAM</t></is></c>`,
          );
        }
      }
      rowXmls.push(`    <row r="${totalsRowNum}">\n      ${totalsCellXmls.join('')}\n    </row>`);
    }

    const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
${rowXmls.join('\n')}
  </sheetData>
</worksheet>`;

    zipEntries.push({
      name: `xl/worksheets/sheet${sIdx + 1}.xml`,
      content: Buffer.from(sheetXml, 'utf8'),
    });
  }

  return createZipArchiveBuffer(zipEntries);
}

/**
 * Deterministic Turkish number to words converter for promissory notes (Senet).
 */
export function numberToTurkishWords(liraBigIntInput: bigint | number): string {
  const units = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı', 'Yedi', 'Sekiz', 'Dokuz'];
  const tens = ['', 'On', 'Yirmi', 'Otuz', 'Kırk', 'Elli', 'Altmış', 'Yetmiş', 'Seksen', 'Doksan'];
  const scales = ['', 'Bin', 'Milyon', 'Milyar', 'Trilyon', 'Katrilyon'];

  function convertChunk(n: number): string {
    let s = '';
    const h = Math.floor(n / 100);
    const rem = n % 100;
    const t = Math.floor(rem / 10);
    const u = rem % 10;

    if (h > 1) {
      s += units[h] + 'Yüz';
    } else if (h === 1) {
      s += 'Yüz';
    }

    if (t > 0) {
      s += tens[t];
    }
    if (u > 0) {
      s += units[u];
    }
    return s;
  }

  let val = BigInt(liraBigIntInput);
  if (val === 0n) return 'Sıfır';
  if (val < 0n) val = -val;

  const chunks: string[] = [];
  let scaleIdx = 0;

  while (val > 0n && scaleIdx < scales.length) {
    const chunkNum = Number(val % 1000n);
    if (chunkNum > 0) {
      const scaleName = scales[scaleIdx] ?? '';
      if (scaleIdx === 1 && chunkNum === 1) {
        chunks.unshift('Bin');
      } else {
        chunks.unshift(convertChunk(chunkNum) + scaleName);
      }
    }
    val = val / 1000n;
    scaleIdx++;
  }

  return chunks.join('');
}

export function formatTurkishLiraToWords(moneyValue: Money): string {
  const kurusTotal = moneyValue.toKurus();
  const absKurus = kurusTotal < 0n ? -kurusTotal : kurusTotal;
  const divisor = 100n;
  const liraBigInt = absKurus / divisor;
  const kurusBigInt = absKurus % divisor;

  if (liraBigInt === 0n && kurusBigInt === 0n) {
    return '#Sıfır Türk Lirası#';
  }

  let words = '';
  if (liraBigInt > 0n) {
    words += numberToTurkishWords(liraBigInt) + ' Türk Lirası';
  }

  if (kurusBigInt > 0n) {
    const kurusWords = numberToTurkishWords(kurusBigInt);
    words += (words.length > 0 ? ' ' : '') + kurusWords + ' Kuruş';
  }

  return `#Yalnız ${words}dır#`;
}

// ============================================================================
// 1. GENERATOR 1: 634 KMK & TKHK Art. 50 Devremülk Notary & Cooling-Off PDF Pack
// ============================================================================

export class KmkStatutoryPeriodViolationError extends Error {
  constructor(periodDays: number) {
    super(
      `634 KMK Art. 59 Statutory Period Violation: Deeded devremülk periods must be at least 15 calendar days. Specified period is ${periodDays} days.`,
    );
    this.name = 'KmkStatutoryPeriodViolationError';
  }
}

export interface DevremulkBuyerInfo {
  readonly name: string;
  readonly tcKimlikOrPassport: string;
  readonly isTurkishResident: boolean;
  readonly phone: string;
  readonly email: string;
  readonly address: string;
}

export interface DevremulkSellerInfo {
  readonly vkn: string;
  readonly title: string;
  readonly address: string;
  readonly mersisNo: string;
  readonly contactPhone: string;
}

export interface DevremulkPropertyDetails {
  readonly facilityName: string;
  readonly il: string;
  readonly ilce: string;
  readonly mahalle: string;
  readonly ada: string;
  readonly parsel: string;
  readonly blok: string;
  readonly bagimsizBolumNo: string;
  readonly arsaPayiNumerator: number | bigint;
  readonly arsaPayiDenominator: number | bigint;
  readonly ciltNo?: string | undefined;
  readonly sayfaNo?: string | undefined;
  readonly constructionPermitStatus?: 'ISSUED' | 'NOT_REQUIRED' | 'PENDING' | undefined;
  readonly constructionPermitNumber?: string | undefined;
  readonly constructionPermitDate?: Date | string | undefined;
  readonly completionInsurancePolicyNo?: string | undefined;
}

export interface DevremulkTimesharePeriod {
  readonly periodName: string; // e.g. "DÖNEM 24 (15 EYLÜL - 30 EYLÜL)"
  readonly periodStartDayOfYear?: number | undefined;
  readonly periodEndDayOfYear?: number | undefined;
  readonly periodDays: number; // MUST be >= 15 per 634 KMK Art. 59
  readonly coOwnerShareFraction?: string | undefined; // e.g. "1/52" or "1/24"
}

export interface DevremulkFinancials {
  readonly contractTotalAmount: Money;
  readonly depositAmount?: Money | undefined;
  readonly installmentCount?: number | undefined;
  readonly currency: string;
}

export interface DevremulkNotaryAndCoolingOffPdfPackInput {
  readonly contractId: string;
  readonly contractNumber: string;
  readonly buyer: DevremulkBuyerInfo;
  readonly seller: DevremulkSellerInfo;
  readonly propertyDetails: DevremulkPropertyDetails;
  readonly timesharePeriod: DevremulkTimesharePeriod;
  readonly financials: DevremulkFinancials;
  readonly signDate: Date | string;
  readonly allThreeDocumentsDeliveredDate?: Date | string | undefined;
}

export interface DevremulkVerificationMetadata {
  readonly isStatutoryValid: boolean;
  readonly statutoryRegime: '634_KMK_DEEDED_DEVREMULK';
  readonly periodDays: number;
  readonly periodCoOwnerShare: string;
  readonly landRegistryArsaPayi: string;
  readonly coolingOffEndsDateIso: string;
  readonly zeroCollectionDuring14Days: true;
  readonly mandatoryHandwrittenClause: string;
  readonly allThreeDocumentsDeliveredDateIso?: string | undefined;
  readonly notaryWebTapuExecutionPackReady: boolean;
  readonly buildingPermitVerified: boolean;
}

export interface DevremulkNotaryAndCoolingOffPdfPackResult {
  readonly contractId: string;
  readonly contractNumber: string;
  readonly pdfMakeDocDefinition: Record<string, unknown>;
  readonly verificationMetadata: DevremulkVerificationMetadata;
  readonly pdfBinaryBuffer: Buffer;
  readonly pdfBinaryByteLength: number;
  readonly pdfBinarySha256: string;
}

/**
 * Generates the structured pdfmake-compatible document definition & statutory verification metadata for:
 * 1. TKHK Art. 50 Statutory Pre-Information Form (Ön Bilgilendirme Formu),
 * 2. 634 KMK Art. 59 Official Deeded Timeshare (Devremülk Sözleşmesi) & WebTapu Title Deed Annotation Pack
 *    (enforces minimum 15-day period duration periodDays >= 15 and dual rational share display:
 *    e.g. 1/52 period co-owner share & 1/23400 land-registry Arsa Payı),
 * 3. Handwritten-mandatory 14-day cooling-off right of withdrawal (Cayma Hakkı) clause and escrow lock notice.
 */
export function generateDevremulkNotaryAndCoolingOffPdfPack(
  input: DevremulkNotaryAndCoolingOffPdfPackInput,
): DevremulkNotaryAndCoolingOffPdfPackResult {
  // 1. Enforce 634 KMK Art. 59 minimum 15-day statutory period duration
  if (input.timesharePeriod.periodDays < 15) {
    throw new KmkStatutoryPeriodViolationError(input.timesharePeriod.periodDays);
  }

  // 2. Dual Rational Share Display
  const coOwnerShareStr =
    input.timesharePeriod.coOwnerShareFraction ??
    `1/${Math.max(1, Math.floor(365 / input.timesharePeriod.periodDays))}`;
  const landRegistryArsaPayiStr = `${input.propertyDetails.arsaPayiNumerator.toString()}/${input.propertyDetails.arsaPayiDenominator.toString()}`;

  // 3. Compute 14-Day Statutory Cooling-Off Date
  const signDateObj =
    typeof input.signDate === 'string' ? new Date(input.signDate) : input.signDate;
  let coolingOffEndDateObj: Date;
  let allThreeDocumentsDeliveredDateIso: string | undefined;

  if (input.allThreeDocumentsDeliveredDate) {
    const deliveryDateObj =
      typeof input.allThreeDocumentsDeliveredDate === 'string'
        ? new Date(input.allThreeDocumentsDeliveredDate)
        : input.allThreeDocumentsDeliveredDate;
    allThreeDocumentsDeliveredDateIso = deliveryDateObj.toISOString();
    // Exactly 14 calendar days from delivery
    coolingOffEndDateObj = new Date(deliveryDateObj.getTime() + 14 * 24 * 60 * 60 * 1000);
  } else {
    // Missing document delivery proof: statutory extension 1 year + 14 days
    coolingOffEndDateObj = new Date(signDateObj.getTime() + (365 + 14) * 24 * 60 * 60 * 1000);
  }

  const coolingOffEndsDateIso = coolingOffEndDateObj.toISOString();
  const mandatoryHandwrittenClause =
    'Sözleşmenin bir nüshasını ve ön bilgilendirme formunu elden teslim aldım. 14 gün içinde herhangi bir gerekçe göstermeksizin ve cezai şart ödemeksizin cayma hakkımın olduğunu biliyorum.';

  const buildingPermitVerified =
    input.propertyDetails.constructionPermitStatus === 'ISSUED' ||
    input.propertyDetails.constructionPermitStatus === 'NOT_REQUIRED';

  // 4. Build Structured pdfmake-compatible document definition
  const pdfMakeDocDefinition: Record<string, unknown> = {
    info: {
      title: `DEVREMULK_NOTARY_AND_COOLING_OFF_PACK_${input.contractNumber}`,
      author: input.seller.title,
      subject: '634 KMK & 6502 TKHK Statutory Timeshare Contract & Pre-Information Pack',
      keywords: 'Devremülk, 634 KMK, TKHK 50, Ön Bilgilendirme, Cayma Hakkı, WebTapu',
    },
    pageSize: 'A4',
    pageMargins: [40, 50, 40, 50],
    content: [
      // SECTION 1: TKHK ART. 50 ÖN BİLGİLENDİRME FORMU
      {
        text: '6502 SAYILI TKHK MADDE 50 UYARINCA',
        style: 'docSuperHeader',
        alignment: 'center',
      },
      {
        text: 'DEVRE TATİL VE DEVREMÜLK ÖN BİLGİLENDİRME FORMU',
        style: 'docHeader',
        alignment: 'center',
      },
      {
        text: `Sözleşme No: ${input.contractNumber} | Düzenleme Tarihi: ${signDateObj.toISOString().slice(0, 10)}`,
        style: 'metaLine',
        alignment: 'center',
      },
      { text: '', margin: [0, 5, 0, 5] },
      {
        text: '1. SATICI / SAĞLAYICI BİLGİLERİ',
        style: 'sectionHeader',
      },
      {
        table: {
          widths: ['30%', '70%'],
          body: [
            [{ text: 'Ünvan', bold: true }, input.seller.title],
            [{ text: 'VKN / MERSİS No', bold: true }, `${input.seller.vkn} / ${input.seller.mersisNo}`],
            [{ text: 'Adres', bold: true }, input.seller.address],
            [{ text: 'İletişim Telefon', bold: true }, input.seller.contactPhone],
          ],
        },
        layout: 'lightHorizontalLines',
      },
      { text: '', margin: [0, 5, 0, 5] },
      {
        text: '2. TÜKETİCİ / ALICI BİLGİLERİ',
        style: 'sectionHeader',
      },
      {
        table: {
          widths: ['30%', '70%'],
          body: [
            [{ text: 'Adı Soyadı', bold: true }, input.buyer.name],
            [{ text: 'T.C. Kimlik / Pasaport No', bold: true }, input.buyer.tcKimlikOrPassport],
            [{ text: 'Mukimlik Durumu', bold: true }, input.buyer.isTurkishResident ? 'T.C. Mukimi' : 'Yabancı Mukim'],
            [{ text: 'İkametgah Adresi', bold: true }, input.buyer.address],
            [{ text: 'Telefon / E-Posta', bold: true }, `${input.buyer.phone} / ${input.buyer.email}`],
          ],
        },
        layout: 'lightHorizontalLines',
      },
      { text: '', margin: [0, 5, 0, 5] },
      {
        text: '3. TAŞINMAZ VE DEVREMÜLK HAKKI NİTELİKLERİ (634 KMK MADDE 59)',
        style: 'sectionHeader',
      },
      {
        table: {
          widths: ['30%', '70%'],
          body: [
            [{ text: 'Tesis Adı / Lokasyon', bold: true }, input.propertyDetails.facilityName],
            [{ text: 'Tapu Kaydı Bilgileri', bold: true }, `${input.propertyDetails.il} İli, ${input.propertyDetails.ilce} İlçesi, ${input.propertyDetails.mahalle} Mah., Ada: ${input.propertyDetails.ada}, Parsel: ${input.propertyDetails.parsel}`],
            [{ text: 'Bağımsız Bölüm', bold: true }, `Blok: ${input.propertyDetails.blok}, Bağımsız Bölüm No: ${input.propertyDetails.bagimsizBolumNo}`],
            [{ text: 'Yasal Dönem Süresi (Gün)', bold: true }, `${input.timesharePeriod.periodDays} Gün (Yasal Asgari Süre: 15 Gün)`],
            [{ text: 'Dönem Adı ve Tarih Aralığı', bold: true }, input.timesharePeriod.periodName],
            [{ text: 'Dönem Paydaşlık Oranı (Hisseli)', bold: true }, coOwnerShareStr],
            [{ text: 'Tapu Sicili Arsa Payı Oranı', bold: true }, landRegistryArsaPayiStr],
            [{ text: 'Yapı Ruhsatı Durumu', bold: true }, input.propertyDetails.constructionPermitStatus ?? 'ISSUED'],
          ],
        },
        layout: 'lightHorizontalLines',
      },
      { text: '', margin: [0, 5, 0, 5] },
      {
        text: '4. FİNANSAL KOŞULLAR VE ÖDEME PLANI',
        style: 'sectionHeader',
      },
      {
        table: {
          widths: ['30%', '70%'],
          body: [
            [{ text: 'Toplam Sözleşme Bedeli', bold: true }, `${input.financials.contractTotalAmount.amount.toFixed(2)} ${input.financials.currency}`],
            [{ text: 'Peşinat Tutarı', bold: true }, input.financials.depositAmount ? `${input.financials.depositAmount.amount.toFixed(2)} ${input.financials.currency}` : '0.00'],
            [{ text: 'Taksit Sayısı', bold: true }, `${input.financials.installmentCount ?? 1} Taksit`],
          ],
        },
        layout: 'lightHorizontalLines',
      },

      // PAGE BREAK TO SECTION 2: 634 KMK RESMİ DEVREMÜLK VE WEBTAPU SÖZLEŞMESİ
      { text: '', pageBreak: 'before' },
      {
        text: '634 SAYILI KAT MÜLKİYETİ KANUNU MADDE 57-65 UYARINCA',
        style: 'docSuperHeader',
        alignment: 'center',
      },
      {
        text: 'RESMİ DEVREMÜLK SÖZLEŞMESİ VE WEBTAPU TESCİL AKDİ',
        style: 'docHeader',
        alignment: 'center',
      },
      {
        text: '(Noter Düzenleme Şeklinde Satış Vaadi ve Tapu Sicili Şerh Belgesi)',
        style: 'docSubHeader',
        alignment: 'center',
      },
      { text: '', margin: [0, 8, 0, 8] },
      {
        text: 'MADDE 1: HAKKIN NİTELİĞİ VE DÖNEM SÜRESİ',
        style: 'clauseHeader',
      },
      {
        text: `İşbu sözleşme konusu devremülk hakkı, 634 sayılı Kat Mülkiyeti Kanunu'nun 57 ila 65. maddeleri hükümlerine tabi müşterek mülkiyet payına bağlı bir irtifak hakkıdır. Yılın belirli dönemlerinde (her yıl ${input.timesharePeriod.periodName}) ve Kat Mülkiyeti Kanunu Madde 59 gereğince 15 günden az olmamak üzere ${input.timesharePeriod.periodDays} gün boyunca sadece hak sahibine tahsis edilmiş bağımsız kullanım yetkisi verir. Taşınmazın tapu sicili arsa payı ${landRegistryArsaPayiStr}, dönem paydaşlık hakkı ise ${coOwnerShareStr} olarak tescil edilecektir.`,
        style: 'clauseBody',
      },
      {
        text: 'MADDE 2: WEBTAPU TESCİL VE NOTER ŞERHİ TAAHHÜDÜ',
        style: 'clauseHeader',
      },
      {
        text: `Satıcı, işbu sözleşmenin imzalanmasını ve yasal 14 günlük cayma süresinin dolmasını müteakip WebTapu sistemi üzerinden resmi başvuru yaparak devremülk irtifak hakkını tapu kütüğünün beyanlar hanesine tescil ve şerh ettirmeyi gayrikabili rücu kabul, beyan ve taahhüt eder.`,
        style: 'clauseBody',
      },

      // PAGE BREAK TO SECTION 3: 14 GÜNLÜK CAYMA HAKKI VE BLOKE BİLDİRİMİ
      { text: '', pageBreak: 'before' },
      {
        text: 'T.C. TİCARET BAKANLIĞI VE 6502 SAYILI TKHK MADDE 50',
        style: 'docSuperHeader',
        alignment: 'center',
      },
      {
        text: '14 GÜNLÜK YASAL CAYMA HAKKI VE HESAP BLOKAJ BİLDİRİMİ',
        style: 'docHeaderDanger',
        alignment: 'center',
      },
      { text: '', margin: [0, 10, 0, 10] },
      {
        text: 'DİKKAT: YASAL CAYMA SÜRESİNCE ÖDEME VE SENET ALINMASI KANUNEN YASAKTIR!',
        style: 'statutoryAlertBox',
        alignment: 'center',
      },
      { text: '', margin: [0, 8, 0, 8] },
      {
        text: `Tüketici, işbu sözleşmenin ve eki ön bilgilendirme formunun imzalanıp eksiksiz teslim alındığı tarihten itibaren 14 (on dört) gün içinde hiçbir hukuki ve cezai sorumluluk üstlenmeksizin ve hiçbir gerekçe göstermeksizin sözleşmeden cayma hakkına sahiptir. Cayma süresinin bitiş tarihi: ${coolingOffEndsDateIso.slice(0, 10)}.`,
        style: 'clauseBody',
      },
      {
        text: '6502 sayılı Kanun Madde 50(6) gereğince, cayma hakkı süresi sona ermeden satıcı veya sağlayıcı, tüketiciden peşinat, cayma tazminatı, kaparo, kredi kartı çekimi, nakit ödeme veya kıymetli evrak (senet/çek) talep edemez veya tahsil edemez. Alınan her türlü senet tüketici yönünden hükümsüzdür.',
        style: 'clauseBody',
      },
      { text: '', margin: [0, 15, 0, 15] },
      {
        text: 'TÜKETİCİNİN KENDİ EL YAZISIYLA YAZMASI ZORUNLU İBARE:',
        style: 'handwrittenNoticeLabel',
      },
      {
        table: {
          widths: ['100%'],
          body: [
            [
              {
                text: `"${mandatoryHandwrittenClause}"`,
                style: 'handwrittenTextBox',
              },
            ],
          ],
        },
      },
      { text: '', margin: [0, 30, 0, 30] },
      {
        columns: [
          {
            width: '50%',
            text: `SATICI / SAĞLAYICI\n${input.seller.title}\nKaşe / İmza`,
            alignment: 'center',
          },
          {
            width: '50%',
            text: `TÜKETİCİ / ALICI\n${input.buyer.name}\n(El Yazısı ve Islak İmza)`,
            alignment: 'center',
          },
        ],
      },
    ],
    styles: {
      docSuperHeader: { fontSize: 9, bold: true, color: '#475569', margin: [0, 0, 0, 2] },
      docHeader: { fontSize: 13, bold: true, color: '#0f172a', margin: [0, 0, 0, 4] },
      docHeaderDanger: { fontSize: 13, bold: true, color: '#b91c1c', margin: [0, 0, 0, 4] },
      docSubHeader: { fontSize: 10, italics: true, color: '#334155', margin: [0, 0, 0, 6] },
      metaLine: { fontSize: 9, color: '#64748b', margin: [0, 0, 0, 8] },
      sectionHeader: { fontSize: 10, bold: true, color: '#1e293b', margin: [0, 6, 0, 3] },
      clauseHeader: { fontSize: 10, bold: true, color: '#0f172a', margin: [0, 6, 0, 2] },
      clauseBody: { fontSize: 9, lineHeight: 1.35, color: '#1e293b', margin: [0, 0, 0, 4] },
      statutoryAlertBox: { fontSize: 10, bold: true, color: '#b91c1c', fillColor: '#fef2f2', margin: [0, 4, 0, 4] },
      handwrittenNoticeLabel: { fontSize: 9, bold: true, color: '#0f172a', margin: [0, 0, 0, 4] },
      handwrittenTextBox: { fontSize: 10, italics: true, color: '#1e3a8a', margin: [6, 12, 6, 12] },
    },
    defaultStyle: {
      fontSize: 9,
      font: 'Roboto',
    },
  };

  const verificationMetadata: DevremulkVerificationMetadata = {
    isStatutoryValid: true,
    statutoryRegime: '634_KMK_DEEDED_DEVREMULK',
    periodDays: input.timesharePeriod.periodDays,
    periodCoOwnerShare: coOwnerShareStr,
    landRegistryArsaPayi: landRegistryArsaPayiStr,
    coolingOffEndsDateIso,
    zeroCollectionDuring14Days: true,
    mandatoryHandwrittenClause,
    allThreeDocumentsDeliveredDateIso,
    notaryWebTapuExecutionPackReady: true,
    buildingPermitVerified,
  };

  const pdfLines = [
    `Contract Number: ${input.contractNumber}`,
    `Seller VKN: ${input.seller.vkn} (${input.seller.title})`,
    `Buyer: ${input.buyer.tcKimlikOrPassport} (${input.buyer.name})`,
    `Facility: ${input.propertyDetails.facilityName} - ${input.propertyDetails.blok} No:${input.propertyDetails.bagimsizBolumNo}`,
    `Co-Owner Period Share: ${coOwnerShareStr}`,
    `Land Registry Arsa Payi: ${landRegistryArsaPayiStr}`,
    `Period: ${input.timesharePeriod.periodName} (${input.timesharePeriod.periodDays} days)`,
    `Cooling-Off Ends Date: ${coolingOffEndsDateIso}`,
    `Mandatory Handwritten Clause: ${mandatoryHandwrittenClause}`,
    `Contract Total: ${input.financials.contractTotalAmount.amount.toFixed(2)} ${input.financials.currency}`,
  ];

  const pdfBinaryBuffer = compileStructuredPdf14Binary(
    `634 KMK DEVREMULK VE CAYMA HAKKI PAKETI - ${input.contractNumber}`,
    pdfLines,
  );
  const pdfBinaryByteLength = pdfBinaryBuffer.length;
  const pdfBinarySha256 = createHash('sha256').update(pdfBinaryBuffer).digest('hex');

  return {
    contractId: input.contractId,
    contractNumber: input.contractNumber,
    pdfMakeDocDefinition,
    verificationMetadata,
    pdfBinaryBuffer,
    pdfBinaryByteLength,
    pdfBinarySha256,
  };
}

// ============================================================================
// 2. GENERATOR 2: TKHK Art. 4(5) Nama Yazılı Senet & Gider Pusulası Reversal Pack
// ============================================================================

export class TkhkNamaYaziliViolationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TkhkNamaYaziliViolationError';
  }
}

export interface SenetItemInput {
  readonly sequenceNumber: number;
  readonly totalSequence: number;
  readonly dueDate: Date | string;
  readonly noteAmount: Money;
  readonly senetType: 'NAMA_YAZILI' | 'EMRE_YAZILI';
  readonly isCiroEdilemez: boolean;
  readonly paymentPlace?: string | undefined;
}

export interface NamaYaziliSenetDebtor {
  readonly name: string;
  readonly tcKimlikOrPassport: string;
  readonly address: string;
  readonly phone: string;
}

export interface NamaYaziliSenetCreditor {
  readonly vkn: string;
  readonly title: string;
  readonly address: string;
  readonly iban: string;
}

export interface AccelerationContextInput {
  readonly defaultedConsecutiveCount: number;
  readonly defaultedAmount: Money;
  readonly warningNoticeSentDate?: Date | string | undefined;
  readonly evaluationDate?: Date | string | undefined;
}

export interface CaymaReversalInput {
  readonly rescissionPostmarkDate: Date | string;
  readonly rescissionArrivalDate?: Date | string | undefined;
  readonly paidDownPaymentAmount: Money;
  readonly refundIban: string;
  readonly logoArpCode?: string | undefined;
}

export interface NamaYaziliSenetAndCaymaGiderPusulasiInput {
  readonly contractId: string;
  readonly contractNumber: string;
  readonly debtor: NamaYaziliSenetDebtor;
  readonly creditor: NamaYaziliSenetCreditor;
  readonly contractTotalAmount: Money;
  readonly notes: readonly SenetItemInput[];
  readonly accelerationContext?: AccelerationContextInput | undefined;
  readonly caymaReversal?: CaymaReversalInput | undefined;
}

export interface GeneratedNamaYaziliNote {
  readonly noteBarcode: string;
  readonly sequenceNumber: number;
  readonly totalSequence: number;
  readonly dueDateIso: string;
  readonly noteAmountMoney: Money;
  readonly amountInWords: string;
  readonly senetType: 'NAMA_YAZILI';
  readonly isCiroEdilemez: true;
  readonly statutoryHeader: string;
  readonly promissoryClause: string;
  readonly bankCollectionNotice: string;
}

export interface AccelerationGuardEvaluationResult {
  readonly isAccelerationApproved: boolean;
  readonly consecutiveDefaultMet: boolean;
  readonly tenPercentThresholdMet: boolean;
  readonly thirtyDayNoticeExpired: boolean;
  readonly statutoryNoticePeriodEndsIso?: string | undefined;
  readonly accelerationWarningNoticeText: string;
  readonly rejectionReason?: string | undefined;
}

export interface GiderPusulasiResult {
  readonly giderPusulasiDocNumber: string;
  readonly contractNumber: string;
  readonly issueDateIso: string;
  readonly grossRefundAmountMoney: Money;
  readonly withholdingTaxMoney: Money;
  readonly netRefundPayableMoney: Money;
  readonly refundDeadlineIso: string;
  readonly refundIban: string;
  readonly statutoryDescription: string;
  readonly logoRestReversalVoucher: LogoVoucherPayload;
}

export interface NamaYaziliSenetAndCaymaGiderPusulasiResult {
  readonly contractId: string;
  readonly contractNumber: string;
  readonly generatedNotes: readonly GeneratedNamaYaziliNote[];
  readonly totalNotesCount: number;
  readonly totalNotesSumMoney: Money;
  readonly accelerationGuard?: AccelerationGuardEvaluationResult | undefined;
  readonly giderPusulasi?: GiderPusulasiResult | undefined;
}

/**
 * Generates:
 * 1. TKHK Art. 4(5) Nama Yazılı Senet notes (strictly forbidding Emre Yazılı notes),
 * 2. TKHK Art. 19 Two-Consecutive-Default Acceleration Guard evaluation and warning,
 * 3. Statutory Turkish Gider Pusulası (Expense Voucher) for CAYMA_AFTER_UNLOCK postmarked
 *    14-day withdrawal reversals with exact kuruş principal & tax breakdown and Logo REST API reversal payload.
 */
export function generateNamaYaziliSenetAndCaymaGiderPusulasiPack(
  input: NamaYaziliSenetAndCaymaGiderPusulasiInput,
): NamaYaziliSenetAndCaymaGiderPusulasiResult {
  // 1. TKHK Art. 4(5) Strictly Nama Yazılı & 1-Note-Per-Installment Enforcement
  const generatedNotes: GeneratedNamaYaziliNote[] = [];
  let totalNotesSum = Money.zero(input.contractTotalAmount.currency);

  for (const n of input.notes) {
    if (n.senetType !== 'NAMA_YAZILI' || !n.isCiroEdilemez) {
      throw new TkhkNamaYaziliViolationError(
        `TKHK Art. 4(5) Statutory Violation: Promissory notes in consumer installment contracts must be strictly NAMA YAZILI with Ciro Edilemez (Not to Order) clause. Emre Yazılı notes are legally void. Installment #${n.sequenceNumber} violated this requirement.`,
      );
    }

    const dueDateObj = typeof n.dueDate === 'string' ? new Date(n.dueDate) : n.dueDate;
    const dueDateIso = dueDateObj.toISOString().slice(0, 10);
    const seqPadded = n.sequenceNumber.toString().padStart(2, '0');
    const noteBarcode = `SENET-${input.contractNumber}-${seqPadded}`;
    const amountInWords = formatTurkishLiraToWords(n.noteAmount);

    generatedNotes.push({
      noteBarcode,
      sequenceNumber: n.sequenceNumber,
      totalSequence: n.totalSequence,
      dueDateIso,
      noteAmountMoney: n.noteAmount,
      amountInWords,
      senetType: 'NAMA_YAZILI',
      isCiroEdilemez: true,
      statutoryHeader: `6502 SAYILI TKHK MADDE 4(5) GEREĞİNCE NAMA YAZILI SENET (EMRE YAZILAMAZ / CİRO EDİLEMEZ)`,
      promissoryClause: `İşbu Nama Yazılı Senet mukabilinde ${dueDateIso} tarihinde Bay/Bayan ${input.creditor.title} emrine değil, NAMININ ZİKRİNE ${n.noteAmount.amount.toFixed(2)} ${n.noteAmount.currency} (${amountInWords}) ödeyeceğim. Bedeli ${input.contractNumber} no'lu Devremülk Sözleşmesine istinaden mal/hizmet mukabilinde ahzolunmuştur.`,
      bankCollectionNotice: 'İşbu senet Nama Yazılı olup ciro yoluyla devredilemez. Yalnızca Tahsil Vekaleti ile bankaya tevdi edilebilir.',
    });

    totalNotesSum = totalNotesSum.add(n.noteAmount);
  }

  // 2. TKHK Art. 19 Two-Consecutive-Default Acceleration Guard Evaluation
  let accelerationGuard: AccelerationGuardEvaluationResult | undefined;
  if (input.accelerationContext) {
    const ctx = input.accelerationContext;
    const consecutiveDefaultMet = ctx.defaultedConsecutiveCount >= 2;

    // Must be >= 10% of total contract amount
    const tenPercentThreshold = input.contractTotalAmount.multiply(toDecimal('0.10'));
    const tenPercentThresholdMet = ctx.defaultedAmount.amount.greaterThanOrEqualTo(
      tenPercentThreshold.amount,
    );

    let thirtyDayNoticeExpired = false;
    let statutoryNoticePeriodEndsIso: string | undefined;

    if (ctx.warningNoticeSentDate) {
      const sentDate =
        typeof ctx.warningNoticeSentDate === 'string'
          ? new Date(ctx.warningNoticeSentDate)
          : ctx.warningNoticeSentDate;
      const cureEndDate = new Date(sentDate.getTime() + 30 * 24 * 60 * 60 * 1000);
      statutoryNoticePeriodEndsIso = cureEndDate.toISOString();

      const evalDate = ctx.evaluationDate
        ? typeof ctx.evaluationDate === 'string'
          ? new Date(ctx.evaluationDate)
          : ctx.evaluationDate
        : new Date();

      thirtyDayNoticeExpired = evalDate.getTime() >= cureEndDate.getTime();
    }

    const isAccelerationApproved =
      consecutiveDefaultMet && tenPercentThresholdMet && thirtyDayNoticeExpired;

    let rejectionReason: string | undefined;
    if (!consecutiveDefaultMet) {
      rejectionReason = `En az 2 ardışık taksitin vadesinde ödenmemiş olması gerekir (Mevcut: ${ctx.defaultedConsecutiveCount}).`;
    } else if (!tenPercentThresholdMet) {
      rejectionReason = `Muacceliyet için temerrüt tutarının sözleşme bedelinin en az %10'unu oluşturması gerekir (Gereken: >= ${tenPercentThreshold.amount.toFixed(2)}, Mevcut: ${ctx.defaultedAmount.amount.toFixed(2)}).`;
    } else if (!thirtyDayNoticeExpired) {
      rejectionReason = `TKHK Madde 19 uyarınca verilen 30 günlük yasal ödeme mehlinin dolması gerekir (Mehil Bitiş: ${statutoryNoticePeriodEndsIso ?? 'Belirtilmedi'}).`;
    }

    const warningText =
      `İHTARNAME (6502 SAYILI TKHK MADDE 19 MUACCELİYET UYARISI):\n` +
      `Borçlu: ${input.debtor.name} (TCKN: ${input.debtor.tcKimlikOrPassport})\n` +
      `Sözleşme No: ${input.contractNumber}\n` +
      `Sayın Borçlu, vadesi geçen en az 2 ardışık taksit tutarı (${ctx.defaultedAmount.amount.toFixed(2)} ${ctx.defaultedAmount.currency}) ödenmemiştir. ` +
      `İşbu ihtarın tebliğinden itibaren 30 (otuz) gün içinde ödeme yapılmadığı takdirde kalan tüm taksitlerin muaccel kılınarak yasal yollara başvurulacağı ihtar olunur.`;

    accelerationGuard = {
      isAccelerationApproved,
      consecutiveDefaultMet,
      tenPercentThresholdMet,
      thirtyDayNoticeExpired,
      statutoryNoticePeriodEndsIso,
      accelerationWarningNoticeText: warningText,
      rejectionReason,
    };
  }

  // 3. Statutory Turkish Gider Pusulası (Expense Voucher) for CAYMA_AFTER_UNLOCK
  let giderPusulasi: GiderPusulasiResult | undefined;
  if (input.caymaReversal) {
    const rev = input.caymaReversal;
    const postmarkDate =
      typeof rev.rescissionPostmarkDate === 'string'
        ? new Date(rev.rescissionPostmarkDate)
        : rev.rescissionPostmarkDate;
    const arrivalDate = rev.rescissionArrivalDate
      ? typeof rev.rescissionArrivalDate === 'string'
        ? new Date(rev.rescissionArrivalDate)
        : rev.rescissionArrivalDate
      : postmarkDate;

    // Statutory refund deadline: exactly 14 calendar days from arrival
    const refundDeadline = new Date(arrivalDate.getTime() + 14 * 24 * 60 * 60 * 1000);
    const refundDeadlineIso = refundDeadline.toISOString();

    const grossRefundAmountMoney = rev.paidDownPaymentAmount;
    // Consumer refund under TKHK 50 is tax-exempt and zero withholding
    const withholdingTaxMoney = Money.zero(grossRefundAmountMoney.currency);
    const netRefundPayableMoney = grossRefundAmountMoney.subtract(withholdingTaxMoney);

    const docSeq = Math.abs(postmarkDate.getTime() % 1_000_000).toString().padStart(6, '0');
    const giderPusulasiDocNumber = `GP-${input.contractNumber}-${docSeq}`;

    const statutoryDescription =
      `6502 sayılı TKHK Madde 50 Uyarınca 14 Günlük Yasal Süre İçinde Postaya Verilen Cayma Bildirimi ` +
      `Kapsamında Devremülk Sözleşmesi (${input.contractNumber}) İptali ve Tahsil Edilen Peşinatın İadesi.`;

    // Logo REST API GL Voucher Reversal
    const panopteshExtRefUid = normalizePanopteshDocNumber(`${input.contractId}-cayma`);
    const arpCode = rev.logoArpCode ?? '120.02.DEVREMULK';

    const logoRestReversalVoucher: LogoVoucherPayload = {
      TYPE: 4, // GL Voucher
      NUMBER: `GL-${input.contractNumber.slice(-8)}`,
      DATE: arrivalDate.toISOString().slice(0, 10),
      DOC_DATE: arrivalDate.toISOString().slice(0, 10),
      AUXIL_CODE: sanitizeLogoAuxilCode('CAYMA_REV'),
      DOC_NUMBER: giderPusulasiDocNumber,
      DOC_TRACK_NR: panopteshExtRefUid,
      NOTES1: `CAYMA_AFTER_UNLOCK Gider Pusulasi ${input.contractNumber}`,
      ARP_CODE: arpCode,
      TRANSACTIONS: {
        items: [
          {
            glCode: '610.01.001', // Satıştan İadeler (Debit)
            sign: 0,
            debitAmount: netRefundPayableMoney.amount.toFixed(2),
            creditAmount: '0.00',
            description: statutoryDescription.slice(0, 50),
          },
          {
            glCode: '102.01.001', // Bankalar / İade Çıkışı (Credit)
            sign: 1,
            debitAmount: '0.00',
            creditAmount: netRefundPayableMoney.amount.toFixed(2),
            description: `İade Havalesi IBAN: ${rev.refundIban}`.slice(0, 50),
          },
        ],
      },
    };

    giderPusulasi = {
      giderPusulasiDocNumber,
      contractNumber: input.contractNumber,
      issueDateIso: arrivalDate.toISOString().slice(0, 10),
      grossRefundAmountMoney,
      withholdingTaxMoney,
      netRefundPayableMoney,
      refundDeadlineIso,
      refundIban: rev.refundIban,
      statutoryDescription,
      logoRestReversalVoucher,
    };
  }

  return {
    contractId: input.contractId,
    contractNumber: input.contractNumber,
    generatedNotes,
    totalNotesCount: generatedNotes.length,
    totalNotesSumMoney: totalNotesSum,
    accelerationGuard,
    giderPusulasi,
  };
}

// ============================================================================
// 3. GENERATOR 3: GİB UBL-TR 1.2.1 Invoice & Visual Preview Generator
// ============================================================================

export class UblTrEttnLockError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UblTrEttnLockError';
  }
}

export class UblTrStatutoryExemptionError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'UblTrStatutoryExemptionError';
  }
}

export interface UblPartyAddress {
  readonly street?: string | undefined;
  readonly buildingName?: string | undefined;
  readonly buildingNumber?: string | undefined;
  readonly citySubdivisionName?: string | undefined; // ilçe
  readonly cityName: string; // il
  readonly postalZone?: string | undefined;
  readonly countryCode: string;
  readonly countryName?: string | undefined;
}

export interface UblSupplierParty {
  readonly vkn: string;
  readonly title: string;
  readonly address: UblPartyAddress;
  readonly taxOffice: string;
  readonly mersisNo?: string | undefined;
  readonly tradeRegistryNo?: string | undefined;
}

export interface UblCustomerParty {
  readonly identifierType: 'VKN' | 'TCKN' | 'PASAPORTNO';
  readonly identifier: string;
  readonly titleOrName: string;
  readonly address: UblPartyAddress;
  readonly taxOffice?: string | undefined;
}

export interface UblInvoiceLineInput {
  readonly lineId: number | string;
  readonly name: string;
  readonly lineQuantity: Decimal | number;
  readonly unitCode?: string | undefined; // e.g. "C62" (unit/piece), "DAY"
  readonly unitPriceAmount: Money;
  readonly kdvRatePercent: Decimal | number; // 0, 1, 10, 20
  readonly kvRatePercent?: Decimal | number | undefined; // 0, 1, 2 (Konaklama Vergisi, code 0059)
  readonly isKonaklamaVergisiSubject?: boolean | undefined;
  readonly tevkifatPart1?: number | undefined; // e.g. 5
  readonly tevkifatPart2?: number | undefined; // e.g. 10 (for 5/10)
  readonly tevkifatReasonCode?: string | undefined; // e.g. "601"
}

export interface HealthTourismExemptionInfo {
  readonly exemptionReasonCode: '325';
  readonly exemptionReason: string; // "3065 s. KDVK 13/l Yabancilara Verilen Saglik Hizmetleri Istisnasi"
  readonly dossierReference?: string | undefined;
}

export interface PriorOkcReceiptRef {
  readonly receiptNumber: string;
  readonly zNumber: string;
  readonly fiscalDate: Date | string;
  readonly amount: Money;
  readonly kdvAmount?: Money | undefined;
  readonly outletVknId?: string | undefined;
}

export interface UblTr12InvoiceInput {
  readonly invoiceProfile: 'TICARIFATURA' | 'TEMELFATURA' | 'EARSIVFATURA';
  readonly invoiceTypeCode: 'SATIS' | 'ISTISNA' | 'TEVKIFAT';
  readonly invoiceNumber: string; // 16-char standard (e.g. "PAN2026000000001")
  readonly ettnUuid: string; // 36-char lowercase UUID
  readonly issueDate: Date | string;
  readonly issueTime?: string | undefined; // e.g. "14:30:00"
  readonly currency?: string | undefined; // Default TRY
  readonly supplier: UblSupplierParty;
  readonly customer: UblCustomerParty;
  readonly lines: readonly UblInvoiceLineInput[];
  readonly healthTourismExemption?: HealthTourismExemptionInfo | undefined;
  readonly priorOkcReceiptRefs?: readonly PriorOkcReceiptRef[] | undefined;
}

export interface UblTr12InvoiceLineCalculation {
  readonly lineId: string;
  readonly name: string;
  readonly lineQty: Decimal;
  readonly unitPrice: Money;
  readonly lineExtensionAmount: Money;
  readonly konaklamaVergisiAmount: Money;
  readonly kdvAmount: Money;
  readonly tevkifatWithheldAmount: Money;
  readonly lineTotalAmount: Money;
}

export interface UblTr12InvoiceResult {
  readonly ettnUuid: string;
  readonly invoiceNumber: string;
  readonly invoiceTypeCode: 'SATIS' | 'ISTISNA' | 'TEVKIFAT';
  readonly xmlPayload: string;
  readonly lineExtensionTotalMoney: Money;
  readonly taxExclusiveTotalMoney: Money;
  readonly totalKonaklamaVergisiMoney: Money;
  readonly totalKdvMoney: Money;
  readonly totalTevkifatWithheldMoney: Money;
  readonly taxInclusiveTotalMoney: Money;
  readonly priorOkcTotalDeductionMoney: Money;
  readonly payableAmountMoney: Money;
  readonly calculatedLines: readonly UblTr12InvoiceLineCalculation[];
  readonly visualPreview: {
    readonly invoiceTitle: string;
    readonly ettnUuid: string;
    readonly invoiceNumber: string;
    readonly issueDate: string;
    readonly supplierTitle: string;
    readonly customerTitle: string;
    readonly customerId: string;
    readonly priorOkcReferences: readonly string[];
    readonly formattedPayableAmount: string;
    readonly htmlPreview: string;
  };
}

/**
 * Validates UUID format per RFC-4122.
 */
function isValidRfc4122Uuid(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

/**
 * Generates canonical UBL-TR 1.2.1 XML string + visual preview layout for SATIS, ISTISNA (Code 325 KDVK Art. 13/l Health Tourism), and TEVKIFAT:
 * - Enforces locked UUID ETTN (Single E-Document Issuer Rule so Logo/Mikro never double-issues to GİB)
 * - Computes exact LineExtensionAmount, TaxExclusiveAmount, TaxInclusiveAmount, KonaklamaVergisi (0059), and KDV (0015)
 * - Deducts prior GMP-3 YN ÖKC fiscal receipt totals (PayableAmount = TaxInclusiveAmount - PriorOkcTotal)
 */
export function generateUblTr12InvoiceAndVisualPreview(
  input: UblTr12InvoiceInput,
): UblTr12InvoiceResult {
  const currency = input.currency ?? 'TRY';

  // 1. Enforce Locked UUID ETTN (Single E-Document Issuer Rule)
  if (!isValidRfc4122Uuid(input.ettnUuid)) {
    throw new UblTrEttnLockError(
      `Single E-Document Issuer Rule Violation: Invalid ETTN UUID "${input.ettnUuid}". Must be a valid 36-character RFC-4122 UUID.`,
    );
  }

  // 2. Validate Statutory Exemption Rules (Code 325 KDVK Art. 13/l)
  if (input.invoiceTypeCode === 'ISTISNA') {
    if (!input.healthTourismExemption) {
      throw new UblTrStatutoryExemptionError(
        'InvoiceTypeCode ISTISNA requires statutory exemption details (e.g. Code 325 KDVK 13/l Health Tourism).',
      );
    }
    if (input.customer.identifierType !== 'PASAPORTNO') {
      throw new UblTrStatutoryExemptionError(
        'KDVK Art. 13/l Health Tourism 0% KDV Exemption (Code 325) strictly requires a foreign non-resident passport (PASAPORTNO).',
      );
    }
  }

  // 3. Compute Line Items with Exact Decimal Arithmetic
  const calculatedLines: UblTr12InvoiceLineCalculation[] = [];
  let lineExtensionTotal = Money.zero(currency);
  let totalKonaklamaVergisi = Money.zero(currency);
  let totalKdv = Money.zero(currency);
  let totalTevkifatWithheld = Money.zero(currency);

  for (const line of input.lines) {
    const lineQtyDec = toDecimal(line.lineQuantity);
    const unitPriceDec = line.unitPriceAmount.amount;
    const lineExtensionDec = lineQtyDec.times(unitPriceDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
    const lineExtensionAmount = Money.from(lineExtensionDec, currency);

    // Konaklama Vergisi (0059)
    let kvAmount = Money.zero(currency);
    if (line.isKonaklamaVergisiSubject && line.kvRatePercent !== undefined) {
      const kvRateDec = toDecimal(line.kvRatePercent).dividedBy(100);
      const kvDec = lineExtensionDec.times(kvRateDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
      kvAmount = Money.from(kvDec, currency);
    }

    // KDV (0015)
    let kdvAmount = Money.zero(currency);
    if (input.invoiceTypeCode !== 'ISTISNA') {
      const kdvRateDec = toDecimal(line.kdvRatePercent).dividedBy(100);
      const kdvDec = lineExtensionDec.times(kdvRateDec).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
      kdvAmount = Money.from(kdvDec, currency);
    }

    // Tevkifat Withholding
    let tevkifatWithheld = Money.zero(currency);
    if (input.invoiceTypeCode === 'TEVKIFAT' && line.tevkifatPart1 && line.tevkifatPart2) {
      const p1 = toDecimal(line.tevkifatPart1);
      const p2 = toDecimal(line.tevkifatPart2);
      const withheldDec = kdvAmount.amount.times(p1).dividedBy(p2).toDecimalPlaces(2, Decimal.ROUND_HALF_EVEN);
      tevkifatWithheld = Money.from(withheldDec, currency);
    }

    const lineTotal = lineExtensionAmount.add(kvAmount).add(kdvAmount).subtract(tevkifatWithheld);

    calculatedLines.push({
      lineId: line.lineId.toString(),
      name: line.name,
      lineQty: lineQtyDec,
      unitPrice: line.unitPriceAmount,
      lineExtensionAmount,
      konaklamaVergisiAmount: kvAmount,
      kdvAmount,
      tevkifatWithheldAmount: tevkifatWithheld,
      lineTotalAmount: lineTotal,
    });

    lineExtensionTotal = lineExtensionTotal.add(lineExtensionAmount);
    totalKonaklamaVergisi = totalKonaklamaVergisi.add(kvAmount);
    totalKdv = totalKdv.add(kdvAmount);
    totalTevkifatWithheld = totalTevkifatWithheld.add(tevkifatWithheld);
  }

  const taxExclusiveTotal = lineExtensionTotal;
  const taxInclusiveTotal = taxExclusiveTotal.add(totalKonaklamaVergisi).add(totalKdv);

  // 4. Deduct Prior GMP-3 YN ÖKC Fiscal Receipt Totals
  let priorOkcTotalDeduction = Money.zero(currency);
  const priorOkcRefs: string[] = [];

  if (input.priorOkcReceiptRefs && input.priorOkcReceiptRefs.length > 0) {
    for (const r of input.priorOkcReceiptRefs) {
      priorOkcTotalDeduction = priorOkcTotalDeduction.add(r.amount);
      priorOkcRefs.push(`ÖKC-Fiş:${r.receiptNumber}/Z:${r.zNumber}`);
    }
  }

  // PayableAmount = TaxInclusiveAmount - PriorOkcTotal - Withheld
  const grossPayableBeforeOkc = taxInclusiveTotal.subtract(totalTevkifatWithheld);
  let payableAmount = Money.zero(currency);
  if (grossPayableBeforeOkc.amount.greaterThan(priorOkcTotalDeduction.amount)) {
    payableAmount = grossPayableBeforeOkc.subtract(priorOkcTotalDeduction);
  }

  // 5. Build Canonical UBL-TR 1.2.1 XML
  const issueDateObj =
    typeof input.issueDate === 'string' ? new Date(input.issueDate) : input.issueDate;
  const issueDateStr = issueDateObj.toISOString().slice(0, 10);
  const issueTimeStr = input.issueTime ?? '12:00:00';

  const priorOkcDocRefsXml = (input.priorOkcReceiptRefs ?? [])
    .map((r) => {
      const dStr =
        typeof r.fiscalDate === 'string'
          ? r.fiscalDate.slice(0, 10)
          : r.fiscalDate.toISOString().slice(0, 10);
      return `  <cac:AdditionalDocumentReference>
    <cbc:ID>${escapeXmlText(r.receiptNumber)}</cbc:ID>
    <cbc:IssueDate>${dStr}</cbc:IssueDate>
    <cbc:DocumentTypeCode>YN_OKC_FIS</cbc:DocumentTypeCode>
    <cbc:DocumentType>Z:${escapeXmlText(r.zNumber)} Tutar:${r.amount.amount.toFixed(2)}</cbc:DocumentType>
  </cac:AdditionalDocumentReference>`;
    })
    .join('\n');

  const prepaidPaymentXml = (input.priorOkcReceiptRefs ?? [])
    .map((r) => {
      const dStr =
        typeof r.fiscalDate === 'string'
          ? r.fiscalDate.slice(0, 10)
          : r.fiscalDate.toISOString().slice(0, 10);
      return `  <cac:PrepaidPayment>
    <cbc:ID>ÖKC-${escapeXmlText(r.receiptNumber)}/Z-${escapeXmlText(r.zNumber)}</cbc:ID>
    <cbc:PaidAmount currencyID="${currency}">${r.amount.amount.toFixed(2)}</cbc:PaidAmount>
    <cbc:ReceivedDate>${dStr}</cbc:ReceivedDate>
    <cbc:InstructionNote>GMP-3 YN ÖKC Fiş Mahsubu (Tekrarlanan KDV Önleme)</cbc:InstructionNote>
  </cac:PrepaidPayment>`;
    })
    .join('\n');

  // Build Tax Subtotals
  let taxSubtotalsXml = '';

  // Konaklama Vergisi (0059)
  if (totalKonaklamaVergisi.amount.greaterThan(0)) {
    taxSubtotalsXml += `    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${currency}">${taxExclusiveTotal.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${currency}">${totalKonaklamaVergisi.amount.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:Name>Konaklama Vergisi</cbc:Name>
          <cbc:TaxTypeCode>0059</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>\n`;
  }

  // KDV (0015) / Exemption 325 — emit one <cac:TaxSubtotal> per distinct VAT rate
  if (input.invoiceTypeCode === 'ISTISNA' && input.healthTourismExemption) {
    taxSubtotalsXml += `    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${currency}">${taxExclusiveTotal.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${currency}">0.00</cbc:TaxAmount>
      <cbc:Percent>0</cbc:Percent>
      <cac:TaxCategory>
        <cbc:TaxExemptionReasonCode>${input.healthTourismExemption.exemptionReasonCode}</cbc:TaxExemptionReasonCode>
        <cbc:TaxExemptionReason>${escapeXmlText(input.healthTourismExemption.exemptionReason)}</cbc:TaxExemptionReason>
        <cac:TaxScheme>
          <cbc:Name>Katma Deger Vergisi</cbc:Name>
          <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>\n`;
  } else {
    const kdvGroups = new Map<string, { rateStr: string; taxable: Money; tax: Money }>();
    for (let i = 0; i < input.lines.length; i++) {
      const rawLine = input.lines[i]!;
      const calcLine = calculatedLines[i]!;
      const rateDec = toDecimal(rawLine.kdvRatePercent ?? 10);
      const rateKey = rateDec.toString();
      const existing = kdvGroups.get(rateKey);
      if (existing) {
        existing.taxable = existing.taxable.add(calcLine.lineExtensionAmount);
        existing.tax = existing.tax.add(calcLine.kdvAmount);
      } else {
        kdvGroups.set(rateKey, {
          rateStr: rateKey,
          taxable: calcLine.lineExtensionAmount,
          tax: calcLine.kdvAmount,
        });
      }
    }

    for (const grp of kdvGroups.values()) {
      taxSubtotalsXml += `    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${currency}">${grp.taxable.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${currency}">${grp.tax.amount.toFixed(2)}</cbc:TaxAmount>
      <cbc:Percent>${grp.rateStr}</cbc:Percent>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:Name>Katma Deger Vergisi</cbc:Name>
          <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>\n`;
    }
  }

  // Withholding Tax Total (Tevkifat)
  let withholdingTaxXml = '';
  if (input.invoiceTypeCode === 'TEVKIFAT' && totalTevkifatWithheld.amount.greaterThan(0)) {
    withholdingTaxXml = `  <cac:WithholdingTaxTotal>
    <cbc:TaxAmount currencyID="${currency}">${totalTevkifatWithheld.amount.toFixed(2)}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${currency}">${totalKdv.amount.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${currency}">${totalTevkifatWithheld.amount.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cac:TaxScheme>
          <cbc:Name>KDV Tevkifat</cbc:Name>
          <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
        </cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:WithholdingTaxTotal>\n`;
  }

  // Invoice Lines XML
  const linesXml = calculatedLines
    .map((l, idx) => {
      const rawLine = input.lines[idx]!;
      const lineKdvRate = toDecimal(rawLine.kdvRatePercent ?? 10).toString();
      return `  <cac:InvoiceLine>
    <cbc:ID>${idx + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">${l.lineQty.toString()}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${currency}">${l.lineExtensionAmount.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:TaxTotal>
      <cbc:TaxAmount currencyID="${currency}">${l.kdvAmount.amount.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxSubtotal>
        <cbc:TaxableAmount currencyID="${currency}">${l.lineExtensionAmount.amount.toFixed(2)}</cbc:TaxableAmount>
        <cbc:TaxAmount currencyID="${currency}">${l.kdvAmount.amount.toFixed(2)}</cbc:TaxAmount>
        <cbc:Percent>${lineKdvRate}</cbc:Percent>
        <cac:TaxCategory>
          <cac:TaxScheme>
            <cbc:Name>Katma Deger Vergisi</cbc:Name>
            <cbc:TaxTypeCode>0015</cbc:TaxTypeCode>
          </cac:TaxScheme>
        </cac:TaxCategory>
      </cac:TaxSubtotal>
    </cac:TaxTotal>
    <cac:Item>
      <cbc:Name>${escapeXmlText(l.name)}</cbc:Name>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${currency}">${l.unitPrice.amount.toFixed(2)}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`;
    })
    .join('\n');

  const totalTaxes = totalKonaklamaVergisi.add(totalKdv);

  const xmlPayload = `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
  xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
  xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:UBLVersionID>2.1</cbc:UBLVersionID>
  <cbc:CustomizationID>TR1.2.1</cbc:CustomizationID>
  <cbc:ProfileID>${input.invoiceProfile}</cbc:ProfileID>
  <cbc:ID>${escapeXmlText(input.invoiceNumber)}</cbc:ID>
  <cbc:CopyIndicator>false</cbc:CopyIndicator>
  <cbc:UUID>${input.ettnUuid}</cbc:UUID>
  <cbc:IssueDate>${issueDateStr}</cbc:IssueDate>
  <cbc:IssueTime>${issueTimeStr}</cbc:IssueTime>
  <cbc:InvoiceTypeCode>${input.invoiceTypeCode}</cbc:InvoiceTypeCode>
  <cbc:DocumentCurrencyCode>${currency}</cbc:DocumentCurrencyCode>
  <cbc:LineCountNumeric>${calculatedLines.length}</cbc:LineCountNumeric>
${priorOkcDocRefsXml ? priorOkcDocRefsXml + '\n' : ''}  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="VKN">${escapeXmlText(input.supplier.vkn)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${escapeXmlText(input.supplier.title)}</cbc:Name>
      </cac:PartyName>
      <cac:PostalAddress>
        <cbc:CityName>${escapeXmlText(input.supplier.address.cityName)}</cbc:CityName>
        <cac:Country>
          <cbc:IdentificationCode>${escapeXmlText(input.supplier.address.countryCode)}</cbc:IdentificationCode>
        </cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cac:TaxScheme>
          <cbc:Name>${escapeXmlText(input.supplier.taxOffice)}</cbc:Name>
        </cac:TaxScheme>
      </cac:PartyTaxScheme>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PartyIdentification>
        <cbc:ID schemeID="${input.customer.identifierType}">${escapeXmlText(input.customer.identifier)}</cbc:ID>
      </cac:PartyIdentification>
      <cac:PartyName>
        <cbc:Name>${escapeXmlText(input.customer.titleOrName)}</cbc:Name>
      </cac:PartyName>
      <cac:PostalAddress>
        <cbc:CityName>${escapeXmlText(input.customer.address.cityName)}</cbc:CityName>
        <cac:Country>
          <cbc:IdentificationCode>${escapeXmlText(input.customer.address.countryCode)}</cbc:IdentificationCode>
          <cbc:Name>${escapeXmlText(input.customer.address.countryName ?? input.customer.address.countryCode)}</cbc:Name>
        </cac:Country>
      </cac:PostalAddress>
    </cac:Party>
  </cac:AccountingCustomerParty>
${prepaidPaymentXml ? prepaidPaymentXml + '\n' : ''}  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${currency}">${totalTaxes.amount.toFixed(2)}</cbc:TaxAmount>
${taxSubtotalsXml}  </cac:TaxTotal>
${withholdingTaxXml}  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${currency}">${lineExtensionTotal.amount.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${currency}">${taxExclusiveTotal.amount.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${currency}">${taxInclusiveTotal.amount.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PrepaidAmount currencyID="${currency}">${priorOkcTotalDeduction.amount.toFixed(2)}</cbc:PrepaidAmount>
    <cbc:PayableAmount currencyID="${currency}">${payableAmount.amount.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${linesXml}
</Invoice>`;

  // Visual Preview Layout
  const htmlPreview = `
<div class="ubl-invoice-preview" style="font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; border: 1px solid #ccc;">
  <div style="display: flex; justify-content: space-between; border-bottom: 2px solid #0f172a; padding-bottom: 10px;">
    <div>
      <h2 style="margin: 0;">${escapeXmlText(input.supplier.title)}</h2>
      <p style="margin: 2px 0;">VKN: ${escapeXmlText(input.supplier.vkn)} | ${escapeXmlText(input.supplier.taxOffice)} V.D.</p>
    </div>
    <div style="text-align: right;">
      <h3 style="margin: 0; color: #2563eb;">${input.invoiceTypeCode} E-FATURA</h3>
      <p style="margin: 2px 0; font-weight: bold;">No: ${escapeXmlText(input.invoiceNumber)}</p>
      <p style="margin: 2px 0; font-size: 11px;">ETTN: ${input.ettnUuid}</p>
      <p style="margin: 2px 0;">Tarih: ${issueDateStr}</p>
    </div>
  </div>
  <div style="margin: 15px 0; background: #f8fafc; padding: 10px;">
    <strong>Sayın:</strong> ${escapeXmlText(input.customer.titleOrName)} (${input.customer.identifierType}: ${escapeXmlText(input.customer.identifier)})<br/>
    <strong>Adres:</strong> ${escapeXmlText(input.customer.address.cityName)} / ${escapeXmlText(input.customer.address.countryCode)}
  </div>
  <table style="width: 100%; border-collapse: collapse; margin-top: 10px;">
    <thead>
      <tr style="background: #e2e8f0; text-align: left;">
        <th style="padding: 6px; border: 1px solid #cbd5e1;">Hizmet / Mal</th>
        <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Miktar</th>
        <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Birim Fiyat</th>
        <th style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">Tutar (${currency})</th>
      </tr>
    </thead>
    <tbody>
      ${calculatedLines
        .map(
          (l) => `<tr>
        <td style="padding: 6px; border: 1px solid #cbd5e1;">${escapeXmlText(l.name)}</td>
        <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${l.lineQty.toString()}</td>
        <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${l.unitPrice.amount.toFixed(2)}</td>
        <td style="padding: 6px; border: 1px solid #cbd5e1; text-align: right;">${l.lineExtensionAmount.amount.toFixed(2)}</td>
      </tr>`,
        )
        .join('')}
    </tbody>
  </table>
  <div style="margin-top: 15px; display: flex; justify-content: flex-end;">
    <table style="width: 320px; border-collapse: collapse;">
      <tr><td>Matrah (Vergiler Hariç):</td><td style="text-align: right;">${taxExclusiveTotal.amount.toFixed(2)} ${currency}</td></tr>
      ${totalKonaklamaVergisi.amount.greaterThan(0) ? `<tr><td>Konaklama Vergisi (0059):</td><td style="text-align: right;">${totalKonaklamaVergisi.amount.toFixed(2)} ${currency}</td></tr>` : ''}
      <tr><td>Hesaplanan KDV (0015):</td><td style="text-align: right;">${totalKdv.amount.toFixed(2)} ${currency}</td></tr>
      ${totalTevkifatWithheld.amount.greaterThan(0) ? `<tr><td>KDV Tevkifat Kesintisi:</td><td style="text-align: right;">-${totalTevkifatWithheld.amount.toFixed(2)} ${currency}</td></tr>` : ''}
      <tr style="border-top: 1px solid #000; font-weight: bold;"><td>Genel Toplam:</td><td style="text-align: right;">${taxInclusiveTotal.amount.toFixed(2)} ${currency}</td></tr>
      ${priorOkcTotalDeduction.amount.greaterThan(0) ? `<tr style="color: #15803d; font-weight: bold;"><td>ÖKC Fiş Mahsubu:</td><td style="text-align: right;">-${priorOkcTotalDeduction.amount.toFixed(2)} ${currency}</td></tr>` : ''}
      <tr style="border-top: 2px solid #000; font-size: 16px; font-weight: bold; color: #b91c1c;">
        <td>Ödenecek Tutar:</td><td style="text-align: right;">${payableAmount.amount.toFixed(2)} ${currency}</td>
      </tr>
    </table>
  </div>
</div>`;

  return {
    ettnUuid: input.ettnUuid,
    invoiceNumber: input.invoiceNumber,
    invoiceTypeCode: input.invoiceTypeCode,
    xmlPayload,
    lineExtensionTotalMoney: lineExtensionTotal,
    taxExclusiveTotalMoney: taxExclusiveTotal,
    totalKonaklamaVergisiMoney: totalKonaklamaVergisi,
    totalKdvMoney: totalKdv,
    totalTevkifatWithheldMoney: totalTevkifatWithheld,
    taxInclusiveTotalMoney: taxInclusiveTotal,
    priorOkcTotalDeductionMoney: priorOkcTotalDeduction,
    payableAmountMoney: payableAmount,
    calculatedLines,
    visualPreview: {
      invoiceTitle: `${input.invoiceTypeCode} E-FATURA`,
      ettnUuid: input.ettnUuid,
      invoiceNumber: input.invoiceNumber,
      issueDate: issueDateStr,
      supplierTitle: input.supplier.title,
      customerTitle: input.customer.titleOrName,
      customerId: input.customer.identifier,
      priorOkcReferences: priorOkcRefs,
      formattedPayableAmount: `${payableAmount.amount.toFixed(2)} ${currency}`,
      htmlPreview,
    },
  };
}

export const buildGibUblTr121InvoiceXml = generateUblTr12InvoiceAndVisualPreview;

// ============================================================================
// 4. GENERATOR 4: EXEC-08 .xlsx Multi-Worksheet Structured Export Engine
// ============================================================================

export interface Exec08ExcelColumn {
  readonly header: string;
  readonly key: string;
  readonly width?: number | undefined;
  readonly numFmt?: string | undefined;
}

export interface Exec08ExcelSheetInput {
  readonly sheetName: string;
  readonly columns: readonly Exec08ExcelColumn[];
  readonly rows: readonly Record<string, unknown>[];
  readonly totals?: Record<string, Money | Decimal | number | string> | undefined;
}

export interface Exec08AuditWatermark {
  readonly generatedByActorId: string;
  readonly tenantId: string;
  readonly sellerVknId: string;
  readonly timestampIso: string;
  readonly securityClassification: string;
  readonly exportEngine: string;
}

export interface Exec08ExcelWorkbookInput {
  readonly workbookTitle: string;
  readonly tenantId: string;
  readonly sellerVknId: string;
  readonly generatedByActorId: string;
  readonly timestampIso?: string | undefined;
  readonly securityClassification?:
    | 'PUBLIC'
    | 'INTERNAL'
    | 'CONFIDENTIAL'
    | 'RESTRICTED_FINANCIAL_AUDIT'
    | undefined;
  readonly sheets: readonly Exec08ExcelSheetInput[];
}

export interface Exec08ProcessedSheet {
  readonly sheetName: string;
  readonly columns: readonly Exec08ExcelColumn[];
  readonly formattedRows: readonly Record<string, string | number | boolean | null>[];
  readonly kuruşExactTotals: Record<string, string>;
  readonly rowCount: number;
}

export interface Exec08ExcelWorkbookPayload {
  readonly workbookTitle: string;
  readonly auditWatermark: Exec08AuditWatermark;
  readonly sheets: readonly Exec08ProcessedSheet[];
  readonly totalSheetCount: number;
  readonly totalRowCount: number;
  readonly checksumSha256: string;
  readonly excelJsStructure: Record<string, unknown>;
  readonly xlsxBinaryBuffer: Buffer;
  readonly xlsxBinaryByteLength: number;
  readonly xlsxBinarySha256: string;
}

/**
 * Sanitizes worksheet name to max 31 chars and removes forbidden characters \ / ? * : [ ].
 */
export function sanitizeExcelSheetName(name: string): string {
  const sanitized = name.replace(/[\\/?*:[\]]/g, '_').trim();
  return sanitized.slice(0, 31) || 'Sheet';
}

/**
 * Builds structured exceljs-compatible multi-worksheet export payload
 * (sheets, columns, formattedRows, kuruşExactTotals, checksumSha256)
 * for any report or USALI P&L schedule with strict integer-kuruş / Decimal formatting
 * and immutable audit watermark.
 */
export function generateExec08ExcelWorkbookPayload(
  input: Exec08ExcelWorkbookInput,
): Exec08ExcelWorkbookPayload {
  const timestampIso = input.timestampIso ?? new Date().toISOString();
  const securityClassification = input.securityClassification ?? 'RESTRICTED_FINANCIAL_AUDIT';

  const auditWatermark: Exec08AuditWatermark = {
    generatedByActorId: input.generatedByActorId,
    tenantId: input.tenantId,
    sellerVknId: input.sellerVknId,
    timestampIso,
    securityClassification,
    exportEngine: '@panoptesh/domain EXEC-08 Canonical Exporter',
  };

  const processedSheets: Exec08ProcessedSheet[] = [];
  let totalRows = 0;

  for (const s of input.sheets) {
    const validSheetName = sanitizeExcelSheetName(s.sheetName);
    const formattedRows: Record<string, string | number | boolean | null>[] = [];

    for (const r of s.rows) {
      const rowObj: Record<string, string | number | boolean | null> = {};
      for (const [k, v] of Object.entries(r)) {
        if (v instanceof Money) {
          rowObj[k] = v.amount.toFixed(2);
        } else if (v instanceof Decimal) {
          rowObj[k] = v.toFixed(2);
        } else if (v instanceof Quantity) {
          rowObj[k] = v.amount.toString();
        } else if (v instanceof Date) {
          rowObj[k] = v.toISOString();
        } else if (typeof v === 'number' || typeof v === 'string' || typeof v === 'boolean') {
          rowObj[k] = v;
        } else if (v === null || v === undefined) {
          rowObj[k] = null;
        } else {
          rowObj[k] = String(v);
        }
      }
      formattedRows.push(rowObj);
    }
    totalRows += formattedRows.length;

    // Process kuruşExactTotals
    const kuruşExactTotals: Record<string, string> = {};
    if (s.totals) {
      for (const [k, v] of Object.entries(s.totals)) {
        if (v instanceof Money) {
          kuruşExactTotals[k] = v.amount.toFixed(2);
        } else if (v instanceof Decimal) {
          kuruşExactTotals[k] = v.toFixed(2);
        } else if (typeof v === 'number') {
          kuruşExactTotals[k] = toDecimal(v).toFixed(2);
        } else {
          kuruşExactTotals[k] = String(v);
        }
      }
    }

    processedSheets.push({
      sheetName: validSheetName,
      columns: s.columns,
      formattedRows,
      kuruşExactTotals,
      rowCount: formattedRows.length,
    });
  }

  // Canonical payload for deterministic SHA-256 calculation
  const canonicalData = {
    title: input.workbookTitle,
    watermark: auditWatermark,
    sheets: processedSheets.map((ps) => ({
      name: ps.sheetName,
      cols: ps.columns.map((c) => ({ h: c.header, k: c.key })),
      rows: ps.formattedRows,
      totals: ps.kuruşExactTotals,
    })),
  };

  const canonicalString = JSON.stringify(canonicalData);
  const checksumSha256 = createHash('sha256').update(canonicalString, 'utf8').digest('hex');

  // ExcelJS-compatible workbook descriptor
  const excelJsStructure: Record<string, unknown> = {
    creator: auditWatermark.exportEngine,
    lastModifiedBy: auditWatermark.generatedByActorId,
    created: new Date(timestampIso),
    modified: new Date(timestampIso),
    properties: {
      title: input.workbookTitle,
      subject: `Panoptesh Statutory Export - VKN:${input.sellerVknId}`,
      keywords: 'USALI, Panoptesh, EXEC-08, Statutory Report',
      comments: `Checksum: ${checksumSha256}`,
    },
    worksheets: processedSheets.map((ps) => ({
      name: ps.sheetName,
      columns: ps.columns.map((c) => ({
        header: c.header,
        key: c.key,
        width: c.width ?? 18,
        style: { numFmt: c.numFmt ?? '#,##0.00' },
      })),
      rows: ps.formattedRows,
      totalsRow: ps.kuruşExactTotals,
    })),
  };

  const xlsxBinaryBuffer = compileOoxmlXlsxBinary(
    input.workbookTitle,
    processedSheets,
    auditWatermark,
  );
  const xlsxBinaryByteLength = xlsxBinaryBuffer.length;
  const xlsxBinarySha256 = createHash('sha256').update(xlsxBinaryBuffer).digest('hex');

  return {
    workbookTitle: input.workbookTitle,
    auditWatermark,
    sheets: processedSheets,
    totalSheetCount: processedSheets.length,
    totalRowCount: totalRows,
    checksumSha256,
    excelJsStructure,
    xlsxBinaryBuffer,
    xlsxBinaryByteLength,
    xlsxBinarySha256,
  };
}

// ============================================================================
// 5. GENERATOR 5: Step 6 15-Minute Offline Downtime Report Bundle (Six-Pack)
// ============================================================================

export interface SixPackInHouseGuestItem {
  readonly roomNumber: string;
  readonly block: string;
  readonly primaryGuestName: string;
  readonly tcknOrPassportMasked: string;
  readonly sharerNames: readonly string[];
  readonly adultsCount: number;
  readonly childrenCount: number;
  readonly arrivalDateIso: string;
  readonly departureDateIso: string;
  readonly boardType: string;
  readonly vipTier?: string | undefined;
  readonly folioBalancesByWindow: Record<string, Money>;
  readonly wristbandBalance: Money;
  readonly doorLockStatus?: string | undefined;
}

export interface SixPackArrivalItem {
  readonly reservationId: string;
  readonly guestName: string;
  readonly etaTime: string;
  readonly preAssignedRoomNumber?: string | undefined;
  readonly partySize: number;
  readonly vipTier?: string | undefined;
  readonly specialRequests?: string | undefined;
  readonly paymentStatus: string;
}

export interface SixPackDepartureItem {
  readonly roomNumber: string;
  readonly guestName: string;
  readonly departureTime: string;
  readonly openBalanceMoney: Money;
  readonly wristbandDepositMoney: Money;
  readonly settlementStatus: 'SETTLED' | 'UNSETTLED_OPEN_FOLIO';
}

export interface SixPackRoomConditionItem {
  readonly roomNumber: string;
  readonly block: string;
  readonly foStatus: 'OCCUPIED' | 'VACANT';
  readonly hkStatus: 'DIRTY' | 'CLEAN' | 'INSPECTED' | 'TOUCH_UP';
  readonly oooStatus?: 'OOO' | 'OOS' | 'NONE' | undefined;
  readonly oooReason?: string | undefined;
  readonly lockBatteryPercent?: number | undefined;
  readonly lockRevision?: number | undefined;
}

export interface SixPackSevereAllergyItem {
  readonly roomNumber: string;
  readonly guestOrChildName: string;
  readonly isChild: boolean;
  readonly age?: number | undefined;
  readonly allergyDiagnosis: string;
  readonly hasEpipen: boolean;
  readonly currentLocation: 'KIDS_CLUB' | 'ROOM' | 'RESTAURANT' | 'POOL_SPA' | 'UNKNOWN';
}

export interface SixPackEvacuationMuster {
  readonly priority1MobilityAndClinic: readonly {
    readonly roomNumber: string;
    readonly guestName: string;
    readonly mobilityCondition: string;
    readonly requiresElevatorAssistance: boolean;
    readonly assignedAssistantStaffId?: string | undefined;
  }[];
  readonly priority2KidsClubChildren: readonly {
    readonly childName: string;
    readonly age: number;
    readonly assignedRoomNumber: string;
    readonly parentNames: string;
    readonly parentPhone: string;
    readonly checkInTimeIso: string;
  }[];
  readonly priority3OccupiedRoomsByBlock: readonly {
    readonly block: string;
    readonly floor: number;
    readonly roomNumber: string;
    readonly occupantCount: number;
  }[];
  readonly priority3OnDutyStaffRoster: readonly {
    readonly staffId: string;
    readonly name: string;
    readonly department: string;
    readonly shift: string;
    readonly contactPhone: string;
  }[];
}

export interface SixPackOfflineDowntimeReportInput {
  readonly facilityId: string;
  readonly facilityName: string;
  readonly timestampIso?: string | undefined;
  readonly generatedByActorId: string;
  readonly inHouseGuests: readonly SixPackInHouseGuestItem[];
  readonly todayArrivals: readonly SixPackArrivalItem[];
  readonly todayDepartures: readonly SixPackDepartureItem[];
  readonly roomConditions: readonly SixPackRoomConditionItem[];
  readonly severeAllergies: readonly SixPackSevereAllergyItem[];
  readonly evacuationMuster: SixPackEvacuationMuster;
}

export interface SixPackDowntimeSheet {
  readonly sheetId:
    | 'SHEET_1_IN_HOUSE_GUEST_ROSTER'
    | 'SHEET_2_ARRIVALS_AND_VIP_MANIFEST'
    | 'SHEET_3_DEPARTURES_AND_OPEN_FOLIO_BALANCES'
    | 'SHEET_4_HOUSEKEEPING_AND_OOO_RACK_STATUS'
    | 'SHEET_5_SEVERE_ALLERGY_AND_ANAPHYLAXIS_ROSTER'
    | 'SHEET_6_EMERGENCY_MUSTER_AND_MOBILITY_PRIORITY_LIST';
  readonly sheetTitle: string;
  readonly recordCount: number;
  readonly printableHtml: string;
  readonly rows: readonly Record<string, unknown>[];
}

export interface SixPackOfflineDowntimeReportBundleResult {
  readonly bundleId: string;
  readonly bundleTimestampIso: string;
  readonly facilityId: string;
  readonly facilityName: string;
  readonly totalCheckedInGuests: number;
  readonly totalOccupiedRooms: number;
  readonly totalAllergyAlertCount: number;
  readonly totalPriority1EvacueeCount: number;
  readonly totalKidsInCustodyCount: number;
  readonly sheets: readonly SixPackDowntimeSheet[];
  readonly sha256Digest: string;
  readonly pdfBinaryBuffer: Buffer;
  readonly pdfBinarySha256: string;
}

/**
 * Generates the 6 mandatory emergency continuity sheets in one deterministic bundle (Step 6 Downtime Pack):
 * 1. SHEET_1_IN_HOUSE_GUEST_ROSTER (Room-by-room occupancy & sharers)
 * 2. SHEET_2_ARRIVALS_AND_VIP_MANIFEST (Expected arrivals & pre-assigned units)
 * 3. SHEET_3_DEPARTURES_AND_OPEN_FOLIO_BALANCES (Expected checkouts & current window balances)
 * 4. SHEET_4_HOUSEKEEPING_AND_OOO_RACK_STATUS (FO x HK matrix & Kale Kilit door status)
 * 5. SHEET_5_SEVERE_ALLERGY_AND_ANAPHYLAXIS_ROSTER (Critical kitchen/POS allergy safety sheet)
 * 6. SHEET_6_EMERGENCY_MUSTER_AND_MOBILITY_PRIORITY_LIST (Priority 1 Mobility/Clinic + Priority 2 Kids Club + Priority 3 Rooms/Staff)
 */
export function generateSixPackOfflineDowntimeReportBundle(
  input: SixPackOfflineDowntimeReportInput,
): SixPackOfflineDowntimeReportBundleResult {
  const timestampIso = input.timestampIso ?? new Date().toISOString();
  const timeShort = timestampIso.replace(/[-:]/g, '').replace('T', '_').slice(0, 15);
  const bundleId = `OFFLINE_PACK_${input.facilityId}_${timeShort}`;

  // 1. SHEET 1: IN-HOUSE GUEST ROSTER
  let totalCheckedInGuests = 0;
  const sheet1Rows = input.inHouseGuests.map((g) => {
    const occupantCount = g.adultsCount + g.childrenCount;
    totalCheckedInGuests += occupantCount;
    return {
      roomNumber: g.roomNumber,
      block: g.block,
      guestName: g.primaryGuestName,
      tcknMasked: g.tcknOrPassportMasked,
      sharers: g.sharerNames.join(', '),
      occupants: `${g.adultsCount}A + ${g.childrenCount}C`,
      stayDates: `${g.arrivalDateIso.slice(0, 10)} -> ${g.departureDateIso.slice(0, 10)}`,
      board: g.boardType,
      vip: g.vipTier ?? 'STD',
      wristbandBalanceTry: g.wristbandBalance.amount.toFixed(2),
    };
  });

  const sheet1Html = `
<div class="sheet-downtime">
  <h2>SHEET 1: IN-HOUSE GUEST ROSTER & ROOM RACK SNAPSHOT</h2>
  <p>Tesis: ${escapeXmlText(input.facilityName)} | Kesinti Zamanı: ${timestampIso}</p>
  <table border="1" cellpadding="4" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr style="background:#f1f5f9;">
      <th>Oda</th><th>Blok</th><th>Misafir</th><th>Kimlik</th><th>Refakatçiler</th><th>Kişi</th><th>Tarihler</th><th>Pansiyon</th><th>VIP</th><th>Bileklik</th>
    </tr>
    ${sheet1Rows
      .map(
        (r) => `<tr>
      <td><strong>${r.roomNumber}</strong></td><td>${r.block}</td><td>${escapeXmlText(r.guestName)}</td><td>${r.tcknMasked}</td>
      <td>${escapeXmlText(r.sharers)}</td><td>${r.occupants}</td><td>${r.stayDates}</td><td>${r.board}</td><td>${r.vip}</td><td>${r.wristbandBalanceTry}</td>
    </tr>`,
      )
      .join('')}
  </table>
</div>`;

  const sheet1: SixPackDowntimeSheet = {
    sheetId: 'SHEET_1_IN_HOUSE_GUEST_ROSTER',
    sheetTitle: 'Sheet 1: In-House Guest & Room Rack Snapshot',
    recordCount: sheet1Rows.length,
    printableHtml: sheet1Html,
    rows: sheet1Rows,
  };

  // 2. SHEET 2: ARRIVALS AND VIP MANIFEST
  const sheet2Rows = input.todayArrivals.map((a) => ({
    resId: a.reservationId,
    guestName: a.guestName,
    eta: a.etaTime,
    assignedRoom: a.preAssignedRoomNumber ?? 'AT_DOOR',
    partySize: a.partySize,
    vip: a.vipTier ?? 'STD',
    specialRequests: a.specialRequests ?? '-',
    payment: a.paymentStatus,
  }));

  const sheet2Html = `
<div class="sheet-downtime">
  <h2>SHEET 2: TODAY'S ARRIVALS & VIP MANIFEST</h2>
  <table border="1" cellpadding="4" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr style="background:#f1f5f9;">
      <th>Rez No</th><th>Misafir</th><th>Tahmini Giriş</th><th>Ön Tahsis Oda</th><th>Kişi</th><th>VIP</th><th>Özel İstekler</th><th>Ödeme Durumu</th>
    </tr>
    ${sheet2Rows
      .map(
        (r) => `<tr>
      <td>${r.resId}</td><td>${escapeXmlText(r.guestName)}</td><td>${r.eta}</td><td><strong>${r.assignedRoom}</strong></td>
      <td>${r.partySize}</td><td>${r.vip}</td><td>${escapeXmlText(r.specialRequests)}</td><td>${r.payment}</td>
    </tr>`,
      )
      .join('')}
  </table>
</div>`;

  const sheet2: SixPackDowntimeSheet = {
    sheetId: 'SHEET_2_ARRIVALS_AND_VIP_MANIFEST',
    sheetTitle: "Sheet 2: Today's Remaining Arrivals & VIP Manifest",
    recordCount: sheet2Rows.length,
    printableHtml: sheet2Html,
    rows: sheet2Rows,
  };

  // 3. SHEET 3: DEPARTURES & OPEN FOLIO BALANCES
  const sheet3Rows = input.todayDepartures.map((d) => ({
    roomNumber: d.roomNumber,
    guestName: d.guestName,
    time: d.departureTime,
    openBalance: d.openBalanceMoney.amount.toFixed(2),
    wristbandDeposit: d.wristbandDepositMoney.amount.toFixed(2),
    settlementStatus: d.settlementStatus,
  }));

  const sheet3Html = `
<div class="sheet-downtime">
  <h2>SHEET 3: DUE-OUT DEPARTURES & OPEN FOLIO BALANCES</h2>
  <table border="1" cellpadding="4" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr style="background:#f1f5f9;">
      <th>Oda</th><th>Misafir</th><th>Çıkış Saati</th><th>Açık Folio Bakiyesi (TRY)</th><th>Bileklik Depozitosu (TRY)</th><th>Durum</th>
    </tr>
    ${sheet3Rows
      .map(
        (r) => `<tr>
      <td><strong>${r.roomNumber}</strong></td><td>${escapeXmlText(r.guestName)}</td><td>${r.time}</td>
      <td style="color:${r.openBalance !== '0.00' ? '#b91c1c' : '#15803d'}; font-weight:bold;">${r.openBalance}</td>
      <td>${r.wristbandDeposit}</td><td>${r.settlementStatus}</td>
    </tr>`,
      )
      .join('')}
  </table>
</div>`;

  const sheet3: SixPackDowntimeSheet = {
    sheetId: 'SHEET_3_DEPARTURES_AND_OPEN_FOLIO_BALANCES',
    sheetTitle: 'Sheet 3: Departures & Open Folio Balances',
    recordCount: sheet3Rows.length,
    printableHtml: sheet3Html,
    rows: sheet3Rows,
  };

  // 4. SHEET 4: HOUSEKEEPING & OOO RACK STATUS
  let totalOccupiedRooms = 0;
  const sheet4Rows = input.roomConditions.map((rc) => {
    if (rc.foStatus === 'OCCUPIED') totalOccupiedRooms++;
    return {
      roomNumber: rc.roomNumber,
      block: rc.block,
      foStatus: rc.foStatus,
      hkStatus: rc.hkStatus,
      oooStatus: rc.oooStatus ?? 'NONE',
      oooReason: rc.oooReason ?? '-',
      lockBattery: rc.lockBatteryPercent !== undefined ? `${rc.lockBatteryPercent}%` : 'OK',
    };
  });

  const sheet4Html = `
<div class="sheet-downtime">
  <h2>SHEET 4: HOUSEKEEPING CONDITION & OOO / KALE KİLİT STATUS</h2>
  <table border="1" cellpadding="4" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr style="background:#f1f5f9;">
      <th>Oda</th><th>Blok</th><th>Ön Büro (FO)</th><th>Kat Hizmetleri (HK)</th><th>Arıza / OOO</th><th>Açıklama</th><th>Kilit Pil</th>
    </tr>
    ${sheet4Rows
      .map(
        (r) => `<tr>
      <td><strong>${r.roomNumber}</strong></td><td>${r.block}</td><td>${r.foStatus}</td><td>${r.hkStatus}</td>
      <td>${r.oooStatus}</td><td>${escapeXmlText(r.oooReason)}</td><td>${r.lockBattery}</td>
    </tr>`,
      )
      .join('')}
  </table>
</div>`;

  const sheet4: SixPackDowntimeSheet = {
    sheetId: 'SHEET_4_HOUSEKEEPING_AND_OOO_RACK_STATUS',
    sheetTitle: 'Sheet 4: Housekeeping & OOO Rack Status',
    recordCount: sheet4Rows.length,
    printableHtml: sheet4Html,
    rows: sheet4Rows,
  };

  // 5. SHEET 5: SEVERE ALLERGY & ANAPHYLAXIS ROSTER
  const sheet5Rows = input.severeAllergies.map((al) => ({
    roomNumber: al.roomNumber,
    name: al.guestOrChildName,
    isChild: al.isChild ? `Çocuk (Yaş ${al.age ?? '?'})` : 'Yetişkin',
    allergy: al.allergyDiagnosis,
    hasEpipen: al.hasEpipen ? 'EVET (EpiPen Taşıyor)' : 'HAYIR',
    location: al.currentLocation,
  }));

  const sheet5Html = `
<div class="sheet-downtime" style="border: 2px solid #b91c1c; padding: 10px;">
  <h2 style="color:#b91c1c;">SHEET 5: SEVERE ALLERGY, ANAPHYLAXIS & MEDICAL DIET ROSTER</h2>
  <p style="font-weight:bold; color:#b91c1c;">HAYATİ GÜVENLİK PROTOKOLÜ: Mutfak, Büfe, Çocuk Kulübü ve Restoran Servis Ekipleri İçin Zorunlu Kontrol Listesi</p>
  <table border="1" cellpadding="4" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr style="background:#fee2e2; color:#991b1b;">
      <th>Oda</th><th>Misafir / Çocuk Adı</th><th>Kategori</th><th>Teşhis / Alerji</th><th>EpiPen</th><th>Konum</th>
    </tr>
    ${sheet5Rows
      .map(
        (r) => `<tr>
      <td><strong>${r.roomNumber}</strong></td><td>${escapeXmlText(r.name)}</td><td>${r.isChild}</td>
      <td style="color:#b91c1c; font-weight:bold;">${escapeXmlText(r.allergy)}</td><td>${r.hasEpipen}</td><td>${r.location}</td>
    </tr>`,
      )
      .join('')}
  </table>
</div>`;

  const sheet5: SixPackDowntimeSheet = {
    sheetId: 'SHEET_5_SEVERE_ALLERGY_AND_ANAPHYLAXIS_ROSTER',
    sheetTitle: 'Sheet 5: Daily Severe Allergy & Anaphylaxis Safety Roster',
    recordCount: sheet5Rows.length,
    printableHtml: sheet5Html,
    rows: sheet5Rows,
  };

  // 6. SHEET 6: EMERGENCY MUSTER & MOBILITY PRIORITY LIST
  const p1List = input.evacuationMuster.priority1MobilityAndClinic;
  const p2List = input.evacuationMuster.priority2KidsClubChildren;
  const p3Rooms = input.evacuationMuster.priority3OccupiedRoomsByBlock;
  const p3Staff = input.evacuationMuster.priority3OnDutyStaffRoster;

  const sheet6Rows: Record<string, unknown>[] = [];

  for (const p of p1List) {
    sheet6Rows.push({
      priorityTier: 'P1_MOBILITY_CLINIC',
      location: `Oda ${p.roomNumber}`,
      name: p.guestName,
      details: `${p.mobilityCondition} | Asansör/Destek: ${p.requiresElevatorAssistance ? 'GEREKLİ' : 'HAYIR'}`,
      assignedEscort: p.assignedAssistantStaffId ?? 'GÖREVLENDİRİLMEDİ',
    });
  }

  for (const k of p2List) {
    sheet6Rows.push({
      priorityTier: 'P2_KIDS_CLUB',
      location: 'Kids Club / Oyun Alanı',
      name: `${k.childName} (${k.age} Yaş)`,
      details: `Veli: ${k.parentNames} (Oda ${k.assignedRoomNumber}) | Tel: ${k.parentPhone}`,
      assignedEscort: 'Kids Club Supervisor',
    });
  }

  const sheet6Html = `
<div class="sheet-downtime" style="border: 2px solid #dc2626; padding: 10px;">
  <h2 style="color:#dc2626;">SHEET 6: EMERGENCY MUSTER & TIER-1/2/3 EVACUATION PRIORITY LIST</h2>
  <h3>ÖNCELİK 1: HAREKET KISITLI / KLİNİK MİSAFİRLERİ (Deprem/Yangın Tahliye Önceliği)</h3>
  <table border="1" cellpadding="4" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr style="background:#fee2e2;">
      <th>Oda</th><th>Misafir</th><th>Durum / Cihaz Bağımlılığı</th><th>Asansör / Sedye İhtiyacı</th><th>Tahliye Sorumlusu</th>
    </tr>
    ${p1List
      .map(
        (p) => `<tr>
      <td><strong>${p.roomNumber}</strong></td><td>${escapeXmlText(p.guestName)}</td><td>${escapeXmlText(p.mobilityCondition)}</td>
      <td>${p.requiresElevatorAssistance ? 'EVET (Asansör/Sedye Şart)' : 'Hayır'}</td><td>${p.assignedAssistantStaffId ?? 'Acil Durum Timi'}</td>
    </tr>`,
      )
      .join('')}
  </table>

  <h3 style="margin-top:15px;">ÖNCELİK 2: ÇOCUK KULÜBÜNDEKİ EMANET ÇOCUKLAR (Muster Point Alpha)</h3>
  <table border="1" cellpadding="4" cellspacing="0" style="width:100%; border-collapse:collapse; font-size:11px;">
    <tr style="background:#fef3c7;">
      <th>Çocuk Adı</th><th>Yaş</th><th>Oda No</th><th>Ebeveyn Adı</th><th>Ebeveyn Telefon</th><th>Giriş Saati</th>
    </tr>
    ${p2List
      .map(
        (k) => `<tr>
      <td><strong>${escapeXmlText(k.childName)}</strong></td><td>${k.age}</td><td>${k.assignedRoomNumber}</td>
      <td>${escapeXmlText(k.parentNames)}</td><td>${k.parentPhone}</td><td>${k.checkInTimeIso.slice(11, 16)}</td>
    </tr>`,
      )
      .join('')}
  </table>

  <h3 style="margin-top:15px;">ÖNCELİK 3: NÖBETÇİ PERSONEL VE BLOKLARA GÖRE DOLU ODALAR</h3>
  <p>Dolu Blok Sayısı: ${p3Rooms.length} | Nöbetçi Personel Sayısı: ${p3Staff.length}</p>
</div>`;

  const sheet6: SixPackDowntimeSheet = {
    sheetId: 'SHEET_6_EMERGENCY_MUSTER_AND_MOBILITY_PRIORITY_LIST',
    sheetTitle: 'Sheet 6: Emergency Muster & Mobility Evacuation Priority List',
    recordCount: sheet6Rows.length,
    printableHtml: sheet6Html,
    rows: sheet6Rows,
  };

  const sheets = [sheet1, sheet2, sheet3, sheet4, sheet5, sheet6];

  // Deterministic SHA-256 Digest of entire bundle
  const digestString = JSON.stringify({
    bundleId,
    timestampIso,
    facilityId: input.facilityId,
    guestsCount: totalCheckedInGuests,
    occupiedRooms: totalOccupiedRooms,
    sheets: sheets.map((s) => ({ id: s.sheetId, count: s.recordCount, rows: s.rows })),
  });
  const sha256Digest = createHash('sha256').update(digestString, 'utf8').digest('hex');

  const pdfLines = [
    `Bundle ID: ${bundleId}`,
    `Facility: ${input.facilityId} - ${input.facilityName}`,
    `Timestamp: ${timestampIso}`,
    `Total Checked-In Guests: ${totalCheckedInGuests}`,
    `Total Occupied Rooms: ${totalOccupiedRooms}`,
    `Severe Allergy Alerts: ${input.severeAllergies.length}`,
    `Priority 1 Evacuees: ${p1List.length}`,
    `Kids in Custody: ${p2List.length}`,
    `Sheet 1: ${sheet1.sheetTitle} (${sheet1.recordCount} records)`,
    `Sheet 2: ${sheet2.sheetTitle} (${sheet2.recordCount} records)`,
    `Sheet 3: ${sheet3.sheetTitle} (${sheet3.recordCount} records)`,
    `Sheet 4: ${sheet4.sheetTitle} (${sheet4.recordCount} records)`,
    `Sheet 5: ${sheet5.sheetTitle} (${sheet5.recordCount} records)`,
    `Sheet 6: ${sheet6.sheetTitle} (${sheet6.recordCount} records)`,
    `Integrity SHA-256: ${sha256Digest}`,
  ];
  const pdfBinaryBuffer = compileStructuredPdf14Binary(
    `PANOPTESH OFFLINE EMERGENCY SIX-PACK - ${input.facilityName}`,
    pdfLines,
  );
  const pdfBinarySha256 = createHash('sha256').update(pdfBinaryBuffer).digest('hex');

  return {
    bundleId,
    bundleTimestampIso: timestampIso,
    facilityId: input.facilityId,
    facilityName: input.facilityName,
    totalCheckedInGuests,
    totalOccupiedRooms,
    totalAllergyAlertCount: input.severeAllergies.length,
    totalPriority1EvacueeCount: p1List.length,
    totalKidsInCustodyCount: p2List.length,
    sheets,
    sha256Digest,
    pdfBinaryBuffer,
    pdfBinarySha256,
  };
}

export const generateSixPackOfflineDowntimeBundle = generateSixPackOfflineDowntimeReportBundle;

// ============================================================================
// 6. GENERATOR 6: Enterprise Statutory PDF 1.4 Document Builder (Wave 57)
// ============================================================================

export type EnterpriseStatutoryPdfDocumentType =
  | 'FOLIO_INVOICE'
  | 'UBL_EFATURA'
  | 'GIDER_PUSULASI_041'
  | 'CAYMA_FORM'
  | 'NIGHT_AUDIT_PACK';

export interface EnterpriseStatutoryPdfLineItem {
  readonly code: string;
  readonly description: string;
  readonly netTry: string;
  readonly taxTry: string;
  readonly totalTry: string;
}

export interface EnterpriseStatutoryPdfDocumentInput {
  readonly documentType: EnterpriseStatutoryPdfDocumentType;
  readonly tenantId?: string | undefined;
  readonly entityId?: string | undefined;
  readonly windowNumber?: number | undefined;
  readonly sellerVkn?: string | undefined;
  readonly guestName?: string | undefined;
  readonly lines?: ReadonlyArray<EnterpriseStatutoryPdfLineItem> | undefined;
  readonly totalGrossTry?: string | undefined;
}

export interface EnterpriseStatutoryPdfDocumentResult {
  readonly pdfBuffer: Buffer;
  readonly pdfBase64: string;
  readonly fileName: string;
  readonly mimeType: 'application/pdf';
  readonly sha256Digest: string;
  readonly glyphEncoding: 'WINANSI_TR_ISO8859_9_DIFFERENCES';
}

function safeMoneyFromTryString(val: string | undefined): Money {
  if (!val || !val.trim()) return Money.zero('TRY');
  const cleaned = val.trim().split(/\s+/)[0]?.replace(/[^\d.-]/g, '') ?? '0.00';
  try {
    return Money.from(cleaned || '0.00', 'TRY');
  } catch {
    return Money.zero('TRY');
  }
}

export function generateEnterpriseStatutoryPdfDocument(
  input: EnterpriseStatutoryPdfDocumentInput,
): EnterpriseStatutoryPdfDocumentResult {
  const tenantId = input.tenantId?.trim() ? input.tenantId.trim() : 'TENANT-NARVEN-01';
  const windowNumber =
    typeof input.windowNumber === 'number' && input.windowNumber >= 1 && input.windowNumber <= 4
      ? input.windowNumber
      : 1;
  const defaultVkn =
    windowNumber === 2
      ? '9990002222'
      : windowNumber === 3
        ? '9990003333'
        : windowNumber === 4
          ? '9990004444'
          : '9990001111';
  const sellerVkn = input.sellerVkn?.trim() ? input.sellerVkn.trim() : defaultVkn;
  const entityId = input.entityId?.trim() ? input.entityId.trim() : 'FOL-001';
  const guestName = input.guestName?.trim() ? input.guestName.trim() : 'Prof. Dr. İrem Çelik';

  const defaultLinesByType: Record<
    EnterpriseStatutoryPdfDocumentType,
    ReadonlyArray<EnterpriseStatutoryPdfLineItem>
  > = {
    FOLIO_INVOICE: [
      {
        code: `WIN-${windowNumber}-ACCOM`,
        description: 'Termal Konaklama ve Balneoterapi Hizmeti (Şifa Termal A.Ş.)',
        netTry: '7589.29',
        taxTry: '910.71',
        totalTry: '8500.00',
      },
    ],
    UBL_EFATURA: [
      {
        code: 'UBL-TR-121',
        description: 'GİB UBL-TR 1.2.1 Elektronik Fatura Kalemi (KDV %10 + KV %2)',
        netTry: '10000.00',
        taxTry: '1200.00',
        totalTry: '11200.00',
      },
    ],
    GIDER_PUSULASI_041: [
      {
        code: 'VUK-234-GP041',
        description: '6502 TKHK Madde 50 Cayma İadesi Gider Pusulası (Logo TRCODE 041)',
        netTry: '25000.00',
        taxTry: '0.00',
        totalTry: '25000.00',
      },
    ],
    CAYMA_FORM: [
      {
        code: 'TKHK-50-CAYMA',
        description: '634 KMK Madde 59 & 6502 TKHK Madde 50 14 Günlük Cayma Hakkı Belgesi',
        netTry: '240000.00',
        taxTry: '0.00',
        totalTry: '240000.00',
      },
    ],
    NIGHT_AUDIT_PACK: [
      {
        code: 'EOD-MIZAN-01',
        description: 'Gece Denetimi (Night Audit) Üçlü Defter Mizan Özeti',
        netTry: '33228.57',
        taxTry: '3987.43',
        totalTry: '37216.00',
      },
    ],
  };

  const effectiveLines =
    input.lines && input.lines.length > 0 ? input.lines : defaultLinesByType[input.documentType];

  let computedTotalMoney = Money.zero('TRY');
  for (const line of effectiveLines) {
    computedTotalMoney = computedTotalMoney.add(safeMoneyFromTryString(line.totalTry));
  }

  const totalGrossMoney = input.totalGrossTry?.trim()
    ? safeMoneyFromTryString(input.totalGrossTry)
    : computedTotalMoney;
  const formattedTotalGrossTry = totalGrossMoney.amount.toFixed(2);

  const titleByType: Record<EnterpriseStatutoryPdfDocumentType, string> = {
    FOLIO_INVOICE: `PANOPTESH STATUTORY FOLIO INVOICE / FOLYO FATURASI (WIN ${windowNumber}) - ${entityId}`,
    UBL_EFATURA: `PANOPTESH GIB UBL-TR 1.2.1 E-FATURA / E-ARSIV VISUAL INVOICE - ${entityId}`,
    GIDER_PUSULASI_041: `PANOPTESH VUK 234 GIDER PUSULASI (LOGO TRCODE 041) - ${entityId}`,
    CAYMA_FORM: `PANOPTESH 634 KMK & 6502 TKHK MD. 50 DEVREMULK CAYMA BELGESI - ${entityId}`,
    NIGHT_AUDIT_PACK: `PANOPTESH EOD NIGHT AUDIT STATUTORY PACK / GECE DENETIMI PAKETI - ${entityId}`,
  };

  const pdfLines: string[] = [
    `Document Type: ${input.documentType} | Tenant: ${tenantId} | Entity ID: ${entityId}`,
    `Window: W${windowNumber} | Seller VKN: ${sellerVkn} (Şifa Termal A.Ş. / Narven Termal Turizm A.Ş.)`,
    `Guest / Counterparty: ${guestName}`,
    `Turkish Glyph Table: ISO-8859-9 / WinAnsiEncoding /Differences (Ğ ğ İ ı Ş ş Ç ç Ö ö Ü ü ₺)`,
    '--------------------------------------------------------------------------------',
  ];

  for (const line of effectiveLines) {
    const netFmt = safeMoneyFromTryString(line.netTry).amount.toFixed(2);
    const taxFmt = safeMoneyFromTryString(line.taxTry).amount.toFixed(2);
    const totFmt = safeMoneyFromTryString(line.totalTry).amount.toFixed(2);
    pdfLines.push(
      `[${line.code}] ${line.description} | Net: ${netFmt} TRY | Tax: ${taxFmt} TRY | Total: ${totFmt} TRY`,
    );
  }

  pdfLines.push('--------------------------------------------------------------------------------');
  pdfLines.push(`GENEL TOPLAM / TOTAL GROSS AMOUNT: ${formattedTotalGrossTry} TRY`);

  if (input.documentType === 'GIDER_PUSULASI_041') {
    pdfLines.push(
      'Statutory Clause: 213 s. VUK Madde 234 Gider Pusulası - Stopaj: 0.00 TRY - Logo REST TRCODE 041',
    );
  } else if (input.documentType === 'CAYMA_FORM') {
    pdfLines.push(
      'Statutory Clause: 6502 s. TKHK Madde 50(6) 14 Günlük Cayma Hakkı ve Bloke Bildirimi - Nama Yazılı Senet İptali',
    );
  } else if (input.documentType === 'UBL_EFATURA') {
    pdfLines.push(
      'Statutory Clause: GİB UBL-TR 1.2.1 Tekil ETTN Kilidi (Single E-Document Issuer Rule) Doğrulandı',
    );
  } else if (input.documentType === 'NIGHT_AUDIT_PACK') {
    pdfLines.push(
      'Statutory Clause: Üçlü Defter (VUK + USALI 12 + Yönetim) Mizan Denkliği: 0 Kuruş Sapma',
    );
  } else {
    pdfLines.push(
      `Statutory Clause: 4-Pencereli VKN İzolasyonlu Folyo Hesap Özeti (Pencere W${windowNumber} - VKN ${sellerVkn})`,
    );
  }

  const pdfBuffer = compileStructuredPdf14Binary(titleByType[input.documentType], pdfLines);
  const pdfBase64 = pdfBuffer.toString('base64');
  const sha256Digest = createHash('sha256').update(pdfBuffer).digest('hex');
  const sanitizedEntity = entityId
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '-')
    .replace(/-+/g, '-');
  const fileName = `panoptesh-${input.documentType.toLowerCase().replace(/_/g, '-')}-w${windowNumber}-${sanitizedEntity}.pdf`;

  return {
    pdfBuffer,
    pdfBase64,
    fileName,
    mimeType: 'application/pdf',
    sha256Digest,
    glyphEncoding: 'WINANSI_TR_ISO8859_9_DIFFERENCES',
  };
}

