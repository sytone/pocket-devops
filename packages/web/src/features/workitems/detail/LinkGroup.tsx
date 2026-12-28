import { useState } from 'react';
import type { WorkItemRelation } from '@pocket/shared';
import { Group, Section } from '@/ui';
import { ShowMore } from '../components/ShowMore';
import { WorkItemRow } from '../components/WorkItemRow';
import type { LinkGroup as LinkGroupModel } from '../model/relations';
import { LinkRow } from './LinkRow';

const CHUNK = 20;

const relationKey = (relation: WorkItemRelation, index: number) =>
  `${relation.kind}:${relation.url}:${index}`;

/** One relation type (for example Children or Pull requests). Long groups reveal a chunk at a time. */
export function LinkGroup({ group }: { group: LinkGroupModel }) {
  const [visible, setVisible] = useState(CHUNK);
  const shown = group.relations.slice(0, visible);
  const left = group.relations.length - shown.length;

  return (
    <Section title={group.title} count={group.relations.length}>
      <Group>
        {shown.map((relation, index) =>
          relation.workItem ? (
            <WorkItemRow key={relationKey(relation, index)} item={relation.workItem} />
          ) : (
            <LinkRow key={relationKey(relation, index)} relation={relation} />
          ),
        )}
        {left > 0 && (
          <ShowMore step={CHUNK} left={left} onClick={() => setVisible((count) => count + CHUNK)} />
        )}
      </Group>
    </Section>
  );
}
