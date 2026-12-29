const { Schema, model } = require('mongoose')
const {
  LEARNING_OBJECTIVE_STATUSES
} = require('../utils/constants')

const descriptionSchema = {
  type: String,
  default: '',
  trim: true,
  maxlength: 1000
}

const targetDateSchema = {
  type: String,
  default: null,
  match: /^\d{4}-\d{2}-\d{2}$/
}

const titleSchema = {
  type: String,
  required: true,
  trim: true,
  minlength: 2,
  maxlength: 120
}

const learningObjectiveSchema = new Schema(
  {
    owner: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: titleSchema,
    description: descriptionSchema,
    targetDate: targetDateSchema,
    status: {
      type: String,
      enum: LEARNING_OBJECTIVE_STATUSES,
      default: 'not_started'
    },
    completedAt: {
      type: Date,
      default: null
    }
  },
  { timestamps: true }
)

const learningMilestoneSchema = new Schema(
  {
    participant: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    title: titleSchema,
    description: descriptionSchema,
    targetDate: targetDateSchema,
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: {
      type: Date,
      default: null
    },
    order: {
      type: Number,
      required: true,
      min: 0
    }
  },
  { timestamps: true }
)

const learningWorkspaceSchema = new Schema(
  {
    exchangeRequest: {
      type: Schema.Types.ObjectId,
      ref: 'ExchangeRequest',
      required: true
    },
    participants: {
      type: [
        {
          type: Schema.Types.ObjectId,
          ref: 'User',
          required: true
        }
      ],
      required: true,
      validate: {
        validator: (values) =>
          values.length === 2 && values[0].toString() !== values[1].toString(),
        message: 'participants must contain two distinct users'
      }
    },
    title: {
      ...titleSchema,
      default: 'Learning Workspace'
    },
    description: descriptionSchema,
    objectives: {
      type: [learningObjectiveSchema],
      default: []
    },
    milestones: {
      type: [learningMilestoneSchema],
      default: []
    }
  },
  { timestamps: true }
)

learningWorkspaceSchema.index({ exchangeRequest: 1 }, { unique: true })
learningWorkspaceSchema.index({ participants: 1, updatedAt: -1 })

const removeVersion = (document, returnedObject) => {
  returnedObject.id = returnedObject._id.toString()
  delete returnedObject._id
  delete returnedObject.__v
  return returnedObject
}

learningWorkspaceSchema.set('toJSON', { transform: removeVersion })
learningWorkspaceSchema.set('toObject', { transform: removeVersion })
learningObjectiveSchema.set('toJSON', { transform: removeVersion })
learningObjectiveSchema.set('toObject', { transform: removeVersion })
learningMilestoneSchema.set('toJSON', { transform: removeVersion })
learningMilestoneSchema.set('toObject', { transform: removeVersion })

const LearningWorkspace = model('LearningWorkspace', learningWorkspaceSchema)

module.exports = LearningWorkspace
