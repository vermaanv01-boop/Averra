import assert from 'node:assert/strict'
import test from 'node:test'
import { createLearningWorkspaceService } from '../src/services/learningWorkspace.service.js'
import { ApiError } from '../src/utils/errors.js'
import {
  EXCHANGE_STATUSES,
  OBJECTIVE_STATUSES,
  WORKSPACE_READABLE_STATUSES,
  backendProgress,
  buildDetailsPayload,
  buildMilestonePayload,
  buildObjectivePayload,
  canManageWorkspace,
  canModifyMilestone,
  canModifyObjective,
  entityId,
  exchangeStatusLabel,
  exchangeStatusTone,
  formatWorkspaceError,
  isMilestoneParticipant,
  isObjectiveOwner,
  isWorkspaceReadOnly,
  isWorkspaceReadable,
  moveMilestoneIds,
  objectiveStatusLabel,
  objectiveStatusTone,
  otherParticipant,
  repositionMilestoneIds,
  summaryName,
  validateMilestoneForm,
  validateObjectiveForm,
  validateWorkspaceDetails,
  workspaceAccess
} from '../src/utils/learningWorkspace.js'

const ME = '507f1f77bcf86cd799439011'
const PARTNER = '507f1f77bcf86cd799439012'
const STRANGER = '507f1f77bcf86cd799439013'
const WORKSPACE_ID = '507f1f77bcf86cd799439020'
const OBJECTIVE_ID = '507f1f77bcf86cd799439021'
const MILESTONE_A = '507f1f77bcf86cd799439022'
const MILESTONE_B = '507f1f77bcf86cd799439023'

function mockClient() {
  const calls = []
  const client = {}
  for (const method of ['get', 'post', 'patch', 'delete']) {
    client[method] = (url, config) => {
      calls.push({ method, url, config })
      return Promise.resolve({ workspace: { id: WORKSPACE_ID } })
    }
  }
  return { client, calls }
}

function workspace(overrides = {}) {
  return {
    id: WORKSPACE_ID,
    exchangeRequest: {
      id: 'exchange-1',
      status: 'accepted',
      sender: { id: ME, name: 'Me', username: 'me' },
      recipient: { id: PARTNER, name: 'Partner', username: 'partner' },
      offeredSkill: { id: 'skill-1', name: 'Guitar' },
      requestedSkill: { id: 'skill-2', name: 'Spanish' }
    },
    participants: [
      { id: ME, name: 'Me', username: 'me' },
      { id: PARTNER, name: 'Partner', username: 'partner' }
    ],
    title: 'Our exchange',
    description: 'Learn together',
    objectives: [
      {
        id: OBJECTIVE_ID,
        owner: { id: ME, name: 'Me', username: 'me' },
        title: 'Practice scales',
        description: 'Ten minutes daily',
        targetDate: '2030-06-15',
        status: 'in_progress',
        completedAt: null
      },
      {
        id: 'objective-partner',
        owner: { id: PARTNER, name: 'Partner', username: 'partner' },
        title: 'Conversation practice',
        description: '',
        targetDate: null,
        status: 'not_started',
        completedAt: null
      }
    ],
    milestones: [
      {
        id: MILESTONE_A,
        participant: { id: ME, name: 'Me', username: 'me' },
        title: 'First session',
        description: '',
        targetDate: null,
        completed: true,
        order: 0
      },
      {
        id: MILESTONE_B,
        participant: { id: PARTNER, name: 'Partner', username: 'partner' },
        title: 'First conversation',
        description: '',
        targetDate: null,
        completed: false,
        order: 1
      }
    ],
    progress: {
      objectives: { total: 2, notStarted: 1, inProgress: 1, completed: 0, percent: 0 },
      milestones: { total: 2, completed: 1, percent: 50 },
      percent: 25
    },
    ...overrides
  }
}

test('service uses the exact backend endpoints and whitelists strict request bodies', async () => {
  const { client, calls } = mockClient()
  const service = createLearningWorkspaceService(client)

  await service.list({ page: '2', limit: '10', bogus: 'drop' })
  await service.initialize('exchange-1')
  await service.getByExchange('exchange-1')
  await service.getById(WORKSPACE_ID)
  await service.update(WORKSPACE_ID, {
    title: '  New title  ',
    description: '',
    unknown: 'drop'
  })
  await service.createObjective(WORKSPACE_ID, {
    title: 'Read a book',
    description: 'One chapter',
    targetDate: '2030-07-01',
    status: 'not_started',
    owner: 'spoofed'
  })
  await service.updateObjective(WORKSPACE_ID, OBJECTIVE_ID, { status: 'completed', extra: 'drop' })
  await service.deleteObjective(WORKSPACE_ID, OBJECTIVE_ID)
  await service.createMilestone(WORKSPACE_ID, {
    title: 'Finish chapter 1',
    participantId: PARTNER,
    completed: false,
    order: 99
  })
  await service.updateMilestone(WORKSPACE_ID, MILESTONE_A, {
    completed: true,
    participantId: PARTNER
  })
  await service.deleteMilestone(WORKSPACE_ID, MILESTONE_A)
  await service.reorderMilestones(WORKSPACE_ID, [MILESTONE_B, MILESTONE_A])

  assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [
    'get /learning-workspaces',
    'post /learning-workspaces',
    'get /learning-workspaces/exchange/exchange-1',
    `get /learning-workspaces/${WORKSPACE_ID}`,
    `patch /learning-workspaces/${WORKSPACE_ID}`,
    `post /learning-workspaces/${WORKSPACE_ID}/objectives`,
    `patch /learning-workspaces/${WORKSPACE_ID}/objectives/${OBJECTIVE_ID}`,
    `delete /learning-workspaces/${WORKSPACE_ID}/objectives/${OBJECTIVE_ID}`,
    `post /learning-workspaces/${WORKSPACE_ID}/milestones`,
    `patch /learning-workspaces/${WORKSPACE_ID}/milestones/${MILESTONE_A}`,
    `delete /learning-workspaces/${WORKSPACE_ID}/milestones/${MILESTONE_A}`,
    `patch /learning-workspaces/${WORKSPACE_ID}/milestones/reorder`
  ])

  assert.deepEqual(calls[0].config.params, { page: 2, limit: 10 })
  assert.deepEqual(calls[1].config, { exchangeRequestId: 'exchange-1' })
  assert.deepEqual(calls[4].config, { title: '  New title  ', description: '' })
  assert.deepEqual(calls[5].config, {
    title: 'Read a book',
    description: 'One chapter',
    targetDate: '2030-07-01',
    status: 'not_started'
  })
  assert.deepEqual(calls[6].config, { status: 'completed' })
  assert.deepEqual(calls[8].config, {
    title: 'Finish chapter 1',
    participantId: PARTNER,
    completed: false
  })
  assert.deepEqual(calls[9].config, { completed: true, participantId: PARTNER })
  assert.deepEqual(calls[11].config, { milestoneIds: [MILESTONE_B, MILESTONE_A] })
})

test('service encodes identifiers and returns the full updated workspace', async () => {
  const { client, calls } = mockClient()
  const service = createLearningWorkspaceService(client)
  const result = await service.updateMilestone('id/with space', 'sub/id', { completed: true })

  assert.equal(calls[0].url, '/learning-workspaces/id%2Fwith%20space/milestones/sub%2Fid')
  assert.deepEqual(result, { workspace: { id: WORKSPACE_ID } })
})

test('service preserves ApiError status and details for 401, 403, 404 and 409', async () => {
  const errors = [
    new ApiError('Authentication required', { status: 401 }),
    new ApiError('Only the objective owner can modify this objective', {
      status: 403,
      details: [{ path: 'objectiveId', message: 'Owner mismatch' }]
    }),
    new ApiError('Learning workspace not found', { status: 404 }),
    new ApiError('Learning workspace is read-only for completed exchanges', { status: 409 })
  ]
  let index = 0
  const client = {
    get: () => Promise.reject(errors[index++]),
    post: () => Promise.reject(errors[index++]),
    patch: () => Promise.reject(errors[index++]),
    delete: () => Promise.reject(errors[index++])
  }
  const service = createLearningWorkspaceService(client)

  for (const expected of errors) {
    await assert.rejects(() => service.getById(WORKSPACE_ID), (error) => {
      assert.equal(error.status, expected.status)
      assert.equal(error.message, expected.message)
      assert.deepEqual(error.details, expected.details)
      return true
    })
  }
})

test('workspace access distinguishes accepted, completed, unavailable and missing states', () => {
  assert.deepEqual(EXCHANGE_STATUSES, [
    'pending',
    'accepted',
    'rejected',
    'cancelled',
    'completed'
  ])
  assert.deepEqual(WORKSPACE_READABLE_STATUSES, ['accepted', 'completed'])

  const active = workspaceAccess(workspace(), ME)
  assert.equal(active.state, 'ready')
  assert.equal(active.readable, true)
  assert.equal(active.readOnly, false)
  assert.equal(canManageWorkspace(workspace(), ME), true)

  const completed = workspaceAccess(workspace({ exchangeRequest: { status: 'completed' } }), ME)
  assert.equal(completed.state, 'read_only')
  assert.equal(completed.readable, true)
  assert.equal(completed.readOnly, true)
  assert.equal(isWorkspaceReadOnly(workspace({ exchangeRequest: { status: 'completed' } })), true)
  assert.equal(canManageWorkspace(workspace({ exchangeRequest: { status: 'completed' } }), ME), false)

  for (const status of ['pending', 'rejected', 'cancelled']) {
    const unavailable = workspaceAccess(workspace({ exchangeRequest: { status } }), ME)
    assert.equal(unavailable.state, 'unavailable')
    assert.equal(unavailable.readable, false)
    assert.equal(unavailable.reason, status)
    assert.equal(isWorkspaceReadable(workspace({ exchangeRequest: { status } })), false)
  }

  const missing = workspaceAccess(null, ME)
  assert.equal(missing.state, 'unavailable')
  assert.equal(missing.reason, 'missing')
  assert.match(missing.description, /legacy/i)

  const outsider = workspaceAccess(workspace(), STRANGER)
  assert.equal(outsider.state, 'unavailable')
  assert.equal(outsider.reason, 'not_participant')
  assert.equal(otherParticipant(workspace(), ME).id, PARTNER)
})

test('objective ownership enforces owner-only edits and read-only completed exchanges', () => {
  const active = workspace()
  const access = workspaceAccess(active, ME)
  const ownObjective = active.objectives[0]
  const partnerObjective = active.objectives[1]

  assert.equal(entityId(ownObjective.owner), ME)
  assert.equal(summaryName(ownObjective.owner), 'Me')
  assert.equal(isObjectiveOwner(ownObjective, ME), true)
  assert.equal(isObjectiveOwner(ownObjective, PARTNER), false)
  assert.equal(canModifyObjective(ownObjective, ME, access), true)
  assert.equal(canModifyObjective(partnerObjective, ME, access), false)
  assert.equal(canModifyObjective(partnerObjective, PARTNER, workspaceAccess(active, PARTNER)), true)

  const readOnly = workspaceAccess({ ...active, exchangeRequest: { status: 'completed' } }, ME)
  assert.equal(canModifyObjective(ownObjective, ME, readOnly), false)
})

test('milestone ownership enforces assigned-participant edits and read-only state', () => {
  const active = workspace()
  const access = workspaceAccess(active, ME)
  const myMilestone = active.milestones[0]
  const partnerMilestone = active.milestones[1]

  assert.equal(entityId(myMilestone.participant), ME)
  assert.equal(isMilestoneParticipant(myMilestone, ME), true)
  assert.equal(isMilestoneParticipant(myMilestone, PARTNER), false)
  assert.equal(canModifyMilestone(myMilestone, ME, access), true)
  assert.equal(canModifyMilestone(partnerMilestone, ME, access), false)
  assert.equal(canModifyMilestone(partnerMilestone, PARTNER, workspaceAccess(active, PARTNER)), true)

  const readOnly = workspaceAccess({ ...active, exchangeRequest: { status: 'completed' } }, ME)
  assert.equal(canModifyMilestone(myMilestone, ME, readOnly), false)
})

test('validation mirrors backend title, description, status and calendar-date rules', () => {
  assert.deepEqual(validateWorkspaceDetails({ title: 'Guitar and Spanish', description: '' }), {})
  assert.ok(validateWorkspaceDetails({ title: 'x' }).title)
  assert.ok(validateWorkspaceDetails({ title: 'x'.repeat(121) }).title)
  assert.ok(validateWorkspaceDetails({ title: 'Valid', description: 'x'.repeat(1001) }).description)

  assert.deepEqual(
    validateObjectiveForm({
      title: 'Practice',
      description: '',
      targetDate: '2030-02-28',
      status: 'in_progress'
    }),
    {}
  )
  assert.ok(validateObjectiveForm({ title: 'Practice', targetDate: '2030-02-30', status: 'in_progress' }).targetDate)
  assert.ok(validateObjectiveForm({ title: 'Practice', status: 'done' }).status)
  assert.deepEqual(validateMilestoneForm({ title: 'Step one', targetDate: '' }), {})
})

test('payload builders keep only backend fields and normalize empty dates to null', () => {
  assert.deepEqual(OBJECTIVE_STATUSES, ['not_started', 'in_progress', 'completed'])
  assert.deepEqual(buildDetailsPayload({ title: '  Space  ', description: '  Focus  ' }), {
    title: 'Space',
    description: 'Focus'
  })
  assert.deepEqual(
    buildObjectivePayload({ title: ' Read ', description: '', targetDate: '', status: 'completed' }),
    { title: 'Read', description: '', targetDate: null, status: 'completed' }
  )
  assert.deepEqual(
    buildMilestonePayload({
      title: ' Step ',
      description: 'Details',
      targetDate: '2030-06-01',
      participantId: PARTNER,
      completed: true
    }),
    {
      title: 'Step',
      description: 'Details',
      targetDate: '2030-06-01',
      participantId: PARTNER,
      completed: true
    }
  )
  assert.equal(buildMilestonePayload({ title: 'Step' }).participantId, undefined)
})

test('milestone reorder helpers produce exact permutations for keyboard and drag reordering', () => {
  const ids = [MILESTONE_A, MILESTONE_B, 'm3']
  assert.deepEqual(moveMilestoneIds(ids, MILESTONE_A, 1), [MILESTONE_B, MILESTONE_A, 'm3'])
  assert.deepEqual(moveMilestoneIds(ids, MILESTONE_A, -1), null)
  assert.deepEqual(moveMilestoneIds(ids, 'm3', 1), null)
  assert.deepEqual(repositionMilestoneIds(ids, 'm3', MILESTONE_A), ['m3', MILESTONE_A, MILESTONE_B])
  assert.equal(repositionMilestoneIds(ids, MILESTONE_A, MILESTONE_A), null)
  assert.equal(repositionMilestoneIds(ids, 'unknown', MILESTONE_A), null)
})

test('progress visualization uses backend-calculated percentages without inventing values', () => {
  const active = workspace()
  assert.deepEqual(backendProgress(active), active.progress)
  assert.deepEqual(backendProgress(null), {
    percent: 0,
    objectives: { total: 0, notStarted: 0, inProgress: 0, completed: 0, percent: 0 },
    milestones: { total: 0, completed: 0, percent: 0 }
  })
  assert.equal(exchangeStatusLabel('accepted'), 'Accepted')
  assert.equal(exchangeStatusTone('completed'), 'lavender')
  assert.equal(objectiveStatusLabel('in_progress'), 'In Progress')
  assert.equal(objectiveStatusTone('completed'), 'success')
})

test('API errors map to clear 401, 403, 404 and 409 guidance', () => {
  const unauthorized = formatWorkspaceError(new ApiError('Invalid or expired token', { status: 401 }))
  assert.equal(unauthorized.title, 'Sign in required')
  assert.match(unauthorized.message, /sign in again/i)

  const forbidden = formatWorkspaceError(
    new ApiError('Only the objective owner can modify this objective', { status: 403 })
  )
  assert.equal(forbidden.status, 403)
  assert.match(forbidden.message, /objective owner/)

  const notFound = formatWorkspaceError(
    new ApiError('Learning workspace not found', { status: 404 })
  )
  assert.equal(notFound.status, 404)
  assert.match(notFound.message, /not found/i)

  const readOnly = formatWorkspaceError(
    new ApiError('Learning workspace is read-only for completed exchanges', { status: 409 })
  )
  assert.equal(readOnly.title, 'Read-only workspace')
  assert.match(readOnly.message, /completed/i)

  const unavailable = formatWorkspaceError(
    new ApiError('Learning workspaces are available only for accepted exchanges', { status: 409 })
  )
  assert.equal(unavailable.title, 'Workspace unavailable')
  assert.match(unavailable.message, /accepted exchanges/)

  const validation = formatWorkspaceError(
    new ApiError('Invalid request data', {
      status: 400,
      details: [{ path: ['body', 'title'], message: 'Title must be at least 2 characters' }]
    })
  )
  assert.match(validation.message, /Title must be at least 2 characters/)
})
