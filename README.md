# Reading List — Assignment 11 (JWT authentication, roles, ownership)

Express 5 + Mongoose 9 API with JWT auth, and a React (Vite) client with Context + React Router.

## Run it

```bash
# 1. Database (from the repo root)
docker compose up -d

# 2. Server
cd server
cp .env.example .env        # then edit JWT_SECRET, SEED_PASSWORD, ADMIN_*
npm install
npm run seed                # users, authors, books (needs SEED_PASSWORD)
npm run seed-admin          # optional: your own administrator (ADMIN_EMAIL / ADMIN_PASSWORD)
npm run dev                 # http://localhost:3000

# 3. Client (new terminal)
cd client
cp .env.example .env
npm install
npm run dev                 # http://localhost:5173
```

Environment variables — server: `PORT`, `CLIENT_ORIGIN`, `MONGODB_URI`, `JWT_SECRET` (>= 32 chars, the server exits otherwise), `JWT_EXPIRES_IN`, `SEED_PASSWORD`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`. Client: `VITE_API_URL`.
Seeded accounts: `alice@example.com`, `bob@example.com` (users), `admin@example.com` (admin); all use `SEED_PASSWORD`.
Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`.

## File organization

```
compose.yaml                    MongoDB 8, 127.0.0.1 only, named volume
server/server.js                app setup, middleware order, all routes, start-up
server/http.js                  HttpError, the single DB-error -> HTTP translator, route() wrapper
server/bookQuery.js             validation/parsing of GET /api/books query options
server/models/{User,Author,Book}.js, shared.js (shared toJSON transform)
server/middleware/{logger,validateId,auth}.js
server/seed.js, seed-admin.js
client/src/api/{request,auth,books,authors}.js   the only code that calls fetch
client/src/{AuthContext,ProtectedRoute,App,main}.jsx
client/src/pages/{LoginPage,BooksPage}.jsx, components/*
```

## Middleware order (and why)

1. `requestLogger` — first, so every request is logged when it finishes (method, URL, status, duration; never body or `Authorization`).
2. `cors` (single origin) — before auth so the browser's `OPTIONS` preflight, which carries no token, is answered.
3. `express.json()` — parses bodies before any route; malformed JSON is turned into a JSON 400 by the error handler.
4. Public routes (`/api/auth/register`, `/api/auth/login`) — registered before the auth lines.
5. `app.use(prefix, requireAuth)` for `/api/me`, `/api/books`, `/api/authors`, `/api/stats` — prefix-based, so any route added later is protected automatically.
6. Routes; per route: `requireRole('admin')` (after `requireAuth`) then `validateId` (so a non-admin gets 403, not a 400 hint), then the handler.
7. `/api` 404 fallback, then the four-parameter error handler (logs, answers `{ "error": "Something went wrong" }`).

## Design notes

- **72 bytes:** bcrypt only uses the first 72 bytes of the password, so longer passwords would silently be truncated (two different long passwords could be equal). Registration rejects `Buffer.byteLength(password) > 72` (bytes, not characters: multi-byte characters count more).
- **`rating` rule:** implemented in a `pre('validate')` hook because Mongoose validates only *modified* paths; a `PATCH { read: false }` would otherwise skip a validator attached to `rating`.
- **Per-owner uniqueness:** unique index on `(owner, author, title)` with collation `{ locale: 'en', strength: 2 }` (case-insensitive). `Book.syncIndexes()` at start-up and in the seed drops the old Assignment 10 `(author, title)` index.
- **Same 401 for unknown email / wrong password:** the password is compared against a dummy bcrypt hash when the user does not exist, so both paths cost one bcrypt comparison.
- **Ownership:** every book query (list, one, update, delete, count, stats) filters on `owner: req.user._id`; another user's book is a 404.
- **Stats:** `$match` on the owner, then `$facet` with two `$group` stages; computed in the database on each request.
- **Unrated books when sorting by rating:** MongoDB treats `null` as the lowest value, so they come first when ascending and last when descending.

## Self-study notes
TODO (write in your own words after reading the docs): `jwt.verify` options and errors (`algorithms`, `TokenExpiredError` and `NotBeforeError` extend `JsonWebTokenError`); `WWW-Authenticate: Bearer` (required on 401 to say which scheme is expected, RFC 9110); dummy-hash timing defense (above); `crypto.randomBytes` for the secret; expired token via a tiny `expiresIn` (e.g. `JWT_EXPIRES_IN=1s`, wait 2 s); refresh tokens (short-lived access token + long-lived revocable refresh token; explain only).

## Testing evidence (curl --include)
TODO: paste the real output of each command. Replace `$TOKEN`, `$ADMIN`, ids with your own values.

```bash
B=http://localhost:3000/api
curl -i -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"email":"carol@example.com","password":"correct-horse-1"}'
curl -i -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"email":"dave@example.com","password":"correct-horse-1","role":"admin"}'   # still a user
curl -i -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"email":"carol@example.com","password":"correct-horse-1"}'                 # 409
curl -i -X POST $B/auth/register -H 'Content-Type: application/json' -d '{"email":"not-an-email","password":"short"}'                                # 400
curl -i -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"<SEED_PASSWORD>"}'                   # 200
curl -i -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"email":"alice@example.com","password":"wrong"}'                              # 401
curl -i -X POST $B/auth/login -H 'Content-Type: application/json' -d '{"email":"nobody@example.com","password":"wrong"}'                            # 401, identical
curl -i $B/me -H "Authorization: Bearer $TOKEN"                                                                                                      # 200
curl -i $B/me                                                                                                                                        # 401
curl -i $B/me -H "Authorization: Bearer ${TOKEN}x"                                                                                                   # tampered
# expired: start the server with JWT_EXPIRES_IN=1s, log in, wait 2 s, call /me
curl -i $B/books/<ID_OF_BOBS_BOOK> -H "Authorization: Bearer $TOKEN"                                                                                # 404
curl -i -X POST $B/books -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' -d '{"title":"T","author":"<AUTHOR_ID>","year":2001,"owner":"<BOBS_USER_ID>"}'   # owner = you
curl -i -X DELETE $B/authors/<AUTHOR_ID> -H "Authorization: Bearer $TOKEN"                                                                           # 403
curl -i -X DELETE $B/authors/<AUTHOR_ID> -H "Authorization: Bearer $ADMIN"                                                                           # 409 (has books) or 204
curl -i $B/stats -H "Authorization: Bearer $ALICE"; curl -i $B/stats -H "Authorization: Bearer $BOB"
```

mongosh (`docker compose exec mongo mongosh readinglist`): `db.users.findOne()`, `db.books.findOne()` — TODO paste output and explain (users: `passwordHash` stored, no plain password; books: `owner` and `author` are ObjectId references).

Preflight: TODO screenshot/description of the Network tab `OPTIONS` request for a call with `Authorization` (look for `Access-Control-Allow-Origin: http://localhost:5173` and `Access-Control-Allow-Headers: authorization`).

## Reasoning questions
TODO: run each experiment and answer in 2–4 sentences of your own words.
1. Order — move `app.use(cors(...))` after the `requireAuth` lines; watch the console and the `OPTIONS` request.
2. Hashing — time `bcrypt.hash` with cost 10 vs 14 (`console.time`).
3. Tampering — edit the payload's `role` (base64url) without re-signing; compare with `jwt.decode`.
4. Status codes — e.g. 401 no token on `/api/me`; 403 user deleting an author; 404 another user's book.
5. Login messages — compare bodies, headers and timing (repeat ~20 times).
6. Logout — the old token still works with curl until it expires (JWTs are stateless).
7. Token storage — `localStorage`; XSS can read it; `httpOnly` cookies bring CSRF.

## Challenges
TODO.
#   a s s i g n m e n t 1 1  
 