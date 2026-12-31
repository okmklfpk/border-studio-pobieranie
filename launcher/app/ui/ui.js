const $ = id => document.getElementById(id);
const el = (t, wl = {}, ...d) => { const { data, aria, ...r } = wl, e = Object.assign(document.createElement(t), r); for (const k in data) e.dataset[k] = data[k]; for (const k in aria) e.setAttribute('aria-' + k, aria[k]); e.append(...d.flat().filter(x => x != null && x !== false)); return e; };
const SVG = { serce: 'M12 20S4 15 4 9.5A4 4 0 0 1 12 8a4 4 0 0 1 8 1.5C20 15 12 20 12 20z' };
const ikona = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('class', 'ik'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', SVG[n]); s.append(p); return s; };
const btn = (tekst, fn, klasa = '', wyl = false) => el('button', { className: 'btn ' + klasa, textContent: tekst, onclick: fn, disabled: wyl });
let S = null, W = { widok: 'biblioteka', filtr: 'wszystko', szukaj: '', polecany: 0, produkt: null, obraz: 0, gra: null, karta: 'przeglad', skad: 'biblioteka' }, zegar;

const zrob = async (co, ...a) => { if (co !== 'stan') $('blad').hidden = true; const r = await window.border.zrob(co, ...a); if (r.blad) komunikat(r.blad); return r; };
function komunikat(t) { $('blad').firstElementChild.textContent = t; $('blad').hidden = false; clearTimeout(zegar); zegar = setTimeout(() => $('blad').hidden = true, 9000); }
$('blad').lastElementChild.onclick = () => $('blad').hidden = true;
function zapytaj(t, o, tak) { $('q-t').textContent = t; $('q-o').textContent = o; $('q-tak').textContent = tak; const d = $('pytanie'); d.returnValue = ''; d.showModal(); return new Promise(ok => { d.onclose = () => ok(d.returnValue === 'tak'); $('q-tak').onclick = () => d.close('tak'); $('q-nie').onclick = () => d.close(); }); }

// ---------- formaty ----------
const czas = s => s < 60 ? (s ? 'Poniżej minuty' : '0 min') : s < 3600 ? Math.floor(s / 60) + ' min' : Math.floor(s / 3600) + ' godz. ' + Math.floor(s % 3600 / 60) + ' min';
const dzien = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' });
const dzienKrotko = d => new Date(d.length === 10 ? d + 'T12:00' : d).toLocaleDateString('pl-PL', { day: 'numeric', month: 'long' });
const mb = b => b >= 1e9 ? (b / 1e9).toFixed(1).replace('.', ',') + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
const ileCzasu = s => !isFinite(s) ? '' : s < 60 ? 'mniej niż minuta' : 'około ' + Math.round(s / 60) + ' min';
const dataLok = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

// Podmienia zawartość tylko wtedy, gdy coś się zmieniło, i oddaje fokus klawiatury temu samemu przyciskowi.
function wstaw(cel, klucz, robie) {
  const k = JSON.stringify(klucz); if (cel._k === k) return; cel._k = k;
  const f = cel.contains(document.activeElement) ? document.activeElement : null, poz = f && [...cel.querySelectorAll('button,input')].indexOf(f), kur = f?.selectionStart, y = cel.scrollTop;
  cel.replaceChildren(...[robie()].flat().filter(Boolean));
  if (f) { const n = cel.querySelectorAll('button,input')[poz]; n?.focus({ preventScroll: true }); if (n?.type === 'text' && kur != null) n.setSelectionRange(kur, kur); }
  cel.scrollTop = y;
}
const gra = id => S.gry.find(g => g.id === id);
const praca = id => S.praca?.id === id ? S.praca : null;
const stanGry = g => g.dziala ? 'Gra działa' : praca(g.id) ? S.praca.etap : g.nowa ? 'Jest aktualizacja' : g.folder ? 'Zainstalowana' : 'Nie zainstalowano';

// ---------- nawigacja ----------
function idz(widok, zmiany = {}) {
  Object.assign(W, { widok }, zmiany);
  document.querySelectorAll('main>section').forEach(s => s.hidden = s.id !== widok);
  const m = { produkt: 'sklep', gra: 'biblioteka' }[widok] || widok;
  document.querySelectorAll('nav button').forEach(b => b.dataset.widok === m ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  rysuj(); $(widok).scrollTop = 0;
}
document.querySelectorAll('nav button').forEach((b, i) => { b.onclick = () => idz(b.dataset.widok); b.title = 'Ctrl+' + (i + 1); });
addEventListener('keydown', e => { if (e.ctrlKey && /^[1-5]$/.test(e.key)) { e.preventDefault(); document.querySelectorAll('nav button')[e.key - 1].click(); } });
const otworzGre = (id, karta = 'przeglad') => idz('gra', { gra: id, karta });
const otworzProdukt = id => idz('produkt', { produkt: id, obraz: 0 });

// ---------- przyciski gry ----------
function przyciskGry(g, duzy) {
  const p = praca(g.id), k = duzy ? 'g graj' : 'g m';
  if (g.dziala) return btn('Gra działa', null, k, true);
  if (p) return btn(p.procent == null ? p.etap : `${p.etap} ${p.procent}%`, () => idz('pobieranie'), duzy ? 'graj' : 'm');
  if (g.folder) return btn('Graj', () => zrob('graj', g.id), k);
  return btn(duzy ? 'Pobierz demo' : 'Pobierz', () => pobierz(g.id), k, !!S.praca);
}
async function pobierz(id) { const r = await zrob('pobierz', id); return r.ok; }

// ---------- sklep ----------
function serce(p) { const jest = S.zyczenia.includes(p.id); return el('button', { className: 'serce', title: jest ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń', onclick: () => zrob('zyczenie', p.id), aria: { pressed: jest, label: 'Lista życzeń: ' + p.tytul } }, ikona('serce')); }
function kupno(p, duzy) {
  if (p.pliki) return btn('Pobierz tapety', async () => { const r = await zrob('tapety'); if (r.ok) komunikat('Tapety są w folderze Obrazy, w podfolderze Border Studio.'); }, 'g ' + (duzy ? '' : 'm'));
  if (p.gra) { const g = gra(p.gra); return g.folder || praca(g.id) ? btn(duzy ? 'Pokaż w bibliotece' : 'W bibliotece', () => otworzGre(g.id), duzy ? '' : 'm') : btn(duzy ? 'Pobierz demo' : 'Pobierz', () => { otworzGre(g.id); pobierz(g.id); }, 'g ' + (duzy ? '' : 'm'), !!S.praca); }
  const jest = S.zyczenia.includes(p.id); return duzy ? btn(jest ? 'Na liście życzeń' : 'Dodaj do listy życzeń', () => zrob('zyczenie', p.id), jest ? '' : 'g') : null;
}
const karta = p => el('article', { className: 'karta' }, el('button', { className: 'o', onclick: () => otworzProdukt(p.id), aria: { label: p.tytul } }, el('img', { src: p.obraz, alt: '' })),
  el('div', { className: 't' }, el('h3', { textContent: p.tytul }), el('p', { textContent: p.krotko }), el('div', { className: 'd' }, el('b', { textContent: p.cena }), el('div', { style: 'display:flex;gap:8px' }, kupno(p), serce(p)))));
function sklep() {
  const pol = S.sklep.filter(p => p.typ === 'gra'), p = pol[W.polecany % pol.length];
  const t = W.szukaj.trim().toLowerCase(), f = { wszystko: () => true, gra: x => x.typ === 'gra', dodatek: x => x.typ === 'dodatek', zyczenia: x => S.zyczenia.includes(x.id) }[W.filtr];
  wstaw($('sklep'), [W.filtr, W.szukaj, W.polecany, S.zyczenia, S.gry.map(g => [g.folder, S.praca && [S.praca.id]])], () => {
    const lista = S.sklep.filter(x => f(x) && (x.tytul + ' ' + x.krotko).toLowerCase().includes(t));
    const szuk = el('input', { type: 'text', className: 'szukaj', placeholder: 'Szukaj w sklepie', value: W.szukaj, oninput: e => { W.szukaj = e.target.value; rysuj(); }, aria: { label: 'Szukaj w sklepie' } });
    return [el('div', { className: 'gora' }, el('h1', { textContent: 'Sklep' }), szuk),
      !t && W.filtr === 'wszystko' && el('div', { className: 'hero' }, el('img', { src: p.obraz, alt: '' }), el('div', {}, el('span', { className: 'tag g', textContent: p.cena })), el('h2', { textContent: p.tytul }), el('p', { textContent: p.opis }), el('div', { className: 'akcje' }, kupno(p, true), btn('Zobacz szczegóły', () => otworzProdukt(p.id)))),
      !t && W.filtr === 'wszystko' && el('div', { className: 'kropki' }, pol.map((x, i) => el('button', { onclick: () => { W.polecany = i; rysuj(); }, aria: { pressed: x === p } }, el('img', { src: x.obraz, alt: '' }), el('span', {}, x.tytul, el('small', { textContent: x.cena }))))),
      el('div', { className: 'gora' }, el('div', { className: 'chip' }, [['wszystko', 'Wszystko'], ['gra', 'Gry'], ['dodatek', 'Dodatki'], ['zyczenia', `Lista życzeń (${S.zyczenia.length})`]].map(([k, n]) => el('button', { textContent: n, onclick: () => { W.filtr = k; rysuj(); }, aria: { pressed: W.filtr === k } })))),
      lista.length ? el('div', { className: 'siatka' }, lista.map(karta)) : el('div', { className: 'pusto' }, el('h3', { textContent: t ? 'Nic nie pasuje' : 'Lista życzeń jest pusta' }), el('p', { textContent: t ? 'Spróbuj innego słowa.' : 'Kliknij serce przy grze, żeby ją tu zapisać.' }))];
  });
}
function produkt() {
  const p = S.sklep.find(x => x.id === W.produkt); if (!p) return;
  wstaw($('produkt'), [p.id, W.obraz, S.zyczenia, S.gry.map(g => [g.folder, S.praca?.id]), S.demo], () => [
    el('button', { className: 'wroc', textContent: '‹ Wróć do sklepu', onclick: () => idz('sklep') }),
    el('div', { className: 'prod' }, el('div', {}, el('img', { className: 'duzy', src: p.galeria[W.obraz], alt: '' }),
      el('div', { className: 'mini' }, p.galeria.map((g, i) => el('button', { onclick: () => { W.obraz = i; rysuj(); }, aria: { pressed: i === W.obraz, label: 'Obraz ' + (i + 1) } }, el('img', { src: g, alt: '' })))),
      el('h1', { textContent: p.tytul }), el('p', { textContent: p.opis, style: 'margin-top:14px;max-width:66ch' }), p.cechy.length > 0 && el('ul', {}, p.cechy.map(c => el('li', { textContent: c }))), el('p', { className: 'mut', style: 'margin-top:18px;font-size:14px', textContent: 'Obrazy to grafiki koncepcyjne.' })),
    el('div', { className: 'kup' }, el('div', { className: 'cena', textContent: p.cena }), kupno(p, true), (p.gra || p.pliki) && btn(S.zyczenia.includes(p.id) ? 'Usuń z listy życzeń' : 'Dodaj do listy życzeń', () => zrob('zyczenie', p.id)),
      el('dl', {}, [...p.dane, ...(p.gra && S.demo ? [['Pobieranie', mb(S.demo.rozmiar)], ['Wersja z dnia', dzien(S.demo.data)]] : [])].map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))))))]);
}

// ---------- biblioteka ----------
const tydzien = sesje => { const d = []; for (let i = 6; i >= 0; i--) { const x = new Date(); x.setDate(x.getDate() - i); const k = dataLok(x); d.push({ dzis: !i, n: i ? x.toLocaleDateString('pl-PL', { weekday: 'short' }) : 'dziś', s: sesje.filter(z => dataLok(new Date(z.od)) === k).reduce((a, z) => a + z.s, 0) }); } return d; };
function wykres(sesje) { const d = tydzien(sesje), max = Math.max(...d.map(x => x.s), 1); return el('div', { className: 'wyk' }, d.map(x => el('div', { className: x.s ? 'j' : '', title: czas(x.s) }, el('b', { textContent: x.s ? x.s < 3600 ? Math.max(1, Math.round(x.s / 60)) + ' min' : (x.s / 3600).toFixed(1).replace('.', ',') + ' g.' : '' }), el('i', { style: `height:${x.s / max * 120}px` }), x.n))); }
const staty = d => el('dl', { className: 'staty' }, d.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))));
function biblioteka() {
  const wyb = [...S.gry].sort((a, b) => (b.ostatnio || '').localeCompare(a.ostatnio || '')), g = wyb[0], ses = S.gry.flatMap(x => x.sesje), t = W.szukajB || '';
  wstaw($('biblioteka'), [t, S.zyczenia, S.gry.map(x => [x.folder, x.dziala, x.nowa, x.sekundy, x.ostatnio, x.sesje.length, praca(x.id) && [S.praca.etap, S.praca.procent]]), S.profil], () => {
    const pas = x => x.tytul.toLowerCase().includes(t.trim().toLowerCase()), lista = S.gry.filter(pas), zycz = S.sklep.filter(p => S.zyczenia.includes(p.id) && pas(p));
    return [el('div', { className: 'gora' }, el('h1', { textContent: 'Biblioteka' }), el('input', { type: 'text', className: 'szukaj', placeholder: 'Szukaj w bibliotece', value: t, oninput: e => { W.szukajB = e.target.value; rysuj(); }, aria: { label: 'Szukaj w bibliotece' } })),
      !t && el('div', { className: 'hero' }, el('img', { src: g.obraz, alt: '' }), el('div', {}, el('span', { className: 'tag' + (g.nowa ? ' g' : ''), textContent: g.ostatnio && g.folder && !g.nowa ? 'Kontynuuj grę' : stanGry(g) })), el('h2', { textContent: g.tytul }),
        el('p', { textContent: g.ostatnio ? `Ostatnio grane ${dzien(g.ostatnio)}. Łącznie ${czas(g.sekundy).toLowerCase()}.` : g.opis }),
        el('div', { className: 'akcje' }, przyciskGry(g, true), g.nowa && !praca(g.id) && btn('Aktualizuj', () => pobierz(g.id), '', !!S.praca || g.dziala), btn('Strona gry', () => otworzGre(g.id)))),
      !t && staty([['Łączny czas gry', czas(S.gry.reduce((a, x) => a + x.sekundy, 0))], ['Uruchomienia', String(ses.length)], ['Najdłuższa sesja', czas(Math.max(0, ...ses.map(x => x.s)))], ['Zainstalowane gry', S.gry.filter(x => x.folder).length + ' z ' + S.gry.length]]),
      el('div', { className: 'tyt' }, el('h2', { textContent: 'Wszystkie gry' })),
      lista.length ? el('div', { className: 'siatka' }, lista.map(x => el('article', { className: 'karta' }, el('button', { className: 'o', onclick: () => otworzGre(x.id), aria: { label: x.tytul } }, el('img', { src: x.obraz, alt: '' })), el('div', { className: 't' }, el('h3', { textContent: x.tytul }), el('p', { textContent: x.stan }), el('div', { className: 'd' }, el('b', { textContent: stanGry(x) }), przyciskGry(x)))))) : el('div', { className: 'pusto' }, el('p', { textContent: 'Żadna gra nie pasuje do wyszukiwania.' })),
      zycz.length > 0 && el('div', { className: 'tyt', style: 'margin-top:32px' }, el('h2', { textContent: 'Lista życzeń' })), zycz.length > 0 && el('div', { className: 'siatka' }, zycz.map(karta)),
      !t && el('div', { className: 'box', style: 'margin-top:32px' }, el('h3', { textContent: 'Ostatnie 7 dni' }), wykres(ses))];
  });
}

// ---------- strona gry ----------
const RODZAJ = { reczna: 'Kopia ręczna', auto: 'Przed uruchomieniem gry', przed: 'Przed zmianą plików' };
const nazwaKopii = n => { const m = /^(\d{4}-\d\d-\d\d)_(\d\d)-(\d\d)/.exec(n); return `${dzien(m[1])}, ${m[2]}:${m[3]}`; };
function stronaGry() {
  const g = gra(W.gra); if (!g) return; const s = $('gra');
  if (s._g !== g.id) { s._g = g.id; s.replaceChildren(el('div', { className: 'gh' }, el('div', { className: 'sky', aria: { hidden: true } }, el('div', { className: 'shot' }), el('div', { className: 'fog' }), el('div', { className: 'fog' })), el('div', { id: 'gh-t' })), el('div', { className: 'zak', id: 'gh-z', role: 'tablist' }), el('div', { className: 'tresc', id: 'gh-c' })); }
  wstaw($('gh-t'), [g.id, g.folder, g.dziala, g.nowa, praca(g.id), !!S.praca], () => [el('span', { className: 'tag' + (g.nowa ? ' g' : ''), textContent: g.nowa ? 'Jest nowa wersja z ' + dzienKrotko(g.nowa.data) : g.stan }), el('h1', { textContent: g.tytul }), el('p', { textContent: g.opis }),
    el('div', { className: 'akcje', id: 'g-akcje' }, przyciskGry(g, true), g.nowa && !praca(g.id) && btn(`Aktualizuj (${mb(g.nowa.rozmiar)})`, () => pobierz(g.id), '', !!S.praca || g.dziala),
      g.folder ? btn('Folder gry', () => zrob('folder', g.id)) : [btn('Wskaż folder', () => zrob('wskaz', g.id), '', !!S.praca), btn('Z pliku ZIP', () => zrob('zip', g.id), '', !!S.praca), btn('Szukaj na dysku', async () => { const r = await zrob('szukaj', g.id); if (r.ok) komunikat('Znalazłem grę. Możesz grać.'); }, '', !!S.praca)])]);
  wstaw($('gh-z'), W.karta, () => [['przeglad', 'Przegląd'], ['staty', 'Statystyki'], ['zapisy', 'Zapisy'], ['opcje', 'Opcje gry']].map(([k, n]) => { const b = el('button', { textContent: n, onclick: () => { W.karta = k; rysuj(); }, aria: { selected: W.karta === k } }); b.setAttribute('role', 'tab'); return b; }));
  wstaw($('gh-c'), [g.id, W.karta, g.folder, g.sekundy, g.ostatnio, g.wersja, g.dysk, g.decyzje, g.kopie, g.dziala, g.parametry, g.sesje.length, !!S.praca], () => ({ przeglad, staty: statyGry, zapisy, opcje: opcjeGry })[W.karta](g));
}
const przeglad = g => [staty([['Czas gry', czas(g.sekundy)], ['Ostatnio grane', g.ostatnio ? dzienKrotko(g.ostatnio) : 'Nigdy'], ['Wersja', !g.folder ? 'Brak' : g.wersja ? 'Z ' + dzienKrotko(g.wersja) : 'Nieznana'], ['Na dysku', g.dysk ? mb(g.dysk) : 'Brak']]),
  el('div', { className: 'dwa' }, el('div', { className: 'box' }, el('h3', { textContent: 'Sterowanie' }), el('dl', { className: 'ster' }, g.sterowanie.map(([a, b]) => el('div', {}, el('dt', { textContent: a }), el('dd', { textContent: b }))))),
    el('div', { className: 'box' }, el('h3', { textContent: 'Wymagania' }), el('p', { textContent: g.wymagania }), el('h3', { textContent: 'O grze', style: 'margin-top:24px' }), el('p', { textContent: g.uwagi })))];
function statyGry(g) {
  const ses = g.sesje, d = g.decyzje;
  return [staty([['Łącznie', czas(g.sekundy)], ['Uruchomienia', String(ses.length)], ['Średnia sesja', czas(ses.length ? Math.round(ses.reduce((a, x) => a + x.s, 0) / ses.length) : 0)], ['Najdłuższa sesja', czas(Math.max(0, ...ses.map(x => x.s)))]]),
    el('div', { className: 'dwa' }, el('div', { className: 'box' }, el('h3', { textContent: 'Ostatnie 7 dni' }), wykres(ses)),
      el('div', { className: 'box' }, el('h3', { textContent: 'Twoja rozgrywka' }), d ? [el('dl', { className: 'zauf' }, d.zaufanie.map(z => el('div', {}, el('dt', { textContent: z.kto }), el('span', {}, el('i', { style: `width:${z.ile}%` })), el('dd', { textContent: z.ile })))), el('p', { className: 'mut', style: 'margin-top:14px', textContent: `Zaufanie postaci z ostatniego zapisu. Podjęte decyzje: ${d.decyzje}. Odwiedzone pomieszczenia: ${d.pokoje}.` })] : el('p', { className: 'mut', textContent: 'Zaufanie postaci i decyzje pojawią się tu po pierwszym zapisie gry.' }))),
    ses.length > 0 && el('div', { className: 'box' }, el('h3', { textContent: 'Ostatnie sesje' }), el('ul', { className: 'lista' }, ses.slice(-8).reverse().map(x => el('li', {}, el('div', { textContent: new Date(x.od).toLocaleString('pl-PL', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) }), el('b', { textContent: czas(x.s) })))))];
}
const zapisy = g => [el('div', { className: 'gora' }, el('p', { className: 'mut', style: 'max-width:60ch;margin-right:auto', textContent: 'Launcher robi kopię zapisów przed każdym uruchomieniem gry i przed aktualizacją. Trzyma 10 ostatnich kopii sprzed uruchomienia.' }), btn('Zrób kopię teraz', async () => { const r = await zrob('kopia', g.id); if (r.ok) komunikat('Kopia zapisów gotowa.'); }, 'g', !g.folder)),
  g.kopie.length ? el('ul', { className: 'lista' }, g.kopie.map(k => el('li', {}, el('div', {}, el('b', { textContent: nazwaKopii(k.nazwa) }), el('small', { textContent: `${RODZAJ[k.rodzaj]}, ${mb(k.rozmiar)}` })),
    btn('Przywróć', async () => { if (await zapytaj('Przywrócić zapisy?', `Gra wróci do stanu z ${nazwaKopii(k.nazwa)}. Obecne zapisy launcher najpierw skopiuje.`, 'Przywróć')) { const r = await zrob('przywroc', g.id, k.nazwa); if (r.ok) komunikat('Zapisy przywrócone.'); } }, 'm', !g.folder || g.dziala),
    btn('Usuń', async () => { if (await zapytaj('Usunąć kopię?', 'Tej kopii nie da się odzyskać.', 'Usuń')) zrob('usunKopie', g.id, k.nazwa); }, 'm')))) : el('div', { className: 'pusto' }, el('h3', { textContent: 'Nie ma jeszcze kopii' }), el('p', { textContent: 'Pierwsza powstanie, gdy uruchomisz grę, w której masz już zapis.' }))];
const wiersz = (t, o, k) => el('div', { className: 'op' }, el('div', {}, el('b', { textContent: t }), el('p', { textContent: o })), k);
function opcjeGry(g) {
  const par = el('input', { type: 'text', value: g.parametry, placeholder: 'np. -windowed', spellcheck: false, onchange: e => zrob('parametry', g.id, e.target.value), aria: { label: 'Parametry uruchamiania' } });
  return [wiersz('Parametry uruchamiania', 'Dodatkowe polecenia dla gry. Zostaw puste, jeśli ich nie znasz.', par),
    wiersz('Skrót na pulpicie', 'Uruchamia grę przez launcher, więc czas gry też się liczy.', btn('Utwórz skrót', async () => { const r = await zrob('skrot', g.id); if (r.ok) komunikat('Skrót jest na pulpicie.'); }, 'm', !g.folder)),
    wiersz('Folder gry', g.folder || 'Gra nie jest zainstalowana.', btn(g.folder ? 'Zmień' : 'Wskaż', () => zrob('wskaz', g.id), 'm', g.dziala || !!S.praca)),
    wiersz('Zainstaluj z pliku ZIP', 'Podmienia grę na wersję z pliku. Zapisy zostają.', btn('Wybierz ZIP', () => zrob('zip', g.id), 'm', g.dziala || !!S.praca)),
    g.folder && wiersz('Pobierz demo ponownie', 'Pomaga, gdy pliki gry są uszkodzone. Zapisy zostają.', btn('Pobierz', () => pobierz(g.id), 'm', g.dziala || !!S.praca)),
    g.folder && wiersz('Usuń z biblioteki', 'Pliki gry i zapisy zostaną na dysku.', btn('Usuń', () => zrob('zapomnij', g.id), 'm', g.dziala || !!S.praca))];
}

// ---------- pobieranie, aktualności, ustawienia ----------
function pobieranie() {
  const p = S.praca, nowe = S.gry.filter(g => g.nowa);
  wstaw($('pobieranie'), [!!p, p?.id, p?.etap, nowe.map(g => g.nowa), S.sprawdzono, S.launcher, S.demo], () => [el('div', { className: 'gora' }, el('h1', { textContent: 'Pobieranie' }), btn('Sprawdź aktualizacje', async () => { const r = await zrob('sprawdz'); if (r.ok) komunikat(S.launcher || S.gry.some(g => g.nowa) ? 'Jest nowa wersja.' : 'Wszystko jest aktualne.'); })),
    p ? el('div', { className: 'pob' }, el('h2', { textContent: p.id === 'launcher' ? 'Border Launcher' : gra(p.id).tytul }), el('div', { className: 'w' }, el('span', { id: 'p-etap' }), p.etap === 'Pobieranie' && btn('Przerwij', () => zrob('przerwij'), 'm')), el('span', { className: 'pasek' }, el('i', { id: 'p-pasek' })), el('p', { id: 'p-dane', className: 'mut', style: 'margin-top:12px' }))
      : el('div', { className: 'pusto', style: 'margin-bottom:28px' }, el('h3', { textContent: 'Nic się teraz nie pobiera' }), el('p', { textContent: S.sprawdzono ? 'Aktualizacje sprawdzono o ' + new Date(S.sprawdzono).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) + '.' : 'Nie udało się jeszcze sprawdzić aktualizacji.' })),
    (nowe.length > 0 || S.launcher) && el('h2', { textContent: 'Dostępne aktualizacje', style: 'margin-bottom:14px' }),
    el('ul', { className: 'lista' }, S.launcher && el('li', {}, el('div', {}, el('b', { textContent: 'Border Launcher ' + S.launcher.wersja }), el('small', { textContent: 'Launcher zamknie się i otworzy instalator.' })), btn('Zainstaluj', () => zrob('aktualizujLauncher'), 'g m', !!p)),
      nowe.map(g => el('li', {}, el('div', {}, el('b', { textContent: g.tytul }), el('small', { textContent: `Wersja z ${dzien(g.nowa.data)}, ${mb(g.nowa.rozmiar)}. Zapisy zostają.` })), btn('Aktualizuj', () => pobierz(g.id), 'g m', !!p || g.dziala))))]);
  if (p) postep($('p-etap'), $('p-pasek'), $('p-dane'), p);
}
function postep(t, pas, d, p) {
  t.textContent = p.etap + (p.procent == null ? '' : ` ${p.procent}%`); pas.className = p.procent == null ? 'nw' : ''; pas.style.width = p.procent == null ? '' : p.procent + '%';
  d.textContent = p.ile ? `${mb(p.ile)}${p.razem ? ' z ' + mb(p.razem) : ''}${p.predkosc ? `, ${(p.predkosc / 1e6).toFixed(1).replace('.', ',')} MB/s` : ''}${p.razem && p.predkosc ? `, zostało ${ileCzasu((p.razem - p.ile) / p.predkosc)}` : ''}` : '';
}
const aktualnosci = () => wstaw($('aktualnosci'), S.aktualnosci, () => [el('div', { className: 'gora' }, el('h1', { textContent: 'Aktualności' })), el('ul', { id: 'news' }, S.aktualnosci.map(n => el('li', {}, el('img', { src: n.obraz, alt: '' }), el('div', {}, el('time', { textContent: dzien(n.data), dateTime: n.data }), el('h3', { textContent: n.tytul }), el('p', { textContent: n.tekst })))))]);
function ustawienia() {
  const u = S.ustawienia;
  wstaw($('ustawienia'), [u, S.profil, S.wersja, S.launcher], () => {
    const w = (k, t, o) => { const b = el('button', { className: 'sw', onclick: () => zrob('ustaw', k, !u[k]), data: { u: k }, aria: { checked: !!u[k], label: t } }, el('i')); b.setAttribute('role', 'switch'); return wiersz(t, o, b); };
    return [el('div', { className: 'gora' }, el('h1', { textContent: 'Ustawienia' })),
      el('h2', { className: 'grupa', textContent: 'Profil i wygląd' }),
      wiersz('Twoja nazwa', 'Widzisz ją tylko ty, w lewym dolnym rogu.', el('input', { type: 'text', id: 'u-nazwa', value: S.profil.nazwa, maxLength: 24, onchange: e => zrob('profil', e.target.value), aria: { label: 'Twoja nazwa' } })),
      wiersz('Kolor launchera', 'Zmienia przyciski i wyróżnienia.', el('div', { className: 'kol' }, [['czerwony', '#c21827'], ['granatowy', '#2a5ea8'], ['oliwkowy', '#5f6c26']].map(([k, c]) => el('button', { style: 'background:' + c, title: k, onclick: () => zrob('ustaw', 'akcent', k), aria: { pressed: u.akcent === k, label: 'Kolor ' + k } })))),
      w('animacje', 'Animowane tło', 'Mgła i światła na stronie gry. Wyłącz na słabszym komputerze.'),
      el('h2', { className: 'grupa', textContent: 'Gry' }),
      w('minimalizuj', 'Minimalizuj po uruchomieniu gry', 'Launcher schowa się na pasek i wróci, gdy zamkniesz grę.'),
      w('autoKopia', 'Kopia zapisów przed każdą grą', 'Kopie znajdziesz na stronie gry, w zakładce Zapisy.'),
      w('autoAktualizacja', 'Aktualizuj demo automatycznie', 'Nowa wersja pobierze się sama, gdy launcher jest otwarty, a gra zamknięta.'),
      wiersz('Folder na gry', u.folderGier, btn('Zmień', () => zrob('folderGier'), 'm')),
      el('h2', { className: 'grupa', textContent: 'System' }),
      w('autostart', 'Uruchamiaj razem z Windows', 'Launcher otworzy się po zalogowaniu do systemu.'),
      w('zasobnik', 'Zostaw przy zegarze po zamknięciu', 'Przycisk X schowa launcher zamiast go wyłączać.'),
      w('powiadomienia', 'Powiadomienia', 'Daj znać, gdy pojawi się nowa wersja dema.'),
      wiersz('Border Launcher ' + S.wersja, S.launcher ? 'Dostępna jest wersja ' + S.launcher.wersja + '.' : 'Border Studio', btn('Sprawdź aktualizacje', () => { idz('pobieranie'); zrob('sprawdz'); }, 'm'))];
  });
}

// ---------- całość ----------
function rysuj() {
  if (!S) return;
  document.body.classList.toggle('spokoj', !S.ustawienia.animacje); document.body.dataset.akcent = S.ustawienia.akcent;
  $('nazwa').textContent = S.profil.nazwa; $('awatar').textContent = S.profil.nazwa[0].toUpperCase(); $('razem').textContent = czas(S.gry.reduce((a, g) => a + g.sekundy, 0)) + ' w grach';
  wstaw($('moje'), [W.widok === 'gra' && W.gra, S.gry.map(g => [g.id, stanGry(g)])], () => S.gry.map(g => { const b = el('button', { className: g.dziala ? 'on' : '', onclick: () => otworzGre(g.id) }, el('img', { src: g.obraz, alt: '' }), el('span', {}, g.tytul, el('small', { textContent: stanGry(g), style: 'display:block' }))); if (W.widok === 'gra' && W.gra === g.id) b.setAttribute('aria-current', 'page'); return b; }));
  const ile = S.gry.filter(g => g.nowa).length + (S.launcher ? 1 : 0), l = document.querySelector('[data-licz=pobieranie]'); l.hidden = !ile; l.textContent = ile;
  $('nowy-launcher').hidden = !S.launcher; if (S.launcher) $('nowy-launcher').textContent = 'Nowy launcher ' + S.launcher.wersja;
  $('pasek-dol').hidden = !S.praca || W.widok === 'pobieranie'; if (S.praca) postep($('pd-t'), $('pd-p'), $('pd-d'), S.praca);
  ({ sklep, produkt, biblioteka, gra: stronaGry, pobieranie, aktualnosci, ustawienia })[W.widok]();
}
$('pasek-dol').onclick = $('nowy-launcher').onclick = () => idz('pobieranie');
$('profil').onclick = () => { idz('ustawienia'); $('u-nazwa')?.focus(); };
document.querySelectorAll('[data-okno]').forEach(b => b.onclick = () => window.border.okno(b.dataset.okno));
window.border.naStan(s => { S = s; rysuj(); }); window.border.naBlad(komunikat);
zrob('stan').then(r => { if (r.ok) { S = r.ok; idz('biblioteka'); } });
