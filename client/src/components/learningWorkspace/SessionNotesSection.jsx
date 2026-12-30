import { useCallback, useEffect, useState } from 'react'
import { NotebookPen, Plus, RefreshCw } from 'lucide-react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import Select from '../ui/Select.jsx'
import Spinner from '../ui/Spinner.jsx'
import StatusBadge from '../sessions/StatusBadge.jsx'
import Pagination from '../discovery/Pagination.jsx'
import useSessionActions from '../../hooks/useSessionActions.js'
import { sessionNoteService, sessionService } from '../../services/index.js'
import {
  canWriteSessionNotes,
  formatContentError,
  formatDateTime,
  sessionsForWorkspace
} from '../../utils/learningWorkspaceContent.js'
import NoteCard from './NoteCard.jsx'
import NoteEditor from './NoteEditor.jsx'
import WorkspaceConfirmDialog from './WorkspaceConfirmDialog.jsx'

const PAGE_LIMIT = 10
const MAX_SESSION_PAGES = 10

async function loadWorkspaceSessions(workspace) {
  const collected = []
  for (let page = 1; page <= MAX_SESSION_PAGES; page += 1) {
    const result = await sessionService.list({ page, limit: 50, sort: 'latest' })
    collected.push(...(result?.sessions || []))
    if (!result?.pagination?.hasNext) break
  }
  return sessionsForWorkspace(collected, workspace)
}

function sessionOption(session) {
  const date = session.scheduledDate ? ` · ${session.scheduledDate}` : ''
  return { value: session.id, label: `${session.title}${date}` }
}

export default function SessionNotesSection({ workspace, access, currentUserId }) {
  const actions = useSessionActions()
  const [sessions, setSessions] = useState([])
  const [sessionsLoading, setSessionsLoading] = useState(true)
  const [sessionsError, setSessionsError] = useState(null)
  const [selectedSessionId, setSelectedSessionId] = useState('')
  const filtersKey = `${workspace?.id || ''}|${selectedSessionId}`
  const [pageState, setPageState] = useState({ key: filtersKey, page: 1 })
  const page = pageState.key === filtersKey ? pageState.page : 1
  const [notesData, setNotesData] = useState({ notes: [], pagination: null })
  const [notesLoading, setNotesLoading] = useState(false)
  const [notesError, setNotesError] = useState(null)
  const [reloadKey, setReloadKey] = useState(0)
  const [notice, setNotice] = useState('')
  const [dialogError, setDialogError] = useState(null)
  const [editor, setEditor] = useState(null)
  const [confirm, setConfirm] = useState(null)

  useEffect(() => {
    setSessions([])
    setSelectedSessionId('')
    setNotesData({ notes: [], pagination: null })
    setSessionsError(null)
    setNotesError(null)
    setNotice('')
    setPageState({ key: '', page: 1 })
  }, [workspace?.id])

  useEffect(() => {
    const workspaceId = workspace?.id
    if (!workspaceId || !access.readable) {
      setSessionsLoading(false)
      return undefined
    }

    let active = true
    setSessionsLoading(true)
    setSessionsError(null)

    loadWorkspaceSessions(workspace)
      .then((found) => {
        if (!active) return
        setSessions(found)
        setSessionsLoading(false)
      })
      .catch((error) => {
        if (!active) return
        setSessionsError(error)
        setSessionsLoading(false)
      })

    return () => {
      active = false
    }
  }, [workspace, access.readable, reloadKey])

  useEffect(() => {
    if (sessions.length === 0) {
      if (selectedSessionId) setSelectedSessionId('')
      return
    }
    if (!sessions.some((session) => session.id === selectedSessionId)) {
      setSelectedSessionId(sessions[0].id)
    }
  }, [sessions, selectedSessionId])

  const selectedSession = sessions.find((session) => session.id === selectedSessionId) || null

  useEffect(() => {
    const workspaceId = workspace?.id
    if (!workspaceId || !selectedSession) {
      setNotesData({ notes: [], pagination: null })
      setNotesLoading(false)
      return undefined
    }

    let active = true
    setNotesLoading(true)
    setNotesError(null)

    sessionNoteService
      .listForSession(workspaceId, selectedSession.id, { page, limit: PAGE_LIMIT })
      .then((result) => {
        if (!active) return
        setNotesData({ notes: result?.notes || [], pagination: result?.pagination || null })
        setNotesLoading(false)
      })
      .catch((error) => {
        if (!active) return
        setNotesError(error)
        setNotesLoading(false)
      })

    return () => {
      active = false
    }
  }, [workspace?.id, selectedSession, page, reloadKey])

  const runMutation = useCallback(
    async (operation, message, onSuccess) => {
      setNotice('')
      setDialogError(null)
      const result = await actions.run(operation)
      if (result.error) {
        setDialogError(result.error)
        return false
      }
      setNotice(message)
      setReloadKey((value) => value + 1)
      onSuccess?.()
      return true
    },
    [actions]
  )

  const handleSubmit = (values) => {
    if (!editor || !selectedSession) return Promise.resolve(false)
    const isCreate = editor.mode === 'create'
    return runMutation(
      () =>
        isCreate
          ? sessionNoteService.create(workspace.id, selectedSession.id, values)
          : sessionNoteService.update(workspace.id, selectedSession.id, editor.note.id, values),
      isCreate ? 'Note saved for this session.' : 'Note updated.',
      () => setEditor(null)
    )
  }

  const handleConfirm = () => {
    if (!confirm || !selectedSession) return Promise.resolve(false)
    return runMutation(
      () => sessionNoteService.remove(workspace.id, selectedSession.id, confirm.id),
      'Note deleted.',
      () => setConfirm(null)
    )
  }

  const sessionsErrorInfo = sessionsError ? formatContentError(sessionsError) : null
  const notesErrorInfo = notesError ? formatContentError(notesError) : null
  const canAddNote = canWriteSessionNotes(selectedSession, access)
  const sessionNoteUnavailable =
    Boolean(selectedSession) && !canWriteSessionNotes(selectedSession, access)

  return (
    <section className="space-y-5" aria-label="Session notes">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl text-ink-900">
            <NotebookPen className="h-5 w-5 text-lavender-600" aria-hidden="true" />
            Session notes
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Capture takeaways from actual sessions in this workspace. Both participants can read
            notes, and only the author can edit or delete their own.
          </p>
        </div>
        {canAddNote && (
          <Button
            size="sm"
            onClick={() => {
              setDialogError(null)
              setEditor({ mode: 'create', note: null })
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add note
          </Button>
        )}
      </div>

      {access.readOnly && (
        <Alert variant="info" title="Read-only">
          This exchange is completed. You can read session notes, but changes are disabled.
        </Alert>
      )}
      {notice && <Alert variant="success">{notice}</Alert>}
      {sessionsErrorInfo && (
        <Alert variant="error" title={sessionsErrorInfo.title}>
          {sessionsErrorInfo.message}
        </Alert>
      )}
      {notesErrorInfo && (
        <Alert variant="error" title={notesErrorInfo.title}>
          {notesErrorInfo.message}
        </Alert>
      )}

      {sessionsLoading ? (
        <div className="grid min-h-[30vh] place-items-center rounded-card border border-ink-200/80 bg-white shadow-soft">
          <Spinner label="Loading workspace sessions" />
        </div>
      ) : sessionsErrorInfo ? (
        <div className="flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReloadKey((value) => value + 1)}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : sessions.length === 0 ? (
        <EmptyState
          title="No sessions yet"
          description="Session notes can be added once a learning session is scheduled for this exchange."
        />
      ) : (
        <>
          <div className="space-y-3 rounded-card border border-ink-200/80 bg-white p-5 shadow-soft">
            <Select
              label="Workspace session"
              aria-label="Select a workspace session"
              value={selectedSessionId}
              options={sessions.map(sessionOption)}
              onChange={(event) => setSelectedSessionId(event.target.value)}
            />
            {selectedSession && (
              <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
                <StatusBadge status={selectedSession.status} />
                {selectedSession.scheduledDate && <span>{selectedSession.scheduledDate}</span>}
                {selectedSession.startTime && <span>at {selectedSession.startTime}</span>}
                {selectedSession.timezone && <span>({selectedSession.timezone})</span>}
                <span className="text-ink-400">·</span>
                <span>{selectedSession.meetingMethod}</span>
              </div>
            )}
            {sessionNoteUnavailable && (
              <Alert variant="warning" title="Notes are not available for this session">
                {access.readOnly
                  ? 'This exchange is completed, so existing notes are read-only.'
                  : `This session is ${selectedSession?.status || 'unavailable'}, so notes cannot be added or edited.`}
              </Alert>
            )}
          </div>

          {notesLoading ? (
            <div className="grid min-h-[24vh] place-items-center rounded-card border border-ink-200/80 bg-white shadow-soft">
              <Spinner label="Loading session notes" />
            </div>
          ) : notesErrorInfo ? (
            <div className="flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setReloadKey((value) => value + 1)}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Retry
              </Button>
            </div>
          ) : notesData.notes.length === 0 ? (
            <EmptyState
              title="No notes for this session"
              description={
                canAddNote
                  ? 'Add the first note to record decisions, questions or takeaways from this session.'
                  : 'There are no notes recorded for this session.'
              }
              action={
                canAddNote ? (
                  <Button
                    size="sm"
                    onClick={() => {
                      setDialogError(null)
                      setEditor({ mode: 'create', note: null })
                    }}
                  >
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    Add the first note
                  </Button>
                ) : null
              }
            />
          ) : (
            <>
              <div className="space-y-3">
                {notesData.notes.map((note) => (
                  <NoteCard
                    key={note.id}
                    note={note}
                    session={selectedSession}
                    currentUserId={currentUserId}
                    access={access}
                    busy={actions.busy}
                    onEdit={(item) => {
                      setDialogError(null)
                      setEditor({ mode: 'edit', note: item })
                    }}
                    onDelete={(item) => {
                      setDialogError(null)
                      setConfirm(item)
                    }}
                  />
                ))}
              </div>
              <Pagination
                pagination={notesData.pagination}
                onPageChange={(next) => setPageState({ key: filtersKey, page: next })}
                disabled={actions.busy}
              />
            </>
          )}
        </>
      )}

      <NoteEditor
        open={Boolean(editor)}
        mode={editor?.mode || 'create'}
        note={editor?.note || null}
        session={selectedSession}
        submitting={actions.busy}
        serverError={dialogError}
        onClose={() => {
          setEditor(null)
          setDialogError(null)
        }}
        onSubmit={handleSubmit}
      />

      <WorkspaceConfirmDialog
        open={Boolean(confirm)}
        title="Delete this note?"
        description={selectedSession?.title || ''}
        confirmLabel="Delete note"
        loading={actions.busy}
        serverError={dialogError}
        onConfirm={handleConfirm}
        onCancel={() => {
          setConfirm(null)
          setDialogError(null)
        }}
      >
        This permanently removes your note from this session. Other participants will no longer be
        able to read it.
      </WorkspaceConfirmDialog>
    </section>
  )
}
