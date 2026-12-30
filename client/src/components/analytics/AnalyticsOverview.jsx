import {
  ArrowLeftRight,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  Clock3,
  FileText,
  Flag,
  GraduationCap,
  Layers,
  NotebookPen,
  Target
} from 'lucide-react'
import AnalyticsMetricCard from './AnalyticsMetricCard.jsx'
import { formatLearningHours, normalizeOverview } from '../../utils/analytics.js'

export default function AnalyticsOverview({ overview }) {
  const stats = normalizeOverview(overview)
  const hours = formatLearningHours(stats.learningSessionHours, stats.learningSessionMinutes)

  const metrics = [
    {
      icon: GraduationCap,
      label: 'Skills learning',
      value: stats.skillsLearning,
      detail: 'Skills you want to develop'
    },
    {
      icon: BookOpen,
      label: 'Skills teaching',
      value: stats.skillsTeaching,
      detail: 'Skills you offer to others'
    },
    {
      icon: ArrowLeftRight,
      label: 'Accepted exchanges',
      value: stats.acceptedExchanges,
      detail: `${stats.totalAcceptedExchanges} accepted in total`
    },
    {
      icon: CheckCircle2,
      label: 'Completed exchanges',
      value: stats.completedExchanges,
      detail: 'Exchanges finished together'
    },
    {
      icon: Layers,
      label: 'Active workspaces',
      value: stats.activeWorkspaces,
      detail: 'Linked to accepted exchanges'
    },
    {
      icon: Target,
      label: 'Objectives completed',
      value: stats.completedObjectives,
      detail: 'Your own learning objectives'
    },
    {
      icon: Flag,
      label: 'Milestones completed',
      value: stats.completedMilestones,
      detail: `of ${stats.totalMilestones} assigned milestones`
    },
    {
      icon: CalendarDays,
      label: 'Sessions completed',
      value: stats.completedSessions,
      detail: 'Finished learning sessions'
    },
    {
      icon: Clock3,
      label: 'Learning hours',
      value: hours.display,
      detail: hours.detail
    },
    {
      icon: FileText,
      label: 'Shared resources',
      value: stats.resourcesShared,
      detail: 'Materials you contributed'
    },
    {
      icon: NotebookPen,
      label: 'Session notes',
      value: stats.sessionNotesCreated,
      detail: 'Notes you created'
    }
  ]

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {metrics.map((metric) => (
        <AnalyticsMetricCard
          key={metric.label}
          icon={metric.icon}
          label={metric.label}
          value={metric.value}
          detail={metric.detail}
        />
      ))}
    </div>
  )
}
