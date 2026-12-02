# DECISIONS

Ambiguities and the simplest choices made, plus deliberate deviations.

1. **bcryptjs instead of native bcrypt.** Native `bcrypt` needs a compiler toolchain on Windows/hosted builders; `bcryptjs` is a drop-in implementation of the same algorithm. Cost is 12, matching the spec.
2. **Express 4 + Zod 3.** Latest stable typings; same API surface described in the plan.
3. **Tailwind v4 (CSS-first).** `@custom-variant dark` implements class-based dark mode as required, without a `tailwind.config.js`.
4. **Local upload fallback.** When `CLOUDINARY_*` is not configured (development), images are written to `server/uploads` and served at `/uploads`. Production should set Cloudinary; the response shape (`{url}`) is identical. Deleting stickers/messages does not delete remote files.
5. **Single status field per message.** Chats are strictly 1:1, so `status`/`deliveredAt`/`readAt` on the message is enough. The recipient's client sends `message:delivered` as soon as a message arrives, and `message:read` when the chat is open and the tab is visible.
6. **Read marking uses REST + socket.** The open chat calls both `POST /api/chats/:id/read` (works offline/on reconnect) and `message:read` over the socket (low latency). Both are idempotent.
7. **User rooms, no chat rooms.** Every socket joins `user:<id>`; events go to user rooms. On reconnect the client refetches chats, requests and the currently open conversation.
8. **Unread counts are computed server-side** (messages not sent by me with status ≠ `read`). This avoids maintaining per-chat counters.
9. **Cursor pagination by timestamp.** `GET /api/chats/:id/messages?before=<ISO>&limit=50` returns messages in chronological order plus `hasMore`/`nextBefore`.
10. **App theme is cached locally** (`chatly.theme`) and applied before first paint to avoid a flash; the server value wins after login and is synced on change.
11. **Chat theme is purely personal** (per spec): my background/bubble settings never affect what my friend sees.
12. **Image processing is client-side.** Photos are resized to ≤1280 px at quality 0.8; GIFs are never re-encoded (so they stay animated). Avatars are cropped square at 512 px; wallpapers 9:16 at 1080×1920.
13. **Settings PATCH merges partial settings.** Sending `{settings:{appTheme}}` leaves the chat theme intact, which keeps independent settings UIs simple.
14. **Friend requests:** duplicate/reverse pending requests are rejected with distinct codes; declined requests can be re-sent by reusing the row (the unique `(from,to)` index would otherwise block it).
15. **Typing indicator implemented; presence not.** `typing` was cheap to add. Online status is optional in the spec and was left out to keep the socket surface small.
16. **In-memory MongoDB dev script** (`npm run db:dev`) requires no local MongoDB install. It is development-only; production uses `MONGODB_URI`.
17. **JWT secret in development.** If `JWT_SECRET` is absent, the server logs a warning and uses a dev-only secret. It refuses to start in production without one.
18. **Last route cache** stores the exact path (`/`, `/chat/:id`, `/settings`) and is used only to restore the last-opened route after login. It is cleared on explicit logout so a different account never lands in someone else's chat.
19. **Modals scroll** (`max-height: 100dvh`) instead of clipping, so the 9:16 wallpaper cropper's buttons stay reachable on short screens.
20. **Outgoing friend requests are not cached** on the client (the spec only defines an incoming list); sending a duplicate surfaces the server's `PENDING` message in the modal. Already-friends and incoming-pending states are detected from cached chats/requests and shown before sending.
21. **Message edit/delete windows** are 5 minutes (edit) and 24 hours (delete), measured from `createdAt` and enforced by the server; the client mirrors the same constants (`client/src/lib/messageWindows.ts`) to hide unavailable actions and show "5 min left" / "24 h left". Only the sender can edit or delete.
22. **Delete is a soft delete.** The message stays in history with `deletedAt`, its text/media are cleared and both users see "This message was deleted". This keeps cursor pagination, read receipts and the chat's last-message preview consistent, and unread counts skip deleted messages.
23. **Editing is text-only.** `PATCH` accepts `{text}` only (1–4000 chars, same as send); image/GIF/sticker messages can be deleted but not edited. Edited messages show "edited" next to the timestamp.
24. **Update fan-out uses `message:updated`.** Edit and delete broadcast the full message DTO to every chat member including the sender; applying it is idempotent, so the sender's optimistic state converges without a separate event type.
25. **Profile "message" action does not expose conversation history.** `GET /api/users/:username` returns only the public profile (`id`, `username`, `displayName`, `avatarUrl`, `createdAt`) plus a `relationship` (`self`/`friends`/`incoming`/`outgoing`/`none` with `chatId`/`requestId`). The Message button only appears for friends and navigates to the existing chat.
26. **Right-click (and long-press) context menus.** Messages, sidebar chats and friend requests open a small cursor-anchored menu (`ContextMenu` portal). It is clamped inside the viewport, closes on outside click, Escape, scroll or resize, and supports arrow-key navigation. The native browser menu is suppressed only on those elements, so the composer, search fields and other links keep standard behavior. Message menus expose exactly the allowed actions (copy text, edit ≤5 min, delete ≤24 h, open media, view profile), and Delete still passes through the confirmation sheet. Copy falls back to `document.execCommand('copy')` when the async Clipboard API is unavailable or denied (e.g. plain-HTTP origins).
