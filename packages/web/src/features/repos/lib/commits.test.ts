import { describe, expect, it } from 'vitest';
import { committerDiffers, parentLabel, splitMessage } from './commits';

const person = (
  name: string,
  date = '2026-03-01T10:00:00Z',
  email = `${name}@contoso.example`,
) => ({
  name,
  email,
  date,
});

describe('splitMessage', () => {
  it('separates subject and body and keeps body line breaks', () => {
    const parts = splitMessage('Fix rounding\n\nRound half up.\n- one\n- two\n', 'Fix rounding');
    expect(parts).toEqual({ title: 'Fix rounding', body: 'Round half up.\n- one\n- two' });
  });

  it('handles subject-only and windows line endings', () => {
    expect(splitMessage('Just a subject')).toEqual({ title: 'Just a subject', body: '' });
    expect(splitMessage('Subject\r\n\r\nBody line\r\nSecond')).toEqual({
      title: 'Subject',
      body: 'Body line\nSecond',
    });
  });

  it('prefers the title the server computed', () => {
    expect(splitMessage('Merged PR 123: Title\n\nDetails', 'Merged PR 123: Title').body).toBe(
      'Details',
    );
    expect(splitMessage('')).toEqual({ title: '', body: '' });
  });
});

describe('committerDiffers', () => {
  it('is false without a committer or for the same person at the same time', () => {
    expect(committerDiffers(person('ann'), undefined)).toBe(false);
    expect(committerDiffers(person('ann'), person('Ann', '2026-03-01T10:00:20Z'))).toBe(false);
  });

  it('is true for another person or a clearly different time', () => {
    expect(committerDiffers(person('ann'), person('bob'))).toBe(true);
    expect(committerDiffers(person('ann'), person('ann', '2026-03-02T10:00:00Z'))).toBe(true);
    expect(committerDiffers(person('ann'), person('ann', undefined, 'other@contoso.example'))).toBe(
      true,
    );
  });
});

describe('parentLabel', () => {
  it('numbers parents only for merges', () => {
    expect(parentLabel(0, 1)).toBe('Parent');
    expect(parentLabel(1, 2)).toBe('Parent 2');
  });
});
