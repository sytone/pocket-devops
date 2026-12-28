import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { makeRun } from '../testing';
import { RunRow } from './RunRow';

const renderRow = (run = makeRun(), hidePipeline = false) =>
  render(
    <MemoryRouter>
      <RunRow run={run} hidePipeline={hidePipeline} />
    </MemoryRouter>,
  );

describe('RunRow', () => {
  it('links to the run and shows what ran, where and for whom', () => {
    renderRow();

    expect(screen.getByRole('link')).toHaveAttribute('href', '/pipelines/run/101');
    expect(screen.getByText('Storefront CI')).toBeInTheDocument();
    expect(screen.getByText('#20260301.4')).toBeInTheDocument();
    expect(screen.getByText('main')).toBeInTheDocument();
    expect(screen.getByText('Avery Smith')).toBeInTheDocument();
    expect(screen.getByText('abcdef1')).toBeInTheDocument();
  });

  it('states the status in words, not only by colour', () => {
    renderRow(makeRun({ status: 'failed' }));
    expect(screen.getByText('Failed')).toBeInTheDocument();
  });

  it('shows a pull request run by its label and a scheduled run as "Scheduled"', () => {
    renderRow(
      makeRun({
        branch: 'PR 4321',
        pullRequestId: 4321,
        requestedFor: {
          id: 'svc',
          displayName: 'Microsoft.VisualStudio.Services.TFS',
          uniqueName: 'svc',
        },
      }),
    );
    expect(screen.getByText('PR 4321')).toBeInTheDocument();
    expect(screen.getByText('Scheduled')).toBeInTheDocument();
    expect(screen.queryByText('Microsoft.VisualStudio.Services.TFS')).toBeNull();
  });

  it('leaves the pipeline name out when the screen is already about that pipeline', () => {
    renderRow(makeRun(), true);
    expect(screen.queryByText('Storefront CI')).toBeNull();
    expect(screen.getByText('#20260301.4')).toBeInTheDocument();
  });
});
