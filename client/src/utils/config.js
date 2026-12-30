const env = import.meta.env || {}

export const API_BASE_URL = (env.VITE_API_URL || '').trim().replace(/\/+$/, '')

export const API_PREFIX = '/api'

export const SOCKET_URL = (env.VITE_SOCKET_URL || API_BASE_URL || '').trim().replace(/\/+$/, '')

export const isSocketConfigured = Boolean(SOCKET_URL)

export const isApiConfigured = Boolean(API_BASE_URL)

export const APP_NAME = 'Averra'
