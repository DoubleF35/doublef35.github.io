/* Genera tutte le pagine del sito.  node tools/build.mjs
   I testi stanno qui, in inglese e in italiano uno accanto all'altro.
   L'uscita e' HTML statico: GitHub Pages lo serve cosi' com'e'. */
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://federicofassio.it/';
const TODAY = '2026-12-28';
const ver = f => createHash('sha1').update(readFileSync(join(ROOT, 'assets', f))).digest('hex').slice(0, 8);

const esc = s => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
const t = (en, it = en) => en === it ? en : `<span data-l="en">${en}</span><span data-l="it">${it}</span>`;
const p = (en, it, c = '') => `<p${c && ` class="${c}"`}>${t(en, it)}</p>`;
const ext = 'target="_blank" rel="noopener"';
/* nomi con il trattino: restano interi quando il testo va a capo (i tag si saltano) */
const whole = h => h.replace(/(<[^>]*>)|OPS-SAT PRETTY|(?:ESA )?Φ-lab|Sentinel-1|Seeker-(?:II|One)|ESP32-[SC]3/g, (m, tag) => tag || `<span class="nb">${m}</span>`);

const DEMO = 'https://iceroutedemo.vercel.app/';
const MAIL = 'fedefas.210@gmail.com';
const L = { gh: 'https://github.com/DoubleF35', li: 'https://www.linkedin.com/in/federico-fassio-202a623b8/', ig: 'https://www.instagram.com/federicofassioo/', tt: 'https://www.tiktok.com/@imdoublef', se: 'https://www.spaceeagle.it',
  art: 'https://newspace.consulting/ships-sail-the-arctic-on-yesterdays-ice-map-with-ai-they-dont-have-to/' };

/* ---------- pezzi comuni ---------- */
const nav = u => `<a class="skip" href="#main">${t('Skip to content', 'Salta al contenuto')}</a>
<header class="nav">
  <a class="nav__me" href="${u || './'}"><img src="${u}assets/logo.svg?v=2" width="19" height="24" alt="">Federico Fassio</a>
  <nav class="nav__links" aria-label="Menu">
    <a href="${u}#work">${t('Work', 'Progetti')}</a>
    <a href="${u}#content">${t('Content', 'Divulgazione')}</a>
    <a href="${u}#path">${t('Timeline', 'Percorso')}</a>
    <a href="${u}#about">${t('About', 'Chi sono')}</a>
    <a href="#contact">${t('Contact', 'Contatti')}</a>
  </nav>
  <div class="lang" role="group" aria-label="Language"><button type="button" value="en" aria-pressed="true">EN</button><button type="button" value="it" aria-pressed="false">IT</button></div>
  <a class="pill on" href="mailto:${MAIL}">${t('Get in touch', 'Scrivimi')}</a>
  <button class="burger" type="button" aria-expanded="false">Menu</button>
</header>`;

const end = u => `<footer class="end" id="contact">
  <img src="${u}img/scena-greenland.jpg" width="1600" height="840" alt="" loading="lazy" decoding="async">
  <div class="wrap">
    <h2>${t('Building something that has to fly?', 'Stai costruendo qualcosa che deve volare?')}</h2>
    ${p('Write to me about Earth observation, onboard computing, rockets, or if you are building something in Turin. I also take freelance work: websites, CAD and PCB design.', 'Scrivimi per osservazione della Terra, calcolo di bordo, razzi, o se stai costruendo qualcosa a Torino. Faccio anche lavori da freelance: siti web, CAD e progettazione di PCB.', 'lede')}
    <a class="mail link" href="mailto:${MAIL}">${MAIL}</a>
    <div class="foot">
      <div><a href="${L.li}" ${ext}>LinkedIn</a><a href="${L.gh}" ${ext}>GitHub</a></div>
      <div><a href="${L.tt}" ${ext}>TikTok</a><a href="${L.ig}" ${ext}>Instagram</a></div>
      <div><a href="${L.se}" ${ext}>Space Eagle</a><a href="https://yetcommunity.it" ${ext}>YET</a></div>
      <div><a href="mailto:federico.fassio@spaceeagle.it">federico.fassio<wbr>@spaceeagle.it</a><a href="https://github.com/DoubleF35/doublef35.github.io" ${ext}>${t('Source of this site', 'Sorgente del sito')}</a></div>
      <p class="fine">${t('© 2026 Federico Fassio, Turin. The radar scenes on this site are real: they contain modified Copernicus Sentinel-1 data (2018 to 2020) from the AI4Arctic dataset by DTU and ESA. Behind this text, sea ice off East Greenland on 13 October 2020.', '© 2026 Federico Fassio, Torino. Le scene radar di questo sito sono vere: contengono dati Copernicus Sentinel-1 modificati (2018-2020) dal dataset AI4Arctic di DTU ed ESA. Dietro a questo testo, ghiaccio marino al largo della Groenlandia orientale il 13 ottobre 2020.')}</p>
    </div>
  </div>
</footer>`;

function page({ path, title, titleIt, desc, cover = 'img/cover.jpg', body, scripts = '', pre = '', jsonld = '' }) {
  const depth = path ? path.split('/').filter(Boolean).length : 0, u = '../'.repeat(depth), url = SITE + path;
  const css = readFileSync(join(ROOT, 'assets/style.css'), 'utf8');
  const html = `<!doctype html>
<html lang="en" data-lang="en" data-title-en="${esc(title)}" data-title-it="${esc(titleIt || title)}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<meta name="description" content="${esc(desc)}">
<meta name="author" content="Federico Fassio">
<link rel="canonical" href="${url}">
<meta property="og:type" content="${path ? 'article' : 'profile'}">
<meta property="og:site_name" content="Federico Fassio">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:locale" content="en_GB">
<meta property="og:locale:alternate" content="it_IT">
<meta property="og:image" content="${SITE + cover}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}">
<meta name="twitter:description" content="${esc(desc)}">
<meta name="twitter:image" content="${SITE + cover}">
<meta name="theme-color" content="#000000">
<link rel="icon" href="${u}favicon.ico?v=2" sizes="48x48">
<link rel="icon" href="${u}favicon.svg?v=2" type="image/svg+xml">
<link rel="apple-touch-icon" href="${u}apple-touch-icon.png?v=2">
<link rel="manifest" href="${u}site.webmanifest">
<link rel="preload" href="${u}assets/fonts/host-grotesk.woff2" as="font" type="font/woff2" crossorigin>
${pre}<link rel="stylesheet" href="${u}assets/style.css?v=${ver('style.css')}">
${jsonld}<script>document.documentElement.className='js';try{var l=localStorage.getItem('lang');if(l==='it'||l==='en'){var h=document.documentElement;h.setAttribute('data-lang',l);h.setAttribute('lang',l)}}catch(e){}</script>
</head>
<body>
${nav(u)}
${whole(body(u) + '\n' + end(u))}
${scripts ? scripts(u) : ''}<script src="${u}assets/main.js?v=${ver('main.js')}" defer></script>
</body>
</html>
`;
  mkdirSync(join(ROOT, path), { recursive: true });
  writeFileSync(join(ROOT, path, 'index.html'), html);
  console.log(path || '(home)', (html.length / 1024).toFixed(0) + ' KB');
}

const img = (u, src, w, h, en, it, o = '') => `<img src="${u}img/${src}" width="${w}" height="${h}" alt="${esc(en)}" data-it="${esc(it)}" ${o || 'loading="lazy"'} decoding="async">`;
const video = (u, src, poster, w, h, en) => `<video data-src="${u}img/${src}" poster="${u}img/${poster}" width="${w}" height="${h}" muted loop playsinline preload="none" aria-label="${esc(en)}"></video>`;

/* ---------- home ---------- */
const PATHS = [
  ['Feb 2026, now', 'Feb 2026, in corso', 'Space Eagle', 'Project manager of the CubeSat program, chief engineer of CubeSAR. Before that I worked on the recovery system of the ICARO rocket.', 'Project manager del programma CubeSat, chief engineer di CubeSAR. Prima ho lavorato al sistema di recupero del razzo ICARO.', 'space-eagle.jpeg', L.se],
  ['2026, now', '2026, in corso', 'YET, Young Entrepreneurs Together', 'Co-founder. A community for people aged 16 to 23 who are building something.', 'Cofondatore. Una community per chi ha fra i 16 e i 23 anni e sta costruendo qualcosa.', 'yet-fondatori.jpg', 'yet-community/'],
  ['Dec 2026', 'Dic 2026', 'ESA OPS-SAT PRETTY', 'Our experiment is registered with ESA and the flight package is delivered.', 'Il nostro esperimento è registrato da ESA e il pacchetto di volo è consegnato.', 'scena-radar.jpg', '#opssat'],
  ['Nov 2026', 'Nov 2026', 'Project18', 'First ambassador for Italy of the European program for young founders.', 'Primo ambassador per l\'Italia del programma europeo per giovani founder.', 'teenventures-team.jpg', 'https://project18.eu'],
  ['Nov 2026', 'Nov 2026', 'SVST Hackathon, Verbania', 'Selected with Egida, the Arctic route that burns the least fuel.', 'Selezionati con Egida, la rotta artica che consuma meno carburante.', 'egida-rotte.jpg', 'iceroute/egida/'],
  ['Oct 2026', 'Ott 2026', 'New Space Consulting', 'I wrote an article on ice maps made on board the satellite.', 'Ho scritto un articolo sulle mappe del ghiaccio fatte a bordo del satellite.', 'scena-greenland.jpg', L.art],
  ['Oct 2026', 'Ott 2026', 'YET Business Hackathon', 'The first hackathon I organised, with Enter Academy. 25 applications.', 'Il primo hackathon che ho organizzato, con Enter Academy. 25 candidature.', 'yet-palco.jpg', ''],
  ['Oct 2026', 'Ott 2026', 'hackTurin', '2nd place and €1,000 with To.Be, in the Smart Crossing challenge.', '2º posto e 1.000 € con To.Be, nella challenge Smart Crossing.', 'hackturin-premio.jpg', 'tobe/'],
  ['Jun 2026', 'Giu 2026', 'EO Makerspace Hackathon, ESA Φ-lab', '1st place in Frascati with IceRoute, after six months of work.', '1º posto a Frascati con IceRoute, dopo sei mesi di lavoro.', 'esa-hackathon.jpeg', 'iceroute/'],
  ['Feb to Jun 2026', 'Feb-giu 2026', 'EdUnity', 'Co-founder and CTO until I left. 2nd in Italy at Fin4Teen by SellaLab.', 'Cofondatore e CTO finché non sono uscito. 2º in Italia a Fin4Teen di SellaLab.', 'fin4teen.jpeg', 'edunity/'],
  ['2026', '2026', 'Seeker-II', 'A model rocket with a flight computer I designed.', 'Un razzo modello con un computer di volo progettato da me.', 'seeker-ii-scrivania.jpg', 'seeker/'],
  ['2025', '2025', 'Seeker-One', 'The first vehicle of the program: geometry, stability, parachute.', 'Il primo vettore del programma: geometria, stabilità, paracadute.', 'seeker-one.jpg', 'seeker/'],
  ['2024', '2024', 'First rocket', 'Built at my desk, at 14.', 'Costruito sulla mia scrivania, a 14 anni.', 'primo-razzo-2024.jpg', 'seeker/', 'Primo razzo'],
  ['2023 to 2028', '2023-2028', 'Liceo Scientifico Galileo Ferraris', 'High school in Turin. Everything above happened next to it.', 'Il liceo, a Torino. Tutto quello che c\'è qui sopra è successo nel frattempo.', 'ritratto.jpeg', ''],
];
const FILM = [['iceroute-premio.jpeg', 1600, 900, 'ESA ESRIN, Frascati'], ['hackturin-team.jpg', 1400, 933, 'hackTurin 2026'], ['yet-13-settembre.jpg', 1600, 1066, 'YET, September 2026', 'YET, settembre 2026'], ['cubesar-2u.jpg', 1200, 1600, 'CubeSAR, the bench demo', 'CubeSAR, la demo da banco'], ['teenventures-iceroute.jpg', 1396, 785, 'IceRoute at TeenVentures', 'IceRoute a TeenVentures'], ['seeker-ii.jpeg', 1600, 1200, 'Seeker-II'], ['yet-sala.jpg', 1600, 1200, 'A YET meeting', 'Un incontro YET'], ['hackturin-mole.jpg', 1200, 1200, 'To.Be in its Mole-shaped case', 'To.Be nel case a forma di Mole'], ['cubesar-banco.jpg', 1600, 1200, 'My desk, most evenings', 'La mia scrivania, quasi tutte le sere']];

/* ---------- divulgazione ----------
   Numeri letti dal profilo TikTok il 29 dicembre 2026. Quando li aggiorni, cambia anche STATS_DAY. */
const STATS_DAY = ['29 December 2026', '29 dicembre 2026'];
const TT = id => `${L.tt}/photo/${id}`;
const DECKS = [
  { k: 'ml', id: '7705049174378548513', n: 6, w: 760, h: 950, tab: ['Machine learning', 'Machine learning'],
    h3: ['5 projects that teach you machine learning math', '5 progetti che ti insegnano la matematica del machine learning'],
    p: ['Linear regression that finds Kepler\'s third law again from 35 real orbits. PCA on a satellite image. A neural network for sea ice, a Markov chain for solar storms, and a decision tree that rediscovers NASA\'s rule for dangerous asteroids.', 'Una regressione lineare che ritrova la terza legge di Keplero da 35 orbite vere. La PCA su un\'immagine satellitare. Una rete neurale per il ghiaccio marino, una catena di Markov per le tempeste solari, e un albero di decisione che riscopre la regola della NASA per gli asteroidi pericolosi.'],
    s: [['29.5K', '29,5K', 'views', 'visualizzazioni'], ['1,471', '1.471', 'saves, one every 20 views', 'salvataggi, uno ogni 20 visualizzazioni']] },
  { k: 'la', id: '7707294115993488673', n: 6, w: 506, h: 632, tab: ['Linear algebra', 'Algebra lineare'],
    h3: ['5 projects that teach you linear algebra', '5 progetti che ti insegnano l\'algebra lineare'],
    p: ['Rotation matrices to follow the ISS, the cross product on the orbit of Mars, least squares on Mercury, SVD on a picture of the Sun, and the eigenvalues that explain why the James Webb telescope has to keep correcting its position.', 'Matrici di rotazione per seguire la ISS, il prodotto vettoriale sull\'orbita di Marte, i minimi quadrati su Mercurio, la SVD su una foto del Sole, e gli autovalori che spiegano perché il telescopio James Webb deve correggere di continuo la sua posizione.'],
    s: [['5.5K', '5,5K', 'views', 'visualizzazioni'], ['150', '150', 'saves', 'salvataggi']] },
  { k: 'rk', id: '7706526981386472737', n: 5, w: 506, h: 632, tab: ['Rockets', 'Razzi'],
    h3: ['My rockets, and the physics behind each one', 'I miei razzi, e la fisica dietro a ognuno'],
    p: ['Four rockets, one idea each: why a rocket flies straight, how fast it comes down under a parachute, what a flight computer measures, and why the big ones are mostly fuel.', 'Quattro razzi, un\'idea per ognuno: perché un razzo vola dritto, a che velocità scende con il paracadute, cosa misura un computer di volo, e perché quelli grandi sono quasi tutti carburante.'],
    s: [['3.2K', '3,2K', 'views', 'visualizzazioni'], ['4', '4', 'rockets', 'razzi']] },
];
const POSTS = [
  ['p-world', 900, 503, '7722158511781727527', '282.9K', 'Aerospace universities in the world, ranked', 'Le università di aerospaziale nel mondo, in classifica'],
  ['p-europe', 610, 643, '7721364559763688737', '256.4K', 'The same, for Europe', 'La stessa cosa, per l\'Europa'],
  ['p-stack', 506, 632, '7702770680881761569', '193.9K', 'What I work with now', 'Con cosa lavoro adesso'],
  ['p-linkedin', 790, 592, '7719196167397051681', '140.9K', 'LinkedIn at 17', 'LinkedIn a 17 anni'],
  ['p-hackathon', 720, 720, '7710245376829263137', '55.2K', 'What you need to win a hackathon', 'Cosa serve per vincere un hackathon'],
  ['p-satellite', 506, 632, '7699584378430623009', '49.1K', 'Building a satellite', 'Costruire un satellite'],
  ['p-nerd', 506, 632, '7723725778126392615', '31.3K', 'Being a nerd is a flex', 'Essere nerd è una figata'],
];
const contentSection = u => `<section class="sec wrap" id="content">
  <div class="head"><h2>${t('I explain it while I build it', 'Lo spiego mentre lo costruisco')}</h2>${p('On TikTok I am <a class="link" href="' + L.tt + '" ' + ext + '>@imdoublef</a>. I show what I am working on, and I make carousels that teach the math behind it with real data: orbits, satellite images, solar storms, asteroids.', 'Su TikTok sono <a class="link" href="' + L.tt + '" ' + ext + '>@imdoublef</a>. Faccio vedere a cosa sto lavorando, e faccio caroselli che insegnano la matematica che c\'è dietro con dati veri: orbite, immagini satellitari, tempeste solari, asteroidi.', 'lede')}</div>
  <div class="read">
    <div class="read__t">
      <div class="tabs" role="tablist" aria-label="Carousels">${DECKS.map((d, i) => `<button type="button" role="tab" id="tab-${d.k}" aria-controls="deck-${d.k}" aria-selected="${!i}"${i ? ' tabindex="-1"' : ''}>${t(...d.tab)}</button>`).join('')}</div>
      ${DECKS.map((d, i) => `<div class="read__i" data-for="${d.k}"${i ? ' hidden' : ''}><h3>${t(...d.h3)}</h3>${p(...d.p)}<dl>${d.s.map(([a, aI, x, xI]) => `<div><dt>${t(x, xI)}</dt><dd>${t(a, aI)}</dd></div>`).join('')}</dl><a class="pill" href="${TT(d.id)}" ${ext}>${t('Open it on TikTok', 'Aprilo su TikTok')}</a></div>`).join('\n      ')}
    </div>
    <div class="read__d">
      ${DECKS.map((d, i) => `<div class="deck" id="deck-${d.k}" role="tabpanel" aria-labelledby="tab-${d.k}" tabindex="0"${i ? ' hidden' : ''}>${Array.from({ length: d.n }, (_, k) => `<div><button type="button" data-zoom aria-label="Slide ${k + 1} / ${d.n}"><img src="${u}img/tiktok/${d.k}-${k}.jpg" width="${d.w}" height="${d.h}" alt="${esc(d.h3[0])}, slide ${k + 1}" data-it="${esc(d.h3[1])}, slide ${k + 1}" loading="lazy" decoding="async"></button></div>`).join('')}</div>`).join('\n      ')}
      <div class="deck__n"><button class="pill" type="button" data-deck="-1">${t('Back', 'Indietro')}</button><button class="pill" type="button" data-deck="1">${t('Next', 'Avanti')}</button><span class="note">${t('Tap a slide to read it bigger.', 'Tocca una slide per leggerla più grande.')}</span></div>
    </div>
  </div>
  <div class="grid spec nums">
    <div class="box"><b>${t('10.1K', '10,1K')}</b>${p('Followers.', 'Follower.')}</div>
    <div class="box"><b>${t('1.5M', '1,5M')}</b>${p('Views on the 34 posts online now, all from October 2026 on.', 'Visualizzazioni sui 34 post online adesso, tutti da ottobre 2026 in poi.')}</div>
    <div class="box"><b>${t('17K', '17K')}</b>${p('Saves on the same posts. It is the number I look at the most.', 'Salvataggi sugli stessi post. È il numero che guardo di più.')}</div>
    <div class="box"><b>${t('263K', '263K')}</b>${p('Likes on the account.', 'Mi piace sull\'account.')}</div>
  </div>
  <h3 class="wall__h">${t('The ones people watched the most', 'Quelli che hanno guardato di più')}</h3>
  <div class="wall">${POSTS.map(([f, w, h, id, v, a, b]) => `<a href="${TT(id)}" ${ext} style="--r:${(w / h).toFixed(3)}"><span class="pic"><img src="${u}img/tiktok/${f}.jpg" width="${w}" height="${h}" alt="" loading="lazy" decoding="async"></span><strong>${t(v, v.replace('.', ','))}</strong><em>${t(a, b)}</em></a>`).join('')}</div>
  <div class="grid work more">
    ${card('w4', L.art, `<span class="quote"><img src="${u}img/scena-radar.jpg" width="1200" height="720" alt="" loading="lazy" decoding="async"></span>`, t('An article on New Space Consulting', 'Un articolo su New Space Consulting'), p('Ships sail the Arctic on yesterday\'s ice map. I explain why the map should be made on board the satellite. October 2026.', 'Le navi attraversano l\'Artico con la mappa del ghiaccio di ieri. Spiego perché la mappa andrebbe fatta a bordo del satellite. Ottobre 2026.'))}
    <div class="box w4"><span class="pic">${img(u, 'teenventures-iceroute.jpg', 1396, 785, 'Presenting IceRoute at TeenVentures Demo Night', 'La presentazione di IceRoute alla TeenVentures Demo Night')}</span><div class="txt"><h3>${t('On stage', 'Sul palco')}</h3>${p('IceRoute at TeenVentures Demo Night, and the evenings of YET, where I am one of the hosts.', 'IceRoute alla TeenVentures Demo Night, e le serate di YET, dove sono uno di quelli che conducono.')}</div></div>
    <a class="box w4 collab" href="mailto:federico.fassio@spaceeagle.it?subject=TikTok"><div class="txt"><h3>${t('Work with me', 'Lavoriamo insieme')}</h3>${p('If you make a tool that people like me would really use, for studying, coding or building hardware, write to me with an idea.', 'Se fai uno strumento che uno come me userebbe davvero, per studiare, programmare o costruire hardware, scrivimi con un\'idea.')}<p class="win">federico.fassio<wbr>@spaceeagle.it</p></div></a>
  </div>
  <p class="note">${t('TikTok numbers read on ' + STATS_DAY[0] + '.', 'Numeri di TikTok letti il ' + STATS_DAY[1] + '.')}</p>
</section>
`;

const cap = (big, bigIt, h, hIt, a, b, x = '') => `<div class="cap"><b>${t(big, bigIt)}</b><h2>${t(h, hIt)}</h2>${p(a, b)}${x}</div>`;
const card = (cls, href, vis, h, body, win) => `<a class="box ${cls}" href="${href}"${href.startsWith('http') ? ' ' + ext : ''}>${vis}<div class="txt"><h3>${h}</h3>${body}${win ? `<p class="win">${win}</p>` : ''}</div></a>`;

page({
  path: '', title: 'Federico Fassio. I build things that have to work on their own', titleIt: 'Federico Fassio. Costruisco cose che devono funzionare da sole',
  desc: 'Federico Fassio, Turin. I lead the CubeSat program at Space Eagle. IceRoute won ESA\'s EO Makerspace Hackathon, and our next experiment is registered for the ESA satellite OPS-SAT PRETTY.',
  jsonld: `<script type="application/ld+json">${JSON.stringify([{ '@context': 'https://schema.org', '@type': 'WebSite', name: 'Federico Fassio', alternateName: 'federicofassio.it', url: SITE }, { '@context': 'https://schema.org', '@type': 'Person', name: 'Federico Fassio', url: SITE, jobTitle: 'CubeSat project manager and CubeSAR chief engineer, Space Eagle APS', email: 'mailto:' + MAIL, address: { '@type': 'PostalAddress', addressLocality: 'Torino', addressCountry: 'IT' }, affiliation: { '@type': 'Organization', name: 'Space Eagle APS', url: L.se }, knowsAbout: ['Synthetic aperture radar', 'Earth observation', 'Onboard edge computing', 'Machine learning', 'Rocketry', 'PCB design'], sameAs: [L.li, L.ig, L.tt, L.gh] }])}</script>\n`,
  scripts: u => `<script src="${u}assets/ice-data.js?v=${ver('ice-data.js')}" defer></script>\n<script src="${u}assets/gl.js?v=${ver('gl.js')}" defer onerror="document.documentElement.classList.add('no-ice','no-sat')"></script>\n`,
  body: u => `<main id="main">
<section class="story" data-step="-1" aria-label="IceRoute">
  <div class="pin">
    <canvas id="ice" aria-hidden="true"></canvas>
    <div class="hero">
      <h1>${t('I build things that have to work on their own.', 'Costruisco cose che devono funzionare da sole.')}</h1>
      <p class="lede">${t('Federico Fassio, <span class="age">17</span>, Turin. I lead the CubeSat program at Space Eagle, and our next experiment is registered for an ESA satellite.', 'Federico Fassio, <span class="age">17</span> anni, Torino. Guido il programma CubeSat di Space Eagle, e il nostro prossimo esperimento è registrato per un satellite ESA.')}</p>
      <div class="pills"><a class="pill on" href="#work">${t('See the work', 'Guarda i progetti')}</a><a class="pill" href="#contact">${t('Get in touch', 'Scrivimi')}</a></div>
    </div>
    ${cap('48 MB', '48 MB', 'This radar picture of the Arctic', 'Questa foto radar dell\'Artico', 'Radar sees the ice through clouds and in the dark. But the whole scene has to reach the ground before anyone can read it, and by then the ice has moved.', 'Il radar vede il ghiaccio attraverso le nuvole e al buio. Però tutta la scena deve arrivare a terra prima che qualcuno la legga, e intanto il ghiaccio si è mosso.')}
    ${cap('2 MB', '2 MB', 'A neural network small enough to go along', 'Una rete neurale abbastanza piccola da viaggiare con lui', 'I trained it to split the scene into open water, thin ice and thick ice. It is made to run on the satellite, right after the picture.', 'L\'ho addestrata a dividere la scena in acqua libera, ghiaccio sottile e ghiaccio spesso. È fatta per girare sul satellite, subito dopo la foto.')}
    ${cap('522 km', '522 km', 'The route this ship is allowed to take', 'La rotta che questa nave può fare davvero', 'The straight line is 496 km, but it crosses land and ice that the IMO rules forbid to this ship, in red. IceRoute finds the way around: 23 and a half hours.', 'La linea retta è di 496 km, ma attraversa terra e ghiaccio che le regole IMO vietano a questa nave, in rosso. IceRoute trova la strada per girarci intorno: 23 ore e mezza.')}
    ${cap('172 KB', '172 KB', 'What the ship actually needs', 'Quello che serve davvero alla nave', 'The ice map and the route, 281 times less data than the picture. On a typical scene it is 439. This idea won ESA\'s EO Makerspace Hackathon in June 2026.', 'La mappa del ghiaccio e la rotta, 281 volte meno dati della foto. Su una scena tipica sono 439. Con questa idea abbiamo vinto l\'EO Makerspace Hackathon dell\'ESA a giugno 2026.', `<a class="pill" href="iceroute/">${t('Open IceRoute', 'Apri IceRoute')}</a>`)}
    <div class="ticks"><span>${t('A real Sentinel-1 scene: Hudson Strait, 1 July 2020. Map and route come from IceRoute, run on the ground.', 'Una scena Sentinel-1 vera: Stretto di Hudson, 1 luglio 2020. Mappa e rotta sono di IceRoute, calcolate a terra.')}</span><ol aria-hidden="true"><li><i></i></li><li><i></i></li><li><i></i></li><li><i></i></li></ol></div>
  </div>
</section>

<section class="sec wrap" id="results">
  <div class="head"><h2>${t('What came out of it', 'Cosa ne è uscito')}</h2></div>
  <div class="grid res">
    <a class="box lead" href="iceroute/"><span class="pic raw">${img(u, 'esa-hackathon.jpeg', 1125, 671, 'The Space Eagle team at ESA in Frascati with the first prize', 'Il team Space Eagle all\'ESA di Frascati con il primo premio')}</span><span class="big">${t('1st', '1º')}</span>${p('<strong>EO Makerspace Hackathon, ESA Φ-lab</strong>With IceRoute. Frascati, June 2026.', '<strong>EO Makerspace Hackathon, ESA Φ-lab</strong>Con IceRoute. Frascati, giugno 2026.')}</a>
    <a class="box" href="tobe/"><span class="big">${t('2nd', '2º')}</span>${p('<strong>hackTurin 2026</strong>With To.Be, Smart Crossing challenge.', '<strong>hackTurin 2026</strong>Con To.Be, challenge Smart Crossing.')}</a>
    <a class="box" href="edunity/"><span class="big">${t('2nd', '2º')}</span>${p('<strong>Fin4Teen, SellaLab</strong>With EdUnity, national ranking.', '<strong>Fin4Teen, SellaLab</strong>Con EdUnity, classifica nazionale.')}</a>
    <a class="box" href="yet-community/"><span class="big">200</span>${p('<strong>Members in YET</strong>And seven events across Italy.', '<strong>Ragazzi in YET</strong>E sette eventi in giro per l\'Italia.')}</a>
    <a class="box" href="#content"><span class="big">10K</span>${p('<strong>Followers on TikTok</strong>I explain what I build, as @imdoublef.', '<strong>Follower su TikTok</strong>Spiego quello che costruisco, su @imdoublef.')}</a>
  </div>
</section>

<section class="sec wrap" id="opssat">
  <div class="ops">
    <div>
      <h2>${t('Next, a real satellite', 'Adesso, un satellite vero')}</h2>
      ${p('ESA registered our experiment, called ELE, to run on OPS-SAT PRETTY, a CubeSat that is already in orbit. It is IceRoute in its smallest form: radar tiles go up, the network on board tells ice from water, the map comes down.', 'ESA ha registrato il nostro esperimento, si chiama ELE, per farlo girare su OPS-SAT PRETTY, un CubeSat che è già in orbita. È IceRoute nella forma più piccola: le tessere radar salgono, la rete a bordo distingue ghiaccio e acqua, la mappa scende.', 'lede')}
      <ol class="steps">
        <li class="done"><span>${t('2 Dec 2026', '2 dic 2026')}</span><span>${t('Registered by ESA', 'Registrato da ESA')}</span></li>
        <li class="done"><span>${t('15 Dec 2026', '15 dic 2026')}</span><span>${t('Flight package v1.0 delivered', 'Pacchetto di volo v1.0 consegnato')}</span></li>
        <li class="now"><span>${t('Next', 'Prossimo')}</span><span>${t('Test on the FlatSat at TU Graz', 'Prova sul FlatSat a TU Graz')}</span></li>
        <li><span>${t('Then', 'Poi')}</span><span>${t('The run in orbit', 'La prova in orbita')}</span></li>
      </ol>
    </div>
    <div>
      <div class="board" role="img" aria-label="Radar tiles turning into an ice map"></div>
      <p class="note">${t('Radar on one side, ice map on the other. Sea ice off East Greenland, 13 October 2020, mapped by IceRoute\'s network on my PC. Touch a tile to see the radar again.', 'Da una parte il radar, dall\'altra la mappa del ghiaccio. Groenlandia orientale, 13 ottobre 2020, mappata dalla rete di IceRoute sul mio PC. Tocca una tessera per rivedere il radar.')}</p>
    </div>
  </div>
</section>

<section class="sec wrap" id="cubesar">
  <div class="bay">
    <div class="bay__t"><h2>CubeSAR</h2>${p('A 2U satellite we are building to fly under a stratospheric balloon. It takes its own radar images, processes them on board and sends down only the result.', 'Un satellite 2U che stiamo costruendo per volare sotto un pallone stratosferico. Fa le sue immagini radar, le elabora a bordo e manda giù solo il risultato.', 'lede')}<a class="pill" href="cubesar/">${t('Open CubeSAR', 'Apri CubeSAR')}</a></div>
    <div class="cv"><canvas id="sat" role="img" aria-label="3D model of the CubeSAR 2U that comes apart while you scroll"></canvas>
      <div class="tag dn" data-at="ant"><span>${t('Radar antenna, 5.8 GHz', 'Antenna radar, 5,8 GHz')}</span></div>
      <div class="tag wide" data-at="sol"><span>${t('Solar cells', 'Celle solari')}</span></div>
      <div class="tag t3" data-at="rad"><span>${t('Radar board', 'Scheda radar')}</span></div>
      <div class="tag wide t2" data-at="obc"><span>${t('Onboard computer', 'Computer di bordo')}</span></div>
    </div>
    <p class="note">${t('Simplified model, drawn from our CAD. Drag to turn it.', 'Modello semplificato, disegnato dal nostro CAD. Trascinalo per girarlo.')}</p>
  </div>
  <div class="grid spec">
    <div class="box"><b>${t('30.3 km', '30,3 km')}</b>${p('Where the balloon bursts in our flight simulation, after 74 minutes. Then a parachute.', 'Dove scoppia il pallone nella nostra simulazione di volo, dopo 74 minuti. Poi paracadute.')}</div>
    <div class="box"><b>${t('5.8 GHz', '5,8 GHz')}</b>${p('A radar we designed ourselves, made to image the ground about 10 km away.', 'Un radar progettato da noi, per riprendere il terreno a circa 10 km di distanza.')}</div>
    <div class="box"><b>${t('227 mm', '227 mm')}</b>${p('Long, and 100 by 100 on the ends. Two CubeSat units, one next to the other.', 'Di lunghezza, e 100 per 100 alle estremità. Due unità CubeSat, una accanto all\'altra.')}</div>
    <div class="box"><b>${t('4 students', '4 studenti')}</b>${p('Is the team I coordinate. I am project manager and chief engineer.', 'È il team che coordino. Sono project manager e chief engineer.')}</div>
  </div>
</section>

<section class="sec wrap" id="work">
  <div class="head"><h2>${t('Things I have built', 'Cose che ho costruito')}</h2>${p('Satellites, rockets, a community, hackathons. I like to take something messy, like a radar scene or a street, and get one useful answer out of it.', 'Satelliti, razzi, una community, hackathon. Mi piace prendere qualcosa di confuso, come una scena radar o una strada, e tirarne fuori una risposta utile.', 'lede')}</div>
  <div class="grid work">
    ${card('w7', 'iceroute/', `<span class="pic raw">${video(u, 'iceroute-demo.mp4', 'iceroute-demo.jpg', 1280, 746, 'The IceRoute demo: ice map, forbidden stretches and route')}</span>`, 'IceRoute', p('Sea ice mapping and Arctic routes, sized for a CubeSat. About 25,000 lines of Python and more than 600 tests, written by me after the hackathon.', 'Mappe del ghiaccio marino e rotte artiche, a misura di CubeSat. Circa 25.000 righe di Python e più di 600 test, scritti da me dopo l\'hackathon.'), t('1st place, ESA Φ-lab', '1º posto, ESA Φ-lab'))}
    ${card('w5', 'yet-community/', `<span class="pic">${img(u, 'yet.jpg', 1600, 1200, 'A YET evening in Turin', 'Una serata YET a Torino')}</span>`, 'YET', p('Young Entrepreneurs Together. A community for people aged 16 to 23 who are building something. No selection, no fee.', 'Young Entrepreneurs Together. Una community per chi ha fra i 16 e i 23 anni e sta costruendo qualcosa. Niente selezione, niente quota.'), t('About 200 members', 'Circa 200 membri'))}
    ${card('w4', 'seeker/', `<span class="rocket">${img(u, 'seeker-ii-profilo.png', 701, 129, 'Side view of Seeker-II in OpenRocket', 'Vista laterale di Seeker-II in OpenRocket')}</span>`, 'Seeker', p('Model rockets from simulation to recovery. Seeker-II carries a flight computer I designed and reaches 320 m in OpenRocket.', 'Razzi modello, dalla simulazione al recupero. Seeker-II porta un computer di volo progettato da me e in OpenRocket arriva a 320 m.'), t('First rocket at 14', 'Primo razzo a 14 anni'))}
    ${card('w4', 'tobe/', `<span class="pic">${img(u, 'hackturin-premio.jpg', 1600, 1067, 'The award ceremony at hackTurin 2026', 'La premiazione a hackTurin 2026')}</span>`, 'To.Be', p('Pods on city buses that spot abandoned waste and full bins and tell whoever has to fix it. Four of us built it in a weekend.', 'Pod sui bus di linea che riconoscono rifiuti abbandonati e cassonetti pieni e avvisano chi deve intervenire. Costruito in quattro in un fine settimana.'), t('2nd place, hackTurin', '2º posto, hackTurin'))}
    ${card('w4', 'edunity/', `<span class="pic">${img(u, 'edunity.jpeg', 1600, 1200, 'The EdUnity team', 'Il team di EdUnity')}</span>`, 'EdUnity', p('A free AI study platform for students with learning disabilities and student athletes. I co-founded it, was CTO, then left.', 'Una piattaforma gratuita per studiare con l\'AI, per studenti con DSA e studenti-atleti. L\'ho cofondata, sono stato CTO, poi sono uscito.'), t('2nd place, Fin4Teen', '2º posto, Fin4Teen'))}
  </div>
</section>

${contentSection(u)}
<section class="sec wrap" id="path">
  <div class="head"><h2>${t('Timeline', 'Percorso')}</h2></div>
  <div class="path">
    <ol>${PATHS.map(([d, dI, h, a, b, pic, href, hIt]) => { const tag = href ? `a href="${href}"${href.startsWith('http') ? ' ' + ext : ''}` : 'div'; return `
      <li data-pic="${u}img/${pic}"${pic === 'iceroute-premio.jpeg' ? ' data-pos="60% 50%"' : pic === 'space-eagle.jpeg' ? ' data-pos="46% 50%"' : ''}><${tag}><span>${t(d, dI)}</span><span><strong>${t(h, hIt || h)}</strong><em>${t(a, b)}</em></span></${href ? 'a' : 'div'}></li>`; }).join('')}
    </ol>
    <div><div class="path__pic" aria-hidden="true"></div></div>
  </div>
</section>

<section class="sec wrap" id="about">
  <div class="about">
    ${img(u, 'teenventures-pitch.jpg', 1600, 900, 'Federico on stage presenting the IceRoute console', 'Federico sul palco mentre presenta la console di IceRoute')}
    <div class="about__t">
      <h2>${t('I start from a physical problem and stop when it runs', 'Parto da un problema fisico e mi fermo quando gira')}</h2>
      ${p('I am <span class="age">17</span> and I go to Liceo Scientifico Galileo Ferraris in Turin. I built my first rocket at 14, then I wanted it to measure its own flight, and from there I got to electronics, satellites and machine learning.', 'Ho <span class="age">17</span> anni e vado al Liceo Scientifico Galileo Ferraris di Torino. Il primo razzo l\'ho costruito a 14 anni, poi volevo che misurasse il suo volo, e da lì sono arrivato a elettronica, satelliti e machine learning.')}
      ${p('I want to study aerospace engineering. What interests me most is AI that runs on board: satellites that understand what they see, and send down an answer instead of a file.', 'Voglio studiare ingegneria aerospaziale. La cosa che mi interessa di più è l\'AI che gira a bordo: satelliti che capiscono quello che vedono e mandano giù una risposta invece di un file.')}
      ${p('Outside of this: motorsport, calisthenics, and four study trips between England, Scotland, Spain and Ireland.', 'Fuori da qui: motorsport, calisthenics, e quattro viaggi studio fra Inghilterra, Scozia, Spagna e Irlanda.')}
    </div>
  </div>
  <div class="grid stack">
    ${[['Languages', 'Linguaggi', 'Python, C++, JavaScript, Bash, VHDL'], ['Machine learning', 'Machine learning', 'PyTorch, ONNX Runtime, NumPy, pandas, scikit-learn'], ['Web', 'Web', 'React, Vite, Firebase, Cloudflare, WebGL'], ['Hardware', 'Hardware', 'KiCad, ESP32, Arduino, Raspberry Pi, FPGA, LoRa'], ['Design and simulation', 'Progettazione e simulazione', 'Fusion 360, OpenRocket, OrcaSlicer, 3D printing', 'Fusion 360, OpenRocket, OrcaSlicer, stampa 3D']].map(([a, b, c, d]) => `<div class="box"><h3>${t(a, b)}</h3>${p(c, d || c)}</div>`).join('\n    ')}
  </div>
</section>

<div class="film" tabindex="0" role="group" aria-label="Photos">${FILM.map(([f, w, h, a, b]) => `<figure>${img(u, f, w, h, a, b || a)}<figcaption>${t(a, b || a)}</figcaption></figure>`).join('')}</div>
</main>`
});

/* ---------- pagine dei progetti ---------- */
const ORDER = [['iceroute/', 'IceRoute'], ['cubesar/', 'CubeSAR'], ['yet-community/', 'YET'], ['tobe/', 'To.Be'], ['seeker/', 'Seeker'], ['edunity/', 'EdUnity']];
const facts = f => `<div class="facts">${f.map(([b, bI, a, aI]) => `<div class="box"><b>${t(b, bI)}</b>${p(a, aI)}</div>`).join('')}</div>`;
/* [larghezza su 12, proporzioni, file, w, h, didascalia en, it, opzione] */
const gal = (u, G) => `<div class="gal">${G.map(([n, a, f, w, h, en, it, o]) => `<figure class="w${n}" style="--a:${a}"><div class="shot h${o === 'fit' ? ' fit' : ''}">${f.endsWith('.mp4') ? video(u, f, o, w, h, en) : img(u, f, w, h, en, it)}</div><figcaption>${t(en, it)}</figcaption></figure>`).join('')}</div>`;
const link = (h, en, it, on) => `<a class="pill${on ? ' on' : ''}" href="${h}"${h.startsWith('http') ? ' ' + ext : ''}>${t(en, it || en)}</a>`;
function project(o) {
  const i = ORDER.findIndex(x => x[0] === o.path), prev = o.prev || ORDER[(i + ORDER.length - 1) % ORDER.length], next = o.next || ORDER[(i + 1) % ORDER.length];
  page({ path: o.path, title: `${o.name}. Federico Fassio`, desc: o.desc, cover: 'img/' + o.cover, body: u => `<main id="main" class="page wrap">
  <div class="top"><div><h1>${o.name}</h1></div><div>${p(o.lede[0], o.lede[1], 'lede')}${p(o.role[0], o.role[1], 'role')}</div></div>
  ${o.lead(u)}
  ${facts(o.facts)}
  <div class="body"><h2>${t(...o.h)}</h2><div class="copy">${o.copy.map(x => p(x[0], x[1])).join('\n')}<div class="pills">${o.links.join('')}</div></div></div>
  ${o.more ? o.more(u) : ''}
  <nav class="next" aria-label="Projects"><a class="box" href="${u}${prev[0]}"><span>${t('Previous', 'Precedente')}</span><strong>${prev[1]}</strong></a><a class="box" href="${u}${next[0]}"><span>${t('Next', 'Successivo')}</span><strong>${next[1]}</strong></a></nav>
</main>` });
}
const shot = x => `<div class="shot">${x}</div>`;

project({
  path: 'iceroute/', name: 'IceRoute', cover: 'iceroute-demo.jpg',
  desc: 'IceRoute maps Arctic sea ice from radar and finds the route a ship is allowed to take, with a 2 MB model sized for a CubeSat. 1st place, ESA EO Makerspace Hackathon 2026.',
  lede: ['A satellite that reads the ice by itself and sends the ship a route, not a picture.', 'Un satellite che legge il ghiaccio da solo e manda alla nave una rotta, non una foto.'],
  role: ['Project manager and author of the software, Space Eagle. 1st place at the EO Makerspace Hackathon 2026, ESA Φ-lab.', 'Project manager e autore del software, Space Eagle. 1º posto all\'EO Makerspace Hackathon 2026, ESA Φ-lab.'],
  lead: u => `<a class="shot demo" href="${DEMO}" ${ext}>${video(u, 'iceroute-demo.mp4', 'iceroute-demo.jpg', 1280, 746, 'The IceRoute demo: ice map, forbidden stretches and route')}<span class="pill on">${t('Try it on six real scenes', 'Provalo su sei scene vere')}</span></a>`,
  facts: [['439 to 1', '439 a 1', 'Less data to send down, measured against the compressed radar scene.', 'Dati in meno da mandare a terra, misurati rispetto alla scena radar compressa.'], ['2.05 MB', '2,05 MB', 'The INT8 model, 1.96 million parameters.', 'Il modello INT8, 1,96 milioni di parametri.'], ['90.6 %', '90,6 %', 'Accuracy between ice and water on the official test set. mIoU 0.532 on three classes.', 'Accuratezza fra ghiaccio e acqua sul test set ufficiale. mIoU 0,532 su tre classi.'], ['148 KB', '148 KB', 'The packet for the ship. The route alone is 431 bytes.', 'Il pacchetto per la nave. La rotta da sola è di 431 byte.']],
  h: ['The ice map should be ready before the satellite is gone', 'La mappa del ghiaccio dovrebbe essere pronta prima che il satellite se ne vada'],
  copy: [
    ['Today ice charts reach a ship hours after the satellite saw the ice, and the fastest service still processes the scene on the ground. IceRoute is made to do that step on board: a small U-Net reads a Sentinel-1 radar scene and maps the ice, the IMO POLARIS rules say where a given ship may go and how fast, and A* finds the fastest legal route.', 'Oggi le carte del ghiaccio arrivano alla nave ore dopo che il satellite ha visto il ghiaccio, e il servizio più rapido elabora ancora la scena a terra. IceRoute è fatto per fare quel passo a bordo: una piccola U-Net legge una scena radar Sentinel-1 e mappa il ghiaccio, le regole POLARIS dell\'IMO dicono dove una certa nave può andare e a che velocità, e A* trova la rotta lecita più veloce.'],
    ['The concept won the hackathon with the Space Eagle team. After that I wrote the whole software on my own: data pipeline on the AI4Arctic dataset, training, ONNX export and INT8 quantization, calibration, routing, evaluation and the demo you can open here. About 25,000 lines of Python, more than 600 tests, and a public log with every engineering decision and the measurement behind it.', 'Il concept ha vinto l\'hackathon con il team Space Eagle. Dopo ho scritto da solo tutto il software: pipeline dei dati sul dataset AI4Arctic, addestramento, export ONNX e quantizzazione INT8, calibrazione, rotte, valutazione e la demo che puoi aprire qui. Circa 25.000 righe di Python, più di 600 test, e un registro pubblico con ogni scelta tecnica e la misura che l\'ha decisa.'],
    ['The first estimates were wrong and I corrected them in public. The worst scene is published too, because a captain has to know when not to trust the map.', 'Le prime stime erano sbagliate e le ho corrette in pubblico. Anche la scena peggiore è pubblicata, perché un comandante deve sapere quando non fidarsi della mappa.'],
    ['The next step is ELE, our experiment registered with ESA for OPS-SAT PRETTY: a small version of this network, on a satellite that is already in orbit.', 'Il prossimo passo è ELE, il nostro esperimento registrato da ESA per OPS-SAT PRETTY: una versione piccola di questa rete, su un satellite che è già in orbita.']],
  links: [link(DEMO, 'Open the demo', 'Apri la demo', 1), link('https://github.com/DoubleF35/IceRoute', 'Code', 'Codice'), link('https://github.com/DoubleF35/IceRoute/blob/main/docs/decisions.md', 'Decision log', 'Registro delle decisioni')],
  more: u => `${gal(u, [
    [5, '4/5', 'iceroute-rotta.png', 895, 975, 'A PC6 ship. The direct route, dashed, crosses ice that POLARIS forbids. Only the four waypoints are sent.', 'Una nave PC6. La rotta diretta, tratteggiata, attraversa ghiaccio che POLARIS vieta. Si mandano solo i quattro waypoint.', 'fit'],
    [7, '7/5.02', 'iceroute-premio.jpeg', 1600, 900, 'ESA ESRIN, Frascati, June 2026.', 'ESA ESRIN, Frascati, giugno 2026.'],
    [6, '16/10', 'teenventures-pitch.jpg', 1600, 900, 'Presenting the console at TeenVentures Demo Night.', 'La console alla TeenVentures Demo Night.'],
    [6, '16/10', 'esa-hackathon.jpeg', 1125, 671, 'The team: Simone Avella, Federico Fassio, Giuseppe Mondilla, Lorenzo Razzano. Advisor: Riccardo Apa.', 'Il team: Simone Avella, Federico Fassio, Giuseppe Mondilla, Lorenzo Razzano. Advisor: Riccardo Apa.']])}
  <div class="grid" style="margin-top:clamp(56px,8vw,120px)"><a class="box w12" href="egida/"><span class="pic raw" style="aspect-ratio:16/7;min-height:0">${img(u, 'egida-mvp-rete.jpg', 1600, 900, 'The network at work in the Egida MVP', 'La rete al lavoro nell\'MVP di Egida')}</span><div class="txt"><h3>Egida</h3>${p('IceRoute says where a ship can pass. Egida adds how much it costs, and looks for the route that burns the least fuel. The network runs in your browser.', 'IceRoute dice dove una nave può passare. Egida aggiunge quanto costa, e cerca la rotta che consuma meno carburante. La rete gira nel tuo browser.')}</div></a></div>`
});

const SL = [['Cover: Egida, SVST Hackathon, Verbania 2026', 'Copertina: Egida, SVST Hackathon, Verbania 2026'], ['The problem: a new route is opening', 'Il problema: una nuova rotta si sta aprendo'], ['60 incidents in 2023 alone', '60 incidenti nel solo 2023'], ['Egida: a ship sailing next to an iceberg', 'Egida: una nave accanto a un iceberg'], ['State of the art: 72 hours from the satellite image to the charts on board', 'Stato dell\'arte: 72 ore dall\'immagine satellitare alle carte a bordo'], ['The solution: input, AI at the edge, route optimisation', 'La soluzione: input, AI in edge, ottimizzazione della rotta'], ['Sustainability and impact', 'Sostenibilità e impatto'], ['Savings per ship per year', 'Risparmio per nave all\'anno'], ['Positioning', 'Posizionamento'], ['Market and technology roadmap', 'Mercato e roadmap tecnologica'], ['The team', 'Il team'], ['Thank you', 'Grazie']];
project({
  path: 'iceroute/egida/', name: 'Egida', cover: 'egida-rotte.jpg', prev: ['iceroute/', 'IceRoute'], next: ['cubesar/', 'CubeSAR'],
  desc: 'Egida finds the Arctic route that burns the least fuel, from the ice the satellite sees. The neural network runs in the browser.',
  lede: ['The Arctic route that burns the least fuel, from the ice the satellite sees.', 'La rotta artica che consuma meno carburante, dal ghiaccio che vede il satellite.'],
  role: ['Built on IceRoute. Selected for the SVST Hackathon (Silicon Valley Study Tour), Verbania, November 2026.', 'Nata da IceRoute. Selezionata per l\'SVST Hackathon (Silicon Valley Study Tour), Verbania, novembre 2026.'],
  lead: u => shot(img(u, 'egida-mvp-rete.jpg', 1600, 900, 'The U-Net at work in the MVP: every dot is a real channel', 'La U-Net al lavoro nell\'MVP: ogni punto è un canale vero', ' ')),
  facts: [['−11.7 %', '−11,7 %', 'Fuel and CO₂ against the shortest route.', 'Carburante e CO₂ rispetto alla rotta più corta.'], ['−17.8 %', '−17,8 %', 'Sailing time, with 3.3 % more distance.', 'Tempo di navigazione, con il 3,3 % di distanza in più.'], ['526 bytes', '526 byte', 'The alert sent to the ship.', 'L\'allerta mandata alla nave.'], ['21 s', '21 s', 'To read the whole scene on a normal CPU.', 'Per leggere la scena intera su una CPU normale.']],
  h: ['A few more miles can cost less', 'Qualche miglio in più può costare meno'],
  copy: [
    ['Ice that a ship can cross still slows it down. Egida takes the ice mask from the same U-Net as IceRoute, splits the sea into open water, scattered ice and medium ice, and looks for the route that burns the least fuel instead of the shortest one. The answer comes out as hours, tonnes of fuel, CO₂ and EU ETS cost.', 'Anche il ghiaccio navigabile rallenta la nave. Egida prende la maschera del ghiaccio dalla stessa U-Net di IceRoute, divide il mare in acqua libera, ghiaccio sparso e ghiaccio medio, e cerca la rotta che consuma meno invece della più corta. La risposta esce in ore, tonnellate di carburante, CO₂ e costo EU ETS.'],
    ['The MVP is a web page that runs the network on your own device. You pick one of six real Sentinel-1 scenes, move the start and the end, and get the route as a GeoJSON file. After the first load it works with the network unplugged.', 'L\'MVP è una pagina web che fa girare la rete sul tuo dispositivo. Scegli una di sei scene Sentinel-1 vere, sposti partenza e arrivo, e ricevi la rotta in un file GeoJSON. Dopo il primo caricamento funziona anche staccando internet.'],
    ['The numbers above are for one scene the model had never seen, Hudson Bay on 7 July 2018. Speed and fuel use in ice are stated assumptions, not measurements.', 'I numeri qui sopra sono di una scena che il modello non aveva mai visto, la Baia di Hudson il 7 luglio 2018. Velocità e consumi nel ghiaccio sono ipotesi dichiarate, non misure.'],
    ['We pitched it in five: Giuseppe Mondilla, Federico Fassio, Giuseppe Fiamingo, Leonardo Pellicciotta and Francesco Pio Orsini.', 'L\'abbiamo presentata in cinque: Giuseppe Mondilla, Federico Fassio, Giuseppe Fiamingo, Leonardo Pellicciotta e Francesco Pio Orsini.']],
  links: [link('https://egida-rho.vercel.app/', 'Open the MVP', 'Apri l\'MVP', 1)],
  more: u => `${gal(u, [
    [5, '4/4.72', 'egida-rotte.jpg', 1400, 1653, 'Hudson Bay. Red is the shortest route, green is Egida.', 'Baia di Hudson. In rosso la rotta più corta, in verde Egida.', 'fit'],
    [7, '16/9', 'egida-mvp-vede.jpg', 1600, 900, 'From the radar image to the ice map.', 'Dall\'immagine radar alla mappa del ghiaccio.'],
    [12, '16/9', 'egida-mvp-rotta.jpg', 1600, 900, 'The route, and the GeoJSON for the chart on board.', 'La rotta, e il GeoJSON per la carta di bordo.']])}
  <div class="body" style="padding-bottom:30px"><h2>${t('The pitch', 'Il pitch')}</h2><div class="copy">${p('Twelve slides, in Italian, as we showed them in Verbania.', 'Dodici slide, come le abbiamo mostrate a Verbania.')}</div></div>
  <ol class="slides" tabindex="0" aria-label="Slides">${SL.map(([a, b], i) => `<li>${img(u, `egida-slide-${String(i + 1).padStart(2, '0')}.jpg`, 1600, 900, `Slide ${i + 1}. ${a}`, `Slide ${i + 1}. ${b}`)}</li>`).join('')}</ol>
  <div class="pills"><button class="pill" type="button" data-prev>${t('Back', 'Indietro')}</button><button class="pill" type="button" data-next>${t('Forward', 'Avanti')}</button><span class="dim" data-n>1 / 12</span></div>`
});

project({
  path: 'cubesar/', name: 'CubeSAR', cover: 'balloon-cubesar-render.jpg',
  desc: 'CubeSAR is a 2U CubeSat with its own 5.8 GHz radar, built by students at Space Eagle to fly under a stratospheric balloon and process radar data on board.',
  lede: ['A 2U satellite with its own radar, made to fly under a stratospheric balloon.', 'Un satellite 2U con il suo radar, fatto per volare sotto un pallone stratosferico.'],
  role: ['Project manager and chief engineer, Space Eagle. In development.', 'Project manager e chief engineer, Space Eagle. In sviluppo.'],
  lead: u => shot(img(u, 'balloon-cubesar-render.jpg', 1600, 800, 'Render of the CubeSAR 2U, with the radar antenna on its side', 'Render del CubeSAR 2U, con l\'antenna radar sul fianco', ' ')),
  facts: [['30.3 km', '30,3 km', 'Where the balloon bursts in the flight simulation, after 74 minutes.', 'Dove scoppia il pallone nella simulazione di volo, dopo 74 minuti.'], ['5.8 GHz', '5,8 GHz', 'The radar, designed by us. It looks at the ground about 10 km away.', 'Il radar, progettato da noi. Guarda il terreno a circa 10 km.'], ['868 MHz', '868 MHz', 'LoRa link. Only the results come down.', 'Il collegamento LoRa. A terra scendono solo i risultati.'], ['<span class="tight">227 × 100 × 100</span>', '<span class="tight">227 × 100 × 100</span>', 'Millimetres, with the antenna closed.', 'Millimetri, ad antenna chiusa.']],
  h: ['The same idea as IceRoute, where a mistake can come back by parachute', 'La stessa idea di IceRoute, dove uno sbaglio può tornare giù con il paracadute'],
  copy: [
    ['IceRoute works on images from someone else\'s satellite. With CubeSAR we want to do the whole chain: take the radar data, form the image, run the neural network on board, and send down only what it found.', 'IceRoute lavora su immagini del satellite di qualcun altro. Con CubeSAR vogliamo fare tutta la catena: prendere i dati radar, formare l\'immagine, far girare la rete neurale a bordo e mandare giù solo quello che ha trovato.'],
    ['The balloon version hangs in line with its parachute, with a motorised swivel to keep it pointed. I coordinate four students and I am responsible for the design.', 'La versione per il pallone sta appesa in linea con il paracadute, con un girello motorizzato per tenerla puntata. Coordino quattro studenti e sono responsabile del progetto.'],
    ['It did not start here. In summer 2026 it was a 2U mock-up on a rail with two small 60 GHz radars. Then a bench demo that turns towards the light with reaction wheels, opens its panels and processes pictures on an Arduino UNO Q. In between we designed a full 6U, with ten boards, deployable wings and three reaction wheels.', 'Non è partito da qui. Nell\'estate 2026 era un modello 2U su una rotaia con due piccoli radar a 60 GHz. Poi una demo da banco che si gira verso la luce con le ruote di reazione, apre i pannelli ed elabora le foto su una Arduino UNO Q. Nel mezzo abbiamo progettato un 6U completo, con dieci schede, ali apribili e tre ruote di reazione.']],
  links: [link('https://github.com/DoubleF35/CubeSAR', 'The 6U on GitHub', 'Il 6U su GitHub', 1), link(L.se, 'Space Eagle')],
  more: u => `${gal(u, [
    [7, '7/4.8', 'balloon-radar-board.png', 900, 617, 'The radar board, bench version.', 'La scheda radar, versione da banco.', 'fit'],
    [5, '5/4.8', 'cubesar-montaggio.mp4', 960, 720, 'Me assembling the bench demo.', 'Mentre monto la demo da banco.', 'cubesar-montaggio.jpg'],
    [12, '16/5.6', 'balloon-cubesar-drawing.png', 1480, 459, 'Side and end views, in millimetres.', 'Vista laterale e frontale, in millimetri.', 'fit'],
    [4, '3/4', 'cubesar-2u.jpg', 1200, 1600, 'The 2U bench demo.', 'La demo da banco 2U.'],
    [8, '8/5.3', 'cubesar-banco.jpg', 1600, 1200, 'On the bench, with Seeker-II behind.', 'Sul banco, con Seeker-II dietro.']])}
  <div class="body"><h2>${t('The 6U', 'Il 6U')}</h2><div class="copy">${p('A complete engineering prototype on paper: CAD, avionics and ten PCBs drawn in KiCad, all passing the electrical and design checks. We are looking for a sponsor to have the boards made.', 'Un prototipo completo sulla carta: CAD, avionica e dieci PCB disegnate in KiCad, che passano tutti i controlli elettrici e di progetto. Cerchiamo uno sponsor per produrre le schede.')}</div></div>
  ${gal(u, [
    [6, '4/3', '6u-internals.jpg', 1200, 900, 'Inside, without the outer panels: three reaction wheels, batteries, onboard computer.', 'Dentro, senza i pannelli esterni: tre ruote di reazione, batterie, computer di bordo.'],
    [6, '4/3', '6u-cubesar-6u-stowed.jpg', 1200, 900, 'Closed, with the solar wings folded.', 'Chiuso, con le ali solari ripiegate.'],
    [4, '4/3', '6u-pcb-se-ext-09-obc.jpg', 800, 600, 'Onboard computer: ESP32-S3 and Raspberry Pi.', 'Computer di bordo: ESP32-S3 e Raspberry Pi.'],
    [4, '4/3', '6u-pcb-se-ext-06-wing.jpg', 800, 600, 'Solar wing, ten cells.', 'Ala solare, dieci celle.'],
    [4, '4/3', '6u-pcb-se-ext-01-logo.jpg', 800, 600, 'Outer face, with the radar window.', 'Faccia esterna, con la finestra radar.'],
    [12, '1218/612', '6u-deployment-sequence.jpg', 1218, 612, 'The wings opening, in six steps.', 'Le ali che si aprono, in sei passi.']])}`
});

project({
  path: 'yet-community/', name: 'YET', cover: 'yet.jpg',
  desc: 'YET, Young Entrepreneurs Together, is an Italian community for people aged 16 to 23 who are building something. Co-founded by Federico Fassio in Turin.',
  lede: ['Young Entrepreneurs Together. For people aged 16 to 23 who are building something, even if it is only an idea.', 'Young Entrepreneurs Together. Per chi ha fra i 16 e i 23 anni e sta costruendo qualcosa, anche solo un\'idea.'],
  role: ['Co-founder. I also built the website, front to back.', 'Cofondatore. Ho fatto anche il sito, frontend e backend.'],
  lead: u => shot(img(u, 'yet-13-settembre.jpg', 1600, 1066, 'The YET community on stage, 13 September 2026', 'La community YET sul palco, 13 settembre 2026', ' ')),
  facts: [['200', '200', 'Members, more or less, across Italy.', 'Membri, più o meno, in tutta Italia.'], ['7', '7', 'Live events so far, starting from Turin and Rome.', 'Eventi dal vivo finora, partendo da Torino e Roma.'], ['25', '25', 'Applications to the YET Business Hackathon, organised with Enter Academy.', 'Candidature alla YET Business Hackathon, organizzata con Enter Academy.'], ['0 €', '0 €', 'To get in, and no selection.', 'Per entrare, e nessuna selezione.']],
  h: ['At seventeen you usually start alone', 'A diciassette anni di solito si parte da soli'],
  copy: [
    ['We started YET in 2026 because Turin had nothing like it. There were school associations on one side and accelerators on the other, and nothing in the middle for someone who has a project and nobody to talk to about it.', 'Abbiamo fatto partire YET nel 2026 perché a Torino non c\'era niente del genere. C\'erano le associazioni di scuola da una parte e gli acceleratori dall\'altra, e in mezzo niente per chi ha un progetto e nessuno con cui parlarne.'],
    ['At the meetings each person presents what they are working on and gets direct criticism. In between there are the Connect evenings, online sessions, and news and events shared in the group.', 'Agli incontri ognuno presenta quello che sta facendo e riceve critiche dirette. In mezzo ci sono le serate Connect, le sessioni online, e le notizie e gli eventi condivisi nel gruppo.'],
    ['There are four of us: Greta Dall\'Olio, Mattia Papa, Luca Francesco Rollino and me.', 'Siamo in quattro: Greta Dall\'Olio, Mattia Papa, Luca Francesco Rollino e io.']],
  links: [link('https://yetcommunity.it', 'yetcommunity.it', '', 1), link('https://github.com/DoubleF35/yet', 'Code of the site', 'Codice del sito')],
  more: u => gal(u, [
    [8, '8/5.35', 'yet-fondatori.jpg', 1600, 1066, 'The four founders.', 'I quattro fondatori.'],
    [4, '4/5.35', 'yet-serata.mp4', 576, 1024, 'A YET evening, from the room.', 'Una serata YET, dalla sala.', 'yet-serata.jpg'],
    [6, '4/3', 'yet.jpg', 1600, 1200, 'Turin, October 2026.', 'Torino, ottobre 2026.'],
    [6, '4/3', 'yet-palco.jpg', 1100, 825, 'Opening a YET evening.', 'L\'apertura di una serata YET.'],
    [12, '16/9', 'yet-sala.jpg', 1600, 1200, 'A YET meeting.', 'Un incontro YET.']])
});

project({
  path: 'tobe/', name: 'To.Be', cover: 'hackturin-premio.jpg',
  desc: 'To.Be puts pods with a camera on city buses to spot abandoned waste and full bins, and sends each report to whoever has to fix it. 2nd place, hackTurin 2026.',
  lede: ['City buses that notice what is wrong on the street and tell whoever has to fix it.', 'Bus di linea che si accorgono di cosa non va in strada e lo dicono a chi deve sistemarlo.'],
  role: ['hackTurin 2026, team Space Eagle / To.Be. 2nd place and €1,000 in the Smart Crossing challenge by GOMA Elettronica.', 'hackTurin 2026, team Space Eagle / To.Be. 2º posto e 1.000 € nella challenge Smart Crossing di GOMA Elettronica.'],
  lead: u => `<a class="shot yt" href="https://youtu.be/R6ej7PeYbj8" data-yt="R6ej7PeYbj8" ${ext}>${img(u, 'hackturin-lavoro.jpg', 1080, 1080, 'The team at work during hackTurin', 'Il team al lavoro durante hackTurin', ' ')}<span class="pill on">${t('Play the video', 'Guarda il video')}</span></a>`,
  facts: [['3 frames', '3 frame', 'In a row before the pod files a report.', 'Di fila prima che il pod mandi una segnalazione.'], ['40 m', '40 m', 'Reports closer than this become one.', 'Sotto questa distanza due segnalazioni diventano una.'], ['1 weekend', '1 weekend', 'From nothing to a working pod, in four.', 'Da zero a un pod funzionante, in quattro.'], ['0 faces', '0 volti', 'Only a crop of the object leaves the pod. Never whole frames, never people.', 'Dal pod esce solo il ritaglio dell\'oggetto. Mai frame interi, mai persone.']],
  h: ['The buses already pass everywhere', 'I bus passano già dappertutto'],
  copy: [
    ['On an Arduino UNO Q, a vision model spots abandoned waste, bulky items and full bins. Citizens add reports and confirmations from their phone, and other teams can plug in their own sensors through an API: traffic lights, air quality, pedestrian counters.', 'Su una Arduino UNO Q un modello di visione riconosce rifiuti abbandonati, ingombranti e cassonetti pieni. I cittadini aggiungono segnalazioni e conferme dal telefono, e altri team possono collegare i loro sensori tramite API: semafori, qualità dell\'aria, contapedoni.'],
    ['The platform marks a report as verified when a bus and a citizen agree, ranks it by severity and waiting time, and sends it to the right office. When a bus passes the spot twice and does not see the problem any more, the report closes on its own.', 'La piattaforma segna una segnalazione come verificata quando bus e cittadino concordano, la ordina per gravità e attesa, e la manda all\'ufficio giusto. Quando un bus ripassa due volte e non vede più il problema, la segnalazione si chiude da sola.'],
    ['Made with OpenCV, FastAPI, SQLite and Leaflet. The team: Giuseppe Mondilla, Marco Michelini, Lorenzo Razzano and me.', 'Fatto con OpenCV, FastAPI, SQLite e Leaflet. Il team: Giuseppe Mondilla, Marco Michelini, Lorenzo Razzano e io.']],
  links: [],
  more: u => gal(u, [
    [8, '8/5.4', 'hackturin-premio.jpg', 1600, 1067, 'The award ceremony.', 'La premiazione.'],
    [4, '4/5.4', 'hackturin-attestato.jpg', 1200, 2133, 'The certificate.', 'L\'attestato.'],
    [4, '1/1', 'hackturin-mole.jpg', 1200, 1200, 'The pod, in a case shaped like the Mole Antonelliana.', 'Il pod, in un case a forma di Mole Antonelliana.'],
    [4, '1/1', 'hackturin-lavoro.jpg', 1080, 1080, 'At work, with the training curves on the laptop.', 'Al lavoro, con le curve di addestramento sul portatile.'],
    [4, '1/1', 'hackturin-team.jpg', 1400, 933, 'The team.', 'Il team.']])
});

project({
  path: 'seeker/', name: 'Seeker', cover: 'seeker-ii-scrivania.jpg',
  desc: 'Seeker is Federico Fassio\'s model rocket program: simulated in OpenRocket, designed in Fusion 360, 3D printed, with a custom flight computer.',
  lede: ['Model rockets designed from the simulation to the recovery.', 'Razzi modello progettati dalla simulazione al recupero.'],
  role: ['Two vehicles so far, after a first rocket at 14.', 'Due vettori finora, dopo un primo razzo a 14 anni.'],
  lead: u => `<div class="shot"><span class="rocket" style="padding:7vw 5%">${img(u, 'seeker-ii-profilo.png', 701, 129, 'Seeker-II in OpenRocket, side view with centre of gravity and centre of pressure', 'Seeker-II in OpenRocket, vista laterale con baricentro e centro di pressione', ' ')}</span></div>`,
  facts: [['320 m', '320 m', 'Peak altitude of Seeker-II in OpenRocket, on a Tsp E20-6.', 'Quota massima di Seeker-II in OpenRocket, con un Tsp E20-6.'], ['82 m/s', '82 m/s', 'Top speed, from the same simulation.', 'Velocità massima, dalla stessa simulazione.'], ['364 g', '364 g', 'At launch, for 63.8 cm of length.', 'Al lancio, per 63,8 cm di lunghezza.'], ['433 MHz', '433 MHz', 'LoRa telemetry to a second ESP32 on the ground.', 'Telemetria LoRa verso un secondo ESP32 a terra.']],
  h: ['If the flight does not match the simulation, the model is wrong', 'Se il volo non somiglia alla simulazione, è sbagliato il modello'],
  copy: [
    ['I built my first rocket in 2024, at 14. Seeker-One came the year after and set the base of the program: geometry, stability margin, recovery under a parachute. It could not measure its own flight, so Seeker-II was built around that.', 'Il primo razzo l\'ho costruito nel 2024, a 14 anni. Seeker-One è arrivato l\'anno dopo e ha fissato la base del programma: geometria, margine di stabilità, recupero con il paracadute. Non poteva misurare il proprio volo, e Seeker-II è nato intorno a questo.'],
    ['Seeker-II carries a flight computer I designed, with an ESP32-C3, altimeter, IMU and LoRa. On the ground a dashboard I wrote in Python shows altitude, acceleration and signal live, and saves the flight.', 'Seeker-II porta un computer di volo progettato da me, con ESP32-C3, altimetro, IMU e LoRa. A terra una dashboard che ho scritto in Python mostra in diretta quota, accelerazione e segnale, e salva il volo.'],
    ['The whole airframe is modelled in Fusion 360 and 3D printed. A CFD simulation shows the pressure on the fins and the flow around the body.', 'Tutta la struttura è disegnata in Fusion 360 e stampata in 3D. Una simulazione CFD mostra la pressione sulle alette e il flusso intorno al corpo.']],
  links: [link('https://github.com/DoubleF35/Seeker-II', 'Code', 'Codice', 1), link('https://www.thingiverse.com/thing:7338519', 'CAD model', 'Modello CAD')],
  more: u => gal(u, [
    [7, '4/3', 'seeker-ii-scrivania.jpg', 1024, 768, 'Seeker-II (2026), with Seeker-One standing behind.', 'Seeker-II (2026), con Seeker-One in piedi dietro.'],
    [5, '5/5.25', 'seeker-one.jpg', 900, 1200, 'Seeker-One (2025).', 'Seeker-One (2025).'],
    [6, '4/3', 'seeker-ii-cfd.jpg', 910, 683, 'CFD of the whole rocket.', 'CFD di tutto il razzo.'],
    [6, '4/3', 'seeker-ii-cfd-alette.jpg', 811, 608, 'Pressure on the fins.', 'Pressione sulle alette.'],
    [4, '4/5', 'seeker-one-recupero.jpg', 900, 1200, 'Seeker-One and its parachute.', 'Seeker-One e il suo paracadute.'],
    [4, '4/5', 'primo-razzo-2024.jpg', 900, 675, 'The first one, 2024.', 'Il primo, 2024.'],
    [4, '4/5', 'seeker-ii-fusion.jpg', 560, 420, 'The parts in Fusion 360.', 'I pezzi in Fusion 360.']])
});

project({
  path: 'edunity/', name: 'EdUnity', cover: 'edunity.jpeg',
  desc: 'EdUnity is a free AI study platform for students with learning disabilities and student athletes, co-founded by Federico Fassio. 2nd place, Fin4Teen 2026.',
  lede: ['A free platform for studying with AI, for students with learning disabilities and student athletes.', 'Una piattaforma gratuita per studiare con l\'AI, per studenti con DSA e studenti-atleti.'],
  role: ['Co-founder and CTO in 2026. I have since left the team.', 'Cofondatore e CTO nel 2026. Poi sono uscito dal team.'],
  lead: u => shot(img(u, 'edunity.jpeg', 1600, 1200, 'The EdUnity team', 'Il team di EdUnity', 'style="aspect-ratio:16/9;object-fit:cover;object-position:50% 45%"')),
  facts: [['1,000+', '1.000+', 'Registered users.', 'Utenti registrati.'], ['2nd', '2º', 'In Italy at Fin4Teen 2026, SellaLab\'s startup program.', 'In Italia a Fin4Teen 2026, il programma per startup di SellaLab.'], ['5', '5', 'Of us founded it, all from the same school.', 'A fondarla, tutti della stessa scuola.']],
  h: ['From the recording of a lesson to something you can study', 'Dalla registrazione di una lezione a qualcosa che si può studiare'],
  copy: [
    ['EdUnity records the lesson, transcribes it and turns it into summaries, flashcards, marked quizzes and concept maps. I built it with JavaScript, Firebase and a Cloudflare Worker, so that no AI key ever reaches the browser.', 'EdUnity registra la lezione, la trascrive e la trasforma in riassunti, flashcard, quiz con correzione e mappe concettuali. L\'ho costruita con JavaScript, Firebase e un Cloudflare Worker, così nessuna chiave AI arriva al browser.'],
    ['I left to put my time into satellites and YET. The platform is still online.', 'Sono uscito per mettere il mio tempo nei satelliti e in YET. La piattaforma è ancora online.']],
  links: [link('https://edunityedu.it', 'edunityedu.it', '', 1), link('https://github.com/DoubleF35/EdUnity2', 'Code', 'Codice')],
  more: u => gal(u, [[12, '16/10', 'fin4teen.jpeg', 1600, 1200, 'Fin4Teen, SellaLab.', 'Fin4Teen, SellaLab.']])
});

writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${['', 'iceroute/', 'iceroute/egida/', 'cubesar/', 'yet-community/', 'tobe/', 'seeker/', 'edunity/'].map(x => `  <url>\n    <loc>${SITE + x}</loc>\n    <lastmod>${TODAY}</lastmod>\n  </url>`).join('\n')}
</urlset>
`);
