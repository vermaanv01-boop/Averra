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

const auth = (token) => ({ Authorization: `Bearer ${token}` })
let userSequence = 0

const registerUser = async (suffix) => {
  const unique = `${suffix}${++userSequence}`
  const payload = {
    name: `Test User ${unique}`,
    username: `user${unique}`,
    email: `user${unique}@example.test`,
    password: 'Password1'
  }
  const response = await request(app).post('/api/auth/register').send(payload)
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body.data
}

const createSkill = async (token, payload) => {
  const response = await request(app).post('/api/skills').set(auth(token)).send(payload)
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body.data.skill
}

const createRequest = async (sender, recipient, offered, requested) => {
  const response = await request(app)
    .post('/api/exchange-requests')
    .set(auth(sender.token))
    .send({
      recipientId: recipient.user.id,
      offeredSkillId: offered.id,
      requestedSkillId: requested.id
    })
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body.data.request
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

  const exchange = await createRequest(sender, recipient, offered, requested)

  if (status === 'cancelled') {
    const cancelled = await request(app)
      .patch(`/api/exchange-requests/${exchange.id}/cancel`)
      .set(auth(sender.token))
      .send({})
    assert.equal(cancelled.status, 200, JSON.stringify(cancelled.body))
  } else if (status !== 'pending') {
    const action = status === 'rejected' ? 'reject' : 'accept'
    const response = await request(app)
      .patch(`/api/exchange-requests/${exchange.id}/${action}`)
      .set(auth(recipient.token))
      .send({})
    assert.equal(response.status, 200, JSON.stringify(response.body))

    if (status === 'completed') {
      const completed = await request(app)
        .patch(`/api/exchange-requests/${exchange.id}/complete`)
        .set(auth(sender.token))
        .send({})
      assert.equal(completed.status, 200, JSON.stringify(completed.body))
    }
  }

  return { sender, recipient, outsider, exchange }
}

const acceptedExchange = async () => {
  const context = await setupExchange('accepted')
  const response = await request(app)
    .get(`/api/learning-workspaces/exchange/${context.exchange.id}`)
    .set(auth(context.sender.token))
  assert.equal(response.status, 200, JSON.stringify(response.body))
  return { ...context, workspace: response.body.data.workspace }
}

before(async () => {
  mongoServer = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongoServer.getUri()

  app = require('../app')
  User = require('../models/User')
  Skill = require('../models/Skill')
  ExchangeRequest = require('../models/ExchangeRequest')
  LearningWorkspace = require('../models/LearningWorkspace')
  Conversation = require('../models/Conversation')

  await mongoose.connect(mongoServer.getUri())
  await Promise.all([
    User.init(),
    Skill.init(),
    ExchangeRequest.init(),
    LearningWorkspace.init(),
    Conversation.init()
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
    Conversation.deleteMany({})
  ])
})

describe('Learning workspace creation and retrieval', () => {
  it('automatically initialises one workspace when an exchange is accepted', async () => {
    const { sender, recipient, exchange } = await setupExchange('accepted')

    const stored = await LearningWorkspace.find({ exchangeRequest: exchange.id })
    assert.equal(stored.length, 1)
    assert.deepEqual(
      stored[0].participants.map((id) => id.toString()).sort(),
      [sender.user.id, recipient.user.id].sort()
    )

    const byExchange = await request(app)
      .get(`/api/learning-workspaces/exchange/${exchange.id}`)
      .set(auth(recipient.token))
    assert.equal(byExchange.status, 200, JSON.stringify(byExchange.body))
    const workspace = byExchange.body.data.workspace
    assert.equal(workspace.exchangeRequest.id, exchange.id)
    assert.equal(workspace.exchangeRequest.status, 'accepted')
    assert.deepEqual(workspace.participants.map((p) => p.id).sort(), [sender.user.id, recipient.user.id].sort())
    assert.deepEqual(workspace.objectives, [])
    assert.deepEqual(workspace.milestones, [])
    assert.deepEqual(workspace.progress, {
      objectives: { total: 0, notStarted: 0, inProgress: 0, completed: 0, percent: 0 },
      milestones: { total: 0, completed: 0, percent: 0 },
      percent: 0
    })

    const byId = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}`)
      .set(auth(sender.token))
    assert.equal(byId.status, 200)
    assert.equal(byId.body.data.workspace.id, workspace.id)

    const listed = await request(app).get('/api/learning-workspaces').set(auth(sender.token))
    assert.equal(listed.status, 200)
    assert.equal(listed.body.data.workspaces.length, 1)
    assert.equal(listed.body.data.pagination.total, 1)
  })

  it('idempotently initialises a workspace and prevents duplicates', async () => {
    const { sender, exchange } = await acceptedExchange()

    const first = await request(app)
      .post('/api/learning-workspaces')
      .set(auth(sender.token))
      .send({ exchangeRequestId: exchange.id })
    assert.equal(first.status, 200)

    const second = await request(app)
      .post('/api/learning-workspaces')
      .set(auth(sender.token))
      .send({ exchangeRequestId: exchange.id })
    assert.equal(second.status, 200)
    assert.equal(second.body.data.workspace.id, first.body.data.workspace.id)
    assert.equal(await LearningWorkspace.countDocuments({ exchangeRequest: exchange.id }), 1)

    await assert.rejects(
      LearningWorkspace.create({
        exchangeRequest: new mongoose.Types.ObjectId(exchange.id),
        participants: [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()]
      }),
      (error) => error.code === 11000
    )
  })

  it('updates workspace title and description and validates input', async () => {
    const { sender, workspace } = await acceptedExchange()

    const updated = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}`)
      .set(auth(sender.token))
      .send({ title: 'React and Italian Plan', description: 'Weekly practice goals' })
    assert.equal(updated.status, 200, JSON.stringify(updated.body))
    assert.equal(updated.body.data.workspace.title, 'React and Italian Plan')
    assert.equal(updated.body.data.workspace.description, 'Weekly practice goals')

    const empty = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}`)
      .set(auth(sender.token))
      .send({})
    assert.equal(empty.status, 400)

    const invalid = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}`)
      .set(auth(sender.token))
      .send({ title: 'A', unknownField: true })
    assert.equal(invalid.status, 400)

    const missing = await request(app)
      .get(`/api/learning-workspaces/${new mongoose.Types.ObjectId()}`)
      .set(auth(sender.token))
    assert.equal(missing.status, 404)

    const malformed = await request(app)
      .get('/api/learning-workspaces/not-an-id')
      .set(auth(sender.token))
    assert.equal(malformed.status, 400)
  })
})

describe('Learning workspace authorization', () => {
  it('blocks unauthenticated requests and unrelated users', async () => {
    const { sender, outsider, exchange, workspace } = await acceptedExchange()
    const objectiveId = new mongoose.Types.ObjectId().toString()
    const milestoneId = new mongoose.Types.ObjectId().toString()

    const unauthenticated = await request(app).get(`/api/learning-workspaces/${workspace.id}`)
    assert.equal(unauthenticated.status, 401)

    const endpoints = [
      { method: 'get', path: `/api/learning-workspaces/${workspace.id}` },
      { method: 'get', path: `/api/learning-workspaces/exchange/${exchange.id}` },
      { method: 'get', path: '/api/learning-workspaces', expected: 200 },
      { method: 'post', path: '/api/learning-workspaces', body: { exchangeRequestId: exchange.id } },
      { method: 'patch', path: `/api/learning-workspaces/${workspace.id}`, body: { title: 'Hijack' } },
      {
        method: 'post',
        path: `/api/learning-workspaces/${workspace.id}/objectives`,
        body: { title: 'Hijack objective' }
      },
      {
        method: 'patch',
        path: `/api/learning-workspaces/${workspace.id}/objectives/${objectiveId}`,
        body: { status: 'completed' }
      },
      {
        method: 'delete',
        path: `/api/learning-workspaces/${workspace.id}/objectives/${objectiveId}`
      },
      {
        method: 'post',
        path: `/api/learning-workspaces/${workspace.id}/milestones`,
        body: { title: 'Hijack milestone' }
      },
      {
        method: 'patch',
        path: `/api/learning-workspaces/${workspace.id}/milestones/${milestoneId}`,
        body: { completed: true }
      },
      {
        method: 'delete',
        path: `/api/learning-workspaces/${workspace.id}/milestones/${milestoneId}`
      },
      {
        method: 'patch',
        path: `/api/learning-workspaces/${workspace.id}/milestones/reorder`,
        body: { milestoneIds: [milestoneId] }
      }
    ]

    for (const endpoint of endpoints) {
      const response = await request(app)
        [endpoint.method](endpoint.path)
        .set(auth(outsider.token))
        .send(endpoint.body || {})
      assert.equal(
        response.status,
        endpoint.expected ?? 404,
        `${endpoint.method} ${endpoint.path}: ${JSON.stringify(response.body)}`
      )
    }

    const ownWorkspace = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}`)
      .set(auth(sender.token))
    assert.equal(ownWorkspace.status, 200)
  })

  it('enforces objective ownership and milestone participant ownership', async () => {
    const { sender, recipient, outsider, workspace } = await acceptedExchange()

    const createdObjective = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/objectives`)
      .set(auth(sender.token))
      .send({ title: 'Learn Italian greetings' })
    assert.equal(createdObjective.status, 200, JSON.stringify(createdObjective.body))
    const objectiveId = createdObjective.body.data.workspace.objectives[0].id

    const foreignObjectiveUpdate = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}/objectives/${objectiveId}`)
      .set(auth(recipient.token))
      .send({ status: 'completed' })
    assert.equal(foreignObjectiveUpdate.status, 403)

    const foreignObjectiveDelete = await request(app)
      .delete(`/api/learning-workspaces/${workspace.id}/objectives/${objectiveId}`)
      .set(auth(recipient.token))
    assert.equal(foreignObjectiveDelete.status, 403)

    const createdMilestone = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/milestones`)
      .set(auth(sender.token))
      .send({ title: 'First conversation', participantId: recipient.user.id })
    assert.equal(createdMilestone.status, 200, JSON.stringify(createdMilestone.body))
    const milestone = createdMilestone.body.data.workspace.milestones[0]
    assert.equal(milestone.participant.id, recipient.user.id)

    const foreignMilestoneUpdate = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}/milestones/${milestone.id}`)
      .set(auth(sender.token))
      .send({ completed: true })
    assert.equal(foreignMilestoneUpdate.status, 403)

    const foreignMilestoneDelete = await request(app)
      .delete(`/api/learning-workspaces/${workspace.id}/milestones/${milestone.id}`)
      .set(auth(sender.token))
    assert.equal(foreignMilestoneDelete.status, 403)

    const completedByOwner = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}/milestones/${milestone.id}`)
      .set(auth(recipient.token))
      .send({ completed: true })
    assert.equal(completedByOwner.status, 200)
    assert.equal(completedByOwner.body.data.workspace.progress.milestones.completed, 1)
    assert.ok(completedByOwner.body.data.workspace.milestones[0].completedAt)

    const outsiderMilestone = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/milestones`)
      .set(auth(sender.token))
      .send({ title: 'Assigned to outsider', participantId: outsider.user.id })
    assert.equal(outsiderMilestone.status, 400)
  })
})

describe('Learning objectives', () => {
  it('supports full CRUD, status tracking, target dates and accurate progress', async () => {
    const { sender, recipient, workspace } = await acceptedExchange()
    const base = `/api/learning-workspaces/${workspace.id}/objectives`

    const first = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({
        title: 'Practice React hooks',
        description: 'Build two small components',
        targetDate: '2026-12-31',
        status: 'in_progress'
      })
    assert.equal(first.status, 200, JSON.stringify(first.body))
    let objectives = first.body.data.workspace.objectives
    assert.equal(objectives.length, 1)
    assert.equal(objectives[0].owner.id, sender.user.id)
    assert.equal(objectives[0].title, 'Practice React hooks')
    assert.equal(objectives[0].description, 'Build two small components')
    assert.equal(objectives[0].targetDate, '2026-12-31')
    assert.equal(objectives[0].status, 'in_progress')
    assert.deepEqual(first.body.data.workspace.progress.objectives, {
      total: 1,
      notStarted: 0,
      inProgress: 1,
      completed: 0,
      percent: 0
    })

    const second = await request(app)
      .post(base)
      .set(auth(recipient.token))
      .send({ title: 'Learn Italian verbs', targetDate: null })
    assert.equal(second.status, 200)
    objectives = second.body.data.workspace.objectives
    assert.equal(objectives.length, 2)
    assert.equal(objectives[1].owner.id, recipient.user.id)
    assert.equal(objectives[1].status, 'not_started')
    assert.equal(objectives[1].targetDate, null)

    const objectiveId = objectives[0].id
    const completed = await request(app)
      .patch(`${base}/${objectiveId}`)
      .set(auth(sender.token))
      .send({ status: 'completed', description: 'Done with both components' })
    assert.equal(completed.status, 200, JSON.stringify(completed.body))
    const completedObjective = completed.body.data.workspace.objectives.find((o) => o.id === objectiveId)
    assert.equal(completedObjective.status, 'completed')
    assert.ok(completedObjective.completedAt)
    assert.equal(completedObjective.description, 'Done with both components')
    assert.equal(completed.body.data.workspace.progress.objectives.percent, 50)

    const reopened = await request(app)
      .patch(`${base}/${objectiveId}`)
      .set(auth(sender.token))
      .send({ status: 'in_progress' })
    assert.equal(reopened.status, 200)
    assert.equal(
      reopened.body.data.workspace.objectives.find((o) => o.id === objectiveId).completedAt,
      null
    )

    const removed = await request(app)
      .delete(`${base}/${objectiveId}`)
      .set(auth(sender.token))
    assert.equal(removed.status, 200)
    assert.equal(removed.body.data.workspace.objectives.length, 1)
    assert.equal(removed.body.data.workspace.progress.objectives.percent, 0)

    const unknown = await request(app)
      .delete(`${base}/${new mongoose.Types.ObjectId()}`)
      .set(auth(sender.token))
    assert.equal(unknown.status, 404)

    const malformed = await request(app)
      .patch(`${base}/bad-id`)
      .set(auth(sender.token))
      .send({ status: 'completed' })
    assert.equal(malformed.status, 400)
  })

  it('rejects invalid objective input', async () => {
    const { sender, workspace } = await acceptedExchange()
    const base = `/api/learning-workspaces/${workspace.id}/objectives`

    const invalidStatus = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Valid title', status: 'done' })
    assert.equal(invalidStatus.status, 400)

    const invalidDate = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Valid title', targetDate: '2026-02-30' })
    assert.equal(invalidDate.status, 400)

    const badFormat = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Valid title', targetDate: '31/12/2026' })
    assert.equal(badFormat.status, 400)

    const emptyUpdate = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({})
    assert.equal(emptyUpdate.status, 400)
  })
})

describe('Learning roadmap milestones', () => {
  it('creates, edits, reorders and deletes milestones with accurate progress', async () => {
    const { sender, recipient, workspace } = await acceptedExchange()
    const base = `/api/learning-workspaces/${workspace.id}/milestones`

    const first = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Week 1 basics', description: 'Intro session', targetDate: '2026-12-10' })
    assert.equal(first.status, 200, JSON.stringify(first.body))
    assert.equal(first.body.data.workspace.milestones[0].order, 0)
    assert.equal(first.body.data.workspace.milestones[0].participant.id, sender.user.id)

    const second = await request(app)
      .post(base)
      .set(auth(recipient.token))
      .send({ title: 'Week 2 dialogue', completed: true })
    assert.equal(second.status, 200)
    let milestones = second.body.data.workspace.milestones
    assert.equal(milestones.length, 2)
    assert.equal(milestones[0].order, 0)
    assert.equal(milestones[1].order, 1)
    assert.equal(milestones[1].completed, true)
    assert.ok(milestones[1].completedAt)
    assert.equal(second.body.data.workspace.progress.milestones.percent, 50)

    const third = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Week 3 review', participantId: recipient.user.id })
    assert.equal(third.status, 200)
    milestones = third.body.data.workspace.milestones
    assert.equal(milestones[2].participant.id, recipient.user.id)

    const edited = await request(app)
      .patch(`${base}/${milestones[0].id}`)
      .set(auth(sender.token))
      .send({
        title: 'Week 1 foundations',
        description: 'Updated',
        targetDate: '2026-12-12',
        completed: true,
        participantId: recipient.user.id
      })
    assert.equal(edited.status, 200, JSON.stringify(edited.body))
    const editedMilestone = edited.body.data.workspace.milestones.find(
      (m) => m.id === milestones[0].id
    )
    assert.equal(editedMilestone.title, 'Week 1 foundations')
    assert.equal(editedMilestone.description, 'Updated')
    assert.equal(editedMilestone.targetDate, '2026-12-12')
    assert.equal(editedMilestone.participant.id, recipient.user.id)
    assert.equal(edited.body.data.workspace.progress.milestones.completed, 2)

    const reorderedIds = [milestones[2].id, milestones[0].id, milestones[1].id]
    const reordered = await request(app)
      .patch(`${base}/reorder`)
      .set(auth(recipient.token))
      .send({ milestoneIds: reorderedIds })
    assert.equal(reordered.status, 200, JSON.stringify(reordered.body))
    assert.deepEqual(
      reordered.body.data.workspace.milestones.map((m) => m.id),
      reorderedIds
    )
    assert.deepEqual(
      reordered.body.data.workspace.milestones.map((m) => m.order),
      [0, 1, 2]
    )
    assert.equal(reordered.body.data.workspace.progress.milestones.percent, 67)

    const incompleteReorder = await request(app)
      .patch(`${base}/reorder`)
      .set(auth(sender.token))
      .send({ milestoneIds: [reorderedIds[0], reorderedIds[1]] })
    assert.equal(incompleteReorder.status, 400)

    const duplicateReorder = await request(app)
      .patch(`${base}/reorder`)
      .set(auth(sender.token))
      .send({ milestoneIds: [reorderedIds[0], reorderedIds[0], reorderedIds[1]] })
    assert.equal(duplicateReorder.status, 400)

    const foreignReorder = await request(app)
      .patch(`${base}/reorder`)
      .set(auth(sender.token))
      .send({ milestoneIds: [reorderedIds[0], reorderedIds[1], new mongoose.Types.ObjectId().toString()] })
    assert.equal(foreignReorder.status, 400)

    const deleted = await request(app)
      .delete(`${base}/${milestones[2].id}`)
      .set(auth(recipient.token))
    assert.equal(deleted.status, 200)
    assert.equal(deleted.body.data.workspace.milestones.length, 2)
    assert.deepEqual(
      deleted.body.data.workspace.milestones.map((m) => m.order),
      [0, 1]
    )
    assert.equal(deleted.body.data.workspace.progress.milestones.percent, 100)

    const unknown = await request(app)
      .patch(`${base}/${new mongoose.Types.ObjectId()}`)
      .set(auth(sender.token))
      .send({ completed: true })
    assert.equal(unknown.status, 404)
  })

  it('computes combined workspace progress from objectives and milestones', async () => {
    const { sender, workspace } = await acceptedExchange()
    const objectiveResponse = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/objectives`)
      .set(auth(sender.token))
      .send({ title: 'Objective one', status: 'completed' })
    assert.equal(objectiveResponse.status, 200)

    const milestoneResponse = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/milestones`)
      .set(auth(sender.token))
      .send({ title: 'Milestone one' })
    assert.equal(milestoneResponse.status, 200)

    assert.deepEqual(milestoneResponse.body.data.workspace.progress, {
      objectives: { total: 1, notStarted: 0, inProgress: 0, completed: 1, percent: 100 },
      milestones: { total: 1, completed: 0, percent: 0 },
      percent: 50
    })
  })

  it('rejects invalid milestone input', async () => {
    const { sender, workspace } = await acceptedExchange()
    const base = `/api/learning-workspaces/${workspace.id}/milestones`

    const invalidDate = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Valid milestone', targetDate: '2026-13-01' })
    assert.equal(invalidDate.status, 400)

    const invalidCompletion = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Valid milestone', completed: 'yes' })
    assert.equal(invalidDate.status, 400)
    assert.equal(invalidCompletion.status, 400)

    const emptyUpdate = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({})
    assert.equal(emptyUpdate.status, 400)
  })
})

describe('Exchange states and validation boundaries', () => {
  it('blocks workspace access for pending, rejected and cancelled exchanges', async () => {
    for (const status of ['pending', 'rejected', 'cancelled']) {
      const { sender, exchange } = await setupExchange(status)

      const byExchange = await request(app)
        .get(`/api/learning-workspaces/exchange/${exchange.id}`)
        .set(auth(sender.token))
      assert.equal(byExchange.status, 409, `${status}: ${JSON.stringify(byExchange.body)}`)

      const initialize = await request(app)
        .post('/api/learning-workspaces')
        .set(auth(sender.token))
        .send({ exchangeRequestId: exchange.id })
      assert.equal(initialize.status, 409)

      assert.equal(await LearningWorkspace.countDocuments({ exchangeRequest: exchange.id }), 0)
    }
  })

  it('keeps completed exchange workspaces readable but read-only', async () => {
    const { sender, recipient, exchange, workspace } = await acceptedExchange()

    const objective = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/objectives`)
      .set(auth(sender.token))
      .send({ title: 'Completed objective', status: 'completed' })
    assert.equal(objective.status, 200)
    const objectiveId = objective.body.data.workspace.objectives[0].id

    const milestone = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/milestones`)
      .set(auth(sender.token))
      .send({ title: 'Completed milestone', completed: true })
    assert.equal(milestone.status, 200)
    const milestoneId = milestone.body.data.workspace.milestones[0].id

    const completed = await request(app)
      .patch(`/api/exchange-requests/${exchange.id}/complete`)
      .set(auth(sender.token))
      .send({})
    assert.equal(completed.status, 200, JSON.stringify(completed.body))

    const workspaceResponse = await request(app)
      .get(`/api/learning-workspaces/exchange/${exchange.id}`)
      .set(auth(sender.token))
    assert.equal(workspaceResponse.status, 200, JSON.stringify(workspaceResponse.body))
    const completedWorkspace = workspaceResponse.body.data.workspace
    assert.equal(completedWorkspace.exchangeRequest.status, 'completed')
    assert.equal(completedWorkspace.objectives.length, 1)
    assert.equal(completedWorkspace.milestones.length, 1)
    assert.equal(completedWorkspace.progress.percent, 100)

    const blocked = [
      {
        method: 'patch',
        path: `/api/learning-workspaces/${workspace.id}`,
        body: { title: 'New title' }
      },
      {
        method: 'post',
        path: `/api/learning-workspaces/${workspace.id}/objectives`,
        body: { title: 'Another objective' }
      },
      {
        method: 'patch',
        path: `/api/learning-workspaces/${workspace.id}/objectives/${objectiveId}`,
        body: { status: 'completed' }
      },
      {
        method: 'delete',
        path: `/api/learning-workspaces/${workspace.id}/objectives/${objectiveId}`
      },
      {
        method: 'post',
        path: `/api/learning-workspaces/${workspace.id}/milestones`,
        body: { title: 'Another milestone' }
      },
      {
        method: 'patch',
        path: `/api/learning-workspaces/${workspace.id}/milestones/${milestoneId}`,
        body: { completed: true }
      },
      {
        method: 'delete',
        path: `/api/learning-workspaces/${workspace.id}/milestones/${milestoneId}`
      },
      {
        method: 'patch',
        path: `/api/learning-workspaces/${workspace.id}/milestones/reorder`,
        body: { milestoneIds: [milestoneId] }
      }
    ]

    for (const endpoint of blocked) {
      const response = await request(app)
        [endpoint.method](endpoint.path)
        .set(auth(recipient.token))
        .send(endpoint.body)
      assert.equal(response.status, 409, `${endpoint.method} ${endpoint.path}: ${JSON.stringify(response.body)}`)
    }
  })

  it('validates exchange identifiers and keeps existing exchange requests functional', async () => {
    const { sender, recipient, exchange } = await acceptedExchange()

    const unknownExchange = await request(app)
      .get(`/api/learning-workspaces/exchange/${new mongoose.Types.ObjectId()}`)
      .set(auth(sender.token))
    assert.equal(unknownExchange.status, 404)

    const invalidExchange = await request(app)
      .post('/api/learning-workspaces')
      .set(auth(sender.token))
      .send({ exchangeRequestId: 'bad-id' })
    assert.equal(invalidExchange.status, 400)

    const requestStillWorks = await request(app)
      .get(`/api/exchange-requests/${exchange.id}`)
      .set(auth(recipient.token))
    assert.equal(requestStillWorks.status, 200)
    assert.equal(requestStillWorks.body.data.request.status, 'accepted')

    const conversation = await Conversation.findOne({ exchangeRequest: exchange.id })
    assert.ok(conversation)
  })
})
