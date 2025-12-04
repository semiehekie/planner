const api = {
  get: (p) => fetch('/api' + p, { credentials: 'same-origin' }).then(r => r.json()),
  post: (p, body) => fetch('/api' + p, { method: 'POST', headers: {'Content-Type':'application/json'}, credentials: 'same-origin', body: JSON.stringify(body)}).then(r => r.json()),
  put: (p, body) => fetch('/api' + p, { method: 'PUT', headers: {'Content-Type':'application/json'}, credentials: 'same-origin', body: JSON.stringify(body)}).then(r => r.json()),
  del: (p) => fetch('/api' + p, { method: 'DELETE', credentials: 'same-origin' }).then(r => r.json())
};

let state = { user: null, users: [], projects: [], tasks: [], selectedProject: null };

async function init(){
  const me = await api.get('/me');
  state.user = me.user;
  renderUserArea();
  if(state.user){
  document.getElementById('auth').style.display='none';
  document.getElementById('main-app').style.display='flex';
  await loadData();
  setupRouter();
  }
  attachAuthHandlers();
}

function renderUserArea(){
  const el = document.getElementById('userarea');
  if(state.user){
    el.innerHTML = `<span class="user-badge">${state.user.displayName}</span> <button id="btn-logout" class="glossy small">Log uit</button>`;
    document.getElementById('btn-logout').onclick = async ()=>{ await api.post('/logout',{}); location.reload(); };
  }else{
    el.innerHTML = '';
  }
}

function attachAuthHandlers(){
  document.getElementById('btn-login').onclick = async ()=>{
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    const res = await api.post('/login',{username,password});
    if(res.user) location.reload(); else alert(res.error || JSON.stringify(res));
  };
  document.getElementById('btn-register').onclick = async ()=>{
    const username = document.getElementById('reg-username').value;
    const displayName = document.getElementById('reg-display').value;
    const password = document.getElementById('reg-password').value;
    const res = await api.post('/register',{username,displayName,password});
    if(res.user) location.reload(); else alert(res.error || JSON.stringify(res));
  };
}

async function loadData(){
  state.users = await api.get('/users');
  state.projects = await api.get('/projects');
  state.tasks = await api.get('/tasks');
  renderUsersLists();
  renderProjectList();
}

function renderUsersLists(){
  const sel = document.getElementById('new-project-members');
  const assSel = document.getElementById('new-task-assignee');
  sel.innerHTML = '';
  assSel.innerHTML = '<option value="">-- niemand --</option>';
  for(const u of state.users){
    const o = document.createElement('option'); o.value = u.id; o.textContent = u.displayName || u.username; sel.appendChild(o);
    const o2 = document.createElement('option'); o2.value = u.id; o2.textContent = u.displayName || u.username; assSel.appendChild(o2);
  }
}

function renderProjectList(){
  const ul = document.getElementById('project-list'); ul.innerHTML = '';
  for(const p of state.projects){
  const li = document.createElement('li'); li.className='item';
  const a = document.createElement('a'); a.href = `#project/${p.id}`; a.textContent = p.name; a.style.cursor='pointer';
  li.appendChild(a);
  li.onclick = ()=>{ location.hash = `#project/${p.id}` };
    ul.appendChild(li);
  }
  document.getElementById('btn-new-project').onclick = createProject;
}

async function createProject(){
  const name = document.getElementById('new-project-name').value;
  const desc = document.getElementById('new-project-desc').value;
  const members = Array.from(document.getElementById('new-project-members').selectedOptions).map(o=>o.value);
  const res = await api.post('/projects',{name,description:desc,members});
  state.projects.push(res);
  renderProjectList();
}

function selectProject(id){
  state.selectedProject = state.projects.find(p=>p.id===id);
  if(!state.selectedProject) return renderProjectsView();
  renderProjectDetailView();
}

function renderProjectsView(){
  document.getElementById('view-projects').style.display='block';
  document.getElementById('view-project-detail').style.display='none';
  renderProjectList();
}

function renderProjectDetailView(){
  document.getElementById('view-projects').style.display='none';
  document.getElementById('view-project-detail').style.display='block';
  document.getElementById('project-title').textContent = state.selectedProject.name;
  const details = document.getElementById('project-details');
  details.innerHTML = `<p class="small">${state.selectedProject.description||''}</p><p class="small">Members: ${state.selectedProject.members.map(mid=>{ const u = state.users.find(x=>x.id===mid); return u?u.displayName:u?.username||mid }).join(', ')}</p>`;
  renderTasksForProject();
}

function renderTasksForProject(){
  const ul = document.getElementById('task-list'); ul.innerHTML = '';
  const tasks = state.tasks.filter(t => t.projectId === state.selectedProject.id);
  for(const t of tasks){
    const li = document.createElement('li'); li.className='item';
    const ass = state.users.find(u=>u.id===t.assigneeId);
    li.innerHTML = `<strong class="${t.done? 'task-done':''}">${t.title}</strong><div class="small">${t.description||''}</div><div class="small">Assignee: ${ass?ass.displayName: 'nobody'}</div>`;
    const btnDone = document.createElement('button'); btnDone.textContent = t.done? 'Undo' : 'Markeer afgerond'; btnDone.className='glossy small';
    btnDone.onclick = async ()=>{
      const updated = await api.put(`/tasks/${t.id}`,{ done: !t.done });
      const idx = state.tasks.findIndex(x=>x.id===t.id); state.tasks[idx]=updated; renderTasksForProject();
    };
    const btnLink = document.createElement('button'); btnLink.textContent = 'Voeg Git-link toe'; btnLink.className='small';
    btnLink.onclick = async ()=>{
      const link = prompt('Git repo link (bij afmaken)');
      if(link){ const updated = await api.put(`/tasks/${t.id}`,{ gitLink: link }); const idx = state.tasks.findIndex(x=>x.id===t.id); state.tasks[idx]=updated; renderTasksForProject(); }
    };
    const btnAssign = document.createElement('button'); btnAssign.textContent='Wijs toe'; btnAssign.className='small';
    btnAssign.onclick = async ()=>{
      const userId = prompt('Gebruiker ID (kies uit leden)');
      if(userId){ const updated = await api.put(`/tasks/${t.id}`,{ assigneeId: userId }); const idx = state.tasks.findIndex(x=>x.id===t.id); state.tasks[idx]=updated; renderTasksForProject(); }
    };
    const btnDel = document.createElement('button'); btnDel.textContent='Verwijder'; btnDel.className='small';
    btnDel.onclick = async ()=>{ if(confirm('Verwijder taak?')){ await api.del(`/tasks/${t.id}`); state.tasks = state.tasks.filter(x=>x.id!==t.id); renderTasksForProject(); }};
    li.appendChild(btnDone); li.appendChild(btnLink); li.appendChild(btnAssign); li.appendChild(btnDel);
    ul.appendChild(li);
  }
  document.getElementById('btn-new-task').onclick = createTask;
}

function setupRouter(){
  window.addEventListener('hashchange', handleRoute);
  document.getElementById('btn-back-projects').onclick = ()=>{ location.hash = '#projects' };
  handleRoute();
}

function handleRoute(){
  const hash = location.hash || '#projects';
  if(hash === '#projects'){
    renderProjectsView();
    return;
  }
  const m = hash.match(/^#project\/(.+)$/);
  if(m){
    const id = m[1];
    selectProject(id);
    return;
  }
  // default
  renderProjectsView();
}

async function createTask(){
  const title = document.getElementById('new-task-title').value;
  const desc = document.getElementById('new-task-desc').value;
  const assigneeId = document.getElementById('new-task-assignee').value || null;
  const projectId = state.selectedProject.id;
  const res = await api.post('/tasks',{ title, description: desc, assigneeId, projectId });
  state.tasks.push(res);
  if(res.projectId === projectId) renderTasksForProject();
}

window.addEventListener('DOMContentLoaded', init);
