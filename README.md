# Complaint Management System

A full-stack MERN application with separate frontend, backend, and database areas.

## Project structure

```text
project_mern/
├── frontend/        # React and TypeScript interface
├── backend/         # Express REST API and authentication
├── database/        # MongoDB connection and Mongoose models
├── screenshots/
└── .github/workflows/
```

## Features

- Separate user and administrator signup/login
- JWT authentication and protected API routes
- User complaint submission and personal complaint dashboard
- Public ticket tracking
- Administrator dashboard for status, priority, response, and deletion management
- MongoDB data persistence and Mongoose validation
- Responsive React interface

## Technology

- MongoDB and Mongoose
- Express.js
- React.js and TypeScript with Vite
- Node.js
- JWT and bcryptjs
- Jest and Supertest

## Installation

```powershell
cd C:\Users\sreey\Downloads\project_mern
npm run install:all
Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
```

Configure `backend/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/complaint-management
CLIENT_URL=http://localhost:5173
JWT_SECRET=replace-with-a-long-random-secret
ADMIN_SIGNUP_CODE=CAREDESK-ADMIN
```

## Run locally

Terminal 1:

```powershell
npm run backend
```

Terminal 2:

```powershell
npm run frontend
```

Open `http://localhost:5173`.

## Test and build

```powershell
npm test
npm run build
```

## API endpoints

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/api/auth/signup` | Create user or administrator account | Public |
| POST | `/api/auth/login` | Authenticate account | Public |
| GET | `/api/auth/me` | Return current account | Authenticated |
| GET | `/api/complaints/mine` | List current user's complaints | User/Admin |
| GET | `/api/complaints/track/:ticketId` | Track a ticket | Public |
| POST | `/api/complaints` | Submit a complaint | Authenticated |
| GET | `/api/complaints` | List all complaints | Admin |
| GET | `/api/complaints/stats` | Dashboard totals | Admin |
| PATCH | `/api/complaints/:id` | Update complaint | Admin |
| DELETE | `/api/complaints/:id` | Delete complaint | Admin |

## Administrator signup

Administrator signup requires `role=admin` and the value configured in `ADMIN_SIGNUP_CODE`. The default local code is `CAREDESK-ADMIN`. Change this before deployment.

## Code0 AI development experience

Code0 was used to assist with architecture planning, authentication, role separation, database integration, debugging, testing, and documentation. Generated suggestions were independently reviewed and verified through builds and tests.

## Known limitations

- No email verification or password recovery flow.
- JWT uses browser local storage.
- Administrator signup is protected by a shared setup code.
- Real MongoDB integration testing is not included in the isolated Jest suite.

## GitHub submission checklist

- [x] Project repository
- [x] Complete setup instructions
- [x] Run and test commands
- [x] Architecture summary
- [x] API documentation
- [x] AI-development experience
- [x] Known limitations
- [ ] Add hosted demo link
- [ ] Add screenshots or GIF demonstration

## Screenshots

Place PNG or GIF demonstrations in `screenshots/` and update this section with Markdown image links before submission.
