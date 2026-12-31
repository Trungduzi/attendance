const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("aface", {
  locate: () => ipcRenderer.invoke("locate"),
  ...(location.protocol === "file:"
    ? { server: (value) => ipcRenderer.invoke("server", value) }
    : {}),
});
