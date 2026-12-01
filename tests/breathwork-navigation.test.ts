import { describe, expect, it } from 'vitest';
import {
  BREATH_WORK_ROUTES,
  breathWorkView,
} from '../lib/breathwork/navigation';
import {
  WORKFLOW_SECTIONS,
  workflowRoutesForSection,
} from '../lib/workflow/workflow-model';
import {
  parseWorkflowDestination,
  workflowDestinationUrl,
} from '../lib/workflow/workflow-destination';
import { EditorNavigationGuard } from '../lib/editor/navigation-guard';
import {
  makePractice,
  startTimer,
  stopTimer,
} from '../lib/breathwork/practice';

describe('Breath Work in the existing ZeusTek workflow', () => {
  it('provides a dedicated navigation section with every practice view exactly once', () => {
    expect(WORKFLOW_SECTIONS.find((s) => s.key === 'breath-work')?.label).toBe(
      'Breath Work',
    );
    const routes = workflowRoutesForSection('breath-work');
    expect(routes.map((r) => r.route)).toEqual(
      Object.values(BREATH_WORK_ROUTES),
    );
    expect(routes.every((r) => r.implemented)).toBe(true);
  });
  it.each(Object.entries(BREATH_WORK_ROUTES))(
    'round trips %s through the canonical URL and browser-history destination',
    (view, route) => {
      const url = workflowDestinationUrl({ route });
      expect(parseWorkflowDestination(url)).toEqual({ route });
      expect(breathWorkView(parseWorkflowDestination(url).route)).toBe(view);
    },
  );
  it('recognises the earlier breathwork name without changing unrelated routes', () => {
    expect(parseWorkflowDestination('?section=Breathwork').route).toBe(
      'Breath Work',
    );
    expect(breathWorkView('Logbook')).toBeNull();
    expect(parseWorkflowDestination('?section=Cylinders+%26+Gas').route).toBe(
      'Cylinders & Gas',
    );
  });
  it('uses the shared navigation contract to stop before leaving an active practice', () => {
    const guard = new EditorNavigationGuard();
    const phases = makePractice('dry-hold');
    let timer = startTimer(0);
    let navigated = false;
    const release = guard.register(() => {
      timer = stopTimer(timer, phases);
    });
    guard.request(() => {
      navigated = true;
    });
    expect(timer.status).toBe('stopped');
    expect(navigated).toBe(false);
    release();
    guard.request(() => {
      navigated = true;
    });
    expect(navigated).toBe(true);
  });
});
