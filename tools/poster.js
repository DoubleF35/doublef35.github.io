// Rigenera le immagini di riserva delle due scene 3D. Le vede solo chi ha un
// browser senza WebGL, senza JavaScript o con "riduci movimento":
//   img/hero.webp                  l'hero, orizzontale (1920 × 1080)
//   img/hero-alto.webp             l'hero sul telefono (900 di larghezza)
//   img/cubesar-fil-di-ferro.webp  il CubeSAR, linee bianche su trasparente
//
// Uso, dalla cartella del sito:  node tools/poster.js
// Va rifatto se si cambiano assets/ice.js o assets/sat.js.
// Serve Playwright con Chromium (npm i playwright && npx playwright install chromium)
// e Python con Pillow per comprimere.
const { chromium } = require('playwright');
const { execFileSync } = require('child_process');
const path = require('path');
const os = require('os');
const site = path.resolve(__dirname, '..');
const url = f => 'file://' + path.join(site, f);
const T = 12.5; // l'istante fotografato: il satellite ha già passato metà del ghiaccio

function webp(src, out, code) {
  execFileSync(process.env.PYTHON || 'python3', ['-c', `
from PIL import Image
im = Image.open(${JSON.stringify(src)})
${code}
print(${JSON.stringify(out)}, im.size)
`], { stdio: 'inherit' });
}

(async () => {
  // senza scheda grafica Chromium disegna WebGL col processore: è lento ma identico
  const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  for (const [out, w, h, dpr] of [['img/hero.webp', 1920, 1080, 1], ['img/hero-alto.webp', 450, 800, 2]]) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr, isMobile: w < 800, hasTouch: w < 800 });
    const p = await c.newPage();
    await p.goto(url('index.html'), { waitUntil: 'load' });
    // il testo sparisce ma continua a occupare il suo posto: l'inquadratura si regola su di lui
    await p.addStyleTag({ content: '.nav,.hero__in,.hero__foot{visibility:hidden!important}.hero__scene canvas{transition:none!important}' });
    const foot = await p.evaluate(() => document.querySelector('.hero').offsetHeight - document.querySelector('.hero__scene').offsetHeight);
    if (w > 800) await p.setViewportSize({ width: w, height: h + foot });
    await p.evaluate(t => { FF.time = t; }, T);
    await p.waitForSelector('.hero__scene.is-live');
    await p.waitForTimeout(2500);
    const png = path.join(os.tmpdir(), 'poster-hero.png');
    await p.locator('.hero__scene').screenshot({ path: png });
    webp(png, out, `im = im.convert('RGB'); im.save(${JSON.stringify(path.join(site, out))}, 'WEBP', quality=80, method=6)`);
    await c.close();
  }

  // il satellite: si prende dal modello della pagina CubeSAR, su nero, e la
  // luminosità delle linee diventa trasparenza. Così va bene su ogni fondo scuro.
  const c = await b.newContext({ viewport: { width: 1480, height: 1200 }, deviceScaleFactor: 1 });
  await c.addInitScript(() => {
    const f = WebGL2RenderingContext.prototype.clearColor;
    WebGL2RenderingContext.prototype.clearColor = function () { f.call(this, 0, 0, 0, 1); };
  });
  const p = await c.newPage();
  await p.goto(url('cubesar/index.html'), { waitUntil: 'load' });
  await p.addStyleTag({ content: '.nav,.viewer__bar,.tag{visibility:hidden!important}.viewer{position:fixed!important;z-index:99;left:0;top:0;width:1400px;height:900px!important;border-radius:0!important}' });
  await p.evaluate(() => { FF.time = 0; });
  await p.waitForSelector('.viewer.is-live');
  await p.waitForTimeout(1500);
  const png = path.join(os.tmpdir(), 'poster-sat.png');
  await p.locator('.viewer').screenshot({ path: png });
  webp(png, 'img/cubesar-fil-di-ferro.webp', `a = im.convert('L'); im = Image.new('RGBA', a.size, (255, 255, 255, 0)); im.putalpha(a); im.save(${JSON.stringify(path.join(site, 'img/cubesar-fil-di-ferro.webp'))}, 'WEBP', quality=86, method=6, exact=False)`);
  await b.close();
})().catch(e => { console.error(e); process.exit(1); });
