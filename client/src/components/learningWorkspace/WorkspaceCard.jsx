import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, Flag, Sparkles } from 'lucide-react'
import Badge from '../ui/Badge.jsx'
import { buttonStyles } from '../ui/Button.jsx'
import ParticipantChip from './ParticipantChip.jsx'
import {
  backendProgress,
  exchangeStatusLabel,
  exchangeStatusTone,
  isWorkspaceReadOnly
} from '../../utils/learningWorkspace.js'

export default function WorkspaceCard({ workspace, currentUserId }) {
  const progress = backendProgress(workspace)
  const exchange = workspace.exchangeRequest || {}
  const readOnly = isWorkspaceReadOnly(workspace)
  const href = `/app/workspaces/${encodeURIComponent(workspace.id)}`

  return (
    <article className="group flex flex-col rounded-card border border-ink-200/80 bg-white shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-lavender-300 hover:shadow-lift">
      <div className="space-y-4 px-5 pt-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-1.5">
            <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-lavender-700">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Learning workspace
            </p>
            <h3 className="text-xl leading-snug text-ink-900">
              <Link to={href} className="transition-colors hover:text-lavender-700">
                {workspace.title || 'Learning Workspace'}
              </Link>
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={exchangeStatusTone(exchange.status)}>
              {exchangeStatusLabel(exchange.status)}
            </Badge>
            {readOnly && <Badge tone="neutral">Read-only</Badge>}
          </div>
        </div>

        <p className="line-clamp-2 min-h-[2.75rem] text-sm leading-6 text-ink-600">
          {workspace.description || 'An active space for shared goals, milestones, and steady progress.'}
        </p>

        {(exchange.offeredSkill?.name || exchange.requestedSkill?.name) && (
          <p className="text-xs text-ink-500">
            {exchange.offeredSkill?.name || 'A skill'} <span aria-hidden="true">↔</span>{' '}
            {exchange.requestedSkill?.name || 'A skill'}
          </p>
        )}

        <div className="grid gap-2 sm:grid-cols-2">
          {(workspace.participants || []).map((person) => (
            <ParticipantChip
              key={person.id || person.name}
              person={person}
              isSelf={person.id === currentUserId}
            />
          ))}
        </div>
      </div>

      <div className="mt-5 space-y-3 border-t border-ink-100 bg-ivory-50/60 px-5 py-4">
        <div className="flex items-center justify-between gap-3 text-xs">
          <span className="font-medium text-ink-700">Overall progress</span>
          <span className="font-semibold text-lavender-700">{progress.percent}%</span>
        </div>
        <div
          className="h-2 overflow-hidden rounded-full bg-ivory-200"
          role="progressbar"
          aria-label="Overall workspace progress"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-lavender-400 to-lavender-600 transition-all duration-500"
            style={{ width: `${progress.percent}%` }}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-ink-600">
          <span className="inline-flex items-center gap-1.5">
            <BookOpen className="h-3.5 w-3.5 text-lavender-600" aria-hidden="true" />
            {progress.objectives.completed} of {progress.objectives.total} objectives
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Flag className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
            {progress.milestones.completed} of {progress.milestones.total} milestones
          </span>
        </div>

        <Link
          to={href}
          className={buttonStyles({ variant: 'secondary', size: 'sm', fullWidth: true, className: 'mt-1' })}
        >
          {readOnly ? 'View workspace' : 'Open workspace'}
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      </div>
    </article>
  )
}
