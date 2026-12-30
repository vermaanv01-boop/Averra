import Alert from '../ui/Alert.jsx'
import Button from '../ui/Button.jsx'
import Modal from '../ui/Modal.jsx'

export default function WorkspaceConfirmDialog({
  open,
  title,
  description,
  children,
  confirmLabel = 'Delete',
  loading,
  serverError,
  onConfirm,
  onCancel
}) {
  return (
    <Modal
      open={open}
      title={title}
      description={description}
      size="sm"
      onClose={onCancel}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" disabled={loading} onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="danger" loading={loading} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      }
    >
      <div className="space-y-3">
        {children && <div className="text-sm leading-6 text-ink-600">{children}</div>}
        {serverError && <Alert variant="error" title="Could not complete this action">{serverError.message}</Alert>}
      </div>
    </Modal>
  )
}
