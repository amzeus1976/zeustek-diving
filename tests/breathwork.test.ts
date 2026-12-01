import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  DEFAULT_HOLD_SETTINGS,
  endHold,
  makePractice,
  practiceSummary,
  startTimer,
  stopTimer,
  tickTimer,
  validatePractice,
  type PracticeRecord,
} from '../lib/breathwork/practice';
import {
  listBreathPractices,
  removeBreathPractice,
  saveBreathPractice,
} from '../lib/offline/breathwork';
import { configureDiveStore, saveLocalRecord } from '../lib/offline/dive-store';
import { zeustekDb } from '../lib/offline/db';
import {
  localBackupPayload,
  restoreLocalPayload,
} from '../lib/offline/local-backup';

const record = (patch: Partial<PracticeRecord> = {}): PracticeRecord => ({
  entityId: crypto.randomUUID(),
  practiceId: 'dry-hold',
  startedAt: '2026-12-01T12:00:00Z',
  durationSeconds: 375,
  holds: [15, 15, 15],
  outcome: 'complete',
  comfort: 4,
  notes: 'Relaxed shoulders.',
  ...patch,
});
beforeEach(async () => {
  vi.stubGlobal('window', new EventTarget());
  vi.stubGlobal('navigator', { onLine: false });
  vi.stubGlobal('fetch', vi.fn());
  configureDiveStore('breath-owner');
  await zeustekDb.open();
  for (const table of zeustekDb.tables) await table.clear();
});
afterEach(() => vi.unstubAllGlobals());

describe('breath practice boundaries', () => {
  it('keeps relaxation free of breath holds and uses complete fixed recovery after every hold', () => {
    expect(makePractice('settle').map((p) => p.kind)).toEqual(['settle']);
    expect(makePractice('body-scan').map((p) => p.kind)).toEqual(['scan']);
    const plan = makePractice('dry-hold');
    expect(plan.map((p) => p.kind)).toEqual([
      'settle',
      'hold',
      'recover',
      'hold',
      'recover',
      'hold',
      'recover',
    ]);
    expect(
      plan.filter((p) => p.kind === 'recover').map((p) => p.seconds),
    ).toEqual([90, 90, 90]);
    expect(plan.reduce((sum, p) => sum + p.seconds, 0)).toBe(375);
  });
  it.each([
    { holdSeconds: 61 },
    { holdSeconds: 0 },
    { holdSeconds: NaN },
    { rounds: 5 },
    { rounds: 1.5 },
    { recoverySeconds: 30 },
  ])('rejects unsupported settings %j', (patch) => {
    expect(() =>
      makePractice('dry-hold', { ...DEFAULT_HOLD_SETTINGS, ...patch }),
    ).toThrow();
  });
  it('stops after suspension without silently advancing into another hold', () => {
    const phases = makePractice('dry-hold');
    const state = tickTimer(startTimer(0), phases, 60000);
    expect(state.status).toBe('stopped');
    expect(state.index).toBe(0);
    expect(state.holds).toEqual([]);
  });
  it('runs through every phase and includes the final recovery before completing', () => {
    const phases = makePractice('dry-hold', {
      holdSeconds: 5,
      rounds: 1,
      recoverySeconds: 90,
    });
    let state = startTimer(0);
    for (let now = 1000; now <= 65000; now += 1000)
      state = tickTimer(state, phases, now);
    expect(state.index).toBe(2);
    expect(state.status).toBe('running');
    expect(state.holds).toEqual([5]);
    for (let now = 66000; now <= 155000; now += 1000)
      state = tickTimer(state, phases, now);
    expect(state.status).toBe('complete');
    expect(state.elapsedMs).toBe(155000);
  });
  it('allows an early hold end without shortening the following recovery', () => {
    const phases = makePractice('dry-hold');
    let state = startTimer(0);
    for (let now = 1000; now <= 63000; now += 1000)
      state = tickTimer(state, phases, now);
    state = endHold(state, phases);
    expect(state.holds).toEqual([3]);
    expect(state.endedEarly).toBe(true);
    expect(phases[state.index]?.kind).toBe('recover');
    expect(state.phaseElapsedMs).toBe(0);
    expect(phases[state.index]?.seconds).toBe(90);
    expect(stopTimer(state, phases).status).toBe('stopped');
  });
  it('ignores timer ticks after stop and does not invent partial hold time', () => {
    const phases = makePractice('dry-hold');
    const state = stopTimer(startTimer(0), phases);
    expect(tickTimer(state, phases, 999999)).toEqual(state);
    expect(state.holds).toEqual([]);
  });
  it('rejects non-finite durations, inappropriate holds, and invalid comfort', () => {
    expect(() => validatePractice(record({ durationSeconds: NaN }))).toThrow();
    expect(() => validatePractice(record({ holds: [Infinity] }))).toThrow();
    expect(() => validatePractice(record({ practiceId: 'settle' }))).toThrow();
    expect(() => validatePractice(record({ comfort: 0 }))).toThrow();
  });
  it('reports honest weekly comfort and excludes future entries', () => {
    expect(
      practiceSummary([], new Date('2026-12-01T15:00:00Z')).comfort,
    ).toBeNull();
    const summary = practiceSummary(
      [record(), record({ startedAt: '2027-01-01T00:00:00Z', comfort: 1 })],
      new Date('2026-12-01T15:00:00Z'),
    );
    expect(summary.recent).toBe(1);
    expect(summary.comfort).toBe('4.0');
  });
});

describe('private canonical journal storage', () => {
  it('saves idempotently through the existing event/outbox store and survives reopen and backup', async () => {
    const entry = record();
    await saveBreathPractice(entry);
    await saveBreathPractice(entry);
    expect(await listBreathPractices()).toHaveLength(1);
    expect(await zeustekDb.events.count()).toBeGreaterThan(0);
    expect(await zeustekDb.outbox.count()).toBeGreaterThan(0);
    const backup = await localBackupPayload();
    for (const table of zeustekDb.tables) await table.clear();
    await restoreLocalPayload(backup);
    zeustekDb.close();
    await zeustekDb.open();
    expect(await listBreathPractices()).toEqual([
      expect.objectContaining(entry),
    ]);
    expect(fetch).not.toHaveBeenCalled();
  });
  it('keeps household accounts separate and can delete only a practice record', async () => {
    const entry = record();
    await saveBreathPractice(entry);
    configureDiveStore('other-household-account');
    expect(await listBreathPractices()).toHaveLength(0);
    await expect(removeBreathPractice(entry.entityId)).rejects.toThrow();
    configureDiveStore('breath-owner');
    await saveLocalRecord('equipment', {
      entityId: 'existing-equipment',
      name: 'Keep me',
    });
    await expect(removeBreathPractice('existing-equipment')).rejects.toThrow();
    await removeBreathPractice(entry.entityId);
    expect(await listBreathPractices()).toHaveLength(0);
    expect(
      (await zeustekDb.entities.get('dive:breath-owner:existing-equipment'))
        ?.deleted,
    ).toBe(0);
  });
  it('requires an account before writes', async () => {
    configureDiveStore('');
    await expect(saveBreathPractice(record())).rejects.toThrow('Sign in');
  });
});
