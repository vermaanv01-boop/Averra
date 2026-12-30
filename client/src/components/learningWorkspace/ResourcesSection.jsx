import { useCallback, useEffect, useState } from 'react'
import { FolderOpen, Plus, RefreshCw, Search } from 'lucide-react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import EmptyState from '../ui/EmptyState.jsx'
import Input from '../ui/Input.jsx'
import Select from '../ui/Select.jsx'
import Spinner from '../ui/Spinner.jsx'
import Pagination from '../discovery/Pagination.jsx'
import useDebouncedValue from '../../hooks/useDebouncedValue.js'
import useSessionActions from '../../hooks/useSessionActions.js'
import { learningResourceService } from '../../services/index.js'
import {
  LEARNING_RESOURCE_TYPES,
  RESOURCE_TYPE_LABELS,
  formatContentError
} from '../../utils/learningWorkspaceContent.js'
import ResourceCard from './ResourceCard.jsx'
import ResourceDialog from './ResourceDialog.jsx'
import WorkspaceConfirmDialog from './WorkspaceConfirmDialog.jsx'

const PAGE_LIMIT = 8
const TYPE_OPTIONS = [
  { value: '', label: 'All resource types' },
  ...LEARNING_RESOURCE_TYPES.map((value) => ({ value, label: RESOURCE_TYPE_LABELS[value] }))
]
const SORT_OPTIONS = [
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'title', label: 'Title A–Z' }
]

export default function ResourcesSection({ workspace, access, currentUserId }) {
  const actions = useSessionActions()
  const [search, setSearch] = useState('')
  const debouncedSearch = useDebouncedValue(search, 300)
  const [typeFilter, setTypeFilter] = useState('')
  const [sort, setSort] = useState('newest')
  const filtersKey = `${workspace?.id || ''}|${debouncedSearch.trim()}|${typeFilter}|${sort}`
  const [pageState, setPageState] = useState({ key: filtersKey, page: 1 })
  const page = pageState.key === filtersKey ? pageState.page : 1
  const [reloadKey, setReloadKey] = useState(0)
  const [data, setData] = useState({ resources: [], pagination: null })
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [notice, setNotice] = useState('')
  const [dialogError, setDialogError] = useState(null)
  const [dialog, setDialog] = useState(null)
  const [confirm, setConfirm] = useState(null)

  const canManage = access.readable && !access.readOnly

  useEffect(() => {
    setSearch('')
    setTypeFilter('')
    setSort('newest')
    setPageState({ key: '', page: 1 })
    setNotice('')
    setLoadError(null)
  }, [workspace?.id])

  useEffect(() => {
    const workspaceId = workspace?.id
    if (!workspaceId || !access.readable) {
      setLoading(false)
      return undefined
    }

    let active = true
    setLoading(true)
    setLoadError(null)

    learningResourceService
      .list(workspaceId, {
        page,
        limit: PAGE_LIMIT,
        type: typeFilter || undefined,
        q: debouncedSearch.trim() || undefined,
        sort
      })
      .then((result) => {
        if (!active) return
        setData({ resources: result?.resources || [], pagination: result?.pagination || null })
        setLoading(false)
      })
      .catch((error) => {
        if (!active) return
        setLoadError(error)
        setLoading(false)
      })

    return () => {
      active = false
    }
  }, [
    workspace?.id,
    access.readable,
    page,
    debouncedSearch,
    typeFilter,
    sort,
    reloadKey
  ])

  const runMutation = useCallback(
    async (operation, message, onSuccess) => {
      setNotice('')
      setDialogError(null)
      const result = await actions.run(operation)
      if (result.error) {
        setDialogError(result.error)
        return false
      }
      setNotice(message)
      setReloadKey((value) => value + 1)
      onSuccess?.()
      return true
    },
    [actions]
  )

  const handleSubmit = (values) => {
    if (!dialog) return Promise.resolve(false)
    const isCreate = dialog.mode === 'create'
    return runMutation(
      () =>
        isCreate
          ? learningResourceService.create(workspace.id, values)
          : learningResourceService.update(workspace.id, dialog.resource.id, values),
      isCreate ? 'Resource added to the workspace.' : 'Resource updated.',
      () => setDialog(null)
    )
  }

  const handleConfirm = () => {
    if (!confirm) return Promise.resolve(false)
    return runMutation(
      () => learningResourceService.remove(workspace.id, confirm.id),
      'Resource deleted.',
      () => setConfirm(null)
    )
  }

  const errorInfo = loadError ? formatContentError(loadError) : null

  return (
    <section className="space-y-5" aria-label="Shared resources">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-2xl text-ink-900">
            <FolderOpen className="h-5 w-5 text-lavender-600" aria-hidden="true" />
            Shared resources
          </h2>
          <p className="mt-1 text-sm text-ink-600">
            Curate links, documents, videos and references for your exchange. Both participants can
            add resources, and only the creator can edit or delete them.
          </p>
        </div>
        {canManage && (
          <Button
            size="sm"
            onClick={() => {
              setDialogError(null)
              setDialog({ mode: 'create', resource: null })
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add resource
          </Button>
        )}
      </div>

      {access.readOnly && (
        <Alert variant="info" title="Read-only">
          This exchange is completed. You can view and open every shared resource, but changes are
          disabled.
        </Alert>
      )}
      {notice && <Alert variant="success">{notice}</Alert>}
      {errorInfo && (
        <Alert variant="error" title={errorInfo.title}>
          {errorInfo.message}
        </Alert>
      )}

      <div className="grid gap-3 rounded-card border border-ink-200/80 bg-white p-4 shadow-soft sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr]">
        <Input
          aria-label="Search resources"
          type="search"
          value={search}
          placeholder="Search titles or descriptions"
          onChange={(event) => setSearch(event.target.value)}
          className="[&_div]:relative"
        />
        <Select
          aria-label="Filter resources by type"
          value={typeFilter}
          options={TYPE_OPTIONS}
          onChange={(event) => setTypeFilter(event.target.value)}
        />
        <Select
          aria-label="Sort resources"
          value={sort}
          options={SORT_OPTIONS}
          onChange={(event) => setSort(event.target.value)}
        />
      </div>

      {loading ? (
        <div className="grid min-h-[30vh] place-items-center rounded-card border border-ink-200/80 bg-white shadow-soft">
          <Spinner label="Loading shared resources" />
        </div>
      ) : errorInfo ? (
        <div className="flex justify-center">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setReloadKey((value) => value + 1)}
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Retry
          </Button>
        </div>
      ) : data.resources.length === 0 ? (
        <EmptyState
          title={search || typeFilter ? 'No matching resources' : 'No shared resources yet'}
          description={
            search || typeFilter
              ? 'Try a different search term or resource type filter.'
              : 'Add a link, document, video or repository to start building a shared library for this exchange.'
          }
          action={
            canManage && !search && !typeFilter ? (
              <Button
                size="sm"
                onClick={() => {
                  setDialogError(null)
                  setDialog({ mode: 'create', resource: null })
                }}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Add the first resource
              </Button>
            ) : null
          }
        />
      ) : (
        <>
          <div className="grid gap-4 md:grid-cols-2">
            {data.resources.map((resource) => (
              <ResourceCard
                key={resource.id}
                resource={resource}
                currentUserId={currentUserId}
                access={access}
                busy={actions.busy}
                onEdit={(item) => {
                  setDialogError(null)
                  setDialog({ mode: 'edit', resource: item })
                }}
                onDelete={(item) => {
                  setDialogError(null)
                  setConfirm(item)
                }}
              />
            ))}
          </div>
          <Pagination
            pagination={data.pagination}
            onPageChange={(next) => setPageState({ key: filtersKey, page: next })}
            disabled={actions.busy}
          />
        </>
      )}

      <ResourceDialog
        open={Boolean(dialog)}
        mode={dialog?.mode || 'create'}
        resource={dialog?.resource || null}
        submitting={actions.busy}
        serverError={dialogError}
        onClose={() => {
          setDialog(null)
          setDialogError(null)
        }}
        onSubmit={handleSubmit}
      />

      <WorkspaceConfirmDialog
        open={Boolean(confirm)}
        title="Delete this resource?"
        description={confirm?.title || ''}
        confirmLabel="Delete resource"
        loading={actions.busy}
        serverError={dialogError}
        onConfirm={handleConfirm}
        onCancel={() => {
          setConfirm(null)
          setDialogError(null)
        }}
      >
        This removes the resource from the shared library for both participants. This action cannot
        be undone.
      </WorkspaceConfirmDialog>
    </section>
  )
}
