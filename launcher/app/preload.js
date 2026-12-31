const { contextBridge, ipcRenderer } = require('electron');
const dozwolone = ['stan', 'szukaj', 'wskaz', 'zip', 'pobierz', 'przerwij', 'sprawdz', 'graj', 'folder', 'zapomnij', 'parametry', 'skrot', 'kopia', 'przywroc', 'usunKopie', 'zyczenie', 'tapety', 'profil', 'ustaw', 'folderGier', 'aktualizujLauncher'];
contextBridge.exposeInMainWorld('border', {
  zrob: (co, ...a) => dozwolone.includes(co) ? ipcRenderer.invoke(co, ...a) : Promise.resolve({ blad: 'Nieznane polecenie.' }),
  okno: co => ipcRenderer.send('okno', co),
  naStan: fn => ipcRenderer.on('stan', (_, s) => fn(s)),
  naBlad: fn => ipcRenderer.on('blad', (_, t) => fn(t))
});
