/**
 * खबरीदास की कलम (साप्ताहिक समाचार पत्र)
 * प्रिंट-रेडी उच्च गुणवत्ता PDF-1.4 एवं JPG निर्यात इंजन (शून्य बाहरी निर्भरता)
 *
 * प्रत्येक पृष्ठ को <canvas> से उच्च DPI JPEG (/Filter /DCTDecode) के रूप में
 * वास्तविक PDF-1.4 बाइनरी संरचना में एम्बेड करता है, ताकि देवनागरी फॉन्ट,
 * खबरीदास लोगो, दैनिक भास्कर मार्जिन और एकल पंक्ति फुटर 100% सटीक प्रिंट हों।
 */

export interface PdfJpegPage {
  jpegBytes: Uint8Array;
  widthPx: number;
  heightPx: number;
  pageWidthPt?: number;
  pageHeightPt?: number;
}

const DEFAULT_PAGE_WIDTH_PT = 932.6; // 32.9 सेमी (ब्रॉडशीट मानक)
const DEFAULT_PAGE_HEIGHT_PT = 1474.0; // 52.0 सेमी (ब्रॉडशीट मानक)

function asciiBytes(str: string): Uint8Array {
  const out = new Uint8Array(str.length);
  for (let i = 0; i < str.length; i++) {
    out[i] = str.charCodeAt(i) & 0xff;
  }
  return out;
}

function concatBytes(chunks: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const c of chunks) total += c.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}

function pad10(num: number): string {
  return String(num).padStart(10, '0');
}

export async function dataUrlToUint8Array(dataUrl: string): Promise<Uint8Array> {
  const commaIdx = dataUrl.indexOf(',');
  const base64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * उच्च गुणवत्ता JPEG पृष्ठों की सूची से एक बहु-पृष्ठीय PDF-1.4 Blob निर्मित करता है।
 */
export function buildPrintPdfBlobFromJpegs(
  pages: PdfJpegPage[],
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
  }
): Blob {
  if (!pages.length) {
    throw new Error('PDF निर्यात हेतु कम से कम एक पृष्ठ आवश्यक है।');
  }

  const objects: Uint8Array[] = [];
  const pushObj = (parts: Uint8Array[]): number => {
    const id = objects.length + 1;
    const body = concatBytes([
      asciiBytes(`${id} 0 obj\n`),
      ...parts,
      asciiBytes('\nendobj\n'),
    ]);
    objects.push(body);
    return id;
  };

  // Reserve slots 1 (Catalog), 2 (Pages), 3 (Info)
  objects.push(new Uint8Array(0));
  objects.push(new Uint8Array(0));
  objects.push(new Uint8Array(0));

  const pageObjIds: number[] = [];

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    const wPt = p.pageWidthPt || DEFAULT_PAGE_WIDTH_PT;
    const hPt = p.pageHeightPt || DEFAULT_PAGE_HEIGHT_PT;
    const imgName = `/Im${i + 1}`;

    // Image XObject (DCTDecode JPEG stream)
    const imgObjId = pushObj([
      asciiBytes(
        `<< /Type /XObject /Subtype /Image /Width ${p.widthPx} /Height ${p.heightPx} ` +
          `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpegBytes.length} >>\nstream\n`
      ),
      p.jpegBytes,
      asciiBytes('\nendstream'),
    ]);

    // Page content stream: scale image to exact full broadsheet MediaBox
    const contentStr = `q\n${wPt.toFixed(2)} 0 0 ${hPt.toFixed(2)} 0 0 cm\n${imgName} Do\nQ\n`;
    const contentBytes = asciiBytes(contentStr);
    const contentObjId = pushObj([
      asciiBytes(`<< /Length ${contentBytes.length} >>\nstream\n`),
      contentBytes,
      asciiBytes('\nendstream'),
    ]);

    // Page object with MediaBox, BleedBox, TrimBox
    const trimMarginX = 18;
    const trimMarginY = 18;
    const pageObjId = pushObj([
      asciiBytes(
        `<< /Type /Page /Parent 2 0 R ` +
          `/MediaBox [0 0 ${wPt.toFixed(2)} ${hPt.toFixed(2)}] ` +
          `/BleedBox [0 0 ${wPt.toFixed(2)} ${hPt.toFixed(2)}] ` +
          `/TrimBox [${trimMarginX} ${trimMarginY} ${(wPt - trimMarginX).toFixed(2)} ${(hPt - trimMarginY).toFixed(2)}] ` +
          `/Resources << /XObject << ${imgName} ${imgObjId} 0 R >> >> ` +
          `/Contents ${contentObjId} 0 R >>`
      ),
    ]);
    pageObjIds.push(pageObjId);
  }

  // Sanitize PDF string (ASCII safe fallback for metadata dictionary)
  const safeAscii = (s: string) => s.replace(/[^\x20-\x7E]/g, '').replace(/[()\\]/g, '') || 'Khabridas Ki Kalam';
  const titleAscii = safeAscii(metadata?.title || 'Khabridas Ki Kalam Weekly Print Edition');
  const authorAscii = safeAscii(metadata?.author || 'Khabridas Ki Kalam');
  const nowPdf = `D:${new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14)}Z`;

  objects[0] = asciiBytes(`1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n`);
  objects[1] = asciiBytes(
    `2 0 obj\n<< /Type /Pages /Kids [${pageObjIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageObjIds.length} >>\nendobj\n`
  );
  objects[2] = asciiBytes(
    `3 0 obj\n<< /Title (${titleAscii}) /Author (${authorAscii}) /Creator (Khabridas Ki Kalam Print Studio) /CreationDate (${nowPdf}) >>\nendobj\n`
  );

  // Header with binary marker bytes
  const header = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34, 0x0a, 0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]);
  const offsets: number[] = [];
  let cursor = header.length;
  for (const obj of objects) {
    offsets.push(cursor);
    cursor += obj.length;
  }

  const xrefStart = cursor;
  const xrefLines = [`xref`, `0 ${objects.length + 1}`, `0000000000 65535 f `];
  for (const off of offsets) {
    xrefLines.push(`${pad10(off)} 00000 n `);
  }
  const trailer =
    xrefLines.join('\n') +
    `\ntrailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;

  const allBytes = concatBytes([header, ...objects, asciiBytes(trailer)]);
  return new Blob([allBytes as unknown as BlobPart], { type: 'application/pdf' });
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
