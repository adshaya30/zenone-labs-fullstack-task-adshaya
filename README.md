# Todo

Todo is a task management project for the ZenOne Labs internship assessment. The project is at the initial setup stage.

## Tech stack

- **Frontend** — Next.js, TypeScript, and Tailwind CSS
- **Backend** — Spring Boot, Java 21, and Maven
- **Database** — PostgreSQL

## Run locally

Open two PowerShell terminals from the repository root.

### Frontend

```powershell
cd frontend
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Backend

With local PostgreSQL configuration in place, run:

```powershell
cd backend
.\mvnw.cmd spring-boot:run
```
