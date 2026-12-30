const { app, BrowserWindow, ipcMain, dialog, shell, session } = require('electron');
const fs = require('fs'), path = require('path'), { spawn } = require('child_process');
const G = require('./gry');
const TEST = process.env.BORDER_TEST === '1' && !app.isPackaged;

app.setName('Border Launcher');
if (TEST) app.setPath('userData', process.env.BORDER_DANE);
else app.setPath('userData', path.join(app.getPath('appData'), 'Border Launcher'));
if (process.platform === 'win32') app.setAppUserModelId('BorderStudio.Launcher');

const katalog = JSON.parse(fs.readFileSync(path.join(__dirname, 'katalog.json'), 'utf8'));
if (TEST && process.env.BORDER_KANAL) katalog.kanal = process.env.BORDER_KANAL;
// Link do dema jest w katalog.json. Plik demo.txt obok programu, jeśli istnieje, ma pierwszeństwo.
const plikDemo = TEST ? path.join(process.env.BORDER_DANE, 'demo.txt') : path.join(path.dirname(process.execPath), 'demo.txt');
const stalyLink = () => { const l = TEST ? null : katalog.demo; return l && G.adresOk(l) ? l : null; };
function linkDemo() {
  try {
    const l = fs.readFileSync(plikDemo, 'utf8').split(/\r?\n/).map(x => x.trim()).find(x => /^https?:\/\//i.test(x));
    return l && G.adresOk(l, TEST) ? l : stalyLink();
  } catch { return stalyLink(); }
}
const plikStanu = path.join(app.getPath('userData'), 'stan.json');
let okno, kanal = null, praca = null;
const dziala = new Map();

const domyslny = () => ({ ustawienia: { minimalizuj: true, animacje: true, folderGier: path.join(TEST ? app.getPath('userData') : (process.env.LOCALAPPDATA || app.getPath('userData')), 'Border Studio', 'Gry') }, gry: {} });
let stan = domyslny();
try {
  const z = JSON.parse(fs.readFileSync(plikStanu, 'utf8'));
  stan = { ustawienia: { ...stan.ustawienia, ...z.ustawienia }, gry: z.gry || {} };
} catch {}
function zapisz() {
  fs.mkdirSync(path.dirname(plikStanu), { recursive: true });
  fs.writeFileSync(plikStanu + '.tmp', JSON.stringify(stan, null, 2));
  fs.renameSync(plikStanu + '.tmp', plikStanu);
}
const graO = id => { const g = katalog.gry.find(x => x.id === id); if (!g) throw new Error('Nie ma takiej gry.'); return g; };
const wpis = id => (stan.gry[id] ||= { folder: null, wersja: null, sekundy: 0, ostatnio: null });

function widok() {
  return {
    wersja: app.getVersion(),
    maKanal: !!katalog.kanal,
    ustawienia: { ...stan.ustawienia, autostart: autostart() },
    praca,
    aktualnosci: [...(kanal?.aktualnosci || []), ...katalog.aktualnosci],
    gry: katalog.gry.map(g => {
      const w = wpis(g.id), n = kanal?.gry?.[g.id];
      return { ...g, ...w, demo: !!linkDemo(), dziala: dziala.has(g.id), wLauncherze: wBibliotece(w.folder), nowa: n && n.wersja !== w.wersja ? { wersja: n.wersja, rozmiar: n.rozmiar || 0 } : null };
    })
  };
}
const wyslij = () => okno && !okno.isDestroyed() && okno.webContents.send('stan', widok());
const wBibliotece = f => !!f && path.dirname(path.resolve(f)) === path.resolve(stan.ustawienia.folderGier);
const autostart = () => process.platform === 'win32' && app.isPackaged ? app.getLoginItemSettings().openAtLogin : false;

async function sprawdzFoldery() {
  for (const g of katalog.gry) {
    const w = wpis(g.id);
    if (w.folder && !await G.toFolderGry(w.folder, g)) { w.folder = null; w.wersja = null; }
    if (!w.folder && !w.pominSzukanie) w.folder = await szukaj(g);
  }
  zapisz();
}
function szukaj(g) {
  const p = n => { try { return app.getPath(n); } catch { return null; } };
  const m = TEST ? [process.env.BORDER_POBRANE] : [p('downloads'), p('desktop'), p('documents'), path.join(p('documents') || '', 'BorderStudio')];
  return G.znajdz(g, [stan.ustawienia.folderGier, path.join(stan.ustawienia.folderGier, g.id), ...m].filter(Boolean));
}

async function wczytajKanal() {
  if (!katalog.kanal) return;
  if (!G.adresOk(katalog.kanal, TEST)) throw new Error('Adres kanału aktualizacji musi zaczynać się od https.');
  const r = await fetch(katalog.kanal, { cache: 'no-store', signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw new Error('Nie udało się sprawdzić aktualizacji (błąd ' + r.status + ').');
  const k = await r.json(), gry = {};
  for (const [id, g] of Object.entries(k.gry || {}))
    if (katalog.gry.some(x => x.id === id) && typeof g.wersja === 'string' && G.adresOk(g.zip, TEST) && /^[0-9a-f]{64}$/i.test(g.sha256))
      gry[id] = { wersja: g.wersja.slice(0, 40), zip: g.zip, sha256: g.sha256, rozmiar: Number(g.rozmiar) || 0 };
  const t = (x, n) => String(x ?? '').slice(0, n);
  kanal = { gry, aktualnosci: (Array.isArray(k.aktualnosci) ? k.aktualnosci : []).slice(0, 30).map(a => ({ data: t(a.data, 10), tytul: t(a.tytul, 120), tekst: t(a.tekst, 600), obraz: 'img/border.jpg' })) };
}

// Każde polecenie z okna zwraca { ok } albo { blad } z tekstem dla gracza.
const polecenie = (nazwa, fn) => ipcMain.handle(nazwa, async (e, ...a) => {
  if (e.sender !== okno?.webContents) return { blad: 'Brak dostępu.' };
  try { return { ok: await fn(...a) ?? true }; }
  catch (x) { return { blad: x.name === 'AbortError' ? 'Przerwano.' : x.code === 'ENOSPC' ? 'Brakuje miejsca na dysku.' : x.message || String(x) }; }
  finally { wyslij(); }
});
async function zPraca(id, fn) {
  if (praca) throw new Error('Poczekaj, aż skończy się poprzednia instalacja.');
  if (dziala.has(id)) throw new Error('Najpierw zamknij grę.');
  const stop = new AbortController();
  praca = { id, etap: 'Przygotowanie', procent: null }; przerwij = () => stop.abort(); wyslij();
  try { return await fn((etap, procent, ile) => { praca = { id, etap, procent, ile }; wyslij(); okno.setProgressBar(procent == null ? 2 : procent / 100); }, stop.signal); }
  finally { praca = null; przerwij = () => {}; if (!okno.isDestroyed()) okno.setProgressBar(-1); }
}
let przerwij = () => {};

polecenie('stan', () => widok());
polecenie('szukaj', async id => {
  const g = graO(id), f = await szukaj(g);
  if (!f) throw new Error('Nie znalazłem gry w Pobranych, na Pulpicie ani w Dokumentach. Wskaż jej folder.');
  Object.assign(wpis(id), { folder: f, pominSzukanie: false }); zapisz();
});
polecenie('wskaz', async id => {
  const g = graO(id), r = await dialog.showOpenDialog(okno, { title: 'Wskaż folder z grą', properties: ['openDirectory'] });
  if (r.canceled) return false;
  const f = await G.szukajW(r.filePaths[0], g, 2);
  if (!f) throw new Error(`W tym folderze nie ma pliku ${g.exe}. Wskaż rozpakowany folder z grą.`);
  Object.assign(wpis(id), { folder: f, wersja: null, pominSzukanie: false }); zapisz();
});
polecenie('zip', async id => {
  const g = graO(id), r = await dialog.showOpenDialog(okno, { title: 'Wybierz plik ZIP z grą', properties: ['openFile'], filters: [{ name: 'Plik ZIP', extensions: ['zip'] }] });
  if (r.canceled) return false;
  await zPraca(id, async postep => {
    postep('Rozpakowywanie', null);
    const f = await G.zainstalujZip(r.filePaths[0], g, stan.ustawienia.folderGier, wpis(id).folder, p => postep('Rozpakowywanie', p));
    Object.assign(wpis(id), { folder: f, wersja: null, pominSzukanie: false }); zapisz();
  });
});
const pobierzIZainstaluj = (id, n) => zPraca(id, async (postep, sygnal) => {
  const g = graO(id), plik = path.join(stan.ustawienia.folderGier, `.${id}.zip`), mb = x => Math.round(x / 1e6);
  let bylo = 0;
  try {
    postep('Pobieranie', null);
    await G.pobierz(n.zip, plik, n.sha256, (a, b) => {
      const t = Date.now(); if (t - bylo < 150 && a !== b) return; bylo = t;
      postep('Pobieranie', b ? Math.floor(a / b * 100) : null, b ? `${mb(a)} z ${mb(b)} MB` : `${mb(a)} MB`);
    }, sygnal, TEST);
    postep('Rozpakowywanie', null);
    const f = await G.zainstalujZip(plik, g, stan.ustawienia.folderGier, wpis(id).folder, p => postep('Rozpakowywanie', p));
    Object.assign(wpis(id), { folder: f, wersja: n.wersja, pominSzukanie: false }); zapisz();
  } finally { await fs.promises.rm(plik, { force: true }).catch(() => {}); }
});
polecenie('aktualizuj', id => {
  const n = kanal?.gry?.[id];
  if (!n) throw new Error('Nie ma nic do pobrania.');
  return pobierzIZainstaluj(id, n);
});
polecenie('pobierz', id => {
  graO(id);
  const n = kanal?.gry?.[id], l = linkDemo();
  if (n) return pobierzIZainstaluj(id, n);
  if (!l) throw new Error('Demo nie ma jeszcze linku do pobrania. Można je dodać z pliku ZIP albo wskazać jego folder.');
  return pobierzIZainstaluj(id, { zip: l, sha256: null, wersja: null });
});
polecenie('przerwij', () => przerwij());
polecenie('sprawdz', async () => { if (!katalog.kanal) throw new Error('Aktualizacje przez internet nie są jeszcze włączone.'); await wczytajKanal(); });
polecenie('graj', async id => {
  const g = graO(id), w = wpis(id);
  if (dziala.has(id)) throw new Error('Gra już działa.');
  if (praca?.id === id) throw new Error('Poczekaj, aż skończy się instalacja.');
  if (!w.folder || !await G.toFolderGry(w.folder, g)) { w.folder = null; zapisz(); throw new Error('Pliki gry zniknęły z dysku. Wskaż jej folder jeszcze raz.'); }
  await new Promise((ok, zle) => {
    const p = spawn(path.join(w.folder, g.exe), [], { cwd: w.folder, detached: true, stdio: 'ignore' });
    let ostatni = Date.now(), licznik;
    const dolicz = () => { const t = Date.now(); w.sekundy += Math.round((t - ostatni) / 1000); ostatni = t; w.ostatnio = new Date().toISOString(); zapisz(); };
    p.once('error', e => { clearInterval(licznik); dziala.delete(id); zle(new Error(e.code === 'EACCES' ? 'Windows zablokował uruchomienie gry. Uruchom ją raz ręcznie z jej folderu.' : 'Nie udało się uruchomić gry: ' + e.message)); });
    p.once('spawn', () => {
      dziala.set(id, p); dolicz(); licznik = setInterval(dolicz, 30000);
      if (stan.ustawienia.minimalizuj) okno.minimize();
      ok();
    });
    p.once('exit', () => { if (!licznik) return; clearInterval(licznik); dolicz(); dziala.delete(id); if (okno && !okno.isDestroyed()) { if (okno.isMinimized() && stan.ustawienia.minimalizuj) okno.restore(); wyslij(); } });
  });
});
polecenie('folder', async id => { const e = await shell.openPath(wpis(id).folder || stan.ustawienia.folderGier); if (e) throw new Error(e); });
polecenie('zapomnij', id => { if (dziala.has(id)) throw new Error('Najpierw zamknij grę.'); Object.assign(wpis(id), { folder: null, wersja: null, pominSzukanie: true }); zapisz(); });
polecenie('ustaw', (k, v) => {
  if (k === 'autostart') { if (process.platform === 'win32' && app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!v }); return; }
  if (!['minimalizuj', 'animacje'].includes(k)) throw new Error('Nie ma takiego ustawienia.');
  stan.ustawienia[k] = !!v; zapisz();
});
polecenie('folderGier', async () => {
  const r = await dialog.showOpenDialog(okno, { title: 'Gdzie instalować gry?', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return false;
  stan.ustawienia.folderGier = r.filePaths[0]; zapisz();
});
ipcMain.on('okno', (e, co) => {
  if (e.sender !== okno?.webContents) return;
  if (co === 'min') okno.minimize();
  if (co === 'max') okno.isMaximized() ? okno.unmaximize() : okno.maximize();
  if (co === 'zamknij') okno.close();
});

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', () => { if (okno) { if (okno.isMinimized()) okno.restore(); okno.focus(); } });
  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((_, __, cb) => cb(false));
    okno = new BrowserWindow({
      width: 1200, height: 740, minWidth: 940, minHeight: 600, frame: false, show: false, backgroundColor: '#0f141b', title: 'Border Launcher',
      icon: path.join(__dirname, 'ikona.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged }
    });
    okno.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    okno.webContents.on('will-navigate', e => e.preventDefault());
    okno.on('close', e => {
      if (praca && dialog.showMessageBoxSync(okno, { type: 'question', message: 'Trwa instalacja gry. Zamknąć launcher mimo to?', buttons: ['Zostaw otwarty', 'Zamknij'], defaultId: 0, cancelId: 0 }) === 0) e.preventDefault();
    });
    okno.once('ready-to-show', () => okno.show());
    await sprawdzFoldery().catch(() => {});
    await okno.loadFile(path.join(__dirname, 'ui', 'index.html'));
    wczytajKanal().then(wyslij, () => {});
  });
  app.on('window-all-closed', () => app.quit());
}
