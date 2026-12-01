export const BREATH_WORK_ROUTES = {
  Overview: 'Breath Work',
  Practice: 'Breath Practice',
  'Skill library': 'Breath Skills',
  'My journal': 'Breath Journal',
  Safety: 'Breath Safety',
} as const;
export type BreathWorkView = keyof typeof BREATH_WORK_ROUTES;
export const BREATH_WORK_ICON_NAMES: Record<string, string> = {
  'Breath Work': 'dive-skills',
  'Breath Practice': 'freediver',
  'Breath Skills': 'dive-skills',
  'Breath Journal': 'logbook',
  'Breath Safety': 'emergency',
};
export function breathWorkView(route: string): BreathWorkView | null {
  return (
    (Object.keys(BREATH_WORK_ROUTES) as BreathWorkView[]).find(
      (view) => BREATH_WORK_ROUTES[view] === route,
    ) ?? null
  );
}
