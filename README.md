# FoodLoop — Surplus Food Redistribution Platform

FoodLoop connects hosts with surplus food to verified NGOs and volunteers who
can collect and deliver it to people in need. The project demonstrates a
role-based MERN application with geospatial matching, first-accept-wins
booking, OTP pickup verification, volunteer assignment, live location
tracking, route-based ETA, notifications, and an impact dashboard.

The application is suitable for a college project, portfolio, hackathon, or
local development demonstration. Hosts post food, NGOs accept and coordinate
delivery, volunteers collect and deliver it, and administrators verify NGO and
volunteer accounts.

## Contents

- [Key features](#key-features)
- [Technology stack](#technology-stack)
- [System architecture](#system-architecture)
- [Application workflow](#application-workflow)
- [Live volunteer tracking](#live-volunteer-tracking)
- [Database design](#database-design)
- [Project structure](#project-structure)
- [Prerequisites](#prerequisites)
- [Environment configuration](#environment-configuration)
- [Installation and execution](#installation-and-execution)
- [Sample user journey](#sample-user-journey)
- [API documentation](#api-documentation)
- [Security and privacy](#security-and-privacy)
- [Testing and troubleshooting](#testing-and-troubleshooting)
- [Known limitations and future improvements](#known-limitations-and-future-improvements)
- [License and contributors](#license-and-contributors)

## Key features

### Authentication and roles

- Hosts, NGOs, and volunteers can register and log in.
- JWTs are stored by the frontend and sent as Bearer tokens.
- Roles are enforced by Express middleware for Host, NGO, Volunteer, and
  Admin routes.
- NGOs and volunteers must be approved by an administrator before they can
  perform protected donation actions.
- Passwords are hashed with `bcryptjs`.
- Password reset uses an OTP workflow and the application's notification
  utility.

### Host donation posting

Hosts can post a donation with:

- Category
- Food name and food category
- Quantity and unit
- Description
- Optional image
- Pickup address
- Browser-detected latitude and longitude
- Validity period, which becomes `expiresAt`

Coordinates are stored as GeoJSON `[longitude, latitude]`.

### Geospatial NGO discovery

Verified NGOs can request pending donations within the configured
`MATCH_RADIUS_KM` radius. The default is 25 km. MongoDB's `$nearSphere` query
and a `2dsphere` index are used for matching.

### Acceptance and assignment

- NGO acceptance uses an atomic `status: "pending"` update, preserving
  first-accept-wins behavior.
- An NGO assigns a verified volunteer to an accepted donation.
- Assignment generates a pickup OTP and sends in-app/Socket.IO notifications.
- The Host does not assign volunteers.

### Pickup and delivery

- The volunteer confirms the assignment.
- The volunteer verifies pickup with the existing Host OTP.
- The donation changes from `assigned` to `picked_up`.
- The volunteer marks it `delivered`.
- The NGO can then confirm receipt with the `confirm-receipt` endpoint.

### Live volunteer tracking

The volunteer explicitly enables browser location sharing for an active
assigned task. `navigator.geolocation.watchPosition()` sends validated
coordinates to the backend at most once every five seconds per active
donation. The latest point and timestamp are stored in the donation and sent
only to authorized participants through a donation-specific Socket.IO room.

Hosts and authorized participants see a responsive React-Leaflet map with:

- Volunteer location
- Host pickup location before pickup
- NGO profile location after pickup
- Route line
- OSRM route duration and distance
- Last update time
- Loading and stale-location messages

### Other implemented features

- Volunteer live-location updates
- Socket.IO in-app notifications
- Auto-expiry of unclaimed donations
- Volunteer assignment and delivery workflow
- Impact dashboard statistics and charts
- Donation tracking page
- Feedback between donation participants after delivery
- Local image uploads through Multer
- Admin views for users and donations

## Technology stack

| Category | Technology | How it is used |
|---|---|---|
| Frontend | React 18 | User dashboards and application UI |
| Frontend | Vite | Frontend development server and production build |
| Frontend | Tailwind CSS | Styling and responsive layout |
| Frontend | React Router | Client-side routes and protected pages |
| Frontend | Axios | REST API client with JWT interceptor |
| Maps | React-Leaflet and Leaflet | Maps, markers, and route display |
| Location | Browser Geolocation API | Host pickup and volunteer live coordinates |
| Backend | Node.js | JavaScript runtime |
| Backend | Express 4 | REST API and middleware |
| Backend | Socket.IO | Notifications and authorized tracking updates |
| Database | MongoDB | Persistent application data |
| Database | Mongoose | Schemas, validation, queries, and indexes |
| Authentication | JSON Web Token | Stateless access tokens |
| Authentication | bcryptjs | Password hashing and comparison |
| Authorization | Custom Express middleware | JWT, role, and verification checks |
| Uploads | Multer | Local donation and pickup photo uploads |
| Routing | OSRM public demo service | Route geometry, distance, and ETA in development |
| Email | Nodemailer | Configured utility for email notifications when email variables are supplied |
| Charts | Recharts | Impact dashboard visualizations |

The Vite development proxy sends `/api`, `/uploads`, and `/socket.io` to the
backend at `http://localhost:5000`.

## System architecture

```mermaid
flowchart LR
  H[Host browser] --> F[React + Vite frontend]
  N[NGO browser] --> F
  V[Volunteer browser] --> F
  A[Admin browser] --> F
  V --> G[Browser Geolocation API]
  F -->|Axios REST + Bearer JWT| E[Express API]
  E --> M[JWT / role / verification middleware]
  M --> C[Controllers and business logic]
  C --> S[Mongoose models]
  S --> D[(MongoDB)]
  E <-->|Socket.IO notifications and tracking| WS[Socket.IO server]
  WS -->|authorized donation room| F
  F --> L[React-Leaflet map]
  F -->|route request| O[OSRM routing service]
  O --> F
```

The frontend provides role-specific dashboards and uses Axios for normal
request/response operations. Express routes authenticate requests before
calling controllers. Controllers apply booking, verification, status,
location, and notification rules through Mongoose. MongoDB stores users,
donations, notifications, feedback, and geospatial indexes.

Socket.IO authenticates the JWT during connection. A client may watch only a
donation for which the authenticated user is the Host, assigned NGO, assigned
Volunteer, or Admin. The frontend renders authorized location updates on
Leaflet maps. ETA requests go from the browser to the OSRM public routing
service.

## Application workflow

1. An administrator uses the seeded or existing Admin account.
2. A Host, NGO, or Volunteer registers or logs in.
3. The administrator verifies NGO and volunteer accounts.
4. The Host detects a location and posts surplus food.
5. The backend stores the pickup point as GeoJSON and notifies verified nearby
   NGOs.
6. A verified NGO views eligible pending donations and accepts one.
7. The NGO assigns a verified volunteer.
8. The volunteer confirms the assignment and enables location sharing.
9. Before pickup, the Host sees the volunteer's position and route ETA to the
   Host pickup point.
10. The volunteer enters the Host's OTP and the donation becomes
    `picked_up`.
11. The tracking destination changes to the assigned NGO's saved profile
    location.
12. The volunteer marks the donation `delivered`.
13. The NGO can confirm receipt, which records `receivedAt`.
14. The backend emits a tracking-stop event and the frontend stops active ETA
    tracking.

Donation status values defined in the model are:

`pending`, `accepted`, `assigned`, `picked_up`, `delivered`, `cancelled`, and
`expired`.

```mermaid
sequenceDiagram
  participant H as Host
  participant N as NGO
  participant V as Volunteer
  participant F as React frontend
  participant B as Express backend
  participant DB as MongoDB
  participant IO as Socket.IO

  H->>F: Post food and pickup coordinates
  F->>B: POST /api/donations
  B->>DB: Save pending donation
  B-->>IO: Notify eligible NGO
  N->>F: Accept donation and assign volunteer
  F->>B: PUT accept / assign-volunteer
  B->>DB: Set accepted or assigned
  V->>F: Confirm assignment and enable location
  F->>B: PUT /api/donations/:id/location
  B->>DB: Save latest coordinates
  B-->>IO: Emit authorized volunteer_location
  IO-->>H: Update tracking map and ETA
  V->>B: Submit pickup OTP
  B->>DB: Set picked_up
  V->>B: Mark delivered
  B->>DB: Set delivered
  B-->>IO: Emit tracking_stopped
  N->>B: Confirm receipt
  B->>DB: Set receivedAt
```

## Live volunteer tracking

### Location lifecycle

1. The volunteer clicks **Enable location sharing**.
2. The browser requests location permission.
3. The dashboard starts `watchPosition()` with high accuracy enabled.
4. Updates are throttled to no more than one request every five seconds per
   active donation.
5. Only donations assigned to the current volunteer with status `assigned` or
   `picked_up` are updated.
6. The backend validates latitude and longitude, saves the latest point and
   timestamp, and emits to `donation:<id>`.
7. The Host, assigned NGO, assigned Volunteer, or Admin receives the update
   after joining the authorized room.

### ETA and destination

Before pickup, the route is calculated from the latest volunteer point to the
donation's Host pickup point. After pickup, it is calculated to the assigned
NGO's saved profile location. OSRM supplies route geometry, distance, and
duration. If coordinates are missing, the service fails, or no route exists,
the UI shows `ETA unavailable`.

### Failure and cleanup handling

- Permission denial displays an error and clears the browser watcher.
- Invalid coordinates are rejected with HTTP 400.
- Only active assigned or picked-up tasks can receive location updates.
- The UI displays a first-update loading state.
- Updates older than two minutes are shown as stale.
- Socket listeners and geolocation watchers are cleaned up on unmount or when
  no active sharing task remains.
- Socket reconnects re-request the donation room and receive a current
  snapshot.
- Delivery emits `tracking_stopped`.

The current ETA implementation uses the public OSRM demo server. It is
appropriate for development and demonstrations, not guaranteed production
capacity.

## Database design

| Model | Purpose | Important fields and relationships |
|---|---|---|
| `User` | Accounts and roles | `name`, `email`, hashed `password`, `role`, `isVerified`, `location`, `ngoDetails` |
| `Donation` | Food post and delivery task | `host`, `ngo`, `volunteer`, food fields, `location`, `status`, `expiresAt`, OTP fields, timestamps, `volunteerLocation`, `receivedAt` |
| `Notification` | In-app notification records | `user`, optional `donation`, `type`, `message`, `read` |
| `Feedback` | Post-delivery participant ratings | `donation`, `from`, `to`, `rating`, `comment` |

Donation and User locations use:

```json
{
  "type": "Point",
  "coordinates": [longitude, latitude],
  "address": "optional display address"
}
```

`Donation.location` and `User.location` have `2dsphere` indexes. Nearby
donations use MongoDB `$nearSphere` with `MATCH_RADIUS_KM * 1000`.

The donation tracking field is:

```json
{
  "volunteerLocation": {
    "coordinates": [longitude, latitude],
    "updatedAt": "date"
  }
}
```

## Project structure

```text
food-rescue/
├── backend/
│   ├── server.js                 Express and Socket.IO entry point
│   ├── socket.js                 Socket authentication and donation rooms
│   ├── config/db.js              MongoDB connection
│   ├── controllers/              Authentication, donations, admin, dashboard,
│   │                              feedback, and related business logic
│   ├── middleware/               JWT/role/verification and upload middleware
│   ├── models/                   Mongoose schemas and indexes
│   ├── routes/                   Express route definitions
│   ├── utils/                    Tokens, OTPs, notifications, email, expiry,
│   │                              and seed data
│   ├── uploads/                  Local uploaded images
│   ├── .env                      Local backend configuration; do not commit secrets
│   └── package.json              Backend scripts and dependencies
├── frontend/
│   ├── src/
│   │   ├── api/                  Axios and Socket.IO clients
│   │   ├── components/           Reusable cards, routes, banners, and tracking UI
│   │   ├── context/              Authentication context
│   │   └── pages/                Role dashboards, auth, profile, impact, and tracking
│   ├── vite.config.js            Port and backend proxy configuration
│   └── package.json              Frontend scripts and dependencies
└── README.md
```

Generated `node_modules` and build output are intentionally omitted.

## Prerequisites

- Node.js and npm compatible with the installed React, Vite, and backend
  dependencies.
- MongoDB Community Server running locally, or a MongoDB Atlas connection
  string.
- A modern browser.
- Browser location permission for Host pickup detection and Volunteer
  tracking.
- Internet access for OpenStreetMap tiles and the OSRM development routing
  request.

No separate map API key is required by the current Leaflet tile or OSRM
development configuration.

## Environment configuration

The backend reads `.env` through `dotenv`. Create
`backend/.env` using placeholders like:

```env
MONGO_URI=mongodb://127.0.0.1:27017/food-rescue
JWT_SECRET=replace-with-a-long-random-secret
PORT=5000
MATCH_RADIUS_KM=25
```

`MONGO_URI`, `JWT_SECRET`, `PORT`, and `MATCH_RADIUS_KM` are the variables
currently read by the application. The local email utility also references
`EMAIL_USER` and `EMAIL_PASS`; configure those only if email delivery is
enabled for your environment. Never commit real passwords, secrets, or
tokens.

The frontend has no required `.env` variable in the current code. Vite uses
the proxy in `frontend/vite.config.js`:

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5000`
- `/api` → backend API
- `/uploads` → backend uploaded files
- `/socket.io` → backend Socket.IO, including WebSocket support

For Atlas, replace `MONGO_URI` with the Atlas connection string and ensure the
database user and network access rules permit the development machine.

## Installation and execution

### Backend

```bash
cd food-rescue/backend
npm install
```

Create `backend/.env`, then start MongoDB and run:

```bash
npm run seed
npm run dev
```

The available backend scripts are:

- `npm start` — run `node server.js`
- `npm run dev` — run with Nodemon
- `npm run seed` — create demo Admin, Host, verified NGO, and verified
  Volunteer records if they do not already exist

The seed script prints demo credentials in the terminal. Use those local
credentials only; do not publish them.

### Frontend

In a second terminal:

```bash
cd food-rescue/frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

For a production frontend build:

```bash
npm run build
npm run preview
```

To test tracking, assign a volunteer, open the Volunteer dashboard in a
browser that has location permission, enable sharing, and open the Host
dashboard in another authorized browser session.

## Sample user journey

The following is illustrative, not real application data:

1. A Host posts 50 meal boxes with a pickup address and coordinates.
2. A verified nearby NGO accepts the pending donation.
3. The NGO assigns an approved volunteer.
4. The volunteer confirms the assignment and enables location sharing.
5. The Host sees the volunteer's marker and route ETA to pickup.
6. The volunteer uses the Host's OTP to confirm pickup.
7. The map destination changes to the NGO's saved location.
8. The volunteer marks the donation delivered.
9. The NGO confirms receipt.

## API documentation

All paths below are prefixed with `/api`. Protected routes require:

```http
Authorization: Bearer <JWT>
```

### Authentication

| Method | Path | Authorization | Purpose |
|---|---|---|---|
| POST | `/auth/register` | Public | Register Host, NGO, or Volunteer |
| POST | `/auth/login` | Public | Log in and receive JWT |
| POST | `/auth/forgot-password` | Public | Request reset OTP |
| POST | `/auth/reset-password` | Public | Reset password with OTP |
| GET | `/auth/me` | Authenticated | Get current user |
| PUT | `/auth/me` | Authenticated | Update profile and coordinates |

### Admin

| Method | Path | Authorization | Purpose |
|---|---|---|---|
| GET | `/admin/pending-verifications` | Admin | List unverified NGO/Volunteer users |
| PUT | `/admin/verify/:userId` | Admin | Verify a user |
| PUT | `/admin/deactivate/:userId` | Admin | Deactivate a user |
| GET | `/admin/users` | Admin | List users |
| GET | `/admin/donations` | Admin | List donations |

### Donations and delivery

| Method | Path | Authorization | Purpose |
|---|---|---|---|
| POST | `/donations` | Host | Create donation, optionally with `photo` |
| GET | `/donations/nearby` | Verified NGO | Find pending, unexpired nearby donations |
| GET | `/donations/mine` | Authenticated | Get role-specific donations |
| GET | `/donations/volunteers/available` | Verified NGO | List verified volunteers |
| GET | `/donations/:id` | Authorized participant/Admin | Get one donation |
| PUT | `/donations/:id/accept` | Verified NGO | Atomically accept a pending donation |
| PUT | `/donations/:id/assign-volunteer` | Verified NGO | Assign an approved volunteer |
| PUT | `/donations/:id/confirm-assignment` | Verified Volunteer | Confirm assignment and notify Host |
| PUT | `/donations/:id/location` | Assigned Volunteer | Save and broadcast a live location |
| PUT | `/donations/:id/verify-pickup` | Assigned Volunteer | Verify Host OTP, changing status to `picked_up` |
| PUT | `/donations/:id/deliver` | Assigned Volunteer | Change status to `delivered` |
| PUT | `/donations/:id/confirm-receipt` | Assigned verified NGO | Record NGO receipt |

Donation creation uses multipart form data for the optional `photo`; the
location fields are `lat` and `lng`. The location endpoint accepts numeric
`lat` and `lng`.

### Dashboard and feedback

| Method | Path | Authorization | Purpose |
|---|---|---|---|
| GET | `/dashboard/stats` | Authenticated | Platform impact statistics |
| POST | `/feedback` | Authenticated | Submit participant feedback |
| GET | `/feedback/for/:userId` | Authenticated | Get feedback for a user |
| GET | `/feedback/donation/:donationId` | Authenticated | Get feedback for a donation |

### Socket.IO events

| Event | Direction | Authorization and purpose |
|---|---|---|
| `watch_donation` | Client → server | Authenticated participant requests an authorized donation room |
| `unwatch_donation` | Client → server | Leaves a donation room |
| `tracking_snapshot` | Server → client | Initial status and latest location after authorization |
| `volunteer_location` | Server → room | Latest validated assigned-volunteer location |
| `tracking_status` | Server → room | Pickup status update |
| `tracking_stopped` | Server → room | Delivery completion stops tracking |
| `notification` | Server → user room | In-app donation and assignment notification |

## Security and privacy

Implemented protections include:

- JWT authentication using `JWT_SECRET`.
- Password hashing with `bcryptjs`.
- Role authorization for all role-specific routes.
- Admin verification for NGO and Volunteer actions.
- Coordinate range and zero-coordinate validation.
- Assigned-volunteer ownership checks for location updates.
- Donation participant checks for donation details.
- Server-side authorization before joining Socket.IO donation rooms.
- Donation-specific rooms rather than global location broadcasts.
- No passwords or JWTs are written to tracking events or application logs.
- Browser permission is required before volunteer tracking starts.
- Tracking is limited to assigned/picked-up tasks and stops after delivery.

Recommended production improvements are listed separately below; they are not
claims about the current implementation.

## Testing and troubleshooting

### Functional checks

1. Register users with each role and confirm login redirects to the correct
   dashboard.
2. Verify an NGO or Volunteer as Admin and confirm unverified users receive
   a protected-action error.
3. Post a Host donation with a valid browser location.
4. Ensure the NGO's saved coordinates are within `MATCH_RADIUS_KM`.
5. Accept the donation from two NGO sessions and verify only one succeeds.
6. Assign a verified Volunteer.
7. Confirm the assignment and enable location sharing.
8. Verify the Host map updates without a page refresh.
9. Complete pickup with the OTP and verify the ETA destination changes to the
   NGO location.
10. Mark delivered and confirm tracking stops.
11. Confirm receipt from the NGO dashboard.
12. Submit participant feedback after delivery.

### Troubleshooting

- **No nearby donations:** verify the NGO has valid `[longitude, latitude]`
  coordinates, the donation is `pending`, `expiresAt` is in the future, and
  both points are within `MATCH_RADIUS_KM`.
- **No live marker:** enable browser location sharing on the Volunteer
  dashboard, allow permission, and ensure the donation is `assigned` or
  `picked_up`.
- **Stale location:** check browser permission, GPS availability, backend
  connectivity, and the donation's `updatedAt`.
- **ETA unavailable:** check both endpoint coordinates and Internet access to
  the OSRM service.
- **Socket connection failure:** confirm the backend is running on port 5000
  and that the Vite `/socket.io` proxy is active.
- **MongoDB connection failure:** check MongoDB is running and `MONGO_URI` is
  correct.
- **Unauthorized tracking:** only the Host, assigned NGO, assigned Volunteer,
  or Admin may access a donation tracking room or detail.
- **Uploads not displayed:** ensure the backend is running and the Vite
  `/uploads` proxy points to port 5000.

## Known limitations and future improvements

Current limitations:

- OSRM is used through its public demo endpoint and may be rate-limited.
- Uploaded images are stored locally under `backend/uploads`; they are not
  backed up or stored in object storage.
- The notification utility supports logged/in-app/Socket.IO behavior and has
  optional email configuration; a production push-notification provider is
  not integrated.
- The NGO delivery destination is the NGO's saved profile GeoJSON location;
  there is no separate per-donation destination editor.
- There is no automated frontend/end-to-end test suite in the current
  package scripts.
- The application has no production deployment, monitoring, rate limiting,
  or audit-log configuration.

Possible future enhancements:

- Use a production or self-hosted routing service.
- Add delivery evidence and richer NGO receipt workflow.
- Add route history, geofencing, and background/mobile tracking.
- Move uploads to object storage.
- Add automated unit, API, and browser tests.
- Add rate limiting, structured audit logs, monitoring, and production
  notification providers.

## License and contributors

No license file or contributor list is currently included in the repository.
Add the project's chosen license and contributor names before publishing a
public repository.
