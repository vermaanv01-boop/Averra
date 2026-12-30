const { Schema, model } = require('mongoose')
const { LEARNING_RESOURCE_TYPES } = require('../utils/constants')
const { MAX_RESOURCE_URL_LENGTH, isValidResourceUrl } = require('../utils/url')

const learningResourceSchema = new Schema(
  {
    workspace: {
      type: Schema.Types.ObjectId,
      ref: 'LearningWorkspace',
      required: true,
      index: true
    },
    author: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 120
    },
    description: {
      type: String,
      default: '',
      trim: true,
      maxlength: 1000
    },
    type: {
      type: String,
      enum: LEARNING_RESOURCE_TYPES,
      required: true,
      default: 'link'
    },
    url: {
      type: String,
      default: '',
      trim: true,
      maxlength: MAX_RESOURCE_URL_LENGTH,
      validate: {
        validator: function (value) {
          return isValidResourceUrl(this.type, value)
        },
        message: 'url must be a valid http or https URL for this resource type'
      }
    }
  },
  { timestamps: true }
)

learningResourceSchema.index({ workspace: 1, createdAt: -1, _id: -1 })
learningResourceSchema.index({ workspace: 1, type: 1, createdAt: -1 })
learningResourceSchema.index({ workspace: 1, author: 1 })
learningResourceSchema.index({ author: 1, createdAt: -1 })

const removeVersion = (document, returnedObject) => {
  returnedObject.id = returnedObject._id.toString()
  delete returnedObject._id
  delete returnedObject.__v
  return returnedObject
}

learningResourceSchema.set('toJSON', { transform: removeVersion })
learningResourceSchema.set('toObject', { transform: removeVersion })

const LearningResource = model('LearningResource', learningResourceSchema)

module.exports = LearningResource
