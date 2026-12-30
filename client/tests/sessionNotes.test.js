import assert from 'node:assert/strict'
import test from 'node:test'
import { createSessionNoteService } from '../src/services/sessionNote.service.js'
import { ApiError } from '../src/utils/errors.js'
import { workspaceAccess } from '../src/utils/learningWorkspace.js'
import {
  NOTE_LIMITS,
  SESSION_NOTE_WRITABLE_STATUSES,
  buildNotePayload,
  canModifyNote,
  canWriteSessionNotes,
  formatContentError,
  isNoteAuthor,
  sessionsForWorkspace,
  validateNoteForm
} from '../src/utils/learningWorkspaceContent.js'

const ME = '507f1f77bcf86cd799439011'
const PARTNER = '507f1f77bcf86cd799439012'
const STRANGER = '507f1f77bcf86cd799439013'
const WORKSPACE_ID = '507f1f77bcf86cd799439020'
const SESSION_ID = '507f1f77bcf86cd799439040'
const NOTE_ID = '507f1f77bcf86cd799439050'

function mockClient() {
  const calls = []
  const client = {}
  for (const method of ['get', 'post', 'patch', 'delete']) {
    client[method] = (url, config) => {
      calls.push({ method, url, config })
      return Promise.resolve({ note: { id: NOTE_ID } })
    }
  }
  return { client, calls }
}

function workspace(overrides = {}) {
  return {
    id: WORKSPACE_ID,
    exchangeRequest: { id: 'exchange-1', status: 'accepted' },
    participants: [{ id: ME }, { id: PARTNER }],
    ...overrides
  }
}

function session(overrides = {}) {
  return {
    id: SESSION_ID,
    exchangeRequest: { id: 'exchange-1' },
    participants: [{ id: ME }, { id: PARTNER }],
    status: 'confirmed',
    ...overrides
  }
}

function note(overrides = {}) {
  return {
    id: NOTE_ID,
    workspace: WORKSPACE_ID,
    session: SESSION_ID,
    author: { id: ME, name: 'Me' },
    content: 'Reviewed past tense verbs.',
    ...overrides
  }
}

test('session note service uses exact backend endpoints and whitelists request bodies', async () => {
  const { client, calls } = mockClient()
  const service = createSessionNoteService(client)

  await service.listForWorkspace(WORKSPACE_ID, { page: '2', limit: '10', sessionId: SESSION_ID, bogus: 'drop' })
  await service.listForSession(WORKSPACE_ID, SESSION_ID, { page: '3', limit: '10' })
  await service.getById(WORKSPACE_ID, SESSION_ID, NOTE_ID)
  await service.create(WORKSPACE_ID, SESSION_ID, { content: '  Takeaway  ', session: 'spoofed' })
  await service.update(WORKSPACE_ID, SESSION_ID, NOTE_ID, { content: ' Updated ', author: 'spoofed' })
  await service.remove(WORKSPACE_ID, SESSION_ID, NOTE_ID)

  assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [
    `get /learning-workspaces/${WORKSPACE_ID}/notes`,
    `get /learning-workspaces/${WORKSPACE_ID}/sessions/${SESSION_ID}/notes`,
    `get /learning-workspaces/${WORKSPACE_ID}/sessions/${SESSION_ID}/notes/${NOTE_ID}`,
    `post /learning-workspaces/${WORKSPACE_ID}/sessions/${SESSION_ID}/notes`,
    `patch /learning-workspaces/${WORKSPACE_ID}/sessions/${SESSION_ID}/notes/${NOTE_ID}`,
    `delete /learning-workspaces/${WORKSPACE_ID}/sessions/${SESSION_ID}/notes/${NOTE_ID}`
  ])

  assert.deepEqual(calls[0].config, {
    params: { page: 2, limit: 10, sessionId: SESSION_ID }
  })
  assert.deepEqual(calls[1].config, { params: { page: 3, limit: 10 } })
  assert.deepEqual(calls[3].config, { content: '  Takeaway  ' })
  assert.deepEqual(calls[4].config, { content: ' Updated ' })
})

test('session note service encodes identifiers and preserves ApiError statuses', async () => {
  const { client, calls } = mockClient()
  const service = createSessionNoteService(client)
  await service.getById('id/with space', 'sub/id', 'note/id')
  assert.equal(
    calls[0].url,
    '/learning-workspaces/id%2Fwith%20space/sessions/sub%2Fid/notes/note%2Fid'
  )

  const errors = [
    new ApiError('Authentication required', { status: 401 }),
    new ApiError('Only the note author can modify this note', { status: 403 }),
    new ApiError('Session note not found', { status: 404 }),
    new ApiError('Session notes are not available for declined sessions', { status: 409 })
  ]
  let index = 0
  const failing = {
    get: () => Promise.reject(errors[index++]),
    post: () => Promise.reject(errors[index++]),
    patch: () => Promise.reject(errors[index++]),
    delete: () => Promise.reject(errors[index++])
  }
  const failingService = createSessionNoteService(failing)

  for (const expected of errors) {
    await assert.rejects(
      () => failingService.getById(WORKSPACE_ID, SESSION_ID, NOTE_ID),
      (error) => {
        assert.equal(error.status, expected.status)
        assert.equal(error.message, expected.message)
        return true
      }
    )
  }
})

test('note validation, payloads and writable session statuses mirror backend rules', () => {
  assert.deepEqual(SESSION_NOTE_WRITABLE_STATUSES, [
    'pending',
    'confirmed',
    'reschedule_requested',
    'completed'
  ])
  assert.equal(NOTE_LIMITS.content.min, 1)
  assert.equal(NOTE_LIMITS.content.max, 5000)

  assert.deepEqual(validateNoteForm({ content: 'Reviewed vocabulary' }), {})
  assert.ok(validateNoteForm({ content: '   ' }).content)
  assert.ok(validateNoteForm({ content: 'x'.repeat(5001) }).content)
  assert.deepEqual(buildNotePayload({ content: '  Summary  ' }), { content: 'Summary' })
})

test('sessions are scoped to the workspace exchange and participant set', () => {
  const active = workspace()
  assert.deepEqual(
    sessionsForWorkspace(
      [
        session(),
        session({ id: 'other-exchange', exchangeRequest: { id: 'exchange-2' } }),
        session({ id: 'outsider', participants: [{ id: ME }, { id: STRANGER }] }),
        session({ id: 'legacy-exchange', exchangeRequest: 'exchange-1' })
      ],
      active
    ).map((item) => item.id),
    [SESSION_ID, 'legacy-exchange']
  )
  assert.deepEqual(sessionsForWorkspace([session()], null), [])
})

test('note ownership and status enforce author-only edits and read-only exchanges', () => {
  const active = workspace()
  const access = workspaceAccess(active, ME)
  const mine = note()
  const theirs = note({ author: { id: PARTNER, name: 'Partner' } })
  const activeSession = session()

  assert.equal(isNoteAuthor(mine, ME), true)
  assert.equal(isNoteAuthor(theirs, ME), false)
  assert.equal(isNoteAuthor(note({ author: PARTNER }), PARTNER), true)
  assert.equal(canWriteSessionNotes(activeSession, access), true)
  assert.equal(canModifyNote(mine, activeSession, ME, access), true)
  assert.equal(canModifyNote(theirs, activeSession, ME, access), false)
  assert.equal(canModifyNote(theirs, activeSession, PARTNER, workspaceAccess(active, PARTNER)), true)

  for (const status of ['declined', 'cancelled']) {
    assert.equal(canWriteSessionNotes(session({ status }), access), false)
    assert.equal(canModifyNote(mine, session({ status }), ME, access), false)
  }

  const readOnly = workspaceAccess({ ...active, exchangeRequest: { status: 'completed' } }, ME)
  assert.equal(canModifyNote(mine, session({ status: 'completed' }), ME, readOnly), false)
})

test('note error formatting covers 401, 403, 404, 409 and validation details', () => {
  const unauthorized = formatContentError(new ApiError('Invalid token', { status: 401 }))
  assert.equal(unauthorized.title, 'Sign in required')

  const forbidden = formatContentError(
    new ApiError('Only the note author can modify this note', { status: 403 })
  )
  assert.equal(forbidden.status, 403)
  assert.match(forbidden.message, /note author/)

  const notFound = formatContentError(new ApiError('Session note not found', { status: 404 }))
  assert.equal(notFound.status, 404)

  const unavailable = formatContentError(
    new ApiError('Session notes are not available for declined sessions', { status: 409 })
  )
  assert.equal(unavailable.status, 409)
  assert.equal(unavailable.title, 'Notes unavailable')
  assert.match(unavailable.message, /declined sessions/)

  const readOnly = formatContentError(
    new ApiError('Learning workspace is read-only for completed exchanges', { status: 409 })
  )
  assert.equal(readOnly.title, 'Read-only workspace')

  const validation = formatContentError(
    new ApiError('Invalid request data', {
      status: 400,
      details: [{ path: 'content', message: 'Note must be at least 1 character' }]
    })
  )
  assert.match(validation.message, /at least 1 character/)
})
