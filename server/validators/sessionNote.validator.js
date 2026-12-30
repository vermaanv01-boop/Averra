const { z } = require('zod')
const { objectIdSchema, idParamSchema } = require('./common.validator')

const noteContentSchema = z
  .string()
  .trim()
  .min(1, 'Note content is required')
  .max(5000, 'Note content must be 5000 characters or fewer')

const createNoteSchema = z
  .object({
    content: noteContentSchema
  })
  .strict()

const updateNoteSchema = z
  .object({
    content: noteContentSchema.optional()
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one note field is required'
  })

const listNotesSchema = z
  .object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
    sessionId: z.preprocess(
      (value) => (value === '' || value === undefined ? undefined : value),
      objectIdSchema.optional()
    )
  })
  .strict()

const sessionNotesParamSchema = z
  .object({
    id: objectIdSchema,
    sessionId: objectIdSchema
  })
  .strict()

const noteParamSchema = z
  .object({
    id: objectIdSchema,
    sessionId: objectIdSchema,
    noteId: objectIdSchema
  })
  .strict()

module.exports = {
  idParamSchema,
  createNoteSchema,
  updateNoteSchema,
  listNotesSchema,
  sessionNotesParamSchema,
  noteParamSchema
}
