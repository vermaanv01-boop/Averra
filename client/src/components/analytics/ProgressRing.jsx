export default function ProgressRing({ percent, label, detail }) {
  const value = Math.min(100, Math.max(0, Math.round(Number(percent) || 0)))
  const radius = 40
  const circumference = 2 * Math.PI * radius
  const offset = circumference * (1 - value / 100)

  return (
    <div className="flex flex-col items-center rounded-xl border border-ink-100 bg-ivory-50/70 p-5 text-center">
      <div
        className="relative h-24 w-24"
        role="progressbar"
        aria-valuenow={value}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${label}: ${value}%`}
      >
        <svg viewBox="0 0 100 100" className="h-full w-full -rotate-90" aria-hidden="true">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#ebe7dd" strokeWidth="8" />
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="none"
            stroke="#8b5cf6"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-500"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xl font-medium text-ink-900">{value}%</span>
        </div>
      </div>
      <p className="mt-3 text-sm font-medium text-ink-900">{label}</p>
      <p className="mt-1 text-xs text-ink-500">{detail}</p>
    </div>
  )
}
