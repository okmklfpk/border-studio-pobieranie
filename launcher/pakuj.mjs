// Buduje gotowy folder launchera na Windows: dist/BorderLauncher
import { packager } from '@electron/packager';
import fs from 'node:fs';
const { version } = JSON.parse(fs.readFileSync('app/package.json', 'utf8'));
const elektron = JSON.parse(fs.readFileSync('node_modules/electron/package.json', 'utf8')).version;
const [dir] = await packager({
  dir: 'app', out: 'dist', platform: 'win32', arch: 'x64', electronVersion: elektron, overwrite: true, asar: true,
  icon: 'ikona.ico', name: 'Border Launcher', executableName: 'BorderLauncher', appCopyright: '© 2026 Border Studio',
  win32metadata: { CompanyName: 'Border Studio', FileDescription: 'Border Launcher', ProductName: 'Border Launcher' }
});
for (const f of fs.readdirSync(dir + '/locales')) if (!['pl.pak', 'en-US.pak'].includes(f)) fs.unlinkSync(`${dir}/locales/${f}`);
// Pliki bez rozszerzenia Windows potrafi zablokować przy rozpakowywaniu ZIP-a.
fs.renameSync(dir + '/LICENSE', dir + '/LICENSE.txt');
fs.rmSync(dir + '/version', { force: true });
fs.writeFileSync(dir + '/CzytajTo.txt', '\uFEFF' + `BORDER LAUNCHER ${version}, wersja robocza
Border Studio

JAK URUCHOMIĆ
1. Uruchom BorderLauncher.exe. Pozostałe pliki muszą leżeć obok niego.
2. Kliknij Pobierz demo, a po instalacji Graj.

Jeśli Windows pokaże okno "System Windows ochronił ten komputer", to dlatego, że launcher nie ma podpisu cyfrowego.

Launcher szuka też gry w Pobranych, na Pulpicie i w Dokumentach.
`.replace(/\n/g, '\r\n'));
fs.renameSync(dir, 'dist/BorderLauncher');
fs.writeFileSync('launcher.json', JSON.stringify({ wersja: version }));
fs.writeFileSync('dist/wersja.nsh', `!define WERSJA "${version}"\n`);
console.log('Zbudowano', version);
