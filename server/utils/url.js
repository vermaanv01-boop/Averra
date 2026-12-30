const AppError = require('./AppError')
const { LEARNING_RESOURCE_URL_REQUIRED_TYPES } = require('./constants')

const MAX_RESOURCE_URL_LENGTH = 2048

const isSafeExternalUrl = (value) => {
  if (typeof value !== 'string') return false

  const trimmed = value.trim()
  if (!trimmed || trimmed.length > MAX_RESOURCE_URL_LENGTH) return false
  if (/[\s\u0000-\u001f\u007f\\]/.test(trimmed)) return false

  let parsed
  try {
    parsed = new URL(trimmed)
  } catch {
    return false
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false
  if (parsed.username || parsed.password) return false
  return Boolean(parsed.hostname)
}

const isValidResourceUrl = (type, url) => {
  if (!url) return !LEARNING_RESOURCE_URL_REQUIRED_TYPES.includes(type)
  return isSafeExternalUrl(url)
}

const assertValidResourceUrl = (type, url) => {
  if (isValidResourceUrl(type, url)) return

  const message = LEARNING_RESOURCE_URL_REQUIRED_TYPES.includes(type)
    ? 'Enter a valid http or https URL for this resource type'
    : 'Enter a valid http or https URL'

  throw new AppError(message, 400, [{ path: 'url', message }])
}

module.exports = {
  MAX_RESOURCE_URL_LENGTH,
  isSafeExternalUrl,
  isValidResourceUrl,
  assertValidResourceUrl
}
