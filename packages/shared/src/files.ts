import type { FileKind } from './git';

const IMAGE_EXTENSIONS = new Set([
  'png',
  'jpg',
  'jpeg',
  'gif',
  'webp',
  'bmp',
  'ico',
  'svg',
  'avif',
]);
const MARKDOWN_EXTENSIONS = new Set(['md', 'markdown', 'mdx']);

/** File extension (lower-case, no dot) or empty string. */
export function extensionOf(path: string): string {
  const name = path.split('/').pop() ?? '';
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : '';
}

const LANGUAGE_BY_EXTENSION: Record<string, string> = {
  ts: 'typescript',
  tsx: 'typescript',
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  json: 'json',
  jsonc: 'json',
  cs: 'csharp',
  csx: 'csharp',
  csproj: 'xml',
  props: 'xml',
  targets: 'xml',
  sln: 'ini',
  xml: 'xml',
  xaml: 'xml',
  config: 'xml',
  html: 'xml',
  htm: 'xml',
  css: 'css',
  scss: 'scss',
  less: 'less',
  py: 'python',
  ps1: 'powershell',
  psm1: 'powershell',
  psd1: 'powershell',
  sh: 'bash',
  bash: 'bash',
  cmd: 'dos',
  bat: 'dos',
  yml: 'yaml',
  yaml: 'yaml',
  md: 'markdown',
  sql: 'sql',
  kql: 'sql',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  h: 'cpp',
  c: 'c',
  go: 'go',
  rs: 'rust',
  java: 'java',
  kt: 'kotlin',
  swift: 'swift',
  rb: 'ruby',
  php: 'php',
  toml: 'ini',
  ini: 'ini',
  tf: 'hcl',
  bicep: 'bicep',
  dockerfile: 'dockerfile',
  proto: 'protobuf',
  gradle: 'groovy',
  razor: 'xml',
  cshtml: 'xml',
};

const LANGUAGE_BY_FILENAME: Record<string, string> = {
  dockerfile: 'dockerfile',
  makefile: 'makefile',
  '.gitignore': 'bash',
  '.editorconfig': 'ini',
};

/** highlight.js language id for a path, when we know one. */
export function languageForPath(path: string): string | undefined {
  const name = (path.split('/').pop() ?? '').toLowerCase();
  return LANGUAGE_BY_FILENAME[name] ?? LANGUAGE_BY_EXTENSION[extensionOf(path)];
}

/** Classifies a file by name only; text files may still turn out binary once bytes are read. */
export function kindForPath(path: string): FileKind {
  const ext = extensionOf(path);
  if (IMAGE_EXTENSIONS.has(ext)) return 'image';
  if (MARKDOWN_EXTENSIONS.has(ext)) return 'markdown';
  return 'text';
}
