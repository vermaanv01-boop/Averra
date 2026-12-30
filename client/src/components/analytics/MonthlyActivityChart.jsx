import { BarChart3, RefreshCw } from 'lucide-react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import Spinner from '../ui/Spinner.jsx'
import {
  ACTIVITY_CATEGORIES,
  buildMonthlySeries,
  formatAnalyticsError
} from '../../utils/analytics.js'

export default function MonthlyActivityChart({
  monthlyActivity,
  loading,
  error,
  onRetry,
  filtered
}) {
  if (error) {
    return (
      <Alert
        variant="error"
        title="Could not load monthly activity"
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

  if (loading && !monthlyActivity) {
    return (
      <div className="grid h-40 place-items-center rounded-xl border border-ink-100 bg-ivory-50/70">
        <Spinner label="Loading monthly activity" />
      </div>
    )
  }

  const series = buildMonthlySeries(monthlyActivity)
  const maxTotal = series.reduce((max, row) => Math.max(max, row.total), 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-x-5 gap-y-2">
        {ACTIVITY_CATEGORIES.map((category) => (
          <span
            key={category.key}
            className="inline-flex items-center gap-2 text-xs text-ink-600"
          >
            <span
              className="h-2.5 w-2.5 rounded-sm"
              style={{ backgroundColor: category.color }}
              aria-hidden="true"
            />
            {category.label}
          </span>
        ))}
      </div>

      {series.length === 0 || maxTotal === 0 ? (
        <EmptyState
          title="No activity in this period"
          description={
            filtered
              ? 'Try widening or clearing the date range to see recorded learning activity.'
              : 'Accepted exchanges, completed objectives, shared resources and other events will shape this chart.'
          }
        />
      ) : (
        <>
          <div className="space-y-4">
            {series.map((row) => (
              <div key={row.id} className="grid gap-2 sm:grid-cols-[5.5rem_1fr_3rem] sm:items-center">
                <span className="text-xs font-medium text-ink-600">{row.label}</span>
                <div
                  className="flex h-7 w-full overflow-hidden rounded-lg bg-ivory-100"
                  role="img"
                  aria-label={`${row.label}: ${row.total} activities. ${row.segments
                    .filter((segment) => segment.count > 0)
                    .map((segment) => `${segment.count} ${segment.label.toLowerCase()}`)
                    .join(', ')}`}
                >
                  {row.segments.map(
                    (segment) =>
                      segment.count > 0 && (
                        <div
                          key={segment.key}
                          style={{
                            width: `${(segment.count / maxTotal) * 100}%`,
                            backgroundColor: segment.color
                          }}
                          title={`${row.label}: ${segment.count} ${segment.label}`}
                          className="h-full transition-[width] duration-500 first:rounded-l-lg last:rounded-r-lg"
                        />
                      )
                  )}
                </div>
                <span className="text-xs font-medium text-ink-900 sm:text-right">{row.total}</span>
              </div>
            ))}
          </div>

          <p className="text-xs text-ink-500">
            Bars are scaled to the busiest month in the selected period. Only recorded activity is shown.
          </p>

          <table className="sr-only">
            <caption>Monthly learning activity counts</caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                {ACTIVITY_CATEGORIES.map((category) => (
                  <th key={category.key} scope="col">
                    {category.label}
                  </th>
                ))}
                <th scope="col">Total</th>
              </tr>
            </thead>
            <tbody>
              {series.map((row) => (
                <tr key={row.id}>
                  <th scope="row">{row.label}</th>
                  {row.segments.map((segment) => (
                    <td key={segment.key}>{segment.count}</td>
                  ))}
                  <td>{row.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}
