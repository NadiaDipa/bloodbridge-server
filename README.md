# BloodBridge Server

**Connecting donors, saving lives.**

REST API backend for the **BloodBridge** full-stack blood donation management platform built with Node.js, Express.js, and MongoDB Atlas.

## Links

- **Live Frontend URL:** `https://your-bloodbridge-client.vercel.app` (placeholder)
- **Live Backend URL:** `https://your-bloodbridge-server.onrender.com` (placeholder)
- **Client GitHub Repository:** https://github.com/NadiaDipa/bloodbridge-client
- **Server GitHub Repository:** https://github.com/NadiaDipa/bloodbridge-server

## Key Features

- Secure JWT authentication (supports `Authorization: Bearer` header and `httpOnly` cookie) with `bcryptjs` password hashing.
- Role-based authorization (`donor`, `volunteer`, `admin`) enforced strictly on backend middleware.
- Blocked account enforcement (blocked users cannot create donation requests, donate, or initiate funding).
- Active-only donor search filtered by blood group, district, and upazila.
- Complete donation request lifecycle (`pending` -> `inprogress` -> `done` / `canceled`) with atomic updates to prevent duplicate donations.
- Server-side ImageBB upload proxy so `IMGBB_API_KEY` stays private on the backend.
- SSLCommerz Sandbox funding integration with strict server-side transaction validation and idempotent duplicate protection.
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
GEMINI_MODEL=gemini-2.0-flash
```

> Note: The server also reads `MongoDB_URI` as a fallback if that casing is used in local environments.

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
| `PATCH` | `/api/donation-requests/:id/status` | Owner/Admin/Volunteer | Update request status |
| `PATCH` | `/api/donation-requests/:id` | Owner/Admin | Edit request details |
| `DELETE` | `/api/donation-requests/:id` | Owner/Admin | Delete donation request |
| `GET` | `/api/fundings` | Public | Verified funding history and total |
| `POST` | `/api/fundings/initiate` | Active Auth | Create SSLCommerz Sandbox payment session |
| `POST/GET` | `/api/fundings/sslcommerz/*` | Gateway | Verified callbacks (`success`, `fail`, `cancel`, `ipn`) |
| `GET` | `/api/content/public` | Public | List published homepage content |
| `GET/POST/PATCH/DELETE` | `/api/content` | Admin | Manage homepage content |
| `POST` | `/api/contact` | Public | Submit contact inquiry |
| `GET` | `/api/contact` | Admin | View submitted contact inquiries |
| `GET` | `/api/stats/public` | Public | Public donor/request counters |
| `GET` | `/api/stats/dashboard` | Admin/Volunteer | Dashboard statistics including verified funding |
| `POST` | `/api/upload/image` | Public | Upload profile image to ImageBB (max 5 MB) |
| `POST` | `/api/chatbot` | Public | Educational blood donation AI assistant |

## Deployment Notes

1. Deploy this repository to Render, Railway, or Fly.io with Node.js 20+.
2. Set `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`, `CLIENT_URL` (comma-separated allowed frontend URLs), `SERVER_URL` (deployed backend URL), `IMGBB_API_KEY`, `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD`, and `SSLCOMMERZ_IS_LIVE=false`.
3. Add your deployed frontend domain to `CLIENT_URL` so CORS allows browser requests.
4. Set `SERVER_URL` to your deployed backend URL so SSLCommerz callbacks verify correctly.
5. Verify `/api/health` returns `200 OK`.
