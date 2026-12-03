# Chatly

A WhatsApp/Telegram-style 1:1 chat app. Sign up with a username, find friends, accept requests, and chat in real time with text, photos, GIFs and stickers. Read receipts, message editing/deletion/forwarding, view-once photos, profiles with a 24-hour visitor log, unfriending, per-user chat deletion, chat notifications, per-user chat themes, and a synced light/dark app theme.

## Stack

| Part | Tech |
|---|---|
| Client | React 19, Vite, TypeScript, Tailwind CSS v4, Zustand, React Router, socket.io-client |
| Server | Node.js, Express, TypeScript, Socket.io, MongoDB + Mongoose, JWT, bcrypt, zod |
| Uploads | Cloudinary (production) or local `server/uploads` (development fallback) |

## Monorepo layout

```
client/          React app
  src/api/       REST client (the only place that calls fetch)
  src/socket.ts  Socket.io singleton
  src/store/     authStore, chatStore, themeStore, toastStore
  src/pages/     Login, Signup, Home, Chat, Profile, Settings, AppLayout
  src/components/Avatar, ChatListItem, MessageBubble, MessageInput, MessageActions,
                 StickerPicker, AddFriendModal, RequestsList, ThemePicker,
                 WallpaperPicker, ImageCropper, ReadTicks, ProtectedRoute, Toast,
                 ViewOnceViewer, ForwardModal, MobileMenuButton, ContextMenu, …
server/
  src/models/    User, FriendRequest, Chat, Message, Sticker, ProfileVisit, ChatClear
  src/routes/    auth, me, users, requests, chats, messages, stickers, upload, gifs
  src/socket/    JWT-authenticated Socket.io server
  src/middleware/auth, validate, error, rateLimit
  scripts/dev-mongo.ts   in-memory MongoDB for local development
```

## Local setup

Requirements: Node 20+ (this repo was built with Node 26), npm.

### 1. Server

```bash
cd server
npm install
cp .env.example .env        # then edit JWT_SECRET
```

Environment (`server/.env`):

| Variable | Required | Notes |
|---|---|---|
| `MONGODB_URI` | yes | defaults to `mongodb://127.0.0.1:27017/chatly` |
| `JWT_SECRET` | yes (in production) | 16+ chars; dev falls back with a warning |
| `CLIENT_ORIGIN` | yes | e.g. `http://localhost:5173` (comma-separated list allowed) |
| `PORT` | no | default `4000` |
| `SERVER_URL` | no | public URL used for locally-stored uploads |
| `CLOUDINARY_CLOUD_NAME` / `API_KEY` / `API_SECRET` | no | when unset, uploads go to `./uploads` |
| `GIPHY_API_KEY` / `TENOR_API_KEY` | no | enables GIF search in the sticker picker; without one the API returns `503 GIF_NOT_CONFIGURED` |

Start the database and the API (two terminals):

```bash
npm run db:dev     # in-memory MongoDB with data persisted in server/.data/mongo
npm run dev        # API on http://localhost:4000
```

Or point `MONGODB_URI` at a local MongoDB/Atlas cluster and only run `npm run dev`.

`db:dev` always binds `MONGO_PORT` (default `27017`) so the API can find it, and it waits briefly if a previous instance is still releasing the port. If the machine killed it hard and the saved WiredTiger files no longer open, the script moves `server/.data/mongo` to `server/.data/mongo-corrupt-<timestamp>` and starts fresh — run `npm run seed:demo` (with the API running) to restore the demo accounts.

### 2. Client

```bash
cd client
npm install
cp .env.example .env
npm run dev        # http://localhost:5173
```

| Variable | Notes |
|---|---|
| `VITE_API_URL` | API base, default `http://localhost:4000` |
| `VITE_SOCKET_URL` | Socket.io base, default `http://localhost:4000` |

## Scripts

| Folder | Command | What it does |
|---|---|---|
| client | `npm run dev` | Vite dev server |
| client | `npm run build` | type-check + production build |
| client | `npm run lint` | ESLint |
| server | `npm run dev` | API with `tsx watch` |
| server | `npm run db:dev` | local in-memory MongoDB (dev only) |
| server | `npm run smoke` | end-to-end API/socket test (server must be running) |
| server | `npm run seed:demo` | creates `demoalice` / `demobob` (password `secret123`) with a sample chat |
| server | `npm run build` | compile to `dist/` |
| server | `npm start` | run the compiled server |
| server | `npm run lint` | ESLint |

## Realtime events

`message:send` (ack with saved message), `message:new`, `message:updated` (edit/delete/view-once), `message:delivered`, `message:read`, `message:status`, `request:new`, `request:accepted`, `request:declined`, `profile:updated`, `friend:removed`, `typing`.

Messages to an offline user stay `sent`; when that user's socket connects, the server marks them `delivered` and notifies the sender. Clients refetch chats and the open conversation on reconnect, so missed messages are recovered.

## Message editing and deletion

Open the menu on one of your own messages (`⋯` next to the bubble):

- **Edit** is available for 5 minutes after sending and for text messages only. The composer switches into edit mode; `Enter` saves, `Esc` cancels. Edited messages show an "edited" label.
- **Delete** is available for 24 hours. It is a soft delete ("tombstone"): both users see *This message was deleted* and the chat preview updates; the message is not counted as unread.

The server enforces both windows and sender ownership (`PATCH`/`DELETE /api/chats/:chatId/messages/:messageId`), so hiding the buttons on the client is only a convenience.

## Profiles and unfriending

Every avatar/name in the chat header, the requests list and the add-friend modal links to `/user/:username`. The profile page shows the display name, picture, username and join month, plus the relationship-aware action: **Message**/**Unfriend** (friends), **Add friend** (strangers), **Accept**/**Decline** (incoming request) or **Edit profile** (yourself). The page never exposes another user's conversations.

**Unfriend** (`DELETE /api/users/:username/friend`) removes the friendship and deletes the shared chat and its messages for both people; both clients receive `friend:removed` and drop the chat immediately. A new friend request can be sent afterwards.

Your own profile also lists **Profile visitors** from the last 24 hours (name, @username and visit time). Refreshing a profile updates the existing row instead of adding duplicates, and a MongoDB TTL index clears old visits.

## View-once photos, forwarding and chat deletion

- **View-once:** tap the eye button next to the attach control, pick a photo, and send. The recipient sees a *Tap to view once* card; opening it calls `POST /api/chats/:chatId/messages/:messageId/view`, which releases the media URL once, clears it from the database, and shows the photo full-screen for 10 seconds. The sender and anyone who already opened it cannot reopen it, and it cannot be forwarded. Screenshot/download blocking is best-effort (context menu, dragging and selection are disabled) — browsers cannot guarantee it.
- **Forward:** right-click a message (or use its `⋯` menu) → **Forward** → choose a conversation. The message is copied into the destination chat as a normal message. Deleted and view-once messages are rejected.
- **Delete chat:** open a chat's `⋯` menu (header or sidebar) → **Delete chat**. This removes the chat only for you (`ChatClear`); the other member keeps it. It reappears automatically when a new message arrives.

## Notifications, GIFs and mobile

- The bell in the sidebar requests browser notification permission. Incoming messages show a short in-app toast when the chat is not the visible active chat, a browser notification when the tab is hidden and permission is granted, and the unread total in the tab title (`(3) Chatly`).
- The sticker picker has a **GIFs** tab backed by `GET /api/gifs/search`. Add `GIPHY_API_KEY` or `TENOR_API_KEY` to the server environment; the key never reaches the client. Without a key the tab explains that GIF search is not configured.
- On phones the sidebar becomes a slide-in drawer with a backdrop and close button, opened from the menu button on the chat, profile and settings headers. It closes on Escape, backdrop click or navigation. On desktop the two-pane layout is unchanged.

## Right-click menus

- **Message** → Copy text, Forward, Edit message (≤5 min), Delete message (≤24 h), Open photo/GIF/sticker, View profile.
- **Chat in the sidebar / chat header** → Open chat, Open in new tab, View profile, Delete chat.
- **Friend request** → View profile, Accept request, Decline request.

Menus open at the cursor, stay inside the viewport, and close on click-away, Escape, scroll or resize; arrow keys move between items. On touch devices a long-press triggers the same menu where the browser fires `contextmenu`. The native browser menu is untouched everywhere else (composer, search fields, ordinary links).

`npm run smoke` covers auth, friends, realtime delivery, receipts, pagination, media/stickers, offline delivery, message edit/delete, profiles, settings sync, forwarding, view-once, per-user chat deletion, unfriending, profile visitors and GIF search (86 assertions). It signs up three throwaway users, so wait a minute between runs if you hit the auth rate limit (10 requests/minute/IP).

## Deploy

**Server → Render (Web Service)**

- Build: `npm install && npm run build`
- Start: `npm start`
- Env: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN` (the Vercel URL), `CLOUDINARY_*`, `NODE_ENV=production`
- Free tier sleeps; the client shows a "Connecting… / waking up the server" banner and reconnects automatically.

**Client → Vercel**

- Root directory `client`, build `npm run build`, output `dist`
- Env: `VITE_API_URL` and `VITE_SOCKET_URL` pointing at the Render URL.
- `client/vercel.json` rewrites every path to `index.html`, so deep links like `/chat/:id` work on refresh.

## Security notes

- Passwords hashed with bcrypt (12 rounds); `passwordHash` is never serialized.
- Every route and socket event validates a JWT and checks chat membership.
- All bodies are zod-validated; text messages are rendered as plain text.
- Auth routes are rate-limited to 10/min/IP; uploads 30/10min.
- CORS (REST + Socket.io) is locked to `CLIENT_ORIGIN`.
- Allowed upload types: JPEG, PNG, WEBP, GIF. Limits: avatar 2 MB, wallpaper/chat/GIF 5 MB, sticker 1 MB.
- View-once media URLs are withheld from every message DTO until the recipient opens the photo; the URL is returned once and the database reference is cleared.

## Acceptance test (two browsers/devices)

1. Sign up `alice` and `bob`.
2. Alice uses **+** → finds `bob` → sends a request. Bob sees it instantly → Accept.
3. Exchange text, photo, GIF and sticker in real time.
4. Alice sees ✓ → ✓✓ → blue ✓✓ when Bob opens the chat.
5. Alice changes username, avatar, 9:16 wallpaper, and dark mode; Bob sees the new name/avatar; the settings persist after logging in on another device.
6. Bob goes offline; Alice sends messages; Bob reconnects and receives them.
7. Alice sends a message, opens `⋯` and edits it within 5 minutes; both sides show the new text with an "edited" label. She deletes it; both sides show *This message was deleted*. After the windows pass the same menu offers only what is still allowed.
8. Click a name/avatar to open `/user/:username`: Bob's profile offers **Message**; a stranger's offers **Add friend**; an incoming request offers **Accept**/**Decline**. The nav avatar opens your own profile with **Edit profile**.
9. Alice turns on the sidebar bell, then Bob sends a message while Alice is in another chat: Alice sees a toast and `(1) Chatly` in the tab title.
10. Alice right-clicks a message → **Forward** → sends it to a second conversation; the copy appears there for both members. A view-once message has no Forward action.
11. Alice sends a view-once photo; Bob taps it and sees it full-screen for 10 seconds, after which it cannot be opened again. The sender cannot open it, and neither side can forward it.
12. Alice opens a chat's `⋯` menu → **Delete chat**; the chat disappears for her but remains for Bob, and reappears if Bob sends a new message.
13. Bob opens Alice's profile (it appears under her **Profile visitors** for 24 hours), then Alice clicks **Unfriend** → confirms; the chat disappears for both.
14. In the sticker picker, open the **GIFs** tab and search (with `GIPHY_API_KEY`/`TENOR_API_KEY` configured) and send a GIF.
15. On a narrow screen, use the menu button in a chat/profile/settings header to open the sidebar drawer; close it with the backdrop, the X or Escape.
