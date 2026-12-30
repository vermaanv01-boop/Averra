const analyticsService = require('../services/analytics.service')
const asyncHandler = require('../utils/asyncHandler')
const { sendSuccess } = require('../utils/httpResponse')

const overview = asyncHandler(async (req, res) => {
  sendSuccess(res, await analyticsService.getOverview(req.user.id))
})

const learningProgress = asyncHandler(async (req, res) => {
  sendSuccess(res, await analyticsService.getLearningProgress(req.user.id, req.query))
})

const teachingContributions = asyncHandler(async (req, res) => {
  sendSuccess(res, await analyticsService.getTeachingContributions(req.user.id))
})

const activity = asyncHandler(async (req, res) => {
  sendSuccess(res, await analyticsService.getActivity(req.user.id, req.query))
})

module.exports = {
  overview,
  learningProgress,
  teachingContributions,
  activity
}
