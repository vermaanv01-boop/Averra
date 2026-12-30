import api from './api.js'

const RESOURCE_KEYS = ['title', 'description', 'type', 'url']
const LIST_KEYS = ['page', 'limit', 'type', 'q', 'sort']

function listParams(params = {}) {
  const clean = {}
  LIST_KEYS.forEach((key) => {
    const value = params[key]
    if (value === undefined || value === null || value === '') return
    clean[key] = key === 'page' || key === 'limit' ? Number(value) : value
  })
  return clean
}

function payload(values = {}, keys) {
  const clean = {}
  keys.forEach((key) => {
    if (values[key] !== undefined) clean[key] = values[key]
  })
  return clean
}

function workspacePath(id) {
  return `/learning-workspaces/${encodeURIComponent(id)}`
}

export function createLearningResourceService(client = api) {
  const resourcesPath = (workspaceId) => `${workspacePath(workspaceId)}/resources`

  return {
    list: (workspaceId, params = {}) =>
      client.get(resourcesPath(workspaceId), { params: listParams(params) }),
    getById: (workspaceId, resourceId) =>
      client.get(`${resourcesPath(workspaceId)}/${encodeURIComponent(resourceId)}`),
    create: (workspaceId, values) =>
      client.post(resourcesPath(workspaceId), payload(values, RESOURCE_KEYS)),
    update: (workspaceId, resourceId, values) =>
      client.patch(
        `${resourcesPath(workspaceId)}/${encodeURIComponent(resourceId)}`,
        payload(values, RESOURCE_KEYS)
      ),
    remove: (workspaceId, resourceId) =>
      client.delete(`${resourcesPath(workspaceId)}/${encodeURIComponent(resourceId)}`)
  }
}

export const learningResourceService = createLearningResourceService()
