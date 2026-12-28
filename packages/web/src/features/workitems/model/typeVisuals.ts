import {
  Bug,
  ChartColumn,
  ClipboardList,
  Crown,
  Diamond,
  FileText,
  FlaskConical,
  ListTodo,
  MessageSquareText,
  OctagonAlert,
  Target,
  TriangleAlert,
  Trophy,
  CircleAlert,
  BookOpen,
  type LucideIcon,
} from 'lucide-react';
import type { WorkItemTypeInfo } from '@pocket/shared';

export interface TypeVisual {
  Icon: LucideIcon;
  /** `#rrggbb`. */
  color: string;
  /** Readable glyph colour on top of `color`. */
  onColor: string;
}

/** Glyphs for the icon ids Azure DevOps reports on work item types. */
const ICON_BY_ADO_ID: Record<string, LucideIcon> = {
  icon_insect: Bug,
  icon_crown: Crown,
  icon_trophy: Trophy,
  icon_list: ListTodo,
  icon_book: BookOpen,
  icon_clipboard: ClipboardList,
  icon_test_case: FlaskConical,
  icon_chart: ChartColumn,
  icon_diamond: Diamond,
  icon_review: MessageSquareText,
  icon_response: MessageSquareText,
  icon_flame: OctagonAlert,
  icon_traffic_cone: TriangleAlert,
  icon_airplane: Target,
};

/** Used when the server gives no icon id, and for types that are not in this project's process. */
const ICON_BY_TYPE_NAME: Record<string, LucideIcon> = {
  bug: Bug,
  task: ClipboardList,
  'user story': BookOpen,
  'product backlog item': ListTodo,
  requirement: ListTodo,
  feature: Trophy,
  epic: Crown,
  issue: CircleAlert,
  impediment: OctagonAlert,
  risk: TriangleAlert,
  'test case': FlaskConical,
  'key result': ChartColumn,
  objective: Diamond,
  change: Target,
  review: MessageSquareText,
};

const COLOR_BY_TYPE_NAME: Record<string, string> = {
  bug: '#cc293d',
  task: '#f2cb1d',
  'user story': '#009ccc',
  'product backlog item': '#009ccc',
  requirement: '#009ccc',
  feature: '#773b93',
  epic: '#ff7b00',
  issue: '#b4009e',
  impediment: '#b4009e',
  risk: '#b4009e',
  'test case': '#004b50',
  'key result': '#56987d',
  objective: '#e60017',
};

const FALLBACK_COLOR = '#7a859f';

/** Accepts "cc293d", "#CC293D" and 8-digit ARGB values; returns `#rrggbb` or undefined. */
export function normalizeHex(value: string | undefined): string | undefined {
  const hex = value?.trim().replace(/^#/, '');
  if (!hex || !/^[0-9a-f]+$/i.test(hex)) return undefined;
  if (hex.length === 6) return `#${hex.toLowerCase()}`;
  if (hex.length === 8) return `#${hex.slice(2).toLowerCase()}`;
  return undefined;
}

/** Dark or white glyph, whichever has better contrast on the given colour. */
export function readableOn(color: string): string {
  const hex = normalizeHex(color) ?? FALLBACK_COLOR;
  const [r, g, b] = [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16) / 255) as [
    number,
    number,
    number,
  ];
  const linear = (channel: number) =>
    channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  return luminance > 0.4 ? '#14181f' : '#ffffff';
}

/** Icon and colour for a work item type; the server's own colour wins over the built-in palette. */
export function typeVisual(
  name: string,
  info?: Pick<WorkItemTypeInfo, 'color' | 'icon'>,
): TypeVisual {
  const key = name.trim().toLowerCase();
  const color = normalizeHex(info?.color) ?? COLOR_BY_TYPE_NAME[key] ?? FALLBACK_COLOR;
  const Icon = (info?.icon && ICON_BY_ADO_ID[info.icon]) || ICON_BY_TYPE_NAME[key] || FileText;
  return { Icon, color, onColor: readableOn(color) };
}
