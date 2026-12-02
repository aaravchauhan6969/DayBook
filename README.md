# Daybook

Daybook is a simple personal planner for organizing everyday tasks. Create an account, sign in, and keep your daily to-dos in one calm, focused place. When you want to look back, choose a date to review the tasks you added and see which ones you completed.

## Live website

Try Daybook here: [https://daybook-01.onrender.com/](https://daybook-01.onrender.com/)

## What you can do

- Create an account and securely sign in.
- Add tasks for today, mark them complete, or remove them.
- Plan today or tomorrow with optional AI suggestions based on recent tasks.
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

## Optional AI planner

The AI planner uses Google's Gemini API free tier to suggest tasks for today or tomorrow using up to 20 days of task history. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey), then add it as `GEMINI_API_KEY` in your local `.env` or Render environment settings. Keep the key server-side; never add it to frontend code or commit it to GitHub. Do not enable billing if you want to avoid paid usage. Free-tier limits and terms can change.

Before each request, the user must consent to sending up to 100 recent task titles, dates, and completion states to Google. Google's free-tier terms may allow submitted prompts to be used to improve its services. Each account is limited to five AI requests per day. Suggestions are only saved as tasks when the user chooses to add them.

For Render, open your service's **Environment** settings, add `GEMINI_API_KEY`, and redeploy. Without this setting, the rest of Daybook continues to work, but AI suggestions remain unavailable.
