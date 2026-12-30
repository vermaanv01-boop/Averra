import { useRef } from 'react'
import { BookOpen, Flag, FolderOpen, LayoutGrid, NotebookPen } from 'lucide-react'
import { cn } from '../../utils/cn.js'

export const WORKSPACE_TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutGrid },
  { id: 'objectives', label: 'Objectives', icon: BookOpen },
  { id: 'roadmap', label: 'Roadmap', icon: Flag },
  { id: 'resources', label: 'Resources', icon: FolderOpen },
  { id: 'notes', label: 'Session Notes', icon: NotebookPen }
]

export default function WorkspaceTabs({ active, onChange, counts = {} }) {
  const tabRefs = useRef([])

  function handleKeyDown(event, index) {
    let next = null
    if (event.key === 'ArrowRight') next = (index + 1) % WORKSPACE_TABS.length
    else if (event.key === 'ArrowLeft')
      next = (index - 1 + WORKSPACE_TABS.length) % WORKSPACE_TABS.length
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = WORKSPACE_TABS.length - 1
    if (next === null) return

    event.preventDefault()
    onChange(WORKSPACE_TABS[next].id)
    tabRefs.current[next]?.focus()
  }

  return (
    <div className="border-b border-ink-200/80">
      <div
        role="tablist"
        aria-label="Learning workspace sections"
        className="flex gap-1 overflow-x-auto pb-px"
      >
        {WORKSPACE_TABS.map((tab, index) => {
          const Icon = tab.icon
          const selected = active === tab.id
          const count = counts[tab.id]

          return (
            <button
              key={tab.id}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              type="button"
              role="tab"
              id={`workspace-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`workspace-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, index)}
              className={cn(
                'inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors',
                selected
                  ? 'border-lavender-600 text-lavender-700'
                  : 'border-transparent text-ink-500 hover:border-ink-200 hover:text-ink-900'
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span>{tab.label}</span>
              {typeof count === 'number' && (
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[11px] font-medium leading-none',
                    selected
                      ? 'bg-lavender-100 text-lavender-700'
                      : 'bg-ivory-100 text-ink-500'
                  )}
                >
                  {count}
                </span>
              )}
            </button>
          )
        })}
      </div>
    </div>
  )
}
