import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, BookOpen, Flag, Pencil, Plus, RefreshCw } from 'lucide-react'
import PageHeader from '../components/common/PageHeader.jsx'
import MilestoneDialog from '../components/learningWorkspace/MilestoneDialog.jsx'
import MilestoneItem from '../components/learningWorkspace/MilestoneItem.jsx'
import ObjectiveCard from '../components/learningWorkspace/ObjectiveCard.jsx'
import ObjectiveDialog from '../components/learningWorkspace/ObjectiveDialog.jsx'
import ParticipantChip from '../components/learningWorkspace/ParticipantChip.jsx'
import WorkspaceConfirmDialog from '../components/learningWorkspace/WorkspaceConfirmDialog.jsx'
import ResourcesSection from '../components/learningWorkspace/ResourcesSection.jsx'
import SessionNotesSection from '../components/learningWorkspace/SessionNotesSection.jsx'
import WorkspaceDetailsDialog from '../components/learningWorkspace/WorkspaceDetailsDialog.jsx'
import WorkspaceProgress from '../components/learningWorkspace/WorkspaceProgress.jsx'
import WorkspaceTabs from '../components/learningWorkspace/WorkspaceTabs.jsx'
import WorkspaceUnavailable from '../components/learningWorkspace/WorkspaceUnavailable.jsx'
import Alert from '../components/ui/Alert.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { buttonStyles } from '../components/ui/Button.jsx'
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card.jsx'
import Spinner from '../components/ui/Spinner.jsx'
import useAuth from '../hooks/useAuth.js'
import useLearningWorkspace from '../hooks/useLearningWorkspace.js'
import useSessionActions from '../hooks/useSessionActions.js'
import { learningWorkspaceService } from '../services/index.js'
import {
  exchangeStatusLabel,
  exchangeStatusTone,
  formatWorkspaceError,
  moveMilestoneIds,
  otherParticipant,
  repositionMilestoneIds,
  summaryName,
  workspaceAccess
} from '../utils/learningWorkspace.js'

export default function LearningWorkspacePage() {
  const { id } = useParams()
  const { user } = useAuth()
  const query = useLearningWorkspace(id)
  const actions = useSessionActions()

  const [notice, setNotice] = useState('')
  const [pageError, setPageError] = useState(null)
  const [dialogError, setDialogError] = useState(null)
  const [detailsDialog, setDetailsDialog] = useState(false)
  const [objectiveDialog, setObjectiveDialog] = useState(null)
  const [milestoneDialog, setMilestoneDialog] = useState(null)
  const [confirmDialog, setConfirmDialog] = useState(null)
  const [dragState, setDragState] = useState({ sourceId: null, targetId: null })
  const [activeTab, setActiveTab] = useState('overview')

  const workspace = query.workspace
  const access = workspaceAccess(workspace, user?.id)
  const canManage = access.readable && !access.readOnly
  const partner = otherParticipant(workspace, user?.id)

  const clearMessages = useCallback(() => {
    setNotice('')
    setPageError(null)
    setDialogError(null)
  }, [])

  const handleTabChange = (tab) => {
    setActiveTab(tab)
    setNotice('')
    setPageError(null)
  }

  const applyWorkspace = useCallback(
    (data, message) => {
      setWorkspace(data?.workspace || null)
      setNotice(message)
      setPageError(null)
      setDialogError(null)
    },
    [setWorkspace]
  )

  const mutate = useCallback(
    async (operation, message, { target = 'dialog', onSuccess } = {}) => {
      setNotice('')
      if (target === 'page') setPageError(null)
      else setDialogError(null)

      const result = await actions.run(operation)
      if (result.error) {
        if (target === 'page') setPageError(result.error)
        else setDialogError(result.error)
        return false
      }

      applyWorkspace(result.data, message)
      onSuccess?.()
      return true
    },
    [actions, applyWorkspace]
  )

  const handleDetailsSubmit = (values) =>
    mutate(
      () => learningWorkspaceService.update(id, values),
      'Workspace details updated.',
      { onSuccess: () => setDetailsDialog(false) }
    )

  const handleObjectiveSubmit = (values) => {
    if (!objectiveDialog) return Promise.resolve(false)
    const isCreate = objectiveDialog.mode === 'create'
    return mutate(
      () =>
        isCreate
          ? learningWorkspaceService.createObjective(id, values)
          : learningWorkspaceService.updateObjective(id, objectiveDialog.objective.id, values),
      isCreate ? 'Objective added.' : 'Objective updated.',
      { onSuccess: () => setObjectiveDialog(null) }
    )
  }

  const handleMilestoneSubmit = (values) => {
    if (!milestoneDialog) return Promise.resolve(false)
    const isCreate = milestoneDialog.mode === 'create'
    return mutate(
      () =>
        isCreate
          ? learningWorkspaceService.createMilestone(id, values)
          : learningWorkspaceService.updateMilestone(id, milestoneDialog.milestone.id, values),
      isCreate ? 'Milestone added to the roadmap.' : 'Milestone updated.',
      { onSuccess: () => setMilestoneDialog(null) }
    )
  }

  const handleConfirm = () => {
    if (!confirmDialog) return Promise.resolve(false)
    const { kind, item } = confirmDialog
    const operation =
      kind === 'objective'
        ? () => learningWorkspaceService.deleteObjective(id, item.id)
        : () => learningWorkspaceService.deleteMilestone(id, item.id)
    return mutate(operation, kind === 'objective' ? 'Objective deleted.' : 'Milestone deleted.', {
      onSuccess: () => setConfirmDialog(null)
    })
  }

  const handleObjectiveStatus = (objective, status) => {
    if (objective.status === status || !canManage) return
    mutate(
      () => learningWorkspaceService.updateObjective(id, objective.id, { status }),
      'Objective status updated.',
      { target: 'page' }
    )
  }

  const handleToggleMilestone = (milestone, completed) => {
    if (!canManage) return
    mutate(
      () => learningWorkspaceService.updateMilestone(id, milestone.id, { completed }),
      completed ? 'Milestone marked complete.' : 'Milestone marked incomplete.',
      { target: 'page' }
    )
  }

  const handleReorder = (milestoneIds) => {
    if (!milestoneIds || !canManage) return
    mutate(
      () => learningWorkspaceService.reorderMilestones(id, milestoneIds),
      'Roadmap order saved.',
      { target: 'page' }
    )
  }

  const handleMove = (milestoneId, direction) => {
    const ids = (workspace?.milestones || []).map((milestone) => milestone.id)
    handleReorder(moveMilestoneIds(ids, milestoneId, direction))
  }

  const handleDragStart = (event, sourceId) => {
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', sourceId)
    setDragState({ sourceId, targetId: null })
  }

  const handleDragOver = (event, targetId) => {
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    if (dragState.targetId !== targetId) {
      setDragState((current) => ({ ...current, targetId }))
    }
  }

  const handleDrop = (event, targetId) => {
    event.preventDefault()
    const sourceId = dragState.sourceId || event.dataTransfer.getData('text/plain')
    setDragState({ sourceId: null, targetId: null })
    const ids = (workspace?.milestones || []).map((milestone) => milestone.id)
    handleReorder(repositionMilestoneIds(ids, sourceId, targetId))
  }

  const pageErrorInfo = pageError ? formatWorkspaceError(pageError) : null
  const queryErrorInfo = query.error ? formatWorkspaceError(query.error) : null

  if (query.loading && !workspace) {
    return (
      <div className="grid min-h-[50vh] place-items-center rounded-card border border-ink-200/80 bg-white shadow-soft">
        <Spinner label="Loading learning workspace" />
      </div>
    )
  }

  if (query.error || !workspace || access.state === 'unavailable') {
    const missing = queryErrorInfo?.status === 404 || !workspace
    const copy = missing ? workspaceAccess(null, user?.id) : null
    const info = queryErrorInfo || {
      title: access.title,
      message: access.description
    }
    return (
      <WorkspaceUnavailable
        title={copy ? copy.title : info.title}
        description={copy ? copy.description : info.message}
        error={queryErrorInfo?.status === 404 ? queryErrorInfo : null}
        action={
          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="secondary" size="sm" loading={query.loading} onClick={query.reload}>
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
              Retry
            </Button>
            <Link to="/app/workspaces" className={buttonStyles({ variant: 'primary', size: 'sm' })}>
              All workspaces
            </Link>
          </div>
        }
      />
    )
  }

  const objectives = workspace.objectives || []
  const milestones = workspace.milestones || []
  const self = (workspace.participants || []).find((person) => person.id === user?.id) || null

  const renderObjectiveColumn = (person, isSelf) => {
    const personObjectives = objectives.filter(
      (objective) => String(objective.owner?.id || objective.owner) === String(person?.id)
    )
    return (
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-600">
            {isSelf ? 'Your objectives' : `${summaryName(person)}'s objectives`}
          </h3>
          <Badge tone={isSelf ? 'lavender' : 'neutral'}>{personObjectives.length}</Badge>
        </div>
        {personObjectives.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink-200 bg-ivory-50/60 px-4 py-6 text-sm text-ink-500">
            {isSelf ? 'You have not added any objectives yet.' : 'No objectives added yet.'}
          </p>
        ) : (
          <div className="space-y-3">
            {personObjectives.map((objective) => (
              <ObjectiveCard
                key={objective.id}
                objective={objective}
                currentUserId={user?.id}
                access={access}
                busy={actions.busy}
                onStatusChange={handleObjectiveStatus}
                onEdit={(item) => {
                  clearMessages()
                  setObjectiveDialog({ mode: 'edit', objective: item })
                }}
                onDelete={(item) => {
                  clearMessages()
                  setConfirmDialog({ kind: 'objective', item })
                }}
              />
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <div className="animate-rise space-y-8">
      <div>
        <Link
          to="/app/workspaces"
          className="inline-flex items-center gap-1.5 text-sm text-ink-600 transition-colors hover:text-lavender-700"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          All workspaces
        </Link>
      </div>

      {notice && <Alert variant="success">{notice}</Alert>}
      {pageErrorInfo && (
        <Alert variant="error" title={pageErrorInfo.title}>
          {pageErrorInfo.message}
        </Alert>
      )}
      {access.readOnly && (
        <Alert variant="info" title="Completed exchange — read-only workspace">
          This exchange is completed. You can review every objective, milestone, and progress detail,
          but changes are disabled.
        </Alert>
      )}

      <PageHeader
        eyebrow="Learning Workspace"
        title={workspace.title || 'Learning Workspace'}
        description={workspace.description || 'A shared space for your learning objectives and roadmap.'}
        actions={
          canManage && (
            <>
              <Button
                variant="secondary"
                size="sm"
                loading={query.loading}
                onClick={query.reload}
              >
                <RefreshCw className="h-4 w-4" aria-hidden="true" />
                Refresh
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  clearMessages()
                  setDetailsDialog(true)
                }}
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit details
              </Button>
            </>
          )
        }
      />

      <Card className="overflow-hidden border-lavender-200/70 bg-gradient-to-br from-white via-white to-lavender-50/50">
        <CardContent className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone={exchangeStatusTone(access.status)}>
              Exchange {exchangeStatusLabel(access.status)}
            </Badge>
            {access.readOnly && <Badge tone="neutral">Read-only</Badge>}
            {(workspace.exchangeRequest?.offeredSkill?.name ||
              workspace.exchangeRequest?.requestedSkill?.name) && (
              <span className="text-xs text-ink-500">
                {workspace.exchangeRequest?.offeredSkill?.name || 'A skill'}{' '}
                <span aria-hidden="true">↔</span>{' '}
                {workspace.exchangeRequest?.requestedSkill?.name || 'A skill'}
              </span>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {(workspace.participants || []).map((person) => (
              <ParticipantChip
                key={person.id || person.name}
                person={person}
                isSelf={person.id === user?.id}
                size="lg"
              />
            ))}
          </div>
        </CardContent>
      </Card>

      <WorkspaceTabs
        active={activeTab}
        onChange={handleTabChange}
        counts={{
          objectives: objectives.length,
          roadmap: milestones.length
        }}
      />

      <div
        id="workspace-panel-overview"
        role="tabpanel"
        aria-labelledby="workspace-tab-overview"
        tabIndex={0}
        hidden={activeTab !== 'overview'}
        className="space-y-8"
      >
        {activeTab === 'overview' && (
          <>
            <WorkspaceProgress workspace={workspace} />
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Exchange at a glance</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-5 sm:grid-cols-3">
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
                    Objectives
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-ink-900">{objectives.length}</p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
                    Milestones complete
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-ink-900">
                    {milestones.filter((milestone) => milestone.completed).length} / {milestones.length}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-medium uppercase tracking-[0.12em] text-ink-500">
                    Participants
                  </p>
                  <p className="mt-1 text-2xl font-semibold text-ink-900">
                    {(workspace.participants || []).length}
                  </p>
                </div>
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div
        id="workspace-panel-objectives"
        role="tabpanel"
        aria-labelledby="workspace-tab-objectives"
        tabIndex={0}
        hidden={activeTab !== 'objectives'}
        className="space-y-4"
      >
        {activeTab === 'objectives' && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-2xl text-ink-900">
                  <BookOpen className="h-5 w-5 text-lavender-600" aria-hidden="true" />
                  Learning objectives
                </h2>
                <p className="mt-1 text-sm text-ink-600">
                  Each participant sets and maintains their own objectives.
                </p>
              </div>
              {canManage && (
                <Button
                  size="sm"
                  onClick={() => {
                    clearMessages()
                    setObjectiveDialog({ mode: 'create', objective: null })
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add objective
                </Button>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              {renderObjectiveColumn(self, true)}
              {renderObjectiveColumn(partner, false)}
            </div>
          </>
        )}
      </div>

      <div
        id="workspace-panel-roadmap"
        role="tabpanel"
        aria-labelledby="workspace-tab-roadmap"
        tabIndex={0}
        hidden={activeTab !== 'roadmap'}
        className="space-y-4"
      >
        {activeTab === 'roadmap' && (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 text-2xl text-ink-900">
                  <Flag className="h-5 w-5 text-emerald-600" aria-hidden="true" />
                  Learning roadmap
                </h2>
                <p className="mt-1 text-sm text-ink-600">
                  Ordered milestones assigned to either participant.{' '}
                  {canManage ? 'Drag a step or use its arrow controls to reorder.' : ''}
                </p>
              </div>
              {canManage && (
                <Button
                  size="sm"
                  onClick={() => {
                    clearMessages()
                    setMilestoneDialog({ mode: 'create', milestone: null })
                  }}
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add milestone
                </Button>
              )}
            </div>

            <Card>
              <CardHeader className="flex items-center justify-between gap-3">
                <CardTitle className="text-base">Ordered milestones</CardTitle>
                <span className="text-xs text-ink-500">{milestones.length} steps</span>
              </CardHeader>
              <CardContent>
                {milestones.length === 0 ? (
                  <p className="rounded-xl border border-dashed border-ink-200 bg-ivory-50/60 px-4 py-10 text-center text-sm text-ink-500">
                    No milestones on the roadmap yet. Add the first step to give your exchange a path.
                  </p>
                ) : (
                  <ol className="space-y-3">
                    {milestones.map((milestone, index) => (
                      <MilestoneItem
                        key={milestone.id}
                        milestone={milestone}
                        index={index}
                        total={milestones.length}
                        currentUserId={user?.id}
                        access={access}
                        busy={actions.busy}
                        isDragging={dragState.sourceId === milestone.id}
                        isDropTarget={
                          dragState.targetId === milestone.id &&
                          dragState.sourceId !== milestone.id
                        }
                        onDragStart={handleDragStart}
                        onDragOver={handleDragOver}
                        onDrop={handleDrop}
                        onDragEnd={() => setDragState({ sourceId: null, targetId: null })}
                        onToggleComplete={handleToggleMilestone}
                        onMove={handleMove}
                        onEdit={(item) => {
                          clearMessages()
                          setMilestoneDialog({ mode: 'edit', milestone: item })
                        }}
                        onDelete={(item) => {
                          clearMessages()
                          setConfirmDialog({ kind: 'milestone', item })
                        }}
                      />
                    ))}
                  </ol>
                )}
              </CardContent>
            </Card>
          </>
        )}
      </div>

      <div
        id="workspace-panel-resources"
        role="tabpanel"
        aria-labelledby="workspace-tab-resources"
        tabIndex={0}
        hidden={activeTab !== 'resources'}
      >
        {activeTab === 'resources' && (
          <ResourcesSection workspace={workspace} access={access} currentUserId={user?.id} />
        )}
      </div>

      <div
        id="workspace-panel-notes"
        role="tabpanel"
        aria-labelledby="workspace-tab-notes"
        tabIndex={0}
        hidden={activeTab !== 'notes'}
      >
        {activeTab === 'notes' && (
          <SessionNotesSection workspace={workspace} access={access} currentUserId={user?.id} />
        )}
      </div>

      <WorkspaceDetailsDialog
        open={detailsDialog}
        workspace={workspace}
        submitting={actions.busy}
        serverError={dialogError}
        onClose={() => {
          setDetailsDialog(false)
          setDialogError(null)
        }}
        onSubmit={handleDetailsSubmit}
      />

      <ObjectiveDialog
        open={Boolean(objectiveDialog)}
        mode={objectiveDialog?.mode || 'create'}
        objective={objectiveDialog?.objective || null}
        submitting={actions.busy}
        serverError={dialogError}
        onClose={() => {
          setObjectiveDialog(null)
          setDialogError(null)
        }}
        onSubmit={handleObjectiveSubmit}
      />

      <MilestoneDialog
        open={Boolean(milestoneDialog)}
        mode={milestoneDialog?.mode || 'create'}
        milestone={milestoneDialog?.milestone || null}
        workspace={workspace}
        currentUserId={user?.id}
        submitting={actions.busy}
        serverError={dialogError}
        onClose={() => {
          setMilestoneDialog(null)
          setDialogError(null)
        }}
        onSubmit={handleMilestoneSubmit}
      />

      <WorkspaceConfirmDialog
        open={Boolean(confirmDialog)}
        title={confirmDialog?.kind === 'objective' ? 'Delete this objective?' : 'Delete this milestone?'}
        description={confirmDialog?.item?.title || ''}
        confirmLabel="Delete"
        loading={actions.busy}
        serverError={dialogError}
        onConfirm={handleConfirm}
        onCancel={() => {
          setConfirmDialog(null)
          setDialogError(null)
        }}
      >
        {confirmDialog?.kind === 'objective'
          ? 'This removes your objective from the workspace. Progress percentages will update accordingly.'
          : 'This removes the milestone from the shared roadmap. Remaining milestones will be renumbered.'}
      </WorkspaceConfirmDialog>
    </div>
  )
}
