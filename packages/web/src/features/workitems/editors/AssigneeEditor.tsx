import { useMemo, useState, type ReactNode } from 'react';
import { ChevronDown, ChevronRight, Network, UserRound } from 'lucide-react';
import { ORG_CHART_OFF, type IdentityRef } from '@pocket/shared';
import { useDirectoryReports, useOrgChartRoot, useRefreshDirectory } from '@/api/directory';
import { useCurrentUser } from '@/api/meta';
import { Avatar, Button, PickerSheet, type PickerOption } from '@/ui';
import { useDefaultTeamId, useTeamMembers } from '../api';
import {
  buildOrgChart,
  descendantCount,
  orgChartNotice,
  visibleNodes,
  type OrgNode,
} from '../model/orgChart';
import { buildPeople, filterPeople, typedAssignee } from '../model/people';
import styles from './AssigneeEditor.module.css';
import type { EditorProps } from './types';

interface PickerProps {
  open: boolean;
  title?: string;
  /** Unique name of the current choice; undefined highlights "Unassigned". */
  value?: string;
  /** Includes this person even when they are not on the team. */
  current?: IdentityRef;
  /** Called with the person and, for a typed email, a synthetic identity. null means unassigned. */
  onSelect: (person: IdentityRef | null) => void;
  onClose: () => void;
}

const lower = (value: string) => value.toLowerCase();

/**
 * Searchable assignee picker: me, unassigned, the team, everyone under the org chart root chosen in
 * Settings (browsable as a tree, searchable even when collapsed), and any typed email address. The org
 * chart only suggests people; Azure DevOps still decides whether they can be assigned.
 */
export function AssigneePicker({
  open,
  title = 'Assign to',
  value,
  current,
  onSelect,
  onClose,
}: PickerProps) {
  const me = useCurrentUser();
  const team = useDefaultTeamId();
  const members = useTeamMembers(team.data ?? undefined, open);
  const { root } = useOrgChartRoot();
  const directory = useDirectoryReports(root, open);
  const refresh = useRefreshDirectory();
  const [query, setQuery] = useState('');
  const [expanded, setExpanded] = useState<ReadonlySet<string> | undefined>();

  const known = useMemo(
    () => buildPeople(me.data, members.data ?? [], current),
    [me.data, members.data, current],
  );
  const chart = useMemo(() => buildOrgChart(directory.data, known), [directory.data, known]);
  const people = useMemo(() => [...known, ...chart.extra], [known, chart.extra]);
  // The root starts open so its direct reports are visible straight away.
  const openNodes = expanded ?? new Set(chart.roots.map((node) => node.entry.id));

  const personOption = (person: IdentityRef): PickerOption<string> => {
    const isMe = lower(person.uniqueName) === lower(me.data?.uniqueName ?? '');
    const manager = chart.managers.get(lower(person.uniqueName));
    return {
      value: person.uniqueName,
      label: isMe ? 'Assign to me' : person.displayName,
      description: isMe
        ? `${person.displayName} · ${person.uniqueName}`
        : manager
          ? `${person.uniqueName} · reports to ${manager}`
          : person.uniqueName,
      leading: <Avatar person={person} size={32} />,
    };
  };

  const toggle = (id: string) => {
    const next = new Set(openNodes);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setExpanded(next);
  };

  const treeOption = ({ node, level }: { node: OrgNode; level: number }): PickerOption<string> => {
    const { entry, identity } = node;
    const below = descendantCount(node);
    const isOpen = openNodes.has(entry.id);
    const base: PickerOption<string> = identity
      ? { ...personOption(identity), label: entry.displayName, description: identity.uniqueName }
      : {
          value: `directory:${entry.id}`,
          label: entry.displayName,
          description: 'No address in the directory',
          disabled: true,
          leading: <UserRound size={20} aria-hidden />,
        };
    if (entry.incomplete) base.description = `${base.description} · some reports not loaded`;
    return {
      ...base,
      key: `directory:${entry.id}`,
      group: 'Org chart',
      indent: level,
      trailing:
        below > 0 ? (
          <button
            type="button"
            className={styles.toggle}
            aria-expanded={isOpen}
            aria-label={`${isOpen ? 'Hide' : 'Show'} the ${below} ${below === 1 ? 'person' : 'people'} under ${entry.displayName}`}
            onClick={() => toggle(entry.id)}
          >
            <span className={styles.count}>{below}</span>
            {isOpen ? (
              <ChevronDown size={18} aria-hidden />
            ) : (
              <ChevronRight size={18} aria-hidden />
            )}
          </button>
        ) : undefined,
    };
  };

  const searching = query.trim() !== '';
  const options: PickerOption<string>[] = searching
    ? filterPeople(people, query, chart.aliases).map(personOption)
    : [
        ...known.map((person) => ({
          ...personOption(person),
          group: chart.roots.length ? 'You and your team' : undefined,
        })),
        ...visibleNodes(chart.roots, openNodes).map(treeOption),
      ];
  const typed = typedAssignee(people, query, chart.aliases);
  if (typed) {
    options.unshift({
      value: typed,
      label: `Assign to ${typed}`,
      description: 'Use this email address',
      leading: <UserRound size={20} aria-hidden />,
    });
  }

  const select = (uniqueName: string) => {
    const person = people.find((candidate) => candidate.uniqueName === uniqueName);
    onSelect(person ?? { id: uniqueName, displayName: uniqueName, uniqueName });
  };

  const retry = () => (root ? refresh.mutate(root) : undefined);
  let footer: ReactNode;
  if (root && root !== ORG_CHART_OFF) {
    const failure = refresh.error ?? (directory.isError ? directory.error : undefined);
    const notice = directory.data ? orgChartNotice(directory.data) : undefined;
    if (failure && !refresh.isPending)
      footer = (
        <div className={styles.status} role="alert">
          <Network size={16} aria-hidden />
          <span>
            Org chart unavailable: {failure.message} The team and typed email addresses still work.
          </span>
          <Button size="sm" onClick={retry}>
            Try again
          </Button>
        </div>
      );
    else if (notice)
      footer = (
        <div className={styles.status} role="status">
          <Network size={16} aria-hidden />
          <span>{notice}</span>
          <Button size="sm" onClick={retry}>
            Reload
          </Button>
        </div>
      );
  }

  return (
    <PickerSheet
      open={open}
      title={title}
      options={options}
      value={value}
      searchable
      tall
      onSearch={setQuery}
      loading={
        (members.isPending && Boolean(team.data)) || directory.isLoading || refresh.isPending
      }
      emptyText="No one matches. Type a full email address to assign someone else."
      clearLabel="Unassigned"
      onClear={() => onSelect(null)}
      onSelect={select}
      footer={footer}
      onClose={() => {
        setQuery('');
        onClose();
      }}
    />
  );
}

/** Assigns the item to someone, or to nobody. Saves as soon as a person is tapped. */
export function AssigneeEditor({ item, saver, onClose }: EditorProps) {
  return (
    <AssigneePicker
      open
      value={item.assignedTo?.uniqueName}
      current={item.assignedTo}
      onSelect={(person) =>
        void saver.save({ assignedTo: person ? person.uniqueName : null }, person ?? undefined)
      }
      onClose={onClose}
    />
  );
}
