# WorkConnect – Environment Variables

## Backend (`backend/.env`)
See `backend/.env.example` for the full template.

| Variable | Required | Description |
|---|---|---|
| `NODE_ENV` | Yes | `development`, `test`, or `production` |
| `PORT` | Yes | Backend HTTP/Socket.IO port (default `5000`) |
| `MONGODB_URI` | Prod/Atlas | MongoDB Atlas connection string (`workconnect` database). In `development` only, omitting this starts a local `mongodb-memory-server` fallback. |
| `JWT_ACCESS_SECRET` | Yes | Secret for signing 15-minute access tokens |
| `JWT_REFRESH_SECRET` | Yes | Secret for signing 7-day refresh tokens |
| `CORS_ORIGINS` | Yes | Comma-separated allowlist of frontend origins |
| `CLOUDINARY_CLOUD_NAME` | Optional (Dev) | Cloudinary cloud name; local disk fallback in `development` if omitted |
| `CLOUDINARY_API_KEY` | Optional (Dev) | Cloudinary API key |
| `CLOUDINARY_API_SECRET` | Optional (Dev) | Cloudinary API secret |
| `SMTP_HOST` | Optional (Dev) | SMTP host for Nodemailer; logs verification links in `development` if omitted |
| `SMTP_PORT` | Optional (Dev) | SMTP port (e.g., `587`) |
| `SMTP_USER` | Optional (Dev) | SMTP username |
| `SMTP_PASS` | Optional (Dev) | SMTP password |
| `SMTP_FROM` | Optional (Dev) | Sender address |
| `ADMIN_EMAIL` | Seed | Admin account email for `seed:admin` script |
| `ADMIN_PASSWORD` | Seed | Admin account password for `seed:admin` script |
| `ADMIN_NAME` | Seed | Admin display name |
| `ADMIN_PHONE` | Seed | Admin phone number |
| `EXPO_ACCESS_TOKEN` | Optional | Expo push notification access token |
