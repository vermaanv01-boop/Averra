const LearningResource = require('../models/LearningResource')
const AppError = require('../utils/AppError')
const { buildPagination } = require('../utils/pagination')
const { assertValidResourceUrl } = require('../utils/url')
const {
  idOf,
  toUserSummary,
  getAuthorizedWorkspace,
  loadMutableWorkspace
} = require('./learningWorkspace.service')

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

const toResourceDto = (resource) => ({
  id: resource._id.toString(),
  workspace: idOf(resource.workspace),
  author: toUserSummary(resource.author) || idOf(resource.author),
  title: resource.title,
  description: resource.description,
  type: resource.type,
  url: resource.url || '',
  createdAt: resource.createdAt,
  updatedAt: resource.updatedAt
})

const findResource = async (workspace, resourceId) => {
  const resource = await LearningResource.findOne({
    _id: resourceId,
    workspace: workspace._id
  })

  if (!resource) {
    throw new AppError('Learning resource not found', 404)
  }

  return resource
}

const assertAuthor = (resource, userId) => {
  if (idOf(resource.author) !== userId.toString()) {
    throw new AppError('Only the resource creator can modify this resource', 403)
  }
}

const getResourceDtoById = async (resourceId) => {
  const resource = await LearningResource.findById(resourceId)
    .populate('author', 'name username profileImage')
    .lean()

  return toResourceDto(resource)
}

const listResources = async (userId, workspaceId, query) => {
  const workspace = await getAuthorizedWorkspace(userId, workspaceId, 'read')
  const filter = { workspace: workspace._id }

  if (query.type) filter.type = query.type
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i')
    filter.$or = [{ title: pattern }, { description: pattern }]
  }

  const sort =
    query.sort === 'oldest'
      ? { createdAt: 1, _id: 1 }
      : query.sort === 'title'
        ? { title: 1, _id: 1 }
        : { createdAt: -1, _id: -1 }

  const [resources, total] = await Promise.all([
    LearningResource.find(filter)
      .populate('author', 'name username profileImage')
      .sort(sort)
      .skip((query.page - 1) * query.limit)
      .limit(query.limit)
      .lean(),
    LearningResource.countDocuments(filter)
  ])

  return {
    resources: resources.map(toResourceDto),
    pagination: buildPagination(query.page, query.limit, total)
  }
}

const getResourceForUser = async (userId, workspaceId, resourceId) => {
  await getAuthorizedWorkspace(userId, workspaceId, 'read')
  const resource = await LearningResource.findOne({
    _id: resourceId,
    workspace: workspaceId
  })
    .populate('author', 'name username profileImage')
    .lean()

  if (!resource) {
    throw new AppError('Learning resource not found', 404)
  }

  return toResourceDto(resource)
}

const createResource = async (userId, workspaceId, payload) => {
  const workspace = await loadMutableWorkspace(userId, workspaceId)
  assertValidResourceUrl(payload.type, payload.url)

  const resource = await LearningResource.create({
    workspace: workspace._id,
    author: userId,
    title: payload.title,
    description: payload.description,
    type: payload.type,
    url: payload.url
  })

  return getResourceDtoById(resource._id)
}

const updateResource = async (userId, workspaceId, resourceId, payload) => {
  const workspace = await loadMutableWorkspace(userId, workspaceId)
  const resource = await findResource(workspace, resourceId)
  assertAuthor(resource, userId)

  if ('title' in payload) resource.title = payload.title
  if ('description' in payload) resource.description = payload.description
  if ('type' in payload) resource.type = payload.type
  if ('url' in payload) resource.url = payload.url

  assertValidResourceUrl(resource.type, resource.url)
  await resource.save()

  return getResourceDtoById(resource._id)
}

const deleteResource = async (userId, workspaceId, resourceId) => {
  const workspace = await loadMutableWorkspace(userId, workspaceId)
  const resource = await findResource(workspace, resourceId)
  assertAuthor(resource, userId)

  await resource.deleteOne()
  return { deleted: true, id: resourceId }
}

module.exports = {
  listResources,
  getResourceForUser,
  createResource,
  updateResource,
  deleteResource
}
