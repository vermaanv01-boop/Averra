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
let LearningResource
let Session
let SessionNote
let Review
let Notification

const auth = (token) => ({ Authorization: `Bearer ${token}` })
const day = (value) => new Date(`${value}T12:00:00.000Z`)
let userSequence = 0

const registerUser = async (suffix) => {
  const unique = `${suffix}${++userSequence}`
  const response = await request(app).post('/api/auth/register').send({
    name: `Test ${unique}`,
    username: `user${unique}`,
    email: `user${unique}@example.test`,
    password: 'Password1'
  })
  assert.equal(response.status, 201, JSON.stringify(response.body))
  return response.body.data
}

const seedSkill = (userId, name, type) =>
  Skill.create({
    user: userId,
    name,
    normalizedName: name.toLowerCase(),
    category: 'technology',
    type,
    proficiency: 'advanced'
  })

const seedExchange = (payload) =>
  ExchangeRequest.create({
    status: 'accepted',
    respondedAt: day('2026-01-05'),
    completedAt: null,
    ...payload
  })

const seedWorkspace = async ({
  exchangeId,
  participants,
  objectives = [],
  milestones = [],
  createdAt = day('2026-01-06')
}) =>
  LearningWorkspace.create({
    exchangeRequest: exchangeId,
    participants,
    objectives,
    milestones,
    createdAt,
    updatedAt: createdAt
  })

const seedSession = ({
  exchangeId,
  participants,
  duration = 60,
  completedAt = day('2026-01-20'),
  status = 'completed',
  title = 'Practice session'
}) => {
  const endAt = completedAt || day('2026-01-20')
  const startAt = new Date(endAt.getTime() - duration * 60 * 1000)
  return Session.create({
    exchangeRequest: exchangeId,
    proposedBy: participants[0],
    participants,
    title,
    scheduledDate: startAt.toISOString().slice(0, 10),
    startTime: `${String(startAt.getUTCHours()).padStart(2, '0')}:${String(startAt.getUTCMinutes()).padStart(2, '0')}`,
    duration,
    timezone: 'UTC',
    startAt,
    endAt,
    meetingMethod: 'online',
    meetingLink: 'https://example.test/meet',
    status,
    completedAt: status === 'completed' ? endAt : null
  })
}

const seedResource = ({ workspaceId, author, title, createdAt = day('2026-01-21') }) =>
  LearningResource.create({
    workspace: workspaceId,
    author,
    title,
    type: 'other',
    url: '',
    createdAt,
    updatedAt: createdAt
  })

const seedNote = ({
  workspaceId,
  sessionId,
  author,
  createdAt = day('2026-01-22')
}) =>
  SessionNote.create({
    workspace: workspaceId,
    session: sessionId,
    author,
    content: 'Review notes',
    createdAt,
    updatedAt: createdAt
  })

const seedReview = ({
  exchangeId,
  reviewer,
  reviewee,
  teachingRating = 5,
  moderationStatus = 'visible',
  createdAt = day('2026-03-10')
}) =>
  Review.create({
    exchangeRequest: exchangeId,
    reviewer,
    reviewee,
    overallRating: teachingRating,
    teachingRating,
    learningRating: teachingRating,
    comment: 'Great exchange',
    moderationStatus,
    createdAt,
    updatedAt: createdAt
  })

before(async () => {
  mongoServer = await MongoMemoryServer.create()
  process.env.MONGODB_URI = mongoServer.getUri()

  app = require('../app')
  User = require('../models/User')
  Skill = require('../models/Skill')
  ExchangeRequest = require('../models/ExchangeRequest')
  LearningWorkspace = require('../models/LearningWorkspace')
  LearningResource = require('../models/LearningResource')
  Session = require('../models/Session')
  SessionNote = require('../models/SessionNote')
  Review = require('../models/Review')
  Notification = require('../models/Notification')

  await mongoose.connect(mongoServer.getUri())
  await Promise.all([
    User.init(),
    Skill.init(),
    ExchangeRequest.init(),
    LearningWorkspace.init(),
    LearningResource.init(),
    Session.init(),
    SessionNote.init(),
    Review.init(),
    Notification.init()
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
    LearningResource.deleteMany({}),
    Session.deleteMany({}),
    SessionNote.deleteMany({}),
    Review.deleteMany({}),
    Notification.deleteMany({})
  ])
})

describe('Learning analytics', () => {
  it('returns zeroed analytics and an empty timeline for a user with no activity', async () => {
    const user = await registerUser('empty')

    const overview = await request(app).get('/api/analytics/overview').set(auth(user.token))
    assert.equal(overview.status, 200, JSON.stringify(overview.body))
    assert.deepEqual(overview.body.data.overview, {
      skillsLearning: 0,
      skillsTeaching: 0,
      acceptedExchanges: 0,
      completedExchanges: 0,
      totalAcceptedExchanges: 0,
      activeWorkspaces: 0,
      completedObjectives: 0,
      totalMilestones: 0,
      completedMilestones: 0,
      completedSessions: 0,
      learningSessionMinutes: 0,
      learningSessionHours: 0,
      resourcesShared: 0,
      sessionNotesCreated: 0
    })

    const progress = await request(app).get('/api/analytics/learning-progress').set(auth(user.token))
    assert.equal(progress.status, 200, JSON.stringify(progress.body))
    assert.deepEqual(progress.body.data.progress.objectives, {
      total: 0,
      completed: 0,
      percent: 0
    })
    assert.deepEqual(progress.body.data.progress.milestones, {
      total: 0,
      completed: 0,
      percent: 0
    })
    assert.deepEqual(progress.body.data.progress.workspaces, [])
    assert.deepEqual(progress.body.data.progress.monthlyActivity, [])
    assert.deepEqual(progress.body.data.progress.pagination, {
      page: 1,
      limit: 10,
      total: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false
    })

    const teaching = await request(app)
      .get('/api/analytics/teaching-contributions')
      .set(auth(user.token))
    assert.equal(teaching.status, 200, JSON.stringify(teaching.body))
    assert.equal(teaching.body.data.teaching.peopleTaught, 0)
    assert.equal(teaching.body.data.teaching.reviewsReceived, 0)
    assert.equal(teaching.body.data.teaching.averageTeachingRating, 0)

    const activity = await request(app).get('/api/analytics/activity').set(auth(user.token))
    assert.equal(activity.status, 200, JSON.stringify(activity.body))
    assert.deepEqual(activity.body.data.activities, [])
    assert.equal(activity.body.data.availableTypes.length, 8)
  })

  it('calculates personal learning, progress, session duration and teaching statistics', async () => {
    const me = await registerUser('me')
    const partnerA = await registerUser('partnera')
    const partnerB = await registerUser('partnerb')
    const outsider = await registerUser('outsider')
    const myId = me.user.id
    const aId = partnerA.user.id
    const bId = partnerB.user.id

    await Promise.all([
      seedSkill(myId, 'JavaScript', 'teach'),
      seedSkill(myId, 'Spanish', 'teach'),
      seedSkill(myId, 'Italian', 'learn'),
      seedSkill(myId, 'Guitar', 'learn'),
      seedSkill(myId, 'French', 'learn'),
      seedSkill(aId, 'Italian', 'teach'),
      seedSkill(bId, 'Guitar', 'teach')
    ])

    const exchangeA = await seedExchange({
      sender: myId,
      recipient: aId,
      offeredSkill: (await Skill.findOne({ user: myId, name: 'JavaScript' }))._id,
      requestedSkill: (await Skill.findOne({ user: aId, name: 'Italian' }))._id,
      status: 'accepted',
      respondedAt: day('2026-01-05')
    })
    const exchangeB = await seedExchange({
      sender: bId,
      recipient: myId,
      offeredSkill: (await Skill.findOne({ user: bId, name: 'Guitar' }))._id,
      requestedSkill: (await Skill.findOne({ user: myId, name: 'Spanish' }))._id,
      status: 'completed',
      respondedAt: day('2026-02-02'),
      completedAt: day('2026-03-20')
    })

    const workspaceA = await seedWorkspace({
      exchangeId: exchangeA._id,
      participants: [myId, aId],
      createdAt: day('2026-01-06'),
      objectives: [
        {
          owner: myId,
          title: 'Read Italian short stories',
          status: 'completed',
          completedAt: day('2026-01-18')
        },
        { owner: myId, title: 'Practice verbs', status: 'in_progress' },
        {
          owner: aId,
          title: 'Partner objective',
          status: 'completed',
          completedAt: day('2026-01-19')
        }
      ],
      milestones: [
        {
          participant: myId,
          title: 'Finish chapter 1',
          completed: true,
          completedAt: day('2026-01-22'),
          order: 0
        },
        { participant: myId, title: 'Finish chapter 2', completed: false, order: 1 },
        {
          participant: aId,
          title: 'Partner milestone',
          completed: true,
          completedAt: day('2026-01-23'),
          order: 2
        }
      ]
    })
    const workspaceB = await seedWorkspace({
      exchangeId: exchangeB._id,
      participants: [bId, myId],
      createdAt: day('2026-02-03'),
      objectives: [
        {
          owner: myId,
          title: 'Play a chord progression',
          status: 'completed',
          completedAt: day('2026-03-02')
        }
      ],
      milestones: [
        {
          participant: myId,
          title: 'Learn five chords',
          completed: true,
          completedAt: day('2026-03-03'),
          order: 0
        }
      ]
    })

    const sessionA = await seedSession({
      exchangeId: exchangeA._id,
      participants: [myId, aId],
      duration: 60,
      completedAt: day('2026-01-20'),
      title: 'Italian conversation'
    })
    const sessionB = await seedSession({
      exchangeId: exchangeB._id,
      participants: [bId, myId],
      duration: 90,
      completedAt: day('2026-03-05'),
      title: 'Guitar chords'
    })
    await seedSession({
      exchangeId: exchangeA._id,
      participants: [myId, aId],
      duration: 45,
      status: 'pending',
      completedAt: null,
      title: 'Upcoming session'
    })

    await seedResource({
      workspaceId: workspaceA._id,
      author: myId,
      title: 'Verb tables',
      createdAt: day('2026-01-21')
    })
    await seedResource({
      workspaceId: workspaceB._id,
      author: myId,
      title: 'Chord chart',
      createdAt: day('2026-03-06')
    })
    await seedResource({
      workspaceId: workspaceA._id,
      author: aId,
      title: 'Partner resource'
    })

    await seedNote({
      workspaceId: workspaceA._id,
      sessionId: sessionA._id,
      author: myId,
      createdAt: day('2026-01-22')
    })
    await seedNote({
      workspaceId: workspaceA._id,
      sessionId: sessionA._id,
      author: myId,
      createdAt: day('2026-01-23')
    })
    await seedNote({
      workspaceId: workspaceB._id,
      sessionId: sessionB._id,
      author: myId,
      createdAt: day('2026-03-07')
    })
    await seedNote({
      workspaceId: workspaceA._id,
      sessionId: sessionA._id,
      author: aId
    })

    await seedReview({ exchangeId: exchangeB._id, reviewer: bId, reviewee: myId, teachingRating: 5 })
    await seedReview({
      exchangeId: exchangeB._id,
      reviewer: myId,
      reviewee: bId,
      teachingRating: 4
    })
    await seedReview({
      exchangeId: exchangeA._id,
      reviewer: aId,
      reviewee: myId,
      teachingRating: 1,
      moderationStatus: 'hidden'
    })

    const overview = await request(app).get('/api/analytics/overview').set(auth(me.token))
    assert.equal(overview.status, 200, JSON.stringify(overview.body))
    assert.deepEqual(overview.body.data.overview, {
      skillsLearning: 3,
      skillsTeaching: 2,
      acceptedExchanges: 1,
      completedExchanges: 1,
      totalAcceptedExchanges: 2,
      activeWorkspaces: 1,
      completedObjectives: 2,
      totalMilestones: 3,
      completedMilestones: 2,
      completedSessions: 2,
      learningSessionMinutes: 150,
      learningSessionHours: 2.5,
      resourcesShared: 2,
      sessionNotesCreated: 3
    })

    const progress = await request(app).get('/api/analytics/learning-progress').set(auth(me.token))
    assert.equal(progress.status, 200, JSON.stringify(progress.body))
    const data = progress.body.data.progress
    assert.deepEqual(data.objectives, { total: 3, completed: 2, percent: 67 })
    assert.deepEqual(data.milestones, { total: 3, completed: 2, percent: 67 })
    assert.deepEqual(data.overall, { total: 6, completed: 4, percent: 67 })
    assert.deepEqual(data.exchanges, { active: 1, completed: 1, total: 2 })
    assert.deepEqual(data.sessions, { completed: 2, minutes: 150, hours: 2.5 })
    assert.equal(data.workspaces.length, 2)
    assert.equal(data.pagination.total, 2)
    const workspaceAProgress = data.workspaces.find((item) => item.id === workspaceA.id)
    assert.equal(workspaceAProgress.exchangeStatus, 'accepted')
    assert.deepEqual(workspaceAProgress.objectives, {
      total: 2,
      notStarted: 0,
      inProgress: 1,
      completed: 1,
      percent: 50
    })
    assert.deepEqual(workspaceAProgress.milestones, { total: 2, completed: 1, percent: 50 })
    assert.equal(workspaceAProgress.percent, 50)
    const workspaceBProgress = data.workspaces.find((item) => item.id === workspaceB.id)
    assert.equal(workspaceBProgress.exchangeStatus, 'completed')
    assert.equal(workspaceBProgress.percent, 100)
    assert.deepEqual(
      data.monthlyActivity.map((item) => item.month),
      ['2026-01', '2026-02', '2026-03']
    )
    const january = data.monthlyActivity.find((item) => item.month === '2026-01')
    assert.ok(january.objectivesCompleted >= 1)
    assert.ok(january.milestonesCompleted >= 1)
    assert.equal(january.sessionsCompleted, 1)
    assert.equal(january.resourcesShared, 1)
    assert.equal(january.notesCreated, 2)

    const teaching = await request(app)
      .get('/api/analytics/teaching-contributions')
      .set(auth(me.token))
    assert.equal(teaching.status, 200, JSON.stringify(teaching.body))
    assert.deepEqual(teaching.body.data.teaching, {
      peopleTaught: 2,
      completedTeachingExchanges: 1,
      teachingSessionsCompleted: 2,
      resourcesContributed: 2,
      reviewsReceived: 1,
      averageTeachingRating: 5
    })

    const outsiderOverview = await request(app)
      .get('/api/analytics/overview')
      .set(auth(outsider.token))
    assert.equal(outsiderOverview.status, 200)
    assert.equal(outsiderOverview.body.data.overview.skillsLearning, 0)
    assert.equal(outsiderOverview.body.data.overview.completedSessions, 0)
    const outsiderActivity = await request(app)
      .get('/api/analytics/activity')
      .set(auth(outsider.token))
    assert.deepEqual(outsiderActivity.body.data.activities, [])
  })

  it('builds a chronological activity timeline with all supported events, filters and pagination', async () => {
    const me = await registerUser('timeline')
    const partner = await registerUser('timelinepartner')
    const myId = me.user.id
    const partnerId = partner.user.id

    const offered = await seedSkill(myId, 'JavaScript', 'teach')
    const requested = await seedSkill(partnerId, 'Italian', 'teach')
    const exchange = await seedExchange({
      sender: myId,
      recipient: partnerId,
      offeredSkill: offered._id,
      requestedSkill: requested._id,
      status: 'completed',
      respondedAt: day('2026-01-05'),
      completedAt: day('2026-03-25')
    })
    const workspace = await seedWorkspace({
      exchangeId: exchange._id,
      participants: [myId, partnerId],
      createdAt: day('2026-01-06'),
      objectives: [
        {
          owner: myId,
          title: 'Order coffee in Italian',
          status: 'completed',
          completedAt: day('2026-01-18')
        }
      ],
      milestones: [
        {
          participant: myId,
          title: 'Complete first dialogue',
          completed: true,
          completedAt: day('2026-01-22'),
          order: 0
        }
      ]
    })
    const session = await seedSession({
      exchangeId: exchange._id,
      participants: [myId, partnerId],
      completedAt: day('2026-02-14'),
      title: 'Coffee shop roleplay'
    })
    await seedResource({
      workspaceId: workspace._id,
      author: myId,
      title: 'Phrasebook',
      createdAt: day('2026-02-15')
    })
    await seedNote({
      workspaceId: workspace._id,
      sessionId: session._id,
      author: myId,
      createdAt: day('2026-02-16')
    })

    const chronological = ['exchange_accepted', 'workspace_created', 'objective_completed', 'milestone_completed', 'session_completed', 'resource_shared', 'session_note_created', 'exchange_completed']
    const all = await request(app)
      .get('/api/analytics/activity?limit=50&sort=oldest')
      .set(auth(me.token))
    assert.equal(all.status, 200, JSON.stringify(all.body))
    const activities = all.body.data.activities
    assert.deepEqual(activities.map((item) => item.type), chronological)
    assert.deepEqual(all.body.data.availableTypes, [...chronological].reverse())

    const newest = await request(app)
      .get('/api/analytics/activity?limit=50')
      .set(auth(me.token))
    assert.equal(newest.status, 200, JSON.stringify(newest.body))
    assert.deepEqual(newest.body.data.activities.map((item) => item.type), [...chronological].reverse())
    assert.equal(all.body.data.pagination.total, 8)

    for (const event of activities) {
      assert.ok(event.timestamp)
      assert.ok(event.entity && event.entity.id)
      assert.ok(event.exchangeRequest || event.workspace)
    }
    const objectiveEvent = activities.find((item) => item.type === 'objective_completed')
    assert.equal(objectiveEvent.title, 'Order coffee in Italian')
    assert.equal(objectiveEvent.workspace, workspace.id)
    assert.equal(objectiveEvent.exchangeRequest, exchange.id)
    const sessionEvent = activities.find((item) => item.type === 'session_completed')
    assert.equal(sessionEvent.details.durationMinutes, 60)

    const oldest = await request(app)
      .get('/api/analytics/activity?sort=oldest&limit=2&page=2')
      .set(auth(me.token))
    assert.equal(oldest.status, 200)
    assert.deepEqual(
      oldest.body.data.activities.map((item) => item.type),
      ['objective_completed', 'milestone_completed']
    )
    assert.equal(oldest.body.data.pagination.hasNext, true)
    assert.equal(oldest.body.data.pagination.hasPrevious, true)

    const typed = await request(app)
      .get('/api/analytics/activity?type=session_completed')
      .set(auth(me.token))
    assert.equal(typed.status, 200)
    assert.equal(typed.body.data.activities.length, 1)
    assert.equal(typed.body.data.activities[0].type, 'session_completed')

    const ranged = await request(app)
      .get('/api/analytics/activity?from=2026-02-01&to=2026-02-28&limit=50')
      .set(auth(me.token))
    assert.equal(ranged.status, 200, JSON.stringify(ranged.body))
    assert.deepEqual(
      ranged.body.data.activities.map((item) => item.type),
      ['session_completed', 'resource_shared', 'session_note_created']
    )

    const progressRanged = await request(app)
      .get('/api/analytics/learning-progress?from=2026-02-01&to=2026-03-31')
      .set(auth(me.token))
    assert.equal(progressRanged.status, 200)
    assert.equal(progressRanged.body.data.progress.period.from, '2026-02-01')
    assert.equal(progressRanged.body.data.progress.period.to, '2026-03-31')
    assert.deepEqual(
      progressRanged.body.data.progress.monthlyActivity.map((item) => item.month),
      ['2026-02', '2026-03']
    )
    assert.equal(progressRanged.body.data.progress.objectives.completed, 1)
  })

  it('rejects unauthorized requests and invalid analytics query parameters', async () => {
    const me = await registerUser('validation')

    for (const path of [
      '/api/analytics/overview',
      '/api/analytics/learning-progress',
      '/api/analytics/teaching-contributions',
      '/api/analytics/activity'
    ]) {
      const unauthenticated = await request(app).get(path)
      assert.equal(unauthenticated.status, 401)
    }

    const invalidDate = await request(app)
      .get('/api/analytics/activity?from=2026-02-30')
      .set(auth(me.token))
    assert.equal(invalidDate.status, 400)
    assert.ok(invalidDate.body.details.some((detail) => detail.path === 'from'))

    const reversedRange = await request(app)
      .get('/api/analytics/learning-progress?from=2026-03-01&to=2026-01-01')
      .set(auth(me.token))
    assert.equal(reversedRange.status, 400)

    const unknownType = await request(app)
      .get('/api/analytics/activity?type=made_up_event')
      .set(auth(me.token))
    assert.equal(unknownType.status, 400)

    const unexpectedField = await request(app)
      .get('/api/analytics/overview?userId=507f1f77bcf86cd799439011')
      .set(auth(me.token))
    assert.equal(unexpectedField.status, 400)
  })

  it('handles missing and legacy workspace records gracefully', async () => {
    const me = await registerUser('legacy')
    const partner = await registerUser('legacypartner')
    const myId = me.user.id
    const partnerId = partner.user.id
    const offered = await seedSkill(myId, 'JavaScript', 'teach')
    const requested = await seedSkill(partnerId, 'Italian', 'teach')

    const missingWorkspaceExchange = await seedExchange({
      sender: myId,
      recipient: partnerId,
      offeredSkill: offered._id,
      requestedSkill: requested._id,
      status: 'completed',
      respondedAt: day('2026-01-05'),
      completedAt: day('2026-03-01')
    })

    const orphanExchangeId = new mongoose.Types.ObjectId()
    const orphanWorkspace = await seedWorkspace({
      exchangeId: orphanExchangeId,
      participants: [myId, partnerId],
      createdAt: day('2026-01-10'),
      objectives: [
        {
          owner: myId,
          title: 'Legacy objective',
          status: 'completed',
          completedAt: day('2026-01-15')
        }
      ]
    })

    const overview = await request(app).get('/api/analytics/overview').set(auth(me.token))
    assert.equal(overview.status, 200, JSON.stringify(overview.body))
    assert.equal(overview.body.data.overview.completedExchanges, 1)
    assert.equal(overview.body.data.overview.activeWorkspaces, 0)
    assert.equal(overview.body.data.overview.completedObjectives, 1)

    const progress = await request(app).get('/api/analytics/learning-progress').set(auth(me.token))
    assert.equal(progress.status, 200, JSON.stringify(progress.body))
    assert.equal(progress.body.data.progress.workspaces.length, 1)
    assert.equal(progress.body.data.progress.workspaces[0].id, orphanWorkspace.id)
    assert.equal(progress.body.data.progress.workspaces[0].exchangeStatus, null)

    const activity = await request(app)
      .get('/api/analytics/activity?limit=50')
      .set(auth(me.token))
    assert.equal(activity.status, 200, JSON.stringify(activity.body))
    const accepted = activity.body.data.activities.find(
      (item) => item.type === 'exchange_accepted'
    )
    assert.equal(accepted.exchangeRequest, missingWorkspaceExchange.id)
    assert.equal(accepted.workspace, null)
    const completed = activity.body.data.activities.find(
      (item) => item.type === 'exchange_completed'
    )
    assert.equal(completed.exchangeRequest, missingWorkspaceExchange.id)
    assert.equal(completed.workspace, null)
    const created = activity.body.data.activities.find(
      (item) => item.type === 'workspace_created'
    )
    assert.equal(created.workspace, orphanWorkspace.id)
    assert.equal(created.exchangeRequest, orphanExchangeId.toString())
  })
})
