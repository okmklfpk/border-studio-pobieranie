// Praca na plikach gry: szukanie, instalacja z ZIP-a, pobieranie aktualizacji.
const fs = require('fs'), fsp = fs.promises, path = require('path'), crypto = require('crypto');
const yauzl = require('yauzl'), { pipeline } = require('stream/promises');

// Rozpakowuje tylko zwykłe pliki i foldery, i tylko do środka wskazanego folderu.
function rozpakuj(zip, cel, postep) {
  const baza = path.resolve(cel) + path.sep;
  return new Promise((ok, zle) => yauzl.open(zip, { lazyEntries: true }, (e, z) => {
    if (e) return zle(new Error('Nie da się otworzyć tego pliku ZIP. Może być uszkodzony lub niedokończony.'));
    const koniec = x => { z.close(); zle(x); };
    let ile = 0;
    z.on('error', () => koniec(new Error('Ten plik ZIP jest uszkodzony.')));
    z.on('end', ok);
    z.on('entry', async w => {
      try {
        const p = path.resolve(cel, w.fileName), tryb = (w.externalFileAttributes >>> 16) & 0o170000;
        if (tryb === 0o120000 || !(p + path.sep).startsWith(baza)) throw new Error('Ten plik ZIP zawiera niedozwolone ścieżki.');
        if (w.fileName.endsWith('/')) await fsp.mkdir(p, { recursive: true });
        else {
          await fsp.mkdir(path.dirname(p), { recursive: true });
          const we = await new Promise((a, b) => z.openReadStream(w, (er, st) => er ? b(er) : a(st)));
          await pipeline(we, fs.createWriteStream(p, { mode: (w.externalFileAttributes >>> 16) & 0o777 || 0o644 }));
        }
        postep?.(Math.floor(++ile / z.entryCount * 100)); z.readEntry();
      } catch (x) { koniec(x); }
    });
    z.readEntry();
  }));
}

const jest = p => fsp.access(p).then(() => true, () => false);

// Folder jest folderem gry, gdy leży w nim plik exe, a obok folder z danymi.
async function toFolderGry(dir, gra) {
  return await jest(path.join(dir, gra.exe)) && await jest(path.join(dir, gra.folderDanych));
}

async function szukajW(dir, gra, glebokosc) {
  if (await toFolderGry(dir, gra)) return dir;
  if (glebokosc <= 0) return null;
  let wpisy;
  try { wpisy = await fsp.readdir(dir, { withFileTypes: true }); } catch { return null; }
  for (const w of wpisy) {
    if (!w.isDirectory() || w.name.startsWith('.') || w.name === 'node_modules') continue;
    const r = await szukajW(path.join(dir, w.name), gra, glebokosc - 1);
    if (r) return r;
  }
  return null;
}

// W dużych folderach (Pobrane, Pulpit) wchodzimy tylko tam, gdzie nazwa pasuje do gry.
async function znajdz(gra, miejsca) {
  const wzor = /naczelne|dowodztwo|border/i;
  for (const m of miejsca) {
    if (await toFolderGry(m, gra)) return m;
    let wpisy;
    try { wpisy = await fsp.readdir(m, { withFileTypes: true }); } catch { continue; }
    for (const w of wpisy) {
      if (!w.isDirectory() || !wzor.test(w.name)) continue;
      const r = await szukajW(path.join(m, w.name), gra, 3);
      if (r) return r;
    }
  }
  return null;
}

// Rozpakowuje obok, sprawdza, przenosi zapisy i dopiero wtedy podmienia folder.
async function zainstalujZip(zip, gra, folderGier, staryFolder, postep) {
  await fsp.mkdir(folderGier, { recursive: true });
  const cel = path.join(folderGier, gra.id);
  const tmp = path.join(folderGier, `.${gra.id}-nowa`), stara = path.join(folderGier, `.${gra.id}-stara`);
  await fsp.rm(tmp, { recursive: true, force: true });
  try {
    await rozpakuj(zip, tmp, postep);
    const zrodlo = await szukajW(tmp, gra, 3);
    if (!zrodlo) throw new Error('W tym pliku ZIP nie ma gry ' + gra.tytul + '.');
    if (staryFolder) {
      const zapisy = path.join(staryFolder, gra.folderDanych, 'Saved');
      if (await jest(zapisy)) await fsp.cp(zapisy, path.join(zrodlo, gra.folderDanych, 'Saved'), { recursive: true });
    }
    if (await jest(cel)) {
      await fsp.rm(stara, { recursive: true, force: true });
      await fsp.rename(cel, stara);
    }
    try { await fsp.rename(zrodlo, cel); }
    catch (e) { if (await jest(stara)) await fsp.rename(stara, cel); throw e; }
    await fsp.rm(stara, { recursive: true, force: true }).catch(() => {});
    return cel;
  } finally {
    await fsp.rm(tmp, { recursive: true, force: true }).catch(() => {});
  }
}

function adresOk(url, test) {
  try { const u = new URL(url); return u.protocol === 'https:' || (test && u.hostname === '127.0.0.1'); } catch { return false; }
}

async function pobierz(url, plik, sha256, postep, sygnal, test) {
  const r = await fetch(url, { signal: sygnal }).catch(e => { if (e.name === 'AbortError') throw e; throw new Error('Brak połączenia z serwerem. Sprawdź internet i spróbuj jeszcze raz.'); });
  if (r.status === 404) throw new Error('Demo nie jest jeszcze dostępne do pobrania. Spróbuj później.');
  if (!r.ok) throw new Error('Serwer odpowiedział błędem ' + r.status + '.');
  if (!adresOk(r.url, test)) throw new Error('Link prowadzi pod niezabezpieczony adres.');
  if (/text\/html/i.test(r.headers.get('content-type') || '')) throw new Error('Link prowadzi do strony, a nie do pliku ZIP z demem.');
  const razem = Number(r.headers.get('content-length')) || 0, suma = crypto.createHash('sha256');
  await fsp.mkdir(path.dirname(plik), { recursive: true });
  const f = await fsp.open(plik, 'w');
  let ile = 0;
  try {
    for await (const c of r.body) { suma.update(c); await f.writeFile(c); ile += c.length; postep(ile, razem); }
  } finally { await f.close(); }
  if (razem && ile !== razem) throw new Error('Pobieranie zostało przerwane. Spróbuj jeszcze raz.');
  const hex = suma.digest('hex');
  if (sha256 && hex !== String(sha256).toLowerCase()) {
    await fsp.rm(plik, { force: true });
    throw new Error('Pobrany plik jest uszkodzony. Spróbuj jeszcze raz.');
  }
  return hex;
}

async function sumaPliku(plik) {
  const h = crypto.createHash('sha256');
  for await (const c of fs.createReadStream(plik)) h.update(c);
  return h.digest('hex');
}

async function rozmiar(dir) {
  let ile = 0;
  for (const w of await fsp.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const p = path.join(dir, w.name);
    if (w.isDirectory()) ile += await rozmiar(p);
    else if (w.isFile()) ile += (await fsp.stat(p).catch(() => ({ size: 0 }))).size;
  }
  return ile;
}

// Kopie zapisów: osobny folder na każdą kopię, nazwa = data, godzina i powód.
const NAZWA_KOPII = /^\d{4}-\d\d-\d\d_\d\d-\d\d-\d\d(-\d+)?_(reczna|auto|przed)$/;
const folderZapisow = (folder, gra) => path.join(folder, gra.folderDanych, 'Saved', 'SaveGames');
async function listaKopii(baza) {
  const r = [];
  for (const w of await fsp.readdir(baza, { withFileTypes: true }).catch(() => []))
    if (w.isDirectory() && NAZWA_KOPII.test(w.name)) r.push({ nazwa: w.name, rodzaj: w.name.split('_').pop(), rozmiar: await rozmiar(path.join(baza, w.name)) });
  return r.sort((a, b) => b.nazwa.localeCompare(a.nazwa));
}
async function zrobKopie(folder, gra, baza, rodzaj) {
  const z = folderZapisow(folder, gra);
  if (!(await fsp.readdir(z).catch(() => [])).length) return null;
  const d = new Date(), p = n => String(n).padStart(2, '0');
  const czas = `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}_${p(d.getHours())}-${p(d.getMinutes())}-${p(d.getSeconds())}`;
  let nazwa = `${czas}_${rodzaj}`;
  for (let i = 2; await jest(path.join(baza, nazwa)); i++) nazwa = `${czas}-${i}_${rodzaj}`;
  await fsp.mkdir(baza, { recursive: true });
  await fsp.cp(z, path.join(baza, nazwa), { recursive: true });
  if (rodzaj === 'auto') for (const k of (await listaKopii(baza)).filter(k => k.rodzaj === 'auto').slice(10)) await fsp.rm(path.join(baza, k.nazwa), { recursive: true, force: true });
  return nazwa;
}
async function przywrocKopie(folder, gra, baza, nazwa) {
  if (!NAZWA_KOPII.test(nazwa) || !await jest(path.join(baza, nazwa))) throw new Error('Nie ma takiej kopii.');
  const z = folderZapisow(folder, gra), tmp = z + '.nowe', stare = z + '.stare';
  await zrobKopie(folder, gra, baza, 'przed');
  await fsp.rm(tmp, { recursive: true, force: true }); await fsp.rm(stare, { recursive: true, force: true });
  await fsp.cp(path.join(baza, nazwa), tmp, { recursive: true });
  if (await jest(z)) await fsp.rename(z, stare);
  try { await fsp.rename(tmp, z); } catch (e) { if (await jest(stare)) await fsp.rename(stare, z); throw e; }
  await fsp.rm(stare, { recursive: true, force: true }).catch(() => {});
}

// Gra sama eksportuje decyzje do pliku JSON. Bierzemy z niego tylko to, co znamy.
async function decyzje(folder, gra) {
  try {
    const j = JSON.parse(await fsp.readFile(path.join(folderZapisow(folder, gra), 'ND_DecyzjeDema.json'), 'utf8'));
    const fakty = (Array.isArray(j.facts) ? j.facts : []).filter(f => typeof f === 'string');
    const zaufanie = Object.entries(gra.postacie || {}).filter(([k]) => Number.isFinite(j.trust?.[k])).map(([k, n]) => ({ kto: n, ile: Math.max(0, Math.min(100, Math.round(j.trust[k]))) }));
    const pokoje = fakty.filter(f => f.startsWith('Fakt.Pokoj.')).length;
    return { zaufanie, pokoje, decyzje: fakty.length - pokoje };
  } catch { return null; }
}

module.exports = { rozpakuj, jest, toFolderGry, szukajW, znajdz, zainstalujZip, pobierz, adresOk, sumaPliku, rozmiar, listaKopii, zrobKopie, przywrocKopie, decyzje, NAZWA_KOPII };
