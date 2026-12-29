/* Le cose piccole: lingua, eta', menu, tessere, percorso, video, slide. */
(function(){
'use strict';
var root=document.documentElement,$=function(q,c){ return (c||document).querySelector(q); },$$=function(q,c){ return [].slice.call((c||document).querySelectorAll(q)); };

root.classList.add('js');

/* lingua: il pulsante cambia html[data-lang], il resto lo fa il CSS */
var box=$('.lang');
function apply(l){
  root.setAttribute('data-lang',l); root.setAttribute('lang',l);
  var t=root.getAttribute('data-title-'+l); if(t) document.title=t;
  $$('button',box).forEach(function(b){ b.setAttribute('aria-pressed',b.value===l); });
  $$('img[data-it]').forEach(function(i){ if(!i.dataset.en) i.dataset.en=i.alt; i.alt=i.dataset[l]; });
}
if(box){ apply(root.getAttribute('data-lang')==='it'?'it':'en');
  box.addEventListener('click',function(e){ var b=e.target.closest('button'); if(!b) return; try{ localStorage.setItem('lang',b.value); }catch(_){ } apply(b.value); }); }

/* eta': dal 1 dicembre di ogni anno sale di uno (nato a novembre 2009) */
var n=new Date(),age=n.getFullYear()-2009-(n.getMonth()<11?1:0); $$('.age').forEach(function(e){ e.textContent=age; });

/* barra e menu */
var nav=$('.nav'),bg=$('.burger'),sol=null;
function bar(){ var s=scrollY>40; if(s!==sol){ sol=s; nav.classList.toggle('solid',s); } }
addEventListener('scroll',bar,{passive:true}); bar();
function menu(o){ nav.classList.toggle('open',o); bg.setAttribute('aria-expanded',o); document.body.style.overflow=o?'hidden':''; }
if(bg){ bg.addEventListener('click',function(){ menu(!nav.classList.contains('open')); });
  $$('.nav__links a').forEach(function(a){ a.addEventListener('click',function(){ menu(false); }); });
  addEventListener('keydown',function(e){ if(e.key==='Escape') menu(false); });
  /* telefono girato con il menu aperto: la barra torna intera, il menu si chiude */
  addEventListener('resize',function(){ if(innerWidth>820&&nav.classList.contains('open')) menu(false); }); }

/* tessere: si girano a onda quando la griglia entra, poi seguono il puntatore */
var bd=$('.board');
if(bd){ var h='',x,y; for(y=0;y<6;y++) for(x=0;x<10;x++) h+='<i style="--x:'+(x/9*100).toFixed(2)+'%;--y:'+(y/5*100).toFixed(2)+'%;--d:'+((x*.075+y*.05)).toFixed(2)+'s"></i>'; bd.innerHTML=h;
  new IntersectionObserver(function(e){ bd.classList.toggle('go',e[e.length-1].intersectionRatio>.45); },{threshold:[0,.45,.6]}).observe(bd);
  bd.addEventListener('pointerover',function(e){ var i=e.target.closest('i'); if(!i) return; i.classList.add('back'); clearTimeout(i._t); i._t=setTimeout(function(){ i.classList.remove('back'); },1100); }); }

/* percorso: la foto segue la riga che sta a meta' schermo */
var rows=$$('.path li'),fr=$('.path__pic');
if(fr&&rows.length){ var cache={};
  /* sotto gli 820 px la foto non c'e': si controlla ogni volta, il telefono si puo' girare */
  var show=function(li){ if(!fr.offsetWidth) return; rows.forEach(function(r){ r.classList.toggle('is-on',r===li); }); var src=li.dataset.pic; if(!src) return;
    if(!cache[src]){ var im=new Image(); im.alt=''; im.decoding='async'; im.src=src; if(li.dataset.pos) im.style.objectPosition=li.dataset.pos; fr.appendChild(im); cache[src]=im; void im.offsetWidth; }
    for(var c in cache) cache[c].classList.toggle('on',c===src); };
  var io=new IntersectionObserver(function(es){ es.forEach(function(e){ if(e.isIntersecting) show(e.target); }); },{rootMargin:'-46% 0px -50% 0px'}); rows.forEach(function(r){ io.observe(r); r.addEventListener('pointerenter',function(){ show(r); }); }); new IntersectionObserver(function(e,o){ if(e[0].isIntersecting){ o.disconnect(); if(!$('.path .is-on')) show(rows[0]); } },{rootMargin:'300px'}).observe(fr); }

/* video: si scaricano e girano solo quando si vedono. Se il telefono blocca la partenza
   (risparmio energetico) compaiono i comandi, tranne dentro un link */
var calm=matchMedia('(prefers-reduced-motion: reduce)').matches;
var vo=new IntersectionObserver(function(es){ es.forEach(function(e){ var v=e.target; if(e.isIntersecting&&!calm){ if(!v.src&&v.dataset.src) v.src=v.dataset.src; var p=v.play(); if(p) p.catch(function(x){ if(x.name==='NotAllowedError') v.controls=!v.closest('a'); }); } else v.pause(); }); },{rootMargin:'120px'});
$$('video[data-src]').forEach(function(v){ if(calm&&!v.closest('a')){ v.controls=true; v.src=v.dataset.src; } vo.observe(v); });

/* YouTube si carica solo al clic */
$$('[data-yt]').forEach(function(a){ a.addEventListener('click',function(e){ if(e.metaKey||e.ctrlKey) return; e.preventDefault(); var d=document.createElement('div'),f=document.createElement('iframe'); d.className='shot';
  f.src='https://www.youtube-nocookie.com/embed/'+a.dataset.yt+'?autoplay=1&rel=0'; f.title='YouTube'; f.allow='autoplay; encrypted-media; picture-in-picture'; f.allowFullscreen=true; f.referrerPolicy='strict-origin-when-cross-origin'; d.appendChild(f); a.replaceWith(d); }); });

/* caroselli: schede, avanti e indietro, slide ingrandita */
var tabs=$$('.tabs [role=tab]');
if(tabs.length){ var deck=function(){ return $('.deck:not([hidden])'); };
  var pick=function(b){ tabs.forEach(function(x){ var on=x===b,k=x.id.slice(4); x.setAttribute('aria-selected',on); x.tabIndex=on?0:-1; $('#deck-'+k).hidden=!on; $('[data-for='+k+']').hidden=!on; }); deck().scrollLeft=0; };
  tabs.forEach(function(b,i){ b.addEventListener('click',function(){ pick(b); }); b.addEventListener('keydown',function(e){ var d=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0; if(d){ var n=tabs[(i+d+tabs.length)%tabs.length]; pick(n); n.focus(); } }); });
  var step=function(d){ var k=deck(); k.scrollBy({left:d*k.firstElementChild.offsetWidth,behavior:calm?'auto':'smooth'}); };
  $$('[data-deck]').forEach(function(b){ b.addEventListener('click',function(){ step(+b.dataset.deck); }); });
  $$('.deck').forEach(function(k){ k.addEventListener('keydown',function(e){ if(e.target!==k) return; if(e.key==='ArrowRight'){ e.preventDefault(); step(1); } if(e.key==='ArrowLeft'){ e.preventDefault(); step(-1); } }); });
  var dl=document.createElement('dialog'); dl.className='zoom'; dl.innerHTML='<img alt="">'; document.body.appendChild(dl); dl.addEventListener('click',function(){ dl.close(); });
  $$('[data-zoom]').forEach(function(b){ b.addEventListener('click',function(){ var i=$('img',b),z=$('img',dl); z.src=i.src; z.alt=i.alt; dl.showModal(); }); }); }

/* slide */
$$('.slides').forEach(function(t){ var c=t.nextElementSibling,L=t.children,out=$('[data-n]',c),go=function(d){ t.scrollTo({left:t.scrollLeft+d*t.clientWidth,behavior:calm?'auto':'smooth'}); };
  $('[data-prev]',c).onclick=function(){ go(-1); }; $('[data-next]',c).onclick=function(){ go(1); };
  t.addEventListener('scroll',function(){ out.textContent=(Math.round(t.scrollLeft/t.clientWidth)+1)+' / '+L.length; },{passive:true}); });
})();
