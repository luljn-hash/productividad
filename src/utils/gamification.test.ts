import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createDefaultCompass } from './anclaLogic';
import { createEmptyHabitColumns } from './habitColumns';
import {
  DEFAULT_DAILY_GOAL,
  DEFAULT_GAMIFICATION_RULES,
  DEFAULT_PRE_CLOSE_HOUR,
  answerEarlySleep,
  answerPreClose,
  archiveDayIntoHistory,
  buildGamificationHistorySeries,
  clampDailyGoal,
  clampRuleValue,
  computeGamificationBreakdown,
  createDefaultGamificationState,
  getGamificationStatusLabel,
  getPlannedTaskForHour,
  isCurrentHourCheckInPending,
  isEarlySleepPromptActive,
  isPreCloseReminderActive,
  recordClosingChecklistCompleted,
  recordPomodoroCompleted,
  resetClosingChecklistCycle,
  rolloverGamificationForNewDay,
  sanitizeGamificationState,
  toggleDailyPenalty,
  updateGamificationRule,
  upsertHourlyCheckIn,
} from './gamification';

test('computeGamificationBreakdown suma positivos de objetivo, secundarios, hábitos, pomodoros y cierres', () => {
  let state = createDefaultGamificationState('2026-12-25');
  state = recordPomodoroCompleted(state);
  state = recordPomodoroCompleted(state);
  state = recordClosingChecklistCompleted(state).state;

  const compass = createDefaultCompass();
  compass.objectiveDone = true;
  compass.secondaryGoals[0].done = true;
  compass.secondaryGoals[2].done = true;

  const habitColumns = createEmptyHabitColumns();
  habitColumns.cuerpo = [{ id: 'c1', text: 'Caminar', done: true }];
  habitColumns.orden = [{ id: 'o1', text: 'Mesa', done: false }];

  const breakdown = computeGamificationBreakdown(state, {
    compass,
    priorityHabits: [
      { id: 'p1', text: 'Agua', done: true },
      { id: 'p2', text: 'Respira', done: false },
    ],
    hourlyHabits: [{ id: 'h1', timeHHMM: '09:00', text: 'Estirar', done: true }],
    habitColumns,
  });

  assert.equal(breakdown.dailyObjectivePoints, 3);
  assert.equal(breakdown.secondaryGoalsPoints, 2);
  assert.equal(breakdown.habitsCount, 3);
  assert.equal(breakdown.habitsPoints, 3);
  assert.equal(breakdown.pomodorosPoints, 2);
  assert.equal(breakdown.checklistsPoints, 1);
  assert.equal(breakdown.positiveTotal, 11);
  assert.equal(breakdown.negativeTotal, 0);
  assert.equal(breakdown.total, 11);
});

test('permite puntaje negativo con penalizaciones por hora y diarias', () => {
  let state = createDefaultGamificationState('2026-12-25');
  state = upsertHourlyCheckIn(state, {
    hourKey: '10:00',
    noise: true,
    monster: true,
    offPlan: false,
    plannedTaskText: 'Escribir propuesta',
  });
  state = toggleDailyPenalty(state, 'lateSleep');
  state = toggleDailyPenalty(state, 'noPreClose');

  const breakdown = computeGamificationBreakdown(state, {
    compass: createDefaultCompass(),
    priorityHabits: [],
    hourlyHabits: [],
  });

  assert.equal(breakdown.positiveTotal, 0);
  assert.equal(breakdown.negativeTotal, -4);
  assert.equal(breakdown.total, -4);
  assert.equal(getGamificationStatusLabel(breakdown.total, state.dailyGoal), 'Bajo cero');
});

test('checklist de cierre solo premia una vez por ciclo hasta reiniciarse', () => {
  let state = createDefaultGamificationState('2026-12-25');
  const first = recordClosingChecklistCompleted(state);
  assert.equal(first.awarded, true);
  state = first.state;
  assert.equal(state.today.checklistsCompleted, 1);

  const duplicate = recordClosingChecklistCompleted(state);
  assert.equal(duplicate.awarded, false);
  assert.equal(duplicate.state.today.checklistsCompleted, 1);

  state = resetClosingChecklistCycle(state);
  const second = recordClosingChecklistCompleted(state);
  assert.equal(second.awarded, true);
  assert.equal(second.state.today.checklistsCompleted, 2);
});

test('getPlannedTaskForHour prioriza la media hora actual si coincide con la hora', () => {
  const entries = {
    '10:00': { text: 'Revisar correos', done: false },
    '10:30': { text: 'Llamada con equipo', done: false },
    '11:30': { text: 'Bloque Focus', done: false },
  };
  assert.equal(getPlannedTaskForHour(entries, 10 * 60 + 40), 'Llamada con equipo');
  assert.equal(getPlannedTaskForHour(entries, 10 * 60 + 10), 'Revisar correos');
  assert.equal(getPlannedTaskForHour(entries, 10 * 60 + 40, '11:00'), 'Bloque Focus');
  assert.equal(getPlannedTaskForHour(entries, 10 * 60 + 40, '15:00'), '');
});

test('avisos suaves: sueño se oculta al responder, pre-cierre aparece a la 1:00 PM y se oculta al resolver', () => {
  assert.equal(DEFAULT_PRE_CLOSE_HOUR, 13);
  let state = createDefaultGamificationState('2026-12-25');
  assert.equal(isEarlySleepPromptActive(state.today), true);
  assert.equal(isCurrentHourCheckInPending(state.today, 9 * 60 + 15), true);
  assert.equal(isPreCloseReminderActive(state.today, 12 * 60 + 59, 13), false);
  assert.equal(isPreCloseReminderActive(state.today, 13 * 60, 13), true);

  state = answerEarlySleep(state, 'yes');
  assert.equal(isEarlySleepPromptActive(state.today), false);
  state = answerPreClose(state, 'yes');
  assert.equal(isPreCloseReminderActive(state.today, 15 * 60, 13), false);

  const positiveBreakdown = computeGamificationBreakdown(state, {
    compass: createDefaultCompass(),
    priorityHabits: [],
    hourlyHabits: [],
  });
  assert.equal(positiveBreakdown.positiveTotal, 2);
  assert.equal(positiveBreakdown.negativeTotal, 0);
  assert.equal(positiveBreakdown.total, 2);

  state = upsertHourlyCheckIn(state, {
    hourKey: '09:00',
    noise: false,
    monster: false,
    offPlan: false,
    plannedTaskText: '',
  });
  assert.equal(isCurrentHourCheckInPending(state.today, 9 * 60 + 50), false);
  assert.equal(isCurrentHourCheckInPending(state.today, 10 * 60 + 1), true);

  state = answerPreClose(state, 'no');
  assert.equal(isPreCloseReminderActive(state.today, 15 * 60, 13), false);
  const mixedBreakdown = computeGamificationBreakdown(state, {
    compass: createDefaultCompass(),
    priorityHabits: [],
    hourlyHabits: [],
  });
  assert.equal(mixedBreakdown.positiveTotal, 1);
  assert.equal(mixedBreakdown.negativeTotal, -1);
  assert.equal(mixedBreakdown.total, 0);
});

test('rollover archiva día con actividad y reinicia today para la nueva fecha', () => {
  let state = createDefaultGamificationState('2026-12-24');
  state = recordPomodoroCompleted(state);
  const breakdown = computeGamificationBreakdown(state, {
    compass: createDefaultCompass(),
    priorityHabits: [],
    hourlyHabits: [],
  });

  const rolled = rolloverGamificationForNewDay(state, '2026-12-25', breakdown);
  assert.equal(rolled.today.dateKey, '2026-12-25');
  assert.equal(rolled.today.pomodorosCompleted, 0);
  assert.equal(rolled.history['2026-12-24']?.score, 1);
});

test('sanitizeGamificationState aplica límites y defaults ante valores corruptos', () => {
  assert.equal(clampDailyGoal(-5), 1);
  assert.equal(clampDailyGoal(999), 200);
  assert.equal(clampRuleValue('dailyObjective', 99), 20);
  assert.equal(clampRuleValue('noiseDistraction', 5), 0);
  assert.equal(clampRuleValue('noiseDistraction', -99), -10);

  const sanitized = sanitizeGamificationState(
    {
      dailyGoal: 0,
      preCloseHour: 3,
      rules: { dailyObjective: 50, monsterAffected: 4 },
      today: { dateKey: 'bad', pomodorosCompleted: -2, hourlyCheckIns: { '25:00': { noise: true } } },
    },
    '2026-12-25'
  );
  assert.equal(sanitized.dailyGoal, 1);
  assert.equal(sanitized.preCloseHour, 6);
  assert.equal(sanitized.rules.dailyObjective, 20);
  assert.equal(sanitized.rules.monsterAffected, 0);
  assert.equal(sanitized.rules.habit, DEFAULT_GAMIFICATION_RULES.habit);
  assert.equal(sanitized.today.dateKey, '2026-12-25');
  assert.equal(sanitized.today.pomodorosCompleted, 0);
  assert.deepEqual(sanitized.today.hourlyCheckIns, {});
  assert.equal(createDefaultGamificationState('2026-12-25').dailyGoal, DEFAULT_DAILY_GOAL);
});

test('buildGamificationHistorySeries calcula promedio, metas logradas y racha', () => {
  let state = createDefaultGamificationState('2026-12-25');
  state = updateGamificationRule(state, 'pomodoro', 2);
  const emptyBreakdown = computeGamificationBreakdown(state, {
    compass: createDefaultCompass(),
    priorityHabits: [],
    hourlyHabits: [],
  });
  state = archiveDayIntoHistory(state, '2026-12-23', { ...emptyBreakdown, total: 10, positiveTotal: 10 });
  state = archiveDayIntoHistory(state, '2026-12-24', { ...emptyBreakdown, total: 12, positiveTotal: 12 });

  const series = buildGamificationHistorySeries(state, '2026-12-25', 11, 7);
  assert.equal(series.points.length, 7);
  assert.equal(series.trackedDays, 3);
  assert.equal(series.goalHitCount, 3);
  assert.equal(series.goalStreak, 3);
  assert.equal(series.averageScore, 11);
});
