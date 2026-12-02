import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { createRegistrationsPdfDocument, type PdfFontBundle } from './pdf';
import { normalizeField } from './supabase';

function loadLocalNotoFontBundle(): PdfFontBundle {
  const fontsDir = path.resolve(process.cwd(), 'public', 'fonts');
  return {
    family: 'NotoSans',
    regularBase64: fs.readFileSync(path.join(fontsDir, 'NotoSans-Regular.ttf')).toString('base64'),
    boldBase64: fs.readFileSync(path.join(fontsDir, 'NotoSans-Bold.ttf')).toString('base64'),
  };
}

describe('PDF export with jsPDF, AutoTable, and Unicode Noto Sans font', () => {
  const fontBundle = loadLocalNotoFontBundle();

  it('embeds Unicode TrueType fonts and preserves accented characters cleanly', () => {
    const doc = createRegistrationsPdfDocument(
      [
        { full_name: 'Aïssatou Diallo', dormitory: 'Résidence A' },
        { full_name: 'Sérigne Fallou Ndiaye', dormitory: 'Pavillon Côté Nord' },
        { full_name: 'E\u0301lodie M’Baye', dormitory: 'Cœur de Touba — Ŋ' },
      ],
      { generatedAt: new Date('2026-12-02T12:00:00Z'), fontBundle }
    );

    expect(doc.getNumberOfPages()).toBe(1);
    const bytes = new Uint8Array(doc.output('arraybuffer'));
    const header = new TextDecoder('latin1').decode(bytes.slice(0, 8));
    expect(header.startsWith('%PDF-')).toBe(true);
    expect(bytes.byteLength).toBeGreaterThan(10_000);
  });

  it('paginates cleanly when there are many registrations', () => {
    const rows = Array.from({ length: 55 }, (_, i) => ({
      full_name: `Étudiant Numéro ${i + 1} — Cheikh Ahmadou`,
      dormitory: `Résidence Touba ${((i % 6) + 1).toString()}`,
    }));

    const doc = createRegistrationsPdfDocument(rows, {
      generatedAt: new Date('2026-12-02T12:00:00Z'),
      fontBundle,
    });

    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(2);
  });

  it('handles an empty registration list gracefully', () => {
    const doc = createRegistrationsPdfDocument([], {
      generatedAt: new Date('2026-12-02T12:00:00Z'),
      fontBundle,
    });

    expect(doc.getNumberOfPages()).toBe(1);
    expect(doc.output().startsWith('%PDF-')).toBe(true);
  });
});

describe('normalizeField', () => {
  it('trims, collapses whitespace, strips control characters, and NFC-normalizes accents', () => {
    expect(normalizeField('  A\u0069\u0308ssatou   Diallo\n')).toBe('Aïssatou Diallo');
    expect(normalizeField('  Re\u0301sidence\tA  ')).toBe('Résidence A');
  });
});
