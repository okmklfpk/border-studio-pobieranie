const { contextBridge, ipcRenderer } = require('electron');
const dozwolone = ['stan', 'szukaj', 'wskaz', 'zip', 'aktualizuj', 'pobierz', 'przerwij', 'sprawdz', 'graj', 'folder', 'zapomnij', 'ustaw', 'folderGier'];
contextBridge.exposeInMainWorld('border', {
  zrob: (co, ...a) => dozwolone.includes(co) ? ipcRenderer.invoke(co, ...a) : Promise.resolve({ blad: 'Nieznane polecenie.' }),
  okno: co => ipcRenderer.send('okno', co),
  naStan: fn => ipcRenderer.on('stan', (_, s) => fn(s))
});
