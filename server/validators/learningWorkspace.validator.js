const { z } = require('zod')
const { objectIdSchema, idParamSchema } = require('./common.validator')
const { isValidCalendarDate } = require('../utils/dateTime')
const { LEARNING_OBJECTIVE_STATUSES } = require('../utils/constants')

const titleSchema = z.string().trim().min(2, 'Title must be at least 2 characters').max(120)
const descriptionSchema = z.string().trim().max(1000)
const targetDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
  .refine(isValidCalendarDate, 'Enter a real calendar date')
  .nullable()

const ensureWorkspaceSchema = z
  .object({
    exchangeRequestId: objectIdSchema
  })
  .strict()

const updateWorkspaceSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one workspace field is required'
  })

const createObjectiveSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.optional().default(''),
    targetDate: targetDateSchema.optional().default(null),
    status: z.enum(LEARNING_OBJECTIVE_STATUSES).optional().default('not_started')
  })
  .strict()

const updateObjectiveSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    targetDate: targetDateSchema.optional(),
    status: z.enum(LEARNING_OBJECTIVE_STATUSES).optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one objective field is required'
  })

const createMilestoneSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.optional().default(''),
    targetDate: targetDateSchema.optional().default(null),
    participantId: objectIdSchema.optional(),
    completed: z.boolean().optional().default(false)
  })
  .strict()

const updateMilestoneSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    targetDate: targetDateSchema.optional(),
    participantId: objectIdSchema.optional(),
    completed: z.boolean().optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one milestone field is required'
  })

const reorderMilestonesSchema = z
  .object({
    milestoneIds: z.array(objectIdSchema).min(1).max(100)
  })
  .strict()

const objectiveParamSchema = z
  .object({
    id: objectIdSchema,
    objectiveId: objectIdSchema
  })
  .strict()

const milestoneParamSchema = z
  .object({
    id: objectIdSchema,
    milestoneId: objectIdSchema
  })
  .strict()

const listWorkspacesSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10)
  })
  .strict()

const exchangeParamSchema = z
  .object({
    exchangeRequestId: objectIdSchema
  })
  .strict()

module.exports = {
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
}
