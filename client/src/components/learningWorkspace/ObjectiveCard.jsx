import { CalendarDays, Pencil, Trash2 } from 'lucide-react'
import Badge from '../ui/Badge.jsx'
import Select from '../ui/Select.jsx'
import { cn } from '../../utils/cn.js'
import {
  OBJECTIVE_STATUSES,
  OBJECTIVE_STATUS_LABELS,
  canModifyObjective,
  objectiveStatusTone,
  summaryName
} from '../../utils/learningWorkspace.js'

const STATUS_OPTIONS = OBJECTIVE_STATUSES.map((value) => ({
  value,
  label: OBJECTIVE_STATUS_LABELS[value]
}))

export function formatTargetDate(value) {
  if (!value) return ''
  const date = new Date(`${value}T00:00:00`)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: 'numeric' }).format(date)
}

export default function ObjectiveCard({
  objective,
  currentUserId,
  access,
  busy,
  onStatusChange,
  onEdit,
  onDelete
}) {
  const canEdit = canModifyObjective(objective, currentUserId, access)
  const isOwn = canEdit

  return (
    <article
      className={cn(
        'flex flex-col gap-3 rounded-xl border p-4 transition-colors',
        isOwn
          ? 'border-lavender-200/80 bg-lavender-50/40'
          : 'border-ink-200/70 bg-ivory-50/60'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-base text-ink-900">{objective.title}</h4>
            <Badge tone={objectiveStatusTone(objective.status)}>
              {OBJECTIVE_STATUS_LABELS[objective.status] || objective.status}
            </Badge>
          </div>
          <p className="text-xs text-ink-500">By {summaryName(objective.owner)}</p>
        </div>
        {canEdit && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-white hover:text-lavender-700"
              aria-label={`Edit objective ${objective.title}`}
              disabled={busy}
              onClick={() => onEdit(objective)}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-red-50 hover:text-red-700"
              aria-label={`Delete objective ${objective.title}`}
              disabled={busy}
              onClick={() => onDelete(objective)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      {objective.description && (
        <p className="text-sm leading-6 text-ink-600">{objective.description}</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        {objective.targetDate ? (
          <span className="inline-flex items-center gap-1.5 text-xs text-ink-500">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            Target {formatTargetDate(objective.targetDate)}
          </span>
        ) : (
          <span className="text-xs text-ink-400">No target date</span>
        )}

        {canEdit && (
          <Select
            aria-label={`Status for objective ${objective.title}`}
            value={objective.status || 'not_started'}
            options={STATUS_OPTIONS}
            disabled={busy}
            className="w-36"
            onChange={(event) => onStatusChange(objective, event.target.value)}
          />
        )}
      </div>
    </article>
  )
}
