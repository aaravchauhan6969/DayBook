# Daybook

Daybook is a simple personal planner for organizing everyday tasks. Create an account, sign in, and keep your daily to-dos in one calm, focused place. When you want to look back, choose a date to review the tasks you added and see which ones you completed.

## Live website

Try Daybook here: [https://daybook-01.onrender.com/]

## What you can do

- Create an account and securely sign in.
- Add tasks for today, mark them complete, or remove them.
- Browse dates and review tasks from the past 30 days.
- Keep each person's tasks private to their own account.

Daybook is built with HTML, CSS, and browser JavaScript on the frontend, with Node.js and Express handling the API and MongoDB storing accounts and tasks. Passwords are hashed, and login sessions are stored in MongoDB. Calendar days are based on UTC. Task records older than 30 days are automatically removed by MongoDB's TTL index.

## Requirements

- Node.js 18 or newer
- MongoDB running locally, or a MongoDB Atlas connection URI

## Run locally

1. Install dependencies:

   ```sh
   npm install
   ```

2. Copy `.env.example` to `.env`. Set `MONGODB_URI` to your MongoDB connection string and replace `SESSION_SECRET` with a random secret of at least 32 characters.
3. Start the app:

   ```sh
   npm run dev
   ```

4. Open [http://localhost:3000](http://localhost:3000).

The app creates `users` and `tasks` collections and the indexes it needs on startup. MongoDB TTL deletion runs periodically, so expired task records may remain briefly after their 30-day window.

For production, serve the app over HTTPS and set `NODE_ENV=production` so session cookies are marked secure.
