import { act, renderHook } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { ProjectProvider, useProject } from '@/app/ProjectProvider';
import { useRecentSearches } from './use-recent-searches';

function setup(organization = 'contoso') {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <ProjectProvider organization={organization} defaultProject="Web">
      {children}
    </ProjectProvider>
  );
  return renderHook(() => ({ project: useProject(), searches: useRecentSearches() }), { wrapper });
}

describe('project-scoped device state', () => {
  afterEach(() => localStorage.clear());

  it('swaps recent searches when the project changes and keeps each project its own list', () => {
    const { result } = setup();
    act(() => result.current.searches.remember('checkout'));
    expect(result.current.searches.recent).toEqual(['checkout']);

    act(() => result.current.project.setProject('Mobile'));
    expect(result.current.project.project).toBe('Mobile');
    expect(result.current.searches.recent).toEqual([]);
    act(() => result.current.searches.remember('login'));

    act(() => result.current.project.setProject('Web'));
    expect(result.current.searches.recent).toEqual(['checkout']);
  });

  it('remembers the chosen project per organization', () => {
    const contoso = setup('contoso');
    act(() => contoso.result.current.project.setProject('Mobile'));
    contoso.unmount();

    expect(setup('contoso').result.current.project.project).toBe('Mobile');
    expect(setup('fabrikam').result.current.project.project).toBe('Web');
  });
});
