const { Schema, model } = require('mongoose')

const sessionNoteSchema = new Schema(
  {
    workspace: {
      type: Schema.Types.ObjectId,
      ref: 'LearningWorkspace',
      required: true,
      index: true
    },
    session: {
      type: Schema.Types.ObjectId,
      ref: 'Session',
      required: true,
      index: true
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    content: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 5000
    }
  },
  { timestamps: true }
)

sessionNoteSchema.index({ workspace: 1, session: 1, createdAt: 1, _id: 1 })
sessionNoteSchema.index({ session: 1, author: 1 })
sessionNoteSchema.index({ workspace: 1, author: 1 })
sessionNoteSchema.index({ author: 1, createdAt: -1 })

const removeVersion = (document, returnedObject) => {
  returnedObject.id = returnedObject._id.toString()
  delete returnedObject._id
  delete returnedObject.__v
  return returnedObject
}

sessionNoteSchema.set('toJSON', { transform: removeVersion })
sessionNoteSchema.set('toObject', { transform: removeVersion })

const SessionNote = model('SessionNote', sessionNoteSchema)

module.exports = SessionNote
