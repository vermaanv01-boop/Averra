const learningWorkspaceService = require('../services/learningWorkspace.service')
const asyncHandler = require('../utils/asyncHandler')
const { sendSuccess } = require('../utils/httpResponse')

const initialize = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.getForExchange(
    req.user.id,
    req.body.exchangeRequestId
  )
  sendSuccess(res, { workspace })
})

const getByExchange = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.getForExchange(
    req.user.id,
    req.params.exchangeRequestId
  )
  sendSuccess(res, { workspace })
})

const list = asyncHandler(async (req, res) => {
  const result = await learningWorkspaceService.listForUser(req.user.id, req.query)
  sendSuccess(res, result)
})

const getOne = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.getByIdForUser(req.user.id, req.params.id)
  sendSuccess(res, { workspace })
})

const update = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.updateWorkspace(
    req.user.id,
    req.params.id,
    req.body
  )
  sendSuccess(res, { workspace })
})

const createObjective = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.createObjective(
    req.user.id,
    req.params.id,
    req.body
  )
  sendSuccess(res, { workspace })
})

const updateObjective = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.updateObjective(
    req.user.id,
    req.params.id,
    req.params.objectiveId,
    req.body
  )
  sendSuccess(res, { workspace })
})

const deleteObjective = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.deleteObjective(
    req.user.id,
    req.params.id,
    req.params.objectiveId
  )
  sendSuccess(res, { workspace })
})

const createMilestone = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.createMilestone(
    req.user.id,
    req.params.id,
    req.body
  )
  sendSuccess(res, { workspace })
})

const updateMilestone = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.updateMilestone(
    req.user.id,
    req.params.id,
    req.params.milestoneId,
    req.body
  )
  sendSuccess(res, { workspace })
})

const deleteMilestone = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.deleteMilestone(
    req.user.id,
    req.params.id,
    req.params.milestoneId
  )
  sendSuccess(res, { workspace })
})

const reorderMilestones = asyncHandler(async (req, res) => {
  const workspace = await learningWorkspaceService.reorderMilestones(
    req.user.id,
    req.params.id,
    req.body.milestoneIds
  )
  sendSuccess(res, { workspace })
})

module.exports = {
  initialize,
  getByExchange,
  list,
  getOne,
  update,
  createObjective,
  updateObjective,
  deleteObjective,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  reorderMilestones
}
