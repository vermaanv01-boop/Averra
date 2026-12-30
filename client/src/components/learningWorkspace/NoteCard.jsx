import { Pencil, Trash2 } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { summaryName } from '../../utils/learningWorkspace.js'
import {
  canModifyNote,
  formatDateTime
} from '../../utils/learningWorkspaceContent.js'

export default function NoteCard({
  note,
  session,
  currentUserId,
  access,
  busy,
  onEdit,
  onDelete
}) {
  const canEdit = canModifyNote(note, session, currentUserId, access)
  const edited = note.updatedAt && note.createdAt && note.updatedAt !== note.createdAt

  return (
    <article
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-5 transition-colors',
        canEdit
          ? 'border-lavender-200/80 bg-lavender-50/40'
          : 'border-ink-200/80 bg-ivory-50/60'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-xs font-medium text-ink-700">By {summaryName(note.author)}</p>
          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-500">
            {note.createdAt && (
              <time dateTime={note.createdAt}>{formatDateTime(note.createdAt)}</time>
            )}
            {edited && (
              <span className="text-ink-400">· edited {formatDateTime(note.updatedAt)}</span>
            )}
          </div>
        </div>
        {canEdit && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-white hover:text-lavender-700"
              aria-label="Edit note"
              disabled={busy}
              onClick={() => onEdit(note)}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-red-50 hover:text-red-700"
              aria-label="Delete note"
              disabled={busy}
              onClick={() => onDelete(note)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
      <p className="whitespace-pre-wrap break-words text-sm leading-6 text-ink-800">
        {note.content}
      </p>
    </article>
  )
}
