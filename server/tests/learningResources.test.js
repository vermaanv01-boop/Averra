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
let LearningResource

const auth = (token) => ({ Authorization: `Bearer ${token}` })
let userSequence = 0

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

const acceptedWorkspace = async (status = 'accepted') => {
  const context = await setupExchange(status)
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
  LearningResource = require('../models/LearningResource')

  await mongoose.connect(mongoServer.getUri())
  await Promise.all([
    User.init(),
    Skill.init(),
    ExchangeRequest.init(),
    LearningWorkspace.init(),
    Conversation.init(),
    LearningResource.init()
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
    LearningResource.deleteMany({})
  ])
})

describe('Learning workspace shared resources', () => {
  it('lets both participants add and list resources while restricting edits to the creator', async () => {
    const { sender, recipient, outsider, workspace } = await acceptedWorkspace()

    const created = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/resources`)
      .set(auth(sender.token))
      .send({
        title: 'MDN JavaScript Guide',
        description: 'Reference for prototypes and async',
        type: 'article',
        url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Guide'
      })
    assert.equal(created.status, 201, JSON.stringify(created.body))
    const resource = created.body.data.resource
    assert.equal(resource.title, 'MDN JavaScript Guide')
    assert.equal(resource.type, 'article')
    assert.equal(resource.author.id, sender.user.id)
    assert.equal(resource.workspace, workspace.id)
    assert.match(resource.url, /^https:\/\/developer\.mozilla\.org/)

    const byRecipient = await request(app)
      .post(`/api/learning-workspaces/${workspace.id}/resources`)
      .set(auth(recipient.token))
      .send({
        title: 'Italian grammar notes',
        type: 'other',
        description: 'Chapter 3 verb tables'
      })
    assert.equal(byRecipient.status, 201, JSON.stringify(byRecipient.body))
    assert.equal(byRecipient.body.data.resource.url, '')

    const list = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}/resources`)
      .set(auth(recipient.token))
    assert.equal(list.status, 200, JSON.stringify(list.body))
    assert.equal(list.body.data.resources.length, 2)
    assert.equal(list.body.data.pagination.total, 2)
    assert.equal(list.body.data.resources[0].title, 'Italian grammar notes')

    const single = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}/resources/${resource.id}`)
      .set(auth(recipient.token))
    assert.equal(single.status, 200, JSON.stringify(single.body))
    assert.equal(single.body.data.resource.id, resource.id)

    const forbiddenEdit = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}/resources/${resource.id}`)
      .set(auth(recipient.token))
      .send({ title: 'Hijacked title' })
    assert.equal(forbiddenEdit.status, 403)
    assert.equal(forbiddenEdit.body.success, false)

    const forbiddenDelete = await request(app)
      .delete(`/api/learning-workspaces/${workspace.id}/resources/${resource.id}`)
      .set(auth(recipient.token))
    assert.equal(forbiddenDelete.status, 403)

    const updated = await request(app)
      .patch(`/api/learning-workspaces/${workspace.id}/resources/${resource.id}`)
      .set(auth(sender.token))
      .send({ title: 'MDN JS Guide', type: 'link' })
    assert.equal(updated.status, 200, JSON.stringify(updated.body))
    assert.equal(updated.body.data.resource.title, 'MDN JS Guide')
    assert.equal(updated.body.data.resource.type, 'link')

    const deleted = await request(app)
      .delete(`/api/learning-workspaces/${workspace.id}/resources/${resource.id}`)
      .set(auth(sender.token))
    assert.equal(deleted.status, 200, JSON.stringify(deleted.body))
    assert.equal(deleted.body.data.deleted, true)

    const afterDelete = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}/resources/${resource.id}`)
      .set(auth(sender.token))
    assert.equal(afterDelete.status, 404)

    const outsiderList = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}/resources`)
      .set(auth(outsider.token))
    assert.equal(outsiderList.status, 404)
  })

  it('validates URLs, resource types, and strict request bodies', async () => {
    const { sender, workspace } = await acceptedWorkspace()
    const base = `/api/learning-workspaces/${workspace.id}/resources`

    const unsafe = [
      { title: 'Bad scheme', type: 'link', url: 'javascript:alert(1)' },
      { title: 'Data URI', type: 'link', url: 'data:text/html,<script>alert(1)</script>' },
      { title: 'Credentials', type: 'link', url: 'https://user:pass@example.com' },
      { title: 'Backslash', type: 'link', url: 'https://example.com\\@trusted.com' },
      { title: 'Missing URL', type: 'repository' },
      { title: 'Invalid type', type: 'podcast', url: 'https://example.com' },
      { title: 'Unknown field', type: 'link', url: 'https://example.com', extra: 'nope' }
    ]

    for (const payload of unsafe) {
      const response = await request(app).post(base).set(auth(sender.token)).send(payload)
      assert.equal(response.status, 400, `${payload.title}: ${JSON.stringify(response.body)}`)
      assert.equal(response.body.success, false)
      assert.ok(Array.isArray(response.body.data) || Array.isArray(response.body.details) || response.body.message)
    }

    const validHttps = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Repo', type: 'repository', url: 'https://github.com/example/repo' })
    assert.equal(validHttps.status, 201, JSON.stringify(validHttps.body))

    const badUpdate = await request(app)
      .patch(`${base}/${validHttps.body.data.resource.id}`)
      .set(auth(sender.token))
      .send({ url: 'javascript:alert(1)' })
    assert.equal(badUpdate.status, 400)

    const clearRequiredUrl = await request(app)
      .patch(`${base}/${validHttps.body.data.resource.id}`)
      .set(auth(sender.token))
      .send({ url: '' })
    assert.equal(clearRequiredUrl.status, 400)

    const emptyUpdate = await request(app)
      .patch(`${base}/${validHttps.body.data.resource.id}`)
      .set(auth(sender.token))
      .send({})
    assert.equal(emptyUpdate.status, 400)
  })

  it('filters, searches, sorts, and paginates resources', async () => {
    const { sender, recipient, workspace } = await acceptedWorkspace()
    const base = `/api/learning-workspaces/${workspace.id}/resources`
    const fixtures = [
      { title: 'C++ Reference', type: 'document', url: 'https://example.com/cpp' },
      { title: 'C# Guide', type: 'article', url: 'https://example.com/csharp' },
      { title: 'Video lesson', type: 'video', url: 'https://example.com/video' }
    ]

    for (const [index, payload] of fixtures.entries()) {
      const actor = index % 2 === 0 ? sender : recipient
      const response = await request(app).post(base).set(auth(actor.token)).send(payload)
      assert.equal(response.status, 201, JSON.stringify(response.body))
    }

    const escapedSearch = await request(app).get(`${base}?q=C%2B%2B`).set(auth(sender.token))
    assert.equal(escapedSearch.status, 200, JSON.stringify(escapedSearch.body))
    assert.equal(escapedSearch.body.data.resources.length, 1)
    assert.equal(escapedSearch.body.data.resources[0].title, 'C++ Reference')

    const byType = await request(app).get(`${base}?type=article`).set(auth(sender.token))
    assert.equal(byType.status, 200)
    assert.equal(byType.body.data.resources.length, 1)
    assert.equal(byType.body.data.resources[0].title, 'C# Guide')

    const sorted = await request(app).get(`${base}?sort=title&limit=2&page=1`).set(auth(sender.token))
    assert.equal(sorted.status, 200)
    assert.equal(sorted.body.data.resources.length, 2)
    assert.equal(sorted.body.data.resources[0].title, 'C# Guide')
    assert.equal(sorted.body.data.pagination.total, 3)
    assert.equal(sorted.body.data.pagination.totalPages, 2)
    assert.equal(sorted.body.data.pagination.hasNext, true)

    const invalid = await request(app).get(`${base}?type=unknown`).set(auth(sender.token))
    assert.equal(invalid.status, 400)
  })

  it('keeps completed exchanges read-only and scopes resources to their workspace', async () => {
    const { sender, workspace } = await acceptedWorkspace('completed')
    const base = `/api/learning-workspaces/${workspace.id}/resources`

    const list = await request(app).get(base).set(auth(sender.token))
    assert.equal(list.status, 200, JSON.stringify(list.body))

    const create = await request(app)
      .post(base)
      .set(auth(sender.token))
      .send({ title: 'Late resource', type: 'link', url: 'https://example.com' })
    assert.equal(create.status, 409)

    const other = await acceptedWorkspace()
    const crossWorkspace = await request(app)
      .get(`/api/learning-workspaces/${workspace.id}/resources/${new mongoose.Types.ObjectId()}`)
      .set(auth(other.sender.token))
    assert.equal(crossWorkspace.status, 404)
  })
})
