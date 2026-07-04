const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("bianqian", {
  getNoteData: (id) => ipcRenderer.invoke("get-note-data", id),
  getAllNotes: () => ipcRenderer.invoke("get-all-notes"),
  saveNote: (data) => ipcRenderer.send("save-note", data),
  deleteNote: (id) => ipcRenderer.send("delete-note", id),
  changeColor: (id, color) => ipcRenderer.send("change-color", { id, color }),
  changeOpacity: (id, opacity) => ipcRenderer.send("change-opacity", { id, opacity }),
  createNote: (color) => ipcRenderer.send("create-note", color || "yellow"),
  togglePin: (id) => ipcRenderer.send("toggle-pin", id),
  focusNote: (id) => ipcRenderer.send("focus-note", id),
  showNotesList: () => ipcRenderer.send("show-notes-list"),
  onNoteData: (cb) => { ipcRenderer.on("note-data", (e, d) => cb(d)); },
  onPinState: (cb) => { ipcRenderer.on("pin-state", (e, s) => cb(s)); },
  onRefreshList: (cb) => { ipcRenderer.on("refresh-list", (e, d) => cb(d)); }
});
