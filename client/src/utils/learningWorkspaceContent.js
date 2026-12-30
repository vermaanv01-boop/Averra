import { entityId, formatWorkspaceError } from './learningWorkspace.js'

export const LEARNING_RESOURCE_TYPES = [
  'link',
  'document',
  'video',
  'repository',
  'article',
  'other'
]
export const LEARNING_RESOURCE_URL_REQUIRED_TYPES = [
  'link',
  'document',
  'video',
  'repository',
  'article'
]
export const SESSION_NOTE_WRITABLE_STATUSES = [
  'pending',
  'confirmed',
  'reschedule_requested',
  'completed'
]

export const RESOURCE_LIMITS = {
  title: { min: 2, max: 120 },
  description: { max: 1000 },
  url: { max: 2048 }
}

export const NOTE_LIMITS = {
  content: { min: 1, max: 5000 }
}

export const RESOURCE_TYPE_LABELS = {
  link: 'Link',
  document: 'Document',
  video: 'Video',
  repository: 'Repository',
  article: 'Article',
  other: 'Other'
}

const RESOURCE_TYPE_TONES = {
  link: 'lavender',
  document: 'warning',
  video: 'success',
  repository: 'neutral',
  article: 'lavender',
  other: 'neutral'
}

function asTrimmed(value) {
  return typeof value === 'string' ? value.trim() : ''
}

export function resourceTypeLabel(type) {
  return RESOURCE_TYPE_LABELS[type] || 'Resource'
}

export function resourceTypeTone(type) {
  return RESOURCE_TYPE_TONES[type] || 'neutral'
}

export function isSafeResourceUrl(value) {
  const url = asTrimmed(value)
  if (!url || url.length > RESOURCE_LIMITS.url.max) return false
  if (/[\s\u0000-\u001f\u007f\\]/.test(url)) return false

  try {
    const parsed = new URL(url)
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
    if (parsed.username || parsed.password) return false
    return Boolean(parsed.hostname)
  } catch {
    return false
  }
}

export function validateResourceForm(values = {}) {
  const errors = {}
  const title = asTrimmed(values.title)
  const description = asTrimmed(values.description)
  const type = values.type || 'link'
  const url = asTrimmed(values.url)

  if (title.length < RESOURCE_LIMITS.title.min || title.length > RESOURCE_LIMITS.title.max) {
    errors.title = `Title must be between ${RESOURCE_LIMITS.title.min} and ${RESOURCE_LIMITS.title.max} characters`
  }
  if (description.length > RESOURCE_LIMITS.description.max) {
    errors.description = `Description must be ${RESOURCE_LIMITS.description.max} characters or fewer`
  }
  if (!LEARNING_RESOURCE_TYPES.includes(type)) {
    errors.type = 'Choose a valid resource type'
  }
  if (url.length > RESOURCE_LIMITS.url.max) {
    errors.url = `URL must be ${RESOURCE_LIMITS.url.max} characters or fewer`
  } else if (LEARNING_RESOURCE_URL_REQUIRED_TYPES.includes(type)) {
    if (!isSafeResourceUrl(url)) {
      errors.url = 'Enter a valid http or https URL for this resource type'
    }
  } else if (url && !isSafeResourceUrl(url)) {
    errors.url = 'Enter a valid http or https URL, or leave this blank'
  }

  return errors
}

export function buildResourcePayload(values = {}) {
  return {
    title: asTrimmed(values.title),
    description: asTrimmed(values.description),
    type: LEARNING_RESOURCE_TYPES.includes(values.type) ? values.type : 'link',
    url: asTrimmed(values.url)
  }
}

export function validateNoteForm(values = {}) {
  const errors = {}
  const content = asTrimmed(values.content)

  if (content.length < NOTE_LIMITS.content.min || content.length > NOTE_LIMITS.content.max) {
    errors.content = `Note must be between ${NOTE_LIMITS.content.min} and ${NOTE_LIMITS.content.max} characters`
  }

  return errors
}

export function buildNotePayload(values = {}) {
  return { content: asTrimmed(values.content) }
}

export function isResourceCreator(resource, currentUserId) {
  return Boolean(resource && currentUserId && entityId(resource.author) === String(currentUserId))
}

export function isNoteAuthor(note, currentUserId) {
  return Boolean(note && currentUserId && entityId(note.author) === String(currentUserId))
}

export function canModifyResource(resource, currentUserId, access) {
  if (!access?.readable || access?.readOnly) return false
  return isResourceCreator(resource, currentUserId)
}

export function canWriteSessionNotes(session, access) {
  if (!access?.readable || access?.readOnly) return false
  return SESSION_NOTE_WRITABLE_STATUSES.includes(session?.status)
}

export function canModifyNote(note, session, currentUserId, access) {
  if (!canWriteSessionNotes(session, access)) return false
  return isNoteAuthor(note, currentUserId)
}

export function sessionsForWorkspace(sessions, workspace) {
  const exchange = workspace?.exchangeRequest
  const exchangeId =
    typeof exchange === 'string'
      ? exchange
      : exchange?.id || ''
  const workspaceParticipants = (workspace?.participants || []).map(entityId).sort()

  if (!exchangeId || workspaceParticipants.length === 0) return []

  return (sessions || []).filter((session) => {
    const sessionExchange = session?.exchangeRequest
    const sessionExchangeId =
      typeof sessionExchange === 'string'
        ? sessionExchange
        : sessionExchange?.id || ''
    if (sessionExchangeId !== exchangeId) return false

    const sessionParticipants = (session?.participants || []).map(entityId).sort()
    return (
      sessionParticipants.length === workspaceParticipants.length &&
      sessionParticipants.every((id, index) => id === workspaceParticipants[index])
    )
  })
}

export function formatDateTime(value) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit'
  }).format(date)
}

export function formatContentError(error) {
  const base = formatWorkspaceError(error)
  if (error?.status === 409 && /session notes are not available/i.test(error?.message || '')) {
    return {
      ...base,
      title: 'Notes unavailable',
      message: error.message
    }
  }
  return base
}
