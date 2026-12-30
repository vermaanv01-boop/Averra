import { useEffect, useState } from 'react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Input from '../ui/Input.jsx'
import Modal from '../ui/Modal.jsx'
import Select from '../ui/Select.jsx'
import Textarea from '../ui/Textarea.jsx'
import {
  buildMilestonePayload,
  entityId,
  summaryName,
  validateMilestoneForm
} from '../../utils/learningWorkspace.js'
import { mapApiDetails } from '../../utils/validation.js'

export default function MilestoneDialog({
  open,
  mode,
  milestone,
  workspace,
  currentUserId,
  submitting,
  serverError,
  onClose,
  onSubmit
}) {
  const [values, setValues] = useState({
    title: '',
    description: '',
    targetDate: '',
    participantId: '',
    completed: false
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setValues({
      title: milestone?.title || '',
      description: milestone?.description || '',
      targetDate: milestone?.targetDate || '',
      participantId: entityId(milestone?.participant) || currentUserId || '',
      completed: Boolean(milestone?.completed)
    })
    setErrors({})
  }, [open, milestone, currentUserId])

  const details = mapApiDetails(serverError)
  const participants = workspace?.participants || []
  const participantOptions = participants.map((person) => ({
    value: entityId(person),
    label: `${summaryName(person)}${entityId(person) === currentUserId ? ' (You)' : ''}`
  }))

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validateMilestoneForm(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit(buildMilestonePayload(values))
  }

  return (
    <Modal
      open={open}
      title={mode === 'edit' ? 'Edit milestone' : 'Add a roadmap milestone'}
      description="Assign each milestone to one of the two workspace participants."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="milestone-form" loading={submitting}>
            {mode === 'edit' ? 'Save milestone' : 'Add milestone'}
          </Button>
        </div>
      }
    >
      <form id="milestone-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <Alert variant="error" title="Could not save milestone">
            {details.messages[0] || serverError.message}
          </Alert>
        )}
        <Input
          label="Milestone title"
          value={values.title}
          error={errors.title || details.fields.title}
          maxLength={120}
          placeholder="e.g. Complete first joint project"
          onChange={(event) => setValues((current) => ({ ...current, title: event.target.value }))}
        />
        <Textarea
          label="Description"
          rows={3}
          value={values.description}
          error={errors.description || details.fields.description}
          maxLength={1000}
          helperText="Optional. Add details about this step."
          onChange={(event) =>
            setValues((current) => ({ ...current, description: event.target.value }))
          }
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Assigned to"
            value={values.participantId}
            options={participantOptions}
            error={errors.participantId || details.fields.participantId}
            onChange={(event) =>
              setValues((current) => ({ ...current, participantId: event.target.value }))
            }
          />
          <Input
            label="Target date"
            type="date"
            value={values.targetDate}
            error={errors.targetDate || details.fields.targetDate}
            onChange={(event) =>
              setValues((current) => ({ ...current, targetDate: event.target.value }))
            }
          />
        </div>
        <label className="flex items-center gap-2.5 text-sm text-ink-800">
          <input
            type="checkbox"
            className="h-4 w-4 rounded border-ink-300 accent-lavender-600"
            checked={values.completed}
            onChange={(event) => setValues((current) => ({ ...current, completed: event.target.checked }))}
          />
          Mark as completed
        </label>
        {mode === 'edit' && values.participantId !== entityId(milestone?.participant) && (
          <p className="text-xs text-ink-500">
            Reassigning this milestone transfers future edits to the newly assigned participant.
          </p>
        )}
      </form>
    </Modal>
  )
}
