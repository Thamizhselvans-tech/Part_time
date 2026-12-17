# WorkConnect

WorkConnect is a hyperlocal job marketplace connecting workers (students, freshers, skilled, and daily-wage workers) with employers (shops, restaurants, small businesses, companies, and individuals) across Web, Android, and iOS.

## Architecture
- `shared/` – Shared Zod validation schemas, TypeScript types, and domain enums (`@workconnect/shared`).
- `backend/` – Node.js, Express, TypeScript, Mongoose (MongoDB), Socket.IO, Zod, JWT (`@workconnect/backend`).
- `web/` – React, Vite, TypeScript, Tailwind CSS (Phase 2).
- `mobile/` – React Native, Expo, TypeScript, Expo Router (Phase 3).
- `docs/` – Business context and supporting documentation.

## Documentation
- [PHASE_STATUS.md](./PHASE_STATUS.md) – Current phase progress, test status, and next steps
- [SETUP.md](./SETUP.md) – Local setup and workspace commands
- [ENVIRONMENT.md](./ENVIRONMENT.md) – Environment variables and external credentials
- [API.md](./API.md) – REST API v1 and Socket.IO contract
- [DATABASE.md](./DATABASE.md) – MongoDB models, fields, and indexes
- [TESTING.md](./TESTING.md) – Testing strategy and commands
- [DEPLOYMENT.md](./DEPLOYMENT.md) – Deployment targets and checklist
- [docs/BUSINESS.md](./docs/BUSINESS.md) – Business analysis summary
