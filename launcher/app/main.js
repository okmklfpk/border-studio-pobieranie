const { app, BrowserWindow, ipcMain, dialog, shell, session, Tray, Menu, Notification, nativeImage } = require('electron');
const fs = require('fs'), fsp = fs.promises, path = require('path'), { spawn } = require('child_process');
const G = require('./gry');
const TEST = process.env.BORDER_TEST === '1' && !app.isPackaged;
const WIN = process.platform === 'win32';

app.setName('Border Launcher');
app.setPath('userData', TEST ? process.env.BORDER_DANE : path.join(app.getPath('appData'), 'Border Launcher'));
if (WIN) app.setAppUserModelId('BorderStudio.Launcher');

const katalog = JSON.parse(fs.readFileSync(path.join(__dirname, 'katalog.json'), 'utf8'));
if (TEST) Object.assign(katalog, { kanal: process.env.BORDER_KANAL || '', wydanie: process.env.BORDER_WYDANIE || '', demo: '' });

// Link do dema jest w katalog.json. Plik demo.txt obok programu, jeśli istnieje, ma pierwszeństwo.
const plikDemo = TEST ? path.join(process.env.BORDER_DANE, 'demo.txt') : path.join(path.dirname(process.execPath), 'demo.txt');
function linkDemo() {
  let l = null;
  try { l = fs.readFileSync(plikDemo, 'utf8').split(/\r?\n/).map(x => x.trim()).find(x => /^https?:\/\//i.test(x)); } catch {}
  return [l, katalog.demo].find(x => x && G.adresOk(x, TEST)) || null;
}

// ---------- zapisany stan ----------
const plikStanu = path.join(app.getPath('userData'), 'stan.json'), folderKopii = id => path.join(app.getPath('userData'), 'Kopie', id);
const AKCENTY = ['czerwony', 'granatowy', 'oliwkowy'];
let stan = {
  ustawienia: { minimalizuj: true, animacje: true, autoKopia: true, autoAktualizacja: false, zasobnik: false, powiadomienia: true, akcent: 'czerwony', folderGier: path.join(TEST ? app.getPath('userData') : (process.env.LOCALAPPDATA || app.getPath('userData')), 'Border Studio', 'Gry') },
  gry: {}, zyczenia: [], profil: { nazwa: 'Gracz' }, powiadomiono: null
};
try {
  const z = JSON.parse(fs.readFileSync(plikStanu, 'utf8'));
  stan = { ...stan, ...z, ustawienia: { ...stan.ustawienia, ...z.ustawienia }, profil: { ...stan.profil, ...z.profil } };
} catch {}
function zapisz() {
  fs.mkdirSync(path.dirname(plikStanu), { recursive: true });
  fs.writeFileSync(plikStanu + '.tmp', JSON.stringify(stan, null, 2));
  fs.renameSync(plikStanu + '.tmp', plikStanu);
}

let okno, zasobnik, konczy = false, praca = null, przerwij = () => {}, kanal = null, wydanie = null;
const dziala = new Map(), dodatki = {};
const graO = id => { const g = katalog.gry.find(x => x.id === id); if (!g) throw new Error('Nie ma takiej gry.'); return g; };
const wpis = id => { const w = (stan.gry[id] ||= { folder: null, wersja: null, sekundy: 0, ostatnio: null }); w.sesje ||= []; w.parametry ||= ''; return w; };
const zFolderem = id => { const w = wpis(id); if (!w.folder) throw new Error('Najpierw zainstaluj grę.'); return w; };
const wBibliotece = f => !!f && path.dirname(path.resolve(f)) === path.resolve(stan.ustawienia.folderGier);
const autostart = () => WIN && app.isPackaged && app.getLoginItemSettings().openAtLogin;

// Nowe demo: inna suma pliku niż ta, którą zainstalowaliśmy.
// Grę z własnego folderu gracza zostawiamy w spokoju, bo nie wiemy, jaka to wersja.
function nowaWersja(id) {
  const w = wpis(id), d = wydanie?.demo;
  if (!w.folder || !d || !linkDemo() || w.suma === d.suma || (!w.suma && !wBibliotece(w.folder))) return null;
  return { data: d.data, rozmiar: d.rozmiar };
}
function widok() {
  return {
    wersja: app.getVersion(), ustawienia: { ...stan.ustawienia, autostart: autostart() }, profil: stan.profil, zyczenia: stan.zyczenia, praca,
    launcher: wydanie?.launcher && nowszy(wydanie.launcher.wersja, app.getVersion()) ? { wersja: wydanie.launcher.wersja } : null,
    demo: wydanie?.demo ? { data: wydanie.demo.data, rozmiar: wydanie.demo.rozmiar } : null, sprawdzono: wydanie?.sprawdzono || null,
    aktualnosci: [...(kanal || []), ...katalog.aktualnosci].sort((a, b) => b.data.localeCompare(a.data)), sklep: katalog.sklep,
    gry: katalog.gry.map(g => ({ ...g, ...wpis(g.id), ...dodatki[g.id], dziala: dziala.has(g.id), nowa: nowaWersja(g.id) }))
  };
}
const wyslij = () => { if (okno && !okno.isDestroyed()) okno.webContents.send('stan', widok()); };

async function odswiez(id) {
  const g = graO(id), w = wpis(id);
  dodatki[id] = { ...dodatki[id], kopie: await G.listaKopii(folderKopii(id)), decyzje: w.folder ? await G.decyzje(w.folder, g) : null, dysk: w.folder ? await G.rozmiar(w.folder) : 0 };
}
async function sprawdzFoldery() {
  for (const g of katalog.gry) {
    const w = wpis(g.id);
    if (w.folder && !await G.toFolderGry(w.folder, g)) Object.assign(w, { folder: null, wersja: null, suma: null });
    if (!w.folder && !w.pominSzukanie) w.folder = await szukaj(g);
    await odswiez(g.id);
  }
  zapisz();
}
function szukaj(g) {
  const p = n => { try { return app.getPath(n); } catch { return null; } };
  const m = TEST ? [process.env.BORDER_POBRANE] : [p('downloads'), p('desktop'), p('documents'), path.join(p('documents') || '', 'BorderStudio')];
  return G.znajdz(g, [stan.ustawienia.folderGier, path.join(stan.ustawienia.folderGier, g.id), ...m].filter(Boolean));
}

// ---------- internet ----------
const nowszy = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); return false; };
async function json(url) {
  if (!G.adresOk(url, TEST)) throw new Error('Nieprawidłowy adres.');
  const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(12000) }).catch(() => { throw new Error('Brak połączenia z internetem.'); });
  if (!r.ok) throw new Error('Serwer nie odpowiada (błąd ' + r.status + ').');
  return r.json();
}
async function sprawdzWydanie() {
  if (!katalog.wydanie) return;
  const r = await json(katalog.wydanie), pliki = Array.isArray(r.assets) ? r.assets : [];
  const plik = nazwa => { const a = pliki.find(x => x.name === nazwa), m = /^sha256:([0-9a-f]{64})$/.exec(a?.digest || ''); return a && m && a.state === 'uploaded' ? { url: a.browser_download_url, suma: m[1], rozmiar: Number(a.size) || 0, data: String(a.created_at).slice(0, 10) } : null; };
  const demo = plik('NaczelneDowodztwo-demo.zip'), setup = plik('Border-Launcher-Setup.exe'), opis = plik('launcher.json');
  let launcher = null;
  if (setup && opis) { const o = await json(opis.url).catch(() => null); if (/^\d+\.\d+\.\d+$/.test(o?.wersja)) launcher = { ...setup, wersja: o.wersja }; }
  wydanie = { demo, launcher, sprawdzono: new Date().toISOString() };
}
const OBRAZY = ['img/border.jpg', 'img/hall.jpg', 'img/office.jpg'];
async function wczytajKanal() {
  if (!katalog.kanal) return;
  const k = await json(katalog.kanal), t = (x, n) => String(x ?? '').slice(0, n);
  kanal = (Array.isArray(k.aktualnosci) ? k.aktualnosci : []).slice(0, 30).filter(a => /^\d{4}-\d\d-\d\d$/.test(a?.data)).map(a => ({ data: a.data, tytul: t(a.tytul, 120), tekst: t(a.tekst, 600), obraz: OBRAZY.includes(a.obraz) ? a.obraz : OBRAZY[0] }));
}
async function wTle() {
  await Promise.allSettled([sprawdzWydanie(), wczytajKanal()]);
  wyslij();
  for (const g of katalog.gry) {
    const n = nowaWersja(g.id); if (!n) continue;
    if (stan.ustawienia.autoAktualizacja && !praca && !dziala.has(g.id)) { await pobierzGre(g.id).then(() => powiadom('Demo zaktualizowane', `${g.tytul}: masz najnowszą wersję.`), () => {}); wyslij(); }
    else if (stan.powiadomiono !== wydanie.demo.suma) { stan.powiadomiono = wydanie.demo.suma; zapisz(); powiadom('Jest nowa wersja dema', `${g.tytul}: otwórz launcher i kliknij Aktualizuj.`); }
  }
}
function powiadom(title, body) {
  if (!stan.ustawienia.powiadomienia || !Notification.isSupported()) return;
  const n = new Notification({ title, body, icon: path.join(__dirname, 'ikona.png') }); n.on('click', pokaz); n.show();
}

// ---------- instalacja ----------
async function zPraca(id, fn) {
  if (praca) throw new Error('Poczekaj, aż skończy się poprzednie pobieranie.');
  if (dziala.has(id)) throw new Error('Najpierw zamknij grę.');
  const stop = new AbortController();
  praca = { id, etap: 'Przygotowanie', procent: null }; przerwij = () => stop.abort(); wyslij();
  try { return await fn((etap, procent, r) => { praca = { id, etap, procent, ...r }; wyslij(); if (!okno.isDestroyed()) okno.setProgressBar(procent == null ? 2 : procent / 100); }, stop.signal); }
  finally { praca = null; przerwij = () => {}; if (!okno.isDestroyed()) okno.setProgressBar(-1); }
}
async function sciagnij(n, plik, postep, sygnal) {
  let bylo = 0, probki = [];
  postep('Pobieranie', null);
  return G.pobierz(n.url, plik, n.suma, (ile, razem) => {
    const t = Date.now(); if (t - bylo < 200 && ile !== razem) return; bylo = t;
    probki.push([t, ile]); probki = probki.filter(p => t - p[0] < 5000);
    const [t0, i0] = probki[0], predkosc = t > t0 ? (ile - i0) / (t - t0) * 1000 : 0;
    postep('Pobieranie', razem ? Math.floor(ile / razem * 100) : null, { ile, razem, predkosc });
  }, sygnal, TEST);
}
async function pobierzGre(id) {
  const g = graO(id);
  if (!linkDemo()) throw new Error('Demo nie ma jeszcze linku do pobrania. Można je dodać z pliku ZIP albo wskazać jego folder.');
  await zPraca(id, async (postep, sygnal) => {
    await sprawdzWydanie().catch(() => {});
    const d = wydanie?.demo, dir = stan.ustawienia.folderGier, plik = path.join(dir, `.${id}.zip`);
    await fsp.mkdir(dir, { recursive: true });
    if (d) { const s = await fsp.statfs(dir).catch(() => null); if (s && s.bavail * s.bsize < d.rozmiar * 2.7) throw new Error(`Za mało miejsca na dysku. Potrzeba około ${Math.ceil(d.rozmiar * 2.7 / 1e9)} GB.`); }
    try {
      const suma = await sciagnij({ url: linkDemo(), suma: d?.suma || null }, plik, postep, sygnal);
      await instaluj(id, g, plik, suma, d?.data || null, postep);
    } finally { await fsp.rm(plik, { force: true }).catch(() => {}); }
  });
}
async function instaluj(id, g, plik, suma, data, postep) {
  const w = wpis(id);
  if (w.folder) await G.zrobKopie(w.folder, g, folderKopii(id), 'przed');
  postep('Rozpakowywanie', null);
  const folder = await G.zainstalujZip(plik, g, stan.ustawienia.folderGier, w.folder, p => postep('Rozpakowywanie', p));
  Object.assign(w, { folder, suma, wersja: data, pominSzukanie: false }); zapisz(); await odswiez(id);
}

// ---------- uruchamianie ----------
const parametry = t => (String(t).match(/"[^"]*"|\S+/g) || []).map(x => x.replace(/^"|"$/g, ''));
async function graj(id) {
  const g = graO(id), w = wpis(id);
  if (dziala.has(id)) throw new Error('Gra już działa.');
  if (praca?.id === id) throw new Error('Poczekaj, aż skończy się instalacja.');
  if (!w.folder || !await G.toFolderGry(w.folder, g)) { w.folder = null; zapisz(); throw new Error('Nie ma plików gry na dysku. Pobierz ją albo wskaż jej folder.'); }
  if (stan.ustawienia.autoKopia) await G.zrobKopie(w.folder, g, folderKopii(id), 'auto').catch(() => {});
  await new Promise((ok, zle) => {
    const p = spawn(path.join(w.folder, g.exe), parametry(w.parametry), { cwd: w.folder, detached: true, stdio: 'ignore' });
    const sesja = { od: new Date().toISOString(), s: 0 }; let ostatni = Date.now(), licznik;
    const dolicz = () => { const t = Date.now(), s = Math.round((t - ostatni) / 1000); w.sekundy += s; sesja.s += s; ostatni = t; w.ostatnio = new Date().toISOString(); zapisz(); };
    p.once('error', e => { clearInterval(licznik); dziala.delete(id); zle(new Error(e.code === 'EACCES' ? 'Windows zablokował uruchomienie gry. Uruchom ją raz ręcznie z jej folderu.' : 'Nie udało się uruchomić gry: ' + e.message)); });
    p.once('spawn', () => {
      dziala.set(id, p); w.sesje = [...w.sesje, sesja].slice(-400); dolicz();
      licznik = setInterval(() => { dolicz(); wyslij(); }, 30000);
      if (stan.ustawienia.minimalizuj) okno.minimize();
      ok();
    });
    p.once('exit', async () => {
      if (!licznik) return; clearInterval(licznik); dolicz(); dziala.delete(id);
      await odswiez(id).catch(() => {});
      if (okno && !okno.isDestroyed()) { if (okno.isMinimized() && stan.ustawienia.minimalizuj) okno.restore(); wyslij(); }
    });
  });
}

// ---------- polecenia z okna: { ok } albo { blad } z tekstem dla gracza ----------
const polecenie = (nazwa, fn) => ipcMain.handle(nazwa, async (e, ...a) => {
  if (e.sender !== okno?.webContents) return { blad: 'Brak dostępu.' };
  try { return { ok: await fn(...a) ?? true }; }
  catch (x) { return { blad: x.name === 'AbortError' ? 'Przerwano.' : x.code === 'ENOSPC' ? 'Brakuje miejsca na dysku.' : ['EBUSY', 'EPERM'].includes(x.code) ? 'Plik jest zajęty przez inny program. Zamknij grę i spróbuj jeszcze raz.' : x.message || String(x) }; }
  finally { wyslij(); }
});
polecenie('stan', () => widok());
polecenie('szukaj', async id => {
  const g = graO(id), f = await szukaj(g);
  if (!f) throw new Error('Nie znalazłem gry w Pobranych, na Pulpicie ani w Dokumentach. Wskaż jej folder.');
  Object.assign(wpis(id), { folder: f, wersja: null, suma: null, pominSzukanie: false }); zapisz(); await odswiez(id);
});
polecenie('wskaz', async id => {
  const g = graO(id), r = await dialog.showOpenDialog(okno, { title: 'Wskaż folder z grą', properties: ['openDirectory'] });
  if (r.canceled) return false;
  const f = await G.szukajW(r.filePaths[0], g, 2);
  if (!f) throw new Error(`W tym folderze nie ma pliku ${g.exe}. Wskaż rozpakowany folder z grą.`);
  Object.assign(wpis(id), { folder: f, wersja: null, suma: null, pominSzukanie: false }); zapisz(); await odswiez(id);
});
polecenie('zip', async id => {
  const g = graO(id), r = await dialog.showOpenDialog(okno, { title: 'Wybierz plik ZIP z grą', properties: ['openFile'], filters: [{ name: 'Plik ZIP', extensions: ['zip'] }] });
  if (r.canceled) return false;
  await zPraca(id, async postep => { postep('Sprawdzanie pliku', null); const suma = await G.sumaPliku(r.filePaths[0]); await instaluj(id, g, r.filePaths[0], suma, suma === wydanie?.demo?.suma ? wydanie.demo.data : null, postep); });
});
polecenie('pobierz', id => pobierzGre(id));
polecenie('przerwij', () => przerwij());
polecenie('sprawdz', async () => { if (!katalog.wydanie) throw new Error('Sprawdzanie aktualizacji jest wyłączone.'); await sprawdzWydanie(); await wczytajKanal().catch(() => {}); });
polecenie('graj', id => graj(id));
polecenie('folder', async id => { const e = await shell.openPath(wpis(id).folder || stan.ustawienia.folderGier); if (e) throw new Error(e); });
polecenie('zapomnij', async id => { if (dziala.has(id)) throw new Error('Najpierw zamknij grę.'); Object.assign(wpis(id), { folder: null, wersja: null, suma: null, pominSzukanie: true }); zapisz(); await odswiez(id); });
polecenie('parametry', (id, t) => { graO(id); wpis(id).parametry = String(t).slice(0, 300); zapisz(); });
polecenie('skrot', id => {
  const g = graO(id); if (!WIN) throw new Error('Skróty działają tylko w Windows.');
  const w = zFolderem(id), cel = path.join(app.getPath('desktop'), g.tytul + '.lnk');
  if (!shell.writeShortcutLink(cel, { target: process.execPath, args: '--graj=' + id, icon: path.join(w.folder, g.exe), iconIndex: 0, description: g.tytul })) throw new Error('Nie udało się utworzyć skrótu.');
});
polecenie('kopia', async id => { const g = graO(id), w = zFolderem(id); if (!await G.zrobKopie(w.folder, g, folderKopii(id), 'reczna')) throw new Error('Ta gra nie ma jeszcze żadnych zapisów.'); await odswiez(id); });
polecenie('przywroc', async (id, nazwa) => {
  const g = graO(id), w = zFolderem(id); if (dziala.has(id)) throw new Error('Najpierw zamknij grę.');
  await G.przywrocKopie(w.folder, g, folderKopii(id), String(nazwa)); await odswiez(id);
});
polecenie('usunKopie', async (id, nazwa) => { graO(id); if (!G.NAZWA_KOPII.test(nazwa)) throw new Error('Nie ma takiej kopii.'); await fsp.rm(path.join(folderKopii(id), nazwa), { recursive: true, force: true }); await odswiez(id); });
polecenie('zyczenie', id => {
  if (!katalog.sklep.some(x => x.id === id)) throw new Error('Nie ma takiej pozycji.');
  stan.zyczenia = stan.zyczenia.includes(id) ? stan.zyczenia.filter(x => x !== id) : [...stan.zyczenia, id]; zapisz();
});
polecenie('tapety', async () => {
  const p = katalog.sklep.find(x => x.pliki), cel = path.join(TEST ? app.getPath('userData') : app.getPath('pictures'), 'Border Studio');
  await fsp.mkdir(cel, { recursive: true });
  for (const f of p.pliki) await fsp.writeFile(path.join(cel, 'Border Studio ' + f), await fsp.readFile(path.join(__dirname, 'ui', 'img', f)));
  if (!TEST) shell.openPath(cel); return cel;
});
polecenie('profil', n => { stan.profil.nazwa = String(n).trim().slice(0, 24) || 'Gracz'; zapisz(); });
polecenie('ustaw', (k, v) => {
  if (k === 'autostart') { if (WIN && app.isPackaged) app.setLoginItemSettings({ openAtLogin: !!v }); return; }
  if (k === 'akcent') { if (!AKCENTY.includes(v)) throw new Error('Nie ma takiego koloru.'); stan.ustawienia.akcent = v; }
  else if (['minimalizuj', 'animacje', 'autoKopia', 'autoAktualizacja', 'zasobnik', 'powiadomienia'].includes(k)) stan.ustawienia[k] = !!v;
  else throw new Error('Nie ma takiego ustawienia.');
  zapisz(); ikonaWZasobniku();
});
polecenie('folderGier', async () => {
  const r = await dialog.showOpenDialog(okno, { title: 'Gdzie instalować gry?', properties: ['openDirectory', 'createDirectory'] });
  if (r.canceled) return false;
  stan.ustawienia.folderGier = r.filePaths[0]; zapisz();
});
polecenie('aktualizujLauncher', async () => {
  const l = wydanie?.launcher; if (!l || !nowszy(l.wersja, app.getVersion())) throw new Error('Masz najnowszą wersję launchera.');
  if (dziala.size) throw new Error('Najpierw zamknij grę.');
  const plik = path.join(app.getPath('temp'), `Border-Launcher-${l.wersja}.exe`);
  await zPraca('launcher', (postep, sygnal) => sciagnij(l, plik, postep, sygnal));
  if (TEST) return plik;
  spawn(plik, [], { detached: true, stdio: 'ignore' }).unref(); konczy = true; setTimeout(() => app.quit(), 500);
});
ipcMain.on('okno', (e, co) => {
  if (e.sender !== okno?.webContents) return;
  if (co === 'min') okno.minimize();
  if (co === 'max') okno.isMaximized() ? okno.unmaximize() : okno.maximize();
  if (co === 'zamknij') okno.close();
});

// ---------- okno i ikona przy zegarze ----------
function pokaz() { if (!okno || okno.isDestroyed()) return; if (okno.isMinimized()) okno.restore(); okno.show(); okno.focus(); }
function ikonaWZasobniku() {
  if (!stan.ustawienia.zasobnik) { zasobnik?.destroy(); zasobnik = null; return; }
  if (zasobnik) return;
  zasobnik = new Tray(nativeImage.createFromPath(path.join(__dirname, 'ikona.png')).resize({ width: 32, height: 32 }));
  zasobnik.setToolTip('Border Launcher'); zasobnik.on('click', pokaz);
  zasobnik.setContextMenu(Menu.buildFromTemplate([
    ...katalog.gry.map(g => ({ label: 'Graj: ' + g.tytul, click: () => graj(g.id).then(wyslij, e => { pokaz(); okno.webContents.send('blad', e.message); }) })),
    { type: 'separator' }, { label: 'Otwórz launcher', click: pokaz }, { label: 'Zakończ', click: () => { konczy = true; app.quit(); } }]));
}
const zeSkrotu = argv => { const a = argv.find(x => x.startsWith('--graj=')); if (a) graj(a.slice(7)).then(wyslij, e => { pokaz(); okno.webContents.send('blad', e.message); }); return !!a; };

if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on('second-instance', (_, argv) => { if (!zeSkrotu(argv)) pokaz(); });
  app.on('before-quit', () => { konczy = true; });
  app.whenReady().then(async () => {
    session.defaultSession.setPermissionRequestHandler((_, __, cb) => cb(false));
    okno = new BrowserWindow({
      width: 1280, height: 800, minWidth: 1000, minHeight: 640, frame: false, show: false, backgroundColor: '#0f141b', title: 'Border Launcher',
      icon: path.join(__dirname, 'ikona.png'),
      webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false, devTools: !app.isPackaged }
    });
    okno.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    okno.webContents.on('will-navigate', e => e.preventDefault());
    okno.on('close', e => {
      if (stan.ustawienia.zasobnik && !konczy) { e.preventDefault(); okno.hide(); return; }
      if (praca && dialog.showMessageBoxSync(okno, { type: 'question', message: 'Trwa pobieranie. Zamknąć launcher mimo to?', buttons: ['Zostaw otwarty', 'Zamknij'], defaultId: 0, cancelId: 0 }) === 0) { e.preventDefault(); konczy = false; }
    });
    okno.once('ready-to-show', () => okno.show());
    ikonaWZasobniku();
    await sprawdzFoldery().catch(() => {});
    await okno.loadFile(path.join(__dirname, 'ui', 'index.html'));
    zeSkrotu(process.argv);
    wTle(); setInterval(wTle, 3 * 3600e3);
  });
  app.on('window-all-closed', () => app.quit());
}
