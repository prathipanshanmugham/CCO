# Clelia & Co. — Design Studio platform (v2)

Customers describe a piece of jewellery, see it in 3D and AR at real size, and request a quote. Staff price it from the 3D metal weight, a manager approves, the customer pays an advance through Razorpay, and the piece goes to 3D printing and casting from the exported files. Includes the **Scorpling** sub-brand for iced-out jewellery at `/scorpling`.

The customer side is a light-only website: the home page's 3D jewel reshapes as the visitor types, the studio is a two-step configurator built for phones first (320 px and up), and the staff console sits behind **Staff login** in the footer.

```
apps/web        React 18 + Vite — website, design studio, tracking & payment page, staff console
apps/api        Node 22 + Express + PostgreSQL — auth, roles, quotes, pricing, payments, AI image proxy
packages/engine Procedural jewellery geometry in mm, volume→weight, STL/3MF/OBJ/GLB exporters
deploy          Docker Compose (Caddy HTTPS + app + Postgres), deploy.sh, backups, DEPLOY.md
```

## Run locally

```bash
npm install
# PostgreSQL 14+ running locally, then:
cp apps/api/.env.example apps/api/.env   # set DATABASE_URL, APP_SECRET, ADMIN_PASSWORD
npm run dev                               # API on :4000, web on :5173 (proxies /api)
npm test                                  # API end-to-end tests (uses the DATABASE_URL in apps/api/.env)
```

First start runs the SQL migrations, seeds default settings and creates the admin from `ADMIN_EMAIL` / `ADMIN_PASSWORD`. `npm run db:seed -w apps/api` adds demo staff/manager accounts (password `clelia123`) for a staging server.

## Deploy

See **[deploy/DEPLOY.md](deploy/DEPLOY.md)** — Hostinger VPS, one command.

## How the pieces fit

**Website** (`/`, `/scorpling`): a live 3D jewel in the hero that rebuilds from whatever the visitor types (metal swatches re-tint it in place, real diamond glints follow the stones), four promises (pay only after approving, every price checked by a manager, secure payment or real millimetres, tracking), a scroll story that takes the same piece through design → resin print → cast → finish, a piece gallery, a live itemised estimate of the piece on screen worked out with the same calculation as quotes, the two houses, questions, and a closing prompt. Every prompt opens the studio with the sentence carried over. Headline, introductions, questions, contact details, address and the estimate switch are in *Pricing & content → Website text / Questions*.

**Scorpling** uses its winged-scorpion logo (`apps/web/src/assets/brand`) in gold and ice foil, Bebas Neue poster type, a gold ticker and black-on-white controls; Clelia & Co. stays in Bodoni and wine. Both are light only.

**Design studio** (`/studio`, `/scorpling/studio`), two steps:
1. *Design* — the 3D view stays pinned at the top on phones with five tabs under it (Idea, Metal, Stone, Size, Style); on desktop everything sits beside the view. Pick a piece, describe it, choose metal and stone (weight shown per metal), adjust real-millimetre sizes with sliders and ± buttons, compare three takes, optional AI concept images, “See it at real size” (AR). The draft is kept on the device.
2. *Your details* — name, mobile, optional email, PIN code (fills city and state), address, notes. Then the reference number with WhatsApp and copy-link shortcuts.

Print files (STL, 3MF, OBJ, GLB) and a preview are exported in the browser from a clean, unposed build and uploaded with the request.

Piece images in `apps/web/public/pieces` are rendered with the site's own 3D stage: `npm run render:pieces -w apps/web` (needs a Chromium; set `CHROMIUM_PATH`).

**Tracking** (`/track/:ref?t=token`): status timeline, itemised quote once approved, accept / decline, pay advance or full via Razorpay, pay balance later.

**Staff console** (`/staff`):
- *Staff* — pick up requests, price from the 3D weight (rates default from settings), add stones, send for approval, update production, notes.
- *Manager* — everything above plus approve / send back (never their own pricing), assign work, record cash/UPI payments, view AI usage.
- *Admin* — users & roles, pricing & content, AI provider keys (OpenRouter / OpenAI / Gemini; encrypted at rest; test button; monthly budget), activity log.

**Quote statuses**: NEW → IN_REVIEW → PENDING_APPROVAL → (CHANGES_REQUESTED →) QUOTED → ACCEPTED → IN_PRODUCTION → READY → SHIPPED → COMPLETED, plus DECLINED / CANCELLED. Transitions and who may trigger them live in `apps/api/src/services/quotes.js` and `lib/auth.js`.

## API (summary)

| Area | Endpoints |
|---|---|
| Public | `GET /api/content`, `GET /api/pincode/:pin`, `POST/PATCH/GET /api/designs[/:id]`, `POST /api/designs/:id/references`, `POST /api/designs/:id/model`, `POST /api/designs/:id/images`, `POST /api/quotes` |
| Tracking | `GET /api/track/:ref?t=`, `POST …/accept`, `POST …/decline`, `POST …/pay`, `POST …/pay/verify` |
| Payments | `POST /api/payments/razorpay/webhook` |
| Auth | `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password` |
| Staff | `GET /api/staff/dashboard`, `GET /api/staff/quotes`, `GET /api/staff/quotes/:id`, `POST …/price[?preview=1]`, `POST …/action`, `POST …/notes`, `POST …/assign`, `POST …/manual-payment`, `GET /api/staff/files/*` |
| Admin | `GET/POST/PATCH /api/admin/users`, `GET /api/admin/settings`, `PUT /api/admin/settings/:key`, `GET /api/admin/ai`, `PUT /api/admin/ai/:provider/key`, `PATCH/DELETE /api/admin/ai/:provider`, `POST /api/admin/ai/:provider/test`, `GET /api/admin/audit` |

Errors are `{ error, details? }`. Staff sessions are httpOnly cookies (12 h). Customers authenticate per request with the tracking token or their phone number.

## Security notes

- AI provider keys: AES-256-GCM, key derived from `APP_SECRET`; only the last 4 characters are ever returned.
- Razorpay: checkout signature verified server-side; webhook HMAC verified on the raw body; events are idempotent.
- Rate limits on login, design creation, quote requests and AI images per IP; Helmet headers; CORS locked to `PUBLIC_URL`.
- Model files are downloadable by signed-in staff only; design images use unguessable paths.
