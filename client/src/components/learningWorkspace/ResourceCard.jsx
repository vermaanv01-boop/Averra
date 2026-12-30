import { ExternalLink, Pencil, Trash2 } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import { summaryName } from '../../utils/learningWorkspace.js'
import {
  canModifyResource,
  formatDateTime,
  isSafeResourceUrl
} from '../../utils/learningWorkspaceContent.js'
import ResourceTypeBadge, { ResourceTypeIcon } from './ResourceTypeIcon.jsx'

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return ''
  }
}

export default function ResourceCard({
  resource,
  currentUserId,
  access,
  busy,
  onEdit,
  onDelete
}) {
  const canEdit = canModifyResource(resource, currentUserId, access)
  const safeUrl = isSafeResourceUrl(resource.url)
  const host = safeUrl ? hostOf(resource.url) : ''

  return (
    <article
      className={cn(
        'flex flex-col gap-3 rounded-xl border bg-white p-5 transition-colors',
        canEdit ? 'border-lavender-200/80 hover:border-lavender-300' : 'border-ink-200/80'
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-lavender-200/80 bg-lavender-50 text-lavender-700">
            <ResourceTypeIcon type={resource.type} className="h-4 w-4" />
          </span>
          <ResourceTypeBadge type={resource.type} />
        </div>
        {canEdit && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-lavender-50 hover:text-lavender-700"
              aria-label={`Edit resource ${resource.title}`}
              disabled={busy}
              onClick={() => onEdit(resource)}
            >
              <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              className="grid h-8 w-8 place-items-center rounded-lg text-ink-500 transition-colors hover:bg-red-50 hover:text-red-700"
              aria-label={`Delete resource ${resource.title}`}
              disabled={busy}
              onClick={() => onDelete(resource)}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>

      <div className="space-y-1.5">
        {safeUrl ? (
          <a
            href={resource.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-start gap-1.5 text-base font-medium text-ink-900 transition-colors hover:text-lavender-700"
          >
            <span>{resource.title}</span>
            <ExternalLink className="mt-1 h-3.5 w-3.5 shrink-0 text-lavender-600" aria-hidden="true" />
            <span className="sr-only">(opens in a new tab)</span>
          </a>
        ) : (
          <h4 className="text-base text-ink-900">{resource.title}</h4>
        )}
        {resource.description && (
          <p className="text-sm leading-6 text-ink-600">{resource.description}</p>
        )}
      </div>

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 pt-3 text-xs text-ink-500">
        <span>Added by {summaryName(resource.author)}</span>
        <div className="flex flex-wrap items-center gap-2">
          {host && <span className="text-ink-400">{host}</span>}
          {resource.createdAt && (
            <time dateTime={resource.createdAt}>{formatDateTime(resource.createdAt)}</time>
          )}
        </div>
      </div>
    </article>
  )
}
