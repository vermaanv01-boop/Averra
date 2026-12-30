import api from './api.js'

const PROGRESS_KEYS = ['from', 'to', 'page', 'limit']
const ACTIVITY_KEYS = ['from', 'to', 'type', 'page', 'limit', 'sort']

function queryParams(values = {}, keys) {
  const clean = {}
  keys.forEach((key) => {
    const value = values[key]
    if (value === undefined || value === null || value === '') return
    if (key === 'page' || key === 'limit') {
      const number = Number(value)
      if (Number.isFinite(number) && number > 0) {
        clean[key] = key === 'limit' ? Math.min(50, Math.floor(number)) : Math.floor(number)
      }
      return
    }
    if (key === 'sort' && value !== 'newest' && value !== 'oldest') return
    clean[key] = value
  })
  return clean
}

export function createAnalyticsService(client = api) {
  return {
    getOverview: () => client.get('/analytics/overview'),
    getLearningProgress: (params = {}) =>
      client.get('/analytics/learning-progress', { params: queryParams(params, PROGRESS_KEYS) }),
    getTeachingContributions: () => client.get('/analytics/teaching-contributions'),
    getActivity: (params = {}) =>
      client.get('/analytics/activity', { params: queryParams(params, ACTIVITY_KEYS) })
  }
}

export const analyticsService = createAnalyticsService()
