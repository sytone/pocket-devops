import { Bug, FileText, Trophy } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { detail } from '../testing';
import {
  acceptanceSupport,
  completedWork,
  effortLabel,
  effortSupport,
  remainingWorkSupport,
  reproSupport,
  severitySupport,
} from './capabilities';
import { normalizeHex, readableOn, typeVisual } from './typeVisuals';

describe('field capabilities', () => {
  it('shows effort for backlog types and edits it only where Story points can be written', () => {
    expect(effortSupport({ type: 'User Story', effort: undefined })).toEqual({
      show: true,
      edit: true,
    });
    expect(effortSupport({ type: 'Product Backlog Item', effort: undefined })).toEqual({
      show: true,
      edit: false,
    });
    expect(effortSupport({ type: 'Product Backlog Item', effort: 5 })).toEqual({
      show: true,
      edit: true,
    });
    expect(effortSupport({ type: 'Task', effort: undefined })).toEqual({
      show: false,
      edit: false,
    });
  });

  it('shows remaining work for tasks or whenever it has a value', () => {
    expect(remainingWorkSupport({ type: 'Task', remainingWork: undefined }).show).toBe(true);
    expect(remainingWorkSupport({ type: 'Bug', remainingWork: 2 })).toEqual({
      show: true,
      edit: true,
    });
    expect(remainingWorkSupport({ type: 'Bug', remainingWork: undefined }).show).toBe(false);
  });

  it('shows acceptance criteria, repro steps and severity by type or content', () => {
    expect(acceptanceSupport({ type: 'user story', acceptanceCriteria: undefined }).show).toBe(
      true,
    );
    expect(acceptanceSupport({ type: 'Task', acceptanceCriteria: '<p>x</p>' }).show).toBe(true);
    expect(acceptanceSupport({ type: 'Task', acceptanceCriteria: undefined }).show).toBe(false);
    expect(reproSupport({ type: 'Bug', reproSteps: undefined }).show).toBe(true);
    expect(reproSupport({ type: 'Feature', reproSteps: undefined }).show).toBe(false);
    expect(severitySupport({ type: 'Bug', severity: undefined }).show).toBe(true);
    expect(severitySupport({ type: 'Task', severity: '2 - High' }).show).toBe(true);
  });

  it('reads completed work from the extra fields and labels effort like the template', () => {
    expect(
      completedWork(detail({ fields: { 'Microsoft.VSTS.Scheduling.CompletedWork': '3' } })),
    ).toBe('3');
    expect(completedWork(detail())).toBeUndefined();
    expect(effortLabel('User Story')).toBe('Story points');
    expect(effortLabel('Requirement')).toBe('Size');
    expect(effortLabel('Feature')).toBe('Effort');
  });
});

describe('type visuals', () => {
  it('normalises hex colours', () => {
    expect(normalizeHex('CC293D')).toBe('#cc293d');
    expect(normalizeHex('#CC293D')).toBe('#cc293d');
    expect(normalizeHex('ffcc293d')).toBe('#cc293d');
    expect(normalizeHex('xyz')).toBeUndefined();
    expect(normalizeHex(undefined)).toBeUndefined();
  });

  it('picks a readable glyph colour', () => {
    expect(readableOn('#f2cb1d')).toBe('#14181f');
    expect(readableOn('#004b50')).toBe('#ffffff');
  });

  it('prefers the server colour and icon, then the built-in per-type defaults, then a fallback', () => {
    expect(typeVisual('Bug')).toMatchObject({ Icon: Bug, color: '#cc293d' });
    expect(typeVisual('Bug', { color: '00ff00', icon: 'icon_trophy' })).toMatchObject({
      Icon: Trophy,
      color: '#00ff00',
    });
    expect(typeVisual('Something else')).toMatchObject({ Icon: FileText, color: '#7a859f' });
  });
});
