import api from './api.js'

const NOTE_KEYS = ['content']
const LIST_KEYS = ['page', 'limit', 'sessionId']

function listParams(params = {}, includeSessionId = true) {
  const clean = {}
  LIST_KEYS.forEach((key) => {
    if (key === 'sessionId' && !includeSessionId) return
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

function notesPath(workspaceId, sessionId) {
  const base = `/learning-workspaces/${encodeURIComponent(workspaceId)}`
  return sessionId ? `${base}/sessions/${encodeURIComponent(sessionId)}/notes` : `${base}/notes`
}

export function createSessionNoteService(client = api) {
  return {
    listForWorkspace: (workspaceId, params = {}) =>
      client.get(notesPath(workspaceId), { params: listParams(params, true) }),
    listForSession: (workspaceId, sessionId, params = {}) =>
      client.get(notesPath(workspaceId, sessionId), { params: listParams(params, false) }),
    getById: (workspaceId, sessionId, noteId) =>
      client.get(`${notesPath(workspaceId, sessionId)}/${encodeURIComponent(noteId)}`),
    create: (workspaceId, sessionId, values) =>
      client.post(notesPath(workspaceId, sessionId), payload(values, NOTE_KEYS)),
    update: (workspaceId, sessionId, noteId, values) =>
      client.patch(
        `${notesPath(workspaceId, sessionId)}/${encodeURIComponent(noteId)}`,
        payload(values, NOTE_KEYS)
      ),
    remove: (workspaceId, sessionId, noteId) =>
      client.delete(`${notesPath(workspaceId, sessionId)}/${encodeURIComponent(noteId)}`)
  }
}

export const sessionNoteService = createSessionNoteService()
