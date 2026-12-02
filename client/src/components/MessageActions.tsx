import { useEffect, useState } from 'react'
import type { Message } from '../api/types'
import {
  MESSAGE_DELETE_WINDOW_MS,
  MESSAGE_EDIT_WINDOW_MS,
  canDeleteMessage,
  canEditMessage,
  remainingLabel,
} from '../lib/messageWindows'
import { Button } from './Button'
import { Modal } from './Modal'
import { PencilIcon, TrashIcon } from './icons'

interface MessageActionsProps {
  message: Message | null
  onClose: () => void
  onEdit: (message: Message) => void
  onDelete: (message: Message) => Promise<void> | void
}

function messagePreview(message: Message): string {
  if (message.type === 'text') return message.text ?? ''
  if (message.type === 'image') return 'Photo'
  if (message.type === 'gif') return 'GIF'
  return 'Sticker'
}

export function MessageActions({ message, onClose, onEdit, onDelete }: MessageActionsProps) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)

  useEffect(() => {
    setConfirming(false)
    setDeleting(false)
  }, [message?.id])

  const editable = message ? canEditMessage(message) : false
  const deletable = message ? canDeleteMessage(message) : false

  const handleDelete = async () => {
    if (!message) return
    setDeleting(true)
    try {
      await onDelete(message)
    } finally {
      setDeleting(false)
    }
  }

  return (
    <Modal
      open={Boolean(message)}
      onClose={onClose}
      title={confirming ? 'Delete message?' : 'Message options'}
      description={
        confirming
          ? 'This removes the message for both of you and cannot be undone.'
          : 'You can edit a message for 5 minutes and delete it for 24 hours.'
      }
    >
      {message ? (
        <div className="space-y-3 px-5 py-4">
          {!confirming ? (
            <>
              <p className="max-h-24 overflow-y-auto whitespace-pre-wrap break-words rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                {messagePreview(message)}
              </p>

              {editable ? (
                <button
                  type="button"
                  onClick={() => onEdit(message)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-3 text-left transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-600 dark:border-slate-700 dark:hover:bg-slate-800"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-950/60 dark:text-brand-300">
                    <PencilIcon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-slate-900 dark:text-white">
                      Edit message
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {remainingLabel(MESSAGE_EDIT_WINDOW_MS, message)}
                    </span>
                  </span>
                </button>
              ) : null}

              {deletable ? (
                <button
                  type="button"
                  onClick={() => setConfirming(true)}
                  className="flex w-full items-center gap-3 rounded-xl border border-slate-200 px-3.5 py-3 text-left transition hover:bg-rose-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-600 dark:border-slate-700 dark:hover:bg-rose-950/30"
                >
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400">
                    <TrashIcon className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-semibold text-rose-600 dark:text-rose-400">
                      Delete for everyone
                    </span>
                    <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                      {remainingLabel(MESSAGE_DELETE_WINDOW_MS, message)}
                    </span>
                  </span>
                </button>
              ) : null}

              {!editable && !deletable ? (
                <p className="rounded-xl bg-slate-50 px-3.5 py-3 text-sm text-slate-500 dark:bg-slate-800/70 dark:text-slate-400">
                  This message can no longer be edited or deleted.
                </p>
              ) : null}
            </>
          ) : (
            <>
              <p className="whitespace-pre-wrap break-words rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
                {messagePreview(message)}
              </p>
              <div className="flex gap-2 pt-1">
                <Button
                  variant="secondary"
                  className="flex-1"
                  onClick={() => setConfirming(false)}
                  disabled={deleting}
                >
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  className="flex-1"
                  loading={deleting}
                  onClick={() => void handleDelete()}
                >
                  Delete
                </Button>
              </div>
            </>
          )}
        </div>
      ) : null}
    </Modal>
  )
}
