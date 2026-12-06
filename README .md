# Todo

Todo is a full-stack task manager built for the ZenOne Labs internship assessment. After signing in, users can create, view, edit, and delete their own tasks. Each task has a title, an optional description, a status, and a due date.

## Deployment

| Service | URL |
| --- | --- |
| Frontend on Vercel | [Open Todo](https://adshaya-todo.vercel.app/) |
| Backend on Render | [Render API](https://zenone-labs-fullstack-task-adshaya.onrender.com) |

## Features

- Task dashboard with card and list views, search, status filters, and pagination.
- Quick status updates between **To Do**, **In Progress**, and **Completed**.
- Registration and login with server-side validation. Task access is scoped to the signed-in account.
- JWT access tokens expire after 15 minutes. Refresh sessions expire after one day. The browser receives both tokens in HTTP-only cookies.
- Three failed login attempts trigger a 10-minute account lockout. The API applies CSRF protection to requests that change state.
- **Remember me** and **Forgot password?** appear as disabled controls.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js, React, TypeScript, Tailwind CSS, TanStack Query |
| Backend | Java 21, Spring Boot, Spring Security, Spring Data JPA, Maven |
| Database | PostgreSQL, hosted on Neon for deployment |
| Build and deployment | Docker Compose, GitHub Actions, Vercel, Render |

## Run locally

### Docker Compose

Install Docker with Compose, then run these commands from the repository root.

```sh
docker compose up --build -d
docker compose ps
```

Open [http://localhost:3000](http://localhost:3000). Compose starts Next.js, Spring Boot, and local PostgreSQL. The backend is exposed on port 8080, and Spring Boot initializes the database tables at startup.

Run `docker compose down` to stop the services. The database volume preserves your local data.

### Run the services directly

Install Java 21, Node.js 22 with npm, and PostgreSQL. Create a local database and copy [`backend/.env.example`](backend/.env.example) to `backend/.env`. Set the database values for your local instance. Keep `AUTH_SECURE_COOKIE=false` for local HTTP development.

Start Spring Boot from the repository root in one PowerShell terminal.

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```

Start Next.js in a second terminal.

```powershell
cd frontend
npm ci
npm run dev
```

On macOS or Linux, use `./mvnw spring-boot:run` from the backend directory. Next.js proxies API requests to `http://localhost:8080` by default. Set the server-side `TODO_API_URL` environment variable if Spring Boot runs on another port or host.

## API reference

The browser uses the same-origin Next.js proxy under `/api`. Spring Boot exposes the paths below without that prefix. Fetch the CSRF token first, retain the response cookies, and send the returned token in the `X-XSRF-TOKEN` header on write requests. Task requests also require the session cookie issued at login.

| Method | Backend path | Purpose |
| --- | --- | --- |
| GET | `/auth/csrf` | Get a CSRF token |
| POST | `/auth/register` | Register with `name`, `email`, `password`, and `confirmPassword` |
| POST | `/auth/login` | Sign in with `email` and `password` |
| POST | `/auth/refresh` | Refresh the access token using the refresh cookie |
| GET | `/auth/me` | Get the signed-in user's name |
| POST | `/auth/logout` | End the session and clear its cookies |
| GET | `/tasks` | List tasks owned by the signed-in user |
| POST | `/tasks` | Create a task |
| PUT | `/tasks/{id}` | Update an owned task, including its status |
| DELETE | `/tasks/{id}` | Delete an owned task |

Example request body for creating or updating a task.

```json
{
  "title": "Prepare project demo",
  "description": "Walk through registration and task management.",
  "status": "IN_PROGRESS",
  "dueDate": "2026-12-10"
}
```

Valid API status values are `TODO`, `IN_PROGRESS`, and `COMPLETED`. A missing task or a task owned by another user returns `404 Not Found`.

## Demo access

Open the deployed frontend and select **Log in** to use either demo account.

| Role | Email | Password |

| `USER` | `demoTodo@gmail.com` | `Demo@2026` |
| `ADMIN` | `demoadmin@gmail.com` | `Admin@2026` |

To try the main workflow, sign in with the `USER` account. Create a task with a due date, switch between card and list views, and use the quick status action to move the task from **To Do** to **In Progress** to **Completed**. Then try search, status filters, editing, and deletion. To create a separate account, choose **Get started** on the landing page.

## Checks

From `frontend/`, run `npm run lint`, `npm test`, and `npm run build`. From `backend/`, run `./mvnw verify` (macOS/Linux) or `mvnw.cmd verify` (Windows) with a PostgreSQL test database configured. The [GitHub Actions workflow](.github/workflows/ci.yaml) runs the frontend and backend checks and builds both Docker images.
