import { useCallback } from 'react';
import { Plus } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { routes } from '@/lib/routes';
import { Fab, Screen, Segmented } from '@/ui';
import { useRefreshLists } from '../api';
import { BacklogView } from '../views/BacklogView';
import { MineView } from '../views/MineView';
import { QueriesView } from '../views/QueriesView';
import { SprintView } from '../views/SprintView';
import { VIEW_LABELS, WORK_VIEWS, parseView, type WorkView } from '../model/listFilters';
import styles from './WorkListPage.module.css';

const VIEW_OPTIONS = WORK_VIEWS.map((value) => ({ value, label: VIEW_LABELS[value] }));

/** /work - the lists of work: mine, the sprint, saved queries and the backlog (`?view=`). */
export default function WorkListPage() {
  const [params, setParams] = useSearchParams();
  const view = parseView(params.get('view'));
  const refresh = useRefreshLists();

  const changeView = useCallback(
    (next: WorkView) => {
      // Filters belong to a view, so only the team (shared by Sprint and Backlog) carries over.
      const search = new URLSearchParams();
      if (next !== 'mine') search.set('view', next);
      const team = params.get('team');
      if (team && (next === 'sprint' || next === 'backlog')) search.set('team', team);
      setParams(search, { replace: true });
    },
    [params, setParams],
  );

  return (
    <Screen
      title="Work"
      large
      onRefresh={refresh}
      toolbar={
        <Segmented label="Work view" options={VIEW_OPTIONS} value={view} onChange={changeView} />
      }
      floating={<Fab label="New" icon={<Plus size={20} />} to={routes.newWorkItem()} />}
    >
      {view === 'mine' && <MineView />}
      {view === 'sprint' && <SprintView />}
      {view === 'queries' && <QueriesView />}
      {view === 'backlog' && <BacklogView />}
      <div className={styles.fabSpace} aria-hidden />
    </Screen>
  );
}
