const $ = id => document.getElementById(id);
const el = (t, wl = {}, ...dzieci) => { const e = Object.assign(document.createElement(t), wl); e.append(...dzieci); return e; };
let S = null, wybrana = 0, zegar;

const zrob = async (co, ...a) => {
  if (co !== 'stan') $('blad').hidden = true;
  const r = await window.border.zrob(co, ...a);
  if (r.blad) komunikat(r.blad); return r;
};
function komunikat(t, ok) {
  $('blad').className = ok ? 'ok' : ''; $('blad').firstElementChild.textContent = t; $('blad').hidden = false;
  clearTimeout(zegar); zegar = setTimeout(() => $('blad').hidden = true, 9000);
}
$('blad').lastElementChild.onclick = () => $('blad').hidden = true;

const czas = s => s < 60 ? (s ? 'Poniżej minuty' : 'Jeszcze nie grano') : s < 3600 ? Math.floor(s / 60) + ' min' : Math.floor(s / 3600) + ' godz. ' + Math.floor(s % 3600 / 60) + ' min';
const dzien = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
const mb = b => b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1e6)) + ' MB';

const btn = (tekst, fn, klasa = '', wyl = false) => el('button', { className: 'btn ' + klasa, textContent: tekst, onclick: fn, disabled: wyl });
// Przebudowuje listę tylko wtedy, gdy coś się zmieniło, żeby nie gubić fokusu klawiatury.
function wstaw(cel, klucz, robie) { if (cel.dataset.k === klucz) return; cel.dataset.k = klucz; cel.replaceChildren(...robie()); }

function rysuj() {
  const g = S.gry[wybrana], p = S.praca?.id === g.id ? S.praca : null, zajety = !!S.praca;
  document.body.classList.toggle('spokoj', !S.ustawienia.animacje);
  $('wersja').textContent = 'Wersja ' + S.wersja;
  $('g-stan').textContent = g.stan; $('g-tytul').textContent = g.tytul; $('g-opis').textContent = g.opis;
  $('lista').hidden = S.gry.length < 2;
  wstaw($('lista'), S.gry.map(x => x.id) + '|' + wybrana, () => S.gry.map((x, i) => { const b = el('button', { textContent: x.tytul, onclick: () => { wybrana = i; rysuj(); } }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', i === wybrana); return b; }));
  wstaw($('g-akcje'), JSON.stringify([g.id, !!g.folder, g.dziala, g.nowa, zajety, g.demo]), () => {
    const a = [];
    if (g.folder) {
      a.push(btn(g.dziala ? 'Gra działa' : 'Graj', () => zrob('graj', g.id), 'g graj', g.dziala || !!p));
      if (g.nowa) a.push(btn(`Aktualizuj do ${g.nowa.wersja}` + (g.nowa.rozmiar ? ` (${mb(g.nowa.rozmiar)})` : ''), () => zrob('aktualizuj', g.id), '', zajety || g.dziala));
      a.push(btn('Sterowanie', pokazInfo), btn('Folder gry', () => zrob('folder', g.id)));
      if (!g.nowa) a.push(btn('Pobierz demo ponownie', () => zrob('pobierz', g.id), '', zajety || g.dziala));
    } else {
      a.push(btn('Pobierz demo' + (g.nowa?.rozmiar ? ` (${mb(g.nowa.rozmiar)})` : ''), () => zrob('pobierz', g.id), 'g graj', zajety));
      a.push(btn('Wskaż folder gry', () => zrob('wskaz', g.id), '', zajety),
        btn('Zainstaluj z pliku ZIP', () => zrob('zip', g.id), '', zajety),
        btn('Szukaj na komputerze', async () => { const r = await zrob('szukaj', g.id); if (r.ok) komunikat('Znalazłem grę. Możesz grać.', true); }, '', zajety));
    }
    return a;
  });
  $('g-praca').hidden = !p;
  if (p) {
    $('p-etap').textContent = p.etap + (p.procent == null ? '' : ` ${p.procent}%`) + (p.ile ? ` (${p.ile})` : '');
    $('p-pasek').className = p.procent == null ? 'nw' : ''; $('p-pasek').style.width = p.procent == null ? '' : p.procent + '%';
    $('p-stop').hidden = p.etap !== 'Pobieranie';
  }
  const dane = [['Czas gry', czas(g.sekundy)], ['Ostatnio grane', g.ostatnio ? dzien(g.ostatnio) : 'Nigdy'], ['Wersja', g.folder ? g.wersja || 'Robocza' : 'Brak'], ['Na dysku', g.folder || 'Nie znaleziono gry']];
  wstaw($('g-dane'), JSON.stringify(dane), () => dane.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b, title: b }))));
  wstaw($('news'), JSON.stringify(S.aktualnosci), () => S.aktualnosci.map(n => el('li', {}, el('img', { src: n.obraz, alt: '' }), el('div', {}, el('time', { textContent: dzien(n.data), dateTime: n.data }), el('h3', { textContent: n.tytul }), el('p', { textContent: n.tekst })))));
  opcje(g);
}
function opcje(g) {
  const u = S.ustawienia;
  wstaw($('opcje'), JSON.stringify([u, g.folder, g.dziala, S.maKanal]), () => {
    const wiersz = (t, o, k) => el('div', { className: 'op' }, el('div', {}, el('b', { textContent: t }), el('p', { textContent: o })), k);
    const sw = (k, t) => { const b = el('button', { className: 'sw', onclick: async () => { await zrob('ustaw', k, !u[k]); $('opcje').querySelector(`[data-u=${k}]`)?.focus(); } }, el('i')); b.dataset.u = k; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', !!u[k]); b.setAttribute('aria-label', t); return b; };
    const w = (k, t, o) => wiersz(t, o, sw(k, t));
    const r = [
      w('minimalizuj', 'Minimalizuj po uruchomieniu gry', 'Launcher schowa się na pasek i wróci, gdy zamkniesz grę.'),
      w('autostart', 'Uruchamiaj razem z Windows', 'Launcher otworzy się po zalogowaniu do systemu.'),
      w('animacje', 'Animowane tło', 'Mgła i światła w Bibliotece. Wyłącz na słabszym komputerze.'),
      wiersz('Folder na gry', u.folderGier, btn('Zmień', () => zrob('folderGier'))),
      wiersz('Aktualizacje', S.maKanal ? 'Launcher sprawdza je przy każdym uruchomieniu.' : 'Nową wersję gry zainstalujesz przyciskiem Pobierz demo ponownie albo z pliku ZIP.',
        S.maKanal ? btn('Sprawdź teraz', async () => { const r = await zrob('sprawdz'); if (r.ok) komunikat(S.gry.some(x => x.nowa) ? 'Jest nowa wersja. Znajdziesz ją w Bibliotece.' : 'Masz najnowszą wersję.', true); }) : btn('Wybierz ZIP', () => { widok('biblioteka'); zrob('zip', g.id); }))
    ];
    if (g.folder) r.push(wiersz('Usuń ' + g.tytul + ' z biblioteki', 'Pliki gry i zapisy zostaną na dysku.', btn('Usuń', () => zrob('zapomnij', g.id), '', g.dziala)));
    return r;
  });
}
function pokazInfo() {
  const g = S.gry[wybrana];
  $('ster').replaceChildren(...g.sterowanie.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));
  $('wym').textContent = g.wymagania; $('uwagi').textContent = g.uwagi; $('info').showModal();
}
$('info-ok').onclick = () => $('info').close();
$('p-stop').onclick = () => zrob('przerwij');

const karty = [...document.querySelectorAll('[data-widok]')];
function widok(id) { karty.forEach(b => { const on = b.dataset.widok === id; b.setAttribute('aria-selected', on); $(b.dataset.widok).hidden = !on; }); }
karty.forEach(b => b.onclick = () => widok(b.dataset.widok));
document.querySelectorAll('[data-okno]').forEach(b => b.onclick = () => window.border.okno(b.dataset.okno));
widok('biblioteka');
window.border.naStan(s => { S = s; rysuj(); });
zrob('stan').then(r => { if (r.ok) { S = r.ok; rysuj(); } });
