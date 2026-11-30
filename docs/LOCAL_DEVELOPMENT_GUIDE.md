# LeadPulse Enterprise — Local Development Guide

## 1. Prerequisites
- **Operating System:** Windows 10/11, macOS, or Ubuntu Linux 22.04+
- **Node.js:** v20.x or v22.x LTS
- **Package Manager:** `npm` v10+
- **Database:** PostgreSQL 16.x running locally on port 5432
- **Tools:** Git, PowerShell (Windows) or Bash (macOS/Linux)

---

## 2. Directory Layout
```
lead management All Data/
├── docs/                   # 14 architecture, API, and QA specifications
├── leadpulse-theme-lab/    # Next.js 14 Frontend Application (Port 3001)
├── server/                 # Fastify 4 TypeScript Backend Server (Port 4000)
└── scratch/                # Diagnostic scripts and utility tools
```

---

## 3. Step-by-Step Setup

### Step 1: Clone & Install Dependencies
```bash
# Install backend dependencies
cd server
npm install

# Install frontend dependencies
cd ../leadpulse-theme-lab
npm install
```

### Step 2: Database Setup & Migration
1. Ensure PostgreSQL 16 is running on `localhost:5432`.
2. Create database `lead_management_dev` and user `lead_app_user`.
3. Apply Drizzle migrations:
```bash
cd server
npx drizzle-kit migrate
```

### Step 3: Start the Fastify Backend Server
```bash
cd server
npx tsx src/server.ts
```
*The server will start on `http://127.0.0.1:4000/`. Verify health at `http://127.0.0.1:4000/health`.*

### Step 4: Start the Next.js Theme Lab Frontend
```bash
cd leadpulse-theme-lab
npm run dev -- -p 3001
```
*The frontend will run at `http://localhost:3001/`.*

---

## 4. Running Backend Tests & Code Validation
```bash
# Run unit & multi-tenant isolation test suite (18 tests)
cd server
npm test

# Run frontend TypeScript typecheck
cd ../leadpulse-theme-lab
npx tsc --noEmit
```
Both commands must exit with code 0.
