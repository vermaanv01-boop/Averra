export const ACTIVITY_CATEGORIES = [
  { key: 'exchangesAccepted', label: 'Accepted exchanges', color: '#8b5cf6' },
  { key: 'workspacesCreated', label: 'Created workspaces', color: '#a78bfa' },
  { key: 'objectivesCompleted', label: 'Completed objectives', color: '#10b981' },
  { key: 'milestonesCompleted', label: 'Completed milestones', color: '#14b8a6' },
  { key: 'sessionsCompleted', label: 'Completed sessions', color: '#0ea5e9' },
  { key: 'exchangesCompleted', label: 'Completed exchanges', color: '#6366f1' },
  { key: 'resourcesShared', label: 'Shared resources', color: '#f59e0b' },
  { key: 'notesCreated', label: 'Created session notes', color: '#f43f5e' }
]

export const ACTIVITY_TYPE_META = {
  exchange_accepted: { label: 'Exchange accepted' },
  workspace_created: { label: 'Workspace created' },
  objective_completed: { label: 'Objective completed' },
  milestone_completed: { label: 'Milestone completed' },
  session_completed: { label: 'Session completed' },
  resource_shared: { label: 'Resource shared' },
  session_note_created: { label: 'Session note created' },
  exchange_completed: { label: 'Exchange completed' }
}

export const ACTIVITY_TYPE_OPTIONS = Object.entries(ACTIVITY_TYPE_META).map(
  ([value, meta]) => ({ value, label: meta.label })
)

export const ACTIVITY_SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' }
]

export function entityId(value) {
  if (value === null || value === undefined) return ''
  if (typeof value === 'string' || typeof value === 'number') return String(value)
  return entityId(value.id ?? value._id)
}

function toCount(value) {
  const number = Number(value)
  return Number.isFinite(number) && number > 0 ? number : 0
}

function toPercent(value) {
  const number = Number(value)
  if (!Number.isFinite(number)) return 0
  return Math.min(100, Math.max(0, Math.round(number)))
}

function normalizeStat(value) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    total: toCount(source.total),
    completed: toCount(source.completed),
    percent: toPercent(source.percent)
  }
}

export function normalizeOverview(value) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    skillsLearning: toCount(source.skillsLearning),
    skillsTeaching: toCount(source.skillsTeaching),
    acceptedExchanges: toCount(source.acceptedExchanges),
    completedExchanges: toCount(source.completedExchanges),
    totalAcceptedExchanges: toCount(source.totalAcceptedExchanges),
    activeWorkspaces: toCount(source.activeWorkspaces),
    completedObjectives: toCount(source.completedObjectives),
    totalMilestones: toCount(source.totalMilestones),
    completedMilestones: toCount(source.completedMilestones),
    completedSessions: toCount(source.completedSessions),
    learningSessionMinutes: toCount(source.learningSessionMinutes),
    learningSessionHours: toCount(source.learningSessionHours),
    resourcesShared: toCount(source.resourcesShared),
    sessionNotesCreated: toCount(source.sessionNotesCreated)
  }
}

export function normalizeMonthlyBucket(value) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    month: typeof source.month === 'string' ? source.month : '',
    total: toCount(source.total),
    ...Object.fromEntries(ACTIVITY_CATEGORIES.map(({ key }) => [key, toCount(source[key])]))
  }
}

export function normalizeProgress(value) {
  const source = value && typeof value === 'object' ? value : {}
  const workspaces = Array.isArray(source.workspaces)
    ? source.workspaces.map((workspace, index) => ({
        id: entityId(workspace?.id ?? workspace?._id) || `workspace-${index}`,
        title: workspace?.title || 'Untitled workspace',
        exchangeRequest: entityId(workspace?.exchangeRequest) || null,
        exchangeStatus: workspace?.exchangeStatus || null,
        objectives: normalizeStat(workspace?.objectives),
        milestones: normalizeStat(workspace?.milestones),
        percent: toPercent(workspace?.percent),
        createdAt: workspace?.createdAt || null,
        updatedAt: workspace?.updatedAt || null
      }))
    : []
  const monthlyActivity = Array.isArray(source.monthlyActivity)
    ? source.monthlyActivity.map(normalizeMonthlyBucket)
    : []
  const period = source.period && typeof source.period === 'object' ? source.period : {}

  return {
    objectives: normalizeStat(source.objectives),
    milestones: normalizeStat(source.milestones),
    overall: normalizeStat(source.overall),
    exchanges: {
      active: toCount(source.exchanges?.active),
      completed: toCount(source.exchanges?.completed),
      total: toCount(source.exchanges?.total)
    },
    sessions: {
      completed: toCount(source.sessions?.completed),
      minutes: toCount(source.sessions?.minutes),
      hours: toCount(source.sessions?.hours)
    },
    workspaces,
    monthlyActivity,
    period: {
      from: period.from || null,
      to: period.to || null
    },
    pagination: source.pagination || null
  }
}

export function normalizeTeaching(value) {
  const source = value && typeof value === 'object' ? value : {}
  const reviewsReceived = toCount(source.reviewsReceived)
  const rawRating = source.averageTeachingRating
  const hasRating =
    reviewsReceived > 0 && rawRating !== null && rawRating !== undefined && Number.isFinite(Number(rawRating))
  return {
    peopleTaught: toCount(source.peopleTaught),
    completedTeachingExchanges: toCount(source.completedTeachingExchanges),
    teachingSessionsCompleted: toCount(source.teachingSessionsCompleted),
    resourcesContributed: toCount(source.resourcesContributed),
    reviewsReceived,
    averageTeachingRating: hasRating ? Number(rawRating) : null
  }
}

export function formatTeachingRating(teaching) {
  const normalized = normalizeTeaching(teaching)
  if (normalized.averageTeachingRating === null) {
    return {
      available: false,
      value: null,
      display: 'Unavailable',
      caption:
        normalized.reviewsReceived === 0
          ? 'No visible teaching reviews yet'
          : 'Rating not available'
    }
  }
  const display = normalized.averageTeachingRating.toFixed(1)
  return {
    available: true,
    value: normalized.averageTeachingRating,
    display,
    caption: `${display} out of 5 from ${normalized.reviewsReceived} ${
      normalized.reviewsReceived === 1 ? 'review' : 'reviews'
    }`
  }
}

export function normalizeActivityItem(value, index = 0) {
  const source = value && typeof value === 'object' ? value : {}
  const type = typeof source.type === 'string' ? source.type : ''
  const entity =
    source.entity && typeof source.entity === 'object'
      ? { type: source.entity.type || '', id: entityId(source.entity.id ?? source.entity._id) }
      : { type: '', id: '' }
  return {
    id: source.id || `${type}:${source.timestamp || index}`,
    type,
    timestamp: source.timestamp || null,
    exchangeRequest: entityId(source.exchangeRequest) || null,
    workspace: entityId(source.workspace) || null,
    title: typeof source.title === 'string' ? source.title : '',
    entity,
    details: source.details && typeof source.details === 'object' ? source.details : null
  }
}

export function normalizeActivity(value) {
  const source = value && typeof value === 'object' ? value : {}
  return {
    activities: Array.isArray(source.activities)
      ? source.activities.map(normalizeActivityItem)
      : [],
    pagination: source.pagination || null,
    availableTypes: Array.isArray(source.availableTypes)
      ? source.availableTypes.filter((item) => typeof item === 'string')
      : []
  }
}

export function buildProgressIndicators(progress) {
  const normalized = normalizeProgress(progress)
  return [
    {
      key: 'objectives',
      label: 'Objectives completed',
      percent: normalized.objectives.percent,
      detail: `${normalized.objectives.completed} of ${normalized.objectives.total} objectives`
    },
    {
      key: 'milestones',
      label: 'Milestones completed',
      percent: normalized.milestones.percent,
      detail: `${normalized.milestones.completed} of ${normalized.milestones.total} milestones`
    },
    {
      key: 'overall',
      label: 'Overall learning progress',
      percent: normalized.overall.percent,
      detail: `${normalized.overall.completed} of ${normalized.overall.total} items`
    }
  ]
}

export function buildExchangeSplit(exchanges = {}) {
  const active = toCount(exchanges.active)
  const completed = toCount(exchanges.completed)
  const total = active + completed
  const activeWidth = total === 0 ? 0 : Math.round((active / total) * 100)
  return {
    active,
    completed,
    total,
    activeWidth,
    completedWidth: total === 0 ? 0 : 100 - activeWidth
  }
}

export function formatMonthLabel(month) {
  if (typeof month !== 'string' || !/^\d{4}-\d{2}$/.test(month)) return month || 'Unknown month'
  const date = new Date(`${month}-01T00:00:00.000Z`)
  if (Number.isNaN(date.getTime())) return month
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(date)
}

export function buildMonthlySeries(monthlyActivity) {
  if (!Array.isArray(monthlyActivity)) return []
  return monthlyActivity.map((bucket, index) => {
    const normalized = normalizeMonthlyBucket(bucket)
    return {
      id: normalized.month || `month-${index}`,
      month: normalized.month,
      label: formatMonthLabel(normalized.month),
      total: normalized.total,
      segments: ACTIVITY_CATEGORIES.map(({ key, label, color }) => ({
        key,
        label,
        color,
        count: normalized[key]
      }))
    }
  })
}

export function describeActivity(activity) {
  const item = normalizeActivityItem(activity)
  const title = item.title.trim()
  const duration = Number(item.details?.durationMinutes)

  switch (item.type) {
    case 'workspace_created':
      return title ? `Workspace created: ${title}` : 'Workspace created'
    case 'objective_completed':
      return title ? `Objective completed: ${title}` : 'Objective completed'
    case 'milestone_completed':
      return title ? `Milestone completed: ${title}` : 'Milestone completed'
    case 'session_completed':
      return title
        ? `Session completed: ${title}${Number.isFinite(duration) && duration > 0 ? ` (${duration} min)` : ''}`
        : 'Learning session completed'
    case 'resource_shared':
      return title ? `Resource shared: ${title}` : 'Resource shared'
    case 'session_note_created':
      return 'Session note created'
    case 'exchange_accepted':
      return 'Exchange accepted'
    case 'exchange_completed':
      return 'Exchange completed'
    default:
      return title || ACTIVITY_TYPE_META[item.type]?.label || 'Learning activity'
  }
}

export function activityLinks(activity) {
  const workspaceId = entityId(activity?.workspace)
  const exchangeId = entityId(activity?.exchangeRequest)
  return {
    workspace: workspaceId ? `/app/workspaces/${encodeURIComponent(workspaceId)}` : null,
    exchange: exchangeId ? `/app?request=${encodeURIComponent(exchangeId)}` : null
  }
}

export function formatActivityTimestamp(value) {
  if (!value) return 'Date unavailable'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Date unavailable'
  return new Intl.DateTimeFormat(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(date)
}

export function formatLearningHours(hours, minutes) {
  const value = toCount(hours)
  const totalMinutes = toCount(minutes)
  const display = Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')
  return {
    display,
    detail: totalMinutes > 0 ? `${totalMinutes} minutes logged` : 'No session minutes yet'
  }
}

export function validateDateRange(from, to) {
  if (!from && !to) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from || '') || !/^\d{4}-\d{2}-\d{2}$/.test(to || '')) {
    return 'Choose valid start and end dates.'
  }
  if (from && to && from > to) {
    return 'The start date must be on or before the end date.'
  }
  return null
}

export function formatAnalyticsError(error) {
  if (error?.status === 401) {
    return 'Your session has expired or you are not signed in. Please sign in again.'
  }
  if (error?.status === 403) {
    return 'You do not have access to these analytics. Check your account permissions.'
  }
  if (error?.status >= 500) {
    return 'The analytics service is temporarily unavailable. Please try again.'
  }
  if (error?.code === 'API_NOT_CONFIGURED' || error?.code === 'NETWORK_ERROR') {
    return error.message
  }
  return error?.message || 'Unable to load analytics right now. Please try again.'
}
