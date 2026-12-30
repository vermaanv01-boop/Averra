import Avatar from '../ui/Avatar.jsx'
import Badge from '../ui/Badge.jsx'
import { cn } from '../../utils/cn.js'
import { summaryName } from '../../utils/learningWorkspace.js'

export default function ParticipantChip({ person, isSelf = false, size = 'sm', className }) {
  if (!person) return null

  return (
    <div
      className={cn(
        'flex min-w-0 items-center gap-2.5 rounded-xl border px-3 py-2',
        isSelf
          ? 'border-lavender-200 bg-lavender-50/70'
          : 'border-ink-100 bg-ivory-50',
        className
      )}
    >
      {person.profileImage ? (
        <img
          src={person.profileImage}
          alt=""
          className={cn(
            'shrink-0 rounded-full border border-white object-cover',
            size === 'lg' ? 'h-10 w-10' : 'h-8 w-8'
          )}
        />
      ) : (
        <Avatar name={summaryName(person, '')} size={size} />
      )}
      <div className="min-w-0 flex-1 leading-tight">
        <p className="truncate text-sm font-medium text-ink-900">{summaryName(person)}</p>
        {person.username && <p className="truncate text-xs text-ink-500">@{person.username}</p>}
      </div>
      {isSelf && (
        <Badge tone="lavender" className="shrink-0">
          You
        </Badge>
      )}
    </div>
  )
}
