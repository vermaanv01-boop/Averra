import { Link } from 'react-router-dom'
import { LockKeyhole } from 'lucide-react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import { buttonStyles } from '../ui/Button.jsx'

export default function WorkspaceUnavailable({
  title = 'Workspace unavailable',
  description = 'This learning workspace is not accessible right now.',
  error,
  showBackLink = true
}) {
  return (
    <div className="animate-rise space-y-6">
      <div className="flex flex-col items-center rounded-card border border-dashed border-ink-200 bg-white px-6 py-16 text-center shadow-soft">
        <span className="grid h-14 w-14 place-items-center rounded-full border border-lavender-200 bg-lavender-50 text-lavender-700">
          <LockKeyhole className="h-6 w-6" aria-hidden="true" />
        </span>
        <h2 className="mt-5 text-2xl text-ink-900">{title}</h2>
        <p className="mt-2 max-w-lg text-sm leading-6 text-ink-600">{description}</p>
        {error && (
          <Alert variant="info" title="Details" className="mt-6 max-w-lg text-left">
            {error.message}
          </Alert>
        )}
        {showBackLink && (
          <Link to="/app/workspaces" className={buttonStyles({ variant: 'secondary', size: 'sm', className: 'mt-6' })}>
            Back to workspaces
          </Link>
        )}
      </div>
      {!showBackLink && <Button variant="secondary" size="sm">Refresh</Button>}
    </div>
  )
}
