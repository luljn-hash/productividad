import assert from 'node:assert/strict';
import test from 'node:test';
import { createDefaultCompass, createDefaultTtsConfig } from './anclaLogic';
import { createDefaultMetrics, createEmptyYearlyGoals } from './dashboardBackup';
import { createDefaultDayReviewState } from './dayReview';
import { createEmptyHabitColumns } from './habitColumns';
import {
  AnclaSyncSnapshot,
  SHEETS_TOKEN_PLACEHOLDER,
  buildAppsScriptCode,
  buildShareableSyncLink,
  buildSheetsSyncPayload,
  canAutoPush,
  chunkJsonString,
  generateSecureToken,
  isSheetsSyncConfigured,
  isValidAppsScriptUrl,
  isValidGoogleSheetUrl,
  parseShareableSyncHash,
  sanitizeImportedSyncState,
  sanitizeSheetAreaTaskRows,
  sanitizeSheetsSyncConfig,
  shouldApplyRemoteSnapshot,
  unchunkJsonString,
} from './sheetsSync';

function makeSnapshot(): AnclaSyncSnapshot {
  return {
    version: 1,
    updatedAtISO: '2026-12-22T12:00:00.000Z',
    activeDate: '2026-12-22',
    theme: 'light',
    recipientEmail: 'ejemplo@correo.com',
    pomodoroMinutes: 25,
    compass: createDefaultCompass(),
    plan: { priority: 'Bloque focus', optional1: '', optional2: '' },
    ttsConfig: createDefaultTtsConfig(),
    priorityHabits: [{ id: 'p1', text: 'Agua', done: true }],
    hourlyHabits: [],
    notes: [],
    plannerEntries: { '09:00': { text: 'Escribir', done: false, mode: 'focus' } },
    yearlyGoals: createEmptyYearlyGoals(),
    metrics: createDefaultMetrics(),
    sundayChecklist: [],
    dayReview: createDefaultDayReviewState('2026-12-22'),
    habitColumns: createEmptyHabitColumns(),
  };
}

test('isValidAppsScriptUrl accepts only https Google Apps Script macro endpoints', () => {
  assert.equal(
    isValidAppsScriptUrl('https://script.google.com/macros/s/AKfycb123/exec'),
    true
  );
  assert.equal(
    isValidAppsScriptUrl('https://script.googleusercontent.com/macros/echo?user_content_key=abc'),
    true
  );
  assert.equal(isValidAppsScriptUrl('http://script.google.com/macros/s/abc/exec'), false);
  assert.equal(isValidAppsScriptUrl('https://evil.example/macros/s/abc/exec'), false);
  assert.equal(isValidAppsScriptUrl('https://script.google.com/home'), false);
  assert.equal(isValidAppsScriptUrl('javascript:alert(1)'), false);
  assert.equal(isValidAppsScriptUrl(''), false);
});

test('generateSecureToken produces unique high-entropy tokens', () => {
  const t1 = generateSecureToken(24);
  const t2 = generateSecureToken(24);
  assert.ok(t1.startsWith('ancla_'));
  assert.ok(t1.length >= 50);
  assert.notEqual(t1, t2);
});

test('isSheetsSyncConfigured rejects empty, short, or placeholder tokens', () => {
  const url = 'https://script.google.com/macros/s/abc123/exec';
  assert.equal(
    isSheetsSyncConfigured({
      endpointUrl: url,
      token: 'short',
      autoPushEnabled: true,
      autoPullEnabled: true,
      lastPushISO: null,
      lastPullISO: null,
      lastRemoteUpdatedAtISO: null,
      lastLocalEditISO: null,
    }),
    false
  );
  assert.equal(
    isSheetsSyncConfigured({
      endpointUrl: url,
      token: SHEETS_TOKEN_PLACEHOLDER,
      autoPushEnabled: true,
      autoPullEnabled: true,
      lastPushISO: null,
      lastPullISO: null,
      lastRemoteUpdatedAtISO: null,
      lastLocalEditISO: null,
    }),
    false
  );
  assert.equal(
    isSheetsSyncConfigured({
      endpointUrl: url,
      token: 'ancla_validtoken123456',
      autoPushEnabled: true,
      autoPullEnabled: true,
      lastPushISO: null,
      lastPullISO: null,
      lastRemoteUpdatedAtISO: null,
      lastLocalEditISO: null,
    }),
    true
  );
});

test('buildSheetsSyncPayload keeps token at top level and never nests secrets in state', () => {
  const snap = makeSnapshot();
  const dirtySnap = {
    ...snap,
    token: 'leak-attempt',
    endpointUrl: 'https://leak.example',
  } as unknown as AnclaSyncSnapshot;

  const payload = buildSheetsSyncPayload('push', 'secret_token_12345', dirtySnap);
  assert.equal(payload.action, 'push');
  assert.equal(payload.token, 'secret_token_12345');
  assert.equal('token' in (payload.state as unknown as Record<string, unknown>), false);
  assert.equal('endpointUrl' in (payload.state as unknown as Record<string, unknown>), false);
});

test('chunkJsonString and unchunkJsonString round-trip large payloads accurately', () => {
  const original = JSON.stringify({ data: 'a'.repeat(120) });
  const chunks = chunkJsonString(original, 25);
  assert.ok(chunks.length > 4);
  assert.equal(unchunkJsonString(chunks), original);
});

test('buildAppsScriptCode embeds escaped token and required sheet tabs and safeguards', () => {
  const code = buildAppsScriptCode("ancla_tok'en\"test");
  assert.ok(code.includes('const SECRET_TOKEN = "ancla_tok\'en\\"test";'));
  assert.ok(code.includes('function doPost(e)'));
  assert.ok(code.includes('tokensEqual_'));
  assert.ok(code.includes('safeCell_'));
  assert.ok(code.includes('LockService.getScriptLock()'));
  assert.ok(code.includes("'_ANCLA_ESTADO'"));
  assert.ok(code.includes("'Revision_Diaria'"));
  assert.ok(code.includes("'Planeador'"));
  assert.ok(code.includes("'Habitos'"));
  assert.ok(code.includes("'Guion_PT_ES'"));
  assert.ok(code.includes("'Guion'"));
  assert.ok(code.includes("'Aprendizaje'"));
  assert.ok(code.includes("'Recurrentes'"));
  assert.ok(code.includes("'Lista_Considerar'"));
  assert.ok(code.includes('"Urgente"'));
  assert.ok(code.includes("'Tips'"));
  assert.ok(code.includes('syncTipsChecksToSheet_'));
  assert.ok(code.includes("'Hecho hoy'"));
  assert.ok(code.includes("action === 'pullTips'"));
  assert.ok(code.includes("action === 'saveTips'"));
  assert.ok(code.includes("action === 'translate'"));
  assert.ok(code.includes('LanguageApp.translate('));
  assert.ok(!code.includes(`SECRET_TOKEN === 'ancla_tok`));
  assert.ok(!code.includes(`SECRET_TOKEN === '${SHEETS_TOKEN_PLACEHOLDER}'`));
  assert.ok(code.includes('spreadsheetUrl: spreadsheetUrl'));
});

test('isValidGoogleSheetUrl accepts only https docs.google.com/spreadsheets URLs', () => {
  assert.equal(
    isValidGoogleSheetUrl('https://docs.google.com/spreadsheets/d/abc123/edit'),
    true
  );
  assert.equal(isValidGoogleSheetUrl('http://docs.google.com/spreadsheets/d/abc/edit'), false);
  assert.equal(isValidGoogleSheetUrl('https://evil.example/spreadsheets/d/abc'), false);
  assert.equal(isValidGoogleSheetUrl('javascript:alert(1)'), false);
  assert.equal(isValidGoogleSheetUrl(''), false);

  const sanitized = sanitizeSheetsSyncConfig({
    endpointUrl: 'https://script.google.com/macros/s/test/exec',
    token: 'ancla_1234567890',
    sheetUrl: 'https://docs.google.com/spreadsheets/d/xyz/edit',
  });
  assert.equal(sanitized.sheetUrl, 'https://docs.google.com/spreadsheets/d/xyz/edit');

  const stripped = sanitizeSheetsSyncConfig({
    sheetUrl: 'https://evil.example/spreadsheets/d/xyz',
  });
  assert.equal(stripped.sheetUrl, '');
});

test('sanitizeSheetsSyncConfig and sanitizeImportedSyncState clean invalid entries', () => {
  const cfg = sanitizeSheetsSyncConfig({
    endpointUrl: '  https://script.google.com/macros/s/test/exec  ',
    token: '  ancla_1234567890  ',
    autoPushEnabled: false,
  });
  assert.equal(cfg.endpointUrl, 'https://script.google.com/macros/s/test/exec');
  assert.equal(cfg.token, 'ancla_1234567890');
  assert.equal(cfg.autoPushEnabled, false);

  assert.equal(sanitizeImportedSyncState(null, '2026-12-22'), null);
  assert.equal(sanitizeImportedSyncState({ foo: 'bar' }, '2026-12-22'), null);

  const imported = sanitizeImportedSyncState(
    {
      compass: { objective: 'Terminar guía', objectiveDone: true, secondaryGoals: [{ text: 'A', done: false }] },
      plannerEntries: {
        '09:00': { text: 'Deep work', done: false, mode: 'focus' },
        invalid_key: { text: 'Drop me', done: false },
      },
      priorityHabits: [{ id: 'p1', text: 'Agua', done: true }, { bad: true }],
      pomodoroMinutes: 999,
      theme: 'dark',
    },
    '2026-12-22'
  );
  assert.ok(imported);
  assert.equal(imported.compass.objective, 'Terminar guía');
  assert.equal(imported.compass.secondaryGoals.length, 3);
  assert.equal(imported.plannerEntries['09:00']?.mode, 'focus');
  assert.equal(imported.plannerEntries.invalid_key, undefined);
  assert.equal(imported.priorityHabits.length, 1);
  assert.equal(imported.theme, 'dark');
  assert.ok(imported.pomodoroMinutes <= 180);
  assert.equal(imported.dialogueRows?.length, 20);
  assert.equal(imported.scriptRows?.length, 20);
  assert.ok(imported.periodPlanner);
  assert.deepEqual(imported.learningObjectives, []);

  const withLearning = sanitizeImportedSyncState(
    {
      learningObjectives: [
        { id: 'lo1', text: 'Giro en pareja', dimension: 'consolidar', tags: ['baile'], done: false },
      ],
    },
    '2026-12-22'
  );
  assert.equal(withLearning?.learningObjectives?.length, 1);
  assert.equal(withLearning?.learningObjectives?.[0].dimension, 'consolidar');

  const withScript = sanitizeImportedSyncState(
    {
      scriptRows: [
        { id: 's1', speaker: 'Speaker 2:', portuguese: 'Oi', spanish: 'Hola', translation: 'Oi' },
      ],
    },
    '2026-12-22'
  );
  assert.equal(withScript?.scriptRows?.length, 1);
  assert.equal(withScript?.scriptRows?.[0].speaker, 'Speaker 2:');
  assert.equal(withScript?.scriptRows?.[0].spanish, 'Hola');

  const withRecurring = sanitizeImportedSyncState(
    {
      recurringTasks: [
        { id: 'rec1', text: 'Planificar semana', timeSlot: '09:00', daysOfWeek: [1, 5], endDate: '2027-01-31', active: true },
      ],
    },
    '2026-12-22'
  );
  assert.equal(withRecurring?.recurringTasks?.length, 1);
  assert.equal(withRecurring?.recurringTasks?.[0].endDate, '2027-01-31');

  const withConsiderAndChecks = sanitizeImportedSyncState(
    {
      focusTasks: [
        { id: 'ft1', text: 'Pagar tarjeta', mode: 'urgente' },
        { id: 'ft2', text: 'Clase 2', mode: 'focus' },
      ],
      planningTipsChecks: { dateKey: '2026-12-22', checkedIds: ['tip-1'] },
    },
    '2026-12-22'
  );
  assert.equal(withConsiderAndChecks?.focusTasks?.length, 2);
  assert.equal(withConsiderAndChecks?.focusTasks?.[0].mode, 'urgente');
  assert.deepEqual(withConsiderAndChecks?.planningTipsChecks, {
    dateKey: '2026-12-22',
    checkedIds: ['tip-1'],
  });

  const code = buildAppsScriptCode('TOKEN_TEST_12345');
  assert.ok(code.includes("action === 'pullDayClosing'"));
  assert.ok(code.includes("action === 'saveDayClosing'"));
  assert.ok(code.includes("getSheetByName('Cierre_Dia')"));
  assert.ok(code.includes('syncDayClosingChecksToSheet_'));

  const withDayClosing = sanitizeImportedSyncState(
    {
      dayClosingItems: [{ id: 'close-1', text: 'Tener audios mañana', note: 'Listos' }],
      dayClosingChecks: { dateKey: '2026-12-22', checkedIds: ['close-1'] },
      plannerEntries: {
        '09:00': { text: 'Hábito diario', done: false, recurring: true },
      },
    },
    '2026-12-22'
  );
  assert.equal(withDayClosing?.dayClosingItems?.[0].text, 'Tener audios mañana');
  assert.deepEqual(withDayClosing?.dayClosingChecks, {
    dateKey: '2026-12-22',
    checkedIds: ['close-1'],
  });
  assert.equal(withDayClosing?.plannerEntries['09:00'].recurring, true);

  assert.ok(code.includes("action === 'pullAreaTasks'"));
  assert.ok(code.includes("action === 'saveAreaTasks'"));
  assert.ok(code.includes("getSheetByName('Tareas_Areas')"));

  const areaRows = sanitizeSheetAreaTaskRows([
    { groupId: 'grp-focus', groupLabel: 'Enfoque', id: 'bl-1', text: '  Preparar demo ', mode: 'focus', note: ' Slides ', done: 'Sí' },
    { groupId: 'grp-focus', groupLabel: 'Enfoque', id: 'bl-empty', text: '   ' },
    { groupId: 'grp-key', groupLabel: 'Clave', id: '', text: 'Llamar', mode: 'invalido', done: false },
  ]);
  assert.equal(areaRows.length, 2);
  assert.equal(areaRows[0].text, 'Preparar demo');
  assert.equal(areaRows[0].mode, 'focus');
  assert.equal(areaRows[0].note, 'Slides');
  assert.equal(areaRows[0].done, true);
  assert.equal(areaRows[1].mode, undefined);
  assert.equal(areaRows[1].id, 'area-bl-2');

  assert.ok(code.includes("'Areas'"));
  const withAreas = sanitizeImportedSyncState(
    {
      growthAreas: [
        {
          id: 'area-snca',
          title: 'SNCA',
          status: 'expandiendo',
          linkedHabitIds: ['ph-f5'],
          items: [{ id: 'i1', text: 'Silencio activo', status: 'integrado' }],
        },
      ],
    },
    '2026-12-26'
  );
  assert.equal(withAreas?.growthAreas?.[0].title, 'SNCA');
  assert.equal(withAreas?.growthAreas?.[0].status, 'expandiendo');
  assert.deepEqual(withAreas?.growthAreas?.[0].linkedHabitIds, ['ph-f5']);
});

test('near real-time sync helpers: defaults, version action, conflict checks, and shareable link', () => {
  const defaulted = sanitizeSheetsSyncConfig({
    endpointUrl: 'https://script.google.com/macros/s/test/exec',
    token: 'ancla_1234567890',
  });
  assert.equal(defaulted.autoPullEnabled, false);
  assert.equal(defaulted.lastRemoteUpdatedAtISO, null);
  assert.equal(defaulted.lastLocalEditISO, null);

  const explicit = sanitizeSheetsSyncConfig({
    autoPullEnabled: false,
    lastRemoteUpdatedAtISO: '2026-12-31T10:00:00.000Z',
    lastLocalEditISO: '2026-12-31T10:05:00.000Z',
  });
  assert.equal(explicit.autoPullEnabled, false);
  assert.equal(explicit.lastRemoteUpdatedAtISO, '2026-12-31T10:00:00.000Z');
  assert.equal(explicit.lastLocalEditISO, '2026-12-31T10:05:00.000Z');

  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: '2026-12-31T10:10:00.000Z',
      lastSyncedRemoteISO: '2026-12-31T10:05:00.000Z',
      lastLocalEditISO: '2026-12-31T10:00:00.000Z',
      hasPendingLocalPush: false,
      isPushing: false,
    }),
    true
  );
  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: '2026-12-31T10:05:00.000Z',
      lastSyncedRemoteISO: '2026-12-31T10:05:00.000Z',
      lastLocalEditISO: null,
      hasPendingLocalPush: false,
      isPushing: false,
    }),
    false
  );
  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: '2026-12-31T10:10:00.000Z',
      lastSyncedRemoteISO: null,
      lastLocalEditISO: '2026-12-31T10:12:00.000Z',
      hasPendingLocalPush: false,
      isPushing: false,
    }),
    false
  );
  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: '2026-12-31T10:20:00.000Z',
      lastSyncedRemoteISO: null,
      lastLocalEditISO: null,
      hasPendingLocalPush: true,
      isPushing: false,
    }),
    false
  );
  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: '2026-12-31T10:20:00.000Z',
      lastSyncedRemoteISO: null,
      lastLocalEditISO: null,
      hasPendingLocalPush: false,
      isPushing: true,
    }),
    false
  );
  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: 'not-a-date',
      lastSyncedRemoteISO: null,
      lastLocalEditISO: null,
      hasPendingLocalPush: false,
      isPushing: false,
    }),
    false
  );

  const code = buildAppsScriptCode('ancla_version_token_1234');
  assert.ok(code.includes("action === 'version'"));
  assert.ok(code.includes('loadRawUpdatedAt_'));

  const link = buildShareableSyncLink('https://luljn-hash.github.io/ligaancla/', {
    endpointUrl: 'https://script.google.com/macros/s/AKfycb123/exec',
    token: 'ancla_valid_token_987654',
    sheetUrl: 'https://docs.google.com/spreadsheets/d/abc123/edit',
  });
  assert.ok(link);
  assert.ok(link.startsWith('https://luljn-hash.github.io/ligaancla/#ancla_sync='));
  const parsed = parseShareableSyncHash(new URL(link).hash);
  assert.deepEqual(parsed, {
    endpointUrl: 'https://script.google.com/macros/s/AKfycb123/exec',
    token: 'ancla_valid_token_987654',
    sheetUrl: 'https://docs.google.com/spreadsheets/d/abc123/edit',
  });

  assert.equal(
    buildShareableSyncLink('https://luljn-hash.github.io/ligaancla/', {
      endpointUrl: 'https://evil.example/exec',
      token: 'ancla_valid_token_987654',
    }),
    null
  );
  assert.equal(parseShareableSyncHash('#ancla_sync=not-valid-base64!!!'), null);
  assert.equal(parseShareableSyncHash('#other=123'), null);
});

test('pull-first protection: first device sync always pulls remote and canAutoPush blocks until verified', () => {
  // Even if the fresh device has a newer local clock timestamp, first sync must pull remote
  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: '2026-12-31T08:00:00.000Z',
      lastSyncedRemoteISO: null,
      lastLocalEditISO: '2026-12-31T12:00:00.000Z',
      hasPendingLocalPush: false,
      isPushing: false,
      isFirstDeviceSync: true,
    }),
    true
  );

  // Legacy snapshots without an ISO timestamp still pull on first sync
  assert.equal(
    shouldApplyRemoteSnapshot({
      remoteUpdatedAtISO: null,
      lastSyncedRemoteISO: null,
      lastLocalEditISO: null,
      hasPendingLocalPush: false,
      isPushing: false,
      isFirstDeviceSync: true,
    }),
    true
  );

  // Must NEVER auto-push when auto-pull is enabled and remote has not been verified yet
  assert.equal(
    canAutoPush({
      isConfigured: true,
      autoPushEnabled: true,
      autoPullEnabled: true,
      remoteSyncReady: false,
      isCheckingRemote: false,
      hasRealLocalEdit: true,
    }),
    false
  );

  // Must NEVER auto-push while checking remote
  assert.equal(
    canAutoPush({
      isConfigured: true,
      autoPushEnabled: true,
      autoPullEnabled: true,
      remoteSyncReady: true,
      isCheckingRemote: true,
      hasRealLocalEdit: true,
    }),
    false
  );

  // Must NEVER auto-push when there was no real local edit (e.g., saving URL/token)
  assert.equal(
    canAutoPush({
      isConfigured: true,
      autoPushEnabled: true,
      autoPullEnabled: true,
      remoteSyncReady: true,
      isCheckingRemote: false,
      hasRealLocalEdit: false,
    }),
    false
  );

  // Allowed once configured, verified, idle, and user made a real edit
  assert.equal(
    canAutoPush({
      isConfigured: true,
      autoPushEnabled: true,
      autoPullEnabled: true,
      remoteSyncReady: true,
      isCheckingRemote: false,
      hasRealLocalEdit: true,
    }),
    true
  );

  // Allowed when user explicitly disabled auto-pull
  assert.equal(
    canAutoPush({
      isConfigured: true,
      autoPushEnabled: true,
      autoPullEnabled: false,
      remoteSyncReady: false,
      isCheckingRemote: false,
      hasRealLocalEdit: true,
    }),
    true
  );

  const code = buildAppsScriptCode('ancla_emergency_token_1234');
  assert.ok(code.includes("action === 'pullEmergency'"));
  assert.ok(code.includes("action === 'saveEmergency'"));
  assert.ok(code.includes("getSheetByName('Emergencia')"));
  assert.ok(code.includes('writeEmergencySheet_'));

  const withEmergency = sanitizeImportedSyncState(
    {
      regulationChecklist: {
        items: [{ id: 'reg-1', text: 'Tomar agua', checked: true }],
      },
    },
    '2026-12-31'
  );
  assert.equal(withEmergency?.regulationChecklist?.items.length, 1);
  assert.equal(withEmergency?.regulationChecklist?.items[0].text, 'Tomar agua');
  assert.equal(withEmergency?.regulationChecklist?.items[0].checked, true);

  assert.ok(code.includes("action === 'pullPriorityHabits'"));
  assert.ok(code.includes("action === 'savePriorityHabits'"));
  assert.ok(code.includes("getSheetByName('Habitos_Prioritarios')"));
  assert.ok(code.includes('writePriorityHabitsSheet_'));
  assert.ok(code.includes('priorityHabits: priorityHabits'));

  assert.ok(code.includes("writeTable_(ss, 'Presencia', presRows)"));
  assert.ok(code.includes("writeTable_(ss, 'Amistades', frRows)"));
  assert.ok(code.includes("writeTable_(ss, 'Peladitas', pelRows)"));
  const withPresence = sanitizeImportedSyncState(
    {
      presenceState: {
        selectedType: 'practica',
        sessions: [
          {
            id: 'ps-1',
            createdAtISO: '2026-12-30T10:00:00.000Z',
            dateKey: '2026-12-30',
            durationSeconds: 125,
            type: 'practica',
            note: 'Pared blanca',
            checkedCount: 3,
            checklistTotal: 5,
          },
        ],
        checklist: [{ id: 'prs-1', text: 'Mirada suave', checked: true }],
      },
      friendshipsState: {
        people: [
          {
            id: 'fr-1',
            name: 'Sofía Pérez',
            circle: 'cercano',
            important: true,
            contact: '@sofia',
            pendingMessage: 'Felicitar por cumpleaños',
            reminderDate: '2027-01-05',
            reminderNote: 'Enviar audio',
            notes: 'Amiga de la uni',
            lastContactDate: '2026-12-20',
            updatedAtISO: '2026-12-30T10:00:00.000Z',
          },
        ],
      },
      peladitasState: {
        items: [
          {
            id: 'pel-1',
            text: 'Chai frío en la tarde',
            category: 'antojo',
            favorite: true,
            done: false,
            createdAtISO: '2026-12-30T10:00:00.000Z',
            dateKey: '2026-12-30',
          },
        ],
      },
    },
    '2026-12-31'
  );
  assert.equal(withPresence?.presenceState?.selectedType, 'practica');
  assert.equal(withPresence?.presenceState?.sessions.length, 1);
  assert.equal(withPresence?.presenceState?.sessions[0].type, 'practica');
  assert.equal(withPresence?.presenceState?.sessions[0].durationSeconds, 125);
  assert.equal(withPresence?.presenceState?.checklist[0].text, 'Mirada suave');
  assert.equal(withPresence?.presenceState?.checklist[0].checked, true);
  assert.equal(withPresence?.friendshipsState?.people[0].name, 'Sofía Pérez');
  assert.equal(withPresence?.peladitasState?.items[0].text, 'Chai frío en la tarde');

  assert.ok(code.includes("action === 'pullExhibition'"));
  assert.ok(code.includes("action === 'saveExhibition'"));
  assert.ok(code.includes('Expo_Tareas'));
  assert.ok(code.includes('Expo_Habitos'));
  assert.ok(code.includes('Expo_Lecturas'));
  assert.ok(code.includes('Expo_Programa'));
  assert.ok(code.includes('writeExhibitionProject_'));

  const withExpo = sanitizeImportedSyncState(
    {
      exhibitionNotebook: {
        meta: {
          title: 'Expo Archivo Vivo',
          subtitle: 'Programa anual',
          educationalInstitution: 'Museo Taller',
          curatorOrTutor: 'Luis',
          academicCycleStart: '2027-01-01',
          academicCycleEnd: '2027-12-31',
          exhibitionDate: '2027-10-15',
          studentSyndromeActive: false,
          studentSyndromeFactor: 0.5,
          studentSyndromeAnchorDate: '2027-01-01',
        },
        tasks: [
          {
            id: 't-expo-1',
            title: 'Definir curaduría',
            description: 'Selección de obra',
            track: 'Curaduría y espacio',
            level: 'fase',
            parentId: null,
            startDate: '2027-02-01',
            endDate: '2027-02-20',
            effortHours: 8,
            simplicity: 2,
            status: 'en_curso',
            dependsOn: [],
            educationalLink: '',
            locationOrVenue: 'Sala A',
            notes: '',
            updatedAt: '2027-01-01T10:00:00.000Z',
          },
        ],
        habits: [],
        readings: [],
      },
      exhibitionNodePositions: { 't-expo-1': { x: 120, y: 240 } },
    },
    '2027-01-01'
  );
  assert.equal(withExpo?.exhibitionNotebook?.meta.title, 'Expo Archivo Vivo');
  assert.equal(withExpo?.exhibitionNotebook?.tasks.length, 1);
  assert.equal(withExpo?.exhibitionNotebook?.tasks[0].title, 'Definir curaduría');
  assert.deepEqual(withExpo?.exhibitionNodePositions, { 't-expo-1': { x: 120, y: 240 } });

  assert.ok(code.includes("writeTable_(ss, 'Backlog_Planeador', pbRows)"));
  const withBacklog = sanitizeImportedSyncState(
    {
      plannerBacklog: [
        { id: 'pbh-1', kind: 'heading', text: 'Bloque creativo', color: 'lavender' },
        { id: 'pbt-1', kind: 'task', text: 'Bocetar portada', color: 'sky', mode: 'facil', done: true },
        { id: 'pbt-empty', kind: 'task', text: '   ', color: 'sage' },
      ],
    },
    '2027-01-01'
  );
  assert.equal(withBacklog?.plannerBacklog?.length, 2);
  assert.equal(withBacklog?.plannerBacklog?.[0].kind, 'heading');
  assert.equal(withBacklog?.plannerBacklog?.[0].color, 'lavender');
  assert.equal(withBacklog?.plannerBacklog?.[1].kind, 'task');
  assert.equal(withBacklog?.plannerBacklog?.[1].mode, 'facil');
  assert.equal(withBacklog?.plannerBacklog?.[1].done, true);
});


