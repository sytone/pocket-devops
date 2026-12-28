import { extensionOf, kindForPath, type Tone } from '@pocket/shared';

export type FileIconKind =
  | 'folder'
  | 'code'
  | 'markdown'
  | 'image'
  | 'config'
  | 'project'
  | 'script'
  | 'data'
  | 'archive'
  | 'document'
  | 'text';

const CODE = new Set([
  'ts',
  'tsx',
  'js',
  'jsx',
  'mjs',
  'cjs',
  'cs',
  'csx',
  'java',
  'kt',
  'py',
  'rb',
  'go',
  'rs',
  'c',
  'h',
  'cpp',
  'hpp',
  'cc',
  'swift',
  'php',
  'scala',
  'fs',
  'vb',
  'css',
  'scss',
  'less',
  'html',
  'htm',
  'vue',
  'svelte',
  'sql',
  'kql',
  'proto',
  'razor',
  'cshtml',
]);
const CONFIG = new Set([
  'json',
  'yml',
  'yaml',
  'toml',
  'ini',
  'config',
  'conf',
  'props',
  'targets',
  'editorconfig',
  'env',
  'lock',
  'xml',
  'jsonc',
  'runsettings',
]);
const PROJECT = new Set([
  'csproj',
  'fsproj',
  'vbproj',
  'sln',
  'slnx',
  'vcxproj',
  'nuspec',
  'proj',
  'pubxml',
]);
const SCRIPT = new Set(['sh', 'bash', 'zsh', 'ps1', 'psm1', 'psd1', 'bat', 'cmd']);
const DATA = new Set(['csv', 'tsv', 'parquet', 'avro', 'db', 'sqlite', 'xlsx', 'xls', 'log']);
const ARCHIVE = new Set([
  'zip',
  'tar',
  'gz',
  'tgz',
  '7z',
  'rar',
  'nupkg',
  'jar',
  'war',
  'dll',
  'exe',
  'pdb',
  'bin',
]);
const DOCUMENT = new Set(['pdf', 'doc', 'docx', 'ppt', 'pptx', 'rtf', 'txt']);

const BY_NAME: Record<string, FileIconKind> = {
  dockerfile: 'config',
  makefile: 'script',
  jenkinsfile: 'script',
  codeowners: 'config',
  '.gitignore': 'config',
  '.gitattributes': 'config',
  '.editorconfig': 'config',
  '.dockerignore': 'config',
  '.npmrc': 'config',
  license: 'document',
  licence: 'document',
  notice: 'document',
};

/** Picks one of a handful of icon families for a tree entry from its name alone. */
export function fileIconKind(name: string, isFolder = false): FileIconKind {
  if (isFolder) return 'folder';
  const byName = BY_NAME[name.toLowerCase()];
  if (byName) return byName;
  const ext = extensionOf(name);
  if (PROJECT.has(ext)) return 'project';
  if (CONFIG.has(ext)) return 'config';
  if (SCRIPT.has(ext)) return 'script';
  if (DATA.has(ext)) return 'data';
  if (ARCHIVE.has(ext)) return 'archive';
  if (DOCUMENT.has(ext)) return 'document';
  if (CODE.has(ext)) return 'code';
  const kind = kindForPath(name);
  return kind === 'image' ? 'image' : kind === 'markdown' ? 'markdown' : 'text';
}

const TONES: Record<FileIconKind, Tone> = {
  folder: 'info',
  code: 'running',
  markdown: 'info',
  image: 'success',
  config: 'warning',
  project: 'running',
  script: 'success',
  data: 'warning',
  archive: 'neutral',
  document: 'neutral',
  text: 'neutral',
};

export const fileIconTone = (kind: FileIconKind): Tone => TONES[kind];
