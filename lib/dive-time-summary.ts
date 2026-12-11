import { isConfinedWaterDive } from './dive-record-details';
import type { DiveRecord } from './offline/dives';
import type { ProfessionalEvidenceRecord } from './offline/professional-development';

type Dive = Pick<DiveRecord, 'diveTypes' | 'bottomTimeMin'> & { entityId: string };
type Evidence = Pick<ProfessionalEvidenceRecord, 'evidenceType' | 'relatedDiveId' | 'payload'>;

function bottomTime(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : null;
}

export function diveTimeSummary(dives: readonly Dive[], evidence: readonly Evidence[]) {
  const openWater = { count: 0, minutes: 0, missing: 0 };
  const confinedWater = { count: 0, minutes: 0, missing: 0 };
  const poolTraining = { count: 0, minutes: 0, missing: 0 };
  const confinedById = new Map<string, number | null>();
  for (const dive of dives) {
    const minutes = bottomTime(dive.bottomTimeMin);
    if (isConfinedWaterDive(dive)) confinedById.set(dive.entityId, minutes);
    else {
      openWater.count++;
      openWater.minutes += minutes ?? 0;
      if (minutes === null) openWater.missing++;
    }
  }

  const linkedPoolTraining = new Map<string, number | null>();
  const standalonePoolTraining: Array<number | null> = [];
  for (const entry of evidence) {
    if (entry.evidenceType !== 'pool-session') continue;
    const minutes = bottomTime(entry.payload.bottomTimeMin);
    if (entry.relatedDiveId && confinedById.has(entry.relatedDiveId)) {
      const previous = linkedPoolTraining.get(entry.relatedDiveId) ?? null;
      linkedPoolTraining.set(entry.relatedDiveId, previous === null ? minutes : Math.max(previous, minutes ?? previous));
    } else {
      standalonePoolTraining.push(minutes);
    }
  }

  const linkedMinutes: Array<number | null> = [];
  for (const [id, minutes] of linkedPoolTraining) {
    const recorded = confinedById.get(id) ?? minutes;
    confinedById.set(id, recorded);
    linkedMinutes.push(recorded);
  }
  for (const minutes of [...standalonePoolTraining, ...linkedMinutes]) {
    poolTraining.count++;
    poolTraining.minutes += minutes ?? 0;
    if (minutes === null) poolTraining.missing++;
  }
  // A linked record appears in both lists but only adds to the combined total once.
  for (const minutes of [...confinedById.values(), ...standalonePoolTraining]) {
    confinedWater.count++;
    confinedWater.minutes += minutes ?? 0;
    if (minutes === null) confinedWater.missing++;
  }
  return {
    openWater, confinedWater, poolTraining,
    totalMinutes: openWater.minutes + confinedWater.minutes,
  };
}
