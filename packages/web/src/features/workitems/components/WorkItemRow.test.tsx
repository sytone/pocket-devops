import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { wiKeys } from '../api';
import { renderWithProviders, testQueryClient } from '../renderWithProviders';
import { BUG_TYPE, person, summary } from '../testing';
import { WorkItemRow } from './WorkItemRow';

const render = (item = summary(), showAssignee?: boolean) => {
  const client = testQueryClient();
  client.setQueryData(wiKeys.types, [BUG_TYPE]);
  return renderWithProviders(<WorkItemRow item={item} showAssignee={showAssignee} />, { client });
};

describe('WorkItemRow', () => {
  it('links to the work item and shows its id, title, state and tags', () => {
    render(
      summary({
        id: 4521,
        title: 'Fix the checkout export',
        state: 'Active',
        tags: ['checkout', 'urgent', 'q3'],
      }),
    );

    const link = screen.getByRole('link');
    expect(link).toHaveAttribute('href', '/work/4521');
    expect(link).toHaveTextContent('#4521');
    expect(link).toHaveTextContent('Fix the checkout export');
    expect(link).toHaveTextContent('Active');
    expect(link).toHaveTextContent('checkout');
    expect(link).toHaveTextContent('urgent');
    expect(link).toHaveTextContent('+1');
    expect(link).not.toHaveTextContent('q3');
  });

  it('shows the priority as text and the assignee as an avatar', () => {
    render(summary({ priority: 1, assignedTo: person('Ada Lovelace') }));
    expect(screen.getByRole('link')).toHaveTextContent('Priority 1, Critical');
    expect(screen.getByRole('img', { name: 'Ada Lovelace' })).toBeInTheDocument();
  });

  it('can hide the assignee for lists that are about one person', () => {
    render(summary({ assignedTo: person('Ada Lovelace') }), false);
    expect(screen.queryByRole('img', { name: 'Ada Lovelace' })).toBeNull();
  });
});
