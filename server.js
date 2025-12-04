const express = require('express');
const fs = require('fs');
const path = require('path');
const bodyParser = require('body-parser');
const bcrypt = require('bcrypt');
const session = require('express-session');
const { v4: uuidv4 } = require('uuid');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, 'public')));
app.use(require('cookie-parser')());

app.use(session({
  secret: 'replace-this-with-secure-secret',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 24 * 60 * 60 * 1000 }
}));

const DATA_DIR = path.join(__dirname, 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');
const TASKS_FILE = path.join(DATA_DIR, 'tasks.json');

function ensureDataDir(){
  if(!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
  if(!fs.existsSync(USERS_FILE)) fs.writeFileSync(USERS_FILE, JSON.stringify([],null,2));
  if(!fs.existsSync(PROJECTS_FILE)) fs.writeFileSync(PROJECTS_FILE, JSON.stringify([] ,null,2));
  if(!fs.existsSync(TASKS_FILE)) fs.writeFileSync(TASKS_FILE, JSON.stringify([] ,null,2));
}

ensureDataDir();

// Simple helpers to read/write JSON files synchronously to keep things straightforward
function readJSON(file){
  try{
    const txt = fs.readFileSync(file, 'utf8');
    return JSON.parse(txt || '[]');
  }catch(e){
    console.error('Error reading', file, e);
    return [];
  }
}

function writeJSON(file, data){
  try{
    fs.writeFileSync(file, JSON.stringify(data, null, 2), 'utf8');
    return true;
  }catch(e){
    console.error('Error writing', file, e);
    return false;
  }
}

// Auth middleware
function requireAuth(req, res, next){
  if(req.session && req.session.userId){
    return next();
  }
  return res.status(401).json({ error: 'Unauthorized' });
}

// --- Auth routes ---
app.post('/api/register', async (req, res) => {
  const { username, password, displayName } = req.body || {};
  if(!username || !password) return res.status(400).json({ error: 'username and password required' });

  const users = readJSON(USERS_FILE);
  if(users.find(u => u.username === username)) return res.status(400).json({ error: 'username exists' });

  const hashed = await bcrypt.hash(password, 10);
  const user = { id: uuidv4(), username, displayName: displayName || username, passwordHash: hashed };
  users.push(user);
  writeJSON(USERS_FILE, users);
  req.session.userId = user.id;
  res.json({ ok: true, user: { id: user.id, username: user.username, displayName: user.displayName } });
});

app.post('/api/login', async (req, res) => {
  const { username, password } = req.body || {};
  if(!username || !password) return res.status(400).json({ error: 'username and password required' });
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.username === username);
  if(!user) return res.status(400).json({ error: 'invalid credentials' });
  const ok = await bcrypt.compare(password, user.passwordHash);
  if(!ok) return res.status(400).json({ error: 'invalid credentials' });
  req.session.userId = user.id;
  res.json({ ok: true, user: { id: user.id, username: user.username, displayName: user.displayName } });
});

app.post('/api/logout', (req, res) => {
  req.session.destroy(err => {
    res.json({ ok: true });
  });
});

app.get('/api/me', (req, res) => {
  if(!req.session || !req.session.userId) return res.json({ user: null });
  const users = readJSON(USERS_FILE);
  const user = users.find(u => u.id === req.session.userId);
  if(!user) return res.json({ user: null });
  res.json({ user: { id: user.id, username: user.username, displayName: user.displayName } });
});

// --- Users ---
app.get('/api/users', requireAuth, (req, res) => {
  const users = readJSON(USERS_FILE).map(u => ({ id: u.id, username: u.username, displayName: u.displayName }));
  res.json(users);
});

// --- Projects ---
app.get('/api/projects', requireAuth, (req, res) => {
  const projects = readJSON(PROJECTS_FILE);
  res.json(projects);
});

app.post('/api/projects', requireAuth, (req, res) => {
  const { name, description, members } = req.body || {};
  if(!name) return res.status(400).json({ error: 'name required' });
  const projects = readJSON(PROJECTS_FILE);
  const project = { id: uuidv4(), name, description: description||'', members: members||[], tasks: [] };
  projects.push(project);
  writeJSON(PROJECTS_FILE, projects);
  res.json(project);
});

app.put('/api/projects/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  const projects = readJSON(PROJECTS_FILE);
  const idx = projects.findIndex(p => p.id === id);
  if(idx === -1) return res.status(404).json({ error: 'not found' });
  const updated = Object.assign(projects[idx], req.body);
  projects[idx] = updated;
  writeJSON(PROJECTS_FILE, projects);
  res.json(updated);
});

app.delete('/api/projects/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  let projects = readJSON(PROJECTS_FILE);
  projects = projects.filter(p => p.id !== id);
  writeJSON(PROJECTS_FILE, projects);
  res.json({ ok: true });
});

// --- Tasks ---
app.get('/api/tasks', requireAuth, (req, res) => {
  const tasks = readJSON(TASKS_FILE);
  res.json(tasks);
});

app.post('/api/tasks', requireAuth, (req, res) => {
  const { title, description, assigneeId, projectId } = req.body || {};
  if(!title) return res.status(400).json({ error: 'title required' });
  const tasks = readJSON(TASKS_FILE);
  const task = { id: uuidv4(), title, description: description||'', assigneeId: assigneeId||null, projectId: projectId||null, done: false, gitLink: null, createdAt: new Date().toISOString() };
  tasks.push(task);
  writeJSON(TASKS_FILE, tasks);

  // Also add to project.tasks if projectId provided
  if(projectId){
    const projects = readJSON(PROJECTS_FILE);
    const p = projects.find(x => x.id === projectId);
    if(p){
      p.tasks = p.tasks || [];
      p.tasks.push(task.id);
      writeJSON(PROJECTS_FILE, projects);
    }
  }

  res.json(task);
});

app.put('/api/tasks/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  const tasks = readJSON(TASKS_FILE);
  const idx = tasks.findIndex(t => t.id === id);
  if(idx === -1) return res.status(404).json({ error: 'not found' });
  const allowed = ['title','description','assigneeId','done','gitLink','projectId'];
  for(const k of allowed){
    if(req.body.hasOwnProperty(k)) tasks[idx][k] = req.body[k];
  }
  // if marking done true and gitLink provided ensure saved
  writeJSON(TASKS_FILE, tasks);
  res.json(tasks[idx]);
});

app.delete('/api/tasks/:id', requireAuth, (req, res) => {
  const id = req.params.id;
  let tasks = readJSON(TASKS_FILE);
  tasks = tasks.filter(t => t.id !== id);
  writeJSON(TASKS_FILE, tasks);
  // Also remove from projects
  const projects = readJSON(PROJECTS_FILE);
  for(const p of projects){
    if(p.tasks){
      p.tasks = p.tasks.filter(tid => tid !== id);
    }
  }
  writeJSON(PROJECTS_FILE, projects);
  res.json({ ok: true });
});

// Fallback to index.html for SPA
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Planner app listening on http://localhost:${PORT}`);
});
