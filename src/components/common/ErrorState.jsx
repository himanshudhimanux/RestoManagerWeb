import { WifiOff } from 'lucide-react';
import EmptyState from './EmptyState';
import { getErrorMessage } from '../../utils/apiError';

/** Shown when a page's data fails to load. */
export default function ErrorState({ error, onRetry }) {
  return (
    <EmptyState
      icon={WifiOff}
      title="Couldn't load this page"
      description={getErrorMessage(error)}
      action={onRetry && <button type="button" className="btn btn-primary" onClick={onRetry}>Try again</button>}
    />
  );
}
