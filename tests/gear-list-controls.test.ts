import { describe, expect, it } from 'vitest';
import { gearFilterOptions, matchesGearFilter, sortLoadouts } from '../components/gear/list-controls';

describe('gear list controls', () => {
  it('sorts loadouts by natural name or most recently updated and preserves the input', () => {
    const rows = [10, 2, 1].map(n => ({ entityId: String(n), name: `Suunto Tank POD #${n}`, modifiedAt: `2026-12-${String(n).padStart(2, '0')}` }));
    expect(sortLoadouts(rows, 'name-asc').map(row => row.entityId)).toEqual(['1', '2', '10']);
    expect(sortLoadouts(rows, 'name-desc').map(row => row.entityId)).toEqual(['10', '2', '1']);
    expect(sortLoadouts(rows, 'recent').map(row => row.entityId)).toEqual(['10', '2', '1']);
    expect(rows.map(row => row.entityId)).toEqual(['10', '2', '1']);
  });

  it('matches any selected option, normalises letter case and shows all with no selection', () => {
    const brands = gearFilterOptions(['Suunto', 'Scubapro', ' suunto ', undefined]);
    expect(brands).toEqual(['Scubapro', 'Suunto']);
    expect(matchesGearFilter('SUUNTO', brands)).toBe(true);
    expect(matchesGearFilter('Apeks', brands)).toBe(false);
    expect(matchesGearFilter(undefined, [])).toBe(true);
    expect(matchesGearFilter('Dive Computer', ['Regulator'])).toBe(false);
  });
});
