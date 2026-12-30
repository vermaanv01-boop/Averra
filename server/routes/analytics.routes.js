const express = require('express')
const protect = require('../middleware/protect')
const validate = require('../middleware/validate')
const {
  analyticsOverviewSchema,
  analyticsProgressSchema,
  analyticsTeachingSchema,
  analyticsActivitySchema
} = require('../validators/analytics.validator')
const {
  overview,
  learningProgress,
  teachingContributions,
  activity
} = require('../controllers/analytics.controller')

const router = express.Router()

router.use(protect)

router.get('/overview', validate(analyticsOverviewSchema, 'query'), overview)
router.get('/learning-progress', validate(analyticsProgressSchema, 'query'), learningProgress)
router.get('/teaching-contributions', validate(analyticsTeachingSchema, 'query'), teachingContributions)
router.get('/activity', validate(analyticsActivitySchema, 'query'), activity)

module.exports = router
