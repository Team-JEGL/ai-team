// 공유 UI가 쓰는 브리지. Tauri 쪽은 window.__TAURI__로 같은 모양을 만든다(ui/src/bridge.js).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('pocElectron', {
  invoke: (cmd, args) => ipcRenderer.invoke('poc', cmd, args),
  on: (cb) => {
    const h = (_e, payload) => cb(payload);
    ipcRenderer.on('poc:event', h);
    return () => ipcRenderer.removeListener('poc:event', h);
  },
});
