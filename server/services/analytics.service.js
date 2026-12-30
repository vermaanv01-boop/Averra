const mongoose = require('mongoose')
const AppError = require('../utils/AppError')
const { buildPagination } = require('../utils/pagination')
const {
  ACTIVITY_EVENT_TYPES,
  percent,
  roundHours,
  startOfUtcDay,
  endOfUtcDay,
  buildMonthlyActivity
} = require('../utils/analytics')
const Skill = require('../models/Skill')
const ExchangeRequest = require('../models/ExchangeRequest')
const LearningWorkspace = require('../models/LearningWorkspace')
const LearningResource = require('../models/LearningResource')
const SessionNote = require('../models/SessionNote')
const Session = require('../models/Session')
const Review = require('../models/Review')
const { buildProgress, idOf } = require('./learningWorkspace.service')

const toObjectId = (userId) => {
  if (!mongoose.isValidObjectId(userId)) {
    throw new AppError('Authentication required', 401)
  }
  return new mongoose.Types.ObjectId(userId)
}

const buildRange = (from, to) => {
  const filter = {}
  const gte = startOfUtcDay(from)
  const lte = endOfUtcDay(to)
  if (gte) filter.$gte = gte
  if (lte) filter.$lte = lte
  return Object.keys(filter).length === 0 ? null : filter
}

const dateQuery = (field, range) =>
  range ? { [field]: { $type: 'date', ...range } } : { [field]: { $type: 'date' } }

const loadSnapshot = async (userId, { range = null, skills = false, reviews = false } = {}) => {
  const oid = toObjectId(userId)
  const tasks = {
    exchanges: ExchangeRequest.aggregate([
      { $match: { $or: [{ sender: oid }, { recipient: oid }] } },
      {
        $project: {
          _id: 1,
          sender: 1,
          recipient: 1,
          status: 1,
          respondedAt: 1,
          completedAt: 1,
          createdAt: 1,
          partner: { $cond: [{ $eq: ['$sender', oid] }, '$recipient', '$sender'] }
        }
      }
    ]),
    workspaces: LearningWorkspace.aggregate([
      { $match: { participants: oid } },
      {
        $project: {
          _id: 1,
          exchangeRequest: 1,
          title: 1,
          createdAt: 1,
          updatedAt: 1,
          objectives: 1,
          milestones: 1
        }
      }
    ]),
    sessions: Session.aggregate([
      {
        $match: {
          participants: oid,
          status: 'completed',
          ...(range ? dateQuery('completedAt', range) : {})
        }
      },
      { $project: { _id: 1, exchangeRequest: 1, title: 1, duration: 1, completedAt: 1 } }
    ]),
    resources: LearningResource.aggregate([
      { $match: { author: oid, ...(range ? { createdAt: range } : {}) } },
      { $project: { _id: 1, workspace: 1, title: 1, createdAt: 1 } }
    ]),
    notes: SessionNote.aggregate([
      { $match: { author: oid, ...(range ? { createdAt: range } : {}) } },
      { $project: { _id: 1, workspace: 1, session: 1, createdAt: 1 } }
    ])
  }

  if (skills) {
    tasks.skills = Skill.aggregate([
      { $match: { user: oid } },
      { $group: { _id: '$type', count: { $sum: 1 } } }
    ])
  }

  if (reviews) {
    tasks.reviews = Review.aggregate([
      { $match: { reviewee: oid, moderationStatus: 'visible' } },
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          teachingRatingSum: { $sum: '$teachingRating' },
          learningRatingSum: { $sum: '$learningRating' },
          overallRatingSum: { $sum: '$overallRating' }
        }
      }
    ])
  }

  const keys = Object.keys(tasks)
  const values = await Promise.all(keys.map((key) => tasks[key]))
  return Object.fromEntries(keys.map((key, index) => [key, values[index]]))
}

const userObjectives = (workspaces, userId) =>
  workspaces.flatMap((workspace) =>
    (workspace.objectives || []).filter((objective) => idOf(objective.owner) === userId)
  )

const userMilestones = (workspaces, userId) =>
  workspaces.flatMap((workspace) =>
    (workspace.milestones || []).filter((milestone) => idOf(milestone.participant) === userId)
  )

const countStatus = (exchanges, status) =>
  exchanges.filter((exchange) => exchange.status === status).length

const buildEvents = (snapshot, userId) => {
  const events = []
  const exchangeById = new Map(snapshot.exchanges.map((item) => [idOf(item), item]))
  const workspaceByExchange = new Map()
  const exchangeByWorkspace = new Map()

  for (const workspace of snapshot.workspaces) {
    const exchangeId = idOf(workspace.exchangeRequest)
    if (exchangeId) {
      workspaceByExchange.set(exchangeId, idOf(workspace))
    }
    exchangeByWorkspace.set(idOf(workspace), exchangeId)
  }

  const push = (event) => {
    if (!event.timestamp) return
    events.push({
      type: event.type,
      timestamp: event.timestamp,
      exchangeRequest: event.exchangeRequest || null,
      workspace: event.workspace || null,
      title: event.title || '',
      entity: event.entity,
      details: event.details || undefined
    })
  }

  for (const exchange of snapshot.exchanges) {
    const exchangeId = idOf(exchange)
    const workspaceId = workspaceByExchange.get(exchangeId) || null

    if (exchange.status === 'accepted' || exchange.status === 'completed') {
      push({
        type: 'exchange_accepted',
        timestamp: exchange.respondedAt,
        exchangeRequest: exchangeId,
        workspace: workspaceId,
        title: 'Exchange accepted',
        entity: { type: 'ExchangeRequest', id: exchangeId }
      })
    }

    if (exchange.status === 'completed') {
      push({
        type: 'exchange_completed',
        timestamp: exchange.completedAt,
        exchangeRequest: exchangeId,
        workspace: workspaceId,
        title: 'Exchange completed',
        entity: { type: 'ExchangeRequest', id: exchangeId }
      })
    }
  }

  for (const workspace of snapshot.workspaces) {
    const workspaceId = idOf(workspace)
    const exchangeId = exchangeByWorkspace.get(workspaceId) || null

    push({
      type: 'workspace_created',
      timestamp: workspace.createdAt,
      exchangeRequest: exchangeId,
      workspace: workspaceId,
      title: workspace.title,
      entity: { type: 'LearningWorkspace', id: workspaceId }
    })

    for (const objective of workspace.objectives || []) {
      if (idOf(objective.owner) !== userId || objective.status !== 'completed') continue
      push({
        type: 'objective_completed',
        timestamp: objective.completedAt,
        exchangeRequest: exchangeId,
        workspace: workspaceId,
        title: objective.title,
        entity: { type: 'Objective', id: idOf(objective) }
      })
    }

    for (const milestone of workspace.milestones || []) {
      if (idOf(milestone.participant) !== userId || !milestone.completed) continue
      push({
        type: 'milestone_completed',
        timestamp: milestone.completedAt,
        exchangeRequest: exchangeId,
        workspace: workspaceId,
        title: milestone.title,
        entity: { type: 'Milestone', id: idOf(milestone) }
      })
    }
  }

  for (const session of snapshot.sessions) {
    const exchangeId = idOf(session.exchangeRequest)
    push({
      type: 'session_completed',
      timestamp: session.completedAt,
      exchangeRequest: exchangeId,
      workspace: workspaceByExchange.get(exchangeId) || null,
      title: session.title,
      entity: { type: 'Session', id: idOf(session) },
      details: { durationMinutes: Number(session.duration) || 0 }
    })
  }

  for (const resource of snapshot.resources) {
    const workspaceId = idOf(resource.workspace)
    push({
      type: 'resource_shared',
      timestamp: resource.createdAt,
      exchangeRequest: exchangeByWorkspace.get(workspaceId) || null,
      workspace: workspaceId,
      title: resource.title,
      entity: { type: 'LearningResource', id: idOf(resource) }
    })
  }

  for (const note of snapshot.notes) {
    const workspaceId = idOf(note.workspace)
    push({
      type: 'session_note_created',
      timestamp: note.createdAt,
      exchangeRequest: exchangeByWorkspace.get(workspaceId) || null,
      workspace: workspaceId,
      title: 'Session note created',
      entity: { type: 'SessionNote', id: idOf(note) },
      details: { session: idOf(note.session) }
    })
  }

  return events
}

const eventsInRange = (events, from, to) => {
  if (!from && !to) return events
  const gte = startOfUtcDay(from)
  const lte = endOfUtcDay(to)
  return events.filter((event) => {
    const time = new Date(event.timestamp).getTime()
    if (Number.isNaN(time)) return false
    if (gte && time < gte.getTime()) return false
    if (lte && time > lte.getTime()) return false
    return true
  })
}

const toActivityDto = (event) => ({
  id: `${event.type}:${idOf(event.entity?.id)}`,
  type: event.type,
  timestamp: event.timestamp,
  exchangeRequest: event.exchangeRequest,
  workspace: event.workspace,
  title: event.title,
  entity: event.entity,
  ...(event.details ? { details: event.details } : {})
})

const getOverview = async (userId) => {
  const snapshot = await loadSnapshot(userId, { skills: true })
  const skillCounts = Object.fromEntries(snapshot.skills.map((item) => [item._id, item.count]))
  const objectives = userObjectives(snapshot.workspaces, userId)
  const milestones = userMilestones(snapshot.workspaces, userId)
  const exchangeById = new Map(snapshot.exchanges.map((item) => [idOf(item), item]))
  const activeWorkspaces = snapshot.workspaces.filter(
    (workspace) => exchangeById.get(idOf(workspace.exchangeRequest))?.status === 'accepted'
  ).length
  const sessionMinutes = snapshot.sessions.reduce(
    (sum, session) => sum + (Number(session.duration) || 0),
    0
  )

  return {
    overview: {
      skillsLearning: skillCounts.learn || 0,
      skillsTeaching: skillCounts.teach || 0,
      acceptedExchanges: countStatus(snapshot.exchanges, 'accepted'),
      completedExchanges: countStatus(snapshot.exchanges, 'completed'),
      totalAcceptedExchanges:
        countStatus(snapshot.exchanges, 'accepted') + countStatus(snapshot.exchanges, 'completed'),
      activeWorkspaces,
      completedObjectives: objectives.filter((objective) => objective.status === 'completed').length,
      totalMilestones: milestones.length,
      completedMilestones: milestones.filter((milestone) => milestone.completed).length,
      completedSessions: snapshot.sessions.length,
      learningSessionMinutes: sessionMinutes,
      learningSessionHours: roundHours(sessionMinutes),
      resourcesShared: snapshot.resources.length,
      sessionNotesCreated: snapshot.notes.length
    }
  }
}

const getLearningProgress = async (userId, query) => {
  const range = buildRange(query.from, query.to)
  const snapshot = await loadSnapshot(userId, { range })
  const events = eventsInRange(buildEvents(snapshot, userId), query.from, query.to)
  const objectives = userObjectives(snapshot.workspaces, userId)
  const milestones = userMilestones(snapshot.workspaces, userId)
  const completedObjectives = objectives.filter((objective) => objective.status === 'completed').length
  const completedMilestones = milestones.filter((milestone) => milestone.completed).length
  const totalItems = objectives.length + milestones.length
  const completedItems = completedObjectives + completedMilestones
  const sessionMinutes = snapshot.sessions.reduce(
    (sum, session) => sum + (Number(session.duration) || 0),
    0
  )

  const exchangeById = new Map(snapshot.exchanges.map((item) => [idOf(item), item]))
  const objectivesByWorkspace = new Map()
  const milestonesByWorkspace = new Map()

  for (const objective of objectives) {
    const key = idOf(objective._id ? null : null)
    void key
  }

  for (const workspace of snapshot.workspaces) {
    const workspaceId = idOf(workspace)
    const owned = (workspace.objectives || []).filter(
      (objective) => idOf(objective.owner) === userId
    )
    const assigned = (workspace.milestones || []).filter(
      (milestone) => idOf(milestone.participant) === userId
    )
    objectivesByWorkspace.set(workspaceId, owned)
    milestonesByWorkspace.set(workspaceId, assigned)
  }

  const workspaces = snapshot.workspaces
    .map((workspace) => {
      const workspaceId = idOf(workspace)
      const exchange = exchangeById.get(idOf(workspace.exchangeRequest))
      const progress = buildProgress(
        objectivesByWorkspace.get(workspaceId) || [],
        milestonesByWorkspace.get(workspaceId) || []
      )
      return {
        id: workspaceId,
        title: workspace.title,
        exchangeRequest: exchange ? idOf(exchange) : idOf(workspace.exchangeRequest) || null,
        exchangeStatus: exchange?.status || null,
        objectives: progress.objectives,
        milestones: progress.milestones,
        percent: progress.percent,
        createdAt: workspace.createdAt,
        updatedAt: workspace.updatedAt
      }
    })
    .sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))

  const skip = (query.page - 1) * query.limit
  const pageWorkspaces = workspaces.slice(skip, skip + query.limit)

  return {
    progress: {
      objectives: {
        total: objectives.length,
        completed: completedObjectives,
        percent: percent(completedObjectives, objectives.length)
      },
      milestones: {
        total: milestones.length,
        completed: completedMilestones,
        percent: percent(completedMilestones, milestones.length)
      },
      overall: {
        total: totalItems,
        completed: completedItems,
        percent: percent(completedItems, totalItems)
      },
      exchanges: {
        active: countStatus(snapshot.exchanges, 'accepted'),
        completed: countStatus(snapshot.exchanges, 'completed'),
        total: countStatus(snapshot.exchanges, 'accepted') + countStatus(snapshot.exchanges, 'completed')
      },
      sessions: {
        completed: snapshot.sessions.length,
        minutes: sessionMinutes,
        hours: roundHours(sessionMinutes)
      },
      workspaces: pageWorkspaces,
      monthlyActivity: buildMonthlyActivity(events),
      period: {
        from: query.from || null,
        to: query.to || null
      },
      pagination: buildPagination(query.page, query.limit, workspaces.length)
    }
  }
}

const getTeachingContributions = async (userId) => {
  const snapshot = await loadSnapshot(userId, { reviews: true })
  const taughExchanges = snapshot.exchanges.filter((exchange) =>
    ['accepted', 'completed'].includes(exchange.status)
  )
  const peopleTaught = new Set(taughExchanges.map((exchange) => idOf(exchange.partner))).size
  const reviewStats = snapshot.reviews[0] || {
    count: 0,
    teachingRatingSum: 0,
    learningRatingSum: 0,
    overallRatingSum: 0
  }
  const reviewsReceived = reviewStats.count || 0

  return {
    teaching: {
      peopleTaught,
      completedTeachingExchanges: countStatus(snapshot.exchanges, 'completed'),
      teachingSessionsCompleted: snapshot.sessions.length,
      resourcesContributed: snapshot.resources.length,
      reviewsReceived,
      averageTeachingRating: reviewsReceived
        ? Math.round((reviewStats.teachingRatingSum / reviewsReceived) * 10) / 10
        : 0
    }
  }
}

const getActivity = async (userId, query) => {
  const range = buildRange(query.from, query.to)
  const snapshot = await loadSnapshot(userId, { range })
  let events = eventsInRange(buildEvents(snapshot, userId), query.from, query.to)
  if (query.type) {
    events = events.filter((event) => event.type === query.type)
  }

  events.sort((a, b) => {
    const diff = new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    if (diff !== 0) return query.sort === 'oldest' ? diff : -diff
    return query.sort === 'oldest'
      ? a.id.localeCompare(b.id)
      : b.id.localeCompare(a.id)
  })

  const skip = (query.page - 1) * query.limit
  return {
    activities: events.slice(skip, skip + query.limit).map(toActivityDto),
    pagination: buildPagination(query.page, query.limit, events.length),
    availableTypes: ACTIVITY_EVENT_TYPES
  }
}

module.exports = {
  getOverview,
  getLearningProgress,
  getTeachingContributions,
  getActivity
}
