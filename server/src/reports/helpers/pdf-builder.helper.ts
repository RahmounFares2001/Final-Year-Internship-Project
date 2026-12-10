import PDFDocument from 'pdfkit';

export interface PdfTableColumn {
  header: string;
  width: number;
  align?: 'left' | 'right' | 'center';
}

export function generatePdfBuffer(
  build: (doc: PDFKit.PDFDocument) => void,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: 'A4', margin: 40 });
    const chunks: Buffer[] = [];

    doc.on('data', (chunk: Buffer) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    build(doc);
    doc.end();
  });
}

export function drawAlgerieTelecomHeader(
  doc: PDFKit.PDFDocument,
  title: string,
  subtitle?: string,
) {
  const startX = doc.page.margins.left;
  const usableWidth =
    doc.page.width - doc.page.margins.left - doc.page.margins.right;

  doc
    .save()
    .rect(startX, 36, usableWidth, 54)
    .fill('#003366')
    .restore();

  doc
    .fillColor('#FFFFFF')
    .font('Helvetica-Bold')
    .fontSize(15)
    .text('ALGÉRIE TÉLÉCOM', startX + 12, 46);

  doc
    .font('Helvetica')
    .fontSize(9)
    .text(
      'Direction Logistique & Gestion des Stocks (Projet PFE)',
      startX + 12,
      66,
    );

  doc
    .fillColor('#111827')
    .font('Helvetica-Bold')
    .fontSize(13)
    .text(title, startX, 104, { width: usableWidth, align: 'center' });

  if (subtitle) {
    doc
      .font('Helvetica')
      .fontSize(9)
      .fillColor('#4B5563')
      .text(subtitle, startX, doc.y + 3, {
        width: usableWidth,
        align: 'center',
      });
  }

  doc
    .moveTo(startX, doc.y + 8)
    .lineTo(startX + usableWidth, doc.y + 8)
    .strokeColor('#D1D5DB')
    .stroke();

  doc.fillColor('#111827');
  doc.y += 16;
}

export function drawKeyValueBlock(
  doc: PDFKit.PDFDocument,
  rows: Array<[string, string]>,
) {
  const startX = doc.page.margins.left;
  doc.fontSize(9);

  for (const [label, value] of rows) {
    const y = doc.y;
    doc.font('Helvetica-Bold').text(`${label}: `, startX, y, { continued: true });
    doc.font('Helvetica').text(value || '-');
  }

  doc.moveDown(0.8);
}

export function drawPdfTable(
  doc: PDFKit.PDFDocument,
  columns: PdfTableColumn[],
  rows: string[][],
) {
  const startX = doc.page.margins.left;
  const rowHeight = 20;
  const totalWidth = columns.reduce((s, c) => s + c.width, 0);

  const drawHeader = () => {
    const y = doc.y;
    doc.save().rect(startX, y, totalWidth, rowHeight).fill('#E5E7EB').restore();
    doc.font('Helvetica-Bold').fontSize(8).fillColor('#111827');

    let x = startX;
    for (const col of columns) {
      doc.text(col.header, x + 4, y + 6, {
        width: col.width - 8,
        align: col.align ?? 'left',
        ellipsis: true,
      });
      x += col.width;
    }
    doc.y = y + rowHeight;
  };

  drawHeader();

  for (let idx = 0; idx < rows.length; idx++) {
    if (doc.y + rowHeight > doc.page.height - doc.page.margins.bottom - 70) {
      doc.addPage();
      drawHeader();
    }

    const y = doc.y;
    if (idx % 2 === 1) {
      doc
        .save()
        .rect(startX, y, totalWidth, rowHeight)
        .fill('#F9FAFB')
        .restore();
    }

    doc.font('Helvetica').fontSize(8).fillColor('#111827');
    let x = startX;
    const row = rows[idx];
    for (let c = 0; c < columns.length; c++) {
      doc.text(row[c] ?? '-', x + 4, y + 6, {
        width: columns[c].width - 8,
        align: columns[c].align ?? 'left',
        ellipsis: true,
      });
      x += columns[c].width;
    }

    doc
      .moveTo(startX, y + rowHeight)
      .lineTo(startX + totalWidth, y + rowHeight)
      .strokeColor('#E5E7EB')
      .stroke();

    doc.y = y + rowHeight;
  }

  doc.moveDown(1);
}

export function drawSignatureSection(
  doc: PDFKit.PDFDocument,
  labels: string[],
) {
  const startX = doc.page.margins.left;
  const usableWidth =
    doc.page.width - doc.page.margins.left - doc.page.margins.right;

  if (doc.y + 85 > doc.page.height - doc.page.margins.bottom) {
    doc.addPage();
  }

  const topY = Math.max(doc.y + 12, doc.page.height - 130);
  const boxWidth = usableWidth / labels.length;

  doc.font('Helvetica-Bold').fontSize(9).fillColor('#111827');
  labels.forEach((label, index) => {
    const x = startX + index * boxWidth;
    doc.text(label, x, topY, { width: boxWidth - 10, align: 'center' });
    doc
      .rect(x + 8, topY + 16, boxWidth - 26, 48)
      .strokeColor('#9CA3AF')
      .stroke();
  });
}
