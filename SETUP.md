# WorkConnect – Local Setup

## Prerequisites
- Node.js 22+ (tested on Node.js v24.14.0)
- npm 11+ (`npm.cmd` on Windows PowerShell if script execution policy restricts `npm.ps1`)
- MongoDB Atlas URI (or local MongoDB; in `NODE_ENV=development`, an in-memory MongoDB fallback is available if `MONGODB_URI` is omitted)

## Install Dependencies
From the repository root:
```bash
npm install
```

## Build Shared Package
```bash
npm run build:shared
```

## Run Backend (Development)
1. Copy `backend/.env.example` to `backend/.env` and fill in values.
2. Start the backend dev server:
```bash
npm run dev:backend
```

## Run Tests
```bash
npm run test:backend
```

## Typecheck & Lint
```bash
npm run typecheck
npm run lint:backend
```
