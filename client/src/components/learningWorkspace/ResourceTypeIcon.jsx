import { BookOpenText, FileText, FolderOpen, GitBranch, Link2, PlayCircle } from 'lucide-react'
import { cn } from '../../utils/cn.js'
import {
  LEARNING_RESOURCE_TYPES,
  resourceTypeLabel,
  resourceTypeTone
} from '../../utils/learningWorkspaceContent.js'
import Badge from '../ui/Badge.jsx'

const ICONS = {
  link: Link2,
  document: FileText,
  video: PlayCircle,
  repository: GitBranch,
  article: BookOpenText,
  other: FolderOpen
}

export function ResourceTypeIcon({ type, className }) {
  const Icon = ICONS[type] || FolderOpen
  return <Icon className={cn('h-4 w-4', className)} aria-hidden="true" />
}

export default function ResourceTypeBadge({ type }) {
  const safeType = LEARNING_RESOURCE_TYPES.includes(type) ? type : 'other'
  return (
    <Badge tone={resourceTypeTone(safeType)} className="gap-1.5">
      <ResourceTypeIcon type={safeType} className="h-3 w-3" />
      {resourceTypeLabel(safeType)}
    </Badge>
  )
}
