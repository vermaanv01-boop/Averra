import { ArrowDown, ArrowUp, CalendarDays, GripVertical, Pencil, Trash2 } from 'lucide-react'
import Badge from '../ui/Badge.jsx'
import ParticipantChip from './ParticipantChip.jsx'
import { cn } from '../../utils/cn.js'
import { canModifyMilestone, entityId } from '../../utils/learningWorkspace.js'
import { formatTargetDate } from './ObjectiveCard.jsx'

export default function MilestoneItem({
  milestone,
  index,
  total,
  currentUserId,
  access,
  busy,
  isDragging = false,
  isDropTarget = false,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  onToggleComplete,
  onMove,
  onEdit,
  onDelete
}) {
  const canEdit = canModifyMilestone(milestone, currentUserId, access)
  const canReorder = Boolean(access?.readable && !access?.readOnly)
  const isOwn = Boolean(
    currentUserId && entityId(milestone.participant) === String(currentUserId)
  )

  return (
    <li
      draggable={canReorder && !busy}
      onDragStart={canReorder && !busy ? (event) => onDragStart(event, milestone.id) : undefined}
      onDragOver={canReorder && !busy ? (event) => onDragOver(event, milestone.id) : undefined}
      onDrop={canReorder && !busy ? (event) => onDrop(event, milestone.id) : undefined}
      onDragEnd={canReorder && !busy ? onDragEnd : undefined}
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-4 transition-all duration-200 sm:flex-row sm:items-start',
        isDragging && 'opacity-60',
        isDropTarget && 'border-lavender-400 ring-2 ring-lavender-200',
        milestone.completed
          ? 'border-emerald-200/80 bg-emerald-50/30'
          : isOwn
            ? 'border-lavender-200/80 bg-lavender-50/40'
            : 'border-ink-200/70 bg-white'
      )}
    >
      <div className="flex items-center gap-3 sm:w-8 sm:shrink-0 sm:flex-col sm:items-center sm:pt-1">
        {canReorder && (
          <span className="cursor-grab text-ink-400" aria-hidden="true" title="Drag to reorder">
            <GripVertical className="h-4 w-4" />
          </span>
        )}
        <span
          className={cn(
            'grid h-8 w-8 place-items-center rounded-full border text-xs font-semibold',
            milestone.completed
              ? 'border-emerald-500 bg-emerald-500 text-white'
              : 'border-lavender-200 bg-lavender-50 text-lavender-700'
          )}
          aria-hidden="true"
        >
          {index + 1}
        </span>
      </div>

      <div className="min-w-0 flex-1 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <h4
              className={cn(
                'text-base text-ink-900',
                milestone.completed && 'text-ink-500 line-through'
              )}
            >
              {milestone.title}
            </h4>
            <Badge tone={milestone.completed ? 'success' : 'neutral'}>
              {milestone.completed ? 'Completed' : 'Upcoming'}
            </Badge>
          </div>

          {canEdit && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700">
              <input
                type="checkbox"
                className="h-4 w-4 rounded border-ink-300 accent-lavender-600"
                checked={Boolean(milestone.completed)}
                disabled={busy}
                aria-label={`Mark milestone ${milestone.title} as ${milestone.completed ? 'incomplete' : 'complete'}`}
                onChange={(event) => onToggleComplete(milestone, event.target.checked)}
              />
              Done
            </label>
          )}
        </div>

        {milestone.description && (
          <p className="text-sm leading-6 text-ink-600">{milestone.description}</p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <ParticipantChip
              person={milestone.participant}
              isSelf={isOwn}
              className="py-1.5"
            />
            {milestone.targetDate && (
              <span className="inline-flex items-center gap-1.5 text-xs text-ink-500">
                <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                {formatTargetDate(milestone.targetDate)}
              </span>
            )}
          </div>

          {(canReorder || canEdit) && (
            <div className="flex items-center gap-1">
              {canReorder && (
                <>
                  <button
                    type="button"
                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-ivory-100 hover:text-ink-900 disabled:opacity-40"
                    aria-label={`Move milestone ${milestone.title} up`}
                    disabled={busy || index === 0}
                    onClick={() => onMove(milestone.id, -1)}
                  >
                    <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-ivory-100 hover:text-ink-900 disabled:opacity-40"
                    aria-label={`Move milestone ${milestone.title} down`}
                    disabled={busy || index === total - 1}
                    onClick={() => onMove(milestone.id, 1)}
                  >
                    <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
              {canEdit && (
                <>
                  <button
                    type="button"
                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-white hover:text-lavender-700"
                    aria-label={`Edit milestone ${milestone.title}`}
                    disabled={busy}
                    onClick={() => onEdit(milestone)}
                  >
                    <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-red-50 hover:text-red-700"
                    aria-label={`Delete milestone ${milestone.title}`}
                    disabled={busy}
                    onClick={() => onDelete(milestone)}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </li>
  )
}
