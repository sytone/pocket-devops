import { describe, expect, it } from 'vitest';
import { fileIconKind, fileIconTone } from './file-icons';

describe('fileIconKind', () => {
  it.each([
    ['src', true, 'folder'],
    ['Program.cs', false, 'code'],
    ['app.tsx', false, 'code'],
    ['README.md', false, 'markdown'],
    ['logo.PNG', false, 'image'],
    ['package.json', false, 'config'],
    ['Usage.csproj', false, 'project'],
    ['Storefront.sln', false, 'project'],
    ['build.ps1', false, 'script'],
    ['Dockerfile', false, 'config'],
    ['Makefile', false, 'script'],
    ['.gitignore', false, 'config'],
    ['data.csv', false, 'data'],
    ['pkg.nupkg', false, 'archive'],
    ['spec.pdf', false, 'document'],
    ['LICENSE', false, 'document'],
    ['notes.xyz', false, 'text'],
    ['noextension', false, 'text'],
  ] as const)('%s (folder: %s) -> %s', (name, isFolder, expected) => {
    expect(fileIconKind(name, isFolder)).toBe(expected);
  });

  it('treats folders as folders even when named like files', () => {
    expect(fileIconKind('docs.md', true)).toBe('folder');
  });

  it('gives every kind a tone', () => {
    expect(fileIconTone('folder')).toBe('info');
    expect(fileIconTone('text')).toBe('neutral');
  });
});
