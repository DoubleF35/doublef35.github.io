/* ==========================================================================
   Il motore delle scene 3D. WebGL2 scritto a mano, nessuna libreria.

   Tre regole, e servono tutte a non far scattare la pagina:
   1. C'è un solo requestAnimationFrame per tutto il sito. Una scena gira solo
      mentre è sullo schermo e la scheda è in primo piano; da ferma non
      ridisegna niente.
   2. Se il dispositivo non sta al passo, la scena abbassa da sola la propria
      risoluzione (mai quella del testo, che è HTML), e se non basta si ferma.
   3. Gli shader si compilano in parallelo, fuori dal filo principale quando il
      browser lo permette: la pagina resta sempre scorrevole.

   Senza WebGL2, o con "riduci movimento", resta un'immagine ferma.
   ========================================================================== */
window.FF = window.FF || {};
(function(FF){
  'use strict';

  var rm = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches:false };
  FF.still = function(){ return rm.matches; };

  /* -------- Orologio -------------------------------------------------------
     FF.time serve solo a tools/poster.js: fissando un istante, la scena si
     disegna sempre uguale e se ne ricava l'immagine ferma.                  */
  FF.time = null;

  /* -------- Il ciclo ------------------------------------------------------ */
  var scenes = [], raf = 0, last = 0;

  function Scene(el, o){
    this.el = el; this.o = o;
    this.on = false; this.awake = true; this.t = 0;
    this.w = 0; this.h = 0; this.q = 1;
    this.seen = 0; this.sum = 0; this.ms = []; this.was = 0; this.prev = 1; this.fixed = false;
  }
  Scene.prototype.size = function(){
    var w = this.el.clientWidth, h = this.el.clientHeight;
    if(!w || !h) return false;
    var d = Math.min(window.devicePixelRatio || 1, this.o.maxDpr || 2) * this.q;
    // mai più pixel di quanti ne servano: su uno schermo enorme non si vede la differenza
    var px = w * h * d * d, cap = this.o.maxPx || 3.4e6;
    if(px > cap) d *= Math.sqrt(cap / px);
    this.w = w; this.h = h; this.d = d;
    this.o.resize(w, h, d);
    return true;
  };
  Scene.prototype.wake = function(){ this.awake = true; kick(); };

  /* Ogni mezzo secondo circa si guarda quanto dura di solito un fotogramma. È la
     mediana, non la media: un intoppo isolato (una foto che si decodifica, un'altra
     scheda) non deve cambiare niente.
     - Se la scena è lenta si prova con meno pixel, una volta o due.
     - Se con meno pixel va uguale, il limite è un altro (un telefono in risparmio
       energetico va a 30 fissi): si torna alla nitidezza di prima e basta così.
     - Se proprio non ce la fa, come un computer senza scheda grafica, la scena si
       mette a riposo (o.rest): meglio un'immagine ferma che una pagina a scatti. */
  Scene.prototype.pace = function(ms){
    if(this.fixed || ms > 1500 || ++this.seen < 9) return;
    var a = this.ms; a.push(ms); this.sum += ms;
    if(a.length < 10 || this.sum < 650 && a.length < 40) return;
    a.sort(function(x, y){ return x - y; });
    var med = a[a.length >> 1], was = this.was;
    this.ms = []; this.sum = 0; this.was = 0;
    if(med < 21) return;
    if(med > 75 || was && med > was * .88 && med > 45 || this.q <= .5 && med > 36) return this.tire();
    if(was && med > was * .88){ this.q = this.prev; this.fixed = true; this.size(); return; }
    if(this.q <= .5){ this.fixed = true; return; }
    this.was = med; this.prev = this.q; this.q = this.q > .7 ? .68 : .5; this.seen = 0; this.size();
  };
  Scene.prototype.tire = function(){
    this.fixed = true;
    if(this.o.rest) this.o.rest(); else if(this.q > .5){ this.q = .5; this.size(); }
  };

  function tick(now){
    raf = 0;
    var ms = last ? now - last : 16; last = now;
    var again = false, live = 0, i, s;
    for(i = 0; i < scenes.length; i++) if(scenes[i].on && scenes[i].awake) live++;
    for(i = 0; i < scenes.length; i++){
      s = scenes[i];
      if(!s.on || !s.awake || !s.ready) continue;
      var dt = Math.min(ms, 50) / 1000;
      if(!rm.matches) s.t += dt;
      if(live === 1 && s.o.pace !== false && FF.time === null) s.pace(ms);
      s.awake = s.o.frame(FF.time === null ? s.t : FF.time, dt) !== false && !rm.matches;
      if(s.awake) again = true;
    }
    if(again) kick(); else last = 0;
  }
  function kick(){ if(!raf && !document.hidden) raf = requestAnimationFrame(tick); }
  FF.kick = kick;

  /* FF.scene(elemento, { resize(w,h,dpr), frame(t,dt) }): frame restituisce
     false quando non c'è più niente che si muove; scene.wake() la riaccende. */
  FF.scene = function(el, o){
    var s = new Scene(el, o);
    s.ready = false;
    scenes.push(s);
    s.start = function(){ if(s.size()){ s.ready = true; s.wake(); } };
    if(window.IntersectionObserver) new IntersectionObserver(function(e){
      s.on = e[e.length - 1].isIntersecting;
      if(s.on){ s.seen = 0; last = 0; s.wake(); }
    }, { rootMargin: o.margin || '80px 0px' }).observe(el);
    else s.on = true;
    if(window.ResizeObserver) new ResizeObserver(function(){
      if(!s.ready) return;
      // la barra degli indirizzi del telefono che va e viene cambia l'altezza
      // di poco: non vale un ridimensionamento
      if(el.clientWidth === s.w && Math.abs(el.clientHeight - s.h) < 2) return;
      if(s.size()) s.wake();
    }).observe(el);
    return s;
  };
  document.addEventListener('visibilitychange', function(){ last = 0; kick(); });
  if(rm.addEventListener) rm.addEventListener('change', function(){ for(var i = 0; i < scenes.length; i++) scenes[i].wake(); });

  /* -------- Matrici (per colonne, come le vuole WebGL) -------------------- */
  FF.persp = function(fov, asp, n, f, sy, sx){
    var t = 1 / Math.tan(fov / 2);
    // sx e sy spostano l'inquadratura senza girare la camera (come una lente
    // decentrabile): le verticali restano verticali
    return [t / asp,0,0,0, 0,t,0,0, -(sx || 0),-(sy || 0),(f + n) / (n - f),-1, 0,0,2 * f * n / (n - f),0];
  };
  FF.ortho = function(hw, hh, n, f){ return [1 / hw,0,0,0, 0,1 / hh,0,0, 0,0,2 / (n - f),0, 0,0,(f + n) / (n - f),1]; };
  FF.look = function(e, c, u){
    var z = norm(sub(e, c)), x = norm(cross(u || [0,1,0], z)), y = cross(z, x);
    return [x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,e),-dot(y,e),-dot(z,e),1];
  };
  FF.mul = function(a, b){
    var r = new Array(16), i, j;
    for(i = 0; i < 4; i++) for(j = 0; j < 4; j++) r[i * 4 + j] = a[j] * b[i * 4] + a[4 + j] * b[i * 4 + 1] + a[8 + j] * b[i * 4 + 2] + a[12 + j] * b[i * 4 + 3];
    return r;
  };
  FF.move = function(x, y, z){ return [1,0,0,0, 0,1,0,0, 0,0,1,0, x,y,z,1]; };
  FF.grow = function(k){ return [k,0,0,0, 0,k,0,0, 0,0,k,0, 0,0,0,1]; };
  FF.rot = function(ax, a){ // 0 = x, 1 = y, 2 = z
    var c = Math.cos(a), s = Math.sin(a);
    return ax === 0 ? [1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1] : ax === 1 ? [c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1] : [c,s,0,0, -s,c,0,0, 0,0,1,0, 0,0,0,1];
  };
  FF.apply = function(m, p){ // punto → coordinate di ritaglio
    return [m[0]*p[0]+m[4]*p[1]+m[8]*p[2]+m[12], m[1]*p[0]+m[5]*p[1]+m[9]*p[2]+m[13], m[2]*p[0]+m[6]*p[1]+m[10]*p[2]+m[14], m[3]*p[0]+m[7]*p[1]+m[11]*p[2]+m[15]];
  };
  function sub(a, b){ return [a[0]-b[0], a[1]-b[1], a[2]-b[2]]; }
  function dot(a, b){ return a[0]*b[0] + a[1]*b[1] + a[2]*b[2]; }
  function cross(a, b){ return [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]]; }
  function norm(a){ var l = Math.sqrt(dot(a, a)) || 1; return [a[0]/l, a[1]/l, a[2]/l]; }
  FF.norm = norm;

  /* -------- Curve --------------------------------------------------------- */
  FF.clamp = function(v, a, b){ if(a === undefined){ a = 0; b = 1; } return v < a ? a : v > b ? b : v; };
  FF.ss = function(a, b, v){ v = FF.clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  FF.mix = function(a, b, t){ return a + (b - a) * t; };
  FF.out = function(t){ t = FF.clamp(t); return 1 - Math.pow(1 - t, 4); };
  FF.inout = function(t){ t = FF.clamp(t); return t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2; };

  /* -------- Contesto e programmi ------------------------------------------ */
  FF.context = function(cv, o){
    if(!cv || !window.WebGL2RenderingContext) return null;
    var gl = null;
    try{ gl = cv.getContext('webgl2', Object.assign({ alpha:false, antialias:true, depth:true, stencil:false, powerPreference:'high-performance', preserveDrawingBuffer:false }, o || {})); }catch(e){}
    return gl;
  };

  // Compila tutto insieme e aspetta senza bloccare: con l'estensione si chiede
  // "hai finito?" a ogni fotogramma invece di fermarsi ad aspettare la GPU.
  FF.programs = function(gl, src, done, fail){
    var ext = gl.getExtension('KHR_parallel_shader_compile'), list = {}, k;
    for(k in src){
      var p = gl.createProgram();
      [[gl.VERTEX_SHADER, src[k][0]], [gl.FRAGMENT_SHADER, src[k][1]]].forEach(function(d){
        var s = gl.createShader(d[0]);
        gl.shaderSource(s, '#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;\n' + d[1]);
        gl.compileShader(s); gl.attachShader(p, s);
        (p.sh = p.sh || []).push(s);
      });
      if(src[k][2]) src[k][2].forEach(function(n, i){ gl.bindAttribLocation(p, i, n); });
      gl.linkProgram(p); list[k] = p;
    }
    var n0 = 0;
    (function wait(){
      if(gl.isContextLost()) return fail && fail();
      if(ext && n0++ < 600) for(var k in list) if(!gl.getProgramParameter(list[k], ext.COMPLETION_STATUS_KHR)){ requestAnimationFrame(wait); return; }
      var out = {};
      for(var j in list){
        var p = list[j];
        if(!gl.getProgramParameter(p, gl.LINK_STATUS)){
          if(window.console) console.warn('shader', j, gl.getProgramInfoLog(p), p.sh.map(function(s){ return gl.getShaderInfoLog(s); }).join('\n'));
          return fail && fail();
        }
        var u = {}, c = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
        for(var i = 0; i < c; i++){ var a = gl.getActiveUniform(p, i), nm = a.name.replace(/\[0\]$/, ''); u[nm] = gl.getUniformLocation(p, a.name); }
        out[j] = { p:p, u:u };
      }
      done(out);
    })();
  };

  FF.buffer = function(gl, data, dyn){
    var b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return b;
  };

  /* -------- Linee spesse, con i bordi morbidi -----------------------------
     WebGL disegna linee da 1 px e basta. Qui ogni segmento è un rettangolo
     sottile rivolto allo schermo. Attributi per segmento:
       a, b  gli estremi
       s     distanza percorsa in a e in b (per disegnarla un po' alla volta
             e per i tratteggi), spessore, tono
       g     il pezzo a cui appartiene (per spostarlo o evidenziarlo)        */
  FF.LINE = {
    attrs: ['a','b','s','g'],
    head: 'in vec3 a;in vec3 b;in vec4 s;in float g;uniform mat4 M;uniform vec2 R;uniform float D;out float vE;out float vH;out float vL;out float vT;\n' +
      'void quad(vec4 A,vec4 B,float w,float bias){float n=.02;' +
      'if(A.w<n&&B.w<n){gl_Position=vec4(2.,2.,2.,1.);return;}' +
      'if(A.w<n)A=mix(A,B,(n-A.w)/(B.w-A.w));if(B.w<n)B=mix(B,A,(n-B.w)/(A.w-B.w));' +
      'float t=float(gl_VertexID>>1),d=float(gl_VertexID&1)*2.-1.;' +
      'vec2 p=A.xy/A.w*R,q=B.xy/B.w*R,v=q-p;float l=length(v);v=l>1e-4?v/l:vec2(1.,0.);' +
      'vec4 P=mix(A,B,t);float h=max(w,1.)*.5+.75;vec2 o=vec2(-v.y,v.x)*d*h+v*(t*2.-1.)*.5;' +
      'P.xy+=o/R*P.w;P.z-=bias*P.w;gl_Position=P;vE=d*h;vH=w*.5;vL=mix(s.x,s.y,t);vT=s.w;}\n',
    frag: 'in float vE;in float vH;in float vL;in float vT;\nfloat edge(){float w=max(vH,.5);return clamp(w+.5-abs(vE),0.,1.)*min(1.,vH*2.);}\n'
  };
  // [ax,ay,az, bx,by,bz, da,db,spessore,tono, pezzo] per segmento
  FF.lineVao = function(gl, arr){
    var v = gl.createVertexArray(); gl.bindVertexArray(v);
    var b = FF.buffer(gl, new Float32Array(arr)), st = 44;
    [[0,3,0],[1,3,12],[2,4,24],[3,1,40]].forEach(function(d){
      gl.enableVertexAttribArray(d[0]); gl.vertexAttribPointer(d[0], d[1], gl.FLOAT, false, st, d[2]); gl.vertexAttribDivisor(d[0], 1);
    });
    gl.bindVertexArray(null);
    return { vao:v, n:arr.length / 11, buf:b };
  };
})(window.FF);
