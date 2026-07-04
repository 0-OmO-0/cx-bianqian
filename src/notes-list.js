const api = window.bianqian;
const listEl = document.getElementById("list");
const searchEl = document.getElementById("search");
const countEl = document.getElementById("note-count");

let allNotes = [];

function stripHtml(html) {
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  return tmp.textContent || tmp.innerText || "";
}

function formatDate(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const now = new Date();
  const pad = n => String(n).padStart(2, "0");
  const dateStr = `${d.getFullYear()}/${pad(d.getMonth()+1)}/${pad(d.getDate())}`;
  const timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (dateStr === `${now.getFullYear()}/${pad(now.getMonth()+1)}/${pad(now.getDate())}`) {
    return timeStr;
  }
  return dateStr;
}

function renderNotes(notes) {
  listEl.innerHTML = "";
  if (notes.length === 0) {
    listEl.innerHTML = '<div class="no-notes">暂无便笺</div>';
    return;
  }
  notes.forEach(n => {
    const card = document.createElement("div");
    card.className = "note-card";
    card.setAttribute("data-color", n.color);
    card.dataset.id = n.id;

    const preview = document.createElement("div");
    preview.className = "card-preview";
    const text = stripHtml(n.content).trim();
    preview.textContent = text || "空便笺";
    if (!text) preview.classList.add("card-empty");

    const dateEl = document.createElement("div");
    dateEl.className = "card-date";
    dateEl.textContent = formatDate(n.updatedAt);

    card.appendChild(preview);
    card.appendChild(dateEl);
    card.addEventListener("click", () => api.focusNote(n.id));
    listEl.appendChild(card);
  });
}

function filterNotes(query) {
  if (!query.trim()) return renderNotes(allNotes);
  const q = query.toLowerCase();
  const filtered = allNotes.filter(n => {
    const text = stripHtml(n.content).toLowerCase();
    return text.includes(q);
  });
  renderNotes(filtered);
}

async function init() {
  allNotes = await api.getAllNotes() || [];
  renderNotes(allNotes);
  if (countEl) countEl.textContent = allNotes.length > 0 ? `${allNotes.length}` : "";
}

searchEl.addEventListener("input", () => filterNotes(searchEl.value));

document.getElementById("btn-close").addEventListener("click", () => window.close());

document.getElementById("btn-new").addEventListener("click", () => {
  api.createNote("yellow");
  // 延迟重新获取列表
  setTimeout(async () => {
    allNotes = await api.getAllNotes() || [];
    filterNotes(searchEl.value);
  }, 300);
});

api.onRefreshList((notes) => {
  allNotes = notes || [];
  filterNotes(searchEl.value);
  if (countEl) countEl.textContent = allNotes.length > 0 ? `${allNotes.length}` : "";
});

init();
