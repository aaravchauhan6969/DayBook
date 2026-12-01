const authView = document.querySelector("#auth-view");
const appView = document.querySelector("#app-view");
const authForm = document.querySelector("#auth-form");
const authError = document.querySelector("#auth-error");
const authSwitch = document.querySelector("#auth-switch");
const nameField = document.querySelector("#name-field");
const authName = document.querySelector("#auth-name");
const authEmail = document.querySelector("#auth-email");
const authPassword = document.querySelector("#auth-password");
const authTitle = document.querySelector("#auth-title");
const authSubtitle = document.querySelector("#auth-subtitle");
const authEyebrow = document.querySelector("#auth-eyebrow");
const authSwitchLabel = document.querySelector("#auth-switch-label");
const authSubmit = document.querySelector("#auth-submit");
const taskForm = document.querySelector("#task-form");
const taskInput = document.querySelector("#task-input");
const taskList = document.querySelector("#task-list");
const taskError = document.querySelector("#task-error");
const emptyState = document.querySelector("#empty-state");
const dateStrip = document.querySelector("#date-strip");
const datePicker = document.querySelector("#date-picker");

let isSignup = false;
let currentUser = null;
let selectedDay = todayString();
let tasks = [];
let loadingTasks = false;
let taskLoadId = 0;

function todayString() {
  return new Date().toISOString().slice(0, 10);
}

function dayString(date) {
  return date.toISOString().slice(0, 10);
}

function dateFromDay(day) {
  return new Date(`${day}T12:00:00.000Z`);
}

function formatLongDate(day) {
  return new Intl.DateTimeFormat(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC"
  }).format(dateFromDay(day));
}

function formatTopDate(day) {
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(dateFromDay(day));
}

function oldestAllowedDay() {
  const oldest = new Date(`${todayString()}T00:00:00.000Z`);
  oldest.setUTCDate(oldest.getUTCDate() - 29);
  return dayString(oldest);
}

async function request(url, options = {}) {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: {
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers
    }
  });
  if (response.status === 204) return null;
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    const error = new Error(body.error || "Something went wrong. Please try again.");
    error.status = response.status;
    throw error;
  }
  return body;
}

function showAuth() {
  currentUser = null;
  taskLoadId += 1;
  loadingTasks = false;
  tasks = [];
  taskList.replaceChildren();
  taskError.textContent = "";
  appView.classList.add("hidden");
  authView.classList.remove("hidden");
}

function initials(name) {
  return name.trim().charAt(0).toUpperCase() || "D";
}

function showApp(user) {
  currentUser = user;
  authView.classList.add("hidden");
  appView.classList.remove("hidden");
  document.querySelector("#user-name").textContent = user.name;
  document.querySelector("#user-avatar").textContent = initials(user.name);
  document.querySelector("#topbar-avatar").textContent = initials(user.name);
  document.querySelector("#topbar-date").textContent = formatTopDate(todayString());
  document.querySelector("#welcome-heading").textContent = `${user.name.split(/\s+/)[0]}, let’s begin.`;
  selectedDay = todayString();
  datePicker.min = oldestAllowedDay();
  datePicker.max = todayString();
  renderDates();
  loadTasks();
}

function setAuthMode(signup) {
  isSignup = signup;
  nameField.classList.toggle("hidden", !signup);
  authName.required = signup;
  authPassword.autocomplete = signup ? "new-password" : "current-password";
  authTitle.textContent = signup ? "Let’s get started." : "Good to see you.";
  authSubtitle.textContent = signup
    ? "Create your account and make today yours."
    : "Sign in and pick up where you left off.";
  authEyebrow.textContent = signup ? "YOUR OWN LITTLE SPACE" : "WELCOME BACK";
  authSwitchLabel.textContent = signup ? "Already have an account?" : "New to Daybook?";
  authSwitch.textContent = signup ? "Sign in" : "Create an account";
  authSubmit.innerHTML = signup
    ? 'Create account <span aria-hidden="true">→</span>'
    : 'Sign in <span aria-hidden="true">→</span>';
  authError.textContent = "";
}

authSwitch.addEventListener("click", () => {
  setAuthMode(!isSignup);
});

authForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  authError.textContent = "";
  authSubmit.disabled = true;
  authSubmit.textContent = isSignup ? "Creating your account…" : "Signing in…";

  const payload = {
    email: authEmail.value.trim(),
    password: authPassword.value
  };
  if (isSignup) payload.name = authName.value.trim();

  try {
    const result = await request(`/api/auth/${isSignup ? "signup" : "signin"}`, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    authForm.reset();
    showApp(result.user);
  } catch (error) {
    authError.textContent = error.message;
  } finally {
    authSubmit.disabled = false;
    authSubmit.innerHTML = isSignup
      ? 'Create account <span aria-hidden="true">→</span>'
      : 'Sign in <span aria-hidden="true">→</span>';
  }
});

document.querySelector("#signout-button").addEventListener("click", async () => {
  try {
    await request("/api/auth/signout", { method: "POST" });
    showAuth();
  } catch (error) {
    window.alert(error.message);
  }
});

document.querySelector("#today-link").addEventListener("click", () => {
  selectDay(todayString());
});

function renderDates() {
  const selected = dateFromDay(selectedDay);
  const mondayOffset = (selected.getUTCDay() + 6) % 7;
  const weekStart = new Date(selected);
  weekStart.setUTCDate(weekStart.getUTCDate() - mondayOffset);
  const oldest = oldestAllowedDay();
  const today = todayString();
  dateStrip.replaceChildren();

  for (let index = 0; index < 7; index += 1) {
    const date = new Date(weekStart);
    date.setUTCDate(weekStart.getUTCDate() + index);
    const day = dayString(date);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "date-button";
    button.setAttribute("aria-label", formatLongDate(day));
    button.setAttribute("aria-pressed", String(day === selectedDay));
    if (day === selectedDay) button.classList.add("selected");
    if (day === today) button.classList.add("today");
    if (day < oldest || day > today) button.disabled = true;

    const weekday = document.createElement("span");
    weekday.className = "date-weekday";
    weekday.textContent = new Intl.DateTimeFormat(undefined, {
      weekday: "short",
      timeZone: "UTC"
    }).format(date);
    const number = document.createElement("span");
    number.className = "date-number";
    number.textContent = String(date.getUTCDate());
    button.append(weekday, number);
    button.addEventListener("click", () => selectDay(day));
    dateStrip.append(button);
  }

  datePicker.value = selectedDay;
  datePicker.min = oldest;
  datePicker.max = today;
  const isToday = selectedDay === today;
  document.querySelector("#selected-date-label").textContent = isToday
    ? "TODAY"
    : new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", timeZone: "UTC" })
        .format(dateFromDay(selectedDay))
        .toUpperCase();
  document.querySelector("#tasks-eyebrow").textContent = isToday ? "TODAY’S FOCUS" : "A LOOK BACK";
  document.querySelector("#tasks-title").textContent = isToday ? "Your to-dos" : "Tasks from this day";
  document.querySelector("#welcome-heading").textContent = isToday
    ? `${currentUser.name.split(/\s+/)[0]}, let’s begin.`
    : formatLongDate(selectedDay);
  document.querySelector("#welcome-subtitle").textContent = isToday
    ? "A little progress is still progress."
    : "Here’s what you had planned for this day.";
  taskInput.disabled = !isToday;
  taskForm.querySelector("button").disabled = !isToday;
  taskInput.placeholder = isToday
    ? "What would you like to get done?"
    : "Past days are here for you to look back on.";
}

function selectDay(day) {
  if (day < oldestAllowedDay() || day > todayString()) return;
  selectedDay = day;
  renderDates();
  loadTasks();
}

datePicker.addEventListener("change", () => {
  if (datePicker.value) selectDay(datePicker.value);
});

async function loadTasks() {
  const loadId = ++taskLoadId;
  taskError.textContent = "";
  loadingTasks = true;
  renderTasks();
  try {
    const result = await request(`/api/tasks?day=${encodeURIComponent(selectedDay)}`);
    if (loadId !== taskLoadId) return;
    tasks = result.tasks;
  } catch (error) {
    if (loadId !== taskLoadId) return;
    if (error.status === 401) {
      showAuth();
      authError.textContent = "Your session expired. Please sign in again.";
      return;
    }
    taskError.textContent = error.message;
    tasks = [];
  } finally {
    if (loadId !== taskLoadId) return;
    loadingTasks = false;
    renderTasks();
  }
}

function renderTasks() {
  taskList.replaceChildren();
  const completeCount = tasks.filter((task) => task.completed).length;
  document.querySelector("#task-count").textContent = tasks.length
    ? `${completeCount}/${tasks.length} done`
    : "0 tasks";
  emptyState.classList.toggle("hidden", loadingTasks || tasks.length > 0);

  if (loadingTasks) {
    const loading = document.createElement("p");
    loading.className = "welcome-subtitle";
    loading.textContent = "Loading your day…";
    taskList.append(loading);
    return;
  }

  for (const task of tasks) {
    const row = document.createElement("div");
    row.className = `task-item${task.completed ? " completed" : ""}`;
    const checkbox = document.createElement("button");
    checkbox.type = "button";
    checkbox.className = "task-check";
    checkbox.setAttribute("aria-label", task.completed ? "Mark task as not done" : "Mark task as done");
    checkbox.setAttribute("aria-pressed", String(task.completed));
    checkbox.textContent = task.completed ? "✓" : "";
    checkbox.addEventListener("click", () => toggleTask(task));

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "icon-button task-delete";
    remove.setAttribute("aria-label", `Delete ${task.title}`);
    remove.textContent = "×";
    remove.addEventListener("click", () => deleteTask(task));

    row.append(checkbox, title, remove);
    taskList.append(row);
  }
}

taskForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = taskInput.value.trim();
  taskError.textContent = "";
  if (!title) {
    taskError.textContent = "Write a task first.";
    taskInput.focus();
    return;
  }
  const addButton = taskForm.querySelector("button");
  addButton.disabled = true;
  try {
    const result = await request("/api/tasks", {
      method: "POST",
      body: JSON.stringify({ title, day: selectedDay })
    });
    tasks.push(result.task);
    taskInput.value = "";
    renderTasks();
    taskInput.focus();
  } catch (error) {
    taskError.textContent = error.message;
  } finally {
    addButton.disabled = selectedDay !== todayString();
  }
});

async function toggleTask(task) {
  taskError.textContent = "";
  const completed = !task.completed;
  task.completed = completed;
  renderTasks();
  try {
    await request(`/api/tasks/${encodeURIComponent(task.id)}`, {
      method: "PATCH",
      body: JSON.stringify({ completed })
    });
  } catch (error) {
    task.completed = !completed;
    renderTasks();
    taskError.textContent = error.message;
  }
}

async function deleteTask(task) {
  taskError.textContent = "";
  try {
    await request(`/api/tasks/${encodeURIComponent(task.id)}`, { method: "DELETE" });
    tasks = tasks.filter((item) => item.id !== task.id);
    renderTasks();
  } catch (error) {
    taskError.textContent = error.message;
  }
}

async function initialize() {
  try {
    const result = await request("/api/auth/me");
    showApp(result.user);
  } catch (error) {
    if (error.status === 401) {
      showAuth();
    } else {
      showAuth();
      authError.textContent = error.message;
    }
  }
}

initialize();
