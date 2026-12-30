import api from './api.js'

const LIST_KEYS = ['page', 'limit']
const DETAILS_KEYS = ['title', 'description']
const OBJECTIVE_KEYS = ['title', 'description', 'targetDate', 'status']
const MILESTONE_KEYS = ['title', 'description', 'targetDate', 'participantId', 'completed']

function listParams(params = {}) {
  const clean = {}
  LIST_KEYS.forEach((key) => {
    const value = params[key]
    if (value === undefined || value === null || value === '') return
    clean[key] = Number(value)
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

export function createLearningWorkspaceService(client = api) {
  return {
    list: (params = {}) => client.get('/learning-workspaces', { params: listParams(params) }),
    initialize: (exchangeRequestId) =>
      client.post('/learning-workspaces', { exchangeRequestId }),
    getByExchange: (exchangeRequestId) =>
      client.get(`/learning-workspaces/exchange/${encodeURIComponent(exchangeRequestId)}`),
    getById: (id) => client.get(workspacePath(id)),
    update: (id, values) => client.patch(workspacePath(id), payload(values, DETAILS_KEYS)),
    createObjective: (id, values) =>
      client.post(`${workspacePath(id)}/objectives`, payload(values, OBJECTIVE_KEYS)),
    updateObjective: (id, objectiveId, values) =>
      client.patch(
        `${workspacePath(id)}/objectives/${encodeURIComponent(objectiveId)}`,
        payload(values, OBJECTIVE_KEYS)
      ),
    deleteObjective: (id, objectiveId) =>
      client.delete(`${workspacePath(id)}/objectives/${encodeURIComponent(objectiveId)}`),
    createMilestone: (id, values) =>
      client.post(`${workspacePath(id)}/milestones`, payload(values, MILESTONE_KEYS)),
    updateMilestone: (id, milestoneId, values) =>
      client.patch(
        `${workspacePath(id)}/milestones/${encodeURIComponent(milestoneId)}`,
        payload(values, MILESTONE_KEYS)
      ),
    deleteMilestone: (id, milestoneId) =>
      client.delete(`${workspacePath(id)}/milestones/${encodeURIComponent(milestoneId)}`),
    reorderMilestones: (id, milestoneIds) =>
      client.patch(`${workspacePath(id)}/milestones/reorder`, { milestoneIds })
  }
}

export const learningWorkspaceService = createLearningWorkspaceService()
