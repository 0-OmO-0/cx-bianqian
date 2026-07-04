const { app, BrowserWindow, ipcMain, Tray, Menu, nativeImage, screen } = require("electron");
const path = require("path");
const fs = require("fs");

const DATA_FILE = path.join(app.getPath("userData"), "bianqian-notes.json");
let notes = {};
let noteWindows = {};
let tray = null;
let notesListWindow = null;

function loadNotes() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      notes = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    }
  } catch (e) { notes = {}; }
}

function saveNotes() {
  try { fs.writeFileSync(DATA_FILE, JSON.stringify(notes, null, 2)); } catch (e) {}
}

function createNoteWindow(noteId, noteData) {
  if (noteWindows[noteId] && !noteWindows[noteId].isDestroyed()) {
    noteWindows[noteId].focus();
    return;
  }

  const display = screen.getPrimaryDisplay();
  const data = noteData || notes[noteId];
  if (!data) return;

  let x = data.x, y = data.y;
  const count = Object.keys(noteWindows).length;
  if (x < 0 || x > display.workArea.width) x = display.workArea.x + 100 + (count % 5) * 40;
  if (y < 0 || y > display.workArea.height) y = display.workArea.y + 100 + Math.floor(count / 5) * 40;

  const win = new BrowserWindow({
    width: data.width || 300, height: data.height || 300, x, y,
    transparent: true, frame: false, alwaysOnTop: data.alwaysOnTop !== false,
    skipTaskbar: true, resizable: true, hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false, contextIsolation: true
    }
  });

  win.loadFile(path.join(__dirname, "src", "note.html"), { query: { id: noteId } });

  let posTimer = null;
  win.on("move", () => {
    clearTimeout(posTimer);
    posTimer = setTimeout(() => {
      if (win.isDestroyed()) return;
      const [cx, cy] = win.getPosition();
      if (notes[noteId]) { notes[noteId].x = cx; notes[noteId].y = cy; saveNotes(); }
    }, 200);
  });

  let sizeTimer = null;
  win.on("resize", () => {
    clearTimeout(sizeTimer);
    sizeTimer = setTimeout(() => {
      if (win.isDestroyed()) return;
      const [w, h] = win.getSize();
      if (notes[noteId]) { notes[noteId].width = w; notes[noteId].height = h; saveNotes(); }
    }, 200);
  });

  win.on("closed", () => { delete noteWindows[noteId]; });

  win.webContents.on("did-finish-load", () => {
    if (notes[noteId]) win.webContents.send("note-data", { ...notes[noteId] });
  });

  noteWindows[noteId] = win;
}

function createChikawaIcon(sz) {
  sz = sz || 32;
  const buf = Buffer.alloc(sz * sz * 4);
  for (let i = 0; i < buf.length; i += 4) { buf[i]=0; buf[i+1]=0; buf[i+2]=0; buf[i+3]=0; }
  function set(x, y, r, g, b, a) {
    if (x < 0 || x >= sz || y < 0 || y >= sz) return;
    const i = (y * sz + x) * 4; buf[i]=b; buf[i+1]=g; buf[i+2]=r; buf[i+3]=a;
  }
  function circ(cx, cy, r, x, y) { const dx=x-cx, dy=y-cy; return dx*dx+dy*dy <= r*r; }
  const cx = sz/2, cy = sz/2 + 2;
  const fr = sz * 0.40, er = sz * 0.10, eyer = sz * 0.05, br = sz * 0.10;
  for (let y = 0; y < sz; y++) {
    for (let x = 0; x < sz; x++) {
      if (circ(cx - fr*0.65, cy - fr*0.75, er, x, y) || circ(cx + fr*0.65, cy - fr*0.75, er, x, y))
        set(x, y, 255, 242, 218, 255);
      if (circ(cx, cy, fr, x, y))
        set(x, y, 255, 242, 218, 255);
      if (circ(cx - fr*0.45, cy - fr*0.2, eyer, x, y) || circ(cx + fr*0.45, cy - fr*0.2, eyer, x, y))
        set(x, y, 50, 50, 50, 255);
      if (circ(cx - fr*0.52, cy + fr*0.15, br, x, y) || circ(cx + fr*0.52, cy + fr*0.15, br, x, y))
        set(x, y, 255, 180, 180, 160);
    }
  }
  const my = Math.round(cy + fr * 0.32);
  for (let dx = -3; dx <= 3; dx++) {
    const dy = Math.round(Math.sin(dx * 0.6) * 2);
    set(Math.round(cx + dx), my + dy, 180, 100, 80, 255);
    set(Math.round(cx + dx), my + dy + 1, 180, 100, 80, 255);
  }
  return nativeImage.createFromBuffer(buf, { width: sz, height: sz });
}

function createTray() {
  tray = new Tray(createChikawaIcon(16));
tray.setToolTip("\u4FBF\u7B3A");

  const menu = Menu.buildFromTemplate([
    { label: "\u65B0\u5EFA\u4FBF\u7B3A", click: () => createNote("yellow") },
    { type: "separator" },
{ label: "\u6240\u6709\u4FBF\u7B3A", click: () => showNotesList() },
    {
      label: "\u663E\u793A\u5168\u90E8",
      click: () => {
        Object.values(noteWindows).forEach(w => {
          if (w && !w.isDestroyed()) { w.show(); w.focus(); }
        });
      }
    },
    { type: "separator" },
{ label: "\u9000\u51FA", click: () => { app.isQuitting = true; app.quit(); } }
  ]);

  tray.setContextMenu(menu);
  tray.on("double-click", () => createNote("yellow"));
}

function createNote(color) {
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const display = screen.getPrimaryDisplay();
  const count = Object.keys(noteWindows).length;
  notes[id] = {
    id, content: "", color: color || "yellow",
    x: display.workArea.x + 60 + (count % 5) * 40,
    y: display.workArea.y + 60 + Math.floor(count / 5) * 40,
    width: 300, height: 320, alwaysOnTop: true, opacity: 22,
    createdAt: Date.now(), updatedAt: Date.now()
  };
  saveNotes();
  createNoteWindow(id, notes[id]);
}

function showNotesList() {
  if (notesListWindow && !notesListWindow.isDestroyed()) {
    notesListWindow.focus();
    notesListWindow.webContents.send("refresh-list", getNotesListData());
    return;
  }

  const display = screen.getPrimaryDisplay();
  const listIcon = createChikawaIcon(32);
  notesListWindow = new BrowserWindow({
    width: 340, height: 520,
    x: display.workArea.x + 60, y: display.workArea.y + 60,
    transparent: true, frame: false, alwaysOnTop: true,
    skipTaskbar: true, resizable: true, hasShadow: false,
    backgroundColor: "#00000000",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      nodeIntegration: false, contextIsolation: true
    }
  });

  notesListWindow.loadFile(path.join(__dirname, "src", "notes-list.html"));

  notesListWindow.on("closed", () => { notesListWindow = null; });
}

function getNotesListData() {
  return Object.values(notes).map(n => ({
    id: n.id, color: n.color, content: n.content || "",
    opacity: n.opacity, updatedAt: n.updatedAt || n.createdAt
  }));
}

ipcMain.on("save-note", (event, nd) => {
  if (notes[nd.id]) { notes[nd.id].content = nd.content; notes[nd.id].updatedAt = Date.now(); saveNotes(); }
});

ipcMain.on("delete-note", (event, noteId) => {
  delete notes[noteId]; saveNotes();
  if (noteWindows[noteId] && !noteWindows[noteId].isDestroyed()) noteWindows[noteId].close();
  if (notesListWindow && !notesListWindow.isDestroyed()) {
    notesListWindow.webContents.send("refresh-list", getNotesListData());
  }
});

ipcMain.on("change-color", (event, { id, color }) => {
  if (notes[id]) { notes[id].color = color; saveNotes(); }
});

ipcMain.on("change-opacity", (event, { id, opacity }) => {
  if (notes[id]) { notes[id].opacity = opacity; saveNotes(); }
});

ipcMain.on("create-note", (event, color) => {
  createNote(color || "yellow");
});

ipcMain.on("toggle-pin", (event, noteId) => {
  if (notes[noteId] && noteWindows[noteId] && !noteWindows[noteId].isDestroyed()) {
    notes[noteId].alwaysOnTop = !notes[noteId].alwaysOnTop;
    noteWindows[noteId].setAlwaysOnTop(notes[noteId].alwaysOnTop);
    saveNotes();
    try { noteWindows[noteId].webContents.send("pin-state", notes[noteId].alwaysOnTop); } catch (e) {}
  }
});

ipcMain.handle("get-note-data", (event, noteId) => notes[noteId] || null);

ipcMain.handle("get-all-notes", () => getNotesListData());

ipcMain.on("focus-note", (event, noteId) => {
  if (noteWindows[noteId] && !noteWindows[noteId].isDestroyed()) noteWindows[noteId].focus();
});

ipcMain.on("show-notes-list", () => showNotesList());

app.whenReady().then(() => {
  loadNotes();
  createTray();
  Object.keys(notes).forEach(id => createNoteWindow(id, notes[id]));
  if (Object.keys(notes).length === 0) createNote("yellow");
});

app.on("window-all-closed", () => {});
app.on("activate", () => {
  if (Object.keys(noteWindows).length === 0) createNote("yellow");
});
