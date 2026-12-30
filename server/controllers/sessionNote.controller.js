const sessionNoteService = require('../services/sessionNote.service')
const asyncHandler = require('../utils/asyncHandler')
const { sendSuccess } = require('../utils/httpResponse')

const listForWorkspace = asyncHandler(async (req, res) => {
  const result = await sessionNoteService.listNotesForWorkspace(
    req.user.id,
    req.params.id,
    req.query
  )
  sendSuccess(res, result)
})

const listForSession = asyncHandler(async (req, res) => {
  const result = await sessionNoteService.listNotesForSession(
    req.user.id,
    req.params.id,
    req.params.sessionId,
    req.query
  )
  sendSuccess(res, result)
})

const getOne = asyncHandler(async (req, res) => {
  const note = await sessionNoteService.getNoteForUser(
    req.user.id,
    req.params.id,
    req.params.sessionId,
    req.params.noteId
  )
  sendSuccess(res, { note })
})

const create = asyncHandler(async (req, res) => {
  const note = await sessionNoteService.createNote(
    req.user.id,
    req.params.id,
    req.params.sessionId,
    req.body
  )
  sendSuccess(res, { note }, 201)
})

const update = asyncHandler(async (req, res) => {
  const note = await sessionNoteService.updateNote(
    req.user.id,
    req.params.id,
    req.params.sessionId,
    req.params.noteId,
    req.body
  )
  sendSuccess(res, { note })
})

const remove = asyncHandler(async (req, res) => {
  const result = await sessionNoteService.deleteNote(
    req.user.id,
    req.params.id,
    req.params.sessionId,
    req.params.noteId
  )
  sendSuccess(res, result)
})

module.exports = { listForWorkspace, listForSession, getOne, create, update, remove }
