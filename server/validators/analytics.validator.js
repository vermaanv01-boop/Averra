const { z } = require('zod')
const { isValidCalendarDate } = require('../utils/dateTime')
const { ACTIVITY_EVENT_TYPES } = require('../utils/analytics')

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format')
  .refine(isValidCalendarDate, 'Enter a real calendar date')

const paginationShape = {
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(10)
}

const dateRangeShape = {
  from: dateSchema.optional(),
  to: dateSchema.optional()
}

const validDateRange = (data) => !data.from || !data.to || data.from <= data.to

const analyticsOverviewSchema = z.object({}).strict()

const analyticsProgressSchema = z
  .object({
    ...dateRangeShape,
    ...paginationShape
  })
  .strict()
  .refine(validDateRange, {
    message: 'from must be on or before to',
    path: ['from']
  })

const analyticsTeachingSchema = z.object({}).strict()

const analyticsActivitySchema = z
  .object({
    ...dateRangeShape,
    type: z.enum(ACTIVITY_EVENT_TYPES).optional(),
    ...paginationShape,
    sort: z.enum(['newest', 'oldest']).default('newest')
  })
  .strict()
  .refine(validDateRange, {
    message: 'from must be on or before to',
    path: ['from']
  })

module.exports = {
  analyticsOverviewSchema,
  analyticsProgressSchema,
  analyticsTeachingSchema,
  analyticsActivitySchema
}
