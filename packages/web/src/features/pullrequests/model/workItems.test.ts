import { describe, expect, it } from 'vitest';
import { workItemStateTone } from './workItems';

describe('workItemStateTone', () => {
  it('maps common process states and leaves the rest neutral', () => {
    expect(workItemStateTone('Closed')).toBe('success');
    expect(workItemStateTone(' Active ')).toBe('info');
    expect(workItemStateTone('Removed')).toBe('neutral');
    expect(workItemStateTone('Custom state')).toBe('neutral');
    expect(workItemStateTone(undefined)).toBe('neutral');
  });
});
