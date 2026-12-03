# TASKS — build in this order (tick as you go)

## M0 — Setup
- [x] Monorepo `client/` (Vite React TS + Tailwind dark `class`) and `server/` (Express TS, ts-node-dev/tsx)
- [x] `.env.example` for both, README with run steps, ESLint/Prettier

## M1 — Server foundation + auth
- [x] Mongo connection, config, error middleware, helmet/cors/rate-limit
- [x] User model, signup/login (bcrypt, JWT), `GET/PATCH /api/me`, auth middleware
- [x] Client: Login + Signup pages, authStore, ProtectedRoute, logout, http client with token

## M2 — Friends
- [x] `/api/users/search`, FriendRequest + Chat models, request routes (send/list/accept/decline)
- [x] Home page: chat list, Requests section, "+" button (top-right) + AddFriendModal

## M3 — Realtime messaging
- [x] Socket.io server with JWT auth + user rooms; `message:send` with ack, `message:new`
- [x] Message model + paginated history route
- [x] ChatPage: header (avatar + name), bubbles with both avatars, optimistic send, infinite scroll
- [x] Home: last-message preview, unread counts, live updates, `request:new`/`accepted`
- [x] Socket reconnect + refetch missed data, "connecting…" banner (Render cold start)

## M4 — Read receipts
- [x] delivered + read flow, `ReadTicks`, visibility-based read marking, live status updates

## M5 — Media + stickers
- [x] Cloudinary upload route (multer, type/size checks), client image resize/compress
- [x] Image + GIF messages, Sticker model/routes, StickerPicker in input bar (upload/send/delete)

## M6 — Settings + theming
- [x] Change username (unique), display name, avatar with square crop, `profile:updated` broadcast
- [x] App theme light/dark/system (cached in localStorage), chat theme (solid, custom, 9:16 wallpaper crop, bubble color, reset)

## M7 — Polish + deploy
- [x] Loading/empty/error states, toasts, accessibility, responsive two-pane desktop
- [ ] Deploy server to Render, client to Vercel, set env vars + CORS; update README
- [x] Optional: typing indicator
- [ ] Optional: online status

## M8 — Message edit/delete + public profiles (extension)
- [x] Server: `editedAt`/`deletedAt` on messages, `PATCH`/`DELETE /api/chats/:chatId/messages/:messageId`, `message:updated` broadcasts
- [x] Enforce windows server-side: edit within 5 minutes, delete within 24 hours, sender only; delete is a tombstone
- [x] Client: message actions menu, inline edit mode in the composer, tombstone rendering + "edited" label
- [x] `GET /api/users/:username` profile + relationship (`self`/`friends`/`incoming`/`outgoing`/`none`)
- [x] Client: `/user/:username` profile page with Message / Add friend / Accept / Decline / Edit profile, links from chat header, requests and add-friend modal
- [x] Right-click context menus for messages, sidebar chats and friend requests (keyboard/escape/outside-click handling, clipboard copy with fallback)
- [x] Extend smoke test with edit, delete and profile assertions (66 assertions)

## M9 — Social + privacy features (extension)
- [x] Unfriend from the profile page (`DELETE /api/users/:username/friend`), deleting the shared chat for both users and broadcasting `friend:removed`
- [x] Forward a message to another chat from the message menu (`POST /api/chats/:chatId/messages/:messageId/forward`), rejecting deleted and view-once messages
- [x] Profile visitor log for the last 24 hours (`ProfileVisit` model, TTL index, `GET /api/users/me/visitors`, visitors panel on your own profile)
- [x] Delete a chat for yourself only (`ChatClear` model, `DELETE /api/chats/:chatId`); it reappears when a new message arrives
- [x] Chat notifications: permission toggle in the sidebar, in-app toast, browser notification and unread count in the tab title
- [x] View-once photos: 10-second full-screen viewer, URL only released by `POST .../view`, no media URL in DTOs, best-effort screenshot/download blocking
- [x] Sticker upload limit raised to 1 MB (client + server)
- [x] GIF search in the sticker picker via Giphy or Tenor (`GET /api/gifs/search`, `GIPHY_API_KEY`/`TENOR_API_KEY`, graceful `GIF_NOT_CONFIGURED` message)
- [x] Mobile sidebar drawer with backdrop, Escape/outside-click close and header menu buttons on chat, profile and settings pages
- [x] Extend smoke test with forward, view-once, chat delete, unfriend, visitor and GIF assertions (86 assertions)

## Acceptance test (two real devices or two browsers)
1. Sign up `alice` and `bob` on different devices.
2. Alice finds `bob` via "+" → sends request → Bob sees it instantly → accepts.
3. Exchange text, image, GIF, sticker in real time.
4. Alice sees ticks: ✓ → ✓✓ → blue ✓✓ when Bob opens the chat.
5. Alice changes username, avatar, 9:16 wallpaper, dark mode; Bob sees her new name/avatar; settings persist after re-login on another device.
6. Bob goes offline, Alice sends messages; Bob reconnects and receives them.
