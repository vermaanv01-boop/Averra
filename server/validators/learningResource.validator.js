const { z } = require('zod')
const { objectIdSchema, idParamSchema } = require('./common.validator')
const { isSafeExternalUrl, isValidResourceUrl, MAX_RESOURCE_URL_LENGTH } = require('../utils/url')
const { LEARNING_RESOURCE_TYPES } = require('../utils/constants')

const titleSchema = z.string().trim().min(2, 'Title must be at least 2 characters').max(120)
const descriptionSchema = z.string().trim().max(1000)
const resourceTypeSchema = z.enum(LEARNING_RESOURCE_TYPES)
const urlSchema = z
  .string()
  .trim()
  .max(MAX_RESOURCE_URL_LENGTH)
  .refine((value) => !value || isSafeExternalUrl(value), 'Enter a valid http or https URL')

const optionalQueryValue = (schema) =>
  z.preprocess(
    (value) => (value === '' || value === undefined ? undefined : value),
    schema.optional()
  )

const createResourceSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema.optional().default(''),
    type: resourceTypeSchema.optional().default('link'),
    url: urlSchema.optional().default('')
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!isValidResourceUrl(data.type, data.url)) {
      ctx.addIssue({
        code: 'custom',
        path: ['url'],
        message: 'Enter a valid http or https URL for this resource type'
      })
    }
  })

const updateResourceSchema = z
  .object({
    title: titleSchema.optional(),
    description: descriptionSchema.optional(),
    type: resourceTypeSchema.optional(),
    url: urlSchema.optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one resource field is required'
  })

const listResourcesSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(10),
    type: optionalQueryValue(resourceTypeSchema),
    q: optionalQueryValue(z.string().trim().max(100)),
    sort: optionalQueryValue(z.enum(['newest', 'oldest', 'title'])).default('newest')
  })
  .strict()

const resourceParamSchema = z
  .object({
    id: objectIdSchema,
    resourceId: objectIdSchema
  })
  .strict()

module.exports = {
  idParamSchema,
  createResourceSchema,
  updateResourceSchema,
  listResourcesSchema,
  resourceParamSchema
}
