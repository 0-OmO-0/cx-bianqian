const api = window.bianqian;

let noteId = null;
let saveTimer = null;

const content = document.getElementById("content");
const btnPin = document.getElementById("btn-pin");
const btnMenu = document.getElementById("btn-menu");
const btnNew = document.getElementById("btn-new");
const menuDropdown = document.getElementById("menu-dropdown");
const menuDelete = document.getElementById("menu-delete");
const menuNotesList = document.getElementById("menu-notes-list");
const colorGrid = document.getElementById("color-grid");

// ── 颜色 RGB 值 ──
const COLORS = {
  yellow: { r: 253, g: 231, b: 76 },
  green:  { r: 123, g: 198, b: 126 },
  blue:   { r: 108, g: 180, b: 238 },
  pink:   { r: 242, g: 155, b: 186 },
  purple: { r: 197, g: 155, b: 197 },
  orange: { r: 250, g: 170, b: 93 },
  teal:   { r: 126, g: 200, b: 184 },
  gray:   { r: 157, g: 166, b: 171 }
};

// ── 工具函数 ──
function getNoteId() {
  if (noteId) return noteId;
  noteId = new URLSearchParams(window.location.search).get("id");
  return noteId;
}

function applyColor(color) {
  const c = COLORS[color];
  if (!c) return;
  document.documentElement.style.setProperty("--cr", c.r);
  document.documentElement.style.setProperty("--cg", c.g);
  document.documentElement.style.setProperty("--cb", c.b);
  document.body.setAttribute("data-color", color);
  document.querySelectorAll(".color-swatch").forEach(el => {
    el.classList.toggle("active", el.dataset.color === color);
  });
}

function setOpacity(val) {
  const no = Math.round(val) / 100;
  const to = Math.min(no + 0.08, 0.50);
  document.documentElement.style.setProperty("--no", no);
  document.documentElement.style.setProperty("--to", to);
  document.getElementById("opacity-value").textContent = Math.round(val) + "%";
}

// ── 初始化 ──
async function init() {
  const id = getNoteId();
  if (!id) return;
  const data = await api.getNoteData(id);
  if (!data) return;

  applyColor(data.color || "yellow");
  btnPin.classList.toggle("pinned", data.alwaysOnTop !== false);

  const op = data.opacity !== undefined ? data.opacity : 22;
  setOpacity(op);
  document.getElementById("opacity-slider").value = op;

  if (data.content) content.innerHTML = data.content;

  content.focus();
  const sel = window.getSelection();
  const range = document.createRange();
  if (content.lastChild) range.setStartAfter(content.lastChild);
  else range.setStart(content, 0);
  range.collapse(true);
  sel.removeAllRanges();
  sel.addRange(range);
}

// ── 自动保存 ──
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    if (noteId) api.saveNote({ id: noteId, content: content.innerHTML });
  }, 600);
}

content.addEventListener("input", scheduleSave);
content.addEventListener("blur", () => {
  clearTimeout(saveTimer);
  if (noteId) api.saveNote({ id: noteId, content: content.innerHTML });
});

// ── 工具栏状态 ──
function updateToolbar() {
  const t = (id, cmd) => document.getElementById(id).classList.toggle("active", document.queryCommandState(cmd));
  t("btn-bold", "bold"); t("btn-italic", "italic");
  t("btn-underline", "underline"); t("btn-strikethrough", "strikeThrough");
  t("btn-list", "insertUnorderedList");
  const color = document.queryCommandValue("foreColor");
  if (color) document.getElementById("color-underline").style.background = color;
}
content.addEventListener("mouseup", updateToolbar);
content.addEventListener("keyup", updateToolbar);

// ── 格式操作 ──
["btn-bold","bold","btn-italic","italic","btn-underline","underline","btn-strikethrough","strikeThrough","btn-list","insertUnorderedList"].forEach((id,i)=>{
  if (i%2===0) document.getElementById(id).addEventListener("click",()=>{
    document.execCommand([,"bold","italic","underline","strikeThrough","insertUnorderedList"][i/2+1]);
    content.focus(); updateToolbar();
  });
});

// ── 字体颜色 ──
const fcBtn = document.getElementById("btn-font-color");
const fcPicker = document.getElementById("font-color-picker");
fcBtn.addEventListener("click", (e) => { e.stopPropagation(); fcPicker.classList.toggle("visible"); });
fcPicker.addEventListener("click", (e) => {
  const s = e.target.closest(".fc-swatch");
  if (!s) return;
  document.execCommand("styleWithCSS", false, true);
  document.execCommand("foreColor", false, s.dataset.color);
  document.getElementById("color-underline").style.background = s.dataset.color;
  fcPicker.classList.remove("visible"); content.focus();
});
document.addEventListener("click", (e) => {
  if (!fcPicker.contains(e.target) && e.target !== fcBtn) fcPicker.classList.remove("visible");
});

// ── 字体大小 ──
const FONT_SIZES = [12,14,16,18,20,24,28,32,36,42,48,60,72];
function getCurrentFontSize() {
  try {
    const sel = window.getSelection();
    if (!sel.rangeCount) return 14;
    const node = sel.anchorNode; if (!node) return 14;
    const el = node.nodeType === 3 ? node.parentElement : node;
    let check = el;
    while (check && check !== content) {
      if (check.style?.fontSize) return Math.round(parseFloat(check.style.fontSize));
      check = check.parentElement;
    }
    return Math.round(parseFloat(window.getComputedStyle(el).fontSize)) || 14;
  } catch { return 14; }
}
function applyFontSize(px) {
  document.execCommand("styleWithCSS", false, true);
  document.execCommand("fontSize", false, 3);
  content.querySelectorAll("font[size]").forEach(el => {
    const sp = document.createElement("span");
    sp.style.fontSize = px + "px";
    while (el.firstChild) sp.appendChild(el.firstChild);
    el.replaceWith(sp);
  });
  content.focus();
}
document.getElementById("btn-font-increase").addEventListener("click", () => {
  const c = getCurrentFontSize();
  applyFontSize(FONT_SIZES.find(s => s > c) || FONT_SIZES[FONT_SIZES.length-1]);
});
document.getElementById("btn-font-decrease").addEventListener("click", () => {
  const c = getCurrentFontSize();
  applyFontSize([...FONT_SIZES].reverse().find(s => s < c) || FONT_SIZES[0]);
});

// ── 置顶 ──
btnPin.addEventListener("click", () => { if (noteId) api.togglePin(noteId); });
api.onPinState((s) => btnPin.classList.toggle("pinned", s));

// ── 菜单 ──
btnMenu.addEventListener("click", (e) => { e.stopPropagation(); menuDropdown.classList.toggle("visible"); });
document.addEventListener("click", (e) => {
  if (!menuDropdown.contains(e.target) && e.target !== btnMenu) menuDropdown.classList.remove("visible");
});
colorGrid.addEventListener("click", (e) => {
  const s = e.target.closest(".color-swatch");
  if (!s) return;
  applyColor(s.dataset.color);
  if (noteId) api.changeColor(noteId, s.dataset.color);
  menuDropdown.classList.remove("visible");
});
menuDelete.addEventListener("click", () => { if (noteId) api.deleteNote(noteId); });
menuNotesList.addEventListener("click", () => { menuDropdown.classList.remove("visible"); api.showNotesList(); });
btnNew.addEventListener("click", () => api.createNote(document.body.getAttribute("data-color") || "yellow"));

// ── 透明度滑条 ──
const slider = document.getElementById("opacity-slider");
slider.addEventListener("input", () => {
  const val = parseInt(slider.value);
  setOpacity(val);
});
const commitOpacity = () => {
  if (noteId) {
    const val = parseInt(slider.value);
    api.changeOpacity(noteId, val);
  }
};
slider.addEventListener("change", commitOpacity);

// ── 快捷键 ──
content.addEventListener("keydown", (e) => {
  if (e.ctrlKey && e.key === "b") { e.preventDefault(); document.execCommand("bold"); updateToolbar(); }
  if (e.ctrlKey && e.key === "i") { e.preventDefault(); document.execCommand("italic"); updateToolbar(); }
  if (e.ctrlKey && e.key === "u") { e.preventDefault(); document.execCommand("underline"); updateToolbar(); }
  if (e.ctrlKey && e.key === "n") { e.preventDefault(); api.createNote(document.body.getAttribute("data-color") || "yellow"); }
  if (e.ctrlKey && e.shiftKey && (e.key === "x" || e.key === "X")) { e.preventDefault(); document.execCommand("strikeThrough"); updateToolbar(); }
});

content.addEventListener("mousedown", (e) => e.stopPropagation());

// ── 主进程数据更新 ──
api.onNoteData((data) => {
  if (data.color) applyColor(data.color);
  btnPin.classList.toggle("pinned", data.alwaysOnTop !== false);
  if (data.opacity !== undefined) {
    setOpacity(data.opacity);
    slider.value = data.opacity;
  }
});

init();
