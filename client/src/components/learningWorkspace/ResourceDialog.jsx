import { useEffect, useState } from 'react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Input from '../ui/Input.jsx'
import Modal from '../ui/Modal.jsx'
import Select from '../ui/Select.jsx'
import Textarea from '../ui/Textarea.jsx'
import { mapApiDetails } from '../../utils/validation.js'
import {
  LEARNING_RESOURCE_TYPES,
  RESOURCE_LIMITS,
  RESOURCE_TYPE_LABELS,
  buildResourcePayload,
  validateResourceForm
} from '../../utils/learningWorkspaceContent.js'

const TYPE_OPTIONS = LEARNING_RESOURCE_TYPES.map((value) => ({
  value,
  label: RESOURCE_TYPE_LABELS[value]
}))

export default function ResourceDialog({
  open,
  mode,
  resource,
  submitting,
  serverError,
  onClose,
  onSubmit
}) {
  const [values, setValues] = useState({
    title: '',
    description: '',
    type: 'link',
    url: ''
  })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setValues({
      title: resource?.title || '',
      description: resource?.description || '',
      type: resource?.type || 'link',
      url: resource?.url || ''
    })
    setErrors({})
  }, [open, resource])

  const details = mapApiDetails(serverError)
  const urlRequired = values.type !== 'other'

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validateResourceForm(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit(buildResourcePayload(values))
  }

  return (
    <Modal
      open={open}
      title={mode === 'edit' ? 'Edit resource' : 'Add a shared resource'}
      description="Shared resources are visible to both participants. Only the creator can edit or remove them."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="resource-form" loading={submitting}>
            {mode === 'edit' ? 'Save resource' : 'Add resource'}
          </Button>
        </div>
      }
    >
      <form id="resource-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <Alert variant="error" title="Could not save resource">
            {details.messages[0] || serverError.message}
          </Alert>
        )}
        <Input
          label="Resource title"
          value={values.title}
          error={errors.title || details.fields.title}
          maxLength={RESOURCE_LIMITS.title.max}
          placeholder="e.g. Italian verb conjugation chart"
          onChange={(event) => setValues((current) => ({ ...current, title: event.target.value }))}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Resource type"
            value={values.type}
            options={TYPE_OPTIONS}
            error={errors.type || details.fields.type}
            onChange={(event) => setValues((current) => ({ ...current, type: event.target.value }))}
          />
          <Input
            label={urlRequired ? 'External URL' : 'External URL (optional)'}
            type="url"
            inputMode="url"
            value={values.url}
            error={errors.url || details.fields.url}
            maxLength={RESOURCE_LIMITS.url.max}
            placeholder="https://example.com/resource"
            helperText={
              urlRequired
                ? 'Use a safe http or https link.'
                : 'Leave blank for an offline reference, or add an http or https link.'
            }
            onChange={(event) => setValues((current) => ({ ...current, url: event.target.value }))}
          />
        </div>
        <Textarea
          label="Description"
          rows={3}
          value={values.description}
          error={errors.description || details.fields.description}
          maxLength={RESOURCE_LIMITS.description.max}
          helperText="Optional. Explain why this resource is useful."
          onChange={(event) =>
            setValues((current) => ({ ...current, description: event.target.value }))
          }
        />
      </form>
    </Modal>
  )
}
