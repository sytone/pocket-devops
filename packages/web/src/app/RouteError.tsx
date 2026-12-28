import { useRouteError } from 'react-router';
import { Screen } from '@/ui/Screen';
import { ErrorState } from '@/ui/States';

/** Last-resort boundary: a crash in one screen should not blank the whole app. */
export function RouteError() {
  const error = useRouteError();
  return (
    <Screen title="Something broke" back="/">
      <ErrorState
        error={error}
        title="This screen could not load"
        onRetry={() => window.location.reload()}
      />
    </Screen>
  );
}

export function NotFound() {
  return (
    <Screen title="Not found" back="/">
      <ErrorState error={new Error('That page does not exist.')} title="Nothing at this address" />
    </Screen>
  );
}
