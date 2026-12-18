import { ThoughtNote } from './anclaLogic';

export const DEFAULT_NOTE_TAGS = ['bol', 'snca', 'diario', 'memorias'] as const;

export function normalizeTag(raw: string): string {
  return raw.trim().toLowerCase().replace(/^#+/, '');
}

export function parseTagsInput(input: string): string[] {
  const parts = input.split(/[,;\n]+/).flatMap((chunk) => chunk.trim().split(/\s+/));
  const seen = new Set<string>();
  const result: string[] = [];
  for (const part of parts) {
    const clean = normalizeTag(part);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      result.push(clean);
    }
  }
  return result;
}

export function toggleTagInList(currentTags: string[], tag: string): string[] {
  const normalized = normalizeTag(tag);
  if (!normalized) return currentTags;
  const exists = currentTags.some((t) => normalizeTag(t) === normalized);
  if (exists) {
    return currentTags.filter((t) => normalizeTag(t) !== normalized);
  }
  return [...currentTags, normalized];
}

export function formatTagsCell(tags?: string[]): string {
  if (!tags || tags.length === 0) return '';
  return tags.map(normalizeTag).filter(Boolean).join(', ');
}

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function getNoteDateAndTime(isoString: string): { date: string; time: string } {
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return { date: '', time: '' };
  }
  const year = parsed.getFullYear();
  const month = String(parsed.getMonth() + 1).padStart(2, '0');
  const day = String(parsed.getDate()).padStart(2, '0');
  const hours = String(parsed.getHours()).padStart(2, '0');
  const minutes = String(parsed.getMinutes()).padStart(2, '0');
  return {
    date: `${year}-${month}-${day}`,
    time: `${hours}:${minutes}`,
  };
}

export function buildNotesXlsContent(notes: ThoughtNote[]): string {
  const rowsXml = notes
    .map((note) => {
      const { date, time } = getNoteDateAndTime(note.sentAtISO);
      const tagsText = formatTagsCell(note.tags);
      const objectiveText = (note.dailyObjective ?? '').trim();
      const cells = [date, time, tagsText, note.text, objectiveText]
        .map(
          (cell) =>
            `<Cell><Data ss:Type="String">${escapeXml(cell)}</Data></Cell>`
        )
        .join('');
      return `      <Row>${cells}</Row>`;
    })
    .join('\n');

  const headerCells = ['Fecha', 'Hora', 'Etiquetas', 'Texto', 'Objetivo diario']
    .map(
      (label) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(label)}</Data></Cell>`
    )
    .join('');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Default" ss:Name="Normal">
      <Alignment ss:Vertical="Top" ss:WrapText="1"/>
      <Font ss:FontName="Calibri" ss:Size="11"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1"/>
      <Interior ss:Color="#ECF2EE" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="Textos ANCLA">
    <Table>
      <Column ss:Width="88"/>
      <Column ss:Width="58"/>
      <Column ss:Width="150"/>
      <Column ss:Width="360"/>
      <Column ss:Width="180"/>
      <Row>${headerCells}</Row>
${rowsXml}
    </Table>
  </Worksheet>
</Workbook>`;
}

export function buildNotesTxtTableContent(notes: ThoughtNote[]): string {
  const sanitizeCell = (value: string) =>
    value.replace(/\r?\n/g, ' ⏎ ').replace(/\t/g, ' ').trim();

  const header = ['Fecha', 'Hora', 'Etiquetas', 'Texto', 'Objetivo diario'].join('\t');
  const rows = notes.map((note) => {
    const { date, time } = getNoteDateAndTime(note.sentAtISO);
    return [
      date,
      time,
      sanitizeCell(formatTagsCell(note.tags)),
      sanitizeCell(note.text),
      sanitizeCell(note.dailyObjective ?? ''),
    ].join('\t');
  });

  return [header, ...rows].join('\n');
}

export function triggerFileDownload(
  filename: string,
  content: string,
  mimeType: string
): boolean {
  if (typeof document === 'undefined' || typeof Blob === 'undefined') {
    return false;
  }
  try {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
