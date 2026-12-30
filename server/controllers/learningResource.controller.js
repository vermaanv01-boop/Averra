const learningResourceService = require('../services/learningResource.service')
const asyncHandler = require('../utils/asyncHandler')
const { sendSuccess } = require('../utils/httpResponse')

const list = asyncHandler(async (req, res) => {
  const result = await learningResourceService.listResources(
    req.user.id,
    req.params.id,
    req.query
  )
  sendSuccess(res, result)
})

const getOne = asyncHandler(async (req, res) => {
  const resource = await learningResourceService.getResourceForUser(
    req.user.id,
    req.params.id,
    req.params.resourceId
  )
  sendSuccess(res, { resource })
})

const create = asyncHandler(async (req, res) => {
  const resource = await learningResourceService.createResource(
    req.user.id,
    req.params.id,
    req.body
  )
  sendSuccess(res, { resource }, 201)
})

const update = asyncHandler(async (req, res) => {
  const resource = await learningResourceService.updateResource(
    req.user.id,
    req.params.id,
    req.params.resourceId,
    req.body
  )
  sendSuccess(res, { resource })
})

const remove = asyncHandler(async (req, res) => {
  const result = await learningResourceService.deleteResource(
    req.user.id,
    req.params.id,
    req.params.resourceId
  )
  sendSuccess(res, result)
})

module.exports = { list, getOne, create, update, remove }
