# Doctor Tracker

Doctor Tracker is a secure, full-stack healthcare administration application for
managing doctors, patient records, and operational analytics. It provides
authenticated role-based access, search and filter tools, paginated data
management, and MongoDB-powered dashboard insights so administrators can work
from a clean, responsive interface. This repository contains the Node.js and
Express REST API used by a separate Next.js frontend.

## Highlights

- Secure login with HTTP-only cookies or bearer JWT authentication
- Role-scoped access for administrators, doctors, and patients
- Doctor creation and account provisioning
- Doctor search, specialization/hospital filters, and date filtering
- Paginated doctor and patient lists
- Patient assignment and dedicated patient management
- Dashboard totals, patients-per-doctor analytics, and date statistics
- MongoDB indexes and aggregation pipelines for efficient queries
- Zod request validation and centralized API error handling

## Tech Stack

| Area | Technology |
| --- | --- |
| Frontend | Next.js, React, TypeScript *(separate application)* |
| Backend | Node.js, Express 5, TypeScript |
| Database | MongoDB with Mongoose |
| Authentication | JWT, HTTP-only cookies, bcrypt password hashing |
| Validation | Zod |
| Security | Helmet, CORS, cookie parsing, login rate limiting |
| Testing | Node.js test runner with `tsx` |

## Setup Guide

### Prerequisites

- Node.js 20 or later
- pnpm
- MongoDB 6+ or MongoDB Atlas
- A Next.js frontend configured with this API URL

### 1. Clone the repository

```bash
git clone <YOUR_GITHUB_REPOSITORY_URL>
cd doctor-Traker-Server-main
```

### 2. Install dependencies

```bash
pnpm install
```

### 3. Configure environment variables

Create `.env` from the provided example:

```bash
cp .env.example .env
```

Example `.env.example`:

```dotenv
PORT=5000
CLIENT_URL=http://localhost:3000
MONGODB_URI=mongodb://127.0.0.1:27017/doctor-tracker
JWT_SECRET=replace-this-with-a-long-random-secret-at-least-32-characters
JWT_EXPIRES_IN=1d
NODE_ENV=development
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=change-this-to-a-strong-password
```

Environment variable details:

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | API port. Defaults to `5000`. |
| `CLIENT_URL` | Yes | Exact frontend origin allowed by CORS. |
| `MONGODB_URI` | Yes | MongoDB connection URI, including a database name. |
| `JWT_SECRET` | Yes | Random signing secret of at least 32 characters. |
| `JWT_EXPIRES_IN` | No | JWT lifetime, such as `15m`, `1h`, `1d`, or `7d`. |
| `NODE_ENV` | No | `development`, `test`, or `production`. |
| `ADMIN_EMAIL` | Yes | Initial administrator email. |
| `ADMIN_PASSWORD` | Yes | Initial administrator password. |

For MongoDB Atlas, encode special characters in the database password and allow
connections only from trusted networks. Never commit `.env` or expose secrets
through frontend environment variables.

### 4. Start MongoDB

Use a local MongoDB instance or configure `MONGODB_URI` with an Atlas connection
string.

### 5. Start the API

```bash
pnpm dev
```

The API will be available at `http://localhost:5000`. Verify it with:

```bash
curl http://localhost:5000/api/health
```

### 6. Run checks

```bash
pnpm test
pnpm build
pnpm start
```

## Initial Administrator

The application creates an `admin` account during startup or the first request
to a serverless instance when the configured email does not already exist. The
password is hashed with bcrypt and is never returned or logged.

Existing administrator accounts are not reset automatically. To intentionally
reset the configured admin password:

```bash
pnpm reset:admin-password
```

## System Architecture

```text
Next.js frontend
  |
  | HTTPS JSON
  | HTTP-only session cookie or Authorization: Bearer <JWT>
  v
Express API
  |-- Helmet and strict credentialed CORS
  |-- JWT authentication and role authorization
  |-- Zod request validation
  |-- Route-level rate limiting
  v
Controllers
  |
  | Mongoose CRUD, filtering, pagination, and aggregations
  v
MongoDB
  |-- users
  |-- doctors
  |-- patients
  +-- indexes for search, date, and relationships
```

The frontend sends credentials with API requests and obtains the current user
through `/api/auth/me`. Protected routes should render role-appropriate navigation
and hide unauthorized actions. Express middleware verifies the JWT and role before
controllers execute. Mongoose performs validated database operations, and the
dashboard uses MongoDB aggregation pipelines instead of loading full datasets into
Node.js.

## API Overview

All successful JSON responses use a `data` envelope. Paginated endpoints also
return `pagination` with `total`, `page`, `limit`, and `totalPages`.

| Method | Endpoint | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public | Log in and create a session |
| `POST` | `/api/auth/register` | Public | Register a patient account |
| `POST` | `/api/auth/logout` | Public | Clear the session cookie |
| `GET` | `/api/auth/me` | Authenticated | Read the current user |
| `PATCH` | `/api/auth/password` | Authenticated | Change a password |
| `GET` | `/api/health` | Public | Check API and database readiness |
| `GET`, `POST` | `/api/doctors` | Admin | List or create doctors |
| `GET`, `PATCH`, `DELETE` | `/api/doctors/:id` | Admin | Read, update, or delete a doctor |
| `POST` | `/api/doctors/:id/account` | Admin | Provision a doctor login |
| `POST` | `/api/doctors/:id/account/reset` | Admin | Reset a doctor password |
| `GET` | `/api/doctors/me` | Doctor | Read the own doctor profile |
| `GET` | `/api/doctors/me/patients` | Doctor | Read assigned patients |
| `GET`, `POST` | `/api/doctors/:id/patients` | Admin | List or assign patients |
| `DELETE` | `/api/doctors/:id/patients/:patientId` | Admin | Remove an assignment |
| `GET`, `POST` | `/api/patients` | Admin | List or create patients |
| `GET`, `PATCH`, `DELETE` | `/api/patients/:id` | Admin | Manage a patient |
| `GET`, `PATCH` | `/api/patients/me` | Patient | Read or update an own profile |
| `GET` | `/api/dashboard` | Admin | Read dashboard analytics |

### Query Parameters

Doctor lists support `search`, `specialization`, `hospital`, `startDate`,
`endDate`, `page`, and `limit`.

Patient lists support `search`, `condition`, `doctorId`, `startDate`, `endDate`,
`page`, and `limit`.

Dates use `YYYY-MM-DD`. Dashboard analytics accept `days` from 1–365 or a
`startDate` and `endDate` range of no more than 365 days.

Doctor creation provisions a login account and returns a one-time temporary
password. The doctor must change that password before accessing their profile or
assigned patients.

## Technical Decisions

### 1. Separate login identity from healthcare records

The `User` model stores authentication data and role state, while `Doctor` and
`Patient` own the domain-specific records. This separation prevents password and
session concerns from leaking into medical records, keeps patient self-registration
independent from doctor assignment, and allows an admin to provision or reset
doctor accounts. Doctor and patient references to `User` remain explicit, and
password hashes are excluded from normal queries.

### 2. MongoDB aggregation and bounded pagination

Dashboard totals, patient-per-doctor counts, and date-series statistics are
aggregated by MongoDB rather than loaded and calculated in application memory.
Text, unique, relationship, date, and filter indexes support search and filtering
paths. List endpoints require bounded page sizes and consistently parse pagination
and date parameters before querying, improving both frontend responsiveness and
database efficiency.

## Frontend Responsibilities

The connected Next.js client should implement:

- Responsive desktop and mobile layouts
- Protected dashboard, doctors, and patients routes
- Login and unauthorized-state handling
- Doctor and patient create/edit/delete flows
- Search, date and condition filters, and pagination
- Loading, empty, success, and error states
- Dashboard cards and charts
- Clear navigation and form feedback

## Visual Evidence

The following images document the submitted frontend UI. Add production screenshots
to an `/screenshots` directory and replace the placeholders below:

### Desktop

![Desktop Dashboard](./screenshots/dashboard-desktop.png)

![Desktop Doctors](./screenshots/doctors-desktop.png)

![Desktop Patients](./screenshots/patients-desktop.png)

### Mobile

![Mobile Dashboard](./screenshots/dashboard-mobile.png)

![Mobile Doctors](./screenshots/doctors-mobile.png)

![Mobile Patients](./screenshots/patients-mobile.png)

> This backend repository does not include the Next.js UI or screenshot assets.
> Capture the final deployed interface and place its images at the paths above.

## Postman Collection

Import `postman/Doctor-Tracker.postman_collection.json` into Postman. The collection
is grouped under Public & Shared, Admin, Doctor, and Patient requests.

Set `loginEmail` and `loginPassword`, then run the shared login request. Postman
reuses the session cookie for authenticated requests. Doctor creation stores the
created ID and email; copy the one-time temporary password from the response for
the doctor account flow.

## Deployment

For Vercel or another Node.js host:

1. Set all required environment variables in the production environment.
2. Set `NODE_ENV=production`.
3. Set `CLIENT_URL` to the deployed frontend origin.
4. Use a production MongoDB URI and Atlas network access allowlist.
5. Generate a unique production `JWT_SECRET` of at least 32 characters.
6. Redeploy after changing environment variables.
7. Verify the deployment at `/api/health`.

Example production variables:

```dotenv
NODE_ENV=production
CLIENT_URL=https://your-frontend-domain.example
MONGODB_URI=mongodb+srv://<user>:<password>@<cluster>/<database>?retryWrites=true&w=majority
JWT_SECRET=<strong-random-production-secret>
ADMIN_EMAIL=<production-admin-email>
ADMIN_PASSWORD=<strong-production-password>
```

## Project Links

- **Live project:** <YOUR_DEPLOYED_PROJECT_URL>
- **Frontend repository:** <YOUR_FRONTEND_REPOSITORY_URL>
- **Backend repository:** <YOUR_BACKEND_REPOSITORY_URL>
- **Demo credentials:** Provide credentials only through the submission form or
  securely documented channel.

## Source Structure

```text
src/
  config/       Environment and MongoDB setup
  controllers/  Auth, doctor, patient, and dashboard handlers
  middleware/   Authentication, authorization, validation, and errors
  models/       Mongoose schemas and indexes
  routes/       Express route definitions
  scripts/      Administrator seeding and password reset
  utils/        API errors and query parsing
  validators/   Zod schemas and focused tests
  app.ts        Express application
  server.ts     Server entrypoint
```
