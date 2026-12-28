import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { Group, ListRow } from './List';

describe('ListRow', () => {
  it('renders an internal link, an external link or a button depending on its props', () => {
    render(
      <MemoryRouter>
        <Group>
          <ListRow title="Internal" to="/work/1" />
          <ListRow title="External" href="https://dev.azure.com/contoso" />
          <ListRow title="Action" onClick={() => undefined} />
          <ListRow title="Static" />
        </Group>
      </MemoryRouter>,
    );

    expect(screen.getByRole('link', { name: /Internal/ })).toHaveAttribute('href', '/work/1');
    const external = screen.getByRole('link', { name: /External/ });
    expect(external).toHaveAttribute('href', 'https://dev.azure.com/contoso');
    expect(external).toHaveAttribute('target', '_blank');
    expect(external).toHaveAttribute('rel', expect.stringContaining('noreferrer'));
    expect(screen.getByRole('button', { name: /Action/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Static/ })).toBeNull();
  });

  it('calls onClick when tapped', async () => {
    const onClick = vi.fn();
    render(<ListRow title="Tap me" onClick={onClick} />);
    await userEvent.click(screen.getByRole('button', { name: /Tap me/ }));
    expect(onClick).toHaveBeenCalledOnce();
  });
});
