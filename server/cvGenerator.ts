import fs from 'node:fs';
import path from 'node:path';

export function buildDefaultCvPdfString(): string {
  const lines = [
    'SHAMIR VK',
    'Graphic Designer & Visual Creator',
    'Nilambur, Malappuram, Kerala, India | shamirkarulai177@gmail.com | +91 9495058375',
    '',
    'PROFILE',
    'Multidisciplinary graphic designer with 5+ years turning ambitious ideas into unforgettable',
    'visual identities -- from luxury packaging and poster campaigns to scroll-stopping social.',
    '',
    'EXPERIENCE & EDUCATION',
    '2023 - Now   | Senior Brand Designer          | Independent, Kerala',
    '2021 - 2023  | Lead Designer                  | Studio Northern, Berlin',
    '2019 - 2021  | MA Visual Communication        | Royal College of Art',
    '',
    'SELECTED RECOGNITION',
    '2024 | Brand New - Notable          | Onyx Identity Refresh',
    '2022 | Awwwards Site of the Day     | Pulse Brand Launch',
    '',
    'CORE CAPABILITIES & TOOLS',
    'Adobe Photoshop (95%) | Adobe Illustrator (98%) | Adobe InDesign (90%)',
    'Adobe Premiere Pro (92%) | Adobe After Effects (88%) | Adobe Lightroom (90%)',
    'Brand Identity, Poster Design, Typography Systems, Motion Graphics, Book Layout',
  ];

  const escapePdfText = (input: string) =>
    input.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  let contentStream = 'BT\n';
  let y = 760;
  lines.forEach((line, idx) => {
    const isHeader = idx === 0;
    const isSection = ['PROFILE', 'EXPERIENCE & EDUCATION', 'SELECTED RECOGNITION', 'CORE CAPABILITIES & TOOLS'].includes(line);
    const fontSize = isHeader ? 20 : isSection ? 11 : 10;
    const fontName = isHeader || isSection ? '/F2' : '/F1';
    contentStream += `${fontName} ${fontSize} Tf\n`;
    contentStream += `1 0 0 1 54 ${y} Tm\n`;
    contentStream += `(${escapePdfText(line)}) Tj\n`;
    y -= line === '' ? 10 : isHeader ? 24 : isSection ? 18 : 15;
  });
  contentStream += 'ET\n';

  const byteLen = (s: string) => new TextEncoder().encode(s).length;

  const objects: string[] = [];
  objects.push('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
  objects.push('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');
  objects.push(
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
  );
  objects.push(
    `4 0 obj\n<< /Length ${byteLen(contentStream)} >>\nstream\n${contentStream}endstream\nendobj\n`,
  );
  objects.push('5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n');
  objects.push('6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n');

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(byteLen(pdf));
    pdf += obj;
  }
  const xrefStart = byteLen(pdf);
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
  return pdf;
}

/**
 * Generates a clean, valid single-page PDF CV for Shamir VK when no custom CV has been uploaded yet.
 */
export function ensureDefaultCvPdf(targetPath: string): void {
  if (fs.existsSync(targetPath)) return;
  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  fs.writeFileSync(targetPath, buildDefaultCvPdfString(), 'utf8');
}
