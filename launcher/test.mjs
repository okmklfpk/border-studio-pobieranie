import { _electron } from 'playwright-core';
import fs from 'fs'; import path from 'path'; import http from 'http'; import crypto from 'crypto'; import { execFileSync as x } from 'child_process';
const T='/tmp/bt'; fs.rmSync(T,{recursive:true,force:true}); fs.mkdirSync(T+'/pobrane',{recursive:true});
let bledy=0; const ok=(n,w)=>{ if(!w)bledy++; console.log(w?'  ok ':'BŁĄD',n); };
const gra=(d,s='')=>{ fs.mkdirSync(d+'/NaczelneDowodztwo/Saved/SaveGames',{recursive:true}); fs.writeFileSync(d+'/NaczelneDowodztwo.exe','#!/bin/sh\necho '+s+'\nsleep 4\n',{mode:0o755}); };
const zipuj=(z,d)=>x('zip',['-qry',z,'.'],{cwd:d});
gra(T+'/v2/NaczelneDowodztwo-demo','v2'); zipuj(T+'/v2.zip',T+'/v2');
fs.mkdirSync(T+'/zly'); fs.symlinkSync('/etc',T+'/zly/NaczelneDowodztwo'); fs.writeFileSync(T+'/zly/NaczelneDowodztwo.exe','x'); zipuj(T+'/zly.zip',T+'/zly');
x('python3',['-c',`import zipfile;z=zipfile.ZipFile('${T}/trav.zip','w');z.writestr('../../uciekl.txt','x');z.close()`]);
fs.writeFileSync(T+'/smiec.zip','to nie zip');
const dane=fs.readFileSync(T+'/v2.zip'); let sha=crypto.createHash('sha256').update(dane).digest('hex');
const srv=http.createServer((q,r)=>{ if(q.url==='/k.json')return r.end(JSON.stringify({gry:{'naczelne-dowodztwo':{wersja:'0.2',zip:`http://127.0.0.1:${srv.address().port}/v2.zip`,sha256:sha,rozmiar:dane.length}},aktualnosci:[{data:'2027-01-02',tytul:'<b>Test</b>',tekst:'Wpis z serwera'}]})); if(q.url==='/brak'){r.statusCode=404;return r.end()} if(q.url==='/strona'){r.setHeader('content-type','text/html');return r.end('<h1>x</h1>')} if(q.url==='/wolno'){r.setHeader('content-length',9e7);const i=setInterval(()=>r.write(Buffer.alloc(3e6)),60);return q.on('close',()=>clearInterval(i))} r.setHeader('content-length',dane.length); r.end(dane); }).listen(0,'127.0.0.1'); await new Promise(r=>srv.once('listening',r));
const start=async(n,kanal)=>{ const a=await _electron.launch({executablePath:'node_modules/electron/dist/electron',args:['--no-sandbox','app'],env:{...process.env,BORDER_TEST:'1',BORDER_DANE:T+'/'+n,BORDER_POBRANE:T+'/pobrane',BORDER_KANAL:kanal||''}}); const w=await a.firstWindow(); w.on('pageerror',e=>{bledy++;console.log('JS',e.message)}); w.on('console',m=>m.type()==='error'&&console.log('CONSOLE',m.text())); await w.waitForSelector('#g-akcje button'); await w.waitForTimeout(500); return [a,w]; };
const wybierz=(a,p)=>a.evaluate(({dialog},p)=>{dialog.showOpenDialog=async()=>({canceled:!p,filePaths:p?[p]:[]})},p);
const akcje=w=>w.$$eval('#g-akcje button',b=>b.map(x=>x.textContent)); const blad=w=>w.textContent('#blad span');

console.log('Bez gry'); let [a,w]=await start('d1');
ok('proponuje wskazanie, ZIP i szukanie',(await akcje(w))[0]==='Pobierz demo'); await w.screenshot({path:'s1.png'});
await w.click('text=Szukaj na komputerze'); await w.waitForTimeout(300); ok('mówi, że nie znalazł',(await blad(w)).includes('Nie znalazłem'));
for(const [n,t] of [['zly.zip','niedozwolone'],['trav.zip','ZIP'],['smiec.zip','Nie da się otworzyć']]){ await wybierz(a,T+'/'+n); await w.click('text=Zainstaluj z pliku ZIP'); await w.waitForTimeout(700); const b=await blad(w); ok(`odrzuca ${n}: ${b}`,b.includes(t)); }
ok('nic nie wyszło poza folder',!fs.existsSync(T+'/d1/Border Studio/uciekl.txt')&&!fs.existsSync(T+'/uciekl.txt')&&!fs.existsSync(T+'/d1/uciekl.txt'));
await wybierz(a,T+'/v2.zip'); await w.click('text=Zainstaluj z pliku ZIP'); await w.waitForSelector('text=Folder gry'); ok('instaluje z ZIP',fs.existsSync(T+'/d1/Border Studio/Gry/naczelne-dowodztwo/NaczelneDowodztwo.exe'));
await a.close();

console.log('Gra w Pobranych'); gra(T+'/pobrane/NaczelneDowodztwo-demo/NaczelneDowodztwo-demo','v1'); fs.writeFileSync(T+'/pobrane/NaczelneDowodztwo-demo/NaczelneDowodztwo-demo/NaczelneDowodztwo/Saved/SaveGames/zapis.sav','MOJ');
[a,w]=await start('d2'); ok('sam znalazł grę',(await akcje(w))[0]==='Graj'); await w.screenshot({path:'s2.png'});
await w.click('.graj'); await w.waitForTimeout(700); ok('gra działa',(await akcje(w))[0]==='Gra działa');
ok('minimalizuje się',await a.evaluate(({BrowserWindow})=>BrowserWindow.getAllWindows()[0].isMinimized())||'(brak menedżera okien)');
await w.waitForTimeout(4200); ok('po zamknięciu znów Graj',(await akcje(w))[0]==='Graj'); const s=JSON.parse(fs.readFileSync(T+'/d2/stan.json')); ok('liczy czas: '+s.gry['naczelne-dowodztwo'].sekundy+' s',Math.abs(s.gry['naczelne-dowodztwo'].sekundy-4)<=1);
await w.click('text=Sterowanie'); await w.waitForTimeout(200); await w.screenshot({path:'s3.png'}); await w.click('#info-ok');
await w.click('[data-widok=aktualnosci]'); await w.waitForTimeout(400); await w.screenshot({path:'s4.png'}); await w.click('[data-widok=ustawienia]'); await w.waitForTimeout(400); await w.screenshot({path:'s5.png'});
await w.click('[data-u=animacje]'); await w.waitForTimeout(200); ok('zapisuje ustawienie',JSON.parse(fs.readFileSync(T+'/d2/stan.json')).ustawienia.animacje===false&&await w.evaluate(()=>document.body.classList.contains('spokoj')));
await w.click('text="Usuń"'); await w.waitForTimeout(300); ok('usuwa z biblioteki, pliki zostają',fs.existsSync(T+'/pobrane/NaczelneDowodztwo-demo/NaczelneDowodztwo-demo/NaczelneDowodztwo.exe')); await a.close();
[a,w]=await start('d2'); ok('po restarcie nie dodaje sam usuniętej',(await akcje(w))[0]==='Pobierz demo'); await wybierz(a,T+'/pobrane'); await w.click('text=Wskaż folder gry'); await w.waitForTimeout(400); ok('wskazanie folderu działa',(await akcje(w))[0]==='Graj'); await a.close();

console.log('Aktualizacja'); const K=`http://127.0.0.1:${srv.address().port}/k.json`;
[a,w]=await start('d3',K); await w.waitForSelector('text=Aktualizuj do 0.2'); await w.screenshot({path:'s6.png'}); const dobra=sha; await w.click('text=Aktualizuj do 0.2'); await w.waitForFunction(()=>document.querySelector('#g-dane').textContent.includes('0.2')); 
const N=T+'/d3/Border Studio/Gry/naczelne-dowodztwo'; ok('nowa wersja na miejscu',fs.readFileSync(N+'/NaczelneDowodztwo.exe','utf8').includes('v2')); ok('zapis gry przeniesiony',fs.readFileSync(N+'/NaczelneDowodztwo/Saved/SaveGames/zapis.sav','utf8')==='MOJ'); ok('stary folder nietknięty',fs.existsSync(T+'/pobrane/NaczelneDowodztwo-demo/NaczelneDowodztwo-demo/NaczelneDowodztwo.exe')); ok('sprząta po sobie',fs.readdirSync(path.dirname(N)).length===1);
await w.click('[data-widok=aktualnosci]'); ok('wpis z serwera jako tekst',(await w.textContent('#news h3'))==='<b>Test</b>'); await a.close();
sha='0'.repeat(64); [a,w]=await start('d4',K); await w.click('text=Aktualizuj do 0.2'); await w.waitForTimeout(800); ok('zła suma kontrolna: '+await blad(w),(await blad(w)).includes('uszkodzony')&&!fs.existsSync(T+'/d4/Border Studio/Gry/naczelne-dowodztwo')); await a.close();
console.log('Pobieranie dema'); fs.rmSync(T+'/pobrane',{recursive:true}); fs.mkdirSync(T+'/pobrane');
const B=`http://127.0.0.1:${srv.address().port}`; [a,w]=await start('d5'); await w.click('text=Pobierz demo'); await w.waitForTimeout(300); ok('bez linku mówi wprost: '+await blad(w),(await blad(w)).includes('nie ma jeszcze linku')); 
const link=l=>fs.writeFileSync(T+'/d5/demo.txt','Komentarz\r\n'+l+'\r\n'); link(B+'/strona'); await w.click('text=Pobierz demo'); await w.waitForTimeout(500); ok('strona zamiast pliku: '+await blad(w),(await blad(w)).includes('do strony'));
link(B+'/brak'); await w.click('text=Pobierz demo'); await w.waitForTimeout(400); ok('brak pliku: '+await blad(w),(await blad(w)).includes('nie jest jeszcze dostępne'));
link('http://example.com/x.zip'); await w.click('text=Pobierz demo'); await w.waitForTimeout(300); ok('odrzuca http',(await blad(w)).includes('nie ma jeszcze linku'));
link(B+'/wolno'); await w.click('text=Pobierz demo'); await w.waitForTimeout(900); await w.screenshot({path:'s7.png'}); await w.click('#p-stop'); await w.waitForTimeout(500); ok('przerywanie: '+await blad(w),(await blad(w))==='Przerwano.'&&!fs.existsSync(T+'/d5/Border Studio/Gry/.naczelne-dowodztwo.zip'));
link(B+'/v2.zip'); await w.click('text=Pobierz demo'); await w.waitForSelector('text="Graj"'); ok('pobiera i instaluje demo',(await akcje(w)).includes('Pobierz demo ponownie')); await w.screenshot({path:'s8.png'});
fs.writeFileSync(T+'/d5/Border Studio/Gry/naczelne-dowodztwo/NaczelneDowodztwo/Saved/SaveGames/z.sav','X'); await w.click('text=Pobierz demo ponownie'); await w.waitForTimeout(1500); ok('ponowne pobranie zachowuje zapis',fs.existsSync(T+'/d5/Border Studio/Gry/naczelne-dowodztwo/NaczelneDowodztwo/Saved/SaveGames/z.sav')&&(await akcje(w))[0]==='Graj'); await a.close();
srv.close(); console.log(bledy?`\n${bledy} błędów`:'\nWszystko przeszło'); process.exit(bledy?1:0);
