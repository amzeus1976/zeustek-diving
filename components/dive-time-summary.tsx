'use client';

import { useCallback, useState } from 'react';
import { useRecordRefresh } from './record-status';
import { formatDiveDuration } from '../lib/dive-duration';
import { diveTimeSummary } from '../lib/dive-time-summary';
import { listProfessionalEvidence } from '../lib/offline/professional-development';

export function DiveTimeSummary({ dives }: { dives: Parameters<typeof diveTimeSummary>[0] }) {
  const [poolEvidence, setPoolEvidence] = useState<Awaited<ReturnType<typeof listProfessionalEvidence>>>([]);
  const [poolUnavailable, setPoolUnavailable] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const records = await listProfessionalEvidence();
      setPoolEvidence(records.filter((entry) => entry.evidenceType === 'pool-session'));
      setPoolUnavailable(false);
    } catch {
      setPoolUnavailable(true);
    }
  }, []);
  useRecordRefresh(refresh);

  const { totalMinutes, openWater, confinedWater, poolTraining } = diveTimeSummary(dives, poolEvidence);
  const missing = openWater.missing + confinedWater.missing;
  return (
    <section className="focus-card dive-time-summary" aria-label="Time underwater">
      <h2>Time underwater</h2>
      <dl className="dive-time-breakdown">
        <div><dt>Total bottom time</dt><dd>{formatDiveDuration(totalMinutes)}</dd></div>
        <div><dt>Open water</dt><dd>{formatDiveDuration(openWater.minutes)} · {openWater.count} {openWater.count === 1 ? 'dive' : 'dives'}</dd></div>
        <div><dt>Confined water</dt><dd>{formatDiveDuration(confinedWater.minutes)} · {confinedWater.count} {confinedWater.count === 1 ? 'session' : 'sessions'}</dd></div>
        <div><dt>Divemaster pool sessions <small>Included in confined water</small></dt><dd>{formatDiveDuration(poolTraining.minutes)} · {poolTraining.count} {poolTraining.count === 1 ? 'session' : 'sessions'}</dd></div>
      </dl>
      {missing > 0 && <p className="focus-copy">{missing} {missing === 1 ? 'entry has' : 'entries have'} no recorded bottom time.</p>}
      {poolUnavailable && <p className="focus-copy" role="status">Pool evidence could not be refreshed. Totals may be incomplete.</p>}
    </section>
  );
}
