import { useLayoutEffect } from 'react';

export type Scenario = 'medical' | 'subscription' | 'senior' | 'utility';

export const standaloneTitles: Record<Scenario, string> = {
  medical: 'Medical billing sample — ClearView',
  subscription: 'Internet checkout sample — ClearView',
  senior: 'Senior tax service sample — ClearView',
  utility: 'Energy plan sample — ClearView',
};

export function readStandaloneScenario(search: string): Scenario | null {
  const value = new URLSearchParams(search).get('standalone');
  if (value === 'telecom') return 'subscription';
  return value === 'medical' || value === 'subscription' || value === 'senior' || value === 'utility' ? value : null;
}

// Sandbox page identity only; does not scan, repair, or import data.
export function PageTitle({ title }: { title: string }) {
  useLayoutEffect(() => { document.title = title; }, [title]);
  return null;
}
