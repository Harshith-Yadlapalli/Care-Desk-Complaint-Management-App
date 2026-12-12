# Complaint Management System

A full-stack MERN application for submitting, tracking, and managing customer complaints.

## Features

- Submit complaints with validation
- Generate and track unique ticket IDs
- View complaint status and admin responses
- Admin dashboard with totals and urgent-case counts
- Update status and priority
- Add or edit administrator responses
- Filterable MongoDB-backed API
- Responsive React interface

## Technology

- MongoDB and Mongoose
- Express.js
- React.js and TypeScript with Vite
- Node.js
- Jest and Supertest

## Architecture

```text
project_mern/
├── client/                 # React frontend
│   ├── src/
│   │   ├── App.tsx
│   │   ├── ComplaintApp.tsx
│   │   └── Complaint.css
│   └── .env.example
└── server/                 # Express API
    ├── server.js
    ├── src/
    │   ├── app.js
    │   ├── config/db.js
    │   ├── controllers/
    │   ├── middleware/
    │   ├── models/
    │   └── routes/
    └── tests/
```

## Prerequisites

- Node.js 18 or later
- npm
- MongoDB Community Server, or a valid MongoDB Atlas connection string

## Installation

```powershell
cd C:\Users\sreey\Downloads\project_mern
npm install --prefix server
npm install --prefix client
Copy-Item server\.env.example server\.env
Copy-Item client\.env.example client\.env
```

Configure `server/.env`:

```env
PORT=5000
MONGO_URI=mongodb://127.0.0.1:27017/complaint-management
CLIENT_URL=http://localhost:5173
```

## Run locally

Terminal 1:

```powershell
cd C:\Users\sreey\Downloads\project_mern
npm run server
```

Terminal 2:

```powershell
cd C:\Users\sreey\Downloads\project_mern
npm run client
```

Open `http://localhost:5173`.

## Test and build

```powershell
npm test
npm run build
npm --prefix client run preview
```

## API endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | API health check |
| GET | `/api/complaints` | List complaints |
| GET | `/api/complaints/stats` | Dashboard statistics |
| GET | `/api/complaints/track/:ticketId` | Track a ticket |
| POST | `/api/complaints` | Submit a complaint |
| PATCH | `/api/complaints/:id` | Update status, priority, or response |
| DELETE | `/api/complaints/:id` | Delete a complaint |

## Code0 AI development experience

The Code0 VS Code Extension was used to support application understanding, component planning, REST API implementation, database integration, debugging, refactoring, and test review.

Specific development activities:

1. **Project scaffolding:** Code0 helped identify the React and Express folder structure and outline the MERN setup. I independently verified package dependencies and ran the generated npm commands.
2. **Complaint workflow design:** Code0 assisted in breaking submit, track, and admin flows into components and API operations. I verified each workflow in the browser and against the endpoints.
3. **MongoDB model and API creation:** Code0 helped draft the complaint schema and controller structure. I independently tested validation, enum values, status updates, and error responses.
4. **Frontend implementation:** Code0 helped produce the dashboard layout and responsive interactions. I manually checked desktop/mobile rendering, form behavior, and API loading states.
5. **Testing and debugging:** Code0 helped review likely failure points and test coverage. I verified the Jest/Supertest suite using an in-memory MongoDB instance and confirmed API and build results.

## Known limitations

- The demo does not include authentication or role-based authorization.
- The admin dashboard is available in the user interface without sign-in protection.
- MongoDB must be running locally or configured through `MONGO_URI`.
- Email notification is not implemented.

## Screenshots

Add screenshots to `screenshots/` and place them here before final submission.
