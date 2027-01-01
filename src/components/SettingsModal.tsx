import { useEffect, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  CloudDownload,
  CloudUpload,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  RefreshCw,
  Smartphone,
  Trash2,
  X,
} from 'lucide-react';
import {
  SHEETS_TOKEN_PLACEHOLDER,
  SheetsSyncConfig,
  buildAppsScriptCode,
  buildShareableSyncLink,
  generateSecureToken,
  isSheetsSyncConfigured,
  isValidAppsScriptUrl,
  isValidGoogleSheetUrl,
  pingSheetsEndpoint,
} from '../utils/sheetsSync';

interface SettingsModalProps {
  isOpen: boolean;
  config: SheetsSyncConfig;
  isSyncing: boolean;
  remoteSyncBlocked?: boolean;
  remoteSyncError?: string | null;
  onClose: () => void;
  onSaveConfig: (next: Partial<SheetsSyncConfig>) => void;
  onDisconnect: () => void;
  onPushNow: (overrideConfig?: SheetsSyncConfig) => Promise<{
    ok: boolean;
    message: string;
  }>;
  onPullNow: (overrideConfig?: SheetsSyncConfig) => Promise<{
    ok: boolean;
    message: string;
  }>;
  onRetryRemoteCheck?: () => void;
  onExportFullSheet: () => { ok: boolean; message: string };
}

function formatSyncTimestamp(iso: string | null): string {
  if (!iso) return '';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toLocaleString('es-MX', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function SettingsModal({
  isOpen,
  config,
  isSyncing,
  remoteSyncBlocked = false,
  remoteSyncError = null,
  onClose,
  onSaveConfig,
  onDisconnect,
  onPushNow,
  onPullNow,
  onRetryRemoteCheck,
  onExportFullSheet,
}: SettingsModalProps) {
  const [endpointUrl, setEndpointUrl] = useState(config.endpointUrl);
  const [token, setToken] = useState(config.token);
  const [sheetUrl, setSheetUrl] = useState(config.sheetUrl ?? '');
  const [autoPushEnabled, setAutoPushEnabled] = useState(config.autoPushEnabled);
  const [autoPullEnabled, setAutoPullEnabled] = useState(config.autoPullEnabled);
  const [showToken, setShowToken] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [confirmPullOpen, setConfirmPullOpen] = useState(false);
  const [busyAction, setBusyAction] = useState<'ping' | 'push' | 'pull' | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'ok' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setEndpointUrl(config.endpointUrl);
    setToken(config.token);
    setSheetUrl(config.sheetUrl ?? '');
    setAutoPushEnabled(config.autoPushEnabled);
    setAutoPullEnabled(config.autoPullEnabled);
    setConfirmPullOpen(false);
    setFeedback(null);
  }, [
    isOpen,
    config.endpointUrl,
    config.token,
    config.sheetUrl,
    config.autoPushEnabled,
    config.autoPullEnabled,
  ]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (confirmPullOpen) {
          setConfirmPullOpen(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, confirmPullOpen, onClose]);

  if (!isOpen) return null;

  const trimmedUrl = endpointUrl.trim();
  const trimmedToken = token.trim();
  const trimmedSheetUrl = sheetUrl.trim();
  const urlInvalid = trimmedUrl.length > 0 && !isValidAppsScriptUrl(trimmedUrl);
  const sheetUrlInvalid =
    trimmedSheetUrl.length > 0 && !isValidGoogleSheetUrl(trimmedSheetUrl);
  const tokenTooShort =
    trimmedToken.length > 0 &&
    (trimmedToken.length < 8 || trimmedToken === SHEETS_TOKEN_PLACEHOLDER);

  const draftConfig: SheetsSyncConfig = {
    endpointUrl: trimmedUrl,
    token: trimmedToken,
    sheetUrl: isValidGoogleSheetUrl(trimmedSheetUrl) ? trimmedSheetUrl : '',
    autoPushEnabled,
    autoPullEnabled,
    lastPushISO: config.lastPushISO,
    lastPullISO: config.lastPullISO,
    lastRemoteUpdatedAtISO: config.lastRemoteUpdatedAtISO,
    lastLocalEditISO: config.lastLocalEditISO,
  };
  const draftReady = isSheetsSyncConfigured(draftConfig);
  const savedReady = isSheetsSyncConfigured(config);
  const busy = isSyncing || busyAction !== null;

  const scriptCode = buildAppsScriptCode(trimmedToken);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (trimmedUrl && !isValidAppsScriptUrl(trimmedUrl)) {
      setFeedback({
        tone: 'error',
        text: 'El enlace debe empezar con https://script.google.com/macros/ y terminar en /exec.',
      });
      return;
    }
    if (trimmedToken && tokenTooShort) {
      setFeedback({
        tone: 'error',
        text: 'El token debe tener al menos 8 caracteres.',
      });
      return;
    }
    if ((trimmedUrl && !trimmedToken) || (!trimmedUrl && trimmedToken)) {
      setFeedback({
        tone: 'error',
        text: 'Completa tanto el enlace como el token para activar la conexión.',
      });
      return;
    }
    if (sheetUrlInvalid) {
      setFeedback({
        tone: 'error',
        text: 'El enlace de la hoja debe empezar con https://docs.google.com/spreadsheets/.',
      });
      return;
    }
    const credentialsChanged =
      trimmedUrl !== config.endpointUrl || trimmedToken !== config.token;
    onSaveConfig({
      endpointUrl: trimmedUrl,
      token: trimmedToken,
      sheetUrl: trimmedSheetUrl,
      autoPushEnabled,
      autoPullEnabled,
    });
    setFeedback({
      tone: 'ok',
      text: trimmedUrl
        ? credentialsChanged && autoPullEnabled
          ? 'Conexión guardada. Primero revisaremos tu hoja en Google Sheets para cargar tus datos sin sobrescribir nada.'
          : autoPushEnabled
            ? 'Conexión guardada. Tus cambios se respaldarán hacia Google Sheets y puedes cargar manualmente cuando quieras.'
            : autoPullEnabled
              ? 'Conexión guardada. Se revisará tu hoja automáticamente.'
              : 'Conexión guardada. La sincronización automática está en pausa.'
        : 'Preferencias guardadas.',
    });
  };

  const handleGenerateToken = () => {
    try {
      const nextToken = generateSecureToken(24);
      setToken(nextToken);
      setShowToken(true);
      setFeedback({
        tone: 'ok',
        text: 'Token generado. Cópialo dentro del código de Apps Script y guarda la conexión.',
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        text: err instanceof Error ? err.message : 'No se pudo generar un token.',
      });
    }
  };

  const handlePing = async () => {
    setBusyAction('ping');
    setFeedback(null);
    const res = await pingSheetsEndpoint(draftConfig);
    setBusyAction(null);
    if (res.ok && res.spreadsheetUrl) {
      setSheetUrl(res.spreadsheetUrl);
      onSaveConfig({ sheetUrl: res.spreadsheetUrl });
    }
    setFeedback({ tone: res.ok ? 'ok' : 'error', text: res.message });
  };

  const handlePushNow = async () => {
    setBusyAction('push');
    setFeedback(null);
    onSaveConfig({
      endpointUrl: trimmedUrl,
      token: trimmedToken,
      sheetUrl: draftConfig.sheetUrl,
      autoPushEnabled,
      autoPullEnabled,
    });
    const res = await onPushNow(draftConfig);
    setBusyAction(null);
    setFeedback({ tone: res.ok ? 'ok' : 'error', text: res.message });
  };

  const handleConfirmPull = async () => {
    setConfirmPullOpen(false);
    setBusyAction('pull');
    setFeedback(null);
    onSaveConfig({
      endpointUrl: trimmedUrl,
      token: trimmedToken,
      sheetUrl: draftConfig.sheetUrl,
      autoPushEnabled,
      autoPullEnabled,
    });
    const res = await onPullNow(draftConfig);
    setBusyAction(null);
    setFeedback({ tone: res.ok ? 'ok' : 'error', text: res.message });
  };

  const handleCopyShareLink = async () => {
    const baseUrl = `${window.location.origin}${window.location.pathname}`;
    const link = buildShareableSyncLink(baseUrl, draftConfig);
    if (!link) {
      setFeedback({
        tone: 'error',
        text: 'Primero completa un enlace /exec válido y un token de al menos 8 caracteres.',
      });
      return;
    }
    try {
      await navigator.clipboard.writeText(link);
      setCopiedShareLink(true);
      setFeedback({
        tone: 'ok',
        text: 'Enlace copiado. Envíalo por AirDrop, Mensajes o Notas a tu iPhone/Mac y ábrelo una vez para vincular al instante.',
      });
      window.setTimeout(() => setCopiedShareLink(false), 2600);
    } catch {
      setFeedback({
        tone: 'error',
        text: 'No se pudo copiar el enlace automáticamente.',
      });
    }
  };

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(scriptCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2400);
    } catch {
      setFeedback({
        tone: 'error',
        text: 'No se pudo copiar automáticamente. Selecciona el texto del código manualmente.',
      });
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#2D312E]/35 backdrop-blur-[2px] p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
      data-testid="settings-modal"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onClose();
        }
      }}
    >
      <div className="w-full sm:max-w-2xl max-h-[92vh] flex flex-col bg-white rounded-t-3xl sm:rounded-3xl border border-[#E7E3DA] shadow-2xl overflow-hidden animate-gentle-in">
        {/* Header */}
        <div className="px-5 pt-5 pb-3.5 border-b border-[#F0ECE3] flex items-start justify-between gap-3">
          <div>
            <h2
              id="settings-modal-title"
              className="font-display text-xl font-medium text-[#2D312E]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Configuración · Google Sheets
            </h2>
            <p className="text-xs text-[#656C67] mt-0.5 leading-relaxed">
              Sincroniza tus cambios entre iPhone y Mac en casi tiempo real usando tu documento de Google Sheets (Apps Script), sin inicio de sesión.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar configuración"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-full hover:bg-[#F5F2EB] text-[#656C67] cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {/* Full multi-tab workbook export (works offline without Google Sheets config) */}
          <div className="rounded-2xl bg-[#ECF2EE] border border-[#C9D9CE] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5 min-w-0 flex-1">
              <p className="text-xs font-semibold text-[#2F4A39]">
                Exportar todo el Sheet
              </p>
              <p className="text-[11px] text-[#466351] leading-snug">
                Descarga todas las pestañas (planeador, matriz, áreas, hábitos, revisión, cierre, notas y más) en un archivo .xls listo para abrir o subir a Google Sheets.
              </p>
            </div>
            <button
              type="button"
              data-testid="sheets-export-all-btn"
              onClick={() => {
                const res = onExportFullSheet();
                setFeedback({
                  tone: res.ok ? 'ok' : 'error',
                  text: res.message,
                });
              }}
              className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] text-xs font-medium px-4 cursor-pointer whitespace-nowrap shrink-0"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar todo (.xls)</span>
            </button>
          </div>

          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="space-y-1.5">
              <label
                htmlFor="sheets-endpoint-url"
                className="block text-xs font-semibold text-[#2D312E]"
              >
                Enlace de Google Apps Script (/exec)
              </label>
              <input
                id="sheets-endpoint-url"
                data-testid="sheets-url-input"
                type="url"
                value={endpointUrl}
                onChange={(e) => {
                  setEndpointUrl(e.target.value);
                  setFeedback(null);
                }}
                placeholder="https://script.google.com/macros/s/.../exec"
                className={`w-full min-h-[42px] rounded-2xl border bg-[#FAF8F4] px-3.5 py-2 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none ${
                  urlInvalid
                    ? 'border-[#C97B63] focus:border-[#B4533C]'
                    : 'border-[#E5E1D8] focus:border-[#6B8E78]'
                }`}
              />
              {urlInvalid ? (
                <p className="text-[11px] text-[#9A422B]">
                  Debe ser un enlace HTTPS de Google Apps Script (script.google.com/macros/...).
                </p>
              ) : null}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sheets-token-input"
                  className="block text-xs font-semibold text-[#2D312E]"
                >
                  Token secreto
                </label>
                <button
                  type="button"
                  data-testid="sheets-generate-token-btn"
                  onClick={handleGenerateToken}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#466351] hover:text-[#2D312E] cursor-pointer"
                >
                  <KeyRound className="w-3 h-3" aria-hidden="true" />
                  <span>Generar token</span>
                </button>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative flex-1 min-w-0">
                  <input
                    id="sheets-token-input"
                    data-testid="sheets-token-input"
                    type={showToken ? 'text' : 'password'}
                    autoComplete="off"
                    value={token}
                    onChange={(e) => {
                      setToken(e.target.value);
                      setFeedback(null);
                    }}
                    placeholder="Ej. ancla_..."
                    className={`w-full min-h-[42px] rounded-2xl border bg-[#FAF8F4] pl-3.5 pr-10 py-2 font-mono text-xs text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none ${
                      tokenTooShort
                        ? 'border-[#C97B63] focus:border-[#B4533C]'
                        : 'border-[#E5E1D8] focus:border-[#6B8E78]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowToken((prev) => !prev)}
                    aria-label={showToken ? 'Ocultar token' : 'Mostrar token'}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 rounded-full text-[#656C67] hover:text-[#2D312E] cursor-pointer"
                  >
                    {showToken ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>
              <p className="text-[11px] text-[#757C77] leading-snug">
                Se guarda solo en este dispositivo para poder enviar tus cambios automáticamente. Nunca se incluye en tus respaldos ni en los datos enviados a la hoja.
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="sheets-direct-url"
                  className="block text-xs font-semibold text-[#2D312E]"
                >
                  Enlace directo a tu Google Sheet (opcional)
                </label>
                {isValidGoogleSheetUrl(trimmedSheetUrl) ? (
                  <a
                    href={trimmedSheetUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    data-testid="sheets-modal-open-link"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#466351] hover:text-[#2D312E]"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    <span>Abrir hoja</span>
                  </a>
                ) : null}
              </div>
              <input
                id="sheets-direct-url"
                data-testid="sheets-direct-url-input"
                type="url"
                value={sheetUrl}
                onChange={(e) => {
                  setSheetUrl(e.target.value);
                  setFeedback(null);
                }}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className={`w-full min-h-[42px] rounded-2xl border bg-[#FAF8F4] px-3.5 py-2 text-xs sm:text-sm text-[#2D312E] placeholder:text-[#A39E93] focus:outline-none ${
                  sheetUrlInvalid
                    ? 'border-[#C97B63] focus:border-[#B4533C]'
                    : 'border-[#E5E1D8] focus:border-[#6B8E78]'
                }`}
              />
              {sheetUrlInvalid ? (
                <p className="text-[11px] text-[#9A422B]">
                  Usa un enlace válido de Google Sheets (docs.google.com/spreadsheets/...).
                </p>
              ) : (
                <p className="text-[11px] text-[#757C77] leading-snug">
                  Se llena automáticamente al probar o sincronizar con el script actualizado, o puedes pegarlo manualmente para tener el botón de acceso rápido arriba.
                </p>
              )}
            </div>

            <label className="flex items-start gap-2.5 rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                data-testid="sheets-autopush-toggle"
                checked={autoPushEnabled}
                onChange={(e) => setAutoPushEnabled(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#6B8E78] cursor-pointer shrink-0"
              />
              <span className="space-y-0.5 text-xs leading-snug">
                <span className="block font-medium text-[#2D312E]">
                  Enviar cada cambio en automático hacia Google Sheets
                </span>
                <span className="block text-[11px] text-[#656C67]">
                  Espera un momento tras cada edición para agrupar cambios.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-3.5 py-2.5 cursor-pointer">
              <input
                type="checkbox"
                data-testid="sheets-autopull-toggle"
                checked={autoPullEnabled}
                onChange={(e) => setAutoPullEnabled(e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-[#6B8E78] cursor-pointer shrink-0"
              />
              <span className="space-y-0.5 text-xs leading-snug">
                <span className="block font-medium text-[#2D312E]">
                  Descargar cambios automáticamente (opcional)
                </span>
                <span className="block text-[11px] text-[#656C67]">
                  Desactivado por defecto. Usa «Traer desde Sheets» cuando quieras traer cambios de otro dispositivo.
                </span>
              </span>
            </label>

            {savedReady && remoteSyncBlocked ? (
              <div
                role="status"
                data-testid="sheets-pull-first-blocked"
                className="rounded-2xl bg-[#FAF0EC] border border-[#E4C2B7] px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-[#7A3220]"
              >
                <span className="leading-snug flex-1 min-w-0 space-y-1">
                  <span className="block">
                    No se pudo revisar tu hoja todavía. La subida automática está en pausa para no sobrescribir tus datos en la nube.
                  </span>
                  {remoteSyncError ? (
                    <span
                      data-testid="sheets-pull-first-error-detail"
                      className="block text-[11px] opacity-90"
                    >
                      Motivo: {remoteSyncError}
                    </span>
                  ) : null}
                </span>
                {onRetryRemoteCheck ? (
                  <button
                    type="button"
                    data-testid="sheets-retry-check-btn"
                    onClick={onRetryRemoteCheck}
                    disabled={busy}
                    className="min-h-[34px] inline-flex items-center gap-1 rounded-full bg-white border border-[#E4C2B7] hover:bg-[#FAF8F4] disabled:opacity-50 px-3 text-[11px] font-semibold text-[#9A422B] cursor-pointer shrink-0 whitespace-nowrap"
                  >
                    <RefreshCw className="w-3 h-3" aria-hidden="true" />
                    <span>Reintentar</span>
                  </button>
                ) : null}
              </div>
            ) : null}

            {feedback ? (
              <div
                role="status"
                data-testid="sheets-feedback"
                className={`rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                  feedback.tone === 'ok'
                    ? 'bg-[#ECF2EE] border-[#C9D9CE] text-[#2F4A39]'
                    : 'bg-[#FAF0EC] border-[#E4C2B7] text-[#7A3220]'
                }`}
              >
                {feedback.text}
              </div>
            ) : null}

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="submit"
                data-testid="sheets-save-btn"
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#6B8E78] hover:bg-[#587864] text-white text-xs font-medium px-4 cursor-pointer whitespace-nowrap"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Guardar conexión</span>
              </button>

              <button
                type="button"
                data-testid="sheets-ping-btn"
                disabled={!draftReady || busy}
                onClick={handlePing}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-[#D8D3C8] bg-[#FAF8F4] hover:bg-[#EFECE4] disabled:opacity-45 text-[#2D312E] text-xs font-medium px-3.5 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#587864] ${
                    busyAction === 'ping' ? 'animate-spin' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>Probar conexión</span>
              </button>

              <button
                type="button"
                data-testid="sheets-push-btn"
                disabled={!draftReady || busy}
                onClick={handlePushNow}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-[#C9D9CE] bg-[#ECF2EE] hover:bg-[#DFEBE3] disabled:opacity-45 text-[#2F4A39] text-xs font-medium px-3.5 cursor-pointer whitespace-nowrap"
              >
                <CloudUpload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyAction === 'push' ? 'Enviando...' : 'Enviar ahora'}</span>
              </button>

              <button
                type="button"
                data-testid="sheets-pull-btn"
                disabled={!draftReady || busy}
                onClick={() => setConfirmPullOpen(true)}
                className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full bg-[#2D312E] hover:bg-[#1F2220] disabled:opacity-45 text-[#F7F5F0] text-xs font-medium px-3.5 cursor-pointer whitespace-nowrap"
              >
                <CloudDownload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{busyAction === 'pull' ? 'Cargando...' : 'Traer desde Sheets'}</span>
              </button>
            </div>

            {draftReady ? (
              <div className="rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0 flex-1">
                  <p className="text-xs font-semibold text-[#2D312E]">
                    Vincular otro dispositivo en 1 toque
                  </p>
                  <p className="text-[11px] text-[#656C67] leading-snug">
                    Copia un enlace privado para enviarlo por AirDrop, Mensajes o Notas a tu iPhone o Mac. Al abrirlo se configura solo y borra el token de la barra de direcciones.
                  </p>
                </div>
                <button
                  type="button"
                  data-testid="sheets-copy-share-link-btn"
                  onClick={handleCopyShareLink}
                  className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-[#C9D9CE] bg-white hover:bg-[#ECF2EE] text-[#2F4A39] text-xs font-medium px-3.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copiedShareLink ? (
                    <>
                      <Check className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                      <span>Enlace copiado</span>
                    </>
                  ) : (
                    <>
                      <Smartphone className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                      <span>Copiar enlace iPhone / Mac</span>
                    </>
                  )}
                </button>
              </div>
            ) : null}
          </form>

          {/* Explicit confirmation before replacing local data from Google Sheets */}
          {confirmPullOpen ? (
            <div
              data-testid="sheets-pull-confirm"
              className="rounded-2xl bg-[#F2EFE7] border border-[#DFD8C8] p-3.5 space-y-2.5"
            >
              <p className="text-xs font-medium text-[#2D312E] leading-relaxed">
                ¿Reemplazar los datos actuales de esta página con la versión guardada en Google Sheets?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  data-testid="sheets-pull-confirm-yes"
                  onClick={handleConfirmPull}
                  className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-[#2D312E] hover:bg-[#1F2220] text-[#F7F5F0] text-xs font-medium px-3.5 cursor-pointer"
                >
                  <span>Sí, reemplazar datos locales</span>
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmPullOpen(false)}
                  className="min-h-[36px] inline-flex items-center rounded-full border border-[#D8D3C8] bg-white hover:bg-[#FAF8F4] text-[#4B514D] text-xs font-medium px-3.5 cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </div>
          ) : null}

          {/* Last sync timestamps + disconnect */}
          {(config.lastPushISO || config.lastPullISO || savedReady) ? (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#F0ECE3] text-[11px] text-[#656C67]">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                {config.lastPushISO ? (
                  <span>Último envío: {formatSyncTimestamp(config.lastPushISO)}</span>
                ) : null}
                {config.lastPullISO ? (
                  <span>Última carga: {formatSyncTimestamp(config.lastPullISO)}</span>
                ) : null}
              </div>

              {savedReady ? (
                <button
                  type="button"
                  data-testid="sheets-disconnect-btn"
                  onClick={() => {
                    onDisconnect();
                    setEndpointUrl('');
                    setToken('');
                    setSheetUrl('');
                    setFeedback({
                      tone: 'ok',
                      text: 'Hoja desconectada y token borrado de este dispositivo.',
                    });
                  }}
                  className="inline-flex items-center gap-1 text-[#757C77] hover:text-[#9A422B] cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                  <span>Desconectar y borrar token</span>
                </button>
              ) : null}
            </div>
          ) : null}

          {/* Collapsible Apps Script Setup Guide */}
          <div className="pt-2 border-t border-[#F0ECE3]">
            <button
              type="button"
              data-testid="sheets-guide-toggle"
              aria-expanded={guideOpen}
              onClick={() => setGuideOpen((prev) => !prev)}
              className="w-full flex items-center justify-between gap-2 text-xs font-semibold text-[#466351] hover:text-[#2D312E] py-1 cursor-pointer"
            >
              <span>Ver guía y código de Apps Script para ligar tu hoja</span>
              {guideOpen ? (
                <ChevronUp className="w-4 h-4 shrink-0" aria-hidden="true" />
              ) : (
                <ChevronDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              )}
            </button>

            {guideOpen ? (
              <div
                data-testid="sheets-guide-panel"
                className="mt-2.5 space-y-3 rounded-2xl bg-[#FAF8F4] border border-[#EDE9DF] p-3.5"
              >
                <ol className="list-decimal list-inside space-y-1.5 text-xs text-[#4B514D] leading-relaxed">
                  <li>Abre tu hoja de Google Sheets y entra a <strong>Extensiones → Apps Script</strong>.</li>
                  <li>Borra el código de ejemplo, pega el código de abajo, confirma que <strong>SECRET_TOKEN</strong> tenga tu token (no <code>PON_TU_TOKEN_AQUI</code>) y guarda.</li>
                  <li>Pulsa <strong>Implementar → Nueva implementación</strong> (o <strong>Administrar implementaciones → lápiz → Nueva versión</strong> si ya existía), elige <strong>Aplicación web</strong>, <strong>Ejecutar como: Yo</strong> y <strong>Quién tiene acceso: Cualquier persona</strong>.</li>
                  <li>Copia el enlace que termina en <strong>/exec</strong> y pégalo arriba con el mismo token.</li>
                  <li><strong>Opcional (más rápido):</strong> si ya tenías el script, vuelve a pegarlo y guarda una <strong>Nueva versión</strong> para activar el chequeo ligero de cambios cada 12 s.</li>
                </ol>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] text-[#656C67]">
                    {trimmedToken
                      ? 'El código copiado ya incluye tu token actual.'
                      : 'Genera o escribe un token arriba para incluirlo automáticamente.'}
                  </span>
                  <button
                    type="button"
                    data-testid="sheets-copy-script-btn"
                    onClick={handleCopyCode}
                    className="min-h-[34px] inline-flex items-center gap-1.5 rounded-full bg-white border border-[#D8D3C8] hover:bg-[#EFECE4] px-3 text-xs font-medium text-[#2D312E] cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#587864]" aria-hidden="true" />
                        <span>Copiar código</span>
                      </>
                    )}
                  </button>
                </div>

                <pre className="max-h-56 overflow-auto rounded-xl bg-white border border-[#E5E1D8] p-3 text-[11px] font-mono leading-relaxed text-[#2D312E] whitespace-pre">
                  <code>{scriptCode}</code>
                </pre>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  );
}
