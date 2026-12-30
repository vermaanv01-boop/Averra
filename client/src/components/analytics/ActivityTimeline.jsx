import { Link } from 'react-router-dom'
import {
  Activity,
  ArrowLeftRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  FileText,
  Flag,
  Layers,
  NotebookPen,
  RefreshCw,
  Target
} from 'lucide-react'
import Alert from '../ui/Alert.jsx'
import Badge from '../ui/Badge.jsx'
import Button from '../ui/Button.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import Pagination from '../discovery/Pagination.jsx'
import Select from '../ui/Select.jsx'
import Spinner from '../ui/Spinner.jsx'
import {
  ACTIVITY_SORT_OPTIONS,
  ACTIVITY_TYPE_META,
  activityLinks,
  describeActivity,
  formatActivityTimestamp,
  formatAnalyticsError,
  normalizeActivity
} from '../../utils/analytics.js'

const TYPE_ICONS = {
  exchange_accepted: ArrowLeftRight,
  workspace_created: Layers,
  objective_completed: Target,
  milestone_completed: Flag,
  session_completed: CalendarDays,
  resource_shared: FileText,
  session_note_created: NotebookPen,
  exchange_completed: CheckCircle2
}

export default function ActivityTimeline({
  activity,
  loading,
  error,
  onRetry,
  type,
  sort,
  onTypeChange,
  onSortChange,
  onPageChange,
  filtered
}) {
  const data = normalizeActivity(activity)
  const typeOptions = data.availableTypes.length
    ? data.availableTypes.map((value) => ({
        value,
        label: ACTIVITY_TYPE_META[value]?.label || value
      }))
    : []

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <Select
          label="Activity type"
          className="w-full sm:w-60"
          value={type}
          placeholder="All activity types"
          options={typeOptions}
          onChange={(event) => onTypeChange(event.target.value)}
        />
        <Select
          label="Sort order"
          className="w-full sm:w-48"
          value={sort}
          options={ACTIVITY_SORT_OPTIONS}
          onChange={(event) => onSortChange(event.target.value)}
        />
      </div>

      {error ? (
        <Alert
          variant="error"
          title="Could not load activity timeline"
          action={
            <Button variant="secondary" size="sm" onClick={onRetry}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Retry
            </Button>
          }
        >
          {formatAnalyticsError(error)}
        </Alert>
      ) : loading ? (
        <div className="grid h-40 place-items-center rounded-xl border border-ink-100 bg-ivory-50/70">
          <Spinner label="Loading activity timeline" />
        </div>
      ) : data.activities.length === 0 ? (
        <EmptyState
          title="No activity found"
          description={
            filtered
              ? 'No events match the current filters. Try another type or widen the date range.'
              : 'Your learning activity will appear here as exchanges, objectives and sessions progress.'
          }
        />
      ) : (
        <ol className="relative space-y-4 border-l border-ink-200 pl-6">
          {data.activities.map((item) => {
            const Icon = TYPE_ICONS[item.type] || Activity
            const links = activityLinks(item)
            const label = ACTIVITY_TYPE_META[item.type]?.label || item.type || 'Activity'
            return (
              <li key={item.id} className="relative">
                <span className="absolute -left-[2.15rem] top-1 inline-flex h-8 w-8 items-center justify-center rounded-full border border-lavender-100 bg-lavender-50 text-lavender-700">
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <article className="rounded-xl border border-ink-100 bg-white p-4 transition-colors duration-200 hover:border-lavender-200">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <p className="text-sm font-medium text-ink-900">{describeActivity(item)}</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="neutral">{label}</Badge>
                        <time className="text-xs text-ink-500" dateTime={item.timestamp || undefined}>
                          {formatActivityTimestamp(item.timestamp)}
                        </time>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {links.workspace && (
                        <Link
                          to={links.workspace}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-lavender-200 bg-lavender-50 px-2.5 text-xs font-medium text-lavender-700 transition-colors hover:bg-lavender-100"
                        >
                          Workspace
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                      {links.exchange && (
                        <Link
                          to={links.exchange}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-ink-200 bg-white px-2.5 text-xs font-medium text-ink-700 transition-colors hover:bg-ivory-100"
                        >
                          Exchange
                          <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                        </Link>
                      )}
                      {!links.workspace && !links.exchange && (
                        <span className="text-xs text-ink-400">Unlinked activity</span>
                      )}
                    </div>
                  </div>
                </article>
              </li>
            )
          })}
        </ol>
      )}

      {!error && !loading && (
        <Pagination pagination={data.pagination} onPageChange={onPageChange} disabled={loading} />
      )}
    </div>
  )
}
