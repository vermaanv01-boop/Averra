const LearningWorkspace = require('../models/LearningWorkspace')
const ExchangeRequest = require('../models/ExchangeRequest')
const AppError = require('../utils/AppError')
const { buildPagination } = require('../utils/pagination')
const {
  WORKSPACE_READABLE_EXCHANGE_STATUSES
} = require('../utils/constants')
const transaction = require('./transaction.service')

const idOf = (value) => {
  if (!value) return null
  return value._id ? value._id.toString() : value.toString()
}

const toUserSummary = (user) =>
  user && user.name
    ? {
        id: user._id.toString(),
        name: user.name,
        username: user.username,
        profileImage: user.profileImage
      }
    : null

const toSkillSummary = (skill) =>
  skill
    ? {
        id: skill._id.toString(),
        name: skill.name,
        category: skill.category,
        proficiency: skill.proficiency,
        type: skill.type
      }
    : null

const toRequestSummary = (request) =>
  request
    ? {
        id: request._id.toString(),
        status: request.status,
        sender: toUserSummary(request.sender),
        recipient: toUserSummary(request.recipient),
        offeredSkill: toSkillSummary(request.offeredSkill),
        requestedSkill: toSkillSummary(request.requestedSkill),
        respondedAt: request.respondedAt || null,
        completedAt: request.completedAt || null
      }
    : null

const percent = (completed, total) =>
  total === 0 ? 0 : Math.round((completed / total) * 100)

const buildProgress = (objectives, milestones) => {
  const objectiveCounts = {
    total: objectives.length,
    notStarted: 0,
    inProgress: 0,
    completed: 0
  }

  for (const objective of objectives) {
    if (objective.status === 'not_started') objectiveCounts.notStarted += 1
    else if (objective.status === 'in_progress') objectiveCounts.inProgress += 1
    else if (objective.status === 'completed') objectiveCounts.completed += 1
  }

  const milestoneCounts = {
    total: milestones.length,
    completed: milestones.filter((milestone) => milestone.completed).length
  }
  const totalItems = objectiveCounts.total + milestoneCounts.total
  const completedItems = objectiveCounts.completed + milestoneCounts.completed

  return {
    objectives: {
      ...objectiveCounts,
      percent: percent(objectiveCounts.completed, objectiveCounts.total)
    },
    milestones: {
      ...milestoneCounts,
      percent: percent(milestoneCounts.completed, milestoneCounts.total)
    },
    percent: percent(completedItems, totalItems)
  }
}

const toObjectiveDto = (objective) => ({
  id: objective._id.toString(),
  owner: toUserSummary(objective.owner) || idOf(objective.owner),
  title: objective.title,
  description: objective.description,
  targetDate: objective.targetDate || null,
  status: objective.status,
  completedAt: objective.completedAt || null,
  createdAt: objective.createdAt,
  updatedAt: objective.updatedAt
})

const toMilestoneDto = (milestone) => ({
  id: milestone._id.toString(),
  participant: toUserSummary(milestone.participant) || idOf(milestone.participant),
  title: milestone.title,
  description: milestone.description,
  targetDate: milestone.targetDate || null,
  completed: milestone.completed,
  completedAt: milestone.completedAt || null,
  order: milestone.order,
  createdAt: milestone.createdAt,
  updatedAt: milestone.updatedAt
})

const toWorkspaceDto = (workspace) => ({
  id: workspace._id.toString(),
  exchangeRequest: toRequestSummary(workspace.exchangeRequest),
  participants: (workspace.participants || []).map(toUserSummary).filter(Boolean),
  title: workspace.title,
  description: workspace.description,
  objectives: (workspace.objectives || []).map(toObjectiveDto),
  milestones: (workspace.milestones || [])
    .slice()
    .sort((a, b) => a.order - b.order)
    .map(toMilestoneDto),
  progress: buildProgress(workspace.objectives || [], workspace.milestones || []),
  createdAt: workspace.createdAt,
  updatedAt: workspace.updatedAt
})

const populateWorkspace = (query) =>
  query
    .populate('participants', 'name username profileImage')
    .populate('objectives.owner', 'name username profileImage')
    .populate('milestones.participant', 'name username profileImage')
    .populate({
      path: 'exchangeRequest',
      select: 'sender recipient offeredSkill requestedSkill status respondedAt completedAt',
      populate: [
        { path: 'sender', select: 'name username profileImage' },
        { path: 'recipient', select: 'name username profileImage' },
        { path: 'offeredSkill', select: 'name category proficiency type' },
        { path: 'requestedSkill', select: 'name category proficiency type' }
      ]
    })

const assertExchangeParticipants = (request, userId) => {
  const isParticipant =
    idOf(request.sender) === userId.toString() ||
    idOf(request.recipient) === userId.toString()

  if (!isParticipant) {
    throw new AppError('Exchange request not found', 404)
  }
}

const assertWorkspaceParticipant = (workspace, userId) => {
  const isParticipant = (workspace.participants || []).map(idOf).includes(userId.toString())

  if (!isParticipant) {
    throw new AppError('Learning workspace not found', 404)
  }
}

const assertReadableStatus = (status) => {
  if (!WORKSPACE_READABLE_EXCHANGE_STATUSES.includes(status)) {
    throw new AppError('Learning workspaces are available only for accepted exchanges', 409)
  }
}

const assertWritableStatus = (status) => {
  assertReadableStatus(status)
  if (status === 'completed') {
    throw new AppError('Learning workspace is read-only for completed exchanges', 409)
  }
}

const ensureWorkspaceForRequest = async (requestId, dbSession = null) => {
  const request = await transaction.withSession(ExchangeRequest.findById(requestId), dbSession)

  if (!request) {
    throw new AppError('Exchange request not found', 404)
  }

  if (request.status !== 'accepted') {
    throw new AppError('Learning workspaces are available only for accepted exchange requests', 409)
  }

  const participants = [idOf(request.sender), idOf(request.recipient)]

  try {
    const options = { upsert: true, new: true, setDefaultsOnInsert: true }
    if (dbSession) options.session = dbSession
    return await transaction.withSession(
      LearningWorkspace.findOneAndUpdate(
        { exchangeRequest: request._id },
        { $setOnInsert: { exchangeRequest: request._id, participants } },
        options
      ),
      dbSession
    )
  } catch (error) {
    if (error.code === 11000) {
      return transaction.withSession(
        LearningWorkspace.findOne({ exchangeRequest: request._id }),
        dbSession
      )
    }
    throw error
  }
}

const getAuthorizedWorkspace = async (userId, workspaceId, mode = 'read') => {
  const workspace = await populateWorkspace(LearningWorkspace.findById(workspaceId)).lean()

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)

  const status = workspace.exchangeRequest?.status
  if (mode === 'write') {
    assertWritableStatus(status)
  } else {
    assertReadableStatus(status)
  }

  return workspace
}

const getByIdForUser = async (userId, workspaceId) => {
  const workspace = await getAuthorizedWorkspace(userId, workspaceId)
  return toWorkspaceDto(workspace)
}

const getForExchange = async (userId, exchangeRequestId) => {
  const request = await ExchangeRequest.findById(exchangeRequestId).lean()

  if (!request) {
    throw new AppError('Exchange request not found', 404)
  }

  assertExchangeParticipants(request, userId)

  const existing = await LearningWorkspace.findOne({ exchangeRequest: request._id }).select('_id')
  if (existing) {
    return getByIdForUser(userId, existing._id)
  }

  await ensureWorkspaceForRequest(exchangeRequestId)
  const workspace = await LearningWorkspace.findOne({ exchangeRequest: request._id }).select('_id')
  return getByIdForUser(userId, workspace._id)
}

const createForExchange = async (userId, exchangeRequestId) => {
  const request = await ExchangeRequest.findById(exchangeRequestId).lean()

  if (!request) {
    throw new AppError('Exchange request not found', 404)
  }

  assertExchangeParticipants(request, userId)

  await ensureWorkspaceForRequest(exchangeRequestId)
  const workspace = await LearningWorkspace.findOne({ exchangeRequest: request._id }).select('_id')
  return getByIdForUser(userId, workspace._id)
}

const listForUser = async (userId, { page, limit }) => {
  const filter = { participants: userId }
  const [workspaces, total] = await Promise.all([
    populateWorkspace(LearningWorkspace.find(filter))
      .sort({ updatedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    LearningWorkspace.countDocuments(filter)
  ])

  return {
    workspaces: workspaces
      .filter((workspace) => WORKSPACE_READABLE_EXCHANGE_STATUSES.includes(workspace.exchangeRequest?.status))
      .map(toWorkspaceDto),
    pagination: buildPagination(page, limit, total)
  }
}

const loadMutableWorkspace = async (userId, workspaceId) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  return workspace
}

const updateWorkspace = async (userId, workspaceId, payload) => {
  const workspace = await loadMutableWorkspace(userId, workspaceId)

  if ('title' in payload) workspace.title = payload.title
  if ('description' in payload) workspace.description = payload.description
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

const findObjective = (workspace, objectiveId) => {
  const objective = workspace.objectives.id(objectiveId)
  if (!objective) {
    throw new AppError('Learning objective not found', 404)
  }
  return objective
}

const assertObjectiveOwner = (objective, userId) => {
  if (idOf(objective.owner) !== userId.toString()) {
    throw new AppError('Only the objective owner can modify this objective', 403)
  }
}

const createObjective = async (userId, workspaceId, payload) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  workspace.objectives.push({
    owner: userId,
    title: payload.title,
    description: payload.description,
    targetDate: payload.targetDate,
    status: payload.status,
    completedAt: payload.status === 'completed' ? new Date() : null
  })
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

const updateObjective = async (userId, workspaceId, objectiveId, payload) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  const objective = findObjective(workspace, objectiveId)
  assertObjectiveOwner(objective, userId)

  if ('title' in payload) objective.title = payload.title
  if ('description' in payload) objective.description = payload.description
  if ('targetDate' in payload) objective.targetDate = payload.targetDate
  if ('status' in payload) {
    objective.status = payload.status
    objective.completedAt = payload.status === 'completed' ? new Date() : null
  }
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

const deleteObjective = async (userId, workspaceId, objectiveId) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  const objective = findObjective(workspace, objectiveId)
  assertObjectiveOwner(objective, userId)

  workspace.objectives.pull(objective._id)
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

const assertMilestoneParticipant = (workspace, participantId) => {
  if (!workspace.participants.map(idOf).includes(participantId)) {
    throw new AppError('Milestone participant must be a workspace participant', 400)
  }
}

const findMilestone = (workspace, milestoneId) => {
  const milestone = workspace.milestones.id(milestoneId)
  if (!milestone) {
    throw new AppError('Learning milestone not found', 404)
  }
  return milestone
}

const normalizeMilestoneOrder = (workspace) => {
  workspace.milestones
    .slice()
    .sort((a, b) => a.order - b.order)
    .forEach((milestone, index) => {
      milestone.order = index
    })
}

const createMilestone = async (userId, workspaceId, payload) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  const participantId = payload.participantId || userId.toString()
  assertMilestoneParticipant(workspace, participantId)

  workspace.milestones.push({
    participant: participantId,
    title: payload.title,
    description: payload.description,
    targetDate: payload.targetDate,
    completed: payload.completed,
    completedAt: payload.completed ? new Date() : null,
    order: workspace.milestones.length
  })
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

const updateMilestone = async (userId, workspaceId, milestoneId, payload) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  const milestone = findMilestone(workspace, milestoneId)
  if (idOf(milestone.participant) !== userId.toString()) {
    throw new AppError('Only the assigned participant can modify this milestone', 403)
  }

  if ('participantId' in payload) {
    assertMilestoneParticipant(workspace, payload.participantId)
    milestone.participant = payload.participantId
  }
  if ('title' in payload) milestone.title = payload.title
  if ('description' in payload) milestone.description = payload.description
  if ('targetDate' in payload) milestone.targetDate = payload.targetDate
  if ('completed' in payload) {
    milestone.completed = payload.completed
    milestone.completedAt = payload.completed ? new Date() : null
  }
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

const deleteMilestone = async (userId, workspaceId, milestoneId) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  const milestone = findMilestone(workspace, milestoneId)
  if (idOf(milestone.participant) !== userId.toString()) {
    throw new AppError('Only the assigned participant can delete this milestone', 403)
  }

  workspace.milestones.pull(milestone._id)
  normalizeMilestoneOrder(workspace)
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

const reorderMilestones = async (userId, workspaceId, milestoneIds) => {
  const workspace = await LearningWorkspace.findById(workspaceId)

  if (!workspace) {
    throw new AppError('Learning workspace not found', 404)
  }

  assertWorkspaceParticipant(workspace, userId)
  const exchange = await ExchangeRequest.findById(workspace.exchangeRequest).select('status').lean()
  assertWritableStatus(exchange?.status)

  const existingIds = workspace.milestones.map(idOf)
  const uniqueIds = new Set(milestoneIds)

  if (
    milestoneIds.length !== existingIds.length ||
    uniqueIds.size !== milestoneIds.length ||
    milestoneIds.some((id) => !existingIds.includes(id))
  ) {
    throw new AppError('milestoneIds must list every milestone exactly once', 400)
  }

  const byId = new Map(workspace.milestones.map((milestone) => [idOf(milestone), milestone]))
  milestoneIds.forEach((id, index) => {
    byId.get(id).order = index
  })
  await workspace.save()

  return getByIdForUser(userId, workspaceId)
}

module.exports = {
  ensureWorkspaceForRequest,
  createForExchange,
  getForExchange,
  getByIdForUser,
  listForUser,
  updateWorkspace,
  createObjective,
  updateObjective,
  deleteObjective,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  reorderMilestones
}
