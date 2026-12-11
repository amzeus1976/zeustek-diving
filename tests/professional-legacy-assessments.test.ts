import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { zeustekDb } from '../lib/offline/db';
import { configureDiveStore, saveLocalRecord } from '../lib/offline/dive-store';
import {
  evaluateProfessionalRequirement,
  listProfessionalEvidence,
  listProfessionalRequirementSets,
  saveProfessionalEvidence,
  saveProfessionalPathway,
  type ProfessionalEvaluationContext,
  type ProfessionalRequirementDefinition,
} from '../lib/offline/professional-development';

const legacy: ProfessionalRequirementDefinition = {
  key: '936b9006-f770-4e13-8ef9-598e158d3bb9',
  label: '800 metre snorkel swim assessment', kind: 'assessment', rule: {},
};
const result = {
  entityId: 'result-1', pathwayId: 'path-1', evidenceType: 'assessment-result',
  occurredAt: '2026-09-25T10:00:00Z', relatedDiveId: null,
  relatedSkillEvidenceId: null, relatedSiteId: null, evaluatorPersonId: null,
  attachmentIds: [], requirementSetId: 'set-v2', requirementKey: legacy.key,
  payload: { recordedResult: true, activityCode: legacy.key, completed: true,
    result: 'passed', assessorName: 'Synthetic assessor', markText: '4 / 5' },
  notes: null, createdAt: '', modifiedAt: '',
};
const context: ProfessionalEvaluationContext = {
  pathwayId: 'path-1', dives: [], certifications: [], skills: [], skillEvidence: [],
  professionalEvidence: [], sites: [], people: [], asOf: new Date('2026-09-26T12:00:00Z'),
};

describe('Results for older saved assessment criteria', () => {
  it.each([
    ['936b9006-f770-4e13-8ef9-598e158d3bb9', '800 metre snorkel swim assessment'],
    ['0183a185-4eac-4581-8505-c096398fcaaf', '15 minute float or tread assessment'],
    ['37676efe-bea4-4a4f-b360-b085b44ef516', '100 metre tired diver tow assessment'],
    ['f565f48f-6f67-4014-a1aa-ee30c7c50eda', 'Dive Theory exam'],
    ['97505908-a44e-43f8-9ed0-33f34a2445c4', 'PADI Standards exam'],
    ['8363c7c9-ddce-4f32-82c2-abc26a602d51', 'Divemaster professionalism'],
  ])('accepts an explicit assessor result for the saved %s criterion', (key, label) => {
    const criterion = { ...legacy, key, label };
    expect(evaluateProfessionalRequirement(criterion, 'set-v2', context).state).toBe('not_satisfied');
    const evidence = { ...result, requirementKey: key, payload: { ...result.payload, activityCode: key } };
    const evaluation = evaluateProfessionalRequirement(criterion, 'set-v2', { ...context, professionalEvidence: [evidence] });
    expect(evaluation.state).toBe('satisfied');
    expect(evaluation.evidence[0]).toMatchObject({ id: 'result-1' });
    expect(evaluation.evidence[0]?.label).toContain('4 / 5');
    expect(criterion.rule).toEqual({});
  });

  it('requires a confirmed result for the exact pathway, version and criterion', () => {
    for (const invalid of [
      { ...result, pathwayId: 'path-2' },
      { ...result, requirementSetId: 'set-v1' },
      { ...result, requirementKey: 'other' },
      { ...result, occurredAt: '2099-01-01T00:00:00Z' },
      { ...result, payload: { ...result.payload, recordedResult: false } },
      { ...result, payload: { ...result.payload, completed: false } },
      { ...result, payload: { ...result.payload, result: 'incomplete' } },
      { ...result, payload: { ...result.payload, assessorName: ' ' } },
      { ...result, payload: { ...result.payload, activityCode: 'another-criterion' } },
      { ...result, evidenceType: 'site-map' },
    ]) {
      expect(evaluateProfessionalRequirement(legacy, 'set-v2', { ...context, professionalEvidence: [invalid] }).state).toBe('not_satisfied');
    }
    const older = { ...result, requirementSetId: 'set-v1' };
    const link = { ...result, entityId: 'link', evidenceType: 'requirement-link',
      payload: { sourceKind: 'professional-evidence', sourceId: 'result-1' } };
    expect(evaluateProfessionalRequirement(legacy, 'set-v2', { ...context, professionalEvidence: [older, link] }).state).toBe('not_satisfied');
  });

  it('keeps partially configured or unsupported rules unresolved', () => {
    for (const rule of [{ source: 'unsupported' }, { skillKey: 'missing' }, { source: 'professional-evidence' }]) {
      expect(evaluateProfessionalRequirement({ ...legacy, rule }, 'set-v2', { ...context, professionalEvidence: [result] }).state).toBe('unknown');
    }
  });

  it('recognises an older passing exam already bound to this criterion with a canonical assessor', () => {
    const exam = { ...result, evidenceType: 'exam-result', evaluatorPersonId: 'assessor-1',
      payload: { activityCode: 'dive-theory-exam', result: 'passed' } };
    const run = (record: ProfessionalEvaluationContext['professionalEvidence'][number]) =>
      evaluateProfessionalRequirement(legacy, 'set-v2', { ...context, professionalEvidence: [record],
        people: [{ entityId: 'assessor-1' } as ProfessionalEvaluationContext['people'][number]] });
    expect(run(exam).state).toBe('satisfied');
    for (const invalid of [
      { ...exam, requirementKey: 'another-exam' },
      { ...exam, requirementSetId: 'set-v1' },
      { ...exam, evaluatorPersonId: null },
      { ...exam, evaluatorPersonId: 'missing' },
      { ...exam, relatedDiveId: 'missing' },
      { ...exam, evidenceType: 'site-map' },
      { ...exam, payload: { ...exam.payload, result: 'incomplete' } },
      { ...exam, payload: { ...exam.payload, rubricId: 'individual-skill-attempt' } },
    ]) expect(run(invalid).state).toBe('not_satisfied');
  });
});

describe('Saving results against historical empty rules', () => {
  beforeEach(async () => {
    vi.stubGlobal('window', new EventTarget());
    vi.stubGlobal('navigator', { onLine: false });
    configureDiveStore('legacy-assessment-test');
    await zeustekDb.open();
    for (const table of zeustekDb.tables) await table.clear();
  });
  afterEach(() => vi.unstubAllGlobals());

  it('saves and evaluates a result without rewriting the captured requirements', async () => {
    const snapshot = await saveLocalRecord('reference-requirement-set', {
      agency: 'Synthetic only', pathwayKey: 'test-only', versionLabel: 'v2',
      sourceCitation: 'Synthetic legacy fixture', capturedAt: '2026-09-24T10:00:00Z',
      effectiveFrom: null, requirements: [legacy],
    });
    const pathway = await saveProfessionalPathway({
      agency: 'Synthetic only', pathwayKey: 'test-only', displayName: 'Synthetic only',
      requirementSetId: snapshot.id, status: 'in_progress', startedAt: null, mentorPersonIds: [], notes: null,
    });
    const before = await listProfessionalRequirementSets();
    const { entityId: _id, ...record } = result;
    const input = { ...record, pathwayId: pathway.id, requirementSetId: snapshot.id };
    for (const invalid of [
      { ...input, requirementKey: 'missing' },
      { ...input, pathwayId: 'missing' },
      { ...input, evidenceType: 'site-map' },
      { ...input, payload: { ...input.payload, assessorName: '' } },
      { ...input, payload: { ...input.payload, result: 'incomplete' } },
    ]) await expect(saveProfessionalEvidence(invalid)).rejects.toThrow();
    expect(await listProfessionalEvidence()).toHaveLength(0);
    const saved = await saveProfessionalEvidence(input);
    const records = await listProfessionalEvidence();
    expect(records).toHaveLength(1);
    expect(records[0]).toMatchObject({ entityId: saved.id, payload: { markText: '4 / 5' } });
    expect(evaluateProfessionalRequirement(legacy, snapshot.id, { ...context, pathwayId: pathway.id, professionalEvidence: records }).state).toBe('satisfied');
    expect(await listProfessionalRequirementSets()).toEqual(before);
    const savedExam = await saveProfessionalEvidence({ ...input, evidenceType: 'exam-result' });
    expect((await listProfessionalEvidence()).find(item => item.entityId === savedExam.id)).toMatchObject({ evidenceType: 'exam-result' });
  });
});
