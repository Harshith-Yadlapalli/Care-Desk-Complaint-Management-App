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

## Known limitations

- The demo has no authentication or role-based authorization.
- Anyone who opens the Admin Dashboard can manage local data.
- MongoDB must run locally or use a valid `MONGO_URI`.
- Email notifications and file uploads are not included.
- Jest currently verifies API behavior with isolated model mocks; a separate integration environment should use a real test database.

## Major workflows

### User submission
1. Open the Submit Complaint view.
2. Enter name, email, category, priority, subject, and a description of at least ten characters.
3. Submit the form.
4. Save the generated `CMP-...` ticket ID.

### Public tracking
1. Open Track Complaint.
2. Enter the exact ticket ID.
3. View status progress, complaint details, priority, category, and administrator response.

### Administrator operations
1. Open Admin Dashboard.
2. Review totals for all, open, resolved, and urgent complaints.
3. Change status or priority using each table dropdown.
4. Edit the response and move focus away to save it.
5. Delete a complaint after confirmation.

## Validation and test coverage

The backend validates required values and email format, Mongoose enums, description length, route parameters, duplicate IDs, and cast errors. Supertest verifies health, complaint creation, ticket tracking, invalid submissions, updates, and API success responses. Jest model mocks keep tests isolated and avoid requiring a database process during CI.

```text
Test Suites: 1 passed
Tests:       4 passed
Build:       successful
```

## Independent implementation understanding

- The React state machine switches between submission, tracking, and administration without unnecessary routing dependencies.
- A generated ticket ID is stored by Mongoose and used as the public tracking key.
- Express routes, controllers, models, configuration, and error handling are separated into maintainable modules.
- MongoDB stores timestamps and status, priority, category, and administrator response fields.
- The frontend calls REST endpoints using `fetch`, handles loading and API errors, and reloads statistics after updates.
- CORS restricts browser access to the configured frontend origin.

## Code0 AI development experience

Code0 was used to assist with application understanding and break the problem into implementation areas: React views, Express routes/controllers, Mongoose storage, validation, testing, and documentation. Ideas and generated implementation were independently reviewed rather than accepted blindly.

1. **Architecture planning:** Used Code0 to identify a maintainable `client` and `server` structure. Independently verified folders and package scripts.
2. **Workflow design:** Used Code0 to divide submission, tracking, and administration into clear frontend states and API operations.
3. **API and schema work:** Used Code0 to review route/controller/model structure, then independently checked validation, enum values, HTTP status codes, and database operations.
4. **Frontend development:** Used Code0 to review responsive component structure and feedback states, then manually checked build output and interactions.
5. **Testing and debugging:** Used Code0 to identify test and startup failure points, then corrected setup, ran Jest/Supertest, and confirmed tests and the production build.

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
