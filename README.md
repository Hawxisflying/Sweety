# Sweety - Blood Glucose Tracker

Sweety is a full-stack web application that allows users to
record, manage and monitor their daily blood glucose readings
through an interactive dashboard.

## Features

- User registration and login
- JWT-based authentication
- Secure password hashing using bcrypt
- Four glucose reading slots per day
- Create, view, update and delete readings
- Glucose range and date validation
- Duplicate reading prevention
- User-specific data access
- Daily, month-to-date and previous-month reports
- Highest, lowest and average glucose statistics
- Interactive glucose trend charts
- Reading history with filtering and pagination
- Redis report caching and automatic cache invalidation
- BullMQ background job processing
- Responsive user interface
- Automated API integration tests
- Database seeding with sample readings

## Technology Stack

### Frontend

- React
- TypeScript
- Vite
- Axios
- React Router
- Recharts
- Lucide React

### Backend

- Node.js
- Express.js
- TypeScript
- JWT
- bcrypt

### Database and Background Processing

- PostgreSQL (Neon)
- Redis Cloud
- BullMQ

## Architecture

React Client -> Express REST API -> PostgreSQL

The backend uses Redis to cache report results and BullMQ
to process glucose reading events asynchronously.

Cached reports are invalidated whenever a reading is
created, updated or deleted.

## Prerequisites

- Node.js 24 recommended
- npm
- PostgreSQL database
- Redis instance
- Git

## Installation

Clone the repository and navigate to the project directory.

### 1. Backend Setup

```bash
cd server
npm install
```

Create a `.env` file using `server/.env.example`
as a reference.

Configure the following environment variables:

```env
PORT=5000
DATABASE_URL=your_postgresql_connection_url
DATABASE_URL_POOLED=your_pooled_postgresql_connection_url
JWT_SECRET=your_secure_jwt_secret
REDIS_URL=your_redis_connection_url
```

Execute `server/database/schema.sql` in PostgreSQL
to initialize the database tables.

Start the backend:

```bash
npm run dev
```

The backend runs at http://localhost:5000.

Health check:

http://localhost:5000/api/health

### 2. Frontend Setup

Open a separate terminal from the project root:

```bash
cd client
npm install
```

Create a `.env` file using `client/.env.example`
as a reference.

```env
VITE_API_URL=http://localhost:5000/api
```

Start the frontend:

```bash
npm run dev
```

Open http://localhost:5173.

### 3. Background Worker

Open another terminal from the project root:

```bash
cd server
npx tsx src/workers/readingWorker.ts
```

The worker processes glucose reading events using BullMQ.

Configure Redis with the `noeviction` memory policy
for reliable BullMQ operation.

## Database Seeding

Run the following command from the server directory:

```bash
npx tsx src/seed.ts
```

The seed script creates a demonstration account and
generates seven days of sample glucose readings,
with four readings per day.

Duplicate users and readings are skipped.

### Demo Credentials

- Email: demo@sweety.com
- Password: Demo12345

These credentials are intended for local demonstration
and testing only.

## Glucose Reading Slots

| Slot | Description |
|---|---|
| Morning | Morning fasting |
| After Breakfast | Post-breakfast reading |
| After Lunch | Post-lunch reading |
| After Dinner | Post-dinner reading |

## Reports

### Daily Report

Displays readings recorded on the selected date,
including individual reading slots and summary statistics.

### Month-to-Date Report

Displays readings from the first day of the selected
month through the selected date.

### Monthly Report

Displays readings for the entire previous calendar
month relative to the selected date.

Each report includes:

- Highest glucose value
- Lowest glucose value
- Average glucose value rounded to one decimal place
- Total number of readings
- Glucose trend visualization
- Friendly empty states when no readings are available

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Database health check |
| POST | /api/auth/register | Register user |
| POST | /api/auth/login | Login user |
| GET | /api/auth/me | Current user |
| POST | /api/readings | Create reading |
| GET | /api/readings | List readings |
| GET | /api/readings/:id | Get reading |
| PUT | /api/readings/:id | Update reading |
| DELETE | /api/readings/:id | Delete reading |
| GET | /api/reports/daily?date=YYYY-MM-DD | Daily report |
| GET | /api/reports/month-to-date?date=YYYY-MM-DD | Month-to-date report |
| GET | /api/reports/monthly?date=YYYY-MM-DD | Previous-month report |

Protected endpoints require a JWT authorization header:

```http
Authorization: Bearer <token>
```

## Validation Rules

- Glucose readings must be integers between 40 and 600 mg/dL.
- Reading date, time slot and glucose value are required.
- Future reading dates are not allowed.
- A maximum of four readings can be recorded per day.
- Only one reading per time slot per day is permitted.
- Users can access only their own readings.

Validation is enforced on the backend, with feedback
provided through the frontend.

## Additional Features

### Redis Caching

Report results are cached in Redis for five minutes.

Cache entries are user-specific and are invalidated
whenever glucose readings are modified.

### BullMQ Background Jobs

Reading creation, update and deletion events are
processed asynchronously using a BullMQ worker.

### Interactive Charts

Recharts is used to visualize glucose trends across
daily, month-to-date and monthly reports.

### Filtering and Pagination

The reading history supports date-based filtering
and client-side pagination.

## Automated Testing

Keep the backend and background worker running.

From the server directory:

```bash
npx tsx --test tests/api.test.ts
```

### Latest Test Results

- Total reported tests: 17
- Passed: 17
- Failed: 0
- Skipped: 0

The test runner reports 16 individual test cases
and one parent test.

Tests cover:

- Database connectivity
- User registration and login
- Unauthorized request rejection
- Reading creation and retrieval
- Duplicate reading prevention
- Invalid glucose value rejection
- Reading updates and deletion
- Daily report generation
- Month-to-date report generation
- Monthly report generation
- Cache invalidation

## Build Verification

### Backend

```bash
cd server
npx tsc --noEmit
```

### Frontend

```bash
cd client
npm run build
```

Both backend TypeScript verification and frontend
production build completed successfully.

The frontend build reports a non-blocking bundle
size warning.

## Security

- Password hashing using bcrypt
- JWT-based authentication
- Parameterized SQL queries
- User-level data isolation
- Database-level constraints
- Backend input validation
- Environment-based credential management

Actual `.env` files are excluded from version control.
Example environment files are provided for setup.

## Notes and Assumptions

- Glucose readings are measured in mg/dL.
- Reading dates are validated using the Asia/Kolkata timezone.
- Monthly reports represent the previous calendar month.
- Month-to-date reports include the selected date.
- Pagination is currently implemented on the frontend.
- Background jobs process reading events for demonstration.
- The application is intended for demonstration purposes
  and is not a medical diagnostic tool.

## Future Improvements

- Server-side pagination
- Docker Compose setup
- Frontend unit and component tests
- Doctor role and patient monitoring dashboard
- Scheduled glucose reading reminders
- Improved chart customization
- Frontend bundle size optimization
- Production deployment and monitoring

## Author

Hawaz Mohammed

GitHub: https://github.com/Hawxisflying