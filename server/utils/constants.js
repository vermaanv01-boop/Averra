const USER_ROLES = ['user', 'admin']
const ACCOUNT_STATUSES = ['active', 'suspended']

const SKILL_TYPES = ['teach', 'learn']

const SKILL_CATEGORIES = [
  'technology',
  'design',
  'business',
  'languages',
  'music',
  'sports',
  'arts',
  'education',
  'lifestyle',
  'other'
]

const PROFICIENCY_LEVELS = ['beginner', 'intermediate', 'advanced', 'expert']

const REQUEST_STATUSES = ['pending', 'accepted', 'rejected', 'cancelled', 'completed']

const ACTIVE_REQUEST_STATUSES = ['pending', 'accepted']

const SESSION_STATUSES = [
  'pending',
  'confirmed',
  'declined',
  'reschedule_requested',
  'cancelled',
  'completed'
]

const SESSION_ACTIVE_STATUSES = ['pending', 'confirmed', 'reschedule_requested']

const MEETING_METHODS = ['online', 'in-person', 'other']

const RESCHEDULE_STATUSES = ['pending', 'accepted', 'rejected']

const MESSAGE_TYPES = ['text']

const NOTIFICATION_TYPES = [
  'exchange_request',
  'exchange_accepted',
  'exchange_rejected',
  'exchange_cancelled',
  'session_invitation',
  'session_confirmed',
  'session_declined',
  'session_rescheduled',
  'session_cancelled',
  'session_completed',
  'new_message',
  'review_received'
]

const NOTIFICATION_CATEGORIES = ['exchangeRequests', 'sessions', 'messages']

const NOTIFICATION_ENTITY_TYPES = [
  'ExchangeRequest',
  'Session',
  'Conversation',
  'Message',
  'Review'
]

const NOTIFICATION_TYPE_CATEGORY = {
  exchange_request: 'exchangeRequests',
  exchange_accepted: 'exchangeRequests',
  exchange_rejected: 'exchangeRequests',
  exchange_cancelled: 'exchangeRequests',
  session_invitation: 'sessions',
  session_confirmed: 'sessions',
  session_declined: 'sessions',
  session_rescheduled: 'sessions',
  session_cancelled: 'sessions',
  session_completed: 'sessions',
  new_message: 'messages',
  review_received: 'exchangeRequests'
}

const RATING_VALUES = [1, 2, 3, 4, 5]
const NEUTRAL_RATING = (RATING_VALUES[0] + RATING_VALUES[RATING_VALUES.length - 1]) / 2
const REVIEW_MODERATION_STATUSES = ['visible', 'flagged', 'hidden']
const REVIEW_REPORT_REASONS = [
  'spam',
  'abuse',
  'inappropriate',
  'fake',
  'off_topic',
  'other'
]
const DEFAULT_REVIEW_REPORT_THRESHOLD = 3

const REPORT_STATUSES = ['pending', 'resolved', 'dismissed', 'escalated']
const REPORT_ACTIONS = ['resolved', 'dismissed', 'escalated']

const AUDIT_ACTIONS = [
  'admin_bootstrap',
  'user_suspended',
  'user_restored',
  'review_hidden',
  'review_restored',
  'report_resolved',
  'report_dismissed',
  'report_escalated'
]
const AUDIT_TARGET_TYPES = ['Admin', 'User', 'Review', 'ReviewReport']

const LEARNING_OBJECTIVE_STATUSES = ['not_started', 'in_progress', 'completed']
const WORKSPACE_READABLE_EXCHANGE_STATUSES = ['accepted', 'completed']
const LEARNING_RESOURCE_TYPES = [
  'link',
  'document',
  'video',
  'repository',
  'article',
  'other'
]
const LEARNING_RESOURCE_URL_REQUIRED_TYPES = [
  'link',
  'document',
  'video',
  'repository',
  'article'
]
const SESSION_NOTE_WRITABLE_STATUSES = [
  'pending',
  'confirmed',
  'reschedule_requested',
  'completed'
]

module.exports = {
  SKILL_TYPES,
  SKILL_CATEGORIES,
  PROFICIENCY_LEVELS,
  REQUEST_STATUSES,
  ACTIVE_REQUEST_STATUSES,
  SESSION_STATUSES,
  SESSION_ACTIVE_STATUSES,
  MEETING_METHODS,
  RESCHEDULE_STATUSES,
  MESSAGE_TYPES,
  NOTIFICATION_TYPES,
  NOTIFICATION_CATEGORIES,
  NOTIFICATION_ENTITY_TYPES,
  NOTIFICATION_TYPE_CATEGORY,
  RATING_VALUES,
  NEUTRAL_RATING,
  REVIEW_MODERATION_STATUSES,
  REVIEW_REPORT_REASONS,
  DEFAULT_REVIEW_REPORT_THRESHOLD,
  USER_ROLES,
  ACCOUNT_STATUSES,
  REPORT_STATUSES,
  REPORT_ACTIONS,
  AUDIT_ACTIONS,
  AUDIT_TARGET_TYPES,
  LEARNING_OBJECTIVE_STATUSES,
  WORKSPACE_READABLE_EXCHANGE_STATUSES,
  LEARNING_RESOURCE_TYPES,
  LEARNING_RESOURCE_URL_REQUIRED_TYPES,
  SESSION_NOTE_WRITABLE_STATUSES
}
