import assert from 'node:assert/strict'
import test from 'node:test'
import { createLearningResourceService } from '../src/services/learningResource.service.js'
import { ApiError } from '../src/utils/errors.js'
import { workspaceAccess } from '../src/utils/learningWorkspace.js'
import {
  LEARNING_RESOURCE_TYPES,
  LEARNING_RESOURCE_URL_REQUIRED_TYPES,
  RESOURCE_LIMITS,
  buildResourcePayload,
  canModifyResource,
  formatContentError,
  isResourceCreator,
  isSafeResourceUrl,
  validateResourceForm
} from '../src/utils/learningWorkspaceContent.js'

const ME = '507f1f77bcf86cd799439011'
const PARTNER = '507f1f77bcf86cd799439012'
const WORKSPACE_ID = '507f1f77bcf86cd799439020'
const RESOURCE_ID = '507f1f77bcf86cd799439030'

function mockClient() {
  const calls = []
  const client = {}
  for (const method of ['get', 'post', 'patch', 'delete']) {
    client[method] = (url, config) => {
      calls.push({ method, url, config })
      return Promise.resolve({ resource: { id: RESOURCE_ID } })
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

function resource(overrides = {}) {
  return {
    id: RESOURCE_ID,
    workspace: WORKSPACE_ID,
    author: { id: ME, name: 'Me', username: 'me' },
    title: 'Spanish conjugation guide',
    description: 'Regular verbs',
    type: 'link',
    url: 'https://example.com/guide',
    ...overrides
  }
}

test('resource service uses the exact backend endpoints and whitelists request bodies', async () => {
  const { client, calls } = mockClient()
  const service = createLearningResourceService(client)

  await service.list(WORKSPACE_ID, {
    page: '2',
    limit: '8',
    type: 'video',
    q: ' Spanish ',
    sort: 'title',
    bogus: 'drop'
  })
  await service.getById(WORKSPACE_ID, RESOURCE_ID)
  await service.create(WORKSPACE_ID, {
    title: '  Guide  ',
    description: ' Notes ',
    type: 'article',
    url: 'https://example.com',
    author: 'spoofed'
  })
  await service.update(WORKSPACE_ID, RESOURCE_ID, {
    title: 'Updated',
    description: '',
    type: 'other',
    url: '',
    workspace: 'spoofed'
  })
  await service.remove(WORKSPACE_ID, RESOURCE_ID)

  assert.deepEqual(calls.map((call) => `${call.method} ${call.url}`), [
    `get /learning-workspaces/${WORKSPACE_ID}/resources`,
    `get /learning-workspaces/${WORKSPACE_ID}/resources/${RESOURCE_ID}`,
    `post /learning-workspaces/${WORKSPACE_ID}/resources`,
    `patch /learning-workspaces/${WORKSPACE_ID}/resources/${RESOURCE_ID}`,
    `delete /learning-workspaces/${WORKSPACE_ID}/resources/${RESOURCE_ID}`
  ])

  assert.deepEqual(calls[0].config, {
    params: { page: 2, limit: 8, type: 'video', q: ' Spanish ', sort: 'title' }
  })
  assert.deepEqual(calls[2].config, {
    title: '  Guide  ',
    description: ' Notes ',
    type: 'article',
    url: 'https://example.com'
  })
  assert.deepEqual(calls[3].config, {
    title: 'Updated',
    description: '',
    type: 'other',
    url: ''
  })
})

test('resource service encodes identifiers and preserves ApiError statuses', async () => {
  const { client, calls } = mockClient()
  const service = createLearningResourceService(client)
  await service.getById('id/with space', 'sub/id')
  assert.equal(calls[0].url, '/learning-workspaces/id%2Fwith%20space/resources/sub%2Fid')

  const errors = [
    new ApiError('Authentication required', { status: 401 }),
    new ApiError('Only the resource creator can modify this resource', { status: 403 }),
    new ApiError('Learning resource not found', { status: 404 }),
    new ApiError('Learning workspace is read-only for completed exchanges', { status: 409 })
  ]
  let index = 0
  const failing = {
    get: () => Promise.reject(errors[index++]),
    post: () => Promise.reject(errors[index++]),
    patch: () => Promise.reject(errors[index++]),
    delete: () => Promise.reject(errors[index++])
  }
  const failingService = createLearningResourceService(failing)

  for (const expected of errors) {
    await assert.rejects(() => failingService.getById(WORKSPACE_ID, RESOURCE_ID), (error) => {
      assert.equal(error.status, expected.status)
      assert.equal(error.message, expected.message)
      return true
    })
  }
})

test('resource types, URL safety and validation mirror the backend contract', () => {
  assert.deepEqual(LEARNING_RESOURCE_TYPES, [
    'link',
    'document',
    'video',
    'repository',
    'article',
    'other'
  ])
  assert.deepEqual(LEARNING_RESOURCE_URL_REQUIRED_TYPES, [
    'link',
    'document',
    'video',
    'repository',
    'article'
  ])
  assert.equal(RESOURCE_LIMITS.title.min, 2)
  assert.equal(RESOURCE_LIMITS.title.max, 120)
  assert.equal(RESOURCE_LIMITS.description.max, 1000)
  assert.equal(RESOURCE_LIMITS.url.max, 2048)

  assert.equal(isSafeResourceUrl('https://example.com/guide'), true)
  assert.equal(isSafeResourceUrl('http://example.com'), true)
  assert.equal(isSafeResourceUrl('javascript:alert(1)'), false)
  assert.equal(isSafeResourceUrl('https://user:pass@example.com'), false)
  assert.equal(isSafeResourceUrl('https://example.com/a b'), false)
  assert.equal(isSafeResourceUrl('https://example.com\\path'), false)

  assert.deepEqual(
    validateResourceForm({
      title: 'Guide',
      description: '',
      type: 'article',
      url: 'https://example.com'
    }),
    {}
  )
  assert.deepEqual(validateResourceForm({ title: 'Notes', type: 'other', url: '' }), {})
  assert.ok(validateResourceForm({ title: 'x', type: 'link', url: 'https://example.com' }).title)
  assert.ok(validateResourceForm({ title: 'Guide', type: 'link', url: '' }).url)
  assert.ok(validateResourceForm({ title: 'Guide', type: 'other', url: 'ftp://example.com' }).url)
  assert.ok(validateResourceForm({ title: 'Guide', type: 'unknown', url: '' }).type)

  assert.deepEqual(
    buildResourcePayload({ title: '  Guide  ', description: '  Info  ', type: 'video', url: ' https://example.com ' }),
    { title: 'Guide', description: 'Info', type: 'video', url: 'https://example.com' }
  )
})

test('resource edits require creator ownership and an active readable exchange', () => {
  const active = workspace()
  const access = workspaceAccess(active, ME)
  const mine = resource()
  const theirs = resource({ author: { id: PARTNER, name: 'Partner' } })
  const legacyAuthor = resource({ author: PARTNER })

  assert.equal(isResourceCreator(mine, ME), true)
  assert.equal(isResourceCreator(theirs, ME), false)
  assert.equal(isResourceCreator(legacyAuthor, PARTNER), true)
  assert.equal(canModifyResource(mine, ME, access), true)
  assert.equal(canModifyResource(theirs, ME, access), false)
  assert.equal(canModifyResource(theirs, PARTNER, workspaceAccess(active, PARTNER)), true)

  const readOnly = workspaceAccess({ ...active, exchangeRequest: { status: 'completed' } }, ME)
  assert.equal(canModifyResource(mine, ME, readOnly), false)
})

test('resource error formatting covers 401, 403, 404, 409 and validation details', () => {
  const unauthorized = formatContentError(new ApiError('Invalid token', { status: 401 }))
  assert.equal(unauthorized.title, 'Sign in required')

  const forbidden = formatContentError(
    new ApiError('Only the resource creator can modify this resource', { status: 403 })
  )
  assert.equal(forbidden.status, 403)
  assert.match(forbidden.message, /creator/)

  const notFound = formatContentError(new ApiError('Learning resource not found', { status: 404 }))
  assert.equal(notFound.status, 404)

  const readOnly = formatContentError(
    new ApiError('Learning workspace is read-only for completed exchanges', { status: 409 })
  )
  assert.equal(readOnly.title, 'Read-only workspace')

  const validation = formatContentError(
    new ApiError('Invalid request data', {
      status: 400,
      details: [{ path: 'url', message: 'URL must be a valid http or https link' }]
    })
  )
  assert.match(validation.message, /valid http or https link/)
})
