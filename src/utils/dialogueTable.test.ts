import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEFAULT_DIALOGUE_ROW_COUNT,
  addDialogueRow,
  buildDialogueTableTsv,
  clearDialogueRowsText,
  createDefaultDialogueRows,
  moveDialogueRowByOffset,
  removeDialogueRow,
  reorderDialogueRows,
  sanitizeDialogueRows,
} from './dialogueTable';

test('createDefaultDialogueRows creates 20 rows alternating Speaker 1 and Speaker 2', () => {
  const rows = createDefaultDialogueRows();
  assert.equal(rows.length, DEFAULT_DIALOGUE_ROW_COUNT);
  assert.equal(rows.length, 20);
  assert.equal(rows[0].speaker, 'Speaker 1:');
  assert.equal(rows[1].speaker, 'Speaker 2:');
  assert.equal(rows[19].speaker, 'Speaker 2:');
  assert.equal(rows[0].portuguese, '');
  assert.equal(rows[0].spanish, '');
  assert.equal(rows[0].translation, '');
});

test('reorderDialogueRows moves rows both downward and upward cleanly without mutating input', () => {
  const rows = createDefaultDialogueRows(4);
  rows[0].spanish = 'Uno';
  rows[1].spanish = 'Dos';
  rows[2].spanish = 'Tres';
  rows[3].spanish = 'Cuatro';

  const down = reorderDialogueRows(rows, rows[0].id, rows[2].id);
  assert.deepEqual(
    down.map((r) => r.spanish),
    ['Dos', 'Tres', 'Uno', 'Cuatro']
  );
  // Original untouched
  assert.equal(rows[0].spanish, 'Uno');

  const up = reorderDialogueRows(down, down[3].id, down[0].id);
  assert.deepEqual(
    up.map((r) => r.spanish),
    ['Cuatro', 'Dos', 'Tres', 'Uno']
  );
});

test('moveDialogueRowByOffset respects start and end bounds', () => {
  const rows = createDefaultDialogueRows(3);
  rows[0].portuguese = 'A';
  rows[1].portuguese = 'B';
  rows[2].portuguese = 'C';

  const sameTop = moveDialogueRowByOffset(rows, rows[0].id, -1);
  assert.deepEqual(
    sameTop.map((r) => r.portuguese),
    ['A', 'B', 'C']
  );

  const movedDown = moveDialogueRowByOffset(rows, rows[0].id, 1);
  assert.deepEqual(
    movedDown.map((r) => r.portuguese),
    ['B', 'A', 'C']
  );

  const movedUp = moveDialogueRowByOffset(movedDown, movedDown[2].id, -1);
  assert.deepEqual(
    movedUp.map((r) => r.portuguese),
    ['B', 'C', 'A']
  );
});

test('addDialogueRow alternates speaker and removeDialogueRow keeps at least 1 row', () => {
  let rows = createDefaultDialogueRows(1);
  assert.equal(rows[0].speaker, 'Speaker 1:');

  rows = addDialogueRow(rows, 'custom-2');
  assert.equal(rows.length, 2);
  assert.equal(rows[1].speaker, 'Speaker 2:');
  assert.equal(rows[1].id, 'custom-2');

  rows = removeDialogueRow(rows, rows[0].id);
  assert.equal(rows.length, 1);

  rows = removeDialogueRow(rows, rows[0].id);
  assert.equal(rows.length, 1);
});

test('sanitizeDialogueRows cleans invalid records and falls back to 20 rows when empty', () => {
  assert.equal(sanitizeDialogueRows(null).length, 20);
  assert.equal(sanitizeDialogueRows([]).length, 20);

  const cleaned = sanitizeDialogueRows([
    { id: 'r1', speaker: 'Speaker 2:', portuguese: 'Olá', spanish: 'Hola', translation: 'Olá' },
    { id: 'r1', speaker: 'Otro', portuguese: 123, spanish: 'Bien' },
    null,
  ]);
  assert.equal(cleaned.length, 2);
  assert.equal(cleaned[0].speaker, 'Speaker 2:');
  assert.equal(cleaned[1].speaker, 'Speaker 1:');
  assert.notEqual(cleaned[0].id, cleaned[1].id);
  assert.equal(cleaned[1].portuguese, '');
  assert.equal(cleaned[1].spanish, 'Bien');
});

test('clearDialogueRowsText and buildDialogueTableTsv preserve rows and flatten tabs/newlines', () => {
  const rows = createDefaultDialogueRows(3);
  rows[0].portuguese = 'Bom\tdia';
  rows[0].spanish = 'Buenos\ndías';
  rows[0].translation = 'Bom dia';

  const tsv = buildDialogueTableTsv(rows);
  const lines = tsv.split('\n');
  assert.equal(lines.length, 2);
  assert.equal(lines[0], 'Speaker\tPortugués\tEspañol\tTraducción (ES → PT)');
  assert.equal(lines[1], 'Speaker 1:\tBom dia\tBuenos días\tBom dia');

  const cleared = clearDialogueRowsText(rows);
  assert.equal(cleared.length, 3);
  assert.equal(cleared[0].spanish, '');
  assert.equal(cleared[0].portuguese, '');
  assert.equal(cleared[0].translation, '');
});

test('classifyTranslateResponse handles success, retries, HTML redirects, and specific HTTP errors', async () => {
  const { classifyTranslateResponse } = await import('./dialogueTable');

  assert.deepEqual(
    classifyTranslateResponse({
      ok: true,
      status: 200,
      redirected: false,
      contentType: 'application/json; charset=utf-8',
      rawBody: JSON.stringify({ translation: 'E aí, bora pra mais um bar?' }),
      attempt: 0,
    }),
    { action: 'success', translation: 'E aí, bora pra mais um bar?' }
  );

  // Retryable transient statuses on first attempt
  assert.deepEqual(
    classifyTranslateResponse({
      ok: false,
      status: 503,
      redirected: false,
      contentType: 'application/json',
      rawBody: '',
      attempt: 0,
    }),
    { action: 'retry', delayMs: 800 }
  );
  assert.deepEqual(
    classifyTranslateResponse({
      ok: false,
      status: 429,
      redirected: false,
      contentType: 'application/json',
      rawBody: '',
      attempt: 0,
    }),
    { action: 'retry', delayMs: 1400 }
  );

  // HTML page / proxy redirect on /api/translate
  const htmlErr = classifyTranslateResponse({
    ok: false,
    status: 403,
    redirected: true,
    contentType: 'text/html',
    rawBody: '<!doctype html><html><body>Login</body></html>',
    attempt: 0,
  });
  assert.equal(htmlErr.action, 'error');
  if (htmlErr.action === 'error') {
    assert.match(htmlErr.message, /HTTP 403/);
  }

  // HTML or plain-text 404/405 (e.g. GitHub Pages static host) gives actionable static-host message
  const missingRoute = classifyTranslateResponse({
    ok: false,
    status: 405,
    redirected: false,
    contentType: 'text/html; charset=utf-8',
    rawBody: '<!doctype html><html><body>405 Not Allowed</body></html>',
    attempt: 0,
  });
  assert.equal(missingRoute.action, 'error');
  if (missingRoute.action === 'error') {
    assert.equal(missingRoute.staticHost, true);
    assert.match(missingRoute.message, /HTTP 405/);
    assert.match(missingRoute.message, /estática/i);
  }

  // Non-JSON 401/403 gives session message with status
  const authErr = classifyTranslateResponse({
    ok: false,
    status: 401,
    redirected: false,
    contentType: 'text/plain',
    rawBody: '',
    attempt: 0,
  });
  assert.equal(authErr.action, 'error');
  if (authErr.action === 'error') {
    assert.match(authErr.message, /HTTP 401/);
  }

  // Generic 4xx without server error still exposes HTTP status
  const generic4xx = classifyTranslateResponse({
    ok: false,
    status: 400,
    redirected: false,
    contentType: 'text/plain',
    rawBody: 'bad request',
    attempt: 1,
  });
  assert.deepEqual(generic4xx, {
    action: 'error',
    message: 'No se pudo traducir esta fila (HTTP 400).',
  });

  // Server JSON error message is preserved directly
  assert.deepEqual(
    classifyTranslateResponse({
      ok: false,
      status: 502,
      redirected: false,
      contentType: 'application/json',
      rawBody: JSON.stringify({ error: 'Mensaje del servidor' }),
      attempt: 1,
    }),
    { action: 'error', message: 'Mensaje del servidor' }
  );

  // Empty 200 JSON body
  assert.deepEqual(
    classifyTranslateResponse({
      ok: true,
      status: 200,
      redirected: false,
      contentType: 'application/json',
      rawBody: JSON.stringify({ translation: '   ' }),
      attempt: 0,
    }),
    {
      action: 'error',
      message: 'La respuesta de traducción llegó vacía. Intenta de nuevo.',
    }
  );
});

