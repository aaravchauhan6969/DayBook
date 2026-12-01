require("dotenv").config();

const bcrypt = require("bcryptjs");
const MongoStore = require("connect-mongo");
const express = require("express");
const session = require("express-session");
const { MongoClient, ObjectId } = require("mongodb");
const path = require("path");

const app = express();
const port = Number(process.env.PORT) || 3000;
const mongoUri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB || "daybook";
const sessionSecret = process.env.SESSION_SECRET;
const DAY_MS = 24 * 60 * 60 * 1000;

if (!mongoUri) {
  throw new Error("MONGODB_URI is required. Copy .env.example to .env and configure it.");
}

if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error("SESSION_SECRET must be set to a random value of at least 32 characters.");
}

const mongoClient = new MongoClient(mongoUri);
let users;
let tasks;

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "10kb" }));
app.use((req, res, next) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    req.body = {};
  }
  next();
});
app.use(
  session({
    name: "daybook.sid",
    secret: sessionSecret,
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({ client: mongoClient, dbName: databaseName }),
    cookie: {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      maxAge: 7 * DAY_MS
    }
  })
);

function isValidDay(day) {
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const date = new Date(`${day}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === day;
}

function allowedDay(day) {
  if (!isValidDay(day)) return false;
  const today = new Date().toISOString().slice(0, 10);
  const earliest = new Date(Date.now() - 29 * DAY_MS).toISOString().slice(0, 10);
  return day >= earliest && day <= today;
}

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function requireAuth(req, res, next) {
  if (!req.session.userId) {
    return res.status(401).json({ error: "Please sign in to continue." });
  }
  next();
}

function safeUser(user) {
  return { id: user._id.toString(), name: user.name, email: user.email };
}

function startUserSession(req, res, user, statusCode = 200) {
  req.session.regenerate((error) => {
    if (error) return res.status(500).json({ error: "Could not start your session." });
    req.session.userId = user._id.toString();
    res.status(statusCode).json({ user: safeUser(user) });
  });
}

app.post(
  "/api/auth/signup",
  asyncRoute(async (req, res) => {
    const name = typeof req.body.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";

    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ error: "Name must be between 2 and 60 characters." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ error: "Enter a valid email address." });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ error: "Password must be between 8 and 72 characters." });
    }

    const existing = await users.findOne({ email });
    if (existing) {
      return res.status(409).json({ error: "An account with that email already exists." });
    }

    const user = {
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      createdAt: new Date()
    };

    try {
      const result = await users.insertOne(user);
      user._id = result.insertedId;
    } catch (error) {
      if (error.code === 11000) {
        return res.status(409).json({ error: "An account with that email already exists." });
      }
      throw error;
    }

    startUserSession(req, res, user, 201);
  })
);

app.post(
  "/api/auth/signin",
  asyncRoute(async (req, res) => {
    const email = typeof req.body.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body.password === "string" ? req.body.password : "";
    const user = await users.findOne({ email });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: "Email or password is incorrect." });
    }

    startUserSession(req, res, user);
  })
);

app.get(
  "/api/auth/me",
  asyncRoute(async (req, res) => {
    if (!req.session.userId || !/^[a-f\d]{24}$/i.test(req.session.userId)) {
      return res.status(401).json({ error: "Please sign in to continue." });
    }
    const user = await users.findOne({ _id: new ObjectId(req.session.userId) });
    if (!user) {
      return res.status(401).json({ error: "Please sign in to continue." });
    }
    res.json({ user: safeUser(user) });
  })
);

app.post("/api/auth/signout", (req, res, next) => {
  req.session.destroy((error) => {
    if (error) return next(error);
    res.clearCookie("daybook.sid", { httpOnly: true, sameSite: "strict" });
    res.status(204).end();
  });
});

app.get(
  "/api/tasks",
  requireAuth,
  asyncRoute(async (req, res) => {
    const day = req.query.day;
    if (!allowedDay(day)) {
      return res.status(400).json({ error: "Choose a date within the past 30 days." });
    }
    const dayTasks = await tasks
      .find({ userId: new ObjectId(req.session.userId), day })
      .sort({ createdAt: 1 })
      .toArray();
    res.json({
      tasks: dayTasks.map((task) => ({
        id: task._id.toString(),
        title: task.title,
        completed: task.completed,
        createdAt: task.createdAt
      }))
    });
  })
);

app.post(
  "/api/tasks",
  requireAuth,
  asyncRoute(async (req, res) => {
    const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
    const day = req.body.day;
    if (!title || title.length > 200) {
      return res.status(400).json({ error: "Task must be between 1 and 200 characters." });
    }
    if (!allowedDay(day)) {
      return res.status(400).json({ error: "Choose a date within the past 30 days." });
    }

    const createdAt = new Date();
    const task = {
      userId: new ObjectId(req.session.userId),
      day,
      title,
      completed: false,
      createdAt,
      expiresAt: new Date(Date.parse(`${day}T00:00:00.000Z`) + 30 * DAY_MS)
    };
    const result = await tasks.insertOne(task);
    res.status(201).json({
      task: {
        id: result.insertedId.toString(),
        title: task.title,
        completed: task.completed,
        createdAt: task.createdAt
      }
    });
  })
);

app.patch(
  "/api/tasks/:id",
  requireAuth,
  asyncRoute(async (req, res) => {
    const id = req.params.id;
    if (!/^[a-f\d]{24}$/i.test(id) || typeof req.body.completed !== "boolean") {
      return res.status(400).json({ error: "Invalid task update." });
    }
    const result = await tasks.updateOne(
      { _id: new ObjectId(id), userId: new ObjectId(req.session.userId) },
      { $set: { completed: req.body.completed } }
    );
    if (!result.matchedCount) {
      return res.status(404).json({ error: "Task not found." });
    }
    res.json({ ok: true });
  })
);

app.delete(
  "/api/tasks/:id",
  requireAuth,
  asyncRoute(async (req, res) => {
    const id = req.params.id;
    if (!/^[a-f\d]{24}$/i.test(id)) {
      return res.status(400).json({ error: "Invalid task." });
    }
    const result = await tasks.deleteOne({
      _id: new ObjectId(id),
      userId: new ObjectId(req.session.userId)
    });
    if (!result.deletedCount) {
      return res.status(404).json({ error: "Task not found." });
    }
    res.status(204).end();
  })
);

app.use(express.static(path.join(__dirname, "public")));

app.use((error, req, res, next) => {
  console.error(error);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: "Something went wrong. Please try again." });
});

async function start() {
  await mongoClient.connect();
  const database = mongoClient.db(databaseName);
  users = database.collection("users");
  tasks = database.collection("tasks");
  await Promise.all([
    users.createIndex({ email: 1 }, { unique: true }),
    tasks.createIndex({ userId: 1, day: 1, createdAt: 1 }),
    tasks.createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
  ]);
  app.listen(port, "0.0.0.0", () => {
    console.log(`Daybook is running at http://localhost:${port}`);
  });
}

start().catch(async (error) => {
  console.error("Could not start Daybook:", error);
  await mongoClient.close();
  process.exitCode = 1;
});

async function shutDown() {
  await mongoClient.close();
  process.exit(0);
}

process.once("SIGINT", shutDown);
process.once("SIGTERM", shutDown);
