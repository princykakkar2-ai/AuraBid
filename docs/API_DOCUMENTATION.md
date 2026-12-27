# Aurabid API Documentation (Priority 1 — v1.1.0)

Interactive OpenAPI / Swagger UI is available when the backend is running:
- **Swagger UI:** `http://localhost:9000/swagger-ui.html`
- **OpenAPI JSON Spec:** `http://localhost:9000/v3/api-docs`
- **H2 Database Console:** `http://localhost:9000/h2-console` (`jdbc:h2:mem:auctiondb`, user: `sa`, password: *(empty)*)

All protected endpoints require the HTTP header:
```http
Authorization: Bearer <jwt_token>
```

---

## Standard Error Response Format

Every error returns a clean JSON body without stack traces:
```json
{
  "timestamp": "2026-12-27T08:00:00Z",
  "status": 400,
  "error": "Bad Request",
  "message": "Validation failed",
  "path": "/api/auth/register",
  "fieldErrors": {
    "password": "Password must include uppercase, lowercase, digit, and special character"
  }
}
```

---

## 1. Authentication (`/api/auth`)

| Method | Endpoint | Auth | Roles | Status Codes |
|--------|----------|------|-------|--------------|
| `POST` | `/api/auth/register` | Public | Any | `201`, `400`, `409` |
| `POST` | `/api/auth/login` | Public | Any | `200`, `400`, `401` |
| `POST` | `/api/auth/logout` | Bearer JWT | Any | `200`, `401` |
| `GET` | `/api/auth/me` | Bearer JWT | Any | `200`, `401`, `404` |

### `POST /api/auth/register`
*(Note: Any `role` field supplied by the client is ignored; all self-registered accounts start as `PARTICIPANT`.)*
```json
// Request
{
  "fullName": "Aarav Sharma",
  "email": "aarav@example.com",
  "password": "StrongPassword!1",
  "confirmPassword": "StrongPassword!1"
}

// Response (201 Created)
{
  "token": "eyJhbGciOiJIUzI1NiJ9...",
  "tokenType": "Bearer",
  "expiresInMs": 86400000,
  "user": {
    "id": 6,
    "fullName": "Aarav Sharma",
    "email": "aarav@example.com",
    "role": "PARTICIPANT",
    "createdAt": "2026-12-27T08:00:00Z",
    "updatedAt": "2026-12-27T08:00:00Z"
  }
}
```

### `POST /api/auth/login`
```json
// Request
{
  "email": "aarav@example.com",
  "password": "StrongPassword!1"
}
```
Returns the same `AuthResponse` JSON (`200 OK`), or `401 Unauthorized` on invalid credentials.

---

## 2. User Dashboards (`/api/users/me`)

| Method | Endpoint | Auth | Roles | Description |
|--------|----------|------|-------|-------------|
| `GET` | `/api/users/me/rooms` | Bearer JWT | Any | Rooms created by the authenticated user |
| `GET` | `/api/users/me/participations` | Bearer JWT | Any | Rooms joined by the authenticated user + remaining budgets |

---

## 3. Admin Role Management (`/api/admin`)

| Method | Endpoint | Auth | Roles | Status Codes |
|--------|----------|------|-------|--------------|
| `GET` | `/api/admin/users` | Bearer JWT | `ADMIN` | `200`, `401`, `403` |
| `PUT` | `/api/admin/users/{userId}/role` | Bearer JWT | `ADMIN` | `200`, `400`, `401`, `403`, `404` |

```json
// PUT /api/admin/users/6/role Request
{ "role": "HOST" }
```

---

## 4. Auction Rooms (`/api/auctions`)

| Method | Endpoint | Auth | Roles / Permission | Status Codes |
|--------|----------|------|--------------------|--------------|
| `GET` | `/api/auctions?search=&status=` | Optional JWT | Public (private rooms shown only to host/member/admin) | `200` |
| `POST` | `/api/auctions` | Bearer JWT | `HOST`, `ADMIN` | `201`, `400`, `401`, `403`, `409` |
| `GET` | `/api/auctions/{roomCode}` | Optional JWT / `X-Invite-Code` | Public rooms open; private rooms require host, member, admin, or valid `X-Invite-Code` | `200`, `403`, `404` |
| `PUT` | `/api/auctions/{roomCode}` | Bearer JWT (+ optional `X-Host-Token`) | Room Creator or `ADMIN` | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/auctions/{roomCode}/close` | Bearer JWT (+ optional `X-Host-Token`) | Room Creator or `ADMIN` | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/auctions/{roomCode}/join` | Bearer JWT | Authenticated user (valid `invitationCode` if private) | `201`, `400`, `401`, `403`, `404`, `409` |
| `POST` | `/api/auctions/{roomCode}/items` | Bearer JWT (+ optional `X-Host-Token`) | Room Creator or `ADMIN` | `201`, `400`, `401`, `403`, `404` |
| `PUT` | `/api/auctions/{roomCode}/items/{itemId}` | Bearer JWT (+ optional `X-Host-Token`) | Room Creator or `ADMIN` (`UPCOMING` items only) | `200`, `400`, `401`, `403`, `404` |
| `DELETE` | `/api/auctions/{roomCode}/items/{itemId}` | Bearer JWT (+ optional `X-Host-Token`) | Room Creator or `ADMIN` (`UPCOMING` items only) | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/auctions/{roomCode}/next-item` | Bearer JWT (+ optional `X-Host-Token`) | Room Creator or `ADMIN` | `200`, `400`, `401`, `403`, `404`, `409` |
| `POST` | `/api/auctions/{roomCode}/hammer` | Bearer JWT (+ optional `X-Host-Token`) | Room Creator or `ADMIN` | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/auctions/{roomCode}/bid` | Bearer JWT | Joined Participant of that room | `200`, `400`, `401`, `403`, `404`, `409` |

### Key Request Payloads

**Create Room (`POST /api/auctions`)**
```json
{
  "title": "Championship Draft",
  "description": "Invite-only live auction",
  "defaultBudgetPerParticipant": 100.00,
  "roomCode": "CHAMP-26",
  "isPrivate": true,
  "invitationCode": "PRO2026"
}
```
Response (`201`) returns `hostToken` and `invitationCode` **once** (only SHA-256 hashes are persisted).

**Join Room (`POST /api/auctions/{roomCode}/join`)**
```json
{
  "participantName": "Royal Challengers",
  "invitationCode": "PRO2026"
}
```

**Add / Edit Item (`POST /api/auctions/{roomCode}/items`)**
```json
{
  "name": "Jasprit Bumrah",
  "categoryOrRole": "Bowler",
  "description": "Death-overs specialist",
  "basePrice": 2.00
}
```

**Place Bid (`POST /api/auctions/{roomCode}/bid`)**
*(Identity is derived strictly from the JWT token — client cannot spoof `participantId` or `remainingBudget`.)*
```json
{
  "itemId": 1,
  "bidAmount": 5.50
}
```

---

## 5. WebSockets (STOMP)
- **SockJS Endpoint:** `http://localhost:9000/ws`
- **Raw WebSocket:** `ws://localhost:9000/ws/raw`
- **App Prefix:** `/app`
- **Subscribe Topic:** `/topic/auction/{roomCode}`
- **Event Types:** `PARTICIPANT_JOINED`, `ROOM_UPDATED`, `ROOM_CLOSED`, `ITEM_ADDED`, `ITEM_UPDATED`, `ITEM_REMOVED`, `ITEM_LIVE`, `NEW_BID`, `ITEM_SOLD`, `ITEM_UNSOLD`

---

## 6. Postman Testing Walkthrough
1. Start the backend (`cd backend && .\mvnw.cmd spring-boot:run`) and note the startup log showing the generated passwords for `admin@aurabid.local`, `host@aurabid.local`, and `mumbai@aurabid.local` (or set `AURABID_SEED_*_PASSWORD` env vars).
2. **`POST /api/auth/register`** → creates a `PARTICIPANT` user (verify even sending `"role": "ADMIN"` still assigns `PARTICIPANT`).
3. **`POST /api/auth/login`** as `host@aurabid.local` → copy `token` into Postman Bearer Auth.
4. **`POST /api/auctions`** with `isPrivate: true` → save `roomCode`, `hostToken`, and `invitationCode`.
5. Log in as two `PARTICIPANT` users:
   - Try calling `POST /api/auctions/{roomCode}/items` → expect **`403 Forbidden`**.
   - Try calling `GET /api/auctions/{roomCode}` without invite code → expect **`403 Forbidden`**.
   - Call `POST /api/auctions/{roomCode}/join` with `invitationCode` → expect **`201 Created`**.
6. As the room `HOST`, add an item, call `next-item` (`status` becomes `LIVE`).
7. As participants, place alternating bids via `POST /api/auctions/{roomCode}/bid`; test self-outbid (`400`), below-base (`400`), over-budget (`400`).
8. As the `HOST`, call `hammer` → verify winning participant's `remainingBudget` decreased atomically.
9. Call `POST /api/auth/logout` with a user's token → call `GET /api/auth/me` with that same token → expect **`401 Unauthorized`**.
