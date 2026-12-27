# RoomRadar

RoomRadar helps students find a place to study when the library is full. It shows which classrooms are free right now or at a chosen time, and lets students book a seat or reserve a whole room for a group study session. Student clubs can book rooms for their meetings, and admins manage rooms, class schedules and exam periods. Built for the CS412 Web Application Development course.

## Tech stack

- **Frontend:** React, TypeScript, Vite, React Router, CSS Modules
- **Backend:** Node.js, Express, TypeScript
- **Database:** SQLite with better-sqlite3
- **Emails:** Nodemailer with a Gmail account

## Setup

You need [Node.js](https://nodejs.org) 22.22 or newer.

```bash
cd backend
npm install
npx tsx src/db/seed.ts   # create the database and fill it, only needed once
cd ../frontend
npm install
```

## Run

Start the backend and the frontend in two terminals, then open `http://localhost:5173`.

```bash
# Terminal 1
cd backend
npm run dev        # start the API and restart it on every save

# Terminal 2
cd frontend
npm run dev        # start the website
```

Other commands:

| Folder | Command | What it does |
|---|---|---|
| `backend` | `npm start` | Starts the API without watching for changes |
| `backend` | `npm test` | Runs the API tests (see [Tests](#tests)) |
| `backend`, `frontend` | `npm run typecheck` | Checks the types |
| `frontend` | `npm run lint` | Checks the code for common mistakes |
| `frontend` | `npm run build` | Builds the website into `dist/` |

The website sends its `/api` requests to the backend through the Vite proxy. The API runs on `http://localhost:3001/api`. To check that it works, open `http://localhost:3001/api/rooms`.

The data is saved in `backend/roomradar.db`, so it is still there after a restart. The seed script adds the campus rooms, the Fall 2026 timetable, the clubs, the demo accounts and sample bookings. It only fills empty tables, so running it again changes nothing. To start again with fresh data, stop the backend, delete `backend/roomradar.db` and run the seed script again.

Outside opening hours (08:00–20:00, Europe/Sarajevo) every room shows as closed. To see another moment, choose a day and time on the home page, or add a time in UTC to the API address: `/api/rooms?at=2026-12-28T10:00:00.000Z`.

## Sign-up and emails

Students sign up on `/signup` with their name, their `@student.ius.edu.ba` email and a password of at least 8 characters. They get a 6-digit code by email, and the account is created when they enter it. `/forgot-password` works the same way, and signed-in users can change their password on `/change-password`.

A code works for 15 minutes and 5 tries. One email can get one code a minute and five an hour.

**Without any setup, the emails are printed in the backend terminal**, so you can copy the code from there. To send real emails:

1. Create a Gmail account for the project and turn on 2-Step Verification.
2. Create an app password at https://myaccount.google.com/apppasswords.
3. Copy `backend/.env.example` to `backend/.env`, fill in both values and restart the backend. `.env` is ignored by git, so never put the password anywhere else.

## Tests

```bash
cd backend
npm test
```

The tests in `backend/tests/` send real requests to the API with `fetch` and check the answers, with one file per area: auth, email codes, clubs, rooms, bookings, schedule, reviews, notes and settings. `rules.test.ts` checks the exact limits of the booking rules, and `clock.test.ts` the test clock. They use Node's built-in test runner, so there is nothing extra to install.

- Every test file starts its own server on a free port, with its own database in memory filled with sample data. You can keep your development server running, and `roomradar.db` is never touched.
- The tests pass at any time of day, because they set `TEST_NOW` to a Friday afternoon during opening hours. `TEST_NOW` freezes the clock of the API (`src/clock.ts`) and is only for tests. Without it, the API uses the real time.
- To run one file: `npx tsx --test tests/bookings.test.ts`

## Demo accounts

The password is `CampusDemo2026` for every account.

| Email | Role | Good for trying |
|---|---|---|
| `student.one@student.ius.edu.ba` | Student | Booking a seat or a group study room |
| `student.two@student.ius.edu.ba` | Student | The limit of two active bookings |
| `iec@student.ius.edu.ba` | Club | Booking a room for a club meeting (already has one coming up) |
| `debateclub@student.ius.edu.ba` | Club | A club without bookings |
| `admin@campus.example` | Admin | Managing rooms, schedule, notes, clubs and settings |

The demo accounts work without a code. Changing a password signs the user out on all other devices. When an admin adds a club that has no account yet, the response shows a temporary password once.

These are made-up accounts for this demo. They are not connected to the university's real accounts.

```bash
curl -X POST http://localhost:3001/api/auth/login -H "Content-Type: application/json" -d '{"email":"student.one@student.ius.edu.ba","password":"CampusDemo2026"}'
```

The response contains a `token`. Send it with other requests as `Authorization: Bearer <token>`. It works until you sign out with `POST /api/auth/logout`, change the password on another device or reset it.

## Project structure

```
frontend/
├── public/fonts/    Archivo and Public Sans with their licenses (OFL)
└── src/
    ├── main.tsx     providers and routes
    ├── App.tsx      layout around every page
    ├── index.css    fonts, design tokens and base styles
    ├── api.ts       one typed function per API endpoint
    ├── pages/       one component per route
    ├── components/  shared components, each with its own CSS Module
    ├── campus/      the 3D campus: room places, buildings, plaza and camera (Three.js)
    ├── contexts/    signed-in user, their bookings, theme and toast messages
    └── hooks/       useFetch, useAuth, useTheme, useToast, useLocalStorage, useChosenTime, useMyBookings, useCountdown

backend/tests/       API tests, one file per area

backend/src/
├── server.ts        creates the app and mounts the routes
├── routes/          one router per resource
├── services/        business rules and room status calculation
├── middleware.ts    logging, sign-in, roles, error handling
├── validation.ts    checks request bodies and query strings
├── database.ts      gives the rest of the app its data functions
├── db/              the SQL: tables, queries and the seed script
├── data/            campus rooms, timetable, clubs and demo accounts for the seed script
├── clock.ts         the current time (tests can fix it)
├── config.ts        limits, opening hours and booking policy
├── utils.ts         date and time helpers
└── types.ts         shared types
```
