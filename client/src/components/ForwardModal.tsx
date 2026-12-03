import { useState } from 'react'
import type { Message } from '../api/types'
import { otherMember } from '../lib/chat'
import { useAuthStore } from '../store/authStore'
import { useChatStore } from '../store/chatStore'
import { Avatar } from './Avatar'
import { ForwardIcon } from './icons'
import { Modal } from './Modal'
import { Spinner } from './Spinner'

interface ForwardModalProps {
  message: Message | null
  onClose: () => void
}

export function ForwardModal({ message, onClose }: ForwardModalProps) {
  const me = useAuthStore((state) => state.user)
  const chats = useChatStore((state) => state.chats)
  const forwardMessage = useChatStore((state) => state.forwardMessage)
  const [sendingTo, setSendingTo] = useState<string | null>(null)

  if (!message || !me) return null

  const send = async (chatId: string) => {
    setSendingTo(chatId)
    const sent = await forwardMessage(message.chatId, message.id, chatId)
    setSendingTo(null)
    if (sent) onClose()
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Forward message"
      description="Choose a conversation to forward this message to."
    >
      <div className="max-h-[60vh] overflow-y-auto p-2">
        {chats.length === 0 ? (
          <p className="px-3 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
            You need a chat before you can forward messages.
          </p>
        ) : (
          <ul className="space-y-1">
            {chats.map((chat) => {
              const member = otherMember(chat, me.id)
              if (!member) return null
              const busy = sendingTo === chat.id
              return (
                <li key={chat.id}>
                  <button
                    type="button"
                    disabled={Boolean(sendingTo)}
                    onClick={() => void send(chat.id)}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-slate-100 disabled:opacity-60 dark:hover:bg-slate-800"
                  >
                    <Avatar name={member.displayName} src={member.avatarUrl} size="sm" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">
                        {member.displayName}
                      </span>
                      <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                        @{member.username}
                      </span>
                    </span>
                    {busy ? (
                      <Spinner className="h-4 w-4 text-brand-600" />
                    ) : (
                      <ForwardIcon className="h-4 w-4 text-slate-400" />
                    )}
                  </button>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </Modal>
  )
}
