import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfRegistrationRow {
  full_name: string;
  dormitory: string;
}

export interface PdfFontBundle {
  family: string;
  regularBase64: string;
  boldBase64: string;
}

function normalizeForPdf(value: string): string {
  return String(value ?? '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

let cachedFontBundle: PdfFontBundle | null | undefined;

async function loadBundledUnicodeFont(): Promise<PdfFontBundle | null> {
  if (cachedFontBundle !== undefined) {
    return cachedFontBundle;
  }

  if (typeof fetch !== 'function' || typeof btoa !== 'function') {
    cachedFontBundle = null;
    return null;
  }

  try {
    const [regularRes, boldRes] = await Promise.all([
      fetch('/fonts/NotoSans-Regular.ttf'),
      fetch('/fonts/NotoSans-Bold.ttf'),
    ]);

    if (!regularRes.ok || !boldRes.ok) {
      cachedFontBundle = null;
      return null;
    }

    const [regularBuf, boldBuf] = await Promise.all([
      regularRes.arrayBuffer(),
      boldRes.arrayBuffer(),
    ]);

    cachedFontBundle = {
      family: 'NotoSans',
      regularBase64: arrayBufferToBase64(regularBuf),
      boldBase64: arrayBufferToBase64(boldBuf),
    };
    return cachedFontBundle;
  } catch {
    cachedFontBundle = null;
    return null;
  }
}

export function createRegistrationsPdfDocument(
  registrations: PdfRegistrationRow[],
  options: { generatedAt?: Date; fontBundle?: PdfFontBundle | null } = {}
): jsPDF {
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });

  let fontFamily = 'helvetica';
  const fontBundle = options.fontBundle;
  if (fontBundle) {
    doc.addFileToVFS(`${fontBundle.family}-Regular.ttf`, fontBundle.regularBase64);
    doc.addFont(`${fontBundle.family}-Regular.ttf`, fontBundle.family, 'normal');
    doc.addFileToVFS(`${fontBundle.family}-Bold.ttf`, fontBundle.boldBase64);
    doc.addFont(`${fontBundle.family}-Bold.ttf`, fontBundle.family, 'bold');
    fontFamily = fontBundle.family;
  }

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 48;
  const generatedAt = options.generatedAt ?? new Date();
  const dateLabel = generatedAt.toISOString().slice(0, 10);

  // Title header on page 1
  doc.setFont(fontFamily, 'bold');
  doc.setFontSize(17);
  doc.setTextColor(20, 38, 28);
  doc.text('Guddi Adiouma Registration', marginX, 54);

  doc.setFont(fontFamily, 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(92, 96, 92);
  doc.text(`Total registered: ${registrations.length}`, marginX, 72);
  doc.text(`Exported: ${dateLabel}`, pageWidth - marginX, 72, { align: 'right' });

  const bodyRows =
    registrations.length > 0
      ? registrations.map((row) => [
          normalizeForPdf(row.full_name),
          normalizeForPdf(row.dormitory),
        ])
      : [['No registrations yet.', '']];

  autoTable(doc, {
    startY: 88,
    margin: { top: 48, right: marginX, bottom: 52, left: marginX },
    head: [['Full Name', 'Dormitory']],
    body: bodyRows,
    showHead: 'everyPage',
    rowPageBreak: 'avoid',
    theme: 'grid',
    styles: {
      font: fontFamily,
      fontSize: 10,
      cellPadding: { top: 8, right: 10, bottom: 8, left: 10 },
      textColor: [22, 24, 22],
      lineColor: [218, 218, 212],
      lineWidth: 0.5,
      overflow: 'linebreak',
      valign: 'middle',
    },
    headStyles: {
      font: fontFamily,
      fontStyle: 'bold',
      fontSize: 10.5,
      fillColor: [20, 83, 45],
      textColor: [255, 255, 255],
      lineColor: [20, 83, 45],
    },
    alternateRowStyles: {
      fillColor: [247, 248, 246],
    },
    columnStyles: {
      0: { cellWidth: 310 },
      1: { cellWidth: 'auto' },
    },
  });

  // Add "Page X of Y" footer across every paginated page
  const totalPages = doc.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setFont(fontFamily, 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(115, 118, 115);
    doc.text(`Page ${page} of ${totalPages}`, pageWidth / 2, pageHeight - 26, {
      align: 'center',
    });
  }

  return doc;
}

export async function downloadRegistrationsPdf(
  registrations: PdfRegistrationRow[]
): Promise<void> {
  const fontBundle = await loadBundledUnicodeFont();
  const doc = createRegistrationsPdfDocument(registrations, { fontBundle });
  doc.save('guddi-adiouma-registrations.pdf');
}
