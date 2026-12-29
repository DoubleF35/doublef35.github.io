// Rigenera img/cover.jpg, la copertina dell'anteprima dei link (1200x630).
// È uno screenshot dell'hero vero del sito, con la scena 3D: niente menu,
// niente pulsanti, l'indirizzo in alto a destra e una riga sotto il titolo
// senza l'età (l'immagine è fissa, l'età invece cambia ogni anno).
//
// Uso, dalla cartella del sito:  node tools/og-cover.js [en|it]
// Serve Playwright con Chromium (npm i playwright && npx playwright install chromium)
// e Python con Pillow per ridurre e comprimere (PYTHON=... per usarne uno diverso).
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path');
const lang = process.argv[2] === 'it' ? 'it' : 'en';
const site = path.resolve(__dirname, '..');
const T = 12.5; // l'istante della scena, lo stesso di tools/poster.js
const DECK = {
  en: 'Federico Fassio, Turin. I lead the CubeSat program at Space\u00a0Eagle, and our next experiment is registered for an ESA satellite.',
  it: 'Federico Fassio, Torino. Guido il programma CubeSat di Space\u00a0Eagle, e il nostro prossimo esperimento è registrato per un satellite ESA.'
};
(async () => {
  // senza scheda grafica Chromium disegna WebGL col processore: è lento ma identico
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await b.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(l => { try { localStorage.setItem('lang', l); } catch (e) {} }, lang);
  const p = await ctx.newPage();
  await p.goto('file://' + path.join(site, 'index.html'), { waitUntil: 'load' });
  await p.evaluate(([deck, t]) => {
    const st = document.createElement('style');
    // i pulsanti si schiacciano invece di sparire: la scena mette l'orizzonte sotto di loro
    st.textContent = `
      .skip,.nav__main,.nav__end,.hero__foot{display:none !important}
      .hero .btns{height:0 !important;margin:0 !important;overflow:hidden !important;visibility:hidden !important}
      .hero{min-height:0 !important}
      .hero__in{padding-top:118px !important}
      .hero h1{font-size:86px !important}
      .hero__deck{max-width:40em !important;text-wrap:balance !important;font-size:21px !important;margin-top:22px !important}
      .hero__scene canvas{transition:none !important}
      .og-url{position:absolute;top:0;right:var(--m);height:var(--nav);display:flex;align-items:center;font:400 15px/1 var(--mono);color:#fff;z-index:70}`;
    document.head.appendChild(st);
    const u = document.createElement('div'); u.className = 'og-url'; u.textContent = 'federicofassio.it'; document.body.appendChild(u);
    document.querySelectorAll('.hero__deck').forEach(d => { d.textContent = deck[d.dataset.l]; });
    FF.time = t;
    window.dispatchEvent(new Event('resize'));
    window.dispatchEvent(new Event('lingua')); // il testo è cambiato: la scena rimisura l'inquadratura
  }, [DECK, T]);
  await p.waitForSelector('.hero__scene.is-live');
  await p.waitForTimeout(2500);
  const png = path.join(require('os').tmpdir(), 'og-cover.png');
  await p.screenshot({ path: png });
  await b.close();
  execFileSync(process.env.PYTHON || 'python3', ['-c', `
from PIL import Image
im = Image.open(${JSON.stringify(png)}).convert('RGB').resize((1200, 630), Image.LANCZOS)
im.save(${JSON.stringify(path.join(site, 'img', 'cover.jpg'))}, 'JPEG', quality=88, optimize=True, progressive=True, subsampling=0)
`]);
  console.log('img/cover.jpg aggiornata (' + lang + ')');
})().catch(e => { console.error(e); process.exit(1); });
