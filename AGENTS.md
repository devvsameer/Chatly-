# AGENTS.md — Instructions for the coding agent

Build the app described in `PLAN.md`, `SPEC.md` and `TASKS.md` (this folder).

## Rules
- Monorepo with two folders: `client/` and `server/`. Work through `TASKS.md` in order; run and test each milestone before the next; tick the checkbox when done.
- **Client**: React + Vite + TypeScript + Tailwind + Zustand + React Router + socket.io-client.
- **Server**: Node.js + Express + TypeScript + Socket.io + MongoDB (Mongoose) + JWT + bcrypt + zod + helmet + cors + express-rate-limit + multer + Cloudinary.
- Secrets only in `.env` (provide `.env.example` for both folders). Never commit real secrets.
- Validate every request body with zod. Never return `passwordHash`. Authorize every route and socket event (a user may only touch chats they belong to).
- Client talks to the server only via `client/src/api/` (REST) and `client/src/socket.ts` (realtime). Components never call `fetch` directly.
- `localStorage` on the client holds only: JWT, app theme, cached last-opened route. Everything else comes from the server.
- Mobile-first UI, two-pane on desktop, full light/dark support.
- No `any`. After each milestone run build + lint in both folders.
- If a requirement is ambiguous, choose the simplest option and note it in `DECISIONS.md`.
