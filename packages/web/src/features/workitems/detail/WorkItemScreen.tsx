import { ExternalLink } from 'lucide-react';
import type { WorkItemDetail } from '@pocket/shared';
import { useUrlParam } from '@/lib/url-state';
import { IconButton, Screen, Tabs, type TabOption } from '@/ui';
import { useRefreshItem } from '../api';
import { DetailsTab } from './DetailsTab';
import { DiscussionTab } from './DiscussionTab';
import { FilesTab } from './FilesTab';
import { HistoryTab } from './HistoryTab';
import { LinksTab } from './LinksTab';
import { attachmentsOf, countLinks } from '../model/relations';
import {
  DEFAULT_TAB,
  DETAIL_TAB_LABELS,
  DETAIL_TABS,
  parseTab,
  type DetailTab,
} from '../model/tabs';

function tabOptions(item: WorkItemDetail): TabOption<DetailTab>[] {
  const counts: Partial<Record<DetailTab, number>> = {
    discussion: item.commentCount,
    links: countLinks(item.relations),
    files: attachmentsOf(item.relations).length,
  };
  return DETAIL_TABS.map((value) => ({
    value,
    label: DETAIL_TAB_LABELS[value],
    count: counts[value],
  }));
}

/** A loaded work item: title bar, the five tabs (`?tab=`) and the active tab's content. */
export function WorkItemScreen({ item }: { item: WorkItemDetail }) {
  const [rawTab, setTab] = useUrlParam<string>('tab', DEFAULT_TAB);
  const tab = parseTab(rawTab);
  const refresh = useRefreshItem(item.id);

  return (
    <Screen
      title={`${item.type} ${item.id}`}
      subtitle={item.state}
      back
      onRefresh={refresh}
      actions={
        <IconButton
          label="Open in Azure DevOps"
          onClick={() => window.open(item.webUrl, '_blank', 'noopener,noreferrer')}
        >
          <ExternalLink size={20} />
        </IconButton>
      }
      toolbar={
        <Tabs label="Work item sections" options={tabOptions(item)} value={tab} onChange={setTab} />
      }
    >
      {tab === 'details' && <DetailsTab item={item} onSeeLinks={() => setTab('links')} />}
      {tab === 'discussion' && <DiscussionTab workItemId={item.id} />}
      {tab === 'links' && <LinksTab item={item} />}
      {tab === 'history' && <HistoryTab workItemId={item.id} changedDate={item.changedDate} />}
      {tab === 'files' && <FilesTab item={item} />}
    </Screen>
  );
}
