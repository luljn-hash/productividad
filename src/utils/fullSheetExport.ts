import {
  PLANNER_MODE_META,
  PLANNER_MODE_ORDER,
} from './dayPlanner';
import {
  GROWTH_AREA_STATUS_META,
} from './growthAreas';
import {
  HABIT_COLUMN_META,
  HABIT_COLUMN_ORDER,
} from './habitColumns';
import { escapeXml } from './notesExport';
import {
  flattenMatrixBacklogsForSheet,
  getEffectiveMatrix,
} from './periodPlanner';
import {
  AnclaSyncSnapshot,
  formatRecurringDaysLabel,
  getLearningDimensionLabel,
} from './sheetsSync';

export const FULL_SHEET_TAB_NAMES = [
  'Resumen_Hoy',
  'Planeador',
  'Planeador_Matriz',
  'Tareas_Areas',
  'Habitos',
  'Areas',
  'Objetivos_Anuales',
  'Revision_Diaria',
  'Notas',
  'Historial',
  'Aprendizaje',
  'Recurrentes',
  'Lista_Considerar',
  'Tips',
  'Cierre_Dia',
  'Domingo',
  'Guion_PT_ES',
  'Guion',
  'Configuracion',
] as const;

export type FullSheetTabName = (typeof FULL_SHEET_TAB_NAMES)[number];

/**
 * Prevents Excel/Google Sheets formula injection on untrusted user strings
 * while keeping numbers and booleans typed properly.
 */
function safeSpreadsheetText(value: string): string {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function sanitizeSheetName(raw: string): string {
  const cleaned = raw.replace(/[:\\/?*[\]]/g, ' ').trim();
  return (cleaned || 'Hoja').slice(0, 31);
}

function xmlCell(
  value: string | number | boolean | null | undefined,
  styleId?: string
): string {
  const styleAttr = styleId ? ` ss:StyleID="${styleId}"` : '';
  if (typeof value === 'number' && Number.isFinite(value)) {
    return `<Cell${styleAttr}><Data ss:Type="Number">${value}</Data></Cell>`;
  }
  const text =
    value === null || value === undefined
      ? ''
      : typeof value === 'boolean'
        ? value
          ? 'Sí'
          : 'No'
        : safeSpreadsheetText(String(value));
  return `<Cell${styleAttr}><Data ss:Type="String">${escapeXml(text)}</Data></Cell>`;
}

function xmlRow(cells: ReadonlyArray<string>): string {
  return `      <Row>${cells.join('')}</Row>`;
}

function buildWorksheetXml(
  name: string,
  headers: ReadonlyArray<string>,
  rows: ReadonlyArray<ReadonlyArray<string | number | boolean | null | undefined>>,
  colWidths?: ReadonlyArray<number>
): string {
  const safeName = sanitizeSheetName(name);
  const widthsXml = (colWidths ?? headers.map(() => 140))
    .map((w) => `      <Column ss:Width="${w}"/>`)
    .join('\n');
  const headerXml = xmlRow(headers.map((h) => xmlCell(h, 'Header')));
  const bodyXml = rows
    .map((row) => xmlRow(row.map((cell) => xmlCell(cell))))
    .join('\n');
  return `  <Worksheet ss:Name="${escapeXml(safeName)}">
    <Table>
${widthsXml}
${headerXml}${bodyXml ? `\n${bodyXml}` : ''}
    </Table>
  </Worksheet>`;
}

/**
 * Builds a complete multi-tab SpreadsheetML (.xls) workbook containing every
 * tab of the ANCLA workspace. Opens natively in Excel, LibreOffice Calc, and
 * Google Sheets (Archivo → Importar → Subir).
 *
 * Never includes credentials, tokens, or Apps Script endpoints.
 */
export function buildFullSheetWorkbookXml(snapshot: AnclaSyncSnapshot): string {
  const compass = snapshot.compass;
  const sec = compass.secondaryGoals ?? [];
  const metrics = snapshot.metrics;
  const exportedAtISO = snapshot.updatedAtISO || new Date().toISOString();

  // Lookup map so the Areas tab prints readable habit names instead of raw IDs
  const habitLabelById = new Map<string, string>();
  for (const h of snapshot.priorityHabits ?? []) {
    if (h.id && h.text) habitLabelById.set(h.id, h.text);
  }
  for (const h of snapshot.hourlyHabits ?? []) {
    if (h.id && h.text) habitLabelById.set(h.id, `${h.timeHHMM} ${h.text}`);
  }
  const habitCols = snapshot.habitColumns;
  if (habitCols) {
    for (const key of HABIT_COLUMN_ORDER) {
      for (const item of habitCols[key] ?? []) {
        if (item.id && item.text) {
          habitLabelById.set(item.id, `${HABIT_COLUMN_META[key].label}: ${item.text}`);
        }
      }
    }
  }

  // 1. Resumen_Hoy
  const summaryRows: Array<[string, string | number]> = [
    ['Fecha activa', snapshot.activeDate || ''],
    ['Exportado en', exportedAtISO],
    ['Objetivo diario', compass.objective || ''],
    ['Objetivo completado', compass.objectiveDone ? 'Sí' : 'No'],
    ['Secundario 1', sec[0]?.text || ''],
    ['Secundario 1 completado', sec[0]?.done ? 'Sí' : 'No'],
    ['Secundario 2', sec[1]?.text || ''],
    ['Secundario 2 completado', sec[1]?.done ? 'Sí' : 'No'],
    ['Secundario 3', sec[2]?.text || ''],
    ['Secundario 3 completado', sec[2]?.done ? 'Sí' : 'No'],
    ['Pomodoros totales', metrics.pomodoroCount ?? 0],
    ['Pomodoros hoy', metrics.todayPomodoros ?? 0],
    ['Respiración total', metrics.breathingCycles ?? 0],
    ['Respiración hoy', metrics.todayBreathingCycles ?? 0],
    ['Notas guardadas', (snapshot.notes ?? []).length],
    ['Días en historial', (metrics.dailyHistory ?? []).length],
  ];
  if (snapshot.gamification) {
    summaryRows.push(['Meta diaria de puntos', snapshot.gamification.dailyGoal ?? 0]);
    summaryRows.push([
      'Pomodoros juego hoy',
      snapshot.gamification.today?.pomodorosCompleted ?? 0,
    ]);
    summaryRows.push([
      'Días cerrados juego',
      Object.keys(snapshot.gamification.history ?? {}).length,
    ]);
  }

  // 2. Planeador
  const plannerRows: Array<Array<string>> = [];
  const plannerEntries = snapshot.plannerEntries ?? {};
  for (const key of Object.keys(plannerEntries).sort()) {
    const entry = plannerEntries[key];
    if (!entry) continue;
    if (!entry.text?.trim() && !entry.mode && !entry.done && !entry.note?.trim()) continue;
    const modeLabel = entry.mode ? PLANNER_MODE_META[entry.mode]?.shortLabel ?? entry.mode : '';
    plannerRows.push([
      key,
      entry.text || '',
      entry.done ? 'Sí' : 'No',
      modeLabel,
      entry.recurring ? 'Sí' : 'No',
      entry.note || '',
    ]);
  }

  // 3. Planeador_Matriz
  const matrixRows: Array<Array<string | number>> = [];
  const matrix = snapshot.periodPlanner
    ? getEffectiveMatrix(snapshot.periodPlanner)
    : null;
  if (matrix) {
    for (const group of matrix.groups ?? []) {
      (group.rows ?? []).forEach((row, rowIndex) => {
        const cellKeys = Object.keys(row.cells ?? {}).sort();
        for (const dateKey of cellKeys) {
          const text = (row.cells[dateKey] ?? '').trim();
          const modeKey = row.cellModes?.[dateKey];
          if (!text && !modeKey) continue;
          const modeLabel = modeKey
            ? PLANNER_MODE_META[modeKey]?.shortLabel ?? modeKey
            : '';
          matrixRows.push([
            group.label || group.id,
            rowIndex + 1,
            dateKey,
            text,
            modeLabel,
          ]);
        }
      });
    }
  }

  // 4. Tareas_Areas
  const areaTaskRows: Array<Array<string>> = matrix
    ? flattenMatrixBacklogsForSheet(matrix).map((r) => [
        r.groupId,
        r.groupLabel,
        r.id,
        r.text,
        r.mode ? PLANNER_MODE_META[r.mode]?.shortLabel ?? r.mode : '',
        r.note ?? '',
        r.done ? 'Sí' : 'No',
      ])
    : [];

  // 5. Habitos
  const habitRows: Array<Array<string>> = [];
  for (const h of snapshot.priorityHabits ?? []) {
    habitRows.push(['Prioritarios', '', h.text, h.done ? 'Sí' : 'No']);
  }
  for (const h of snapshot.hourlyHabits ?? []) {
    habitRows.push(['Por hora', h.timeHHMM, h.text, h.done ? 'Sí' : 'No']);
  }
  if (habitCols) {
    for (const key of HABIT_COLUMN_ORDER) {
      const label = HABIT_COLUMN_META[key].label;
      for (const item of habitCols[key] ?? []) {
        habitRows.push([label, '', item.text, item.done ? 'Sí' : 'No']);
      }
    }
  }

  // 6. Areas (crecimiento)
  const growthAreaRows: Array<Array<string>> = [];
  for (const col of snapshot.growthAreas ?? []) {
    if (!col || !col.title?.trim()) continue;
    const colStatus = GROWTH_AREA_STATUS_META[col.status]?.label ?? 'Por empezar';
    const linkedLabels = (col.linkedHabitIds ?? [])
      .map((id) => habitLabelById.get(id) ?? id)
      .join(', ');
    const items = col.items ?? [];
    if (items.length === 0) {
      growthAreaRows.push([col.title, colStatus, '', '', '', linkedLabels]);
    } else {
      for (const it of items) {
        if (!it || !it.text?.trim()) continue;
        const itemStatus = GROWTH_AREA_STATUS_META[it.status]?.label ?? 'Por empezar';
        growthAreaRows.push([
          col.title,
          colStatus,
          it.text,
          itemStatus,
          it.note ?? '',
          linkedLabels,
        ]);
      }
    }
  }

  // 7. Objetivos_Anuales
  const yearlyGoalRows: Array<Array<string>> = [];
  const yearlyGoals = snapshot.yearlyGoals ?? { weekly: {}, monthly: {} };
  for (const [yearKey, periods] of Object.entries(yearlyGoals.monthly ?? {})) {
    for (const [period, item] of Object.entries(periods ?? {})) {
      if (item.text?.trim() || item.done) {
        yearlyGoalRows.push(['Mensual', yearKey, period, item.done ? 'Sí' : 'No', item.text || '']);
      }
    }
  }
  for (const [yearKey, periods] of Object.entries(yearlyGoals.weekly ?? {})) {
    for (const [period, item] of Object.entries(periods ?? {})) {
      if (item.text?.trim() || item.done) {
        yearlyGoalRows.push(['Semanal', yearKey, period, item.done ? 'Sí' : 'No', item.text || '']);
      }
    }
  }

  // 8. Revision_Diaria
  const review = snapshot.dayReview;
  const reviewQuestions = review?.questions ?? [];
  const reviewHeaders = [
    'Fecha',
    ...reviewQuestions.map((q) => q.label),
    'Promedio',
    'Actualizado',
  ];
  const reviewRows: Array<Array<string | number>> = [];
  const reviewHistory = review?.history ?? {};
  for (const dateKey of Object.keys(reviewHistory).sort().reverse()) {
    const entry = reviewHistory[dateKey];
    if (!entry) continue;
    let sum = 0;
    let count = 0;
    const vals: Array<string | number> = reviewQuestions.map((q) => {
      const v = entry.values?.[q.id];
      if (typeof v === 'number' && Number.isFinite(v)) {
        sum += v;
        count += 1;
        return v;
      }
      return '';
    });
    const avg = count > 0 ? Math.round((sum / count) * 10) / 10 : '';
    reviewRows.push([dateKey, ...vals, avg, entry.updatedAtISO || '']);
  }

  // 9. Notas
  const noteRows = (snapshot.notes ?? []).map((n) => [
    n.sentAtISO || '',
    n.dailyObjective || '',
    Array.isArray(n.tags) ? n.tags.join(', ') : '',
    n.text || '',
  ]);

  // 10. Historial
  const historyRows = (metrics.dailyHistory ?? []).map((d) => [
    d.dateKey || '',
    d.objective || '',
    d.objectiveDone ? 'Sí' : 'No',
    `${d.priorityDone ?? 0}/${d.priorityTotal ?? 0}`,
    `${d.hourlyDone ?? 0}/${d.hourlyTotal ?? 0}`,
    d.pomodoros ?? 0,
    d.breathingCycles ?? 0,
    d.notesCount ?? 0,
  ]);

  // 11. Aprendizaje
  const learningRows = (snapshot.learningObjectives ?? [])
    .filter((item) => item && item.text?.trim())
    .map((item) => [
      getLearningDimensionLabel(item.dimension),
      item.text,
      Array.isArray(item.tags) ? item.tags.join(', ') : '',
      item.done ? 'Sí' : 'No',
    ]);

  // 12. Recurrentes
  const recurringRows = (snapshot.recurringTasks ?? [])
    .filter((t) => t && t.text?.trim())
    .map((t) => [
      t.text,
      t.timeSlot === 'para_hoy' ? 'Para hoy' : t.timeSlot || '',
      t.mode ? PLANNER_MODE_META[t.mode]?.shortLabel ?? t.mode : '',
      formatRecurringDaysLabel(t.daysOfWeek),
      t.startDate || '',
      t.endDate || '',
      t.active === false ? 'No' : 'Sí',
    ]);

  // 13. Lista_Considerar
  const considerHeaders = PLANNER_MODE_ORDER.map((m) => PLANNER_MODE_META[m].shortLabel);
  const considerBuckets: Record<string, string[]> = {};
  for (const mode of PLANNER_MODE_ORDER) {
    considerBuckets[mode] = [];
  }
  for (const item of snapshot.focusTasks ?? []) {
    if (!item || !item.text?.trim()) continue;
    const mode = considerBuckets[item.mode] ? item.mode : 'focus';
    considerBuckets[mode].push(item.text.trim());
  }
  let maxConsiderRows = 0;
  for (const mode of PLANNER_MODE_ORDER) {
    if (considerBuckets[mode].length > maxConsiderRows) {
      maxConsiderRows = considerBuckets[mode].length;
    }
  }
  const considerRows: string[][] = [];
  for (let r = 0; r < maxConsiderRows; r += 1) {
    considerRows.push(PLANNER_MODE_ORDER.map((mode) => considerBuckets[mode][r] ?? ''));
  }

  // 14. Tips
  const tipsCheckedSet = new Set(snapshot.planningTipsChecks?.checkedIds ?? []);
  const tipsDate = snapshot.planningTipsChecks?.dateKey ?? snapshot.activeDate ?? '';
  const tipsRows = (snapshot.planningTips ?? [])
    .filter((t) => t && (t.title?.trim() || t.body?.trim()))
    .map((t) => [
      t.title || '',
      t.body || '',
      t.color || '',
      tipsCheckedSet.has(t.id) ? 'Sí' : 'No',
      tipsDate,
    ]);

  // 15. Cierre_Dia
  const closingCheckedSet = new Set(snapshot.dayClosingChecks?.checkedIds ?? []);
  const closingDate = snapshot.dayClosingChecks?.dateKey ?? snapshot.activeDate ?? '';
  const closingRows = (snapshot.dayClosingItems ?? [])
    .filter((item) => item && (item.text?.trim() || item.note?.trim()))
    .map((item) => [
      item.text || '',
      item.note || '',
      closingCheckedSet.has(item.id) ? 'Sí' : 'No',
      closingDate,
    ]);

  // 16. Domingo
  const sundayRows = (snapshot.sundayChecklist ?? [])
    .filter((item) => item && item.text?.trim())
    .map((item) => [item.id, item.done ? 'Sí' : 'No', item.text]);

  // 17. Guion_PT_ES
  const dialogueRows = (snapshot.dialogueRows ?? [])
    .filter(
      (r) =>
        r &&
        (r.portuguese?.trim() || r.spanish?.trim() || r.translation?.trim())
    )
    .map((r) => [
      r.speaker || 'Speaker 1:',
      r.portuguese || '',
      r.spanish || '',
      r.translation || '',
    ]);

  // 18. Guion
  const scriptRows = (snapshot.scriptRows ?? [])
    .filter(
      (r) =>
        r &&
        (r.portuguese?.trim() || r.spanish?.trim() || r.translation?.trim())
    )
    .map((r) => [
      r.speaker || 'Speaker 1:',
      r.portuguese || '',
      r.spanish || '',
      r.translation || '',
    ]);

  // 19. Configuracion (safe non-secret preferences only)
  const configRows: Array<[string, string | number]> = [
    ['version', snapshot.version ?? 1],
    ['activeDate', snapshot.activeDate || ''],
    ['theme', snapshot.theme || 'light'],
    ['recipientEmail', snapshot.recipientEmail || ''],
    ['pomodoroMinutes', snapshot.pomodoroMinutes ?? 25],
    ['ttsEnabled', snapshot.ttsConfig?.enabled ? 'Sí' : 'No'],
    ['ttsHalfway', snapshot.ttsConfig?.halfwayMessage || ''],
    ['ttsEnd', snapshot.ttsConfig?.endMessage || ''],
    ['planPriority', snapshot.plan?.priority || ''],
    ['planOptional1', snapshot.plan?.optional1 || ''],
    ['planOptional2', snapshot.plan?.optional2 || ''],
  ];

  const worksheets = [
    buildWorksheetXml('Resumen_Hoy', ['Campo', 'Valor'], summaryRows, [190, 320]),
    buildWorksheetXml(
      'Planeador',
      ['Bloque', 'Tarea', 'Completada', 'Etiqueta', 'Recurrente', 'Nota'],
      plannerRows,
      [110, 300, 90, 100, 90, 260]
    ),
    buildWorksheetXml(
      'Planeador_Matriz',
      ['Área', 'Fila', 'Fecha', 'Tarea', 'Etiqueta'],
      matrixRows,
      [140, 60, 100, 320, 110]
    ),
    buildWorksheetXml(
      'Tareas_Areas',
      ['ID_Grupo', 'Área', 'ID_Tarea', 'Actividad', 'Modo', 'Nota', 'Hecho'],
      areaTaskRows,
      [120, 140, 120, 260, 100, 220, 70]
    ),
    buildWorksheetXml(
      'Habitos',
      ['Grupo', 'Horario', 'Hábito', 'Hecho'],
      habitRows,
      [120, 80, 340, 70]
    ),
    buildWorksheetXml(
      'Areas',
      ['Área', 'Etapa área', 'Elemento', 'Etapa elemento', 'Nota', 'Hábitos ligados'],
      growthAreaRows,
      [130, 110, 240, 110, 220, 260]
    ),
    buildWorksheetXml(
      'Objetivos_Anuales',
      ['Tipo', 'Año', 'Periodo', 'Hecho', 'Texto'],
      yearlyGoalRows,
      [90, 70, 80, 70, 320]
    ),
    buildWorksheetXml(
      'Revision_Diaria',
      reviewHeaders,
      reviewRows,
      [100, ...reviewQuestions.map(() => 130), 80, 160]
    ),
    buildWorksheetXml(
      'Notas',
      ['Fecha', 'Objetivo', 'Etiquetas', 'Texto'],
      noteRows,
      [160, 200, 150, 360]
    ),
    buildWorksheetXml(
      'Historial',
      ['Fecha', 'Objetivo', 'Hecho', 'Fundamentales', 'Por hora', 'Pomodoros', 'Respiración', 'Notas'],
      historyRows,
      [100, 240, 70, 100, 90, 90, 90, 70]
    ),
    buildWorksheetXml(
      'Aprendizaje',
      ['Dimensión', 'Objetivo', 'Tags', 'Hecho'],
      learningRows,
      [120, 320, 150, 70]
    ),
    buildWorksheetXml(
      'Recurrentes',
      ['Tarea', 'Hora', 'Modo', 'Días', 'Desde', 'Caduca', 'Activa'],
      recurringRows,
      [260, 90, 100, 140, 100, 100, 70]
    ),
    buildWorksheetXml(
      'Lista_Considerar',
      considerHeaders,
      considerRows,
      considerHeaders.map(() => 190)
    ),
    buildWorksheetXml(
      'Tips',
      ['Título', 'Texto', 'Color', 'Hecho hoy', 'Fecha'],
      tipsRows,
      [180, 320, 90, 80, 100]
    ),
    buildWorksheetXml(
      'Cierre_Dia',
      ['Tarea', 'Nota', 'Hecho hoy', 'Fecha'],
      closingRows,
      [240, 280, 80, 100]
    ),
    buildWorksheetXml(
      'Domingo',
      ['ID', 'Hecho', 'Texto'],
      sundayRows,
      [120, 70, 320]
    ),
    buildWorksheetXml(
      'Guion_PT_ES',
      ['Speaker', 'Portugués', 'Español', 'Traducción (ES -> PT)'],
      dialogueRows,
      [110, 260, 260, 260]
    ),
    buildWorksheetXml(
      'Guion',
      ['Speaker', 'Portugués', 'Español', 'Traducción (ES -> PT)'],
      scriptRows,
      [110, 260, 260, 260]
    ),
    buildWorksheetXml(
      'Configuracion',
      ['Clave', 'Valor'],
      configRows,
      [170, 340]
    ),
  ];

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
${worksheets.join('\n')}
</Workbook>`;
}
