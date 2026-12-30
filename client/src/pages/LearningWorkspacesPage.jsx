import { useCallback, useEffect, useMemo } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { RefreshCw } from 'lucide-react'
import PageHeader from '../components/common/PageHeader.jsx'
import Pagination from '../components/discovery/Pagination.jsx'
import ResultsSkeleton from '../components/discovery/ResultsSkeleton.jsx'
import WorkspaceCard from '../components/learningWorkspace/WorkspaceCard.jsx'
import WorkspaceUnavailable from '../components/learningWorkspace/WorkspaceUnavailable.jsx'
import Alert from '../components/ui/Alert.jsx'
import Button from '../components/ui/Button.jsx'
import EmptyState from '../components/ui/EmptyState.jsx'
import Spinner from '../components/ui/Spinner.jsx'
import useAuth from '../hooks/useAuth.js'
import useDiscoveryRequest from '../hooks/useDiscoveryRequest.js'
import { useExchangeWorkspaceLookup } from '../hooks/useLearningWorkspace.js'
import { learningWorkspaceService } from '../services/index.js'
import { buttonStyles } from '../components/ui/Button.jsx'
import { formatWorkspaceError, workspaceAccess } from '../utils/learningWorkspace.js'

function fetchWorkspaces(params) {
  return learningWorkspaceService.list(params).then((data) => ({
    items: Array.isArray(data?.workspaces) ? data.workspaces : [],
    pagination: data?.pagination || null
  }))
}

export default function LearningWorkspacesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const page = Math.max(1, Number(searchParams.get('page')) || 1)
  const exchangeId = searchParams.get('exchange') || ''
  const params = useMemo(() => ({ page, limit: 8 }), [page])
  const listQuery = useDiscoveryRequest(fetchWorkspaces, params, !exchangeId)
  const lookup = useExchangeWorkspaceLookup(exchangeId)

  const clearExchangeParam = useCallback(() => {
    setSearchParams(
      (previous) => {
        const next = new URLSearchParams(previous)
        next.delete('exchange')
        return next
      },
      { replace: true }
    )
  }, [setSearchParams])

  useEffect(() => {
    if (!lookup.workspace?.id || !exchangeId) return
    clearExchangeParam()
    navigate(`/app/workspaces/${encodeURIComponent(lookup.workspace.id)}`, { replace: true })
  }, [clearExchangeParam, exchangeId, lookup.workspace, navigate])

  const lookupError = lookup.error ? formatWorkspaceError(lookup.error) : null

  return (
    <div className="animate-rise space-y-8">
      <PageHeader
        eyebrow="Learning Workspace"
        title="A shared space for every exchange"
        description="Set learning objectives together, shape a step-by-step roadmap, and watch your progress grow."
        actions={
          <Button
            variant="secondary"
            size="sm"
            loading={listQuery.loading || lookup.loading}
            onClick={() => (exchangeId ? lookup.reload() : listQuery.reload())}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Refresh
          </Button>
        }
      />

      {exchangeId && lookup.loading && !lookupError && (
        <div className="flex items-center gap-3 rounded-card border border-ink-200/80 bg-white px-5 py-8 text-sm text-ink-600 shadow-soft">
          <Spinner label="Opening workspace" />
          Opening your learning workspace...
        </div>
      )}

      {exchangeId && lookupError && (
        <WorkspaceUnavailable
          title={lookupError.status === 404 ? workspaceAccess(null, user?.id).title : lookupError.title}
          description={
            lookupError.status === 404
              ? workspaceAccess(null, user?.id).description
              : lookupError.message
          }
          error={lookupError.status === 404 ? lookupError : null}
          action={
            <Button variant="secondary" size="sm" onClick={clearExchangeParam}>
              View all workspaces
            </Button>
          }
        />
      )}

      {!exchangeId && (
        <>
          {listQuery.error && (
            <Alert
              variant="error"
              title="Could not load workspaces"
              action={
                <Button variant="secondary" size="sm" onClick={listQuery.reload}>
                  Retry
                </Button>
              }
            >
              {listQuery.error.message}
            </Alert>
          )}

          {listQuery.loading ? (
            <ResultsSkeleton count={4} />
          ) : listQuery.error ? null : listQuery.items.length === 0 ? (
            <EmptyState
              title="No learning workspaces yet"
              description="Workspaces open automatically when an exchange request is accepted. Discover people to start a new exchange."
              action={
                <Link
                  to="/app/discovery"
                  className={buttonStyles({ variant: 'secondary', size: 'sm' })}
                >
                  Discover people
                </Link>
              }
            />
          ) : (
            <div className="grid gap-5 lg:grid-cols-2">
              {listQuery.items.map((workspace) => (
                <WorkspaceCard
                  key={workspace.id}
                  workspace={workspace}
                  currentUserId={user?.id}
                />
              ))}
            </div>
          )}

          <Pagination
            pagination={listQuery.pagination}
            onPageChange={(next) => setSearchParams({ page: String(next) }, { replace: true })}
            disabled={listQuery.loading}
          />
        </>
      )}
    </div>
  )
}
