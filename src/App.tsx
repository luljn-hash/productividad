import { useCallback, useEffect, useRef, useState } from 'react';
import { RoutineStepCard } from './components/RoutineStepCard';
import { ThoughtBox } from './components/ThoughtBox';
import { ToastBanner } from './components/ToastBanner';
import { TopBarAndCompass } from './components/TopBarAndCompass';
import { TtsMessagesPanel } from './components/TtsMessagesPanel';
import {
  DEFAULT_EMAIL,
  DailyCompass,
  DailyPlan,
  EnergyLevel,
  FastingState,
  MovementIntensity,
  RoutineStep,
  ThoughtNote,
  TtsConfig,
  computeFastingRemainingSeconds,
  computeFastingTargetTimestamp,
  createDefaultCompass,
  createDefaultTtsConfig,
  getDurationSeconds,
  getInitialStepFromSearch,
  getMovementSeconds,
  getTimerOverrideSecondsFromSearch,
  shouldTriggerEndTts,
  shouldTriggerHalfwayTts,
} from './utils/anclaLogic';
import { cancelSpeech, speakMessageSpanish } from './utils/tts';

const STORAGE_KEYS = {
  compass: 'ancla_compass_v1',
  notes: 'ancla_notes_v1',
  fasting: 'ancla_fasting_v1',
  recipientEmail: 'ancla_recipient_email_v1',
  tts: 'ancla_tts_v1',
} as const;

function readStoredCompass(): DailyCompass {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.compass);
    if (!raw) return createDefaultCompass();
    const parsed = JSON.parse(raw) as Partial<DailyCompass>;
    if (
      typeof parsed.objective === 'string' &&
      Array.isArray(parsed.secondaryGoals) &&
      parsed.secondaryGoals.length === 3
    ) {
      return {
        objective: parsed.objective,
        objectiveDone: Boolean(parsed.objectiveDone),
        secondaryGoals: [
          {
            id: 'sec-1',
            text: String(parsed.secondaryGoals[0]?.text ?? ''),
            done: Boolean(parsed.secondaryGoals[0]?.done),
          },
          {
            id: 'sec-2',
            text: String(parsed.secondaryGoals[1]?.text ?? ''),
            done: Boolean(parsed.secondaryGoals[1]?.done),
          },
          {
            id: 'sec-3',
            text: String(parsed.secondaryGoals[2]?.text ?? ''),
            done: Boolean(parsed.secondaryGoals[2]?.done),
          },
        ],
      };
    }
  } catch {
    // Ignore invalid storage
  }
  return createDefaultCompass();
}

function readStoredNotes(): ThoughtNote[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.notes);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is ThoughtNote =>
          Boolean(item) &&
          typeof item.id === 'string' &&
          typeof item.text === 'string' &&
          typeof item.mailtoHref === 'string'
      );
    }
  } catch {
    // Ignore invalid storage
  }
  return [];
}

function readStoredFasting(): FastingState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.fasting);
    if (!raw) {
      return {
        active: false,
        targetTimeHHMM: '12:00',
        targetTimestampMs: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<FastingState>;
    return {
      active: Boolean(parsed.active),
      targetTimeHHMM:
        typeof parsed.targetTimeHHMM === 'string' ? parsed.targetTimeHHMM : '12:00',
      targetTimestampMs:
        typeof parsed.targetTimestampMs === 'number'
          ? parsed.targetTimestampMs
          : null,
    };
  } catch {
    return {
      active: false,
      targetTimeHHMM: '12:00',
      targetTimestampMs: null,
    };
  }
}

function readStoredRecipientEmail(): string {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.recipientEmail);
    if (typeof raw === 'string' && raw.length > 0) {
      return raw;
    }
  } catch {
    // Ignore invalid storage
  }
  return DEFAULT_EMAIL;
}

function readStoredTtsConfig(): TtsConfig {
  const defaults = createDefaultTtsConfig();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.tts);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<TtsConfig>;
    return {
      enabled: typeof parsed.enabled === 'boolean' ? parsed.enabled : defaults.enabled,
      halfwayMessage:
        typeof parsed.halfwayMessage === 'string'
          ? parsed.halfwayMessage
          : defaults.halfwayMessage,
      endMessage:
        typeof parsed.endMessage === 'string'
          ? parsed.endMessage
          : defaults.endMessage,
    };
  } catch {
    return defaults;
  }
}

export default function App() {
  const timerOverrideSeconds = getTimerOverrideSecondsFromSearch(
    window.location.search
  );
  const initialSeconds = timerOverrideSeconds ?? getDurationSeconds(180, 'normal');

  const [step, setStep] = useState<RoutineStep>(() =>
    getInitialStepFromSearch(window.location.search)
  );
  const [energy, setEnergy] = useState<EnergyLevel>('normal');
  const [movementIntensity, setMovementIntensity] =
    useState<MovementIntensity>('normal');

  const [secondsLeft, setSecondsLeft] = useState<number>(initialSeconds);
  const [totalSeconds, setTotalSeconds] = useState<number>(initialSeconds);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const [fasting, setFasting] = useState<FastingState>(() => readStoredFasting());
  const [selectedFastingTime, setSelectedFastingTime] = useState<string>(
    () => readStoredFasting().targetTimeHHMM
  );
  const [fastingRemainingSeconds, setFastingRemainingSeconds] = useState<number>(() =>
    computeFastingRemainingSeconds(readStoredFasting().targetTimestampMs)
  );

  const [compass, setCompass] = useState<DailyCompass>(() => readStoredCompass());
  const [plan, setPlan] = useState<DailyPlan>({
    priority: '',
    optional1: '',
    optional2: '',
  });
  const [notes, setNotes] = useState<ThoughtNote[]>(() => readStoredNotes());
  const [recipientEmail, setRecipientEmail] = useState<string>(() =>
    readStoredRecipientEmail()
  );
  const [ttsConfig, setTtsConfig] = useState<TtsConfig>(() =>
    readStoredTtsConfig()
  );

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const halfwaySpokenRef = useRef<boolean>(false);
  const prevSecondsRef = useRef<number>(initialSeconds);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.compass, JSON.stringify(compass));
    } catch {
      // Ignore storage quota errors
    }
  }, [compass]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.notes, JSON.stringify(notes));
    } catch {
      // Ignore storage quota errors
    }
  }, [notes]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.fasting, JSON.stringify(fasting));
    } catch {
      // Ignore storage quota errors
    }
  }, [fasting]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.recipientEmail, recipientEmail);
    } catch {
      // Ignore storage quota errors
    }
  }, [recipientEmail]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.tts, JSON.stringify(ttsConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [ttsConfig]);

  const configureTimerForStep = useCallback(
    (
      targetStep: RoutineStep,
      energyLevel: EnergyLevel,
      intensity: MovementIntensity
    ) => {
      cancelSpeech();
      halfwaySpokenRef.current = false;
      if (targetStep === 1) {
        const secs = timerOverrideSeconds ?? getDurationSeconds(180, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(false);
      } else if (targetStep === 2) {
        const secs = timerOverrideSeconds ?? getDurationSeconds(600, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(false);
      } else if (targetStep === 3) {
        const secs = timerOverrideSeconds ?? getMovementSeconds(intensity, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(false);
      } else if (targetStep === 5) {
        const secs = timerOverrideSeconds ?? getDurationSeconds(300, energyLevel);
        prevSecondsRef.current = secs;
        setSecondsLeft(secs);
        setTotalSeconds(secs);
        setIsRunning(true);
      } else {
        setIsRunning(false);
      }
    },
    [timerOverrideSeconds]
  );

  // Active step countdown tick
  useEffect(() => {
    if (!isRunning) {
      return;
    }
    const intervalId = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          setIsRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => window.clearInterval(intervalId);
  }, [isRunning]);

  // TTS halfway and completion milestones
  useEffect(() => {
    const prev = prevSecondsRef.current;
    prevSecondsRef.current = secondsLeft;

    if (!ttsConfig.enabled) {
      return;
    }

    if (
      shouldTriggerHalfwayTts(
        prev,
        secondsLeft,
        totalSeconds,
        halfwaySpokenRef.current
      )
    ) {
      halfwaySpokenRef.current = true;
      const msg = ttsConfig.halfwayMessage.trim();
      if (msg) {
        speakMessageSpanish(msg);
        showToast(`Mitad del tiempo: "${msg}"`);
      }
    } else if (shouldTriggerEndTts(prev, secondsLeft)) {
      const msg = ttsConfig.endMessage.trim();
      if (msg) {
        speakMessageSpanish(msg);
        showToast(`Tiempo finalizado: "${msg}"`);
      }
    }
  }, [secondsLeft, totalSeconds, ttsConfig, showToast]);

  // Background fasting countdown tick
  useEffect(() => {
    if (!fasting.active || !fasting.targetTimestampMs) {
      setFastingRemainingSeconds(0);
      return;
    }
    const updateRemaining = () => {
      setFastingRemainingSeconds(
        computeFastingRemainingSeconds(fasting.targetTimestampMs)
      );
    };
    updateRemaining();
    const intervalId = window.setInterval(updateRemaining, 1000);
    return () => window.clearInterval(intervalId);
  }, [fasting.active, fasting.targetTimestampMs]);

  const goToStep = useCallback(
    (nextStep: RoutineStep) => {
      setToastMessage(null);
      if (nextStep === 5) {
        setPlan((prev) =>
          prev.priority.trim() === '' && compass.objective.trim() !== ''
            ? { ...prev, priority: compass.objective.trim() }
            : prev
        );
      }
      configureTimerForStep(nextStep, energy, movementIntensity);
      setStep(nextStep);
    },
    [compass.objective, configureTimerForStep, energy, movementIntensity]
  );

  const handleStartMorning = () => {
    goToStep(1);
  };

  const handleSelectMovement = (intensity: MovementIntensity) => {
    cancelSpeech();
    halfwaySpokenRef.current = false;
    setMovementIntensity(intensity);
    const secs = timerOverrideSeconds ?? getMovementSeconds(intensity, energy);
    prevSecondsRef.current = secs;
    setSecondsLeft(secs);
    setTotalSeconds(secs);
    setIsRunning(false);
  };

  const handleAddTwoMinutes = () => {
    setSecondsLeft((prev) => prev + 120);
    setTotalSeconds((prev) => Math.max(prev + 120, secondsLeft + 120));
  };

  const handleConfirmFasting = () => {
    const targetTimestampMs = computeFastingTargetTimestamp(selectedFastingTime);
    setFasting({
      active: true,
      targetTimeHHMM: selectedFastingTime,
      targetTimestampMs,
    });
    setFastingRemainingSeconds(
      computeFastingRemainingSeconds(targetTimestampMs)
    );
    goToStep(5);
  };

  const handleNoFastingToday = () => {
    setFasting({
      active: false,
      targetTimeHHMM: selectedFastingTime,
      targetTimestampMs: null,
    });
    goToStep(5);
  };

  const handleStopFasting = () => {
    setFasting((prev) => ({
      ...prev,
      active: false,
      targetTimestampMs: null,
    }));
  };

  const handleFinishRoutine = () => {
    if (compass.objective.trim() === '' && plan.priority.trim() !== '') {
      setCompass((prev) => ({
        ...prev,
        objective: plan.priority.trim(),
      }));
    }
    goToStep(6);
  };

  const handleRestartRoutine = () => {
    setToastMessage(null);
    setIsRunning(false);
    setStep(0);
  };

  const handleChangeObjective = (value: string) => {
    setCompass((prev) => ({ ...prev, objective: value }));
  };

  const handleToggleObjectiveDone = () => {
    setCompass((prev) => ({ ...prev, objectiveDone: !prev.objectiveDone }));
  };

  const handleChangeSecondaryGoal = (id: string, value: string) => {
    setCompass((prev) => ({
      ...prev,
      secondaryGoals: prev.secondaryGoals.map((g) =>
        g.id === id ? { ...g, text: value } : g
      ) as DailyCompass['secondaryGoals'],
    }));
  };

  const handleToggleSecondaryDone = (id: string) => {
    setCompass((prev) => ({
      ...prev,
      secondaryGoals: prev.secondaryGoals.map((g) =>
        g.id === id ? { ...g, done: !g.done } : g
      ) as DailyCompass['secondaryGoals'],
    }));
  };

  const handleSaveAndSendNote = (note: ThoughtNote) => {
    setNotes((prev) => [note, ...prev]);
  };

  const handleDeleteNote = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
  };

  return (
    <div
      className="min-h-screen bg-[#F7F5F0] text-[#2D312E] flex flex-col"
      data-step={step}
      data-energy={energy}
    >
      <TopBarAndCompass
        currentStep={step}
        fastingActive={fasting.active}
        fastingTargetTimeHHMM={fasting.targetTimeHHMM}
        fastingRemainingSeconds={fastingRemainingSeconds}
        onStopFasting={handleStopFasting}
        compass={compass}
        onChangeObjective={handleChangeObjective}
        onToggleObjectiveDone={handleToggleObjectiveDone}
        onChangeSecondaryGoal={handleChangeSecondaryGoal}
        onToggleSecondaryDone={handleToggleSecondaryDone}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 pb-24">
        <div className="grid grid-cols-1 lg:grid-cols-[1.28fr_0.72fr] gap-6 items-start">
          <RoutineStepCard
            step={step}
            energy={energy}
            onSelectEnergy={setEnergy}
            onStartMorning={handleStartMorning}
            secondsLeft={secondsLeft}
            totalSeconds={totalSeconds}
            isRunning={isRunning}
            onToggleRun={() => setIsRunning((prev) => !prev)}
            onAddTwoMinutes={handleAddTwoMinutes}
            onNextStep={() => goToStep((step + 1) as RoutineStep)}
            onSkipStep={() => goToStep((step + 1) as RoutineStep)}
            movementIntensity={movementIntensity}
            onSelectMovement={handleSelectMovement}
            selectedFastingTime={selectedFastingTime}
            onSelectFastingTime={setSelectedFastingTime}
            onConfirmFasting={handleConfirmFasting}
            onNoFastingToday={handleNoFastingToday}
            fastingActive={fasting.active}
            fastingTargetTimeHHMM={fasting.targetTimeHHMM}
            fastingRemainingSeconds={fastingRemainingSeconds}
            plan={plan}
            onChangePlan={(field, value) =>
              setPlan((prev) => ({ ...prev, [field]: value }))
            }
            onFinishRoutine={handleFinishRoutine}
            onRestartRoutine={handleRestartRoutine}
            onShowToast={showToast}
          />

          <div className="space-y-6">
            <ThoughtBox
              recipientEmail={recipientEmail}
              onChangeRecipientEmail={setRecipientEmail}
              dailyObjective={compass.objective || plan.priority}
              notes={notes}
              onSaveAndSendNote={handleSaveAndSendNote}
              onDeleteNote={handleDeleteNote}
              onShowToast={showToast}
            />

            <TtsMessagesPanel
              config={ttsConfig}
              onToggleEnabled={() =>
                setTtsConfig((prev) => {
                  const nextEnabled = !prev.enabled;
                  if (!nextEnabled) cancelSpeech();
                  return { ...prev, enabled: nextEnabled };
                })
              }
              onChangeHalfwayMessage={(value) =>
                setTtsConfig((prev) => ({ ...prev, halfwayMessage: value }))
              }
              onChangeEndMessage={(value) =>
                setTtsConfig((prev) => ({ ...prev, endMessage: value }))
              }
              onTestMessage={(message) => {
                const trimmed = message.trim();
                if (!trimmed) {
                  showToast('Escribe un mensaje primero para probarlo.');
                  return;
                }
                const res = speakMessageSpanish(trimmed);
                showToast(
                  res.spoken
                    ? `Leyendo en voz alta: "${trimmed}"`
                    : `Vista previa del aviso: "${trimmed}"`
                );
              }}
            />
          </div>
        </div>
      </main>

      <ToastBanner
        message={toastMessage}
        onDismiss={() => setToastMessage(null)}
      />
    </div>
  );
}
