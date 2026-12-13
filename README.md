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

- User signup and login, with administrator accounts created through a private setup command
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
npm run lint
npm run build
```

## API endpoints

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| POST | `/api/auth/signup` | Create user or administrator account | Public |
| GET | `/api/auth/admin/initial-setup` | Check whether first-admin setup is available | Localhost |
| POST | `/api/auth/admin/initial-setup` | Create and sign in as the first administrator | Localhost, one time |
| POST | `/api/auth/admin/signup` | Create another administrator account | Admin |
| POST | `/api/auth/user/login` | Sign in as a regular user | Public |
| POST | `/api/auth/admin/login` | Sign in as an administrator | Public |
| GET | `/api/auth/registered-emails` | List registered email addresses | Admin |
| GET | `/api/auth/me` | Return current account | Authenticated |
| PATCH | `/api/auth/me` | Update the current account's name, email, phone, and address | Authenticated |
| PATCH | `/api/auth/me/password` | Change the current account's password | Authenticated |
| DELETE | `/api/auth/me` | Delete the account and anonymize its complaints | Authenticated |
| GET | `/api/complaints/mine` | List current user's complaints | User/Admin |
| GET | `/api/complaints/track/:ticketId` | Track a ticket | Public |
| POST | `/api/complaints` | Submit a complaint | Authenticated |
| GET | `/api/complaints` | List all complaints | Admin |
| GET | `/api/complaints/stats` | Dashboard totals | Admin |
| PATCH | `/api/complaints/:id` | Update complaint | Admin |
| DELETE | `/api/complaints/:id` | Delete complaint | Admin |

## Create an administrator account

Public signup creates regular user accounts only. When no administrator exists, the login page offers a one-time **Create the first administrator** page that is available only from the local computer and disables itself after creation. This setup uses no verification code. If local browser setup is unavailable, create the first administrator from the project root after starting MongoDB:

```powershell
npm run admin:create
```

The command prompts for the administrator's name and email, then asks for a password without displaying it. After signing in, an administrator can create additional administrator accounts from the protected **Create Admin** page. Password requirements and duplicate-email checks apply. Public user signup cannot create administrator accounts.

## Code0 AI development experience

Code0 was used to assist with architecture planning, authentication, role separation, database integration, debugging, testing, and documentation. Generated suggestions were independently reviewed and verified through builds and tests.

## Known limitations

- No password recovery flow.
- JWT uses browser local storage.
- Administrator accounts must be provisioned from the backend host using the private setup command.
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
