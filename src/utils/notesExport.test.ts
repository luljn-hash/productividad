import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_NOTE_TAGS,
  buildNotesTxtTableContent,
  buildNotesXlsContent,
  escapeXml,
  parseTagsInput,
  toggleTagInList,
} from './notesExport';

test('DEFAULT_NOTE_TAGS matches requested default tags exactly', () => {
  assert.deepEqual([...DEFAULT_NOTE_TAGS], ['bol', 'snca', 'diario', 'memorias']);
});

test('parseTagsInput and toggleTagInList handle custom and duplicate tags cleanly', () => {
  assert.deepEqual(parseTagsInput('bol, #SNCA  diario, bol'), ['bol', 'snca', 'diario']);
  assert.deepEqual(toggleTagInList(['bol', 'snca'], 'snca'), ['bol']);
  assert.deepEqual(toggleTagInList(['bol'], 'memorias'), ['bol', 'memorias']);
});

test('escapeXml escapes special XML characters safely', () => {
  assert.equal(escapeXml('a & b < c > "d" \'e\''), 'a &amp; b &lt; c &gt; &quot;d&quot; &apos;e&apos;');
});

test('buildNotesXlsContent outputs valid SpreadsheetML workbook with escaped text and tags', () => {
  const xls = buildNotesXlsContent([
    {
      id: '1',
      text: 'Idea <importante> & clara',
      sentAtISO: new Date(2026, 11, 18, 10, 30).toISOString(),
      mailtoHref: 'mailto:a@b.com',
      tags: ['bol', 'diario'],
      dailyObjective: 'Enfoque tranquilo',
    },
  ]);
  assert.ok(xls.includes('<?mso-application progid="Excel.Sheet"?>'));
  assert.ok(xls.includes('Etiquetas'));
  assert.ok(xls.includes('bol, diario'));
  assert.ok(xls.includes('Idea &lt;importante&gt; &amp; clara'));
  assert.ok(xls.includes('Enfoque tranquilo'));
});

test('buildNotesTxtTableContent creates tab-separated rows flattening newlines', () => {
  const txt = buildNotesTxtTableContent([
    {
      id: '1',
      text: 'Línea 1\nLínea 2',
      sentAtISO: new Date(2026, 11, 18, 9, 15).toISOString(),
      mailtoHref: 'mailto:a@b.com',
      tags: ['snca', 'memorias'],
      dailyObjective: 'Terminar mapa',
    },
  ]);
  const lines = txt.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0], 'Fecha\tHora\tEtiquetas\tTexto\tObjetivo diario');
  assert.equal(lines[1], '2026-12-18\t09:15\tsnca, memorias\tLínea 1 ⏎ Línea 2\tTerminar mapa');
});
