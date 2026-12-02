# PLAN — "Chatly" (working name): online 1:1 chat app

## Goal
WhatsApp/Telegram-style DM app people can use from different devices. Sign up with username + password, find friends by username, send/accept requests, chat in real time, send images/GIFs/stickers, read receipts, profile + chat theme + app theme settings.

## Architecture
```
Client (React, Vercel)  <--HTTPS REST-->  Server (Express, Render)  <-->  MongoDB Atlas
        \______________ WebSocket (Socket.io) ______________/            Cloudinary (images)
```
- **REST** for auth, users, requests, chats, history, settings, uploads.
- **Socket.io** for live messages, delivery/read receipts, request notifications, (optional) typing + online status.
- **MongoDB (Atlas free tier)** for all data. **Cloudinary (free tier)** for avatars, wallpapers, stickers, chat images/GIFs; DB stores only URLs.
- **JWT** (7-day expiry) sent as `Authorization: Bearer` for REST and in `socket.handshake.auth.token` for sockets. Passwords hashed with bcrypt (cost 12).

## Folder structure
```
chatly/
  client/src/
    api/ (http.ts, auth.ts, users.ts, requests.ts, chats.ts, messages.ts, stickers.ts, upload.ts)
    socket.ts
    store/ (authStore, chatStore, themeStore)
    pages/ (Login, Signup, Home, Chat, Settings)
    components/ (Avatar, ChatListItem, MessageBubble, MessageInput, StickerPicker,
                 AddFriendModal, RequestsList, ThemePicker, WallpaperPicker,
                 ImageCropper (square + 9:16), ReadTicks, ProtectedRoute, Toast)
    lib/ (image.ts resize/compress, time.ts)
  server/src/
    index.ts, app.ts, config.ts
    models/ (User, FriendRequest, Chat, Message, Sticker)
    routes/ (auth, users, requests, chats, messages, stickers, upload)
    middleware/ (auth, validate, error, rateLimit)
    socket/ (index.ts, handlers.ts)
    lib/ (cloudinary.ts, jwt.ts)
```

## Deployment
- Server → Render (Web Service), env: `MONGODB_URI`, `JWT_SECRET`, `CLIENT_ORIGIN`, `CLOUDINARY_*`.
- Client → Vercel, env: `VITE_API_URL`, `VITE_SOCKET_URL`.
- Note: Render free tier sleeps after inactivity (first request ~30s). Client should show a "connecting…" state and auto-reconnect.
- CORS must allow only `CLIENT_ORIGIN`, for both REST and Socket.io.

## Key design points
1. **Auth**: unique case-insensitive username (3–20, `[a-z0-9_]`), password ≥ 6. Login returns JWT + user.
2. **Friends**: "+" on Home → enter username → send request → recipient gets it live (socket) → accept/decline → accept creates Chat.
3. **Chat**: paginated history (50 per page, cursor by `createdAt`), live messages, optimistic send with client temp id.
4. **Read receipts**: `sent` (saved on server) → `delivered` (recipient's socket received it) → `read` (recipient has chat open + tab visible). Sender updates live.
5. **Settings** stored on the server per user (syncs across devices): username, display name, avatar, chat background, bubble color, app theme (also cached in localStorage to avoid flash).
