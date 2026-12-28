import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../renderWithProviders';
import { detail } from '../testing';
import { TitleEditor } from './TitleEditor';
import type { Saver } from './types';

const setup = (title = 'Fix the checkout export') => {
  const save = vi.fn().mockResolvedValue(true);
  const onClose = vi.fn();
  const saver = { save, saving: false } as unknown as Saver;
  renderWithProviders(<TitleEditor item={detail({ title })} saver={saver} onClose={onClose} />);
  return { save, onClose, user: userEvent.setup() };
};

describe('TitleEditor', () => {
  it('saves the edited title and closes', async () => {
    const { save, onClose, user } = setup();
    const field = screen.getByLabelText('Title');
    await user.clear(field);
    await user.type(field, 'Fix the invoice export');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(save).toHaveBeenCalledWith({ title: 'Fix the invoice export' });
  });

  it('refuses an empty title and explains why', async () => {
    const { save, onClose, user } = setup();
    await user.clear(screen.getByLabelText('Title'));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Enter a title.')).toBeInTheDocument();
    expect(save).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('stays open when saving fails so the text is not lost', async () => {
    const { save, onClose, user } = setup();
    save.mockResolvedValueOnce(false);
    await user.type(screen.getByLabelText('Title'), '!');
    await user.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(save).toHaveBeenCalled());
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByLabelText('Title')).toHaveValue('Fix the checkout export!');
  });
});
