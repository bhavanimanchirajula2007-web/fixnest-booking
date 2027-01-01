# FixNest — Online Service Booking and Management System

FixNest is a server-rendered Node.js, Express, EJS, and SQLite web application for booking local home and technical services.

## Architecture
- `app.js`: Express app setup, session/cookie configuration, CSRF & auth middleware, route mounting, and error handlers (`404`/`500`).
- `config/database.js`: SQLite (`better-sqlite3`) connection, schema initialization, default categories, and initial admin user seeding from environment variables.
- `models/`: Data access layer (`query.js`, `User.js`, `Category.js`, `Service.js`, `Booking.js`, `Review.js`). All SQL lives here.
- `controllers/`: Request validation and response orchestration (`authController.js`, `serviceController.js`, `bookingController.js`, `dashboardController.js`, `reviewController.js`, `adminController.js`, `pageController.js`).
- `routes/`: Express routers mapping URLs to controllers with `roleCheck` middleware.
- `middleware/`: Session user loading & CSRF validation (`auth.js`), role authorization (`roleCheck.js`), and flash redirects (`flash.js`).
- `views/`: EJS templates organized into `layouts/`, `partials/`, `auth/`, `services/`, `customer/`, `provider/`, `admin/`, and `errors/`.
- `public/`: Static stylesheet (`style.css`) with responsive and `@media print` rules.
- `scripts/seedDemo.js`: Opt-in demo data seeder (`demo.db` by default; blocked in `production`).
- `tests/app.test.js`: Automated integration tests using Node's built-in test runner (`node --test`).

### Database Schema
`users` (1-1 `provider_profiles`), `users` (1-n `services` n-1 `categories`), `users` (1-n `bookings` n-1 `services`), `bookings` (1-1 `reviews`).

## Pages
- **Public**: Home / Service Catalog (`/`), Service Details (`/services/:id`), Provider Profile (`/providers/:id`), About (`/about`), Contact (`/contact`)
- **Auth & Account**: Login (`/login`), Register (`/register`, `/register/provider`), Profile & Password (`/profile`)
- **Customer**: Customer Dashboard (`/dashboard`), Booking Details (`/bookings/:id`), Printable Invoice (`/bookings/:id/invoice`)
- **Provider**: Provider Dashboard (`/dashboard`), Booking Details (`/bookings/:id`), Printable Invoice (`/bookings/:id/invoice`)
- **Admin**: Admin Dashboard (`/dashboard` with approval requests, recent activity, bookings, services table, users table, and categories)
- **Errors**: `403` Access Denied, `404` Not Found, `500` Server Error

## Routes
| Method | Path | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/` | Public | Browse and search live services by keyword and category |
| `GET` | `/services/:id` | Public | View service details, provider reviews, and booking form |
| `GET` | `/providers/:id` | Public | View approved provider profile, services, and reviews |
| `GET` | `/about`, `/contact` | Public | Static info and contact pages |
| `GET` | `/health` | Public | Health check (`{ ok: true }`) |
| `GET` / `POST` | `/login` | Public | Authenticate user and regenerate session |
| `GET` / `POST` | `/register`, `/register/provider` | Public | Register customer or provider account |
| `POST` | `/logout` | Auth | Destroy session |
| `GET` / `POST` | `/profile`, `POST /password` | Auth | Update name/phone or change password |
| `GET` | `/dashboard` | Auth | Role-specific dashboard |
| `POST` | `/services` | Provider | Create or update a service |
| `POST` | `/services/:id/delete` | Provider, Admin | Soft-delete (`available = 0`) a service |
| `POST` | `/services/:id/book` | Customer | Book a service for a future date and time |
| `GET` | `/bookings/:id` | Auth (scoped) | View booking details (owner or admin) |
| `POST` | `/bookings/:id/status` | Auth (scoped) | Advance/cancel/reject booking per `FLOW` |
| `GET` | `/bookings/:id/invoice` | Auth (scoped) | Printable booking invoice |
| `POST` | `/bookings/:id/review` | Customer | Submit 1–5 rating and comment for a completed booking |
| `POST` | `/admin/users/:id` | Admin | Approve/reject provider or toggle user active status |
| `POST` | `/admin/categories` | Admin | Create, rename, or delete unused categories |

## User Workflows
1. **Customer**: Register/log in -> browse or search services -> book a service with a future date/time and address -> track booking on dashboard or `/bookings/:id` -> cancel if `Pending`/`Accepted` -> view/print invoice -> leave a review once `Completed`.
2. **Provider**: Register as provider (starts `Pending`) -> wait for admin approval -> create/edit/delete services -> accept or reject incoming bookings -> move accepted bookings to `In Progress` and `Completed`.
3. **Admin**: Log in with `ADMIN_EMAIL` / `ADMIN_PASSWORD` -> review pending provider approval requests -> monitor recent activity -> manage bookings, services, users (approve/reject/deactivate), and categories.

## Run Locally (Node 22)
```bash
npm install
cp .env.example .env   # edit ADMIN_EMAIL, ADMIN_PASSWORD, SESSION_SECRET
node --env-file=.env app.js
```

### Seed Demo Data (Optional, Non-Production)
```bash
npm run seed:demo
```
Seeds `./demo.db` by default (never production). Set `DEMO_PASSWORD` to choose a password, or a random password is generated and printed.

### Run Automated Tests
```bash
npm test
```

## Render Deployment
A `render.yaml` Blueprint is included:
- **Build Command**: `npm install`
- **Start Command**: `npm start`
- **Health Check Path**: `/health`
- **Required Env Vars**: `NODE_ENV=production`, `SESSION_SECRET` (generated), `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DB_PATH` (e.g. `/var/data/app.db` with a mounted persistent disk, or `/tmp/app.db` for ephemeral free-tier demos).
