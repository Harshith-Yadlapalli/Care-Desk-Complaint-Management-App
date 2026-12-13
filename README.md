# Complaint Management System

The Complaint Management System is a full-stack web application developed using the MERN stack. It allows users to register, log in, submit complaints, and track their complaint status.
Administrators can manage complaints, update their status and priority, provide responses, and monitor complaints through an admin dashboard.
The main objective is to make complaint handling simple, organized, and transparent.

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

- User Registration and Login: Users can create accounts and securely log in.
- JWT Authentication: Protects user accounts and restricted pages.
- Complaint Submission: Users can submit complaints through the application.
- Personal Dashboard: Users can view their submitted complaints.
- Ticket Tracking: Users can track complaint progress using a ticket ID.
- Admin Dashboard: Administrators can view and manage all complaints.
- Status Management: Admins can update complaint statuses.
- Priority Management: Admins can assign complaint priorities.
- Admin Responses: Administrators can respond to complaints.
- Responsive Design: Application works across different screen sizes.

## Technology
<img width="1536" height="1024" alt="image" src="https://github.com/user-attachments/assets/5ad00a2b-a788-403a-aa6a-e1886f71cfa7" />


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

I used Code0 as an AI development assistant during the development of this project.
Code0 helped me understand the application requirements, plan the project architecture, generate code suggestions, implement authentication, connect the database, identify errors, and improve the overall application structure.
I reviewed the generated code, made necessary changes, and verified the implementation through testing and builds.  
Using Code0 helped me improve my understanding of full-stack development and made the development process more efficient.

## Five Specific Tasks Where I Used Code0
1. Project Architecture: Used Code0 to plan the frontend, backend, and database folder structure.
2. Authentication: Used Code0 to implement user login, registration, JWT authentication, and role-based access.
3. Database Integration: Used Code0 to create MongoDB models and integrate database operations using Mongoose.
4. Debugging and Error Fixing: Used Code0 to identify errors, troubleshoot API issues, and improve application functionality.
5. Testing and Documentation: Used Code0 to assist with Jest and Supertest test cases, application builds, and project documentation.

## Known limitations

- No password recovery flow.
- JWT uses browser local storage.
- Administrator accounts must be provisioned from the backend host using the private setup command.
- Real MongoDB integration testing is not included in the isolated Jest suite.

## ScreenShots

<img width="1119" height="658" alt="Screenshot 2026-12-13 154103" src="https://github.com/user-attachments/assets/91f82bd1-7256-4b9b-b92a-c7eeae60a97b" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 154116" src="https://github.com/user-attachments/assets/58cd5bf6-06e6-4dc2-a5be-430bfcc00278" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 154231" src="https://github.com/user-attachments/assets/e13a0473-6fb8-4156-b4d0-b6eb5b090976" />
<img width="1088" height="647" alt="Screenshot 2026-12-13 192039" src="https://github.com/user-attachments/assets/5d4910e3-a15c-42f1-89a6-cf47659ba932" />
<img width="1119" height="691" alt="Screenshot 2026-12-13 192051" src="https://github.com/user-attachments/assets/155fef3d-d9bd-4d98-9876-add54c34933d" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 193127" src="https://github.com/user-attachments/assets/ceb6b9fe-16c3-4a24-a293-d78c5f7c37d7" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 193137" src="https://github.com/user-attachments/assets/9a08826f-37c0-4a4b-9933-82f172f342b8" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 193144" src="https://github.com/user-attachments/assets/23d748a2-4a34-4a1e-a90a-e0f357f35a4a" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 193210" src="https://github.com/user-attachments/assets/b2148796-90b9-4c23-a8ea-662f1e7771b4" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 193754" src="https://github.com/user-attachments/assets/18e60699-f777-4e84-903e-773915679ebe" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 194658" src="https://github.com/user-attachments/assets/86e8b5da-752b-40e4-b149-cc2ec03d5be1" />
<img width="1120" height="700" alt="Screenshot 2026-12-13 194707" src="https://github.com/user-attachments/assets/a0283b22-d506-4d53-9662-91e40de7ec84" />

## Demonstration flow:
1. Register as a new user.
2. Log in to the application.
3. Submit a complaint.
4. Track the complaint using its ticket ID.
5. Log in as an administrator.
6. Update complaint status and priority.
7. Check the updated complaint information.
