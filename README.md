# Aurabid — Real-Time Multi-Room Auction Platform

A full-stack, zero-external-setup auction platform built with **Spring Boot (Java 17+)**, **H2 In-Memory Database**, **STOMP WebSockets (SockJS)**, and **React 19**.

- Create your own auction room as an **Auctioneer / Host** (with room code + `hostToken`).
- Join an existing room as a **Bidder / Team** and compete in real time.
- Concurrent bids protected with **JPA `@Version` optimistic locking** inside `@Transactional` service methods.
- Local **IPL Mega Auction Simulator** preserved intact at **`/demo/ipl`** (no backend required).

---

## Quick Start (Zero External Setup)

No PostgreSQL, MySQL, Redis, or Docker required.

### 1. Start Backend (`http://localhost:9000`)
```powershell
cd backend
$env:JAVA_HOME = "C:\Users\samar\.jdks\openjdk-27.0.1.1" # adjust to your JDK 17+ path
.\mvnw.cmd spring-boot:run
```
On startup, the `DataSeeder` automatically creates:
- **Sample Room:** `IPL-2026` (`IPL 2026 Mega Auction`, default budget `100.00`)
- **3 Participants:** `Mumbai Titans`, `Chennai Kings`, `Bengaluru Challengers`
- **5 Sample Items:** `Rishabh Pant`, `Jasprit Bumrah`, `Virat Kohli`, `Hardik Pandya`, `Mitchell Starc`
- **H2 Console:** `http://localhost:9000/h2-console` (JDBC URL: `jdbc:h2:mem:auctiondb`, User: `sa`, Password: *(empty)*)

### 2. Start Frontend (`http://localhost:3000`)
```powershell
cd frontend
npm start
```
- **Multi-Room Lobby:** http://localhost:3000/
- **Seeded Live Room:** http://localhost:3000/room/IPL-2026
- **Create Room:** http://localhost:3000/newauction
- **My Rooms:** http://localhost:3000/myauction
- **IPL Simulator Demo:** http://localhost:3000/demo/ipl

---

## REST API & WebSockets

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/auctions` | List all auction rooms with live counts |
| `POST` | `/api/auctions` | Create a room (`title`, `defaultBudgetPerParticipant`, optional `roomCode`) |
| `GET` | `/api/auctions/{roomCode}` | Full room snapshot (participants, active item, queues, recent bids) |
| `POST` | `/api/auctions/{roomCode}/join` | Join room (`participantName`) |
| `POST` | `/api/auctions/{roomCode}/items` | Add item to queue (`name`, `categoryOrRole`, `basePrice`) |
| `POST` | `/api/auctions/{roomCode}/next-item` | Move next `UPCOMING` item to `LIVE` (broadcasts `ITEM_LIVE`) |
| `POST` | `/api/auctions/{roomCode}/hammer` | Hammer `LIVE` item as `SOLD` (atomic budget deduction) or `UNSOLD` |
| `POST` | `/api/auctions/{roomCode}/bid` | Place validated bid (`participantId`, `itemId`, `bidAmount`) |

- **STOMP Endpoint:** `ws://localhost:9000/ws` (SockJS fallback) · raw WebSocket: `/ws/raw`
- **App Prefix:** `/app`
- **Room Broadcast Topic:** `/topic/auction/{roomCode}`
- **Event Types:** `PARTICIPANT_JOINED`, `ITEM_ADDED`, `ITEM_LIVE`, `NEW_BID`, `ITEM_SOLD`, `ITEM_UNSOLD`
- **Host Auth Header:** Optional `X-Host-Token` on `items`, `next-item`, and `hammer` (validated with HTTP `403` when provided).
