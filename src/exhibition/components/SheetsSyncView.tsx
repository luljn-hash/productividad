import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Settings,
  Upload,
} from 'lucide-react';
import type {
  ProgramMeta,
  ProjectData,
  SheetDiffSummary,
} from '../types';
import {
  SHEET_TABS,
  rowsToCsv,
  serializeHabitsToRows,
  serializeProgramMetaToRows,
  serializeReadingsToRows,
  serializeTasksToRows,
} from '../sheetsCodec';
import {
  isSheetsSyncConfigured,
  isValidGoogleSheetUrl,
  type SheetsSyncConfig,
} from '../../utils/sheetsSync';

interface SheetsSyncViewProps {
  project: ProjectData;
  sheetsSyncConfig: SheetsSyncConfig;
  lastSyncedAt: string | null;
  lastSyncDirection: 'pull' | 'push' | null;
  syncBusy: boolean;
  syncError: string | null;
  syncNotice: string | null;
  pendingDiff: { direction: 'pull' | 'push'; summary: SheetDiffSummary } | null;
  onOpenSheetsSettings: () => void;
  onPreviewPull: () => void;
  onPreviewPush: () => void;
  onUpdateMeta: (meta: ProgramMeta) => void;
}

function downloadCsv(filename: string, rows: string[][]) {
  const csv = '\uFEFF' + rowsToCsv(rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function SheetsSyncView({
  project,
  sheetsSyncConfig,
  lastSyncedAt,
  lastSyncDirection,
  syncBusy,
  syncError,
  syncNotice,
  pendingDiff,
  onOpenSheetsSettings,
  onPreviewPull,
  onPreviewPush,
  onUpdateMeta,
}: SheetsSyncViewProps) {
  const [metaDraft, setMetaDraft] = useState<ProgramMeta>(project.meta);
  const configured = isSheetsSyncConfigured(sheetsSyncConfig);
  const sheetUrl =
    sheetsSyncConfig.sheetUrl && isValidGoogleSheetUrl(sheetsSyncConfig.sheetUrl)
      ? sheetsSyncConfig.sheetUrl.trim()
      : '';

  useEffect(() => {
    setMetaDraft(project.meta);
  }, [project.meta]);

  function handleMetaSave(e: FormEvent) {
    e.preventDefault();
    onUpdateMeta({
      ...metaDraft,
      title: metaDraft.title.trim() || project.meta.title,
    });
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Shared ANCLA Google Sheet Connection Card */}
      <section className="rounded-lg border border-[#E4E4E0] bg-white p-6 dark:border-[#2A2F36] dark:bg-[#171A1F]">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
          <div>
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-5 w-5 text-[#165B3F] dark:text-[#68C296]" />
              <h2 className="font-serif text-xl font-semibold text-[#141413] dark:text-[#F0F0EC]">
                Sincronización en el mismo documento de ANCLA
              </h2>
            </div>
            <p className="mt-1 max-w-2xl text-sm text-[#62625C] dark:text-[#9B9E96]">
              El cuaderno usa la misma hoja de Google Sheets que ya vinculaste en ANCLA, en 4
              pestañas dedicadas:{' '}
              <span className="font-mono text-xs text-[#141413] dark:text-[#F0F0EC]">
                {SHEET_TABS.TASKS}
              </span>
              ,{' '}
              <span className="font-mono text-xs text-[#141413] dark:text-[#F0F0EC]">
                {SHEET_TABS.HABITS}
              </span>
              ,{' '}
              <span className="font-mono text-xs text-[#141413] dark:text-[#F0F0EC]">
                {SHEET_TABS.READINGS}
              </span>{' '}
              y{' '}
              <span className="font-mono text-xs text-[#141413] dark:text-[#F0F0EC]">
                {SHEET_TABS.PROGRAM}
              </span>
              . No necesitas iniciar sesión aparte ni crear otro archivo.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenSheetsSettings}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-md border border-[#E4E4E0] bg-white px-3.5 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#F0F0EC] dark:hover:bg-[#262B33]"
          >
            <Settings className="h-3.5 w-3.5" />
            <span>{configured ? 'Configuración Sheets' : 'Configurar Google Sheets'}</span>
          </button>
        </div>

        {syncError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-md border border-[#9E2A2B]/30 bg-[#FAEEEE] px-4 py-3 text-sm text-[#9E2A2B] dark:border-[#E06C75]/40 dark:bg-[#2F1B1D] dark:text-[#F0A0A5]">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{syncError}</span>
          </div>
        )}

        {syncNotice && !syncError && (
          <div className="mt-4 flex items-start gap-2.5 rounded-md border border-[#165B3F]/25 bg-[#EDF4F0] px-4 py-3 text-sm text-[#165B3F] dark:border-[#68C296]/40 dark:bg-[#152B22] dark:text-[#86D7AE]">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{syncNotice}</span>
          </div>
        )}

        {!configured ? (
          <div className="mt-5 rounded-md border border-[#E4E4E0] bg-[#FAF9F7] p-5 dark:border-[#2A2F36] dark:bg-[#13161B]">
            <p className="text-sm font-medium text-[#141413] dark:text-[#F0F0EC]">
              Todavía no hay una hoja vinculada en ANCLA.
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#62625C] dark:text-[#9B9E96]">
              Tus cambios del cuaderno se guardan automáticamente en este navegador. Cuando quieras
              sincronizarlos entre dispositivos, abre la configuración de Google Sheets de ANCLA y
              pega el enlace <span className="font-mono">/exec</span> y el token de tu hoja.
            </p>
            <button
              type="button"
              onClick={onOpenSheetsSettings}
              className="mt-4 inline-flex items-center gap-2 rounded-md bg-[#1D3E78] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#16305E]"
            >
              <Settings className="h-3.5 w-3.5" />
              <span>Abrir Configuración · Google Sheets</span>
            </button>
          </div>
        ) : (
          <div className="mt-5 rounded-md border border-[#E4E4E0] bg-[#FAF9F7] p-5 dark:border-[#2A2F36] dark:bg-[#13161B]">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#165B3F] dark:text-[#68C296]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Hoja conectada desde ANCLA
                </span>
                <p className="mt-1 text-xs text-[#62625C] dark:text-[#9B9E96]">
                  Pestañas sin conflicto con ANCLA:{' '}
                  <span className="font-mono text-[#141413] dark:text-[#F0F0EC]">
                    {SHEET_TABS.TASKS} · {SHEET_TABS.HABITS} · {SHEET_TABS.READINGS} ·{' '}
                    {SHEET_TABS.PROGRAM}
                  </span>
                </p>
                {lastSyncedAt && (
                  <p className="mt-1 font-mono text-[11px] text-[#62625C] tabular-nums dark:text-[#9B9E96]">
                    Última sincronización del cuaderno:{' '}
                    {new Date(lastSyncedAt).toLocaleString('es-ES')} (
                    {lastSyncDirection === 'pull' ? 'descargado de Sheets' : 'enviado a Sheets'})
                  </p>
                )}
              </div>

              {sheetUrl && (
                <a
                  href={sheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-[#E4E4E0] bg-white px-3 py-1.5 text-xs font-medium text-[#1D3E78] hover:bg-[#EEF2F8] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#8AB4F8] dark:hover:bg-[#1E2A3D]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Abrir hoja de Google</span>
                </a>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2.5 border-t border-[#E4E4E0] pt-4 dark:border-[#2A2F36]">
              <button
                type="button"
                disabled={syncBusy}
                onClick={onPreviewPull}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#1D3E78] bg-white px-4 py-2 text-xs font-medium text-[#1D3E78] transition-colors hover:bg-[#EEF2F8] disabled:opacity-60 dark:border-[#5E93F0]/70 dark:bg-[#171A1F] dark:text-[#8AB4F8] dark:hover:bg-[#1E2A3D]"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${syncBusy ? 'animate-spin' : ''}`} />
                <span>Revisar y traer cambios</span>
              </button>

              <button
                type="button"
                disabled={syncBusy}
                onClick={onPreviewPush}
                className="inline-flex items-center gap-1.5 rounded-md bg-[#1D3E78] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#16305E] disabled:opacity-60"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Revisar y enviar cambios</span>
              </button>

              <p className="w-full pt-1 text-[11px] leading-relaxed text-[#62625C] dark:text-[#9B9E96]">
                Siempre te mostramos el resumen de diferencias antes de sobrescribir. Si tu script
                anterior aún no reconoce <span className="font-mono">Expo_*</span>, copia el código
                actualizado desde <strong className="font-medium">Configuración → Google Sheets</strong>{' '}
                y crea una <strong className="font-medium">Nueva versión</strong> en Apps Script.
              </p>
            </div>

            {pendingDiff && (
              <div className="mt-4 rounded-md border border-[#1D3E78]/25 bg-white p-3.5 text-xs text-[#141413] dark:border-[#5E93F0]/40 dark:bg-[#171A1F] dark:text-[#F0F0EC]">
                <p className="font-semibold text-[#1D3E78] dark:text-[#8AB4F8]">
                  Resumen pendiente de confirmar (
                  {pendingDiff.direction === 'pull' ? 'Traer de Sheets' : 'Enviar a Sheets'}):
                </p>
                <p className="mt-1 font-mono tabular-nums text-[#464642] dark:text-[#C8C8C0]">
                  +{pendingDiff.summary.tasksAdded} nuevas · ~{pendingDiff.summary.tasksUpdated}{' '}
                  editadas · −{pendingDiff.summary.tasksRemoved} quitadas ·{' '}
                  {pendingDiff.summary.habitsChanged} hábitos ·{' '}
                  {pendingDiff.summary.readingsChanged} lecturas
                </p>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Program Metadata & Educational Link Settings */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleMetaSave}
          className="rounded-lg border border-[#E4E4E0] bg-white p-6 dark:border-[#2A2F36] dark:bg-[#171A1F] lg:col-span-8"
        >
          <h3 className="font-serif text-lg font-semibold text-[#141413] dark:text-[#F0F0EC]">
            Datos del proyecto y programa educativo
          </h3>
          <p className="mt-0.5 text-xs text-[#62625C] dark:text-[#9B9E96]">
            Esta información define el rango anual del cronograma y se guarda en la pestaña{' '}
            <span className="font-mono">{SHEET_TABS.PROGRAM}</span>.
          </p>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label
                htmlFor="meta-title"
                className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]"
              >
                Nombre de la exposición / proyecto
              </label>
              <input
                id="meta-title"
                type="text"
                value={metaDraft.title}
                onChange={(e) => setMetaDraft({ ...metaDraft, title: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-inst"
                className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]"
              >
                Institución o programa educativo
              </label>
              <input
                id="meta-inst"
                type="text"
                value={metaDraft.educationalInstitution}
                onChange={(e) =>
                  setMetaDraft({ ...metaDraft, educationalInstitution: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-curator"
                className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]"
              >
                Tutoría o curaduría
              </label>
              <input
                id="meta-curator"
                type="text"
                value={metaDraft.curatorOrTutor}
                onChange={(e) => setMetaDraft({ ...metaDraft, curatorOrTutor: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-start"
                className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]"
              >
                Inicio del ciclo anual
              </label>
              <input
                id="meta-start"
                type="date"
                value={metaDraft.academicCycleStart}
                onChange={(e) =>
                  setMetaDraft({ ...metaDraft, academicCycleStart: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 font-mono text-xs text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-expo"
                className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]"
              >
                Fecha de inauguración / exposición
              </label>
              <input
                id="meta-expo"
                type="date"
                value={metaDraft.exhibitionDate}
                onChange={(e) => setMetaDraft({ ...metaDraft, exhibitionDate: e.target.value })}
                className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 font-mono text-xs text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-end"
                className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]"
              >
                Cierre del ciclo anual
              </label>
              <input
                id="meta-end"
                type="date"
                value={metaDraft.academicCycleEnd}
                onChange={(e) =>
                  setMetaDraft({ ...metaDraft, academicCycleEnd: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 font-mono text-xs text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              />
            </div>
            <div>
              <label
                htmlFor="meta-anchor"
                className="block text-xs font-medium text-[#62625C] dark:text-[#9B9E96]"
              >
                Fecha ancla (síndrome del estudiante)
              </label>
              <input
                id="meta-anchor"
                type="date"
                value={metaDraft.studentSyndromeAnchorDate}
                onChange={(e) =>
                  setMetaDraft({ ...metaDraft, studentSyndromeAnchorDate: e.target.value })
                }
                className="mt-1 w-full rounded-md border border-[#E4E4E0] bg-white px-3 py-2 font-mono text-xs text-[#141413] focus:border-[#1D3E78] focus:outline-none dark:border-[#2A2F36] dark:bg-[#0F1114] dark:text-[#F0F0EC] dark:focus:border-[#5E93F0]"
              />
            </div>
          </div>

          <button
            type="submit"
            className="mt-5 rounded-md bg-[#1D3E78] px-4 py-2 text-sm font-medium text-white hover:bg-[#16305E]"
          >
            Guardar datos del programa
          </button>
        </form>

        {/* Local CSV Backup / Export */}
        <aside className="rounded-lg border border-[#E4E4E0] bg-white p-6 dark:border-[#2A2F36] dark:bg-[#171A1F] lg:col-span-4">
          <h3 className="font-serif text-lg font-semibold text-[#141413] dark:text-[#F0F0EC]">
            Respaldo CSV
          </h3>
          <p className="mt-1 text-xs leading-relaxed text-[#62625C] dark:text-[#9B9E96]">
            Descarga copias planas de cada pestaña compatibles con Google Sheets o Excel.
          </p>
          <div className="mt-4 flex flex-col gap-2">
            {[
              { label: `${SHEET_TABS.TASKS}.csv`, rows: serializeTasksToRows(project.tasks) },
              { label: `${SHEET_TABS.HABITS}.csv`, rows: serializeHabitsToRows(project.habits) },
              { label: `${SHEET_TABS.READINGS}.csv`, rows: serializeReadingsToRows(project.readings) },
              {
                label: `${SHEET_TABS.PROGRAM}.csv`,
                rows: serializeProgramMetaToRows(project.meta),
              },
            ].map((item) => (
              <button
                key={item.label}
                type="button"
                onClick={() => downloadCsv(item.label, item.rows)}
                className="flex items-center justify-between rounded-md border border-[#E4E4E0] px-3.5 py-2 text-xs font-medium text-[#141413] transition-colors hover:bg-[#F5F5F3] dark:border-[#2A2F36] dark:bg-[#1C2026] dark:text-[#F0F0EC] dark:hover:bg-[#262B33]"
              >
                <span className="font-mono">{item.label}</span>
                <Download className="h-3.5 w-3.5 text-[#62625C] dark:text-[#9B9E96]" />
              </button>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
}
