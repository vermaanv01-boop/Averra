import { useCallback, useState } from 'react'
import { BarChart3, CalendarDays, RefreshCw, Sparkles } from 'lucide-react'
import ActivityTimeline from '../components/analytics/ActivityTimeline.jsx'
import AnalyticsOverview from '../components/analytics/AnalyticsOverview.jsx'
import MonthlyActivityChart from '../components/analytics/MonthlyActivityChart.jsx'
import ProgressOverview from '../components/analytics/ProgressOverview.jsx'
import TeachingContributions from '../components/analytics/TeachingContributions.jsx'
import PageHeader from '../components/common/PageHeader.jsx'
import Alert from '../components/ui/Alert.jsx'
import Button from '../components/ui/Button.jsx'
import Card from '../components/ui/Card.jsx'
import Input from '../components/ui/Input.jsx'
import Spinner from '../components/ui/Spinner.jsx'
import useAnalyticsRequest from '../hooks/useAnalyticsRequest.js'
import { analyticsService } from '../services/index.js'
import { formatAnalyticsError, validateDateRange } from '../utils/analytics.js'

function AnalyticsSection({ eyebrow, title, description, action, children }) {
  return (
    <Card className="p-5 sm:p-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          {eyebrow && (
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-lavender-700">
              {eyebrow}
            </p>
          )}
          <h2 className="font-display text-xl text-ink-900 sm:text-2xl">{title}</h2>
          {description && <p className="text-sm leading-6 text-ink-500">{description}</p>}
        </div>
        {action}
      </header>
      <div className="mt-5">{children}</div>
    </Card>
  )
}

export default function AnalyticsPage() {
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [type, setType] = useState('')
  const [sort, setSort] = useState('newest')
  const [workspacePage, setWorkspacePage] = useState(1)
  const [activityPage, setActivityPage] = useState(1)

  const rangeError = validateDateRange(from, to)
  const dateActive = Boolean(from || to)
  const filtersActive = dateActive || Boolean(type)
  const progressParams = { from: from || undefined, to: to || undefined, page: workspacePage }
  const activityParams = {
    from: from || undefined,
    to: to || undefined,
    type: type || undefined,
    sort,
    page: activityPage
  }

  const overviewQuery = useAnalyticsRequest(analyticsService.getOverview, {})
  const teachingQuery = useAnalyticsRequest(analyticsService.getTeachingContributions, {})
  const progressQuery = useAnalyticsRequest(
    analyticsService.getLearningProgress,
    progressParams,
    !rangeError
  )
  const activityQuery = useAnalyticsRequest(
    analyticsService.getActivity,
    activityParams,
    !rangeError
  )

  const reloadAll = useCallback(() => {
    overviewQuery.reload()
    teachingQuery.reload()
    progressQuery.reload()
    activityQuery.reload()
  }, [overviewQuery.reload, teachingQuery.reload, progressQuery.reload, activityQuery.reload])

  const handleFromChange = (event) => {
    setFrom(event.target.value)
    setWorkspacePage(1)
    setActivityPage(1)
  }

  const handleToChange = (event) => {
    setTo(event.target.value)
    setWorkspacePage(1)
    setActivityPage(1)
  }

  const clearFilters = () => {
    setFrom('')
    setTo('')
    setType('')
    setWorkspacePage(1)
    setActivityPage(1)
  }

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="Insights"
        title="Learning Analytics"
        description="A clear view of your exchanges, progress, teaching contributions and recent learning activity."
        actions={
          <Button variant="secondary" onClick={reloadAll}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh insights
          </Button>
        }
      />

      <AnalyticsSection
        eyebrow="At a glance"
        title="Your learning footprint"
        description="Backend-calculated totals from your exchanges, workspaces, sessions and contributions."
      >
        {overviewQuery.error ? (
          <Alert
            variant="error"
            title="Could not load overview"
            action={
              <Button variant="secondary" size="sm" onClick={overviewQuery.reload}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                Retry
              </Button>
            }
          >
            {formatAnalyticsError(overviewQuery.error)}
          </Alert>
        ) : overviewQuery.loading && !overviewQuery.data ? (
          <div className="grid h-32 place-items-center">
            <Spinner label="Loading overview" />
          </div>
        ) : (
          <div className={overviewQuery.loading ? 'opacity-60 transition-opacity' : ''}>
            <AnalyticsOverview overview={overviewQuery.data?.overview} />
          </div>
        )}
      </AnalyticsSection>

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <p className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-[0.14em] text-lavender-700">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Date range
            </p>
            <h2 className="font-display text-xl text-ink-900 sm:text-2xl">Focus on a period</h2>
            <p className="text-sm leading-6 text-ink-500">
              Filters monthly activity, completed sessions, resources, notes and the activity timeline.
              Objectives and milestones always reflect all workspaces.
            </p>
          </div>
          {filtersActive && (
            <Button variant="ghost" size="sm" onClick={clearFilters}>
              Clear filters
            </Button>
          )}
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-3">
          <Input
            type="date"
            label="From"
            className="w-full sm:w-44"
            value={from}
            max={to || undefined}
            onChange={handleFromChange}
          />
          <Input
            type="date"
            label="To"
            className="w-full sm:w-44"
            value={to}
            min={from || undefined}
            onChange={handleToChange}
          />
        </div>
        {rangeError && (
          <Alert variant="warning" className="mt-3">
            {rangeError}
          </Alert>
        )}
      </Card>

      <AnalyticsSection
        eyebrow="Progress"
        title="Learning progress"
        description="Completion across objectives, milestones and accepted exchange workspaces."
      >
        {rangeError ? (
          <Alert variant="warning">Fix the date range above to view progress.</Alert>
        ) : (
          <div className={progressQuery.loading ? 'opacity-60 transition-opacity' : ''}>
            <ProgressOverview
              progress={progressQuery.data?.progress}
              loading={progressQuery.loading}
              error={progressQuery.error}
              onRetry={progressQuery.reload}
              onPageChange={setWorkspacePage}
            />
          </div>
        )}
      </AnalyticsSection>

      <div className="grid gap-6 xl:grid-cols-2">
        <AnalyticsSection
          eyebrow="Monthly activity"
          title="Activity over time"
          description="Segmented by event type, using only months with recorded activity."
        >
          {rangeError ? (
            <Alert variant="warning">Fix the date range above to view monthly activity.</Alert>
          ) : (
            <div className={progressQuery.loading ? 'opacity-60 transition-opacity' : ''}>
              <MonthlyActivityChart
                monthlyActivity={progressQuery.data?.progress?.monthlyActivity}
                loading={progressQuery.loading}
                error={progressQuery.error}
                onRetry={progressQuery.reload}
                filtered={dateActive}
              />
            </div>
          )}
        </AnalyticsSection>

        <AnalyticsSection
          eyebrow="Teaching"
          title="Teaching contributions"
          description="What you have shared and how partners have rated your teaching."
        >
          <TeachingContributions
            teaching={teachingQuery.data?.teaching}
            loading={teachingQuery.loading}
            error={teachingQuery.error}
            onRetry={teachingQuery.reload}
          />
        </AnalyticsSection>
      </div>

      <AnalyticsSection
        eyebrow="Timeline"
        title="Activity timeline"
        description="Your recorded learning events, filterable by date and activity type."
        action={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-lavender-100 bg-lavender-50 px-3 py-1 text-xs font-medium text-lavender-700">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {dateActive || Boolean(type) ? 'Filtered view' : 'All recorded events'}
          </span>
        }
      >
        {rangeError ? (
          <Alert variant="warning">Fix the date range above to view the activity timeline.</Alert>
        ) : (
          <ActivityTimeline
            activity={activityQuery.data}
            loading={activityQuery.loading}
            error={activityQuery.error}
            onRetry={activityQuery.reload}
            type={type}
            sort={sort}
            onTypeChange={(nextType) => {
              setType(nextType)
              setActivityPage(1)
            }}
            onSortChange={(nextSort) => {
              setSort(nextSort)
              setActivityPage(1)
            }}
            onPageChange={setActivityPage}
            filtered={filtersActive}
          />
        )}
      </AnalyticsSection>
    </div>
  )
}
