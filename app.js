// app.js - Discussion Portal (vanilla JS)
// Save this file as app.js and include it in index.html

// Basic storage keys
const STORAGE_KEY = 'discussion_questions_v1';
const PROJECT_URL_KEY = 'discussion_project_url';

// DOM references
const questionsListEl = document.getElementById('questionsList');
const contentArea = document.getElementById('contentArea');
const newQuestionBtn = document.getElementById('newQuestionBtn');
const searchInput = document.getElementById('searchInput');
const projectUrlInput = document.getElementById('projectUrl');
const saveProjectBtn = document.getElementById('saveProjectUrl');
const projectUrlMsg = document.getElementById('projectUrlMsg');

// In-memory state
let questions = []; // array of {id, title, body, createdAt, responses: [{name,comment,createdAt}]}
let selectedQuestionId = null;

// ------------------ Storage helpers ------------------
function loadFromStorage(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    questions = raw ? JSON.parse(raw) : [];
  } catch(e){
    console.error('Failed to load questions', e);
    questions = [];
  }
  // load project url
  const url = localStorage.getItem(PROJECT_URL_KEY) || '';
  projectUrlInput.value = url;
}

function saveToStorage(){
  localStorage.setItem(STORAGE_KEY, JSON.stringify(questions));
}

// ------------------ Utilities ------------------
function uid(){
  return Date.now().toString(36) + Math.random().toString(36).slice(2,8);
}

function formatTime(ts){
  const d = new Date(ts);
  return d.toLocaleString();
}

// ------------------ Rendering ------------------
function renderQuestionsList(filter=''){
  questionsListEl.innerHTML = '';
  const filtered = questions
    .slice()
    .reverse() // show newest first
    .filter(q => {
      if(!filter) return true;
      const t = filter.toLowerCase();
      return q.title.toLowerCase().includes(t) || q.body.toLowerCase().includes(t);
    });

  if(filtered.length === 0){
    const empty = document.createElement('div');
    empty.className = 'muted small';
    empty.style.padding = '18px';
    empty.textContent = 'No questions yet — use "New Question form" to add one.';
    questionsListEl.appendChild(empty);
    return;
  }

  filtered.forEach(q => {
    const el = document.createElement('div');
    el.className = 'qitem';
    el.dataset.id = q.id;
    el.innerHTML = `
      <div class="qtitle">${escapeHtml(q.title)}</div>
      <div class="qmeta">${escapeHtml(trimText(q.body, 120))}</div>
      <div class="qmeta small">${formatTime(q.createdAt)} • ${q.responses.length} answer(s)</div>
    `;
    el.addEventListener('click', () => {
      selectedQuestionId = q.id;
      renderQuestionDetail(q.id);
      highlightSelected(q.id);
    });
    questionsListEl.appendChild(el);
  });

  // highlight if there's currently selected
  highlightSelected(selectedQuestionId);
}

function highlightSelected(id){
  const items = questionsListEl.querySelectorAll('.qitem');
  items.forEach(it => {
    if(it.dataset.id === id) it.style.borderColor = '#cfe9ff';
    else it.style.borderColor = '#eee';
  });
}

function renderDefaultAskForm(scrollIntoView=true){
  selectedQuestionId = null;
  highlightSelected(null);
  contentArea.innerHTML = `
    <div class="card">
      <h2>Welcome to Discussion Portal !</h2>
      <p class="small">Enter a subject and question to get started</p>

      <form id="askForm">
        <div class="form-row">
          <label for="qTitle">Title *</label>
          <input id="qTitle" name="title" type="text" required placeholder="Subject" />
        </div>

        <div class="form-row">
          <label for="qBody">Question *</label>
          <textarea id="qBody" name="body" required placeholder="Question"></textarea>
        </div>

        <div class="actions">
          <button type="submit" class="btn primary">Submit</button>
          <button type="button" id="clearAsk" class="btn ghost">Clear</button>
        </div>
      </form>
    </div>
  `;

  const askForm = document.getElementById('askForm');
  askForm.addEventListener('submit', onAskSubmit);
  document.getElementById('clearAsk').addEventListener('click', () => {
    askForm.reset();
  });

  if(scrollIntoView) contentArea.scrollIntoView({behavior:'smooth'});
}

function renderQuestionDetail(id){
  const q = questions.find(x => x.id === id);
  if(!q) {
    renderDefaultAskForm();
    return;
  }

  contentArea.innerHTML = `
    <div class="card">
      <div class="question-header">
        <div style="flex:1">
          <h3 class="question-title">${escapeHtml(q.title)}</h3>
          <div class="small">Posted: ${formatTime(q.createdAt)} — ${q.responses.length} answer(s)</div>
          <p class="question-body">${escapeHtml(q.body)}</p>
        </div>
        <div style="min-width:120px;text-align:right">
          <button id="resolveBtn" class="btn danger">Resolve</button>
        </div>
      </div>

      <div class="responses card" style="margin-top:18px;">
        <h4>Previous Answers</h4>
        <div id="responsesContainer">
          <!-- responses will go here -->
        </div>
      </div>

      <div class="card">
        <h4>Post a Response</h4>
        <form id="responseForm">
          <div class="form-row">
            <label for="resName">Name *</label>
            <input id="resName" type="text" required placeholder="Your name" />
          </div>
          <div class="form-row">
            <label for="resComment">Comment *</label>
            <textarea id="resComment" required placeholder="Write your response"></textarea>
          </div>
          <div class="actions">
            <button type="submit" class="btn primary">Submit Response</button>
            <button type="button" id="clearResponse" class="btn ghost">Clear</button>
          </div>
        </form>
      </div>
    </div>
  `;

  // attach events
  document.getElementById('resolveBtn').addEventListener('click', () => {
    if(!confirm('Mark this question as resolved and remove it from the list?')) return;
    resolveQuestion(id);
  });

  const responsesContainer = document.getElementById('responsesContainer');
  if(q.responses.length === 0){
    responsesContainer.innerHTML = '<div class="small muted">No responses yet.</div>';
  } else {
    responsesContainer.innerHTML = '';
    q.responses
      .slice()
      .reverse()
      .forEach(r => {
        const div = document.createElement('div');
        div.className = 'response-item';
        div.innerHTML = `
          <div class="response-meta"><strong>${escapeHtml(r.name)}</strong> • ${formatTime(r.createdAt)}</div>
          <div>${escapeHtml(r.comment)}</div>
        `;
        responsesContainer.appendChild(div);
      });
  }

  const responseForm = document.getElementById('responseForm');
  responseForm.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const name = document.getElementById('resName').value.trim();
    const comment = document.getElementById('resComment').value.trim();
    if(!name || !comment){
      alert('Name and Comment are required.');
      return;
    }
    addResponseToQuestion(id, {name, comment});
    responseForm.reset();
    renderQuestionDetail(id); // re-render to show latest responses
    renderQuestionsList(searchInput.value);
  });

  document.getElementById('clearResponse').addEventListener('click', () => {
    responseForm.reset();
  });

  contentArea.scrollIntoView({behavior:'smooth'});
}

// ------------------ Actions ------------------
function onAskSubmit(ev){
  ev.preventDefault();
  const title = document.getElementById('qTitle').value.trim();
  const body = document.getElementById('qBody').value.trim();
  if(!title || !body){
    alert('Title and Question are required.');
    return;
  }

  const q = {
    id: uid(),
    title,
    body,
    createdAt: Date.now(),
    responses: []
  };
  questions.push(q);
  saveToStorage();
  renderQuestionsList(searchInput.value);
  ev.target.reset();

  // After adding, we show success and optionally select the newly added question:
  // If you prefer to auto-open it, uncomment:
  // selectedQuestionId = q.id; renderQuestionDetail(q.id);
}

function addResponseToQuestion(qid, {name, comment}){
  const q = questions.find(x => x.id === qid);
  if(!q) return;
  q.responses.push({
    name,
    comment,
    createdAt: Date.now()
  });
  saveToStorage();
}

function resolveQuestion(qid){
  const idx = questions.findIndex(x => x.id === qid);
  if(idx === -1) return;
  questions.splice(idx,1);
  saveToStorage();
  selectedQuestionId = null;
  renderDefaultAskForm();
  renderQuestionsList(searchInput.value);
}

// ------------------ Helpers ------------------
function escapeHtml(text){
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(text));
  return div.innerHTML;
}
function trimText(s, len=120){
  return s.length > len ? s.slice(0,len-1) + '…' : s;
}

// ------------------ Events ------------------
newQuestionBtn.addEventListener('click', () => {
  renderDefaultAskForm();
  selectedQuestionId = null;
  highlightSelected(null);
});

searchInput.addEventListener('input', (e) => {
  renderQuestionsList(e.target.value);
});

// project url save
saveProjectBtn.addEventListener('click', () => {
  const url = projectUrlInput.value.trim();
  if(url && !isValidUrl(url)){
    projectUrlMsg.textContent = 'Please enter a valid URL (starting with http/https).';
    projectUrlMsg.style.color = 'var(--danger)';
    return;
  }
  localStorage.setItem(PROJECT_URL_KEY, url);
  projectUrlMsg.textContent = 'Project URL saved!';
  projectUrlMsg.style.color = 'green';
  setTimeout(()=> projectUrlMsg.textContent = '', 2500);
});

// simple url validation
function isValidUrl(s){
  try{
    const u = new URL(s);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch(e){
    return false;
  }
}

// ------------------ Init ------------------
function init(){
  loadFromStorage();
  renderQuestionsList();
  renderDefaultAskForm(false);
}

init();
