// Testy na działającym launcherze (Linux, atrapa gry i lokalny serwer).
import { _electron } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http'; import crypto from 'node:crypto'; import { execFileSync as x } from 'node:child_process';
const T = '/tmp/bt', ZDJ = process.env.ZDJECIA; fs.rmSync(T, { recursive: true, force: true }); fs.mkdirSync(T + '/pobrane', { recursive: true });
let bledy = 0; const ok = (n, w) => { if (!w) bledy++; console.log(w ? '  ok ' : 'BŁĄD', n); };
const SG = '/NaczelneDowodztwo/Saved/SaveGames';
const gra = (d, s) => { fs.mkdirSync(d + '/NaczelneDowodztwo', { recursive: true }); fs.writeFileSync(d + '/NaczelneDowodztwo.exe', `#!/bin/sh\n# ${s}\necho "$@" > parametry.txt\nsleep 4\n`, { mode: 0o755 }); };
const zapis = (d, t) => { fs.mkdirSync(d + SG, { recursive: true }); fs.writeFileSync(d + SG + '/zapis.sav', t); fs.writeFileSync(d + SG + '/ND_DecyzjeDema.json', JSON.stringify({ facts: ['Fakt.A', 'Fakt.B', 'Fakt.Pokoj.C'], trust: { Radecki: 70, Lewandowski: 20, Obcy: 9 } })); };
const zipuj = (z, d) => x('zip', ['-qry', z, '.'], { cwd: d }), suma = b => crypto.createHash('sha256').update(b).digest('hex');
gra(T + '/v2/NaczelneDowodztwo-demo', 'v2'); zipuj(T + '/v2.zip', T + '/v2');
fs.mkdirSync(T + '/zly'); fs.symlinkSync('/etc', T + '/zly/NaczelneDowodztwo'); fs.writeFileSync(T + '/zly/NaczelneDowodztwo.exe', 'x'); zipuj(T + '/zly.zip', T + '/zly');
x('python3', ['-c', `import zipfile;z=zipfile.ZipFile('${T}/trav.zip','w');z.writestr('../../uciekl.txt','x');z.close()`]); fs.writeFileSync(T + '/smiec.zip', 'to nie zip');
const dane = fs.readFileSync(T + '/v2.zip'), dobra = suma(dane), setup = Buffer.from('#!/bin/sh\n'); let sumaDemo = dobra, brakWydania = false;
const srv = http.createServer((q, r) => {
  const B = `http://127.0.0.1:${srv.address().port}`, a = (name, b, s) => ({ name, state: 'uploaded', size: b.length, digest: 'sha256:' + (s || suma(b)), created_at: '2027-01-02T10:00:00Z', browser_download_url: `${B}/${name}` }), opis = Buffer.from('{"wersja":"9.1.0"}');
  if (q.url === '/k.json') return r.end(JSON.stringify({ aktualnosci: [{ data: '2027-01-02', tytul: '<b>Test</b>', tekst: 'Wpis z serwera', obraz: 'http://zly/x.png' }, { data: 'zła' }] }));
  if (q.url === '/w.json') { if (brakWydania) { r.statusCode = 500; return r.end(); } return r.end(JSON.stringify({ assets: [a('NaczelneDowodztwo-demo.zip', dane, sumaDemo), a('Border-Launcher-Setup.exe', setup), a('launcher.json', opis)] })); }
  if (q.url === '/launcher.json') return r.end(opis);
  if (q.url === '/Border-Launcher-Setup.exe') return r.end(setup);
  if (q.url === '/brak') { r.statusCode = 404; return r.end(); }
  if (q.url === '/strona') { r.setHeader('content-type', 'text/html'); return r.end('<h1>x</h1>'); }
  if (q.url === '/wolno') { r.setHeader('content-length', 9e8); const i = setInterval(() => r.write(Buffer.alloc(3e6)), 60); return q.on('close', () => clearInterval(i)); }
  r.setHeader('content-length', dane.length); r.end(dane);
}).listen(0, '127.0.0.1'); await new Promise(r => srv.once('listening', r));
const B = `http://127.0.0.1:${srv.address().port}`;
const start = async (n, siec = {}) => { const a = await _electron.launch({ executablePath: 'node_modules/electron/dist/electron', args: ['--no-sandbox', 'app', ...(siec.args || [])], env: { ...process.env, BORDER_TEST: '1', BORDER_DANE: T + '/' + n, BORDER_POBRANE: T + '/pobrane', BORDER_KANAL: siec.k || '', BORDER_WYDANIE: siec.w || '' } }); const w = await a.firstWindow(); w.on('pageerror', e => { bledy++; console.log('JS', e.message); }); w.on('console', m => { if (m.type() === 'error') { bledy++; console.log('KONSOLA', m.text()); } }); await w.waitForSelector('#biblioteka .hero'); await w.waitForTimeout(700); return [a, w]; };
const wybierz = (a, p) => a.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: !p, filePaths: p ? [p] : [] }); }, p);
const akcje = w => w.$$eval('#g-akcje button', b => b.map(x => x.textContent)), blad = async w => { await w.waitForSelector('#blad:not([hidden])'); return w.textContent('#blad span'); };
const strona = async (w, k) => { await w.click('#moje button'); if (k) await w.click(`#gh-z >> text="${k}"`); await w.waitForTimeout(150); };
const link = (n, l) => { fs.mkdirSync(T + '/' + n, { recursive: true }); fs.writeFileSync(T + `/${n}/demo.txt`, 'Komentarz\r\n' + l + '\r\n'); };
const stan = n => JSON.parse(fs.readFileSync(T + `/${n}/stan.json`, 'utf8')); const G = 'naczelne-dowodztwo', LIB = n => T + `/${n}/Border Studio/Gry/${G}`;
let licz = 0; const foto = async (w, n) => { if (ZDJ) { await w.waitForTimeout(400); await w.screenshot({ path: `${ZDJ}/${String(++licz).padStart(2, '0')}-${n}.png` }); } };
const kopie = n => { try { return fs.readdirSync(T + `/${n}/Kopie/${G}`).sort(); } catch { return []; } };

console.log('Bez gry'); let [a, w] = await start('d1'); await foto(w, 'biblioteka-pusta'); await strona(w);
ok('proponuje pobranie i dodanie', (await akcje(w)).join() === 'Pobierz demo,Wskaż folder,Z pliku ZIP,Szukaj na dysku');
await w.locator('button:visible', { hasText: 'Szukaj na dysku' }).first().click(); ok('mówi, że nie znalazł', (await blad(w)).includes('Nie znalazłem'));
await w.locator('button:visible', { hasText: 'Pobierz demo' }).first().click(); await w.waitForTimeout(200); ok('bez linku mówi wprost', (await blad(w)).includes('nie ma jeszcze linku'));
for (const [n, t] of [['zly.zip', 'niedozwolone'], ['trav.zip', 'ZIP'], ['smiec.zip', 'Nie da się otworzyć']]) { await wybierz(a, T + '/' + n); await w.locator('button:visible', { hasText: 'Z pliku ZIP' }).first().click(); await w.waitForTimeout(700); const b = await blad(w); ok(`odrzuca ${n}: ${b}`, b.includes(t)); }
ok('nic nie wyszło poza folder', !fs.existsSync(T + '/d1/Border Studio/uciekl.txt') && !fs.existsSync(T + '/uciekl.txt') && !fs.existsSync(T + '/d1/uciekl.txt'));
await wybierz(a, T + '/v2.zip'); await w.locator('button:visible', { hasText: 'Z pliku ZIP' }).first().click(); await w.waitForSelector('#g-akcje >> text="Graj"'); ok('instaluje z ZIP i zna sumę', fs.existsSync(LIB('d1') + '/NaczelneDowodztwo.exe') && stan('d1').gry[G].suma === dobra); await a.close();

console.log('Sklep'); [a, w] = await start('d2'); await w.click('[data-widok=sklep]'); await foto(w, 'sklep');
ok('trzy pozycje', await w.locator('#sklep .karta').count() === 3); await w.click('#sklep .chip >> text=Dodatki'); ok('filtr dodatków', await w.locator('#sklep .karta').count() === 1); await w.click('#sklep .chip >> text=Wszystko');
await w.fill('#sklep .szukaj', 'tapety'); await w.waitForTimeout(100); ok('szukanie', await w.locator('#sklep .karta').count() === 1 && await w.evaluate(() => document.activeElement.className === 'szukaj')); await w.fill('#sklep .szukaj', '');
await w.click('#sklep .karta:has-text("Pełna wersja") .serce'); await w.waitForTimeout(150); ok('lista życzeń zapisana', stan('d2').zyczenia.join() === 'nd-pelna'); await w.click('#sklep .chip >> text=Lista życzeń'); ok('filtr życzeń', await w.locator('#sklep .karta').count() === 1); await w.click('#sklep .chip >> text=Wszystko');
await w.click('#sklep .karta:has-text("Pełna wersja") .o'); await foto(w, 'produkt'); ok('pełnej gry nie da się pobrać', !(await w.textContent('.kup')).includes('Pobierz')); await w.locator('button:visible', { hasText: 'Wróć do sklepu' }).first().click();
await w.click('#sklep .karta:has-text("Tapety") >> text=Pobierz tapety'); await blad(w); ok('tapety zapisane', fs.readdirSync(T + '/d2/Border Studio').length === 3); await a.close();

console.log('Granie'); const M = T + '/pobrane/NaczelneDowodztwo-demo/NaczelneDowodztwo-demo'; gra(M, 'v1'); zapis(M, 'MOJ');
fs.mkdirSync(T + '/d3'); fs.writeFileSync(T + '/d3/stan.json', JSON.stringify({ ustawienia: { minimalizuj: false }, gry: { [G]: { folder: null, wersja: null, sekundy: 100, ostatnio: '2026-12-30T10:00:00Z' } } }));
[a, w] = await start('d3'); ok('czyta dane ze starszej wersji', (await w.textContent('.staty')).includes('1 min')); await strona(w); ok('sam znalazł grę', (await akcje(w))[0] === 'Graj');
await w.click('#gh-z >> text=Opcje gry'); await w.fill('input[aria-label="Parametry uruchamiania"]', '-windowed "-x=a b"'); await w.press('input[aria-label="Parametry uruchamiania"]', 'Enter'); await foto(w, 'opcje'); await w.waitForTimeout(200);
await w.click('#g-akcje .graj'); await w.waitForTimeout(700); ok('gra działa', (await akcje(w))[0] === 'Gra działa' && (await w.textContent('#moje')).includes('Gra działa')); ok('parametry dotarły do gry', fs.readFileSync(M + '/parametry.txt', 'utf8').trim() === '-windowed -x=a b'); ok('kopia przed grą', kopie('d3').length === 1 && kopie('d3')[0].endsWith('_auto'));
await w.waitForTimeout(4500); let s = stan('d3').gry[G]; ok(`liczy czas: ${s.sekundy} s, sesja ${s.sesje[0].s} s`, Math.abs(s.sekundy - 104) <= 1 && Math.abs(s.sesje[0].s - 4) <= 1 && (await akcje(w))[0] === 'Graj');
await w.click('#gh-z >> text=Statystyki'); await foto(w, 'statystyki'); ok('zaufanie postaci', (await w.textContent('.zauf')) === 'gen. Radecki70Lewandowski20'); ok('decyzje i pokoje', (await w.textContent('#gh-c')).includes('Podjęte decyzje: 2. Odwiedzone pomieszczenia: 1'));
await w.click('#gh-z >> text=Zapisy'); await w.locator('button:visible', { hasText: 'Zrób kopię teraz' }).first().click(); await blad(w); zapis(M, 'ZEPSUTY'); await w.locator('.lista li', { hasText: 'Kopia ręczna' }).locator('text=Przywróć').click(); await foto(w, 'zapisy'); await w.click('#q-tak'); await w.waitForTimeout(500);
ok('przywraca zapisy', fs.readFileSync(M + SG + '/zapis.sav', 'utf8') === 'MOJ'); const pk = kopie('d3').find(k => k.endsWith('_przed')); ok('najpierw kopiuje obecne', pk && fs.readFileSync(`${T}/d3/Kopie/${G}/${pk}/zapis.sav`, 'utf8') === 'ZEPSUTY');
const ile = kopie('d3').length; await w.locator('.lista li').first().locator('text=Usuń').click(); await w.click('#q-nie'); await w.waitForTimeout(150); ok('anulowanie nic nie usuwa', kopie('d3').length === ile); await w.locator('.lista li').first().locator('text=Usuń').click(); await w.click('#q-tak'); await w.waitForTimeout(300); ok('usuwa kopię', kopie('d3').length === ile - 1);
await w.click('#gh-z >> text=Przegląd'); await foto(w, 'gra'); await w.click('[data-widok=biblioteka]'); await foto(w, 'biblioteka'); await w.click('[data-widok=aktualnosci]'); await foto(w, 'aktualnosci');
await w.click('[data-widok=ustawienia]'); await w.fill('#u-nazwa', 'Jan'); await w.press('#u-nazwa', 'Enter'); await w.click('[aria-label="Kolor granatowy"]'); await w.click('[data-u=animacje]'); await w.waitForTimeout(200); await foto(w, 'ustawienia'); s = stan('d3'); ok('ustawienia zapisane', s.profil.nazwa === 'Jan' && s.ustawienia.akcent === 'granatowy' && !s.ustawienia.animacje && await w.textContent('#nazwa') === 'Jan');
await strona(w, 'Opcje gry'); await w.locator('.op', { hasText: 'Usuń z biblioteki' }).locator('button').click(); await w.waitForTimeout(300); ok('usuwa z biblioteki, pliki zostają', fs.existsSync(M + '/NaczelneDowodztwo.exe') && (await akcje(w))[0] === 'Pobierz demo'); await a.close();
[a, w] = await start('d3'); await strona(w); ok('po restarcie nie dodaje sam usuniętej', (await akcje(w))[0] === 'Pobierz demo'); await wybierz(a, T + '/pobrane'); await w.locator('button:visible', { hasText: 'Wskaż folder' }).first().click(); await w.waitForSelector('#g-akcje >> text="Graj"'); ok('wskazanie folderu', true); await a.close();
[a, w] = await start('d3', { args: ['--graj=' + G] }); await w.waitForTimeout(500); await strona(w); ok('skrót uruchamia grę', (await akcje(w))[0] === 'Gra działa'); await a.close();

console.log('Aktualizacje'); link('d4', B + '/v2.zip'); const siec = { k: B + '/k.json', w: B + '/w.json' }; [a, w] = await start('d4', siec);
ok('nie rusza gry z własnego folderu gracza', !(await w.textContent('#moje')).includes('aktualizacja')); ok('widzi nowy launcher', (await w.textContent('#nowy-launcher')) === 'Nowy launcher 9.1.0');
await w.click('[data-widok=aktualnosci]'); ok('wpis z serwera jako tekst, bez obcego obrazu', (await w.textContent('#news h3')) === '<b>Test</b>' && (await w.getAttribute('#news img', 'src')) === 'img/border.jpg');
await strona(w, 'Opcje gry'); await w.locator('.op', { hasText: 'Pobierz demo ponownie' }).locator('button').click(); await w.waitForFunction(() => document.querySelector('#gh-c').textContent.includes('Border Studio')); await w.waitForTimeout(300);
ok('nowa wersja na miejscu, zapis przeniesiony', fs.readFileSync(LIB('d4') + '/NaczelneDowodztwo.exe', 'utf8').includes('v2') && fs.readFileSync(LIB('d4') + SG + '/zapis.sav', 'utf8') === 'MOJ'); ok('stary folder nietknięty', fs.existsSync(M + '/NaczelneDowodztwo.exe')); ok('sprząta po sobie', fs.readdirSync(path.dirname(LIB('d4'))).length === 1);
await w.click('[data-widok=pobieranie]'); await w.locator('button:visible', { hasText: 'Zainstaluj' }).first().click(); await w.waitForTimeout(500); ok('pobiera instalator launchera', fs.existsSync('/tmp/Border-Launcher-9.1.0.exe')); await a.close();
let st = stan('d4'); st.gry[G].suma = '1'.repeat(64); fs.writeFileSync(T + '/d4/stan.json', JSON.stringify(st)); [a, w] = await start('d4', siec);
ok('wykrywa nowe demo', (await w.textContent('#moje')).includes('Jest aktualizacja') && await w.textContent('[data-licz=pobieranie]') === '2'); await w.click('[data-widok=pobieranie]'); await foto(w, 'pobieranie'); await w.locator('.lista li', { hasText: 'Naczelne' }).locator('button').click(); await w.waitForFunction(() => document.querySelector('[data-licz=pobieranie]').textContent === '1'); ok('aktualizuje', stan('d4').gry[G].suma === dobra && stan('d4').gry[G].wersja === '2027-01-02'); await a.close();
st = stan('d4'); delete st.gry[G].suma; st.ustawienia.autoAktualizacja = true; fs.writeFileSync(T + '/d4/stan.json', JSON.stringify(st)); [a, w] = await start('d4', siec); await w.waitForTimeout(1200); ok('gra ze starszego launchera aktualizuje się sama', stan('d4').gry[G].suma === dobra); await a.close();

console.log('Błędy pobierania'); fs.rmSync(T + '/pobrane', { recursive: true }); fs.mkdirSync(T + '/pobrane'); link('d5', B + '/v2.zip'); sumaDemo = '0'.repeat(64); [a, w] = await start('d5', { w: B + '/w.json' }); await strona(w);
await w.click('#g-akcje .graj'); ok('zła suma kontrolna', (await blad(w)).includes('uszkodzony') && !fs.existsSync(LIB('d5'))); brakWydania = true; await a.close(); [a, w] = await start('d5', { w: B + '/w.json' }); await strona(w);
for (const [l, t] of [['/strona', 'do strony'], ['/brak', 'nie jest jeszcze dostępne']]) { link('d5', B + l); await w.click('#g-akcje .graj'); await w.waitForTimeout(400); ok(t, (await blad(w)).includes(t)); }
link('d5', 'http://example.com/x.zip'); await w.click('#g-akcje .graj'); await w.waitForTimeout(300); ok('odrzuca http', (await blad(w)).includes('nie ma jeszcze linku'));
link('d5', B + '/wolno'); await w.click('#g-akcje .graj'); await w.waitForTimeout(900); await foto(w, 'pasek'); ok('pasek na dole', (await w.textContent('#pd-d')).includes('MB/s')); await w.click('#pasek-dol'); await foto(w, 'w-trakcie'); await w.locator('button:visible', { hasText: 'Przerwij' }).first().click(); ok('przerywanie', (await blad(w)) === 'Przerwano.' && !fs.readdirSync(path.dirname(LIB('d5'))).length);
link('d5', B + '/v2.zip'); await strona(w); await w.click('#g-akcje .graj'); await w.waitForSelector('#g-akcje >> text="Graj"'); ok('działa też, gdy GitHub nie poda wydania', true); await a.close();
srv.close(); console.log(bledy ? `\n${bledy} błędów` : '\nWszystko przeszło'); process.exit(bledy ? 1 : 0);
