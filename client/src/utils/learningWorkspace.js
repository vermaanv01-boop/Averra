import { formatLabel } from './constants.js'
import { isValidCalendarDate } from './sessionValidation.js'
import { mapApiDetails } from './validation.js'

export const OBJECTIVE_STATUSES = ['not_started', 'in_progress', 'completed']

export const OBJECTIVE_STATUS_LABELS = {
  not_started: 'Not started',
  in_progress: 'In progress',
  completed: 'Completed'
}

export const EXCHANGE_STATUSES = ['pending', 'accepted', 'rejected', 'cancelled', 'completed']
export const WORKSPACE_READABLE_STATUSES = ['accepted', 'completed']

export const WORKSPACE_LIMITS = {
  title: { min: 2, max: 120 },
  description: { max: 1000 }
}

const UNAVAILABLE_COPY = {
  missing: {
    title: 'No accessible learning workspace',
    description:
      'This exchange does not have an accessible learning workspace. Legacy exchanges may not include one, and workspaces become available once an exchange is accepted.'
  },
  not_participant: {
    title: 'Workspace unavailable',
    description: 'You are not a participant in this learning workspace.'
  },
  pending: {
    title: 'Waiting for the exchange to be accepted',
    description: 'A shared learning workspace opens once this exchange request is accepted.'
  },
  rejected: {
    title: 'Exchange declined',
    description: 'This exchange was declined, so its learning workspace is not available.'
  },
  cancelled: {
    title: 'Exchange cancelled',
    description: 'This exchange was cancelled, so its learning workspace is not available.'
  }
}

function asTrimmed(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function entityId(value) {
  if (!value) return ''
  if (typeof value === 'object') return value.id ? String(value.id) : ''
  return String(value)
}

export function summaryName(value, fallback = 'Member') {
  if (!value) return fallback
  if (typeof value === 'string') return fallback
  return value.name || value.username || fallback
}

export function isWorkspaceParticipant(workspace, currentUserId) {
  if (!workspace || !currentUserId) return false
  return (workspace.participants || []).some(
    (participant) => entityId(participant) === String(currentUserId)
  )
}

export function otherParticipant(workspace, currentUserId) {
  return (workspace?.participants || []).find(
    (participant) => entityId(participant) !== String(currentUserId)
  ) || null
}

export function exchangeStatus(workspace) {
  return workspace?.exchangeRequest?.status || null
}

export function isWorkspaceReadable(workspace) {
  return WORKSPACE_READABLE_STATUSES.includes(exchangeStatus(workspace))
}

export function isWorkspaceReadOnly(workspace) {
  return exchangeStatus(workspace) === 'completed'
}

export function workspaceAccess(workspace, currentUserId) {
  if (!workspace || !workspace.id) {
    return {
      state: 'unavailable',
      readable: false,
      readOnly: false,
      status: null,
      reason: 'missing',
      ...UNAVAILABLE_COPY.missing
    }
  }

  const status = exchangeStatus(workspace)
  if (!WORKSPACE_READABLE_STATUSES.includes(status)) {
    const reason = UNAVAILABLE_COPY[status] ? status : 'missing'
    return {
      state: 'unavailable',
      readable: false,
      readOnly: false,
      status,
      reason,
      ...UNAVAILABLE_COPY[reason]
    }
  }

  if (!isWorkspaceParticipant(workspace, currentUserId)) {
    return {
      state: 'unavailable',
      readable: false,
      readOnly: false,
      status,
      reason: 'not_participant',
      ...UNAVAILABLE_COPY.not_participant
    }
  }

  if (status === 'completed') {
    return {
      state: 'read_only',
      readable: true,
      readOnly: true,
      status,
      reason: null,
      title: 'Completed exchange',
      description: 'This workspace is read-only because the exchange is completed.'
    }
  }

  return {
    state: 'ready',
    readable: true,
    readOnly: false,
    status,
    reason: null,
    title: 'Active workspace',
    description: 'Plan objectives and milestones together.'
  }
}

export function exchangeStatusTone(status) {
  if (status === 'accepted') return 'success'
  if (status === 'completed') return 'lavender'
  if (status === 'pending') return 'warning'
  if (status === 'rejected' || status === 'cancelled') return 'danger'
  return 'neutral'
}

export function exchangeStatusLabel(status) {
  return formatLabel(status) || 'Unknown'
}

export function objectiveStatusTone(status) {
  if (status === 'completed') return 'success'
  if (status === 'in_progress') return 'lavender'
  return 'neutral'
}

export function objectiveStatusLabel(status) {
  return OBJECTIVE_STATUS_LABELS[status] || formatLabel(status) || 'Not started'
}

export function isObjectiveOwner(objective, currentUserId) {
  return Boolean(objective && currentUserId && entityId(objective.owner) === String(currentUserId))
}

export function isMilestoneParticipant(milestone, currentUserId) {
  return Boolean(
    milestone && currentUserId && entityId(milestone.participant) === String(currentUserId)
  )
}

export function canModifyObjective(objective, currentUserId, access) {
  if (!access?.readable || access?.readOnly) return false
  return isObjectiveOwner(objective, currentUserId)
}

export function canModifyMilestone(milestone, currentUserId, access) {
  if (!access?.readable || access?.readOnly) return false
  return isMilestoneParticipant(milestone, currentUserId)
}

export function canManageWorkspace(workspace, currentUserId) {
  const access = workspaceAccess(workspace, currentUserId)
  return access.readable && !access.readOnly && isWorkspaceParticipant(workspace, currentUserId)
}

export function backendProgress(workspace) {
  const progress = workspace?.progress || {}
  const objectives = progress.objectives || {}
  const milestones = progress.milestones || {}
  const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : 0)

  return {
    percent: number(progress.percent),
    objectives: {
      total: number(objectives.total),
      notStarted: number(objectives.notStarted),
      inProgress: number(objectives.inProgress),
      completed: number(objectives.completed),
      percent: number(objectives.percent)
    },
    milestones: {
      total: number(milestones.total),
      completed: number(milestones.completed),
      percent: number(milestones.percent)
    }
  }
}

function validateTitle(value, errors) {
  const title = asTrimmed(value)
  if (title.length < WORKSPACE_LIMITS.title.min || title.length > WORKSPACE_LIMITS.title.max) {
    errors.title = `Title must be between ${WORKSPACE_LIMITS.title.min} and ${WORKSPACE_LIMITS.title.max} characters`
  }
  return title
}

function validateDescription(value, errors) {
  const description = asTrimmed(value)
  if (description.length > WORKSPACE_LIMITS.description.max) {
    errors.description = `Description must be ${WORKSPACE_LIMITS.description.max} characters or fewer`
  }
  return description
}

function validateTargetDate(value, errors) {
  const targetDate = asTrimmed(value)
  if (targetDate && !isValidCalendarDate(targetDate)) {
    errors.targetDate = 'Enter a real date in YYYY-MM-DD format'
  }
  return targetDate
}

export function validateWorkspaceDetails(values = {}) {
  const errors = {}
  validateTitle(values.title, errors)
  validateDescription(values.description, errors)
  return errors
}

export function validateObjectiveForm(values = {}) {
  const errors = {}
  validateTitle(values.title, errors)
  validateDescription(values.description, errors)
  validateTargetDate(values.targetDate, errors)
  if (!OBJECTIVE_STATUSES.includes(values.status)) {
    errors.status = 'Choose a valid objective status'
  }
  return errors
}

export function validateMilestoneForm(values = {}) {
  const errors = {}
  validateTitle(values.title, errors)
  validateDescription(values.description, errors)
  validateTargetDate(values.targetDate, errors)
  return errors
}

export function buildDetailsPayload(values = {}) {
  return {
    title: asTrimmed(values.title),
    description: asTrimmed(values.description)
  }
}

export function buildObjectivePayload(values = {}) {
  return {
    title: asTrimmed(values.title),
    description: asTrimmed(values.description),
    targetDate: asTrimmed(values.targetDate) || null,
    status: OBJECTIVE_STATUSES.includes(values.status) ? values.status : 'not_started'
  }
}

export function buildMilestonePayload(values = {}) {
  return {
    title: asTrimmed(values.title),
    description: asTrimmed(values.description),
    targetDate: asTrimmed(values.targetDate) || null,
    participantId: values.participantId || undefined,
    completed: Boolean(values.completed)
  }
}

export function moveMilestoneIds(ids = [], id, direction) {
  const current = ids.indexOf(id)
  const target = current + direction
  if (current < 0 || target < 0 || target >= ids.length) return null
  const next = [...ids]
  ;[next[current], next[target]] = [next[target], next[current]]
  return next
}

export function repositionMilestoneIds(ids = [], sourceId, targetId) {
  const from = ids.indexOf(sourceId)
  const to = ids.indexOf(targetId)
  if (from < 0 || to < 0 || from === to) return null
  const next = [...ids]
  const [moved] = next.splice(from, 1)
  next.splice(to, 0, moved)
  return next
}

export function formatWorkspaceError(error) {
  const status = error?.status ?? null
  const message = error?.message || ''
  const validation = mapApiDetails(error)
  const detailLine =
    validation.messages.length > 0
      ? ` ${validation.messages.join(' ')}`
      : Object.values(validation.fields)[0]
        ? ` ${Object.values(validation.fields)[0]}`
        : ''

  if (status === 401) {
    return {
      status,
      title: 'Sign in required',
      message: 'Your session is no longer active. Please sign in again.',
      details: validation
    }
  }
  if (status === 403) {
    return {
      status,
      title: 'Not allowed',
      message: `${message || 'You can only change items assigned to you.'}${detailLine}`,
      details: validation
    }
  }
  if (status === 404) {
    return {
      status,
      title: 'Not found',
      message: `${message || 'This workspace or item is no longer accessible.'}${detailLine}`,
      details: validation
    }
  }
  if (status === 409) {
    if (/read-only/i.test(message)) {
      return {
        status,
        title: 'Read-only workspace',
        message: 'This exchange is completed, so the learning workspace cannot be changed.',
        details: validation
      }
    }
    return {
      status,
      title: 'Workspace unavailable',
      message: 'A learning workspace is available only for accepted exchanges.',
      details: validation
    }
  }
  return {
    status,
    title: 'Request failed',
    message: `${message || 'The workspace could not be loaded. Please try again.'}${detailLine}`,
    details: validation
  }
}
