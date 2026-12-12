import JSZip from 'jszip';
import jpeg from 'jpeg-js';

/**
 * Generates a standards-compliant PDF 1.4 binary buffer with valid xref byte offsets
 * so it opens cleanly in browsers, Adobe Acrobat, and macOS Preview.
 */
export function generateValidPdf(
  title: string,
  subtitle: string,
  lines: string[]
): Buffer {
  const escapePdfText = (input: string): string =>
    input
      .replace(/\\/g, '\\\\')
      .replace(/\(/g, '\\(')
      .replace(/\)/g, '\\)')
      .replace(/[^\x20-\x7E]/g, ' ');

  const streamOps: string[] = [
    'BT',
    '/F2 16 Tf',
    '54 756 Td',
    `(${escapePdfText(title)}) Tj`,
    '0 -22 Td',
    '/F1 11 Tf',
    `(${escapePdfText(subtitle)}) Tj`,
    'ET',
    '0.85 0.88 0.92 RG',
    '1 w',
    '54 720 m 558 720 l S',
    'BT',
    '/F1 10.5 Tf',
    '54 696 Td',
    '16 TL',
  ];

  for (const line of lines) {
    streamOps.push(`(${escapePdfText(line)}) Tj`);
    streamOps.push('T*');
  }

  streamOps.push('ET');
  const contentStream = streamOps.join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R /F2 5 0 R >> >> /Contents 6 0 R >>\nendobj\n',
    '4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
    `6 0 obj\n<< /Length ${Buffer.byteLength(contentStream, 'utf8')} >>\nstream\n${contentStream}\nendstream\nendobj\n`,
  ];

  const header = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const chunks: Buffer[] = [Buffer.from(header, 'latin1')];
  const offsets: number[] = [0];
  let currentOffset = chunks[0].length;

  for (const obj of objects) {
    offsets.push(currentOffset);
    const buf = Buffer.from(obj, 'utf8');
    chunks.push(buf);
    currentOffset += buf.length;
  }

  const xrefOffset = currentOffset;
  const xrefLines: string[] = [
    `xref\n0 ${objects.length + 1}\n`,
    '0000000000 65535 f \n',
  ];
  for (let i = 1; i <= objects.length; i++) {
    xrefLines.push(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }

  const trailer =
    `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\n` +
    `startxref\n${xrefOffset}\n%%EOF\n`;

  chunks.push(Buffer.from(xrefLines.join('') + trailer, 'utf8'));
  return Buffer.concat(chunks);
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

/**
 * Generates an authentic Office Open XML (.docx) file using JSZip.
 */
export async function generateValidDocx(
  title: string,
  subtitle: string,
  paragraphs: string[],
  tableRows?: string[][]
): Promise<Buffer> {
  const zip = new JSZip();

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
  <Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
</Relationships>`
  );

  zip.file(
    'word/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:style w:type="paragraph" w:default="1" w:styleId="Normal">
    <w:name w:val="Normal"/>
    <w:rPr><w:sz w:val="22"/><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri"/></w:rPr>
  </w:style>
  <w:style w:type="paragraph" w:styleId="Heading1">
    <w:name w:val="heading 1"/>
    <w:rPr><w:b/><w:sz w:val="32"/><w:color w:val="0F172A"/></w:rPr>
  </w:style>
</w:styles>`
  );

  const bodyParts: string[] = [
    `<w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>${escapeXml(title)}</w:t></w:r></w:p>`,
    `<w:p><w:r><w:rPr><w:color w:val="475569"/><w:i/></w:rPr><w:t>${escapeXml(subtitle)}</w:t></w:r></w:p>`,
  ];

  for (const para of paragraphs) {
    bodyParts.push(
      `<w:p><w:r><w:t xml:space="preserve">${escapeXml(para)}</w:t></w:r></w:p>`
    );
  }

  if (tableRows && tableRows.length > 0) {
    const rowsXml = tableRows
      .map(
        (row, rIdx) =>
          `<w:tr>${row
            .map(
              (cell) =>
                `<w:tc><w:p><w:r>${
                  rIdx === 0 ? '<w:rPr><w:b/></w:rPr>' : ''
                }<w:t>${escapeXml(cell)}</w:t></w:r></w:p></w:tc>`
            )
            .join('')}</w:tr>`
      )
      .join('');
    bodyParts.push(
      `<w:tbl><w:tblPr><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="CBD5E1"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="E2E8F0"/></w:tblBorders></w:tblPr>${rowsXml}</w:tbl>`
    );
  }

  zip.file(
    'word/document.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
  <w:body>
    ${bodyParts.join('\n    ')}
    <w:sectPr><w:pgSz w:w="11906" w:h="16838"/></w:sectPr>
  </w:body>
</w:document>`
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

function colIndexToLetter(index: number): string {
  let result = '';
  let n = index + 1;
  while (n > 0) {
    const rem = (n - 1) % 26;
    result = String.fromCharCode(65 + rem) + result;
    n = Math.floor((n - 1) / 26);
  }
  return result;
}

/**
 * Generates an authentic Office Open XML (.xlsx) spreadsheet using JSZip.
 */
export async function generateValidXlsx(
  sheetName: string,
  headers: string[],
  rows: (string | number)[][]
): Promise<Buffer> {
  const zip = new JSZip();
  const safeSheetName = escapeXml(sheetName.slice(0, 31) || 'Data');

  const sharedStrings: string[] = [];
  const sharedMap = new Map<string, number>();
  const getStringIndex = (val: string): number => {
    const existing = sharedMap.get(val);
    if (existing !== undefined) return existing;
    const idx = sharedStrings.length;
    sharedStrings.push(val);
    sharedMap.set(val, idx);
    return idx;
  };

  const allRows: (string | number)[][] = [headers, ...rows];
  const rowXmlList: string[] = allRows.map((row, rIdx) => {
    const excelRow = rIdx + 1;
    const cellsXml = row
      .map((cell, cIdx) => {
        const ref = `${colIndexToLetter(cIdx)}${excelRow}`;
        const styleAttr = rIdx === 0 ? ' s="1"' : '';
        if (typeof cell === 'number' && Number.isFinite(cell)) {
          return `<c r="${ref}"${styleAttr}><v>${cell}</v></c>`;
        }
        const strIdx = getStringIndex(String(cell));
        return `<c r="${ref}" t="s"${styleAttr}><v>${strIdx}</v></c>`;
      })
      .join('');
    return `<row r="${excelRow}">${cellsXml}</row>`;
  });

  zip.file(
    '[Content_Types].xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/sharedStrings.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sharedStrings+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`
  );

  zip.file(
    '_rels/.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
  );

  zip.file(
    'xl/_rels/workbook.xml.rels',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/sharedStrings" Target="sharedStrings.xml"/>
  <Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
  );

  zip.file(
    'xl/workbook.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${safeSheetName}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`
  );

  zip.file(
    'xl/styles.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <fonts count="2">
    <font><sz val="11"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><name val="Calibri"/></font>
  </fonts>
  <fills count="2">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF1F5F9"/></patternFill></fill>
  </fills>
  <borders count="1"><border/></borders>
  <cellXfs count="2">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
    <xf numFmtId="0" fontId="1" fillId="1" borderId="0" applyFont="1" applyFill="1"/>
  </cellXfs>
</styleSheet>`
  );

  zip.file(
    'xl/sharedStrings.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" count="${sharedStrings.length}" uniqueCount="${sharedStrings.length}">
  ${sharedStrings.map((s) => `<si><t>${escapeXml(s)}</t></si>`).join('')}
</sst>`
  );

  zip.file(
    'xl/worksheets/sheet1.xml',
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetData>
    ${rowXmlList.join('\n    ')}
  </sheetData>
</worksheet>`
  );

  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
}

// Compact 5x7 bitmap glyph map for rendering crisp text inside generated JPG assets
const GLYPHS: Record<string, number[]> = {
  A: [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  B: [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  C: [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  D: [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  E: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  F: [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  G: [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  H: [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  I: [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  J: [0x07, 0x02, 0x02, 0x02, 0x12, 0x12, 0x0c],
  K: [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  L: [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  M: [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  N: [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  O: [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  P: [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  Q: [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  R: [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  S: [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  T: [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  U: [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  V: [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  W: [0x11, 0x11, 0x11, 0x15, 0x15, 0x1b, 0x11],
  X: [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  Y: [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  Z: [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1e, 0x01, 0x01, 0x0e, 0x01, 0x01, 0x1e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x10, 0x1e, 0x01, 0x01, 0x1e],
  '6': [0x0e, 0x10, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x01, 0x0e],
  '-': [0x00, 0x00, 0x00, 0x1f, 0x00, 0x00, 0x00],
  _: [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x1f],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  ':': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  ' ': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00],
};

/**
 * Generates an authentic 640x400 JFIF JPEG image representing an academic document scan or diagram.
 */
export function generateValidJpg(
  heading: string,
  bucketLabel: string,
  metaLine: string,
  accentRgb: [number, number, number] = [37, 99, 235]
): Buffer {
  const width = 640;
  const height = 400;
  const frameData = Buffer.alloc(width * height * 4);

  const setPixel = (x: number, y: number, r: number, g: number, b: number) => {
    if (x < 0 || x >= width || y < 0 || y >= height) return;
    const idx = (y * width + x) * 4;
    frameData[idx] = r;
    frameData[idx + 1] = g;
    frameData[idx + 2] = b;
    frameData[idx + 3] = 255;
  };

  const fillRect = (
    rx: number,
    ry: number,
    rw: number,
    rh: number,
    r: number,
    g: number,
    b: number
  ) => {
    for (let y = ry; y < ry + rh; y++) {
      for (let x = rx; x < rx + rw; x++) {
        setPixel(x, y, r, g, b);
      }
    }
  };

  const drawText = (
    text: string,
    startX: number,
    startY: number,
    scale: number,
    r: number,
    g: number,
    b: number
  ) => {
    const upper = text.toUpperCase();
    let cursorX = startX;
    for (const ch of upper) {
      const glyph = GLYPHS[ch] ?? GLYPHS[' '];
      for (let row = 0; row < 7; row++) {
        const bits = glyph[row];
        for (let col = 0; col < 5; col++) {
          if ((bits >> (4 - col)) & 1) {
            fillRect(
              cursorX + col * scale,
              startY + row * scale,
              scale,
              scale,
              r,
              g,
              b
            );
          }
        }
      }
      cursorX += 6 * scale;
    }
  };

  // Clean light canvas background (#F8FAFC)
  fillRect(0, 0, width, height, 248, 250, 252);

  // Subtle architectural grid
  for (let gx = 0; gx < width; gx += 32) {
    fillRect(gx, 0, 1, height, 226, 232, 240);
  }
  for (let gy = 0; gy < height; gy += 32) {
    fillRect(0, gy, width, 1, 226, 232, 240);
  }

  // Document card frame with crisp border
  fillRect(40, 36, 560, 328, 203, 213, 225);
  fillRect(42, 38, 556, 324, 255, 255, 255);

  // Top header accent band
  fillRect(42, 38, 556, 74, 15, 23, 42);
  fillRect(42, 112, 556, 4, accentRgb[0], accentRgb[1], accentRgb[2]);

  // Header text
  drawText('EDUCLOUD ACADEMIC STORAGE', 68, 58, 2, 248, 250, 252);
  drawText(bucketLabel.slice(0, 36), 68, 84, 2, 148, 163, 184);

  // Main visual content block
  drawText(heading.slice(0, 28), 68, 146, 3, 15, 23, 42);
  drawText(metaLine.slice(0, 42), 68, 186, 2, 71, 85, 105);

  // Simulated document / diagram geometric bars
  fillRect(68, 228, 150, 96, 241, 245, 249);
  fillRect(78, 242, 46, 46, accentRgb[0], accentRgb[1], accentRgb[2]);
  fillRect(136, 246, 68, 10, 148, 163, 184);
  fillRect(136, 266, 54, 8, 203, 213, 225);
  fillRect(78, 302, 126, 8, 203, 213, 225);

  // Right-side simulated verification lines / chart bars
  fillRect(242, 228, 326, 96, 248, 250, 252);
  fillRect(262, 246, 260, 10, 203, 213, 225);
  fillRect(262, 268, 210, 10, 203, 213, 225);
  fillRect(262, 290, 140, 12, accentRgb[0], accentRgb[1], accentRgb[2]);

  // Footer stamp
  drawText('VERIFIED OBJECT // ARCHIVE 2026', 68, 338, 1, 100, 116, 139);

  const encoded = jpeg.encode(
    {
      data: frameData,
      width,
      height,
    },
    90
  );
  return Buffer.from(encoded.data);
}
