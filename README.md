# BloodBridge Server

**Connecting donors, saving lives.**

REST API backend for the **BloodBridge** full-stack blood donation management platform built with Node.js, Express.js, and MongoDB Atlas.

## Links

- **Live Frontend URL:** https://bloodbridge-client-swart.vercel.app
- **Live Backend URL:** https://bloodbridge-server-gamma.vercel.app
- **Client GitHub Repository:** https://github.com/NadiaDipa/bloodbridge-client
- **Server GitHub Repository:** https://github.com/NadiaDipa/bloodbridge-server

## Key Features

- Secure JWT authentication (supports `Authorization: Bearer` header and `httpOnly` cookie) with `bcryptjs` password hashing.
- Role-based authorization (`donor`, `volunteer`, `admin`) enforced strictly on backend middleware.
- Blocked account enforcement (blocked users cannot create donation requests, donate, or initiate funding).
- Active-only donor search filtered by blood group, district, and upazila.
- Complete donation request lifecycle (`pending` -> `inprogress` -> `done` / `canceled`) with atomic updates to prevent duplicate donations. Only `inprogress` requests can be finalized as `done` or `canceled` (terminal states cannot be changed again), and blocked accounts cannot mutate requests.
- Server-side ImageBB upload proxy so `IMGBB_API_KEY` stays private on the backend.
- SSLCommerz Sandbox funding integration with strict server-side transaction validation, idempotent duplicate protection, private transaction status (owner/admin only), and scoped CORS handling for `Origin: null` / SSLCommerz payment callbacks without allowing null origins globally.
- Admin-only homepage content management (announcements, featured info, notices, general info).
- Contact form persistence.
- Optional Gemini-powered blood donation educational AI assistant (fails gracefully with a friendly message if no API key is configured).
- Security hardening with `helmet`, strict CORS origin checking, `express-rate-limit`, input sanitization, and centralized error handling.

## Technologies Used

- Node.js (v20+ recommended)
- Express.js
- MongoDB Atlas & Mongoose
- JSON Web Tokens (`jsonwebtoken`) & `bcryptjs`
- `helmet`, `cors`, `express-rate-limit`, `cookie-parser`, `morgan`
- `multer` (memory storage for ImageBB upload proxy)

## Environment Variables

Copy `.env.example` to `.env` and fill in your values (never commit `.env`):

```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/bloodbridge?retryWrites=true&w=majority
JWT_SECRET=replace_with_a_long_random_secret_at_least_32_characters
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:3000
SERVER_URL=http://localhost:5000
IMGBB_API_KEY=your_imgbb_api_key
SSLCOMMERZ_STORE_ID=your_sandbox_store_id
SSLCOMMERZ_STORE_PASSWORD=your_sandbox_store_password
SSLCOMMERZ_IS_LIVE=false
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
```

> Notes:
> - The server also reads `MongoDB_URI` as a fallback if that casing is used in local environments.
> - `SERVER_URL` is used to build SSLCommerz callback URLs. On Vercel it can be omitted: the server falls back to `VERCEL_PROJECT_PRODUCTION_URL`, then `VERCEL_URL`, and finally `http://localhost:PORT` outside Vercel. An explicit `SERVER_URL` always wins.
> - Keep `SSLCOMMERZ_IS_LIVE=false` unless you have intentionally enabled live payment credentials.

## Local Installation & Running

```bash
npm install
npm run dev      # development with nodemon
npm start        # production
```

## Creating the Initial Admin Account

No admin credentials are hardcoded. To create or promote an initial admin account securely, set the admin variables in your shell session (or `.env`) and run:

```bash
# PowerShell example
$env:ADMIN_NAME="BloodBridge Admin"
$env:ADMIN_EMAIL="admin@yourdomain.com"
$env:ADMIN_PASSWORD="YourStrongPassword123!"
$env:ADMIN_BLOOD_GROUP="O+"
$env:ADMIN_DISTRICT="Dhaka"
$env:ADMIN_UPAZILA="Dhanmondi"
npm run seed:admin
```

Remove the temporary `ADMIN_PASSWORD` variable from `.env` or shell history after running the script.

## API Overview

| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Server health check |
| `POST` | `/api/auth/register` | Public | Register a new donor account |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT |
| `POST` | `/api/auth/logout` | Public | Clear session cookie |
| `GET` | `/api/auth/me` | Auth | Get current authenticated user |
| `GET` | `/api/users/search` | Public | Search active donors (requires filter) |
| `PATCH` | `/api/users/me` | Auth | Update own profile (email/role/status locked) |
| `GET` | `/api/users` | Admin | List all users with filters & pagination |
| `PATCH` | `/api/users/:id/status` | Admin | Block or unblock user (cannot block self) |
| `PATCH` | `/api/users/:id/role` | Admin | Change user role (cannot remove own admin) |
| `GET` | `/api/donation-requests/public` | Public | List pending donation requests |
| `GET` | `/api/donation-requests/my-requests` | Auth | List logged-in user's created requests |
| `GET` | `/api/donation-requests` | Admin/Volunteer | List all donation requests |
| `GET` | `/api/donation-requests/:id` | Auth | View single donation request details |
| `POST` | `/api/donation-requests` | Active Auth | Create a new pending donation request |
| `POST` | `/api/donation-requests/:id/donate` | Active Auth | Atomically accept a pending request |
| `PATCH` | `/api/donation-requests/:id/status` | Active Owner/Admin/Volunteer | Finalize an `inprogress` request as `done` or `canceled` (atomic; terminal states locked) |
| `PATCH` | `/api/donation-requests/:id` | Active Owner/Admin | Edit request details |
| `DELETE` | `/api/donation-requests/:id` | Active Owner/Admin | Delete donation request |
| `GET` | `/api/fundings` | Public | Verified funding history and total |
| `POST` | `/api/fundings/initiate` | Active Auth | Create SSLCommerz Sandbox payment session |
| `GET` | `/api/fundings/status/:transactionId` | Owner/Admin | View one transaction status |
| `POST/GET` | `/api/fundings/sslcommerz/*` | Gateway | Verified callbacks (`success`, `fail`, `cancel`, `ipn`) |
| `GET` | `/api/content/public` | Public | List published homepage content |
| `GET/POST/PATCH/DELETE` | `/api/content` | Admin | Manage homepage content |
| `POST` | `/api/contact` | Public | Submit contact inquiry |
| `GET` | `/api/contact` | Admin | View submitted contact inquiries |
| `GET` | `/api/stats/public` | Public | Public donor/request counters |
| `GET` | `/api/stats/dashboard` | Admin/Volunteer | Dashboard statistics including verified funding |
| `POST` | `/api/upload/image` | Public | Upload profile image to ImageBB (max 5 MB) |
| `POST` | `/api/chatbot` | Public | Educational blood donation AI assistant |

## Testing

```bash
npm test
```

The test suite uses `node --test` and stubs Mongoose models / external services where needed, so it never connects to MongoDB Atlas or mutates production data. Tests cover donor search, registration validation, request status transitions and donation races, funding verification and status ownership, URL fallback resolution, CORS callback handling, and chatbot language/normalization behavior.

## Deployment Notes

1. Deploy this repository to Vercel, Render, Railway, or Fly.io with Node.js 20+.
2. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (comma-separated allowed frontend URLs), `IMGBB_API_KEY`, `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, `GEMINI_API_KEY`, and `SSLCOMMERZ_IS_LIVE=false`.
3. Set `SERVER_URL` to your deployed backend HTTPS URL. On Vercel this may be omitted because the server falls back to Vercel's system URL (`VERCEL_PROJECT_PRODUCTION_URL` / `VERCEL_URL`); on other hosts, set it explicitly so SSLCommerz callbacks point to the deployed API.
4. Add your deployed frontend origin (for example `https://bloodbridge-client-swart.vercel.app`) to `CLIENT_URL` so CORS allows browser requests and payment redirects return to the frontend.
5. Keep `SSLCOMMERZ_IS_LIVE=false` for sandbox testing. SSLCommerz browser callbacks may arrive with `Origin: null`; only the exact `/api/fundings/sslcommerz/*` callback paths skip CORS for null/SSLCommerz origins, while payment authenticity is enforced server-side.
6. Verify `/api/health` returns `200 OK` and check that a sandbox callback redirects to the deployed frontend `/funding` page.
