import { ScheduleTab } from './ScheduleTab';
import { HistoryTab } from './HistoryTab';

/**
 * «النشر والسجل»: upcoming appointments and past posts, side by side on wide screens and
 * stacked on phones, never mixed. Deleting removes only that appointment; restoring loads an old
 * post into Today as an unpublished draft.
 */
export function PublishingTab() {
  return (
    <div className="cs-publishing">
      <div id="publishing-upcoming" tabIndex={-1}>
        <ScheduleTab />
      </div>
      <div id="publishing-history" tabIndex={-1}>
        <HistoryTab />
      </div>
    </div>
  );
}
