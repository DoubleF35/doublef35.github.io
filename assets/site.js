/* ==========================================================================
   Lo script comune a tutte le pagine. Ogni blocco controlla da solo se nella
   pagina c'è il suo pezzo, quindi si include sempre lo stesso file.
   Le scene 3D stanno a parte: gl.js (motore), ice.js (hero), sat.js (CubeSAR),
   cards.js (i box).
   ========================================================================== */
(function(){
  'use strict';
  var root = document.documentElement;
  function $(s, e){ return (e || document).querySelector(s); }
  function $$(s, e){ return [].slice.call((e || document).querySelectorAll(s)); }
  var rm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches:false };
  var fine = window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches;

  /* -------- Lingua --------------------------------------------------------
     Il pulsante riscrive solo html[data-lang]: il resto lo fa il CSS. I testi
     alternativi delle immagini: inglese in alt, italiano in data-alt-it. Il
     titolo della scheda sta in <html data-title-en data-title-it>.          */
  (function(){
    var box = $('#lang');
    if(!box) return;
    var imgs = $$('img[data-alt-it]');
    function apply(l){
      var t = root.getAttribute('data-title-' + l);
      if(t) document.title = t;
      $$('button', box).forEach(function(b){ b.setAttribute('aria-pressed', b.value === l ? 'true' : 'false'); });
      imgs.forEach(function(im){
        if(!im.hasAttribute('data-alt-en')) im.setAttribute('data-alt-en', im.alt);
        im.alt = im.getAttribute('data-alt-' + l);
      });
    }
    apply(root.getAttribute('data-lang') === 'it' ? 'it' : 'en');
    box.addEventListener('click', function(e){
      var b = e.target.closest('button');
      if(!b) return;
      root.setAttribute('data-lang', b.value);
      root.setAttribute('lang', b.value);
      try{ localStorage.setItem('lang', b.value); }catch(err){}
      apply(b.value);
      window.dispatchEvent(new Event('lingua')); // le etichette sul modello 3D si rimisurano
    });
  })();

  /* -------- Età -------------------------------------------------------------
     Ricalcolata da mese e anno di nascita, così nel sorgente non c'è la data
     completa: dal 1º dicembre di ogni anno sale di uno.                      */
  (function(){
    var now = new Date(), age = now.getFullYear() - 2009 - (now.getMonth() === 11 ? 0 : 1);
    $$('.age-now').forEach(function(e){ e.textContent = age; });
  })();

  /* -------- Barra -----------------------------------------------------------
     Cambia colore con la sezione che ha sotto: ogni sezione dichiara il suo
     tono con data-tone. Trasparente solo in cima alla pagina.               */
  var nav = $('#nav');
  (function(){
    if(!nav) return;
    var zones = $$('[data-tone]').filter(function(e){ return e !== nav; }), io, h = 0;
    function solid(){ nav.classList.toggle('is-solid', window.scrollY > 24 || !nav.hasAttribute('data-clear')); }
    function watch(){
      if(!window.IntersectionObserver || h === window.innerHeight) return;
      h = window.innerHeight; if(io) io.disconnect();
      var y = Math.round(nav.offsetHeight / 2);
      io = new IntersectionObserver(function(es){
        es.forEach(function(e){
          if(!e.isIntersecting) return;
          var c = e.target.getAttribute('data-tint'); // le testate colorate passano il colore alla barra
          nav.setAttribute('data-tone', e.target.getAttribute('data-tone'));
          nav.classList.toggle('is-tint', !!c);
          if(c) nav.style.setProperty('--tint', c); else nav.style.removeProperty('--tint');
        });
      }, { rootMargin:'-' + y + 'px 0px -' + Math.max(0, h - y - 1) + 'px 0px' });
      zones.forEach(function(z){ io.observe(z); });
    }
    addEventListener('scroll', solid, { passive:true });
    addEventListener('resize', watch);
    solid(); watch();
  })();

  /* -------- Menu dei progetti -------------------------------------------------
     Si apre al clic, o fermandosi sopra col mouse. Esc e un clic fuori chiudono.
     Con la tastiera il Tab va dal pulsante ai progetti, e poi torna alla barra. */
  (function(){
    var b = $('#mega-b'), p = $('#mega');
    if(!nav || !b || !p) return;
    var wait = 0, byHover = 0;
    function set(on){
      clearTimeout(wait);
      if(nav.classList.contains('is-open') === on) return;
      nav.classList.toggle('is-open', on);
      p.inert = !on; // chiuso, il Tab non ci entra
      b.setAttribute('aria-expanded', on ? 'true' : 'false');
    }
    p.inert = true;
    nav.addEventListener('keydown', function(e){
      if(e.key !== 'Tab' || !nav.classList.contains('is-open')) return;
      var a = $$('a', p), f = document.activeElement, bar = $$('.nav__main a, .nav__main button', nav), to;
      if(f === b && !e.shiftKey) to = a[0];
      else if(f === a[0] && e.shiftKey) to = b;
      else if(f === a[a.length - 1] && !e.shiftKey){ to = bar[bar.indexOf(b) + 1]; set(false); }
      if(to){ e.preventDefault(); to.focus(); }
    });
    b.addEventListener('click', function(){
      // il mouse l'ha appena aperto: il clic non deve richiuderlo
      if(nav.classList.contains('is-open') && Date.now() - byHover < 500) return;
      byHover = 0; set(!nav.classList.contains('is-open'));
    });
    if(fine){
      b.addEventListener('pointerenter', function(){ clearTimeout(wait); wait = setTimeout(function(){ if(!nav.classList.contains('is-open')) byHover = Date.now(); set(true); }, 110); });
      nav.addEventListener('pointerleave', function(){ clearTimeout(wait); wait = setTimeout(function(){ set(false); }, 260); });
      nav.addEventListener('pointerenter', function(){ if(nav.classList.contains('is-open')) clearTimeout(wait); });
    }
    addEventListener('keydown', function(e){ if(e.key === 'Escape' && nav.classList.contains('is-open')){ set(false); b.focus(); } });
    document.addEventListener('click', function(e){ if(!nav.contains(e.target) || e.target.closest('#mega a')) set(false); });
    nav.addEventListener('focusout', function(e){ if(e.relatedTarget && !nav.contains(e.relatedTarget)) set(false); });
  })();

  /* -------- Menu sul telefono -------------------------------------------------
     Un pannello a tutto schermo. Quello che sta sotto diventa inerte: il Tab e
     i lettori di schermo non finiscono su link nascosti.                      */
  (function(){
    var b = $('#burger'), m = $('#menu');
    if(!nav || !b || !m) return;
    var behind = $$('.skip, main, footer, .brand');
    m.inert = true;
    function open(){ return root.classList.contains('menu-open'); }
    function set(on, keep){
      root.classList.toggle('menu-open', on);
      b.setAttribute('aria-expanded', on ? 'true' : 'false');
      m.inert = !on;
      behind.forEach(function(e){ e.inert = on; });
      if(on){ var a = $('a', m); if(a) setTimeout(function(){ a.focus({ preventScroll:true }); }, 40); }
      else if(!keep) b.focus({ preventScroll:true });
    }
    b.addEventListener('click', function(){ set(!open()); });
    m.addEventListener('click', function(e){ if(e.target.closest('a')) set(false, true); });
    addEventListener('keydown', function(e){ if(e.key === 'Escape' && open()) set(false); });
    var wide = matchMedia('(min-width:761px)');
    if(wide.addEventListener) wide.addEventListener('change', function(q){ if(q.matches && open()) set(false, true); });
    addEventListener('pagehide', function(){ if(open()) set(false, true); });
  })();

  /* -------- Comparsa ----------------------------------------------------------
     .rv compare una volta, quando entra nello schermo. Quelli che stanno nella
     stessa fila arrivano uno dopo l'altro.                                    */
  (function(){
    var els = $$('.rv');
    if(!els.length) return;
    if(rm.matches || !window.IntersectionObserver){ els.forEach(function(e){ e.classList.add('is-in'); }); return; }
    var io = new IntersectionObserver(function(es){
      var k = 0;
      es.forEach(function(e){
        if(!e.isIntersecting && e.boundingClientRect.top > 0) return;
        // già superato (si è arrivati con un link interno): niente attesa
        e.target.style.setProperty('--d', (e.isIntersecting ? k++ * .07 : 0) + 's');
        e.target.classList.add('is-in'); io.unobserve(e.target);
      });
    }, { rootMargin:'0px 0px -8% 0px', threshold:.01 });
    els.forEach(function(e){ io.observe(e); });
  })();

  /* -------- File di box -------------------------------------------------------
     La fila scorre già da sola (scroll-snap del CSS, dito, tastiera). Qui si
     aggiungono i pulsanti e il contatore. I box sono sempre interi: quanti se
     ne vedono lo decide --n nel CSS.                                          */
  function rail(tr){
    var box = tr.closest('[data-rail]') || tr.parentNode, prev = $('[data-prev]', box), next = $('[data-next]', box), num = $('[data-count]', box);
    var n = tr.children.length, i = 0, busy = false;
    if(n < 2 || !prev || !next) return;
    function step(){ return tr.children[1].offsetLeft - tr.children[0].offsetLeft || tr.clientWidth; }
    function seen(){ return Math.max(1, Math.round(tr.clientWidth / step())); }
    function update(){
      busy = false;
      var v = seen(), max = n - v;
      i = Math.max(0, Math.min(max, Math.round(tr.scrollLeft / step())));
      if(num) num.textContent = (v > 1 ? (i + 1) + '–' + (i + v) : i + 1) + ' / ' + n;
      prev.disabled = i === 0; next.disabled = i >= max;
    }
    function go(to){ tr.scrollTo({ left:Math.max(0, Math.min(n - 1, to)) * step(), behavior:rm.matches ? 'auto' : 'smooth' }); }
    prev.addEventListener('click', function(){ go(i - seen()); });
    next.addEventListener('click', function(){ go(i + seen()); });
    tr.addEventListener('scroll', function(){ if(!busy){ busy = true; requestAnimationFrame(update); } }, { passive:true });
    tr.addEventListener('keydown', function(e){
      if(e.target !== tr) return;
      if(e.key === 'ArrowRight'){ e.preventDefault(); go(i + 1); }
      else if(e.key === 'ArrowLeft'){ e.preventDefault(); go(i - 1); }
      else if(e.key === 'Home'){ e.preventDefault(); go(0); }
      else if(e.key === 'End'){ e.preventDefault(); go(n - 1); }
    });
    if(window.ResizeObserver) new ResizeObserver(update).observe(tr);
    update();
  }
  $$('.rail').forEach(rail);

  /* -------- Caroselli -------------------------------------------------------
     Una pila di slide che si sfoglia da sola mentre è sullo schermo (non con
     "riduci movimento", e si ferma se ci si passa sopra). Un clic apre il
     lettore: le slide grandi, una fila che scorre col dito, con i tasti freccia
     e con i pulsanti. Senza script il clic apre il carosello su TikTok.      */
  (function(){
    var ds = $$('[data-deck]'), box, tr, back;
    if(!ds.length) return;
    var I = '<svg class="i" viewBox="0 0 16 16" aria-hidden="true"><path d="', E = '"/></svg>';
    function two(en, it){ return '<span data-l="en">' + en + '</span><span data-l="it">' + it + '</span>'; }
    ds.forEach(function(d, no){
      var s = $$('span', d), n = s.length, i = 0, on = false, over = false;
      function next(){
        var e = s[i]; i = (i + 1) % n; e.classList.add('is-out');
        s.forEach(function(x, j){ x.style.setProperty('--k', (j - i + n) % n); });
        // uscita da davanti, rientra in fondo alla pila senza farsi vedere
        setTimeout(function(){ e.classList.add('is-jump'); e.classList.remove('is-out'); void e.offsetWidth; e.classList.remove('is-jump'); }, 640);
      }
      if(!rm.matches && window.IntersectionObserver){
        new IntersectionObserver(function(e){ on = e[e.length - 1].isIntersecting; }, { threshold:.6 }).observe(d);
        d.addEventListener('pointerenter', function(){ over = true; }); d.addEventListener('pointerleave', function(){ over = false; });
        setTimeout(function(){ setInterval(function(){ if(on && !over && !document.hidden && !(box && box.open)) next(); }, 3000); }, no * 1000);
      }
      if(!window.HTMLDialogElement) return;
      d.setAttribute('aria-haspopup', 'dialog');
      d.addEventListener('click', function(e){
        if(e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault(); open(d, s, i);
      });
    });
    function build(){
      box = document.createElement('dialog'); box.className = 'reader'; box.setAttribute('data-rail', '');
      box.innerHTML = '<div class="reader__bar"><a class="btn btn--line" rel="me">TikTok' + I + 'M4.5 11.5l7-7M5.5 4.5h6v6' + E + '</a><p class="rail__nav"><span class="rail__count" data-count></span>' +
        '<button type="button" class="sq" data-prev>' + I + 'M13.5 8h-11M7 3.5 2.5 8 7 12.5' + E + '<span class="vh">' + two('Previous', 'Precedente') + '</span></button>' +
        '<button type="button" class="sq" data-next>' + I + 'M2.5 8h11M9 3.5 13.5 8 9 12.5' + E + '<span class="vh">' + two('Next', 'Successiva') + '</span></button>' +
        '<button type="button" class="sq" data-close>' + I + 'M3.5 3.5l9 9M12.5 3.5l-9 9' + E + '<span class="vh">' + two('Close', 'Chiudi') + '</span></button></p></div>';
      document.body.appendChild(box);
      $('[data-close]', box).addEventListener('click', function(){ box.close(); });
      box.addEventListener('click', function(e){ if(e.target === box) box.close(); }); // fuori dalle slide
      box.addEventListener('close', function(){ root.classList.remove('reader-open'); if(tr) tr.parentNode.removeChild(tr); tr = null; if(back) back.focus({ preventScroll:true }); });
      addEventListener('resize', fit);
    }
    // sempre slide intere: quante ce ne stanno affiancate, da una a tre
    function fit(){
      if(!tr) return;
      var W = window.innerWidth - 40, h = Math.min(950, window.innerHeight - 108), w = Math.min(W, h * .8), n = Math.max(1, Math.min(3, tr.children.length, Math.floor((W + 16) / (w + 16))));
      tr.style.setProperty('--n', n); tr.style.width = Math.floor(n * w + (n - 1) * 16) + 'px';
    }
    function open(d, s, i){
      if(!box) build();
      back = d; tr = document.createElement('ol'); tr.className = 'rail'; tr.tabIndex = 0;
      s.forEach(function(x){ var li = document.createElement('li'), m = $('img', x).cloneNode(); m.loading = 'eager'; li.appendChild(m); tr.appendChild(li); });
      box.setAttribute('aria-label', $('h3', d.parentNode).innerText); $('a', box).href = d.href;
      // pulsanti nuovi a ogni apertura: non restano agganciati alla fila di prima
      $$('[data-prev],[data-next]', box).forEach(function(b){ b.parentNode.replaceChild(b.cloneNode(true), b); });
      box.appendChild(tr); root.classList.add('reader-open'); box.showModal(); fit(); rail(tr);
      tr.scrollLeft = i * (tr.children[1].offsetLeft - tr.children[0].offsetLeft); tr.focus({ preventScroll:true });
    }
  })();

  /* -------- YouTube -----------------------------------------------------------
     Il lettore di YouTube pesa più di un mega: si carica solo se si preme play.
     Senza script il link apre il video su YouTube.                           */
  $$('a[data-yt]').forEach(function(a){
    a.addEventListener('click', function(e){
      if(e.metaKey || e.ctrlKey || e.shiftKey) return;
      e.preventDefault();
      var f = document.createElement('iframe'), b = document.createElement('div');
      f.src = 'https://www.youtube-nocookie.com/embed/' + a.getAttribute('data-yt') + '?rel=0&autoplay=1&playsinline=1';
      f.title = a.getAttribute('data-name') || 'YouTube'; f.allowFullscreen = true;
      f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.referrerPolicy = 'strict-origin-when-cross-origin';
      b.className = a.className.replace('yt', 'yt-on'); b.style.aspectRatio = '16/9'; b.appendChild(f);
      a.parentNode.replaceChild(b, a); f.focus();
    });
  });

  /* -------- Video -------------------------------------------------------------
     I video brevi (muti, in ciclo) si caricano quando stanno per entrare nello
     schermo e si fermano quando escono. Un tocco li ferma e li fa ripartire.
     Con "riduci movimento" restano fermi, con i comandi.
     Se il telefono non li fa partire (un iPhone in Risparmio energetico blocca
     tutti i video dei siti) il video viene sostituito dalla sua versione
     animata in AVIF (data-anim): è un'immagine, e le immagini si muovono anche
     in Risparmio energetico. Se il browser non sa mostrare l'AVIF, resta il
     video con il tasto play.                                                 */
  (function(){
    var vs = $$('video[data-loop]');
    if(!vs.length) return;
    var blocked = [], waiting = false;
    function linked(v){ return !!v.closest('a'); } // dentro un link il tocco apre il link
    function retry(){
      document.removeEventListener('touchend', retry); document.removeEventListener('click', retry, true);
      waiting = false; var l = blocked; blocked = [];
      l.forEach(function(v){ if(v.parentNode) play(v, true); });
    }
    function wait(v){
      if(!linked(v)) v.controls = true;
      if(blocked.indexOf(v) < 0) blocked.push(v);
      if(!waiting){ waiting = true; document.addEventListener('touchend', retry, { passive:true }); document.addEventListener('click', retry, true); }
    }
    function swap(v){
      var moving = v.getAttribute('data-anim');
      if(!moving){ wait(v); return; }
      if(v._swap) return;
      v._swap = true;
      var img = new Image(); img.decoding = 'async';
      img.onload = function(){
        if(!v.parentNode) return;
        var still = v.getAttribute('poster'), on = true;
        img.alt = ''; img.className = 'anim'; img.width = v.width; img.height = v.height;
        if(still && !linked(v)) img.addEventListener('click', function(){ on = !on; img.src = on ? moving : still; });
        v.parentNode.replaceChild(img, v);
      };
      img.onerror = function(){ wait(v); };
      img.src = moving;
    }
    function play(v, gesture){
      var p = v.play();
      if(p && p.then) p.then(function(){ if(gesture) v.controls = false; }, function(e){ if(e && e.name === 'NotAllowedError') swap(v); });
    }
    vs.forEach(function(v){
      v.muted = true;
      if(rm.matches){ if(!linked(v)) v.controls = true; return; }
      var held = false, on = false, asked = false;
      if(!linked(v)) v.addEventListener('click', function(){ if(v.controls) return; held = !v.paused; if(held) v.pause(); else play(v, true); });
      function go(){
        play(v);
        if(asked) return; asked = true;
        // Alcuni telefoni non fanno partire il video e non danno nemmeno un errore
        setTimeout(function(){ if(on && v.parentNode && v.paused && !held && !v.controls && !document.hidden) swap(v); }, 1500);
      }
      if(window.IntersectionObserver) new IntersectionObserver(function(e){
        on = e[e.length - 1].isIntersecting;
        if(!v.parentNode || v.controls) return;
        if(on && !held) go(); else if(!on && !v.paused) v.pause();
      }, { rootMargin:'160px 0px' }).observe(v);
      else { on = true; go(); }
      document.addEventListener('visibilitychange', function(){ if(on && !document.hidden && v.parentNode && v.paused && !held && !v.controls) play(v); });
    });
  })();
})();
