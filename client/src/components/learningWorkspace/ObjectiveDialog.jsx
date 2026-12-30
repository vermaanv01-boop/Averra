import { useEffect, useState } from 'react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Input from '../ui/Input.jsx'
import Modal from '../ui/Modal.jsx'
import Select from '../ui/Select.jsx'
import Textarea from '../ui/Textarea.jsx'
import {
  OBJECTIVE_STATUSES,
  OBJECTIVE_STATUS_LABELS,
  buildObjectivePayload,
  validateObjectiveForm
} from '../../utils/learningWorkspace.js'
import { mapApiDetails } from '../../utils/validation.js'

const STATUS_OPTIONS = OBJECTIVE_STATUSES.map((value) => ({
  value,
  label: OBJECTIVE_STATUS_LABELS[value]
}))

export default function ObjectiveDialog({
  open,
  mode,
  objective,
  submitting,
  serverError,
  onClose,
  onSubmit
}) {
  const [values, setValues] = useState({
    title: '',
    description: '',
    targetDate: '',
    status: 'not_started'
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setValues({
      title: objective?.title || '',
      description: objective?.description || '',
      targetDate: objective?.targetDate || '',
      status: objective?.status || 'not_started'
    })
    setErrors({})
  }, [open, objective])

  const details = mapApiDetails(serverError)

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validateObjectiveForm(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit(buildObjectivePayload(values))
  }

  return (
    <Modal
      open={open}
      title={mode === 'edit' ? 'Edit objective' : 'Add a learning objective'}
      description="Objectives belong to the participant who creates them."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="objective-form" loading={submitting}>
            {mode === 'edit' ? 'Save objective' : 'Add objective'}
          </Button>
        </div>
      }
    >
      <form id="objective-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <Alert variant="error" title="Could not save objective">
            {details.messages[0] || serverError.message}
          </Alert>
        )}
        <Input
          label="Objective title"
          value={values.title}
          error={errors.title || details.fields.title}
          maxLength={120}
          placeholder="e.g. Read one chapter each week"
          onChange={(event) => setValues((current) => ({ ...current, title: event.target.value }))}
        />
        <Textarea
          label="Description"
          rows={3}
          value={values.description}
          error={errors.description || details.fields.description}
          maxLength={1000}
          helperText="Optional. Add context or success criteria."
          onChange={(event) =>
            setValues((current) => ({ ...current, description: event.target.value }))
          }
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Target date"
            type="date"
            value={values.targetDate}
            error={errors.targetDate || details.fields.targetDate}
            onChange={(event) =>
              setValues((current) => ({ ...current, targetDate: event.target.value }))
            }
          />
          <Select
            label="Status"
            value={values.status}
            options={STATUS_OPTIONS}
            error={errors.status || details.fields.status}
            onChange={(event) => setValues((current) => ({ ...current, status: event.target.value }))}
          />
        </div>
      </form>
    </Modal>
  )
}
