/**
 * End-to-end smoke test against a running server (npm run dev) and database.
 * Run: node scripts/smoke.mjs
 */
import { io } from 'socket.io-client'

const API = process.env.API_URL ?? 'http://localhost:4000'
const suffix = Date.now().toString(36).slice(-6)
const password = 'secret123'

let passed = 0
function assert(condition, message) {
  if (!condition) throw new Error(`ASSERT FAILED: ${message}`)
  passed += 1
  console.log(`  ✓ ${message}`)
}

function step(name) {
  console.log(`\n▶ ${name}`)
}

async function api(path, { method = 'GET', token, body, form } = {}) {
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const response = await fetch(`${API}/api${path}`, {
    method,
    headers,
    body: form ?? (body !== undefined ? JSON.stringify(body) : undefined),
  })
  const data = await response.json().catch(() => null)
  return { status: response.status, data }
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const socket = io(API, {
      auth: { token },
      transports: ['websocket'],
      reconnection: false,
    })
    const timer = setTimeout(() => reject(new Error('socket connect timeout')), 8000)
    socket.on('connect', () => {
      clearTimeout(timer)
      resolve(socket)
    })
    socket.on('connect_error', (error) => {
      clearTimeout(timer)
      reject(error)
    })
  })
}

function waitFor(socket, event, predicate = () => true, timeout = 8000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler)
      reject(new Error(`timeout waiting for ${event}`))
    }, timeout)
    const handler = (payload) => {
      if (!predicate(payload)) return
      clearTimeout(timer)
      socket.off(event, handler)
      resolve(payload)
    }
    socket.on(event, handler)
  })
}

const PNG_BASE64 =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
function pngBlob() {
  return new Blob([Buffer.from(PNG_BASE64, 'base64')], { type: 'image/png' })
}

let aliceSocket
let bobSocket
let carolSocket

try {
  step('Health and signup')
  const health = await api('/health')
  assert(health.status === 200 && health.data.ok, 'health endpoint responds')

  const aliceSignup = await api('/auth/signup', {
    method: 'POST',
    body: { username: `alice_${suffix}`, password },
  })
  assert(aliceSignup.status === 201, 'alice signs up (201)')
  assert(typeof aliceSignup.data.token === 'string', 'signup returns a JWT')
  assert(aliceSignup.data.user.settings?.bubbleColor, 'signup returns default settings')
  assert(!JSON.stringify(aliceSignup.data).includes('passwordHash'), 'passwordHash is never serialized')

  const bobSignup = await api('/auth/signup', {
    method: 'POST',
    body: { username: `bob_${suffix}`, password },
  })
  const carolSignup = await api('/auth/signup', {
    method: 'POST',
    body: { username: `carol_${suffix}`, password },
  })
  assert(bobSignup.status === 201 && carolSignup.status === 201, 'bob and carol sign up')

  const alice = { token: aliceSignup.data.token, user: aliceSignup.data.user }
  const bob = { token: bobSignup.data.token, user: bobSignup.data.user }
  const carol = { token: carolSignup.data.token, user: carolSignup.data.user }

  const login = await api('/auth/login', {
    method: 'POST',
    body: { username: alice.user.username.toUpperCase(), password },
  })
  assert(login.status === 200 && login.data.token, 'login is case-insensitive')

  const badLogin = await api('/auth/login', {
    method: 'POST',
    body: { username: alice.user.username, password: 'wrongpass' },
  })
  assert(badLogin.status === 401, 'wrong password returns 401')

  const duplicate = await api('/auth/signup', {
    method: 'POST',
    body: { username: alice.user.username, password },
  })
  assert(duplicate.status === 409, 'duplicate username returns 409')

  const noAuth = await api('/chats')
  assert(noAuth.status === 401, 'protected route rejects missing token')

  step('Friends')
  const search = await api(`/users/search?username=${bob.user.username}`, { token: alice.token })
  assert(search.status === 200 && search.data.user.id === bob.user.id, 'alice finds bob by username')

  const selfSearch = await api(`/users/search?username=${alice.user.username}`, { token: alice.token })
  assert(selfSearch.status === 400, 'search rejects own username')

  const sendRequest = await api('/requests', {
    method: 'POST',
    token: alice.token,
    body: { username: bob.user.username },
  })
  assert(sendRequest.status === 201, 'alice sends a friend request')

  const duplicateRequest = await api('/requests', {
    method: 'POST',
    token: alice.token,
    body: { username: bob.user.username },
  })
  assert(duplicateRequest.status === 409, 'duplicate request is rejected')

  const bobIncoming = await api('/requests/incoming', { token: bob.token })
  assert(bobIncoming.data.requests.length === 1, 'bob sees the incoming request')
  const requestId = bobIncoming.data.requests[0].id

  const carolCannotAccept = await api(`/requests/${requestId}/accept`, {
    method: 'POST',
    token: carol.token,
  })
  assert(carolCannotAccept.status === 404, 'only the recipient can accept a request')

  const accept = await api(`/requests/${requestId}/accept`, { method: 'POST', token: bob.token })
  assert(accept.status === 200 && accept.data.chat, 'bob accepts and a chat is created')
  const chatId = accept.data.chat.id

  const aliceChats = await api('/chats', { token: alice.token })
  assert(aliceChats.data.chats.length === 1, 'alice sees the new chat')
  assert(aliceChats.data.chats[0].members.length === 2, 'chat has two members')

  step('Realtime messaging + receipts')
  aliceSocket = await connect(alice.token)
  bobSocket = await connect(bob.token)
  assert(aliceSocket.connected && bobSocket.connected, 'both users connect over websocket')

  const badSocket = await connect('not-a-valid-token').then(
    () => 'connected',
    (error) => error.message,
  )
  assert(badSocket === 'UNAUTHORIZED', 'socket rejects invalid tokens')

  const newMessageToBob = waitFor(bobSocket, 'message:new', (message) => message.text === 'Hello Bob!')
  const ack = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'text',
    text: 'Hello Bob!',
    tempId: 'temp-smoke-1',
  })
  assert(ack.message && ack.message.status === 'sent' && ack.tempId === 'temp-smoke-1', 'message:send acks with the saved message')
  const firstMessage = ack.message

  const received = await newMessageToBob
  assert(received.id === firstMessage.id, 'bob receives message:new for the same message')
  assert(received.sender.id === alice.user.id, 'sender comes from the JWT, not the client')

  const deliveredToAlice = waitFor(
    aliceSocket,
    'message:status',
    (update) => update.messageId === firstMessage.id && update.status === 'delivered',
  )
  bobSocket.emit('message:delivered', { messageId: firstMessage.id })
  await deliveredToAlice
  assert(true, 'bob delivery updates the sender live')

  const readToAlice = waitFor(
    aliceSocket,
    'message:status',
    (update) => update.chatId === chatId && update.status === 'read',
  )
  bobSocket.emit('message:read', { chatId })
  await readToAlice
  assert(true, 'bob reading the chat updates the sender live')

  const history = await api(`/chats/${chatId}/messages?limit=50`, { token: alice.token })
  assert(history.status === 200 && history.data.messages.length === 1, 'message history is returned')
  assert(history.data.messages[0].status === 'read', 'history reflects read status')

  for (let index = 1; index <= 3; index += 1) {
    const response = await aliceSocket.timeout(8000).emitWithAck('message:send', {
      chatId,
      type: 'text',
      text: `Paged ${index}`,
    })
    assert(Boolean(response.message), `send message ${index}`)
  }

  const page = await api(`/chats/${chatId}/messages?limit=2`, { token: alice.token })
  assert(page.data.messages.length === 2 && page.data.hasMore === true, 'first page respects limit and hasMore')
  const older = await api(`/chats/${chatId}/messages?limit=10&before=${page.data.nextBefore}`, {
    token: alice.token,
  })
  assert(older.data.messages.length === 2 && !older.data.messages.some((message) => page.data.messages.some((other) => other.id === message.id)), 'second page returns older messages without duplicates')

  const invalid = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'text',
    text: '   ',
  })
  assert(invalid.error?.code === 'VALIDATION', 'empty text is rejected by socket validation')

  const carolJoin = carol.token
  const nonMember = await api(`/chats/${chatId}/messages`, { token: carolJoin })
  assert(nonMember.status === 404, 'non-members cannot read chat history')

  const carolAck = await connect(carol.token).then(async (socket) => {
    const response = await socket.timeout(8000).emitWithAck('message:send', {
      chatId,
      type: 'text',
      text: 'sneaky',
    })
    socket.disconnect()
    return response
  })
  assert(carolAck.error?.code === 'NOT_FOUND', 'non-members cannot send messages')

  step('Media and stickers')
  const chatForm = new FormData()
  chatForm.append('file', pngBlob(), 'pixel.png')
  const chatUpload = await api('/upload?kind=chat', {
    method: 'POST',
    token: alice.token,
    form: chatForm,
  })
  assert(chatUpload.status === 201 && /^https?:\/\//.test(chatUpload.data.url), 'chat image uploads')

  const imageMessagePromise = waitFor(bobSocket, 'message:new', (message) => message.type === 'image')
  const imageAck = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'image',
    mediaUrl: chatUpload.data.url,
  })
  assert(imageAck.message?.mediaUrl === chatUpload.data.url, 'image message is saved')
  const imageReceived = await imageMessagePromise
  assert(imageReceived.type === 'image', 'bob receives the image message')

  const stickerForm = new FormData()
  stickerForm.append('file', pngBlob(), 'sticker.png')
  const stickerUpload = await api('/stickers', {
    method: 'POST',
    token: alice.token,
    form: stickerForm,
  })
  assert(stickerUpload.status === 201 && stickerUpload.data.sticker.url, 'sticker uploads')

  const stickers = await api('/stickers', { token: alice.token })
  assert(stickers.data.stickers.length === 1, 'stickers list returns my stickers')

  const stickerAck = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'sticker',
    mediaUrl: stickerUpload.data.sticker.url,
  })
  assert(stickerAck.message?.type === 'sticker', 'sticker message is saved')

  const deleted = await api(`/stickers/${stickerUpload.data.sticker.id}`, {
    method: 'DELETE',
    token: alice.token,
  })
  assert(deleted.status === 200, 'sticker can be deleted')

  const badForm = new FormData()
  badForm.append('file', new Blob(['not an image'], { type: 'text/plain' }), 'notes.txt')
  const badUpload = await api('/upload?kind=chat', {
    method: 'POST',
    token: alice.token,
    form: badForm,
  })
  assert(badUpload.status === 400, 'non-image uploads are rejected')

  step('Unread counts and offline delivery')
  const readBeforeOffline = waitFor(
    aliceSocket,
    'message:status',
    (update) => update.chatId === chatId && update.status === 'read',
  )
  bobSocket.emit('message:read', { chatId })
  await readBeforeOffline
  bobSocket.disconnect()

  const offlineAck1 = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'text',
    text: 'While you were away (1)',
  })
  const offlineAck2 = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'text',
    text: 'While you were away (2)',
  })
  assert(offlineAck1.message.status === 'sent' && offlineAck2.message.status === 'sent', 'offline messages stay sent')

  const bobChats = await api('/chats', { token: bob.token })
  assert(bobChats.data.chats[0].unreadCount === 2, 'bob has two unread messages')

  const deliveryAfterReconnect = waitFor(
    aliceSocket,
    'message:status',
    (update) => update.chatId === chatId && update.status === 'delivered' && Boolean(update.upTo),
  )
  bobSocket = await connect(bob.token)
  await deliveryAfterReconnect
  assert(true, 'reconnecting marks missed messages delivered and notifies the sender')

  const bobHistory = await api(`/chats/${chatId}/messages?limit=10`, { token: bob.token })
  assert(
    bobHistory.data.messages
      .filter((message) => message.text?.startsWith('While you were away'))
      .every((message) => message.status === 'delivered'),
    'missed messages are delivered after reconnect',
  )

  step('Message editing, deletion and profiles')
  const editAck = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'text',
    text: 'Edit me in smoke',
  })
  const editId = editAck.message.id
  const editBroadcast = waitFor(
    bobSocket,
    'message:updated',
    (message) => message.id === editId && message.text === 'Edit me in smoke (edited)',
  )
  const edited = await api(`/chats/${chatId}/messages/${editId}`, {
    method: 'PATCH',
    token: alice.token,
    body: { text: 'Edit me in smoke (edited)' },
  })
  assert(edited.status === 200 && edited.data.message.editedAt, 'sender can edit a text message')
  const editEvent = await editBroadcast
  assert(editEvent.text === 'Edit me in smoke (edited)', 'edit is broadcast to the other member')

  const bobEdit = await api(`/chats/${chatId}/messages/${editId}`, {
    method: 'PATCH',
    token: bob.token,
    body: { text: 'not mine' },
  })
  assert(bobEdit.status === 403, 'only the sender can edit a message')

  const deleteBroadcast = waitFor(
    bobSocket,
    'message:updated',
    (message) => message.id === editId && Boolean(message.deletedAt),
  )
  const deletedMessage = await api(`/chats/${chatId}/messages/${editId}`, {
    method: 'DELETE',
    token: alice.token,
  })
  assert(
    deletedMessage.status === 200 &&
      deletedMessage.data.message.deletedAt &&
      deletedMessage.data.message.text === null,
    'sender can delete within 24 hours',
  )
  const deleteEvent = await deleteBroadcast
  assert(deleteEvent.deletedAt && deleteEvent.text === null, 'deletion is broadcast with a tombstone')

  const afterDelete = await api(`/chats/${chatId}/messages?limit=20`, { token: alice.token })
  assert(
    afterDelete.data.messages.find((message) => message.id === editId)?.deletedAt,
    'deleted messages stay in history as tombstones',
  )

  const friendProfile = await api(`/users/${bob.user.username}`, { token: alice.token })
  assert(
    friendProfile.status === 200 &&
      friendProfile.data.profile.id === bob.user.id &&
      friendProfile.data.relationship.status === 'friends' &&
      friendProfile.data.relationship.chatId === chatId,
    'profile shows friend status and the chat id',
  )
  const selfProfile = await api(`/users/${alice.user.username}`, { token: alice.token })
  assert(selfProfile.data.relationship.status === 'self', 'profile marks your own account')
  const strangerProfile = await api(`/users/${carol.user.username}`, { token: alice.token })
  assert(strangerProfile.data.relationship.status === 'none', 'profile shows no relationship for strangers')
  const missingProfile = await api('/users/nobody_here_404', { token: alice.token })
  assert(missingProfile.status === 404, 'unknown profiles return 404')

  step('Profile and settings sync')
  const profileUpdate = waitFor(
    bobSocket,
    'profile:updated',
    (update) => update.userId === alice.user.id,
  )
  const newUsername = `alice2_${suffix}`
  const patchedProfile = await api('/me', {
    method: 'PATCH',
    token: alice.token,
    body: { displayName: 'Alice Wonder', username: newUsername },
  })
  assert(patchedProfile.status === 200 && patchedProfile.data.user.username === newUsername, 'username and display name update')
  const broadcast = await profileUpdate
  assert(broadcast.displayName === 'Alice Wonder', "friends receive profile:updated live")

  const takenUsername = await api('/me', {
    method: 'PATCH',
    token: alice.token,
    body: { username: bob.user.username },
  })
  assert(takenUsername.status === 409, 'username uniqueness is enforced on update')

  const avatarForm = new FormData()
  avatarForm.append('file', pngBlob(), 'avatar.png')
  const avatarUpload = await api('/upload?kind=avatar', {
    method: 'POST',
    token: alice.token,
    form: avatarForm,
  })
  const avatarPatch = await api('/me', {
    method: 'PATCH',
    token: alice.token,
    body: { avatarUrl: avatarUpload.data.url },
  })
  assert(avatarPatch.data.user.avatarUrl === avatarUpload.data.url, 'avatar URL is saved')

  const settingsPatch = await api('/me', {
    method: 'PATCH',
    token: alice.token,
    body: {
      settings: {
        appTheme: 'dark',
        chatBg: { kind: 'solid', color: '#111827' },
        bubbleColor: '#4f46e5',
      },
    },
  })
  assert(settingsPatch.data.user.settings.appTheme === 'dark', 'app theme syncs')
  assert(settingsPatch.data.user.settings.chatBg.color === '#111827', 'chat background syncs')

  const partialPatch = await api('/me', {
    method: 'PATCH',
    token: alice.token,
    body: { settings: { appTheme: 'light' } },
  })
  assert(
    partialPatch.data.user.settings.chatBg.color === '#111827' &&
      partialPatch.data.user.settings.bubbleColor === '#4f46e5',
    'partial settings updates keep the rest of the chat theme',
  )

  const invalidColor = await api('/me', {
    method: 'PATCH',
    token: alice.token,
    body: { settings: { bubbleColor: 'red' } },
  })
  assert(invalidColor.status === 400, 'invalid colors are rejected')

  step('Forwarding, view-once and chat deletion')
  const carolRequest = await api('/requests', {
    method: 'POST',
    token: alice.token,
    body: { username: carol.user.username },
  })
  assert(carolRequest.status === 201, 'alice sends carol a friend request')
  const carolIncoming = await api('/requests/incoming', { token: carol.token })
  const carolRequestId = carolIncoming.data.requests.find(
    (request) => request.from.id === alice.user.id,
  )?.id
  const carolAccept = await api(`/requests/${carolRequestId}/accept`, {
    method: 'POST',
    token: carol.token,
  })
  assert(carolAccept.status === 200 && carolAccept.data.chat, 'carol accepts and a second chat is created')
  const carolChatId = carolAccept.data.chat.id

  const forwardSource = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'text',
    text: 'Forward me',
  })
  const forwarded = await api(`/chats/${chatId}/messages/${forwardSource.message.id}/forward`, {
    method: 'POST',
    token: alice.token,
    body: { toChatId: carolChatId },
  })
  assert(
    forwarded.status === 201 &&
      forwarded.data.message.chatId === carolChatId &&
      forwarded.data.message.text === 'Forward me',
    'a message can be forwarded into another chat',
  )

  const viewOnceAck = await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'image',
    mediaUrl: chatUpload.data.url,
    viewOnce: true,
  })
  assert(
    viewOnceAck.message?.viewOnce && viewOnceAck.message.mediaUrl === null,
    'view-once messages never return their media URL in the DTO',
  )
  const viewOnceId = viewOnceAck.message.id

  const bobViewOnceHistory = await api(`/chats/${chatId}/messages?limit=50`, { token: bob.token })
  const viewOnceInHistory = bobViewOnceHistory.data.messages.find(
    (message) => message.id === viewOnceId,
  )
  assert(
    viewOnceInHistory?.viewOnce && !viewOnceInHistory.mediaUrl && !viewOnceInHistory.viewedAt,
    'history hides the view-once photo before it is opened',
  )

  const senderView = await api(`/chats/${chatId}/messages/${viewOnceId}/view`, {
    method: 'POST',
    token: alice.token,
  })
  assert(senderView.status === 403, 'the sender cannot open their own view-once photo')

  const bobView = await api(`/chats/${chatId}/messages/${viewOnceId}/view`, {
    method: 'POST',
    token: bob.token,
  })
  assert(
    bobView.status === 200 &&
      /^https?:\/\//.test(bobView.data.url) &&
      Boolean(bobView.data.message.viewedAt),
    'the recipient opens a view-once photo once and receives the URL',
  )
  const bobViewAgain = await api(`/chats/${chatId}/messages/${viewOnceId}/view`, {
    method: 'POST',
    token: bob.token,
  })
  assert(bobViewAgain.status === 409, 'a view-once photo cannot be opened twice')

  const forwardViewOnce = await api(`/chats/${chatId}/messages/${viewOnceId}/forward`, {
    method: 'POST',
    token: alice.token,
    body: { toChatId: carolChatId },
  })
  assert(forwardViewOnce.status === 400, 'view-once photos cannot be forwarded')

  const bobDeleteChat = await api(`/chats/${chatId}`, { method: 'DELETE', token: bob.token })
  assert(bobDeleteChat.status === 200, 'a user can delete a chat for themselves')
  const bobChatsAfterDelete = await api('/chats', { token: bob.token })
  assert(
    !bobChatsAfterDelete.data.chats.some((chat) => chat.id === chatId),
    'the deleted chat disappears for that user only',
  )
  const aliceChatsAfterDelete = await api('/chats', { token: alice.token })
  assert(
    aliceChatsAfterDelete.data.chats.some((chat) => chat.id === chatId),
    'deleting a chat does not affect the other member',
  )

  await aliceSocket.timeout(8000).emitWithAck('message:send', {
    chatId,
    type: 'text',
    text: 'Back again',
  })
  const bobChatsAfterMessage = await api('/chats', { token: bob.token })
  assert(
    bobChatsAfterMessage.data.chats.some((chat) => chat.id === chatId),
    'a new message brings a deleted chat back',
  )

  step('Unfriending and profile visitors')
  carolSocket = await connect(carol.token)
  const friendRemoved = waitFor(
    carolSocket,
    'friend:removed',
    (payload) => payload.chatId === carolChatId,
  )
  const unfriend = await api(`/users/${carol.user.username}/friend`, {
    method: 'DELETE',
    token: alice.token,
  })
  assert(unfriend.status === 200, 'a user can unfriend a friend')
  const removedEvent = await friendRemoved
  assert(removedEvent.chatId === carolChatId, 'friend:removed is broadcast to both users')

  const carolProfile = await api(`/users/${carol.user.username}`, { token: alice.token })
  assert(carolProfile.data.relationship.status === 'none', 'an unfriended profile shows no relationship')
  const aliceChatsAfterUnfriend = await api('/chats', { token: alice.token })
  assert(
    !aliceChatsAfterUnfriend.data.chats.some((chat) => chat.id === carolChatId),
    'unfriending deletes the shared chat for both users',
  )

  const visit = await api(`/users/${newUsername}`, { token: bob.token })
  assert(visit.status === 200, 'bob can open alice profile')
  const visitors = await api('/users/me/visitors', { token: alice.token })
  assert(
    visitors.status === 200 &&
      visitors.data.visitors.some((visitor) => visitor.user.id === bob.user.id),
    'profile visits are visible to the owner for the last 24 hours',
  )

  const gifSearch = await api('/gifs/search?q=hello', { token: alice.token })
  assert(
    gifSearch.status === 200 ||
      (gifSearch.status === 503 && gifSearch.data.error?.code === 'GIF_NOT_CONFIGURED'),
    'GIF search is proxied, or reports a missing provider key',
  )

  console.log(`\n✅ Smoke test passed — ${passed} assertions\nalice=${alice.user.username} bob=${bob.user.username} carol=${carol.user.username}`)
} catch (error) {
  console.error('\n❌ Smoke test failed:', error)
  process.exitCode = 1
} finally {
  aliceSocket?.disconnect()
  bobSocket?.disconnect()
  carolSocket?.disconnect()
}
