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

module.exports = router
