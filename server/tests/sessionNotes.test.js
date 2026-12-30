const assert = require('node:assert/strict')
const { before, after, beforeEach, describe, it } = require('node:test')
const request = require('supertest')
const mongoose = require('mongoose')
const { MongoMemoryServer } = require('mongodb-memory-server')

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'test-only-secret'
process.env.RATE_LIMIT_MAX = '10000'
process.env.AUTH_RATE_LIMIT_MAX = '1000'
process.env.BCRYPT_SALT_ROUNDS = '4'

let mongoServer
let app
let User
let Skill
let ExchangeRequest
let LearningWorkspace
let Conversation
let Session
let SessionNote

const auth = (token) => ({ Authorization: `Bearer ${token}` })
let userSequence = 0
let sessionSequence = 0

const registerUser = async (suffix) => {
  const unique = `${suffix}${++userSequence}`
  const response = await request(app).post('/api/auth/register').send({
    name: `Test User ${unique}`,
    username: `user${unique}`,
    email: `user${unique}@example.test`,
    password: 'Password1'
  })
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body.data
}

const createSkill = async (token, payload) => {
  const response = await request(app).post('/api/skills').set(auth(token)).send(payload)
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body.data.skill
}

const setupExchange = async (status = 'accepted') => {
  const sender = await registerUser('sender')
  const recipient = await registerUser('recipient')
  const outsider = await registerUser('outsider')

  const offered = await createSkill(sender.token, {
    name: 'JavaScript',
    category: 'technology',
    type: 'teach',
    proficiency: 'advanced'
  })
  const requested = await createSkill(recipient.token, {
    name: 'Italian',
    category: 'languages',
    type: 'teach',
    proficiency: 'expert'
  })

  const created = await request(app)
    .post('/api/exchange-requests')
    .set(auth(sender.token))
    .send({
      recipientId: recipient.user.id,
      offeredSkillId: offered.id,
      requestedSkillId: requested.id
    })
  assert.equal(created.status, 201, JSON.stringify(created.body))
  const exchange = created.body.data.request

  if (status !== 'pending') {
    const action = status === 'rejected' ? 'reject' : 'accept'
    const response = await request(app)
      .patch(`/api/exchange-requests/${exchange.id}/${action}`)
      .set(auth(recipient.token))
      .send({})
    assert.equal(response.status, 200, JSON.stringify(response.body))
  }

  return { sender, recipient, outsider, exchange }
}

const acceptedWorkspace = async () => {
  const context = await setupExchange('accepted')
  const response = await request(app)
    .get(`/api/learning-workspaces/exchange/${context.exchange.id}`)
    .set(auth(context.sender.token))
  assert.equal(response.status, 200, JSON.stringify(response.body))
  return { ...context, workspace: response.body.data.workspace }
}

const createSession = async (context, overrides = {}) => {
  const response = await request(app)
    .post('/api/sessions')
    .set(auth(context.sender.token))
    .send({
      exchangeRequestId: context.exchange.id,
      title: `Learning session ${++sessionSequence}`,
      scheduledDate: '2030-01-15',
      startTime: '14:00',
      duration: 60,
      timezone: 'UTC',
      meetingMethod: 'in-person',
      location: 'Library',
      ...overrides
    })
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body.data.session
}

const notesUrl = (workspaceId, sessionId, noteId) =>
  `/api/learning-workspaces/${workspaceId}/sessions/${sessionId}/notes${noteId ? `/${noteId}` : ''}`

before(async () => {
  mongoServer = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongoServer.getUri()

  app = require('../app')
  User = require('../models/User')
  Skill = require('../models/Skill')
  ExchangeRequest = require('../models/ExchangeRequest')
  LearningWorkspace = require('../models/LearningWorkspace')
  Conversation = require('../models/Conversation')
  Session = require('../models/Session')
  SessionNote = require('../models/SessionNote')

  await mongoose.connect(mongoServer.getUri())
  await Promise.all([
    User.init(),
    Skill.init(),
    ExchangeRequest.init(),
    LearningWorkspace.init(),
    Conversation.init(),
    Session.init(),
    SessionNote.init()
  ])
})

after(async () => {
  await mongoose.disconnect()
  await mongoServer.stop()
})

beforeEach(async () => {
  await Promise.all([
    User.deleteMany({}),
    Skill.deleteMany({}),
    ExchangeRequest.deleteMany({}),
    LearningWorkspace.deleteMany({}),
    Conversation.deleteMany({}),
    Session.deleteMany({}),
    SessionNote.deleteMany({})
  ])
})

describe('Learning workspace session notes', () => {
  it('lets both participants create and read notes while restricting edits to the author', async () => {
    const context = await acceptedWorkspace()
    const session = await createSession(context)
    const { workspace, sender, recipient, outsider } = context

    const created = await request(app)
      .post(notesUrl(workspace.id, session.id))
      .set(auth(sender.token))
      .send({ content: 'Reviewed closures and scope.' })
    assert.equal(created.status, 201, JSON.stringify(created.body))
    const note = created.body.data.note
    assert.equal(note.content, 'Reviewed closures and scope.')
    assert.equal(note.author.id, sender.user.id)
    assert.equal(note.workspace, workspace.id)
    assert.equal(note.session, session.id)

    const second = await request(app)
      .post(notesUrl(workspace.id, session.id))
      .set(auth(recipient.token))
      .send({ content: 'Practiced Italian verbs.' })
    assert.equal(second.status, 201, JSON.stringify(second.body))

    const list = await request(app)
      .get(notesUrl(workspace.id, session.id))
      .set(auth(recipient.token))
    assert.equal(list.status, 200, JSON.stringify(list.body))
    assert.equal(list.body.data.notes.length, 2)
    assert.equal(list.body.data.notes[0].id, note.id)
    assert.equal(list.body.data.notes[1].id, second.body.data.note.id)

    const workspaceList = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}/notes?sessionId=${session.id}`)
      .set(auth(sender.token))
    assert.equal(workspaceList.status, 200, JSON.stringify(workspaceList.body))
    assert.equal(workspaceList.body.data.notes.length, 2)

    const single = await request(app)
      .get(notesUrl(workspace.id, session.id, note.id))
      .set(auth(recipient.token))
    assert.equal(single.status, 200, JSON.stringify(single.body))
    assert.equal(single.body.data.note.id, note.id)

    const forbiddenEdit = await request(app)
      .patch(notesUrl(workspace.id, session.id, note.id))
      .set(auth(recipient.token))
      .send({ content: 'Edited by someone else' })
    assert.equal(forbiddenEdit.status, 403)

    const forbiddenDelete = await request(app)
      .delete(notesUrl(workspace.id, session.id, note.id))
      .set(auth(recipient.token))
    assert.equal(forbiddenDelete.status, 403)

    const updated = await request(app)
      .patch(notesUrl(workspace.id, session.id, note.id))
      .set(auth(sender.token))
      .send({ content: 'Reviewed closures, scope, and promises.' })
    assert.equal(updated.status, 200, JSON.stringify(updated.body))
    assert.equal(updated.body.data.note.content, 'Reviewed closures, scope, and promises.')

    const deleted = await request(app)
      .delete(notesUrl(workspace.id, session.id, note.id))
      .set(auth(sender.token))
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body))
    assert.equal(deleted.body.data.deleted, true)

    const afterDelete = await request(app)
      .get(notesUrl(workspace.id, session.id, note.id))
      .set(auth(sender.token))
    assert.equal(afterDelete.status, 404)

    const outsiderList = await request(app)
      .get(notesUrl(workspace.id, session.id))
      .set(auth(outsider.token))
    assert.equal(outsiderList.status, 404)
  })

  it('validates note content, identifiers, and strict bodies', async () => {
    const context = await acceptedWorkspace()
    const session = await createSession(context)
    const { workspace, sender } = context
    const base = notesUrl(workspace.id, session.id)

    const invalid = [
      { content: '' },
      { content: '   ' },
      { content: 'x'.repeat(5001) },
      { content: 'Valid', extra: 'nope' }
    ]
    for (const payload of invalid) {
      const response = await request(app).post(base).set(auth(sender.token)).send(payload)
      assert.equal(response.status, 400, JSON.stringify(response.body))
      assert.equal(response.body.success, false)
    }

    const created = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ content: 'First note' })
    assert.equal(created.status, 201, JSON.stringify(created.body))
    const noteId = created.body.data.note.id

    const emptyUpdate = await request(app)
      .patch(notesUrl(workspace.id, session.id, noteId))
      .set(auth(sender.token))
      .send({})
    assert.equal(emptyUpdate.status, 400)

    const unknownNote = await request(app)
      .get(notesUrl(workspace.id, session.id, new mongoose.Types.ObjectId()))
      .set(auth(sender.token))
    assert.equal(unknownNote.status, 404)

    const unknownSession = await request(app)
      .get(notesUrl(workspace.id, new mongoose.Types.ObjectId()))
      .set(auth(sender.token))
    assert.equal(unknownSession.status, 404)

    const badId = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}/sessions/not-an-id/notes`)
      .set(auth(sender.token))
    assert.equal(badId.status, 400)
  })

  it('rejects notes for unrelated sessions and scopes notes by session', async () => {
    const first = await acceptedWorkspace()
    const second = await acceptedWorkspace()
    const sessionA = await createSession(first)
    const sessionB = await createSession(second)

    const created = await request(app)
      .post(notesUrl(first.workspace.id, sessionA.id))
      .set(auth(first.sender.token))
      .send({ content: 'Session A note' })
    assert.equal(created.status, 201, JSON.stringify(created.body))
    const noteId = created.body.data.note.id

    const wrongWorkspaceSession = await request(app)
      .post(notesUrl(first.workspace.id, sessionB.id))
      .set(auth(first.sender.token))
      .send({ content: 'Should fail' })
    assert.equal(wrongWorkspaceSession.status, 400, JSON.stringify(wrongWorkspaceSession.body))

    const unrelatedSessionNote = await request(app)
      .get(notesUrl(first.workspace.id, sessionB.id, noteId))
      .set(auth(first.sender.token))
    assert.equal(unrelatedSessionNote.status, 400)

    const mismatchedFilter = await request(app)
      .get(`/api/learning-workspaces/${first.workspace.id}/notes?sessionId=${sessionB.id}`)
      .set(auth(first.sender.token))
    assert.equal(mismatchedFilter.status, 400)

    const cancelA = await request(app)
      .patch(`/api/sessions/${sessionA.id}/cancel`)
      .set(auth(first.sender.token))
      .send({ reason: 'Rescheduling' })
    assert.equal(cancelA.status, 200, JSON.stringify(cancelA.body))

    const sessionC = await createSession(first)
    const noteFromOtherSession = await request(app)
      .get(notesUrl(first.workspace.id, sessionC.id, noteId))
      .set(auth(first.sender.token))
    assert.equal(noteFromOtherSession.status, 404)

    const outsiderCreate = await request(app)
      .post(notesUrl(second.workspace.id, sessionB.id))
      .set(auth(first.outsider.token))
      .send({ content: 'Should fail' })
    assert.equal(outsiderCreate.status, 404)
  })

  it('respects declined, cancelled, and completed session states', async () => {
    const declined = await acceptedWorkspace()
    const declinedSession = await createSession(declined)
    const declinedNote = await request(app)
      .post(notesUrl(declined.workspace.id, declinedSession.id))
      .set(auth(declined.sender.token))
      .send({ content: 'Before decline' })
    assert.equal(declinedNote.status, 201, JSON.stringify(declinedNote.body))

    const decline = await request(app)
      .patch(`/api/sessions/${declinedSession.id}/decline`)
      .set(auth(declined.recipient.token))
      .send({})
    assert.equal(decline.status, 200, JSON.stringify(decline.body))

    const readDeclined = await request(app)
      .get(notesUrl(declined.workspace.id, declinedSession.id))
      .set(auth(declined.sender.token))
    assert.equal(readDeclined.status, 200)
    assert.equal(readDeclined.body.data.notes.length, 1)

    const writeDeclined = await request(app)
      .post(notesUrl(declined.workspace.id, declinedSession.id))
      .set(auth(declined.sender.token))
      .send({ content: 'After decline' })
    assert.equal(writeDeclined.status, 409)

    const cancelled = await acceptedWorkspace()
    const cancelledSession = await createSession(cancelled)
    const confirm = await request(app)
      .patch(`/api/sessions/${cancelledSession.id}/accept`)
      .set(auth(cancelled.recipient.token))
      .send({})
    assert.equal(confirm.status, 200, JSON.stringify(confirm.body))

    const cancelledNote = await request(app)
      .post(notesUrl(cancelled.workspace.id, cancelledSession.id))
      .set(auth(cancelled.sender.token))
      .send({ content: 'Before cancellation' })
    assert.equal(cancelledNote.status, 201, JSON.stringify(cancelledNote.body))

    const cancel = await request(app)
      .patch(`/api/sessions/${cancelledSession.id}/cancel`)
      .set(auth(cancelled.sender.token))
      .send({ reason: 'Schedule conflict' })
    assert.equal(cancel.status, 200, JSON.stringify(cancel.body))

    const readCancelled = await request(app)
      .get(notesUrl(cancelled.workspace.id, cancelledSession.id, cancelledNote.body.data.note.id))
      .set(auth(cancelled.recipient.token))
    assert.equal(readCancelled.status, 200)

    const editCancelled = await request(app)
      .patch(notesUrl(cancelled.workspace.id, cancelledSession.id, cancelledNote.body.data.note.id))
      .set(auth(cancelled.sender.token))
      .send({ content: 'After cancellation' })
    assert.equal(editCancelled.status, 409)

    const completed = await acceptedWorkspace()
    const completedSession = await createSession(completed)
    const accept = await request(app)
      .patch(`/api/sessions/${completedSession.id}/accept`)
      .set(auth(completed.recipient.token))
      .send({})
    assert.equal(accept.status, 200, JSON.stringify(accept.body))

    const sessionComplete = await request(app)
      .patch(`/api/sessions/${completedSession.id}/complete`)
      .set(auth(completed.sender.token))
      .send({})
    assert.equal(sessionComplete.status, 200, JSON.stringify(sessionComplete.body))

    const completedNote = await request(app)
      .post(notesUrl(completed.workspace.id, completedSession.id))
      .set(auth(completed.sender.token))
      .send({ content: 'Takeaways from completed session' })
    assert.equal(completedNote.status, 201, JSON.stringify(completedNote.body))

    const exchangeComplete = await request(app)
      .patch(`/api/exchange-requests/${completed.exchange.id}/complete`)
      .set(auth(completed.sender.token))
      .send({})
    assert.equal(exchangeComplete.status, 200, JSON.stringify(exchangeComplete.body))

    const readCompleted = await request(app)
      .get(notesUrl(completed.workspace.id, completedSession.id))
      .set(auth(completed.recipient.token))
    assert.equal(readCompleted.status, 200)
    assert.equal(readCompleted.body.data.notes.length, 1)

    const writeCompleted = await request(app)
      .post(notesUrl(completed.workspace.id, completedSession.id))
      .set(auth(completed.sender.token))
      .send({ content: 'After exchange completed' })
    assert.equal(writeCompleted.status, 409)
  })

  it('paginates notes chronologically', async () => {
    const context = await acceptedWorkspace()
    const session = await createSession(context)
    const { workspace, sender } = context

    for (const content of ['Note one', 'Note two', 'Note three']) {
      const response = await request(app)
        .post(notesUrl(workspace.id, session.id))
        .set(auth(sender.token))
        .send({ content })
      assert.equal(response.status, 201, JSON.stringify(response.body))
    }

    const firstPage = await request(app)
      .get(notesUrl(workspace.id, session.id) + '?limit=2&page=1')
      .set(auth(sender.token))
    assert.equal(firstPage.status, 200)
    assert.equal(firstPage.body.data.notes.length, 2)
    assert.equal(firstPage.body.data.notes[0].content, 'Note one')
    assert.equal(firstPage.body.data.pagination.total, 3)
    assert.equal(firstPage.body.data.pagination.hasNext, true)

    const secondPage = await request(app)
      .get(notesUrl(workspace.id, session.id) + '?limit=2&page=2')
      .set(auth(sender.token))
    assert.equal(secondPage.status, 200)
    assert.equal(secondPage.body.data.notes.length, 1)
    assert.equal(secondPage.body.data.notes[0].content, 'Note three')
    assert.equal(secondPage.body.data.pagination.hasNext, false)
  })
})
