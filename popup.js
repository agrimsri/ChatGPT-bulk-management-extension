// popup.js

let allChats = [];
let filtered = [];
let selected = new Set();

const btnLoad = document.getElementById('btnLoad');
const btnDelete = document.getElementById('btnDelete');
const chatList = document.getElementById('chatList');
const emptyState = document.getElementById('emptyState');
const statusBar = document.getElementById('statusBar');
const countLabel = document.getElementById('countLabel');
const selectAll = document.getElementById('selectAll');
const searchInput = document.getElementById('searchInput');
const progressWrap = document.getElementById('progressWrap');
const progressFill = document.getElementById('progressFill');
const progressText = document.getElementById('progressText');
const progressCount = document.getElementById('progressCount');
const toast = document.getElementById('toast');

// ─── Utilities ────────────────────────────────────────────────────────────────

function showToast(msg, type = 'info', duration = 2800) {
  toast.textContent = msg;
  toast.className = `toast show ${type}`;
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => { toast.className = 'toast'; }, duration);
}

function formatDate(ts) {
  const d = new Date(ts * 1000);
  const now = new Date();
  const diff = (now - d) / 1000;
  if (diff < 86400) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } else if (diff < 604800) {
    return d.toLocaleDateString([], { weekday: 'short' });
  } else {
    return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
  }
}

function updateDeleteButton() {
  btnDelete.disabled = selected.size === 0;
  btnDelete.textContent = selected.size > 0
    ? `🗑 Delete ${selected.size} chat${selected.size > 1 ? 's' : ''}`
    : '🗑 Delete Selected';
}

function updateCountLabel() {
  countLabel.innerHTML = `<strong>${filtered.length}</strong> of ${allChats.length} chats`;
}

// ─── Render ───────────────────────────────────────────────────────────────────

function renderList() {
  chatList.innerHTML = '';
  if (filtered.length === 0) {
    chatList.style.display = 'none';
    emptyState.style.display = 'flex';
    emptyState.querySelector('.icon').textContent = allChats.length ? '🔍' : '💬';
    emptyState.querySelector('p').innerHTML = allChats.length
      ? 'No chats match your filter.'
      : 'Click <strong>Load Chats</strong> to fetch your<br/>ChatGPT conversations.';
    statusBar.style.display = allChats.length ? 'flex' : 'none';
    updateCountLabel();
    return;
  }

  chatList.style.display = 'block';
  emptyState.style.display = 'none';
  statusBar.style.display = 'flex';
  updateCountLabel();

  filtered.forEach(chat => {
    const item = document.createElement('div');
    item.className = `chat-item${selected.has(chat.id) ? ' selected' : ''}`;
    item.dataset.id = chat.id;

    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = selected.has(chat.id);
    cb.addEventListener('change', e => {
      e.stopPropagation();
      toggleSelect(chat.id, item, cb);
    });

    const title = document.createElement('span');
    title.className = 'title';
    title.textContent = chat.title || 'Untitled';

    const date = document.createElement('span');
    date.className = 'date';
    date.textContent = formatDate(chat.update_time);

    item.append(cb, title, date);
    item.addEventListener('click', () => toggleSelect(chat.id, item, cb));
    chatList.appendChild(item);
  });

  // Sync select-all
  selectAll.checked = filtered.length > 0 && filtered.every(c => selected.has(c.id));
  selectAll.indeterminate = !selectAll.checked && filtered.some(c => selected.has(c.id));
}

function toggleSelect(id, item, cb) {
  if (selected.has(id)) {
    selected.delete(id);
    item.classList.remove('selected');
    cb.checked = false;
  } else {
    selected.add(id);
    item.classList.add('selected');
    cb.checked = true;
  }
  selectAll.checked = filtered.every(c => selected.has(c.id));
  selectAll.indeterminate = !selectAll.checked && filtered.some(c => selected.has(c.id));
  updateDeleteButton();
}

// ─── Load Chats ───────────────────────────────────────────────────────────────

btnLoad.addEventListener('click', async () => {
  btnLoad.textContent = '⟳ Loading…';
  btnLoad.disabled = true;

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

    if (!tab.url.includes('chatgpt.com')) {
      showToast('Please open ChatGPT first!', 'error');
      return;
    }

    const results = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: fetchAllConversations,
    });

    const data = results[0].result;
    if (data.error) {
      showToast('Error: ' + data.error, 'error');
      return;
    }

    allChats = data.chats;
    selected.clear();
    applyFilter();

    if (allChats.length === 0) {
      showToast('0 conversations found. Try refreshing ChatGPT and reloading.', 'error', 4000);
    } else {
      showToast(`Loaded ${allChats.length} conversations`, 'success');
    }
  } catch (err) {
    showToast('Failed to load. Make sure ChatGPT is open.', 'error');
    console.error(err);
  } finally {
    btnLoad.textContent = '⟳ Load Chats';
    btnLoad.disabled = false;
    updateDeleteButton();
  }
});

// ─── Filter ───────────────────────────────────────────────────────────────────

searchInput.addEventListener('input', applyFilter);

function applyFilter() {
  const q = searchInput.value.toLowerCase().trim();
  filtered = q ? allChats.filter(c => (c.title || '').toLowerCase().includes(q)) : [...allChats];
  renderList();
}

// ─── Select All ───────────────────────────────────────────────────────────────

selectAll.addEventListener('change', () => {
  if (selectAll.checked) {
    filtered.forEach(c => selected.add(c.id));
  } else {
    filtered.forEach(c => selected.delete(c.id));
  }
  renderList();
  updateDeleteButton();
});

// ─── Delete ───────────────────────────────────────────────────────────────────

btnDelete.addEventListener('click', async () => {
  if (selected.size === 0) return;

  const confirmed = confirm(
    `Delete ${selected.size} conversation${selected.size > 1 ? 's' : ''}?\n\nThis cannot be undone.`
  );
  if (!confirmed) return;

  const ids = [...selected];
  const total = ids.length;

  btnDelete.disabled = true;
  btnLoad.disabled = true;
  progressWrap.classList.add('visible');

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  let done = 0;
  let failed = 0;

  for (const id of ids) {
    progressText.textContent = 'Deleting…';
    progressCount.textContent = `${done} / ${total}`;
    progressFill.style.width = `${(done / total) * 100}%`;

    try {
      const result = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: deleteConversation,
        args: [id],
      });

      if (result[0].result?.success) {
        selected.delete(id);
        allChats = allChats.filter(c => c.id !== id);
        done++;
      } else {
        failed++;
      }
    } catch {
      failed++;
    }

    // Small delay to avoid rate-limiting
    await new Promise(r => setTimeout(r, 350));
  }

  progressFill.style.width = '100%';
  progressText.textContent = 'Done!';
  progressCount.textContent = `${done} / ${total}`;

  applyFilter();
  updateDeleteButton();

  setTimeout(() => {
    progressWrap.classList.remove('visible');
    progressFill.style.width = '0%';
  }, 2000);

  const msg = failed === 0
    ? `✓ Deleted ${done} conversation${done > 1 ? 's' : ''}`
    : `Deleted ${done}, failed ${failed}`;
  showToast(msg, failed ? 'error' : 'success');

  btnLoad.disabled = false;
  btnDelete.disabled = false;
});

// ─── Injected Functions (run in page context) ─────────────────────────────────
// IMPORTANT: Each function must be 100% self-contained — chrome.scripting.executeScript
// injects functions in isolation; they cannot reference anything defined outside themselves.

async function fetchAllConversations() {
  // ── get auth token (inline) ──
  async function getToken() {
    try {
      const r = await fetch('https://chatgpt.com/api/auth/session', { credentials: 'include' });
      if (r.ok) { const d = await r.json(); if (d?.accessToken) return d.accessToken; }
    } catch (_) {}
    try {
      const el = document.querySelector('main') || document.body;
      const key = Object.keys(el).find(k => k.startsWith('__reactFiber') || k.startsWith('__reactInternalInstance'));
      if (key) {
        let f = el[key]; let i = 0;
        while (f && i++ < 300) {
          const s = f.memoizedState;
          if (s?.queue?.lastRenderedState?.accessToken) return s.queue.lastRenderedState.accessToken;
          if (s?.memoizedState?.accessToken) return s.memoizedState.accessToken;
          f = f.return;
        }
      }
    } catch (_) {}
    return null;
  }

  try {
    const token = await getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    let allItems = [];
    let offset = 0;
    const limit = 100;

    while (true) {
      const res = await fetch(
        `https://chatgpt.com/backend-api/conversations?offset=${offset}&limit=${limit}&order=updated`,
        { credentials: 'include', headers }
      );
      if (!res.ok) {
        const body = await res.text().catch(() => '');
        return { error: `HTTP ${res.status}: ${res.statusText}. ${body.slice(0, 120)}` };
      }
      const data = await res.json();
      const items = data.items || [];
      allItems = allItems.concat(items);
      if (items.length < limit || allItems.length >= (data.total || Infinity)) break;
      offset += limit;
    }

    return { chats: allItems };
  } catch (e) {
    return { error: e.message };
  }
}

async function deleteConversation(conversationId) {
  // ── get auth token (inline) ──
  async function getToken() {
    try {
      const r = await fetch('https://chatgpt.com/api/auth/session', { credentials: 'include' });
      if (r.ok) { const d = await r.json(); if (d?.accessToken) return d.accessToken; }
    } catch (_) {}
    try {
      const el = document.querySelector('main') || document.body;
      const key = Object.keys(el).find(k => k.startsWith('__reactFiber') || k.startsWith('__reactInternalInstance'));
      if (key) {
        let f = el[key]; let i = 0;
        while (f && i++ < 300) {
          const s = f.memoizedState;
          if (s?.queue?.lastRenderedState?.accessToken) return s.queue.lastRenderedState.accessToken;
          if (s?.memoizedState?.accessToken) return s.memoizedState.accessToken;
          f = f.return;
        }
      }
    } catch (_) {}
    return null;
  }

  try {
    const token = await getToken();
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = `Bearer ${token}`;

    const res = await fetch(
      `https://chatgpt.com/backend-api/conversation/${conversationId}`,
      {
        method: 'PATCH',
        credentials: 'include',
        headers,
        body: JSON.stringify({ is_visible: false }),
      }
    );
    return { success: res.ok, status: res.status };
  } catch (e) {
    return { success: false, error: e.message };
  }
}
