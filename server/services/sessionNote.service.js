const SessionNote = require('../models/SessionNote')
const Session = require('../models/Session')
const AppError = require('../utils/AppError')
const { buildPagination } = require('../utils/pagination')
const { SESSION_NOTE_WRITABLE_STATUSES } = require('../utils/constants')
const {
  idOf,
  toUserSummary,
  getAuthorizedWorkspace,
  loadMutableWorkspace
} = require('./learningWorkspace.service')

const toNoteDto = (note) => ({
  id: note._id.toString(),
  workspace: idOf(note.workspace),
  session: idOf(note.session),
  author: toUserSummary(note.author) || idOf(note.author),
  content: note.content,
  createdAt: note.createdAt,
  updatedAt: note.updatedAt
})

const assertSessionForWorkspace = async (sessionId, workspace) => {
  const session = await Session.findById(sessionId).lean()
  if (!session) {
    throw new AppError('Session not found', 404)
  }

  const sessionParticipants = (session.participants || []).map(idOf).sort()
  const workspaceParticipants = (workspace.participants || []).map(idOf).sort()

  if (
    idOf(session.exchangeRequest) !== idOf(workspace.exchangeRequest) ||
    sessionParticipants.length !== workspaceParticipants.length ||
    sessionParticipants.some((id, index) => id !== workspaceParticipants[index])
  ) {
    throw new AppError('Session does not belong to this workspace', 400)
  }

  return session
}

const assertSessionWritable = (session) => {
  if (!SESSION_NOTE_WRITABLE_STATUSES.includes(session.status)) {
    throw new AppError(`Session notes are not available for ${session.status} sessions`, 409)
  }
}

const findNote = async (workspace, sessionId, noteId) => {
  const note = await SessionNote.findOne({
    _id: noteId,
    workspace: workspace._id,
    session: sessionId
  })

  if (!note) {
    throw new AppError('Session note not found', 404)
  }

  return note
}

const assertAuthor = (note, userId) => {
  if (idOf(note.author) !== userId.toString()) {
    throw new AppError('Only the note author can modify this note', 403)
  }
}

const getNoteDtoById = async (noteId) => {
  const note = await SessionNote.findById(noteId)
    .populate('author', 'name username profileImage')
    .lean()

  return toNoteDto(note)
}

const paginateNotes = async (filter, { page, limit }) => {
  const [notes, total] = await Promise.all([
    SessionNote.find(filter)
      .populate('author', 'name username profileImage')
      .sort({ createdAt: 1, _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    SessionNote.countDocuments(filter)
  ])

  return {
    notes: notes.map(toNoteDto),
    pagination: buildPagination(page, limit, total)
  }
}

const listNotesForWorkspace = async (userId, workspaceId, query) => {
  const workspace = await getAuthorizedWorkspace(userId, workspaceId, 'read')
  const filter = { workspace: workspace._id }

  if (query.sessionId) {
    const session = await assertSessionForWorkspace(query.sessionId, workspace)
    filter.session = session._id
  }

  return paginateNotes(filter, query)
}

const listNotesForSession = async (userId, workspaceId, sessionId, query) => {
  const workspace = await getAuthorizedWorkspace(userId, workspaceId, 'read')
  const session = await assertSessionForWorkspace(sessionId, workspace)

  return paginateNotes({ workspace: workspace._id, session: session._id }, query)
}

const getNoteForUser = async (userId, workspaceId, sessionId, noteId) => {
  const workspace = await getAuthorizedWorkspace(userId, workspaceId, 'read')
  const session = await assertSessionForWorkspace(sessionId, workspace)

  const note = await SessionNote.findOne({
    _id: noteId,
    workspace: workspace._id,
    session: session._id
  })
    .populate('author', 'name username profileImage')
    .lean()

  if (!note) {
    throw new AppError('Session note not found', 404)
  }

  return toNoteDto(note)
}

const createNote = async (userId, workspaceId, sessionId, payload) => {
  const workspace = await loadMutableWorkspace(userId, workspaceId)
  const session = await assertSessionForWorkspace(sessionId, workspace)
  assertSessionWritable(session)

  const note = await SessionNote.create({
    workspace: workspace._id,
    session: session._id,
    author: userId,
    content: payload.content
  })

  return getNoteDtoById(note._id)
}

const updateNote = async (userId, workspaceId, sessionId, noteId, payload) => {
  const workspace = await loadMutableWorkspace(userId, workspaceId)
  const session = await assertSessionForWorkspace(sessionId, workspace)
  assertSessionWritable(session)

  const note = await findNote(workspace, session._id, noteId)
  assertAuthor(note, userId)

  if ('content' in payload) note.content = payload.content
  await note.save()

  return getNoteDtoById(note._id)
}

const deleteNote = async (userId, workspaceId, sessionId, noteId) => {
  const workspace = await loadMutableWorkspace(userId, workspaceId)
  const session = await assertSessionForWorkspace(sessionId, workspace)
  assertSessionWritable(session)

  const note = await findNote(workspace, session._id, noteId)
  assertAuthor(note, userId)

  await note.deleteOne()
  return { deleted: true, id: noteId }
}

module.exports = {
  listNotesForWorkspace,
  listNotesForSession,
  getNoteForUser,
  createNote,
  updateNote,
  deleteNote
}
