import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { Report } from './types';

export async function makePdf(report: Report): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('CodeSentry AI · ' + report.language);
  doc.setProducer('CodeSentry AI');
  const body = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const mono = await doc.embedFont(StandardFonts.Courier);
  const supported = new Set(mono.getCharacterSet());
  let page = doc.addPage([595, 842]);
  let y = 788;
  function write(text: string, font = body, size = 11, color = rgb(0.10, 0.14, 0.24)) {
    const flush = (row: string) => {
      if (y < 48) { page = doc.addPage([595, 842]); y = 788; }
      page.drawText(row, { x: 48, y, font, size, color });
      y -= size + 6;
    };
    for (const line of text.replace(/\r/g, '').replace(/\t/g, '  ').split('\n')) {
      let row = '';
      let width = 0;
      for (const char of line) {
        const code = char.codePointAt(0)!;
        const safe = supported.has(code) ? char : `\\u{${code.toString(16)}}`;
        const step = font.widthOfTextAtSize(safe, size);
        if (width + step > 495) { flush(row); row = ''; width = 0; }
        row += safe;
        width += step;
      }
      flush(row);
    }
    y -= 6;
  }
  write('CodeSentry AI', bold, 21, rgb(0.15, 0.31, 0.88));
  write(`${report.provider} / ${report.model} / ${report.language} / ${report.task}`, mono, 10);
  write(report.created_at, mono, 9);
  write(report.summary);
  for (const item of report.suggestions) {
    write(item.title, bold, 13);
    write(item.detail);
    if (item.before) write('- ' + item.before, mono, 9, rgb(0.63, 0.13, 0.22));
    if (item.after) write('+ ' + item.after, mono, 9, rgb(0.02, 0.42, 0.29));
  }
  return doc.save();
}

export async function download(report: Report, format: 'pdf' | 'json') {
  const file = format === 'json'
    ? new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
    : new Blob([new Uint8Array(await makePdf(report))], { type: 'application/pdf' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = `review-${report.provider === 'demo' ? 'demo' : 'report'}.${format}`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
