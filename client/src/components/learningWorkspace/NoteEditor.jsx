import { useEffect, useState } from 'react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Modal from '../ui/Modal.jsx'
import Textarea from '../ui/Textarea.jsx'
import { mapApiDetails } from '../../utils/validation.js'
import {
  NOTE_LIMITS,
  buildNotePayload,
  validateNoteForm
} from '../../utils/learningWorkspaceContent.js'

export default function NoteEditor({
  open,
  mode,
  note,
  session,
  submitting,
  serverError,
  onClose,
  onSubmit
}) {
  const [content, setContent] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setContent(note?.content || '')
    setError('')
  }, [open, note])

  const details = mapApiDetails(serverError)
  const count = content.trim().length

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validateNoteForm({ content })
    setError(nextErrors.content || '')
    if (nextErrors.content) return
    onSubmit(buildNotePayload({ content }))
  }

  return (
    <Modal
      open={open}
      title={mode === 'edit' ? 'Edit your note' : 'Add a session note'}
      description={
        session?.title
          ? `For ${session.title}${session.scheduledDate ? ` · ${session.scheduledDate}` : ''}`
          : 'Notes are personal to their author and associated with a workspace session.'
      }
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-ink-500">
            {count} / {NOTE_LIMITS.content.max} characters
          </span>
          <div className="flex justify-end gap-3">
            <Button variant="ghost" disabled={submitting} onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" form="session-note-form" loading={submitting}>
              {mode === 'edit' ? 'Save note' : 'Save note'}
            </Button>
          </div>
        </div>
      }
    >
      <form id="session-note-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <Alert variant="error" title="Could not save note">
            {details.messages[0] || serverError.message}
          </Alert>
        )}
        <Textarea
          label="Note"
          rows={8}
          value={content}
          error={error || details.fields.content}
          maxLength={NOTE_LIMITS.content.max}
          placeholder="Capture decisions, questions, vocabulary or takeaways from this session..."
          helperText="Only you can edit or delete your notes. Both participants can read them."
          onChange={(event) => setContent(event.target.value)}
        />
      </form>
    </Modal>
  )
}
