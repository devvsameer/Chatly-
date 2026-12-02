# SPEC — screens, API, realtime, data model

## Routes (client)
`/login`, `/signup` (public) · `/` Home (DM list) · `/chat/:chatId` · `/settings` (protected)

## Data model (Mongoose)
```ts
User {
  _id, username, usernameLower (unique idx), passwordHash, displayName,
  avatarUrl?, 
  settings: { appTheme: 'light'|'dark'|'system',
              chatBg: { kind:'solid', color } | { kind:'image', url },
              bubbleColor },
  createdAt
}
FriendRequest { _id, from: ObjectId, to: ObjectId, status: 'pending'|'accepted'|'declined', createdAt }
   // unique idx on (from,to); block duplicate/reverse pending
Chat { _id, members: [ObjectId, ObjectId] (idx), lastMessage?: ObjectId, lastActivityAt, createdAt }
   // unique per pair (store sorted pair key)
Message { _id, chat (idx), sender, type: 'text'|'image'|'gif'|'sticker', text?, mediaUrl?,
          status: 'sent'|'delivered'|'read', deliveredAt?, readAt?, createdAt }
   // compound idx (chat, createdAt desc)
Sticker { _id, owner, url, mime, createdAt }   // max 100 per user
```

## REST API (all except auth need Bearer token)
| Method & path | Purpose |
|---|---|
| POST `/api/auth/signup` · `/api/auth/login` | returns `{token, user}` |
| GET `/api/me` · PATCH `/api/me` | profile + settings (username unique check, displayName, settings) |
| GET `/api/users/search?username=` | exact username lookup → `{id, username, displayName, avatarUrl}` or 404 |
| POST `/api/requests` `{username}` | send request (errors: self, already friends, pending exists) |
| GET `/api/requests/incoming` | pending requests with sender info |
| POST `/api/requests/:id/accept` · `/decline` | accept creates Chat, emits socket events |
| GET `/api/chats` | my chats with other member info, last message, unread count |
| GET `/api/chats/:id/messages?before=&limit=` | paginated history |
| POST `/api/chats/:id/read` | mark all incoming as read |
| GET/POST/DELETE `/api/stickers` | list / upload / delete my stickers |
| POST `/api/upload` `?kind=avatar\|wallpaper\|chat\|sticker` | multipart → Cloudinary → `{url}` |

Upload limits: avatar ≤ 2 MB, wallpaper ≤ 5 MB, chat image ≤ 5 MB, GIF ≤ 5 MB, sticker ≤ 500 KB. Allowed: jpeg/png/webp/gif only. Client resizes images (max 1280px, quality 0.8) before upload; GIFs not re-encoded.

## Realtime (Socket.io)
Auth middleware verifies JWT; each socket joins room `user:<id>`.
| Event | Direction | Payload |
|---|---|---|
| `message:send` | C→S | `{chatId, type, text?, mediaUrl?, tempId}` → ack `{message, tempId}` |
| `message:new` | S→C (to recipient) | `message` → client replies `message:delivered` |
| `message:delivered` | C→S | `{messageId}` → server notifies sender via `message:status` |
| `message:read` | C→S | `{chatId}` → server marks read, sends `message:status` `{chatId, upTo, status:'read'}` to sender |
| `request:new` / `request:accepted` | S→C | request/chat objects |
| `profile:updated` | S→C (to friends) | `{userId, username, displayName, avatarUrl}` |
| `typing` (optional) | both | `{chatId, isTyping}` |
| `presence` (optional) | S→C | `{userId, online}` |
On reconnect, client refetches chats and any missed messages. Messages sent to an offline user stay `sent` and become `delivered` when they next connect.

## Screens
**Login / Sign up**: username, password (+confirm), inline validation, server error display.

**Home**: top bar with title, **"+" button top-right**, settings icon. "Requests (n)" section with Accept/Decline. Chat list sorted by last activity: **other user's avatar + name**, last message preview ("Photo"/"Sticker"/"GIF"), time, unread badge. Empty state. "+" modal: username input → Find → result card → Send request; handle not found / self / already friends / pending.

**Chat**: header with back, **avatar + name** of the other user. Messages show avatars for both sides (own on right, friend's on left) with names in the header. Background = my chat theme (solid color or 9:16 image, `cover`). Bubbles with time and `ReadTicks` (grey ✓ sent, grey ✓✓ delivered, blue ✓✓ read). Date separators, infinite scroll up, auto-scroll down, "jump to latest". Input bar: text, send, attach image, **sticker/GIF button** opening the sticker tray (grid of my stickers, "+" to upload, tap to send, long-press to delete). Mark read only when chat is open and `document.visibilityState === 'visible'`.

**Settings**: change username (unique), display name, profile picture (square crop); chat theme — solid color grid + custom picker, 9:16 wallpaper upload with crop, bubble color, reset, live preview; app theme Light/Dark/System; logout.

## Security & quality
helmet, CORS locked to client origin, rate limit on auth (e.g. 10/min/IP) and uploads, zod validation, escape/render text as plain text (no HTML), JWT secret from env, never trust `sender` from client (use token user). Friends-only: only members of a request-accepted chat can message each other.
