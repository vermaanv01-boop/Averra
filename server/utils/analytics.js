const ACTIVITY_EVENT_TYPES = [
  'exchange_accepted',
  'workspace_created',
  'objective_completed',
  'milestone_completed',
  'session_completed',
  'resource_shared',
  'session_note_created',
  'exchange_completed'
]

const MONTHLY_ACTIVITY_FIELDS = {
  exchange_accepted: 'exchangesAccepted',
  workspace_created: 'workspacesCreated',
  objective_completed: 'objectivesCompleted',
  milestone_completed: 'milestonesCompleted',
  session_completed: 'sessionsCompleted',
  exchange_completed: 'exchangesCompleted',
  resource_shared: 'resourcesShared',
  session_note_created: 'notesCreated'
}

const percent = (completed, total) => (total === 0 ? 0 : Math.round((completed / total) * 100))

const roundHours = (minutes) => Math.round((Number(minutes || 0) / 60) * 100) / 100

const startOfUtcDay = (dateString) =>
  dateString ? new Date(`${dateString}T00:00:00.000Z`) : null

const endOfUtcDay = (dateString) =>
  dateString ? new Date(`${dateString}T23:59:59.999Z`) : null

const rangeFilter = (from, to, field = 'timestamp') => {
  const filter = {}
  const gte = startOfUtcDay(from)
  const lte = endOfUtcDay(to)

  if (gte) filter.$gte = gte
  if (lte) filter.$lte = lte

  return Object.keys(filter).length === 0 ? null : { [field]: filter }
}

const monthKey = (value) => {
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`
}

const emptyMonthlyBucket = (month) => ({
  month,
  exchangesAccepted: 0,
  workspacesCreated: 0,
  objectivesCompleted: 0,
  milestonesCompleted: 0,
  sessionsCompleted: 0,
  exchangesCompleted: 0,
  resourcesShared: 0,
  notesCreated: 0,
  total: 0
})

const buildMonthlyActivity = (events = []) => {
  if (events.length === 0) return []

  const buckets = new Map()
  for (const event of events) {
    const key = monthKey(event.timestamp)
    const field = MONTHLY_ACTIVITY_FIELDS[event.type]
    if (!key || !field) continue

    if (!buckets.has(key)) buckets.set(key, emptyMonthlyBucket(key))
    const bucket = buckets.get(key)
    bucket[field] += 1
    bucket.total += 1
  }

  if (buckets.size === 0) return []

  const keys = Array.from(buckets.keys()).sort()
  const [firstYear, firstMonth] = keys[0].split('-').map(Number)
  const [lastYear, lastMonth] = keys[keys.length - 1].split('-').map(Number)
  const series = []
  let year = firstYear
  let month = firstMonth

  while (year < lastYear || (year === lastYear && month <= lastMonth)) {
    const key = `${year}-${String(month).padStart(2, '0')}`
    series.push(buckets.get(key) || emptyMonthlyBucket(key))
    month += 1
    if (month > 12) {
      month = 1
      year += 1
    }
  }

  return series
}

module.exports = {
  ACTIVITY_EVENT_TYPES,
  MONTHLY_ACTIVITY_FIELDS,
  percent,
  roundHours,
  startOfUtcDay,
  endOfUtcDay,
  rangeFilter,
  monthKey,
  buildMonthlyActivity
}
