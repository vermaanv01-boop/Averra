const express = require('express')
const validate = require('../middleware/validate')
const protect = require('../middleware/protect')
const {
  idParamSchema,
  exchangeParamSchema,
  ensureWorkspaceSchema,
  updateWorkspaceSchema,
  createObjectiveSchema,
  updateObjectiveSchema,
  createMilestoneSchema,
  updateMilestoneSchema,
  reorderMilestonesSchema,
  objectiveParamSchema,
  milestoneParamSchema,
  listWorkspacesSchema
} = require('../validators/learningWorkspace.validator')
const {
  createResourceSchema,
  updateResourceSchema,
  listResourcesSchema,
  resourceParamSchema
} = require('../validators/learningResource.validator')
const {
  createNoteSchema,
  updateNoteSchema,
  listNotesSchema,
  sessionNotesParamSchema,
  noteParamSchema
} = require('../validators/sessionNote.validator')
const {
  initialize,
  getByExchange,
  list,
  getOne,
  update,
  createObjective,
  updateObjective,
  deleteObjective,
  createMilestone,
  updateMilestone,
  deleteMilestone,
  reorderMilestones
} = require('../controllers/learningWorkspace.controller')
const {
  list: listResources,
  getOne: getResource,
  create: createResource,
  update: updateResource,
  remove: deleteResource
} = require('../controllers/learningResource.controller')
const {
  listForWorkspace: listWorkspaceNotes,
  listForSession: listSessionNotes,
  getOne: getNote,
  create: createNote,
  update: updateNote,
  remove: deleteNote
} = require('../controllers/sessionNote.controller')

const router = express.Router()

router.use(protect)

router.post('/', validate(ensureWorkspaceSchema), initialize)
router.get('/', validate(listWorkspacesSchema, 'query'), list)
router.get('/exchange/:exchangeRequestId', validate(exchangeParamSchema, 'params'), getByExchange)
router.get('/:id', validate(idParamSchema, 'params'), getOne)
router.patch('/:id', validate(idParamSchema, 'params'), validate(updateWorkspaceSchema), update)

router.post(
  '/:id/objectives',
  validate(idParamSchema, 'params'),
  validate(createObjectiveSchema),
  createObjective
)
router.patch(
  '/:id/objectives/:objectiveId',
  validate(objectiveParamSchema, 'params'),
  validate(updateObjectiveSchema),
  updateObjective
)
router.delete(
  '/:id/objectives/:objectiveId',
  validate(objectiveParamSchema, 'params'),
  deleteObjective
)

router.post(
  '/:id/milestones',
  validate(idParamSchema, 'params'),
  validate(createMilestoneSchema),
  createMilestone
)
router.patch(
  '/:id/milestones/reorder',
  validate(idParamSchema, 'params'),
  validate(reorderMilestonesSchema),
  reorderMilestones
)
router.patch(
  '/:id/milestones/:milestoneId',
  validate(milestoneParamSchema, 'params'),
  validate(updateMilestoneSchema),
  updateMilestone
)
router.delete(
  '/:id/milestones/:milestoneId',
  validate(milestoneParamSchema, 'params'),
  deleteMilestone
)

router.get(
  '/:id/resources',
  validate(idParamSchema, 'params'),
  validate(listResourcesSchema, 'query'),
  listResources
)
router.post(
  '/:id/resources',
  validate(idParamSchema, 'params'),
  validate(createResourceSchema),
  createResource
)
router.get(
  '/:id/resources/:resourceId',
  validate(resourceParamSchema, 'params'),
  getResource
)
router.patch(
  '/:id/resources/:resourceId',
  validate(resourceParamSchema, 'params'),
  validate(updateResourceSchema),
  updateResource
)
router.delete(
  '/:id/resources/:resourceId',
  validate(resourceParamSchema, 'params'),
  deleteResource
)

router.get(
  '/:id/notes',
  validate(idParamSchema, 'params'),
  validate(listNotesSchema, 'query'),
  listWorkspaceNotes
)
router.get(
  '/:id/sessions/:sessionId/notes',
  validate(sessionNotesParamSchema, 'params'),
  validate(listNotesSchema, 'query'),
  listSessionNotes
)
router.post(
  '/:id/sessions/:sessionId/notes',
  validate(sessionNotesParamSchema, 'params'),
  validate(createNoteSchema),
  createNote
)
router.get(
  '/:id/sessions/:sessionId/notes/:noteId',
  validate(noteParamSchema, 'params'),
  getNote
)
router.patch(
  '/:id/sessions/:sessionId/notes/:noteId',
  validate(noteParamSchema, 'params'),
  validate(updateNoteSchema),
  updateNote
)
router.delete(
  '/:id/sessions/:sessionId/notes/:noteId',
  validate(noteParamSchema, 'params'),
  deleteNote
)

module.exports = router
