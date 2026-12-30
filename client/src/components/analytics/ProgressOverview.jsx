import { Link } from 'react-router-dom'
import { ArrowUpRight, CalendarCheck2, RefreshCw } from 'lucide-react'
import Badge from '../ui/Badge.jsx'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import Pagination from '../discovery/Pagination.jsx'
import Spinner from '../ui/Spinner.jsx'
import ProgressRing from './ProgressRing.jsx'
import {
  buildExchangeSplit,
  buildProgressIndicators,
  formatAnalyticsError,
  normalizeProgress
} from '../../utils/analytics.js'

function statusLabel(status) {
  if (!status) return 'Status unavailable'
  return status.replace(/_/g, ' ').replace(/\b\w/g, (char) => char.toUpperCase())
}

export default function ProgressOverview({
  progress,
  loading,
  error,
  onRetry,
  onPageChange
}) {
  if (loading && !progress) {
    return (
      <div className="grid h-40 place-items-center rounded-card border border-ink-200/80 bg-white shadow-soft">
        <Spinner label="Loading learning progress" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert
        variant="error"
        title="Could not load learning progress"
        action={
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            Retry
          </Button>
        }
      >
        {formatAnalyticsError(error)}
      </Alert>
    )
  }

  const data = normalizeProgress(progress)
  const indicators = buildProgressIndicators(data)
  const exchanges = buildExchangeSplit(data.exchanges)

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-3">
        {indicators.map((indicator) => (
          <ProgressRing
            key={indicator.key}
            percent={indicator.percent}
            label={indicator.label}
            detail={indicator.detail}
          />
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-ink-100 bg-ivory-50/70 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-sm font-medium text-ink-900">Exchanges</h4>
            <span className="text-xs text-ink-500">{exchanges.total} accepted or completed</span>
          </div>
          <div
            className="mt-4 flex h-3 w-full overflow-hidden rounded-full bg-ink-100"
            role="img"
            aria-label={`${exchanges.active} active and ${exchanges.completed} completed exchanges`}
          >
            <div
              className="bg-lavender-500 transition-[width] duration-500"
              style={{ width: `${exchanges.activeWidth}%` }}
              title={`${exchanges.active} active exchanges`}
            />
            <div
              className="bg-emerald-500 transition-[width] duration-500"
              style={{ width: `${exchanges.completedWidth}%` }}
              title={`${exchanges.completed} completed exchanges`}
            />
          </div>
          <div className="mt-3 flex flex-wrap gap-5 text-xs text-ink-600">
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-lavender-500" aria-hidden="true" />
              Active: <strong className="font-medium text-ink-900">{exchanges.active}</strong>
            </span>
            <span className="inline-flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-emerald-500" aria-hidden="true" />
              Completed: <strong className="font-medium text-ink-900">{exchanges.completed}</strong>
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between gap-4 rounded-xl border border-ink-100 bg-ivory-50/70 p-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
              <CalendarCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              Completed sessions
            </div>
            <p className="mt-2 text-3xl leading-none text-ink-900">{data.sessions.completed}</p>
            <p className="mt-2 text-xs text-ink-500">
              {data.sessions.minutes} minutes · {data.sessions.hours} learning hours
            </p>
          </div>
          <div className="hidden h-16 w-16 items-center justify-center rounded-2xl border border-lavender-100 bg-lavender-50 text-lavender-700 sm:flex">
            <CalendarCheck2 className="h-7 w-7" aria-hidden="true" />
          </div>
        </div>
      </div>

      <div className="space-y-4 border-t border-ink-100 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-sm font-medium text-ink-900">Workspace progress</h4>
          <span className="text-xs text-ink-500">Calculated from your objectives and milestones</span>
        </div>

        {loading ? (
          <div className="grid h-24 place-items-center rounded-xl border border-ink-100 bg-ivory-50/70">
            <Spinner label="Refreshing workspace progress" />
          </div>
        ) : data.workspaces.length === 0 ? (
          <EmptyState
            title="No learning workspaces yet"
            description="Workspace progress appears here once an exchange is accepted."
          />
        ) : (
          <div className="space-y-3">
            {data.workspaces.map((workspace) => (
              <article
                key={workspace.id}
                className="rounded-xl border border-ink-100 bg-white p-4 transition-colors duration-200 hover:border-lavender-200"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h5 className="text-sm font-medium text-ink-900">{workspace.title}</h5>
                      <Badge
                        tone={
                          workspace.exchangeStatus === 'accepted'
                            ? 'lavender'
                            : workspace.exchangeStatus === 'completed'
                              ? 'success'
                              : 'neutral'
                        }
                      >
                        {statusLabel(workspace.exchangeStatus)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {workspace.objectives.completed}/{workspace.objectives.total} objectives ·{' '}
                      {workspace.milestones.completed}/{workspace.milestones.total} milestones
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-ink-900">{workspace.percent}%</span>
                    <Link
                      to={`/app/workspaces/${encodeURIComponent(workspace.id)}`}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-lavender-200 bg-lavender-50 px-2.5 text-xs font-medium text-lavender-700 transition-colors hover:bg-lavender-100"
                    >
                      Open
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
                <div
                  className="mt-3 h-2 w-full overflow-hidden rounded-full bg-ink-100"
                  role="progressbar"
                  aria-valuenow={workspace.percent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label={`${workspace.title} progress: ${workspace.percent}%`}
                >
                  <div
                    className="h-full rounded-full bg-lavender-500 transition-[width] duration-500"
                    style={{ width: `${workspace.percent}%` }}
                  />
                </div>
              </article>
            ))}
            <Pagination pagination={data.pagination} onPageChange={onPageChange} disabled={loading} />
          </div>
        )}
      </div>
    </div>
  )
}
