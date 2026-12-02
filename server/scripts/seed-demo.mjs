/**
 * Seeds a demo conversation between two fixed accounts so the UI can be inspected.
 * Run: node scripts/seed-demo.mjs
 */
import { io } from 'socket.io-client'
import { deflateSync } from 'node:zlib'

const API = process.env.API_URL ?? 'http://localhost:4000'
const PASSWORD = 'secret123'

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
  if (!response.ok) console.log(`  ${method} ${path} -> ${response.status}`, data)
  return { status: response.status, data }
}

async function ensureUser(username) {
  const created = await api('/auth/signup', {
    method: 'POST',
    body: { username, password: PASSWORD },
  })
  if (created.status === 201) return created.data
  const login = await api('/auth/login', {
    method: 'POST',
    body: { username, password: PASSWORD },
  })
  if (login.status !== 200) throw new Error(`cannot sign in ${username}: ${login.status}`)
  return login.data
}

function connect(token) {
  return new Promise((resolve, reject) => {
    const socket = io(API, { auth: { token }, transports: ['websocket'] })
    socket.on('connect', () => resolve(socket))
    socket.on('connect_error', reject)
  })
}

function send(socket, chatId, message) {
  return socket.timeout(8000).emitWithAck('message:send', { chatId, ...message })
}

// A flat colour JPEG so the seeded photos look like real photos in the bubble.

const CRC_TABLE = (() => {
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n += 1) {
    let c = n
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c >>> 0
  }
  return table
})()

function crc32(buffer) {
  let c = 0xffffffff
  for (const byte of buffer) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const length = Buffer.alloc(4)
  length.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([length, body, crc])
}

function gradientPng(width, height, from, to) {
  const raw = Buffer.alloc((width * 3 + 1) * height)
  let offset = 0
  for (let y = 0; y < height; y += 1) {
    raw[offset] = 0
    offset += 1
    for (let x = 0; x < width; x += 1) {
      const t = (x / width) * 0.65 + (y / height) * 0.35
      raw[offset] = Math.round(from[0] + (to[0] - from[0]) * t)
      raw[offset + 1] = Math.round(from[1] + (to[1] - from[1]) * t)
      raw[offset + 2] = Math.round(from[2] + (to[2] - from[2]) * t)
      offset += 3
    }
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(width, 0)
  header.writeUInt32BE(height, 4)
  header[8] = 8
  header[9] = 2
  const idat = deflateSync(raw)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

async function upload(token, buffer, kind, name) {
  const form = new FormData()
  form.append('file', new Blob([buffer], { type: 'image/png' }), name)
  const result = await api(`/upload?kind=${kind}`, { method: 'POST', token, form })
  return result.data.url
}

const alice = await ensureUser('demoalice')
const bob = await ensureUser('demobob')

const chats = await api('/chats', { token: alice.token })
const existing = chats.data.chats.find((chat) => chat.members.some((member) => member.id === bob.user.id))
let chatId = existing?.id

if (!chatId) {
  const sent = await api('/requests', {
    method: 'POST',
    token: alice.token,
    body: { username: bob.user.username },
  })
  const incoming = await api('/requests/incoming', { token: bob.token })
  const incomingRequest = incoming.data.requests[0] ?? sent.data?.request ?? null
  const accepted = incomingRequest
    ? await api(`/requests/${incomingRequest.id}/accept`, { method: 'POST', token: bob.token })
    : null
  chatId = accepted?.data?.chat?.id
}

if (!chatId) throw new Error('could not create a chat')

const aliceSocket = await connect(alice.token)
const bobSocket = await connect(bob.token)

const history = await api(`/chats/${chatId}/messages?limit=50`, { token: alice.token })
if ((history.data?.messages?.length ?? 0) === 0) {
  const photoA = await upload(alice.token, gradientPng(640, 420, [14, 165, 233], [99, 102, 241]), 'chat', 'sunset.png')
  const photoB = await upload(bob.token, gradientPng(640, 480, [251, 146, 60], [219, 39, 119]), 'chat', 'warm.png')
  const stickerForm = new FormData()
  stickerForm.append('file', new Blob([gradientPng(256, 256, [250, 204, 21], [236, 72, 153])], { type: 'image/png' }), 'sticker.png')
  const sticker = await api('/stickers', { method: 'POST', token: alice.token, form: stickerForm })

  await send(aliceSocket, chatId, { type: 'text', text: 'Hey Bob! Did the new theme land? ✨' })
  await send(bobSocket, chatId, { type: 'text', text: 'Just saw it — that wallpaper is lovely.' })
  await send(aliceSocket, chatId, { type: 'image', mediaUrl: photoA })
  await send(bobSocket, chatId, { type: 'text', text: 'Whoa. Where was that taken?' })
  await send(aliceSocket, chatId, { type: 'text', text: 'Rooftop, right before the storm.\nWe should go again.' })
  await send(bobSocket, chatId, { type: 'image', mediaUrl: photoB })
  if (sticker.data?.sticker?.url) {
    await send(aliceSocket, chatId, { type: 'sticker', mediaUrl: sticker.data.sticker.url })
  }
  await send(bobSocket, chatId, { type: 'text', text: 'Deal — Saturday? ☕' })
}

aliceSocket.disconnect()
bobSocket.disconnect()
console.log(`Seeded demo chat ${chatId} for demoalice <-> demobob`)
