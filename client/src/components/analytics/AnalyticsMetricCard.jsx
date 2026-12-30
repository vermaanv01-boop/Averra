import { cn } from '../../utils/cn.js'

export default function AnalyticsMetricCard({ icon: Icon, label, value, detail, className }) {
  return (
    <div
      className={cn(
        'rounded-card border border-ink-200/80 bg-white p-5 shadow-soft transition-all duration-200 hover:-translate-y-0.5 hover:border-lavender-200 hover:shadow-lift',
        className
      )}
    >
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-lavender-100 bg-lavender-50 text-lavender-700">
        {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
      </span>
      <p className="mt-4 text-xs font-medium uppercase tracking-[0.12em] text-ink-500">{label}</p>
      <p className="mt-1.5 text-3xl leading-none text-ink-900">{value}</p>
      {detail && <p className="mt-2 text-xs leading-5 text-ink-500">{detail}</p>}
    </div>
  )
}
