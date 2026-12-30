import assert from 'node:assert/strict'
import test from 'node:test'
import { createAnalyticsService } from '../src/services/analytics.service.js'
import { ApiError } from '../src/utils/errors.js'
import {
  ACTIVITY_CATEGORIES,
  activityLinks,
  buildExchangeSplit,
  buildMonthlySeries,
  buildProgressIndicators,
  describeActivity,
  entityId,
  formatActivityTimestamp,
  formatAnalyticsError,
  formatLearningHours,
  formatTeachingRating,
  normalizeActivity,
  normalizeOverview,
  normalizeProgress,
  normalizeTeaching,
  validateDateRange
} from '../src/utils/analytics.js'

function mockClient() {
  const calls = []
  const client = {
    get: (url, config) => {
      calls.push({ url, config })
      return Promise.resolve({ data: { ok: true } })
    }
  }
  return { client, calls }
}

test('analytics service calls exact backend endpoints with whitelisted query parameters', async () => {
  const { client, calls } = mockClient()
  const service = createAnalyticsService(client)

  await service.getOverview()
  await service.getLearningProgress({
    from: '2026-01-01',
    to: '2026-03-31',
    page: '2',
    limit: '20',
    injected: 'drop'
  })
  await service.getTeachingContributions()
  await service.getActivity({
    from: '2026-01-01',
    type: 'session_completed',
    sort: 'oldest',
    page: '3',
    limit: '50',
    injected: 'drop'
  })

  assert.deepEqual(
    calls.map((call) => call.url),
    [
      '/analytics/overview',
      '/analytics/learning-progress',
      '/analytics/teaching-contributions',
      '/analytics/activity'
    ]
  )
  assert.deepEqual(calls[1].config, {
    params: { from: '2026-01-01', to: '2026-03-31', page: 2, limit: 20 }
  })
  assert.deepEqual(calls[3].config, {
    params: { from: '2026-01-01', type: 'session_completed', sort: 'oldest', page: 3, limit: 50 }
  })
})

test('analytics service coerces invalid pagination values and omits empty params', async () => {
  const { client, calls } = mockClient()
  const service = createAnalyticsService(client)

  await service.getLearningProgress({ from: '', to: null, page: '0', limit: '-4' })
  await service.getActivity({ from: undefined, type: '', sort: 'bogus', page: 'abc', limit: 999 })

  assert.deepEqual(calls[0].config, { params: {} })
  assert.deepEqual(calls[1].config, { params: {} })
})

test('analytics service propagates ApiError from the shared client', async () => {
  const client = {
    get: () => Promise.reject(new ApiError('Unauthorized', { status: 401, code: 'UNAUTHORIZED' }))
  }
  const service = createAnalyticsService(client)

  await assert.rejects(
    service.getOverview(),
    (error) => error instanceof ApiError && error.status === 401 && error.code === 'UNAUTHORIZED'
  )
})

test('formatAnalyticsError handles status and network errors clearly', () => {
  assert.match(formatAnalyticsError(new ApiError('Forbidden', { status: 403 })), /permission/i)
  assert.match(formatAnalyticsError(new ApiError('Unauthorized', { status: 401 })), /sign in/i)
  assert.equal(
    formatAnalyticsError(new ApiError('Unable to reach the server. Please try again.', { code: 'NETWORK_ERROR' })),
    'Unable to reach the server. Please try again.'
  )
  assert.equal(formatAnalyticsError(null), 'Unable to load analytics right now. Please try again.')
})

test('validateDateRange accepts empty or ordered dates and rejects reversed ranges', () => {
  assert.equal(validateDateRange('', ''), null)
  assert.equal(validateDateRange('2026-01-01', '2026-01-31'), null)
  assert.match(validateDateRange('2026-02-01', '2026-01-01'), /on or before/i)
})

test('normalizeOverview handles empty and populated analytics safely', () => {
  const empty = normalizeOverview({})
  assert.equal(empty.skillsLearning, 0)
  assert.equal(empty.totalAcceptedExchanges, 0)
  assert.equal(empty.learningSessionMinutes, 0)

  const full = normalizeOverview({
    overview: {
      skillsLearning: 3,
      skillsTeaching: 2,
      acceptedExchanges: 2,
      completedExchanges: 1,
      totalAcceptedExchanges: 5,
      activeWorkspaces: 2,
      completedObjectives: 6,
      totalMilestones: 8,
      completedMilestones: 4,
      completedSessions: 3,
      learningSessionMinutes: 90,
      learningSessionHours: 1.5,
      resourcesShared: 4,
      sessionNotesCreated: 2
    }
  })
  assert.equal(full.totalAcceptedExchanges, 5)
  assert.deepEqual(formatLearningHours(full.learningSessionHours, full.learningSessionMinutes), {
    display: '1.5',
    detail: '90 minutes logged'
  })
})

test('progress visualization builders use backend percentages without recalculation', () => {
  const raw = {
    progress: {
      objectives: { total: 10, completed: 4, percent: 40 },
      milestones: { total: 8, completed: 6, percent: 75 },
      overall: { total: 18, completed: 10, percent: 56 },
      exchanges: { active: 2, completed: 3, total: 5 },
      sessions: { completed: 4, minutes: 180, hours: 3 },
      workspaces: [
        {
          id: 'ws-1',
          title: 'Spanish exchange',
          exchangeStatus: 'accepted',
          objectives: { total: 5, completed: 2 },
          milestones: { total: 4, completed: 3 },
          percent: 56
        }
      ],
      monthlyActivity: [
        { month: '2026-02', objectivesCompleted: 2, milestonesCompleted: 1, total: 3 }
      ],
      period: { from: null, to: null },
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1 }
    }
  }
  const progress = normalizeProgress(raw)
  const indicators = buildProgressIndicators(progress)
  assert.deepEqual(
    indicators.map((indicator) => indicator.percent),
    [40, 75, 56]
  )
  assert.equal(indicators[0].detail, '4 of 10 objectives')
  assert.deepEqual(buildExchangeSplit(progress.exchanges), {
    active: 2,
    completed: 3,
    total: 5,
    activeWidth: 40,
    completedWidth: 60
  })
  assert.equal(progress.workspaces[0].percent, 56)
})

test('monthly series preserves backend month order and handles empty responses', () => {
  assert.deepEqual(buildMonthlySeries([]), [])
  assert.deepEqual(buildMonthlySeries(undefined), [])

  const series = buildMonthlySeries([
    { month: '2026-01', exchangesAccepted: 1, resourcesShared: 2, total: 3 },
    { month: '2026-03', sessionsCompleted: 4, total: 4 }
  ])
  assert.deepEqual(
    series.map((row) => row.label),
    ['Jan 2026', 'Mar 2026']
  )
  assert.equal(series[0].segments.length, ACTIVITY_CATEGORIES.length)
  assert.equal(series[0].total, 3)
  assert.equal(series[1].total, 4)
})

test('teaching rating distinguishes unavailable ratings from actual ratings', () => {
  assert.equal(formatTeachingRating(normalizeTeaching(null)).available, false)
  assert.match(formatTeachingRating(normalizeTeaching(null)).caption, /no visible/i)

  const emptyReviews = normalizeTeaching({ teaching: { reviewsReceived: 0, averageTeachingRating: 0 } })
  assert.equal(formatTeachingRating(emptyReviews).available, false)
  assert.equal(formatTeachingRating(emptyReviews).display, null)
  assert.equal(emptyReviews.reviewsReceived, 0)

  const rated = normalizeTeaching({
    teaching: { peopleTaught: 2, reviewsReceived: 3, averageTeachingRating: 4.5 }
  })
  assert.equal(formatTeachingRating(rated).available, true)
  assert.equal(formatTeachingRating(rated).display, '4.5')
  assert.equal(rated.peopleTaught, 2)
})

test('activity normalization handles empty responses, descriptions, links and pagination', () => {
  const empty = normalizeActivity(null)
  assert.deepEqual(empty.activities, [])
  assert.deepEqual(empty.availableTypes, [])
  assert.equal(empty.pagination.total, 0)

  const raw = {
    activities: [
      {
        id: 'act-1',
        type: 'objective_completed',
        timestamp: '2026-01-15T12:00:00.000Z',
        title: 'Practiced Spanish verbs',
        exchangeRequest: 'exchange-1',
        workspace: { id: 'ws-1', title: 'Spanish exchange' }
      },
      {
        id: 'act-2',
        type: 'resource_shared',
        timestamp: '2026-01-14T12:00:00.000Z',
        title: 'Shared grammar guide'
      }
    ],
    availableTypes: ['objective_completed', 'resource_shared'],
    pagination: { page: 1, limit: 10, total: 2, totalPages: 1 }
  }
  const activity = normalizeActivity(raw)
  assert.equal(activity.activities.length, 2)
  assert.deepEqual(activity.availableTypes, ['objective_completed', 'resource_shared'])
  assert.equal(activity.pagination.total, 2)
  assert.equal(entityId({ id: 'nested' }), 'nested')
  assert.match(describeActivity(activity.activities[0]), /Practiced Spanish verbs/)
  assert.match(describeActivity(activity.activities[1]), /resource/i)
  assert.deepEqual(activityLinks(activity.activities[0]), {
    workspace: '/app/workspaces/ws-1',
    exchange: '/app?request=exchange-1'
  })
  assert.deepEqual(activityLinks(activity.activities[1]), { workspace: null, exchange: null })
  assert.match(formatActivityTimestamp(activity.activities[0].timestamp), /2026/)
})
