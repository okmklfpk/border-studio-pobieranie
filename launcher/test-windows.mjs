// Test gotowego programu na Windows: atrapa gry, uruchomienie, czas gry, a potem pobranie prawdziwego dema.
import { _electron } from 'playwright-core';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { execFileSync } from 'node:child_process';
let zle = 0; const ok = (n, w) => { if (!w) zle++; console.log(w ? 'ok   ' : 'BŁĄD ', n); };
const pobrane = path.join(os.homedir(), 'Downloads', 'NaczelneDowodztwo-demo', 'NaczelneDowodztwo-demo');
fs.mkdirSync(path.join(pobrane, 'NaczelneDowodztwo'), { recursive: true });
fs.writeFileSync('atrapa.cs', 'class A{[System.STAThread]static void Main(){System.IO.File.WriteAllText("dziala.txt",System.Environment.CurrentDirectory);System.Threading.Thread.Sleep(6000);}}');
execFileSync('C:\\Windows\\Microsoft.NET\\Framework64\\v4.0.30319\\csc.exe', ['/nologo', '/target:winexe', '/out:' + path.join(pobrane, 'NaczelneDowodztwo.exe'), 'atrapa.cs'], { stdio: 'inherit' });
// Instalujemy tak jak gracz, tylko bez okien, i testujemy zainstalowany program.
execFileSync(path.resolve('Border-Launcher-Setup.exe'), ['/S']);
const program = path.join(process.env.LOCALAPPDATA, 'Programs', 'Border Launcher', 'BorderLauncher.exe');
ok('instalator działa', fs.existsSync(program));
ok('jest skrót w menu Start', fs.existsSync(path.join(process.env.APPDATA, 'Microsoft', 'Windows', 'Start Menu', 'Programs', 'Border Launcher.lnk')));
const start = async () => { const a = await _electron.launch({ executablePath: program }); const w = await a.firstWindow(); w.on('pageerror', e => { zle++; console.log('JS', e.message); }); await w.waitForSelector('#g-akcje button'); await w.waitForTimeout(800); return [a, w]; };
const akcje = w => w.$$eval('#g-akcje button', b => b.map(x => x.textContent));
const mini = a => a.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isMinimized());

let [a, w] = await start();
ok('program się uruchamia: ' + await w.textContent('#wersja'), true);
ok('sam znalazł grę w Pobranych', (await akcje(w))[0] === 'Graj');
await w.click('.graj'); await w.waitForTimeout(2000);
ok('gra wystartowała we właściwym folderze', fs.existsSync(path.join(pobrane, 'dziala.txt')) && fs.readFileSync(path.join(pobrane, 'dziala.txt'), 'utf8').toLowerCase() === pobrane.toLowerCase());
ok('launcher się zminimalizował', await mini(a));
await w.waitForTimeout(6500);
ok('po zamknięciu gry launcher wrócił', !(await mini(a)) && (await akcje(w))[0] === 'Graj');
const s = JSON.parse(fs.readFileSync(path.join(process.env.APPDATA, 'Border Launcher', 'stan.json'), 'utf8')).gry['naczelne-dowodztwo'];
ok('czas gry: ' + s.sekundy + ' s', s.sekundy >= 5 && s.sekundy <= 9);
for (const v of [true, false]) { await a.evaluate(({ app }, v) => app.setLoginItemSettings({ openAtLogin: v }), v); ok('start z Windows: ' + v, await a.evaluate(({ app }) => app.getLoginItemSettings().openAtLogin) === v); }

await w.click('text=Pobierz demo ponownie');
await w.waitForFunction(() => { const p = document.querySelector('#g-praca'), b = document.querySelector('#blad'); return !b.hidden || (p.hidden && document.querySelector('#g-dane').textContent.includes('Gry\\')); }, null, { timeout: 900000, polling: 1000 });
const blad = await w.$eval('#blad', b => b.hidden ? '' : b.textContent);
const cel = path.join(process.env.LOCALAPPDATA, 'Border Studio', 'Gry', 'naczelne-dowodztwo');
ok('pobiera i instaluje prawdziwe demo ' + blad, !blad && fs.statSync(path.join(cel, 'NaczelneDowodztwo', 'Binaries', 'Win64', 'NaczelneDowodztwo.exe')).size > 3e8);
ok('można grać', (await akcje(w))[0] === 'Graj');
await w.screenshot({ path: 'windows.png' });
await a.close(); await new Promise(r => setTimeout(r, 2000));
execFileSync(path.resolve('Border-Launcher-Setup.exe'), ['/S']); ok('ponowna instalacja', fs.existsSync(program));
execFileSync(path.join(path.dirname(program), 'Odinstaluj.exe'), ['/S']);
for (let i = 0; i < 30 && fs.existsSync(program); i++) await new Promise(r => setTimeout(r, 1000));
ok('odinstalowanie usuwa launcher', !fs.existsSync(program)); ok('gra i zapisy zostają', fs.existsSync(path.join(cel, 'NaczelneDowodztwo.exe')));
console.log(zle ? `Błędów: ${zle}` : 'Wszystko działa'); process.exit(zle ? 1 : 0);
