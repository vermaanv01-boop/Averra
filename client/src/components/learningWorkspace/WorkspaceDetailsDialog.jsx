import { useEffect, useState } from 'react'
import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Input from '../ui/Input.jsx'
import Modal from '../ui/Modal.jsx'
import Textarea from '../ui/Textarea.jsx'
import { mapApiDetails } from '../../utils/validation.js'
import { buildDetailsPayload, validateWorkspaceDetails } from '../../utils/learningWorkspace.js'

export default function WorkspaceDetailsDialog({ open, workspace, submitting, serverError, onClose, onSubmit }) {
  const [values, setValues] = useState({ title: '', description: '' })
  const [errors, setErrors] = useState({})

  useEffect(() => {
    if (!open) return
    setValues({
      title: workspace?.title || '',
      description: workspace?.description || ''
    })
    setErrors({})
  }, [open, workspace])

  const details = mapApiDetails(serverError)

  function handleSubmit(event) {
    event.preventDefault()
    const nextErrors = validateWorkspaceDetails(values)
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) return
    onSubmit(buildDetailsPayload(values))
  }

  return (
    <Modal
      open={open}
      title="Edit workspace details"
      description="Give your shared space a name and a short focus."
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" disabled={submitting} onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form="workspace-details-form" loading={submitting}>
            Save changes
          </Button>
        </div>
      }
    >
      <form id="workspace-details-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {serverError && (
          <Alert variant="error" title="Could not save details">
            {details.messages[0] || serverError.message}
          </Alert>
        )}
        <Input
          label="Workspace title"
          value={values.title}
          error={errors.title || details.fields.title}
          maxLength={120}
          onChange={(event) => setValues((current) => ({ ...current, title: event.target.value }))}
        />
        <Textarea
          label="Description"
          rows={3}
          value={values.description}
          error={errors.description || details.fields.description}
          maxLength={1000}
          helperText="Optional. Describe what you are working toward together."
          onChange={(event) =>
            setValues((current) => ({ ...current, description: event.target.value }))
          }
        />
      </form>
    </Modal>
  )
}
