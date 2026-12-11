'use client';

import { useId } from 'react';

const loadoutName = new Intl.Collator('en-GB', { numeric: true, sensitivity: 'base' });
const loadoutOrders = ['name-asc', 'name-desc', 'recent'] as const;
export type LoadoutOrder = typeof loadoutOrders[number];

export function sortLoadouts<T extends { name: string; modifiedAt: string; entityId: string }>(rows: readonly T[], order: LoadoutOrder): T[] {
  return [...rows].sort((a, b) => {
    const byName = loadoutName.compare(a.name, b.name);
    if (order === 'recent') {
      const byDate = (b.modifiedAt ?? '').localeCompare(a.modifiedAt ?? '');
      if (byDate) return byDate;
    }
    return (order === 'name-desc' ? -byName : byName) || a.entityId.localeCompare(b.entityId);
  });
}

export function LoadoutSort({ value, setValue }: { value: LoadoutOrder; setValue: (value: LoadoutOrder) => void }) {
  return <label className="loadout-sort">Sort loadouts
    <select value={value} onChange={(event) => {
      const next = loadoutOrders.find((order) => order === event.target.value);
      if (next) setValue(next);
    }}>
      <option value="name-asc">Name A–Z</option>
      <option value="name-desc">Name Z–A</option>
      <option value="recent">Recently updated</option>
    </select>
  </label>;
}

export function GearMultiFilter({ label, options, values, onChange }: {
  label: string;
  options: string[];
  values: string[];
  onChange: (values: string[]) => void;
}) {
  const help = useId();
  return <details className="gear-multi-filter">
    <summary>{label} · {values.length ? `${values.length} selected` : 'All'}</summary>
    <div className="gear-multi-filter-panel">
      <label>{label}
        <select multiple value={values} size={Math.min(8, Math.max(2, options.length))}
          aria-describedby={help} onChange={(event) => onChange(Array.from(event.currentTarget.selectedOptions, (option) => option.value))}>
          {options.map((option) => <option key={option} value={option}>{option}</option>)}
        </select>
      </label>
      <small id={help}>Hold Ctrl (Windows) or ⌘ (Mac) to select several.</small>
      <button type="button" className="focus-secondary" onClick={() => onChange([])} disabled={!values.length}>Clear {label.toLowerCase()}</button>
    </div>
  </details>;
}

export function gearFilterOptions(values: Array<string | undefined>): string[] {
  const labels = new Map<string, string>();
  for (const value of values) {
    const label = value?.trim();
    if (label && !labels.has(label.toLocaleLowerCase('en-GB'))) labels.set(label.toLocaleLowerCase('en-GB'), label);
  }
  return Array.from(labels.values()).sort(loadoutName.compare);
}

export function matchesGearFilter(value: string | undefined, selected: string[]): boolean {
  return selected.length === 0 || selected.some((option) =>
    option.toLocaleLowerCase('en-GB') === value?.trim().toLocaleLowerCase('en-GB'),
  );
}
