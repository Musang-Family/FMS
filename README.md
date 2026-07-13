This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Run with Docker

The repo ships a `docker-compose.yml` that builds the app and runs three
services: `db` (PostgreSQL), `web` (Next.js, on port 3000), and `worker`
(the reminder scheduler).

```bash
# optional: configure Google Sheets / Telegram integrations
cp .env.example .env   # then fill in the values

docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000). Postgres is exposed
on host port `5433`. Database migrations run automatically on `web` startup
(`prisma migrate deploy`).

Notes:

- `.env` is optional — the core app runs without it. It is only needed for the
  Google Sheets/Drive and Telegram features.
- The Google service-account key (`linov-ai-5d4daf0d6ab6.json`) is **not** in
  this repo (it is a secret). Place your own key file at the project root to
  enable the Sheets/Drive export; without it, that feature degrades gracefully.

## Reminder Scheduler

This project uses a dedicated `node-cron` worker for reminder scheduling.

- `worker/reminders.ts` runs `processDueReminders()` on a schedule.
- It promotes due reminders from `OPEN` to `QUEUED`.
- It sends `QUEUED` reminders with channel `Telegram` through the Telegram Bot API, then marks them `DONE`.
- It also provides `/api/telegram/test` for immediate Telegram delivery tests from the UI.
- `/api/cron/reminders` remains available as a manual fallback trigger.
- The worker schedule comes from `REMINDER_CRON_SCHEDULE`, defaulting to `*/15 * * * *`.
- `CRON_SECRET` protects the fallback endpoint outside local development.
- `TELEGRAM_BOT_TOKEN` and a default `TELEGRAM_CHAT_ID` are required for Telegram delivery.

If a specific reminder should go to a different Telegram destination, add `chat_id:<value>` inside the reminder note.

### Local development

Run both the Next.js app and reminder worker:

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:web
npm run worker:reminders
```

### VPS deployment

Run exactly one web process and one reminder worker process.

```bash
npm run start
npm run worker:reminders
```

Use `pm2`, `systemd`, or Docker to keep the worker alive. Do not run multiple reminder worker instances unless you add a locking or queue layer first.
