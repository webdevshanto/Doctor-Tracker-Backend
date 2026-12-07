# Doctor-Tracker-Backend

Doctor Tracker is a secure REST backend for an administrative application that manages
doctors and their patients, provides role-scoped access, and supplies aggregated daily
statistics for a separate frontend dashboard.

## Requirements and setup

- Node.js 20+
- MongoDB 6+
- pnpm

```sh
pnpm install
cp .env.example .env
pnpm dev
```

Set a reachable MongoDB URI with a database name in its path, for example
`mongodb+srv://<user>:<encoded-password>@<cluster>/<database>?retryWrites=true&w=majority`.
The database and collections are created by MongoDB when the application connects and
creates its indexes.

## System architecture

```text
Admin / Doctor / Patient clients
            |
            | HTTPS JSON, session cookie or Bearer JWT
            v
Express app (Helmet, CORS, body parsing, rate limits)
            |
            | authentication, role checks, Zod validation
            v
Modular routes and controllers
            |
            | Mongoose queries and aggregations
            v
MongoDB (User, Doctor, Patient collections and indexes)
```

The Express app is the API boundary. Middleware validates identity, role, and request
data before controllers run. Controllers apply authorization-scoped filters and use
Mongoose models for reads and writes. The dashboard endpoint aggregates totals and
date-series data for the frontend to render as charts.

## Environment

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | Local HTTP port; defaults to `5000`. |
| `CLIENT_URL` | Yes | Exact frontend origin allowed by CORS. |
| `MONGODB_URI` | Yes | MongoDB connection URI, including the intended database name. |
| `JWT_SECRET` | Yes | Random signing secret of at least 32 characters. |
| `JWT_EXPIRES_IN` | No | JWT lifetime: `15m`, `1h`, `1d`, or `7d`; defaults to `1d`. |
| `NODE_ENV` | No | `development`, `test`, or `production`. |
| `ADMIN_EMAIL` | Yes | Initial administrator email. |
| `ADMIN_PASSWORD` | Yes | Initial administrator password, at least 8 characters. |

Never commit `.env` or put secrets in frontend variables. For Atlas, URL-encode special
characters in the database user's password and allow network access only from trusted
addresses.

## Initial administrator

The application hashes the configured password with bcrypt and creates an `admin` account
if it does not exist. This runs on server startup and on the first request to a serverless
instance. Logs say `Admin account created.` or `Admin account already exists; no changes
made.`; credentials are never logged. Existing accounts are not silently reset. Use
`pnpm reset:admin-password` for an intentional reset.

JWTs without the current token version must log in again after upgrading.

## API

All JSON responses use a `data` envelope except errors. Paginated list endpoints also
return `pagination` with `total`, `page`, `limit`, and `totalPages`. Login sets the JWT
in an HttpOnly, Secure, `SameSite=None` cookie; browser clients must send requests with
credentials enabled. API clients can instead use `Authorization: Bearer <token>`.

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | Public, rate-limited | Log in with email and password. |
| `POST` | `/api/auth/register` | Public, rate-limited | Create a patient account without a doctor assignment. |
| `PATCH` | `/api/auth/password` | Authenticated | Change the current user's password. |
| `POST` | `/api/auth/logout` | Public | Clear the session cookie. |
| `GET` | `/api/auth/me` | Authenticated | Get the current user. |
| `GET` | `/api/health` | Public | Check database readiness. |
| `GET`, `POST` | `/api/doctors` | Admin | List doctors or create a doctor and login account. |
| `GET` | `/api/doctors/me` | Doctor | Read own doctor profile. |
| `GET` | `/api/doctors/me/patients` | Doctor | Read only patients assigned to self. |
| `GET`, `PATCH`, `DELETE` | `/api/doctors/:id` | Admin | Read, update, or delete an empty doctor record. |
| `POST` | `/api/doctors/:id/account` | Admin | Provision a login for an existing doctor without one. |
| `POST` | `/api/doctors/:id/account/reset` | Admin | Reset a doctor's password and require a new one at next login. |
| `GET`, `POST` | `/api/doctors/:id/patients` | Admin | List or add a doctor's patients. |
| `DELETE` | `/api/doctors/:id/patients/:patientId` | Admin | Remove a patient from that doctor. |
| `GET`, `POST` | `/api/patients` | Admin | List or create patients. |
| `GET`, `PATCH`, `DELETE` | `/api/patients/:id` | Admin | Read, update, or delete a patient. |
| `GET`, `PATCH` | `/api/patients/me` | Patient | View own profile or update name, age, and phone. |
| `GET` | `/api/dashboard` | Admin | Totals, patients per doctor, and daily counts. |

Doctor lists accept `search`, `specialization`, `hospital`, `startDate`, `endDate`,
`page`, and `limit`. Patient lists accept `search`, `condition`, `doctorId`, `startDate`,
`endDate`, `page`, and `limit`. Dates use `YYYY-MM-DD`.

Dashboard accepts either `days` (1–365, default 30) or both `startDate` and `endDate`
(maximum 365 days). It returns total doctor and patient counts, all doctors with their
patient counts, `dailyStats` for doctors and patients, and the backwards-compatible
`patientsByDate` series.

Patient signup requires name, email, and password; age and phone are optional. A new
patient profile initially has no doctor or medical condition. An admin can assign a doctor
and record a condition through the patient management endpoints. Patients can only view
their own profile and edit their name, age, and phone.

Creating a doctor through `POST /api/doctors` also creates a doctor login. The response
includes a cryptographically random temporary password exactly once; give it to the doctor
out-of-band. After login, the doctor must call `PATCH /api/auth/password` before accessing
their own profile or assigned patients. Doctors are read-only and cannot access other
doctors' records, admin endpoints, or the dashboard. Admin can reset the temporary password
using the account reset endpoint. The login email is the email supplied when the account
was created; changing the doctor's contact email does not change that login email.

## Security and operations

- Helmet security headers, strict single-origin credentialed CORS, JSON body-size limits,
  and login rate limiting are enabled.
- Doctor and patient record management plus dashboard analytics require an admin JWT.
- Doctors can read only their own profile and assigned patients; patients can read and
  update only their own permitted profile fields.
- Password hashes are excluded from normal user queries; data mutations use Zod validation.
- MongoDB text, filter, date, and relationship indexes are created before API operations.
- Errors use consistent JSON responses; server logs avoid printing raw error objects.
- `/api/health` returns `200` when MongoDB is ready and `503` otherwise.

## Technical decisions

1. **Separate login identity from domain records.** `User` stores only the login email,
   role, password hash, and session-version state. Doctor and patient data live in their
   own collections and reference their login user when applicable. This keeps patient
   self-signup unassigned to a doctor, lets admins create doctor accounts, and makes
   role-scoped access explicit. Passwords are bcrypt-hashed; admin-provisioned doctor
   accounts receive a random temporary password that must be changed before accessing
   their records.
2. **Aggregate analytics in MongoDB.** Dashboard totals, doctor-to-patient counts, and
   date-grouped doctor/patient series are computed with MongoDB aggregation rather than
   loading every record into Node.js. Text, unique, relationship, and date indexes support
   the API's search and filtering paths; list endpoints use bounded pagination.

## Visual evidence

This repository contains the backend only and does not render a user interface. Desktop
and mobile screenshots belong to the separate frontend application; no UI screenshots
are included here.

## Development checks

```sh
pnpm test
pnpm build
```

Import `postman/Doctor-Tracker.postman_collection.json` into Postman. Requests are grouped
by access level: **Public & Shared**, **Admin**, **Doctor**, and **Patient**. The login
route appears once under Public & Shared; set `loginEmail` and `loginPassword` to the
credentials for the role you want, then run that shared login request. Postman reuses the
session cookie for subsequent requests. Doctor creation saves its ID and email; copy the
one-time temporary password from the response into `doctorTemporaryPassword`.

## Vercel deployment

Set the required environment variables in the Vercel project's Production environment,
including:

- `MONGODB_URI` with the Atlas database name in the URI path and Vercel network access enabled
- `JWT_SECRET` with a production-only random value
- `CLIENT_URL` set to the deployed frontend origin
- `NODE_ENV=production`
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`

Redeploy after changing variables. Check `/api/health` and the Vercel Function logs.
For local development, set `MONGODB_URI=mongodb://127.0.0.1:27017/doctor-tracker` and
ensure a local MongoDB server is running.

## Source structure

```text
src/
  config/       environment validation and database initialization
  controllers/  auth, doctor, patient, and dashboard handlers
  middleware/   authentication, role checks, validation, and error handling
  models/       Mongoose user, doctor, and patient schemas/indexes
  routes/       modular Express route definitions
  scripts/      initial admin and password-reset command
  utils/        API errors, object IDs, and query parsing
  validators/   Zod request schemas and focused tests
  app.ts        Express application and middleware
  server.ts     local/standalone server entrypoint
```
# Doctor-Tracker-Backend
