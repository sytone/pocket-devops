import { describe, expect, it } from 'vitest';
import { makePipeline } from '../testing';
import { blockedReason, filterPipelines, folderLabel, pausedNotice } from './pipelines';

describe('pipeline helpers', () => {
  const list = [
    makePipeline({ id: 1, name: 'Storefront CI', folder: '\\Storefront' }),
    makePipeline({ id: 2, name: 'Deploy', folder: '\\Ops\\Prod' }),
  ];

  it('searches name and folder, ignoring case', () => {
    expect(filterPipelines(list, 'storefront').map((p) => p.id)).toEqual([1]);
    expect(filterPipelines(list, 'ops\\prod').map((p) => p.id)).toEqual([2]);
    expect(filterPipelines(list, '  ')).toHaveLength(2);
  });

  it('formats folders', () => {
    expect(folderLabel('\\Ops\\Prod')).toBe('Ops › Prod');
    expect(folderLabel('\\')).toBe('');
  });

  it('only blocks disabled pipelines and warns on paused ones', () => {
    expect(blockedReason({ queueStatus: 'disabled' })).toBeTruthy();
    expect(blockedReason({ queueStatus: 'paused' })).toBeUndefined();
    expect(pausedNotice({ queueStatus: 'paused' })).toMatch(/paused/);
    expect(pausedNotice({ queueStatus: 'enabled' })).toBeUndefined();
  });
});
