export type PracticeId = 'settle' | 'body-scan' | 'dry-hold';
export type Phase = {
  kind: 'settle' | 'scan' | 'hold' | 'recover';
  label: string;
  seconds: number;
  round: number;
};
export type HoldSettings = {
  holdSeconds: number;
  rounds: number;
  recoverySeconds: number;
};
export const DEFAULT_HOLD_SETTINGS: HoldSettings = {
  holdSeconds: 15,
  rounds: 3,
  recoverySeconds: 90,
};

export function makePractice(
  id: PracticeId,
  settings = DEFAULT_HOLD_SETTINGS,
): Phase[] {
  if (id === 'settle')
    return [
      {
        kind: 'settle',
        label: 'Settle into stillness',
        seconds: 180,
        round: 1,
      },
    ];
  if (id === 'body-scan')
    return [
      {
        kind: 'scan',
        label: 'Release unnecessary tension',
        seconds: 180,
        round: 1,
      },
    ];
  if (id !== 'dry-hold') throw new Error('Choose an available practice.');
  if (
    !Number.isInteger(settings.holdSeconds) ||
    settings.holdSeconds < 5 ||
    settings.holdSeconds > 60 ||
    !Number.isInteger(settings.rounds) ||
    settings.rounds < 1 ||
    settings.rounds > 4 ||
    ![90, 120].includes(settings.recoverySeconds)
  )
    throw new Error(
      'Choose 5–60 seconds, 1–4 rounds, and 90 or 120 seconds of recovery.',
    );
  return [
    {
      kind: 'settle',
      label: 'Breathe normally and settle',
      seconds: 60,
      round: 1,
    },
    ...Array.from({ length: settings.rounds }, (_, i): Phase[] => [
      {
        kind: 'hold',
        label: 'Gentle dry hold',
        seconds: settings.holdSeconds,
        round: i + 1,
      },
      {
        kind: 'recover',
        label: 'Breathe normally and recover',
        seconds: settings.recoverySeconds,
        round: i + 1,
      },
    ]).flat(),
  ];
}

export type TimerState = {
  status: 'running' | 'complete' | 'stopped';
  index: number;
  phaseElapsedMs: number;
  elapsedMs: number;
  lastTickMs: number;
  holds: number[];
  endedEarly: boolean;
};
export function startTimer(now: number): TimerState {
  return {
    status: 'running',
    index: 0,
    phaseElapsedMs: 0,
    elapsedMs: 0,
    lastTickMs: now,
    holds: [],
    endedEarly: false,
  };
}
export function stopTimer(state: TimerState, phases: Phase[]): TimerState {
  if (state.status !== 'running') return state;
  const holding = phases[state.index]?.kind === 'hold';
  return {
    ...state,
    status: 'stopped',
    endedEarly: true,
    holds:
      holding && state.phaseElapsedMs >= 1000
        ? [...state.holds, Math.floor(state.phaseElapsedMs / 1000)]
        : state.holds,
  };
}
export function tickTimer(
  state: TimerState,
  phases: Phase[],
  now: number,
): TimerState {
  if (state.status !== 'running') return state;
  const delta = Math.max(0, now - state.lastTickMs);
  // A suspended tab/device must never silently skip recovery or begin a hold.
  if (delta > 2500) return stopTimer(state, phases);
  const phase = phases[state.index];
  if (!phase) return { ...state, status: 'complete' };
  const used = Math.min(delta, phase.seconds * 1000 - state.phaseElapsedMs);
  const next = {
    ...state,
    phaseElapsedMs: state.phaseElapsedMs + used,
    elapsedMs: state.elapsedMs + used,
    lastTickMs: now,
  };
  if (next.phaseElapsedMs < phase.seconds * 1000) return next;
  return {
    ...next,
    index: state.index + 1,
    phaseElapsedMs: 0,
    status: state.index + 1 >= phases.length ? 'complete' : 'running',
    holds:
      phase.kind === 'hold' ? [...state.holds, phase.seconds] : state.holds,
  };
}
export function endHold(state: TimerState, phases: Phase[]): TimerState {
  if (state.status !== 'running' || phases[state.index]?.kind !== 'hold')
    return state;
  return {
    ...state,
    index: state.index + 1,
    phaseElapsedMs: 0,
    endedEarly: true,
    holds: [...state.holds, Math.floor(state.phaseElapsedMs / 1000)],
  };
}
export function formatSeconds(value: number): string {
  const seconds = Math.max(0, Math.ceil(value));
  return `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')}:${(seconds % 60).toString().padStart(2, '0')}`;
}
export const PRACTICE_NAMES: Record<PracticeId, string> = {
  settle: 'Find your calm',
  'body-scan': 'The body scan',
  'dry-hold': 'Gentle dry holds',
};
export type PracticeRecord = {
  entityId: string;
  practiceId: PracticeId;
  startedAt: string;
  durationSeconds: number;
  holds: number[];
  outcome: 'complete' | 'stopped';
  comfort: number;
  notes: string;
};
export function validatePractice(input: PracticeRecord) {
  if (!Object.hasOwn(PRACTICE_NAMES, input.practiceId))
    throw new Error('Choose an available practice.');
  if (!input.entityId || !Number.isFinite(Date.parse(input.startedAt)))
    throw new Error('The practice date or ID is missing.');
  if (
    !Number.isInteger(input.durationSeconds) ||
    input.durationSeconds < 1 ||
    input.durationSeconds > 7200
  )
    throw new Error('Practice duration must be between 1 second and 2 hours.');
  if (
    !Array.isArray(input.holds) ||
    input.holds.length > 4 ||
    input.holds.some((s) => !Number.isInteger(s) || s < 0 || s > 60)
  )
    throw new Error('Invalid hold record.');
  if (input.practiceId !== 'dry-hold' && input.holds.length)
    throw new Error('Relaxation practices do not include holds.');
  if (
    !['complete', 'stopped'].includes(input.outcome) ||
    !Number.isInteger(input.comfort) ||
    input.comfort < 1 ||
    input.comfort > 5
  )
    throw new Error('Choose a valid outcome and comfort rating.');
  if (typeof input.notes !== 'string' || input.notes.length > 2000)
    throw new Error('Keep notes within 2,000 characters.');
}

export function practiceSummary(records: PracticeRecord[], now = new Date()) {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const recent = records.filter(
    (row) =>
      Date.parse(row.startedAt) >= start.getTime() &&
      Date.parse(row.startedAt) <= now.getTime(),
  );
  return {
    sessions: records.length,
    minutes: Math.round(
      records.reduce((sum, r) => sum + r.durationSeconds, 0) / 60,
    ),
    recent: recent.length,
    comfort: recent.length
      ? (recent.reduce((sum, r) => sum + r.comfort, 0) / recent.length).toFixed(
          1,
        )
      : null,
  };
}
