import { BookOpen, Check, Circle, Flag, Target } from 'lucide-react'
import Badge from '../ui/Badge.jsx'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card.jsx'
import { cn } from '../../utils/cn.js'
import {
  backendProgress,
  objectiveStatusLabel,
  objectiveStatusTone,
  summaryName
} from '../../utils/learningWorkspace.js'

function ProgressBar({ value, label, tone = 'lavender' }) {
  return (
    <div
      className="h-2 overflow-hidden rounded-full bg-ivory-200"
      role="progressbar"
      aria-label={label}
      aria-valuenow={value}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={cn(
          'h-full rounded-full transition-all duration-500',
          tone === 'emerald'
            ? 'bg-gradient-to-r from-emerald-400 to-emerald-600'
            : 'bg-gradient-to-r from-lavender-400 to-lavender-600'
        )}
        style={{ width: `${value}%` }}
      />
    </div>
  )
}

function StatTile({ icon: Icon, label, value, detail, accent = 'lavender' }) {
  return (
    <div className="rounded-xl border border-ink-100 bg-white/80 px-4 py-4">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
        <Icon
          className={cn('h-4 w-4', accent === 'emerald' ? 'text-emerald-600' : 'text-lavender-600')}
          aria-hidden="true"
        />
        {label}
      </div>
      <p className="mt-2 text-2xl font-medium text-ink-900">{value}</p>
      <p className="mt-0.5 text-xs text-ink-500">{detail}</p>
    </div>
  )
}

function OverallRing({ percent }) {
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (Math.min(100, Math.max(0, percent)) / 100) * circumference

  return (
    <div className="relative grid h-32 w-32 shrink-0 place-items-center">
      <svg className="h-32 w-32 -rotate-90" viewBox="0 0 128 128" aria-hidden="true">
        <circle cx="64" cy="64" r={radius} fill="none" stroke="rgba(255,255,255,0.7)" strokeWidth="9" />
        <circle
          cx="64"
          cy="64"
          r={radius}
          fill="none"
          stroke="url(#workspace-progress-gradient)"
          strokeWidth="9"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="transition-all duration-700 ease-out"
        />
        <defs>
          <linearGradient id="workspace-progress-gradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#c4b5fd" />
            <stop offset="100%" stopColor="#7347d9" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute text-center">
        <p className="text-3xl font-medium text-ink-900">{percent}%</p>
        <p className="text-[11px] uppercase tracking-[0.12em] text-ink-500">Complete</p>
      </div>
    </div>
  )
}

export default function WorkspaceProgress({ workspace }) {
  const progress = backendProgress(workspace)
  const objectives = workspace?.objectives || []
  const milestones = workspace?.milestones || []
  const completedItems = progress.objectives.completed + progress.milestones.completed
  const totalItems = progress.objectives.total + progress.milestones.total

  return (
    <section className="space-y-5" aria-label="Learning progress">
      <div className="relative overflow-hidden rounded-card border border-lavender-200/80 bg-gradient-to-br from-lavender-50 via-white to-ivory-100 p-6 shadow-soft">
        <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-lavender-700">
              Shared progress
            </p>
            <h2 className="text-2xl text-ink-900 sm:text-3xl">Your learning journey, at a glance</h2>
            <p className="max-w-lg text-sm leading-6 text-ink-600">
              {totalItems === 0
                ? 'Add objectives and milestones to start visualizing progress.'
                : `${completedItems} of ${totalItems} shared items completed, calculated from your workspace activity.`}
            </p>
          </div>
          <OverallRing percent={progress.percent} />
        </div>

        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          <StatTile
            icon={BookOpen}
            label="Objectives"
            value={`${progress.objectives.completed} / ${progress.objectives.total}`}
            detail={`${progress.objectives.percent}% of objectives completed`}
          />
          <StatTile
            icon={Flag}
            label="Milestones"
            value={`${progress.milestones.completed} / ${progress.milestones.total}`}
            detail={`${progress.milestones.percent}% of milestones completed`}
            accent="emerald"
          />
          <StatTile
            icon={Target}
            label="In motion"
            value={progress.objectives.inProgress}
            detail={`${progress.objectives.notStarted} not started`}
          />
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">Objective progress</CardTitle>
              <span className="text-sm font-medium text-lavender-700">
                {progress.objectives.percent}%
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ProgressBar value={progress.objectives.percent} label="Objective completion" />
            <div className="flex flex-wrap gap-2 text-xs text-ink-600">
              <Badge tone="success">{progress.objectives.completed} completed</Badge>
              <Badge tone="lavender">{progress.objectives.inProgress} in progress</Badge>
              <Badge tone="neutral">{progress.objectives.notStarted} not started</Badge>
            </div>
            {objectives.length === 0 ? (
              <p className="text-sm text-ink-500">No objectives have been set yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {objectives.map((objective) => (
                  <li key={objective.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div className="min-w-0">
                      <p className="truncate text-sm text-ink-900">{objective.title}</p>
                      <p className="truncate text-xs text-ink-500">
                        {summaryName(objective.owner)}
                      </p>
                    </div>
                    <Badge tone={objectiveStatusTone(objective.status)}>
                      {objectiveStatusLabel(objective.status)}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-3">
              <CardTitle className="text-base">Milestone completion</CardTitle>
              <span className="text-sm font-medium text-emerald-700">
                {progress.milestones.percent}%
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <ProgressBar
              value={progress.milestones.percent}
              label="Milestone completion"
              tone="emerald"
            />
            {milestones.length === 0 ? (
              <p className="text-sm text-ink-500">No milestones on the roadmap yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {milestones.map((milestone, index) => (
                  <li
                    key={milestone.id}
                    className="flex items-start gap-3 rounded-lg border border-ink-100 bg-ivory-50/70 px-3 py-2.5"
                  >
                    <span
                      className={cn(
                        'mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border',
                        milestone.completed
                          ? 'border-emerald-500 bg-emerald-500 text-white'
                          : 'border-ink-300 bg-white text-ink-400'
                      )}
                      aria-hidden="true"
                    >
                      {milestone.completed ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Circle className="h-2.5 w-2.5" />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          'truncate text-sm',
                          milestone.completed ? 'text-ink-500 line-through' : 'text-ink-900'
                        )}
                      >
                        {index + 1}. {milestone.title}
                      </p>
                      <p className="truncate text-xs text-ink-500">
                        {summaryName(milestone.participant)}
                      </p>
                    </div>
                    <span className="sr-only">
                      {milestone.completed ? 'Completed' : 'Not completed'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </section>
  )
}
