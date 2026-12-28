export type LogLineKind = 'plain' | 'error' | 'warning' | 'section' | 'command' | 'debug' | 'group';

export interface ParsedLogLine {
  /** 1-based line number in the full log. */
  number: number;
  /** Time of day (HH:MM:SS) when the line carried a timestamp. */
  time?: string;
  text: string;
  kind: LogLineKind;
}

const ISO_PREFIX = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})(?:\.\d+)?Z\s?/;
// eslint-disable-next-line no-control-regex -- matching ANSI escape sequences is the point
const ANSI = /\u001b\[[0-9;]*[A-Za-z]/g;
const MARKERS: ReadonlyArray<readonly [string, LogLineKind]> = [
  ['##[error]', 'error'],
  ['##[warning]', 'warning'],
  ['##[section]', 'section'],
  ['##[command]', 'command'],
  ['##[debug]', 'debug'],
  ['##[group]', 'group'],
];

/** Splits an Azure Pipelines log line into timestamp, text and a kind used for colouring. */
export function parseLogLine(raw: string, number: number): ParsedLogLine {
  const stamp = ISO_PREFIX.exec(raw);
  let text = (stamp ? raw.slice(stamp[0].length) : raw).replace(ANSI, '');
  let kind: LogLineKind = 'plain';

  for (const [marker, markerKind] of MARKERS) {
    if (text.startsWith(marker)) {
      kind = markerKind;
      text = text.slice(marker.length);
      break;
    }
  }
  if (text.startsWith('##[endgroup]')) text = '';
  return { number, time: stamp?.[2], text, kind };
}

export function parseLogLines(lines: readonly string[], firstLineNumber = 1): ParsedLogLine[] {
  return lines.map((line, index) => parseLogLine(line, firstLineNumber + index));
}

export const isProblem = (line: ParsedLogLine): boolean =>
  line.kind === 'error' || line.kind === 'warning';
