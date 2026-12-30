import { Award, BookMarked, RefreshCw, Star, Users } from 'lucide-react'
import Alert from '../ui/Alert.jsx'
import AnalyticsMetricCard from './AnalyticsMetricCard.jsx'
import Button from '../ui/Button.jsx'
import Spinner from '../ui/Spinner.jsx'
import Stars from '../reviews/Stars.jsx'
import { formatAnalyticsError, formatTeachingRating, normalizeTeaching } from '../../utils/analytics.js'

export default function TeachingContributions({ teaching, loading, error, onRetry }) {
  if (loading && !teaching) {
    return (
      <div className="grid h-40 place-items-center rounded-card border border-ink-200/80 bg-white shadow-soft">
        <Spinner label="Loading teaching contributions" />
      </div>
    )
  }

  if (error) {
    return (
      <Alert
        variant="error"
        title="Could not load teaching contributions"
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

  const stats = normalizeTeaching(teaching)
  const rating = formatTeachingRating(stats)

  const metrics = [
    {
      icon: Users,
      label: 'People taught',
      value: stats.peopleTaught,
      detail: 'Distinct exchange partners'
    },
    {
      icon: Award,
      label: 'Completed exchanges',
      value: stats.completedTeachingExchanges,
      detail: 'Finished teaching exchanges'
    },
    {
      icon: Star,
      label: 'Teaching sessions',
      value: stats.teachingSessionsCompleted,
      detail: 'Completed sessions'
    },
    {
      icon: BookMarked,
      label: 'Resources contributed',
      value: stats.resourcesContributed,
      detail: 'Materials shared with partners'
    },
    {
      icon: Star,
      label: 'Reviews received',
      value: stats.reviewsReceived,
      detail: 'Visible reviews from partners'
    }
  ]

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-lavender-100 bg-gradient-to-br from-lavender-50 to-white p-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-[0.12em] text-lavender-700">
            Average teaching rating
          </p>
          {rating.available ? (
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <Stars rating={rating.value} size="lg" label={rating.caption} />
              <span className="text-3xl leading-none text-ink-900">{rating.display}</span>
              <span className="text-sm text-ink-500">/ 5</span>
            </div>
          ) : (
            <p className="mt-2 text-2xl leading-none text-ink-700">Unavailable</p>
          )}
          <p className="mt-2 text-xs leading-5 text-ink-500">{rating.caption}</p>
        </div>
        <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-lavender-200 bg-white text-lavender-700 shadow-soft">
          <Award className="h-6 w-6" aria-hidden="true" />
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {metrics.map((metric) => (
          <AnalyticsMetricCard
            key={metric.label}
            icon={metric.icon}
            label={metric.label}
            value={metric.value}
            detail={metric.detail}
          />
        ))}
      </div>
    </div>
  )
}
