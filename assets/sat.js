/* ==========================================================================
   CubeSAR 2U in fil di ferro.

   Le misure sono quelle del disegno tecnico (minimal/img/cubesar-drawing.png):
   corpo 227 × 100 × 100 mm, binari da 221, antenna LoRa che sporge di 56,
   pannello radar da 97,8 aperto. Le unità qui sotto sono centimetri.

   Due usi:
     data-sat="story"   la fascia nera della home: lo scroll fa da linea del
                        tempo (intero, smontato, radar acceso, dati, pallone)
     data-sat="viewer"  la pagina di CubeSAR: si gira trascinando

   Le linee nascoste sono nascoste davvero: prima si disegnano le facce solo
   nel buffer di profondità, poi le linee sopra.
   ========================================================================== */
(function(FF){
  'use strict';
  var host = document.querySelector('[data-sat]');
  if(!host || !FF.scene) return;
  var cv = host.querySelector('canvas'), story = host.getAttribute('data-sat') === 'story', gl = null;
  // senza WebGL2 resta quello che c'è nell'HTML: il disegno fermo e tutto il testo
  if(!window.WebGL2RenderingContext) return;
  host.classList.add('has-gl');

  /* -------- Geometria ------------------------------------------------------ */
  function Part(){ this.L = []; this.T = []; }
  var W1 = 1.5, W2 = 1, T1 = 1, T2 = .5, T3 = .28; // spessori e toni: contorno, dettaglio, filo
  Part.prototype = {
    seg: function(a, b, w, t, s0, s1){ this.L.push(a[0],a[1],a[2], b[0],b[1],b[2], s0 || 0, s1 === undefined ? 1 : s1, w || W1, t === undefined ? T1 : t, 0); return this; },
    path: function(p, closed, w, t){ for(var i = 1; i < p.length; i++) this.seg(p[i-1], p[i], w, t); if(closed) this.seg(p[p.length-1], p[0], w, t); return this; },
    quad: function(a, b, c, d){ this.T.push.apply(this.T, a.concat(b, c, a, c, d)); return this; },
    // scatola: centro e lati
    box: function(x, y, z, a, b, c, w, t){
      a /= 2; b /= 2; c /= 2;
      var v = [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]].map(function(q){ return [x + q[0]*a, y + q[1]*b, z + q[2]*c]; }), s = this;
      [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]].forEach(function(e){ s.seg(v[e[0]], v[e[1]], w, t); });
      [[0,1,2,3],[4,5,6,7],[0,1,5,4],[3,2,6,7],[0,3,7,4],[1,2,6,5]].forEach(function(f){ s.quad(v[f[0]], v[f[1]], v[f[2]], v[f[3]]); });
      return this;
    },
    // rettangolo su un piano: ax = asse perpendicolare
    rect: function(ax, k, u0, v0, u1, v1, w, t){ return this.path([[u0,v0],[u1,v0],[u1,v1],[u0,v1]].map(function(q){ return on(ax, k, q[0], q[1]); }), true, w, t); },
    ring: function(ax, k, u, v, r, n, w, t){ var p = []; for(var i = 0; i < n; i++) p.push(on(ax, k, u + r * Math.cos(i / n * 6.2832), v + r * Math.sin(i / n * 6.2832))); return this.path(p, true, w, t); },
    cyl: function(ax, k0, k1, u, v, r, n, w, t){
      this.ring(ax, k0, u, v, r, n, w, t).ring(ax, k1, u, v, r, n, w, t);
      for(var i = 0; i < n; i++){
        var a = i / n * 6.2832, b = (i + 1) / n * 6.2832, p = on(ax,k0,u+r*Math.cos(a),v+r*Math.sin(a)), q = on(ax,k0,u+r*Math.cos(b),v+r*Math.sin(b)), P = on(ax,k1,u+r*Math.cos(a),v+r*Math.sin(a)), Q = on(ax,k1,u+r*Math.cos(b),v+r*Math.sin(b));
        this.quad(p, q, Q, P); this.T.push.apply(this.T, on(ax,k1,u,v).concat(P, Q)); this.T.push.apply(this.T, on(ax,k0,u,v).concat(p, q));
        if(i % Math.round(n / 4) === 0) this.seg(p, P, w, t === undefined ? T2 : t);
      }
      return this;
    }
  };
  function on(ax, k, u, v){ return ax === 0 ? [k, v, u] : ax === 1 ? [u, k, v] : [u, v, k]; }

  function build(){
    var P = {}, i, k;
    // struttura: quattro binari, con i fori delle viti
    var f = P.frame = new Part();
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(e){
      f.box(0, e[0] * 4.57, e[1] * 4.57, 22.1, .86, .86, W1, T1);
      [-9.44,-5.56,-.59,3.13,7.64].forEach(function(x){ f.ring(2, e[1] * 5.01, x, e[0] * 4.57, .2, 8, W2, T2); });
    });
    f.box(0, -4.97, 0, 22.1, .12, 8.2, W2, T3);
    // testata con l'antenna LoRa
    var l = P.left = new Part();
    l.box(-11.2, 0, 0, .3, 10, 10, W1, T1);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(e){ l.ring(0, -11.36, e[0] * 4.4, e[1] * 4.4, .31, 12, W2, T2); });
    l.ring(0, -11.36, -1.2, -3, .42, 14, W2, T1).rect(0, -11.36, 2, -3.8, 3, -2.8, W2, T2);
    var a = P.lora = new Part();
    a.cyl(0, -11.36, -11.75, -1.2, -3, .3, 10, W2, T2).cyl(0, -11.75, -17, -1.2, -3, .4, 14, W1, T1);
    // testata con la finestra
    var r = P.right = new Part(), z = [[-3.3,-3.5],[3.2,-3.5],[3.2,3.1],[-3.3,3.1]];
    [11.05,11.35].forEach(function(x){ r.path([[x,-5,-5],[x,-5,5],[x,5,5],[x,5,-5]], true, W1, T1); r.path(z.map(function(q){ return [x, q[1], q[0]]; }), true, W1, x > 11.2 ? T1 : T2); });
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(e){ r.seg([11.05,e[0]*5,e[1]*5],[11.35,e[0]*5,e[1]*5]); r.ring(0, 11.36, e[0] * 4.4, e[1] * 4.4, .31, 12, W2, T2); });
    [[-5,-5,5,-3.5],[-5,3.1,5,5],[-5,-3.5,-3.3,3.1],[3.2,-3.5,5,3.1]].forEach(function(q){ [11.05,11.35].forEach(function(x){ r.quad([x,q[1],q[0]],[x,q[1],q[2]],[x,q[3],q[2]],[x,q[3],q[0]]); }); });
    r.box(11.7, -2.9, 2.4, .7, 1.1, .9, W2, T1); // blocchetto rosso: da togliere prima del volo
    // lato solare: quattro pannelli
    var s = P.solar = new Part();
    s.box(0, 0, -5.06, 22, 8.2, .1, W1, T1);
    [[-10.98,-5.76],[-5.45,-.24],[.04,5.25],[5.53,10.78]].forEach(function(q){
      s.rect(2, -5.12, q[0], -3.9, q[1], 3.9, W2, T1).rect(2, -5, q[0], -3.9, q[1], 3.9, W2, T2);
      for(k = 1; k < 6; k++){ var y = -3.9 + k * 1.3; s.seg([q[0], y, -5.12], [q[1], y, -5.12], W2, T3); s.seg([q[0], y, -5], [q[1], y, -5], W2, T3); }
    });
    // coperchio: due moduli, due celle, due golfari
    var t = P.top = new Part();
    t.box(0, 5.02, 0, 22, .12, 8.2, W1, T1).box(-8.63, 5.3, 0, 3.54, .42, 3.7, W1, T1).box(8.78, 5.3, 0, 3.54, .42, 3.7, W1, T1).box(6.1, 5.2, 1.1, 1.5, .24, 1.5, W2, T2);
    t.rect(1, 5.09, -5.9, -3.6, -.6, 3.6, W2, T2).rect(1, 5.09, -.3, -3.6, 4.9, 3.6, W2, T2);
    [-10.2, 10.2].forEach(function(x){ t.ring(2, 4.5, x, 6.05, .56, 16, W1, T1).ring(2, 4.5, x, 6.05, .36, 14, W2, T2).seg([x,5.08,4.5],[x,5.5,4.5], W1, T1); });
    // antenna radar: 7 × 3 elementi. Ruota sulla cerniera in basso.
    var n = P.radar = new Part();
    n.box(.4, 4.75, .1, 21, 9.4, .18, W1, T1);
    // gli elementi stanno su una faccia sola: si disegnano solo quando ci guarda (vedi facing)
    var e7 = P.patch = new Part();
    for(i = 0; i < 7; i++) for(k = 0; k < 3; k++){ var x = -8.5 + i * 2.96, y = 1.75 + k * 3; e7.rect(2, .2, x - .74, y - .86, x + .74, y + .86, W2, T1); e7.seg([x, y - .86, .2], [x, y - 1.3, .2], W2, T2); }
    [-7.4, 7.8].forEach(function(x){ n.cyl(0, x - .7, x + .7, 0, 0, .18, 8, W2, T2); });
    n.box(9.9, 9.1, .42, .9, .7, .5, W2, T2);
    // scheda radar (versione da banco): i componenti stanno dove sono sullo stampato
    var b = P.board = new Part(), U = function(p){ return (p - 91) / 722 * 9 - 4.5; }, V = function(p){ return (308 - p) / 578 * 7.2; };
    b.box(0, 0, 0, 9, 7.2, .16, W1, T1);
    [[122,50],[782,50],[122,565],[782,565]].forEach(function(q){ b.ring(2, .09, U(q[0]), V(q[1]), .19, 12, W2, T2); });
    [[262,108,40,40],[253,236,40,40],[226,389,38,38],[185,488,32,32],[614,180,48,60],[415,453,46,48],[333,153,20,26],[488,271,18,26],[560,271,18,26],[632,271,18,26],[488,344,18,26],[560,344,18,26],[686,380,60,26],[750,190,24,180],[515,560,125,60],[741,545,72,75],[746,416,26,34]].forEach(function(q){
      b.box(U(q[0]), V(q[1]), .16, q[2] / 722 * 9, q[3] / 578 * 7.2, .16, W2, T2);
    });
    [[[120,109],[245,109]],[[157,109],[157,127],[212,127],[212,109]],[[174,127],[174,387],[207,387]],[[192,127],[192,242],[235,242]],[[120,489],[168,489]],[[202,489],[239,489],[239,408]]].forEach(function(p){ b.path(p.map(function(q){ return [U(q[0]), V(q[1]), .1]; }), false, W2, T1); });
    [109,489].forEach(function(y){ b.cyl(0, U(120), U(76), .09, V(y), .3, 6, W2, T2).cyl(0, U(68), U(-6), .09, V(y), .3, 12, W1, T1); for(k = 1; k < 5; k++) b.ring(0, U(68 - k * 15), .09, V(y), .3, 12, W2, T3); });
    // calcolatore di bordo
    var c = P.brain = new Part();
    c.box(0, 0, 0, 6.86, 5.33, .16, W1, T1).box(-.4, .1, .2, 2.4, 2.4, .2, W2, T1).box(2.1, .5, .18, 1, 1.4, .16, W2, T2).box(.3, 2.35, .3, 5, .24, .4, W2, T2).box(.6, -2.35, .3, 4.4, .24, .4, W2, T2).box(-3.2, 1.3, .26, .8, .9, .32, W2, T2);
    for(i = 0; i < 5; i++){ var g = -.98 + i * .29 - .4; c.seg([g + .4, 1.3, .1], [g + .4, 1.7, .1], W2, T3); c.seg([g + .4, -1.1, .1], [g + .4, -1.5, .1], W2, T3); }
    // quote del disegno
    var q = P.dims = new Part();
    function dim(A, B, e){ q.seg(A, B, W2, T2); var d = FF.norm([B[0]-A[0],B[1]-A[1],B[2]-A[2]]);
      [[A,1],[B,-1]].forEach(function(h){ [-1,1].forEach(function(m){ q.seg(h[0], [h[0][0] + d[0]*.5*h[1] + e[0]*.16*m, h[0][1] + d[1]*.5*h[1] + e[1]*.16*m, h[0][2] + d[2]*.5*h[1] + e[2]*.16*m], W2, T1); }); }); }
    dim([-11.35,-7,5.4],[11.35,-7,5.4],[0,1,0]); q.seg([-11.35,-5.4,5.4],[-11.35,-7.4,5.4],W2,T3).seg([11.35,-5.4,5.4],[11.35,-7.4,5.4],W2,T3);
    dim([11.35,-5,-7.2],[11.35,5,-7.2],[0,0,1]); q.seg([11.35,-5,-5.5],[11.35,-5,-7.6],W2,T3).seg([11.35,5,-5.5],[11.35,5,-7.6],W2,T3);
    dim([11.35,7,5],[11.35,7,-5],[0,1,0]); q.seg([11.35,5.5,5],[11.35,7.4,5],W2,T3).seg([11.35,5.5,-5],[11.35,7.4,-5],W2,T3);
    // fili dei richiami: dal pezzo alla sua scritta, che sta fuori dal disegno
    P.leadB = new Part().seg([-1.5,2.6,.2],[-1.5,7.4,.2],W2,T2);
    P.leadC = new Part().seg([.6,-2.2,.3],[.6,-4.3,.3],W2,T2);
    P.leadS = new Part().seg([8.2,3.7,0],[8.2,6.5,0],W2,T2);

    if(story){
      // terreno: una rete di linee; s = posizione lungo la passata, per accenderla dopo il fascio
      var G = P.ground = new Part(), nx = 44, nz = 22, dx = 2.2;
      function gh(x, z){ return 1.5 * Math.sin(x * .13 + z * .05) + 1.1 * Math.sin(z * .21 - x * .07) + .7 * Math.sin(x * .31 + 1.3) * Math.cos(z * .27); }
      for(k = 0; k <= nz; k++) for(i = 0; i < nx; i++){ var X = (i - nx / 2) * dx, Z = (k - nz / 2) * dx; G.seg([X, gh(X, Z), Z], [X + dx, gh(X + dx, Z), Z], W2, T1, X, X + dx); }
      for(i = 0; i <= nx; i++) for(k = 0; k < nz; k++){ X = (i - nx / 2) * dx; Z = (k - nz / 2) * dx; G.seg([X, gh(X, Z), Z], [X, gh(X, Z + dx), Z + dx], W2, T1, X, X); }
      for(i = 0; i < nx; i++) for(k = 0; k < nz; k++){ X = (i - nx / 2) * dx; Z = (k - nz / 2) * dx; G.quad([X,gh(X,Z),Z],[X+dx,gh(X+dx,Z),Z],[X+dx,gh(X+dx,Z+dx),Z+dx],[X,gh(X,Z+dx),Z+dx]); }
      G.h = gh;
      // foglio di dati grezzi: celle quadrate
      var D = P.sheet = new Part();
      for(i = 0; i < 20; i++) for(k = 0; k < 10; k++) D.rect(1, 0, -10 + i + .08, -5 + k + .08, -9.08 + i, -4.08 + k, W2, .35 + .65 * Math.abs(Math.sin(i * 12.9 + k * 78.2)));
      P.packet = new Part().box(0, 0, 0, 1, 1, 1, W1, T1);
      // archi radio
      var R = P.wave = new Part();
      for(i = -9; i < 9; i++) R.seg([Math.cos(i * .06), Math.sin(i * .06), 0], [Math.cos((i + 1) * .06), Math.sin((i + 1) * .06), 0], W1, T1);
      // stazione a terra: un treppiede con lo stilo
      P.mast = new Part().seg([0,0,0],[0,7,0]).seg([0,4,0],[1.6,0,.9],W2,T2).seg([0,4,0],[-1.6,0,.9],W2,T2).seg([0,4,0],[0,0,-1.8],W2,T2).box(0, 3.4, 0, .9, 1.2, .6, W2, T1);
      // pallone e paracadute: sfera e calotta
      var S = P.balloon = new Part(), a1, a2;
      function sp(u, v){ return [Math.cos(u) * Math.cos(v), Math.sin(v), Math.sin(u) * Math.cos(v)]; }
      for(i = 0; i < 18; i++) for(k = -9; k < 9; k++) S.seg(sp(i / 18 * 6.2832, k * .1745), sp(i / 18 * 6.2832, (k + 1) * .1745), W2, .75, i, k);
      for(k = -7; k < 8; k += 2) for(i = 0; i < 36; i++){ a1 = i / 36 * 6.2832; a2 = (i + 1) / 36 * 6.2832; S.seg(sp(a1, k * .1745), sp(a2, k * .1745), W2, .45, i, k); }
      var K = P.chute = new Part();
      for(i = 0; i < 12; i++){ for(k = 0; k < 6; k++) K.seg(sp(i / 12 * 6.2832, .12 + k * .24), sp(i / 12 * 6.2832, .12 + (k + 1) * .24), W2, .8); K.seg(sp(i / 12 * 6.2832, .12), [0,-1.7,0], W2, .4); }
      for(k = 0; k < 6; k += 2) for(i = 0; i < 24; i++) K.seg(sp(i / 24 * 6.2832, .12 + k * .24), sp((i + 1) / 24 * 6.2832, .12 + k * .24), W2, k ? .4 : 1);
      P.cord = new Part().seg([0,0,0],[0,1,0],W2,.7);
      P.sling = new Part().seg([-10.2,6.6,4.5],[0,15,0],W2,.7).seg([10.2,6.6,4.5],[0,15,0],W2,.7);
      // scala della quota: 0 – 30,3 km
      var Y = P.scale = new Part();
      Y.seg([0,0,0],[0,30.3,0],W2,.5);
      for(i = 0; i <= 30; i++) Y.seg([0,i,0],[i % 10 ? .5 : 1.1,i,0],W2,i % 10 ? .4 : 1);
      Y.seg([0,30.3,0],[1.7,30.3,0],W1,1);
    }
    return P;
  }

  /* -------- Shader --------------------------------------------------------- */
  var SRC = {
    face: ['in vec3 p;uniform mat4 M;void main(){gl_Position=M*vec4(p,1.);}', 'out vec4 o;void main(){o=vec4(0.,0.,0.,1.);}', ['p']],
    line: [FF.LINE.head + 'uniform vec4 X;uniform vec4 B;out float vD;out vec3 vP;' +
      // B: scoppio del pallone. Ogni pezzo parte per conto suo
      'vec3 burst(vec3 p){if(B.x<=0.)return p;vec3 c=(a+b)*.5;float r=fract(sin(dot(c,vec3(12.9,78.2,37.7)))*4375.5);vec3 d=normalize(c)*(1.+r*2.2)*B.x;d.y-=B.x*B.x*(.8+r);float k=B.x*(r*8.-4.);vec3 q=p-c;q.xy=mat2(cos(k),sin(k),-sin(k),cos(k))*q.xy;return c+q*(1.-B.x*.3)+d;}' +
      'void main(){vec4 P=M*vec4(burst(a),1.),Q=M*vec4(burst(b),1.);quad(P,Q,s.z*D*X.x,X.y);vD=gl_VertexID<2?P.w:Q.w;vP=gl_VertexID<2?a:b;}',
      FF.LINE.frag + 'in float vD;in vec3 vP;uniform vec4 C;uniform vec4 F;uniform vec4 Y;out vec4 o;' +
      'void main(){float t=vT;' +
      // Y: terreno che si accende dopo la passata (x = dove è il fascio, y = quanto, z = base)
      'vec3 c=C.rgb;if(Y.w>.5){float d=Y.x-vL;float l=exp(-d*d*.09);float seen=smoothstep(0.,1.5,d);t=Y.z+seen*Y.y*(.55+.45*vT)+l*Y.y*1.4;float e=length(vP.xz*vec2(.019,.040));t*=1.-smoothstep(.55,1.,e);}' +
      'float k=mix(1.,F.z,smoothstep(F.x,F.y,vD));float e=edge()*C.a*t*k;if(e<.003)discard;e=min(e,1.);o=vec4(c*e,e);}', FF.LINE.attrs],
    beam: ['uniform mat4 M;uniform vec3 V[4];out vec2 vU;out vec3 vP;void main(){int i=gl_VertexID;int k=i==0?0:i==1?1:i==2?2:i==3?2:i==4?1:3;vU=vec2(k<2?0.:1.,k==0||k==2?0.:1.);vP=V[k];gl_Position=M*vec4(V[k],1.);}',
      'in vec2 vU;in vec3 vP;uniform vec3 V[4];uniform vec4 C;uniform float A;uniform float Z;out vec4 o;void main(){' +
      // archi sottili alla stessa distanza dall'antenna, che scendono verso terra
      'vec3 a=(V[0]+V[1])*.5;float d=distance(vP,a),q=fract(d*Z-A),w=fwidth(d*Z);float l=smoothstep(w*2.2,w*.6,abs(q-.5));' +
      'float s=smoothstep(0.,.10,vU.y)*smoothstep(0.,.10,1.-vU.y);float t=C.a*s*(l*mix(1.,.45,vU.x)+.07);o=vec4(C.rgb*t,t*.6);}']
  };

  /* -------- Scena ---------------------------------------------------------- */
  // port: il testo sta sopra e sotto il modello, non di fianco. rich: c'è posto per tutte le etichette
  var P, prog, vao = {}, W = 1, H = 1, dpr = 1, asp = 1, port = false, rich = true;
  function upload(){
    var parts = build();
    P = parts;
    for(var k in parts){
      var o = { line:FF.lineVao(gl, parts[k].L), tri:null, n:parts[k].T.length / 3 };
      if(o.n){ o.tri = gl.createVertexArray(); gl.bindVertexArray(o.tri); FF.buffer(gl, new Float32Array(parts[k].T)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); }
      // la scatola che contiene il pezzo: serve a inquadrarlo tutto (vedi fit)
      for(var i = 0, l = parts[k].L, b = o.box = [1e9,1e9,1e9,-1e9,-1e9,-1e9]; i < l.length; i += 11) for(var j = 0; j < 6; j++){ var v = l[i + j]; b[j % 3] = Math.min(b[j % 3], v); b[3 + j % 3] = Math.max(b[3 + j % 3], v); }
      vao[k] = o; parts[k].L = parts[k].T = null;
    }
  }
  // Il modello sta nello spazio che il testo lascia libero: accanto alla colonna
  // sui monitor, fra titolo e passi sul telefono. Si misura, non si indovina.
  var room = { x:0, y:0, w:1, h:1 }, head = host.querySelector('.story__head'), list0 = host.querySelector('.story__list');
  function resize(w, h, d){
    W = w; H = h; dpr = d; asp = w / h; port = w < 860; rich = !port;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    for(var i = 0; i < tags.length; i++) tags[i].w = 0;
    if(!story){
      // sotto ci sono i pulsanti, sopra le etichette: il modello sta in mezzo
      var bar = host.querySelector('.viewer__bar'), low = (bar ? bar.offsetHeight : 44) + 34;
      room.x = 16; room.w = w - 32; room.y = w > 700 ? 44 : 20; room.h = Math.max(120, h - (w > 900 ? 36 : low) - room.y); return;
    }
    var o = host.getBoundingClientRect(), a = head.getBoundingClientRect(), b = list0.getBoundingClientRect(), nav = document.getElementById('nav'), n = nav ? nav.offsetHeight : 72;
    port = b.width > w * .6;
    if(port){ room.x = 10; room.w = w - 20; room.y = a.bottom - o.top + 6; room.h = Math.max(110, b.top - o.top - 14 - room.y); }
    else { room.x = b.right - o.left + 28; room.w = w - room.x - (parseFloat(getComputedStyle(head.parentNode).paddingRight) || 20); room.y = n + 10; room.h = h - room.y - 22; }
    rich = !port && room.w > 440 && room.h > 290;
  }

  var ss = FF.ss, mix = FF.mix, move = FF.move, rot = FF.rot, I4 = move(0, 0, 0);
  function mul(a, b){ return FF.mul(b, a); } // prima a, poi b: si legge nell'ordine in cui succede
  var px = 0, py = 0, mx = 0, my = 0, prog0 = 0, goal = 0, first = true;
  var drag = { on:false, az:0, el:0, vaz:0, vel:0, open:1, openT:1, ex:0, exT:0, home:false, call:0 };

  // posa del satellite: e = quanto è smontato, h = quanto è aperta l'antenna
  function sat(list, base, e, h, alpha, hot){
    function put(k, m, a){ list.push([k, mul(m, base), alpha * (hot && hot[k] !== undefined ? hot[k] : a === undefined ? 1 : a)]); }
    var x = FF.inout(e);
    put('frame', I4);
    put('left', move(-6.5 * x, 0, 0)); put('lora', move(-10.5 * x, 0, 0)); put('right', move(6.5 * x, 0, 0));
    put('solar', move(0, 0, -8.5 * x)); put('top', move(0, (story ? 7.5 : 6.2) * x, 0));
    var R = mul(rot(0, h * Math.PI / 2), move(0, -5.05 - (story ? 8.6 : 6.4) * x, 5.12 + (story ? 5.5 : 2.5) * x));
    put('radar', R); put('patch', R);
    // le schede escono dal telaio
    put('board', move(-4.6, .2 + .6 * x, .6 + 1.2 * x), x);
    put('brain', move(5.4, .1 + .6 * x, .6 + 1.2 * x), x);
    var call = ss(.82, .96, e); if(call > 0 && rich){ put('leadB', move(-4.6, .8, 1.8), call); put('leadC', move(5.4, .7, 1.8), call); put('leadS', move(0, 0, -5.1 - 8.5 * x), call); }
  }

  // la faccia esterna dell'antenna è rivolta verso la camera?
  function facing(m){
    var a = FF.apply(m, [0,5,.2]), b = FF.apply(m, [1,5,.2]), c = FF.apply(m, [0,6,.2]), x = a[0] / a[3], y = a[1] / a[3];
    return (b[0] / b[3] - x) * (c[1] / c[3] - y) - (b[1] / b[3] - y) * (c[0] / c[3] - x) > 0;
  }
  function draw(list, VP, o){
    var i, k, m;
    gl.useProgram(prog.face.p);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 1.5); gl.colorMask(false, false, false, false);
    for(i = 0; i < list.length; i++){
      k = vao[list[i][0]]; if(!k.tri || list[i][2] < .02 || (list[i][3] && list[i][3].clear)) continue;
      gl.uniformMatrix4fv(prog.face.u.M, false, mul(list[i][1], VP)); gl.bindVertexArray(k.tri); gl.drawArrays(gl.TRIANGLES, 0, k.n);
    }
    gl.colorMask(true, true, true, true); gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    var u = prog.line.u; gl.useProgram(prog.line.p);
    gl.uniform2f(u.R, cv.width / 2, cv.height / 2); gl.uniform1f(u.D, dpr); gl.uniform4f(u.X, o.w || 1, 0, 0, 0);
    for(i = 0; i < list.length; i++){
      if(list[i][2] < .004) continue;
      k = vao[list[i][0]]; m = list[i][3] || {};
      var MVP = mul(list[i][1], VP); if(list[i][0] === 'patch' && !facing(MVP)) continue;
      gl.uniformMatrix4fv(u.M, false, MVP);
      var c = m.c || [1,1,1]; gl.uniform4f(u.C, c[0], c[1], c[2], list[i][2]);
      var f = m.f || o.f; gl.uniform4f(u.F, f[0], f[1], f[2], 0);
      var y = m.y || [0,0,0,0]; gl.uniform4f(u.Y, y[0], y[1], y[2], y[3]);
      if(u.B) gl.uniform4f(u.B, m.b || 0, 0, 0, 0);
      gl.bindVertexArray(k.line.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, k.line.n);
    }
    gl.depthMask(true);
  }
  function beam(VP, v, a, t, z){
    var u = prog.beam.u; gl.useProgram(prog.beam.p);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    gl.uniformMatrix4fv(u.M, false, VP); gl.uniform3fv(u.V, v); gl.uniform4f(u.C, 1, 1, 1, a); gl.uniform1f(u.A, t); gl.uniform1f(u.Z, z);
    gl.bindVertexArray(vao.frame.line.vao); gl.drawArrays(gl.TRIANGLES, 0, 6); gl.depthMask(true);
  }

  /* -------- Etichette HTML ancorate al modello ------------------------------ */
  var tags = [].slice.call(host.querySelectorAll('[data-pin]')).map(function(el){
    var a = el.getAttribute('data-pin').split(',');
    return { el:el, part:a[0], p:[+a[1], +a[2], +a[3]], show:el.getAttribute('data-when'), on:null, ax:el.getAttribute('data-side') || 'c' };
  });
  function pins(list, VP, state){
    for(var i = 0; i < tags.length; i++){
      var g = tags[i], vis = !!state[g.show], m = null, k;
      if(vis) for(k = 0; k < list.length; k++) if(list[k][0] === g.part){ m = list[k][1]; break; }
      if(vis !== g.on){ g.on = vis; g.el.classList.toggle('is-on', vis); }
      if(!m) continue;
      var q = FF.apply(mul(m, VP), g.p), x = (q[0] / q[3] * .5 + .5) * W, y = (.5 - q[1] / q[3] * .5) * H;
      // mai fuori dallo schermo: niente etichette tagliate
      if(!g.w){ g.w = g.el.offsetWidth; g.h = g.el.offsetHeight; }
      // data-side: l la scritta finisce sul punto, r comincia lì; a sta sopra, b sotto
      var s = g.ax, lx = s.indexOf('l') >= 0 ? x - g.w : s.indexOf('r') >= 0 ? x : x - g.w / 2;
      y += s.indexOf('a') >= 0 ? -g.h - 5 : s.indexOf('b') >= 0 ? 7 : -g.h / 2;
      lx = Math.max(12, Math.min(W - g.w - 12, lx)); y = Math.max(room.y, Math.min((story && port ? room.y + room.h + 4 : H - 12) - g.h, y));
      g.el.style.transform = 'translate3d(' + lx.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
    }
  }

  /* -------- La storia ------------------------------------------------------ */
  var steps = [].slice.call(host.querySelectorAll('.story__step')), cur = -1, track = host.closest ? host.closest('.story') : null;
  var alt = host.querySelector('[data-alt]'), altTxt = '';
  var CUT = [0, .17, .40, .585, .765, 1.001];
  function measure(){
    if(!track) return;
    var r = track.getBoundingClientRect(), len = r.height - H;
    goal = len > 0 ? FF.clamp(-r.top / len) : 0;
  }
  function say(p){
    var k = 0; while(k < 4 && p >= CUT[k + 1]) k++;
    if(k === cur) return; cur = k;
    for(var i = 0; i < steps.length; i++) steps[i].classList.toggle('is-on', i === k);
    host.setAttribute('data-step', k);
  }

  function frameStory(t, dt){
    var still = FF.still() && FF.time === null, p;
    measure(); // dove siamo si legge qui, a ogni fotogramma: vale anche dopo un salto o un ricaricamento
    if(still){ p = 0; }
    else{
      // la rotella va a scatti: la scena la insegue con un po' di inerzia
      if(first){ prog0 = goal; first = false; }
      prog0 += (goal - prog0) * (1 - Math.exp(-dt * 7)); if(Math.abs(goal - prog0) < 1e-5) prog0 = goal;
      p = prog0;
    }
    if(FF.satP !== undefined) p = FF.satP;
    say(p);
    var e = 1 - Math.exp(-dt * 3); px += (mx - px) * e; py += (my - py) * e;

    // tappe
    var ex = ss(.13, .235, p) * (1 - ss(.375, .455, p));       // smontato
    var op = ss(.415, .475, p) * (1 - ss(.79, .85, p));        // antenna aperta (si richiude prima della salita)
    var gnd = ss(.43, .52, p) * (1 - ss(.80, .87, p));         // terreno
    var far = ss(.40, .53, p);                                 // il satellite si allontana
    var rad = ss(.49, .54, p) * (1 - ss(.60, .64, p));         // radar acceso
    var dat = FF.clamp((p - .60) / .175);                      // dati → risultato
    var up = ss(.79, .85, p), climb = FF.clamp((p - .83) / .115); // salita
    var pop = FF.clamp((p - .945) / .025), down = FF.clamp((p - .955) / .045);

    var sway = Math.sin(t * .35) * .05, az = mix(-.62, -.50, far) + sway * (1 - far * .4) + px * .10, el = mix(.36, .20, far) + py * .05;
    az = mix(az, -.35 + sway + px * .06, up); el = mix(el, .10 + py * .03, up);
    if(p < .2) az += (1 - ss(0, .16, p)) * -.35;

    // inquadratura: quanti centimetri devono starci, in larghezza e in altezza,
    // dentro lo spazio libero misurato in resize()
    var fov = .38, T = 2 * Math.tan(fov / 2);
    var needW = mix(mix(mix(33, 50, ex), port ? 56 : 74, far), port ? 40 : 58, up), needH = mix(mix(24, 40, ex), mix(50, 60, up), far);
    // smontato, sul telefono: sotto l'antenna resta il posto per la sua etichetta
    var lab = port ? 28 * ex : 0, dist = Math.max(needW * H / (T * room.w), needH * H / (T * Math.max(60, room.h - lab)));
    var tgt = [0, mix(mix(-.2, -.4, ex), -10.5, far), 0]; tgt[1] = mix(tgt[1], 3.2, up) - lab / 2 * dist * T / H;
    var eye = [tgt[0] + dist * Math.sin(-az) * Math.cos(el), tgt[1] + dist * Math.sin(el), tgt[2] + dist * Math.cos(az) * Math.cos(el)];
    var VP = mul(FF.look(eye, tgt), FF.persp(fov, asp, 1, 900, 1 - (room.y + room.h / 2) / H * 2, (room.x + room.w / 2) / W * 2 - 1));

    var list = [], base = I4, hot = null, k = mix(1, .46, far);
    // piccola altalena appesa al pallone
    var sw = up * Math.sin(t * .8) * .05;
    var satY = mix(0, 9, far); satY = mix(satY, mix(-20, 5.5, climb) - down * 22, up);
    var reach = port ? 23 : 32, scanX = rad > 0 || dat > 0 ? mix(-reach + 2, reach + 2, FF.clamp((p - .485) / .13)) : -40;
    var satX = mix(0, scanX * .42, ss(.47, .52, p) * (1 - ss(.60, .68, p)));
    base = mul(mul(FF.grow(k), rot(2, sw)), move(satX, satY, 0));
    if(ex > .5 || p < .13) hot = null;
    sat(list, base, ex, op, 1, hot);
    if(p < .17) list.push(['dims', base, 1 - ss(.10, .15, p)]);

    if(gnd > .003){
      var gy = -27;
      list.push(['ground', move(0, gy, -2), gnd, { y:[scanX, .55, .13, 1], f:[dist, dist + 60, .35] }]);
      // foglio dei dati: si alza da terra ed entra nel satellite
      if(dat > 0){
        var r1 = ss(0, .46, dat), sc = mix(1.25, .06, FF.inout(r1)), fade = ss(0, .08, dat) * (1 - ss(.42, .47, dat));
        list.push(['sheet', mul(FF.grow(sc), move(mix(3, satX, r1), mix(gy + 3.5, satY - 2, FF.inout(r1)), mix(3, 1, r1))), fade]);
        // il risultato scende: pochi pacchetti piccoli
        var mastX = port ? -14 : -17, mastZ = 7, top0 = [satX - 7, satY - 1.4, -.6], top1 = [mastX, gy + 1 + 7, mastZ], q = ss(.46, .56, dat);
        list.push(['mast', move(mastX, gy + 1, mastZ), q * gnd]);
        if(q > 0){
          for(var i = 0; i < 4; i++){
            var u = (t * .32 + i / 4) % 1, a = q * gnd * ss(0, .1, u) * (1 - ss(.92, 1, u));
            list.push(['packet', mul(FF.grow(.62), move(mix(top0[0], top1[0], u), mix(top0[1], top1[1], u), mix(top0[2], top1[2], u))), a]);
          }
          var dir = Math.atan2(top1[1] - top0[1], top1[0] - top0[0]);
          for(i = 0; i < 3; i++){
            u = (t * .55 + i / 3) % 1;
            list.push(['wave', mul(mul(FF.grow(1.6 + u * 5), rot(2, dir)), move(top0[0], top0[1], top0[2])), q * gnd * .9 * (1 - u) * ss(0, .15, u), { clear:1 }]);
          }
        }
      }
    }
    if(up > .003){
      // il pallone si gonfia salendo, perché fuori la pressione cala; a 30,3 km scoppia
      var br = mix(4.2, 8.6, climb), cy = satY + 15 * k, by = cy + 7 + br;
      list.push(['sling', base, up]);
      var ch = ss(.15, .55, down), cr = mix(.7, 4.6, ch), chy = cy + mix(3.4, 6.6, ch);
      list.push(['chute', mul([cr,0,0,0, 0,mix(3.2, 4.2, ch),0,0, 0,0,cr,0, 0,0,0,1], move(0, chy, 0)), up * mix(.75, 1, ch), { f:[dist - 3, dist + 6, .35] }]);
      if(pop < 1){
        list.push(['balloon', mul(mul(FF.grow(br), rot(1, t * .12)), move(0, by, 0)), up * (1 - pop) * .9, { f:[dist - 4, dist + 9, .18], b:pop * .9 }]);
        list.push(['cord', mul([1,0,0,0, 0,by - br - chy,0,0, 0,0,1,0, 0,0,0,1], move(0, chy, 0)), up * (1 - pop)]);
      }
      var sx = port ? -19 : -20;
      list.push(['scale', mul([1,0,0,0, 0,1.05,0,0, 0,0,1,0, 0,0,0,1], move(sx, -15, 0)), up]);
      var km = 30.3 * climb * (1 - down * .72);
      list.push(['packet', mul(FF.grow(.7), move(sx - 1, -15 + km * 1.05, 0)), up]);
      if(alt){
        var s = km.toFixed(1); if(s !== altTxt){ altTxt = s; alt.textContent = document.documentElement.lang === 'it' ? s.replace('.', ',') : s; }
      }
    }

    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    draw(list, VP, { f:[dist - 8, dist + 26, .5], w:(port ? .85 : 1) * mix(1, .74, far) });
    if(rad > .003){
      var by0 = satY - 3.2, gy0 = -26;
      beam(VP, [satX, by0, 2.2, satX, by0, 4.6, scanX, gy0, -17, scanX, gy0, 23], rad * .8, t * 1.1, .42);
    }
    pins(list, VP, { dim:p < .11, parts:ex > .82, inner:ex > .82 && rich, alt:up > .6 });
    return !still;
  }

  /* -------- Il modello da girare ------------------------------------------- */
  // A che distanza va la camera perché il modello stia tutto nel riquadro comunque
  // lo si giri. Per ogni spigolo conta il punto peggiore del suo giro completo.
  function fit(list, tgt, el, tx, ty){
    var D = 0, ce = Math.cos(el), se = Math.sin(el);
    list.forEach(function(it){
      var b = vao[it[0]].box; if(it[2] < .02 || it[0].slice(0, 4) === 'lead') return;
      for(var j = 0; j < 8; j++){
        var q = FF.apply(it[1], [b[j & 1 ? 3 : 0], b[j & 2 ? 4 : 1], b[j & 4 ? 5 : 2]]), r = Math.hypot(q[0] - tgt[0], q[2] - tgt[2]), h = q[1] - tgt[1];
        D = Math.max(D, r * Math.sqrt(1 / (tx * tx) + ce * ce) + h * se, Math.abs(h * ce - r * se) / ty + h * se + r * ce, Math.abs(h * ce + r * se) / ty + h * se - r * ce);
      }
    });
    return D;
  }
  function frameView(t, dt){
    var still = FF.still() && FF.time === null, k = 1 - Math.exp(-dt * 6), TAU = 6.283185;
    if(drag.home && !drag.on){
      // smontato: torna alla posizione da cui si leggono tutte le etichette
      var a0 = Math.round(drag.az / TAU) * TAU, kk = still ? 1 : k * .6; drag.az += (a0 - drag.az) * kk; drag.el -= drag.el * kk; drag.vaz = drag.vel = 0;
    } else if(!drag.on && !still){ drag.az += drag.vaz * dt; drag.el += drag.vel * dt; var d = Math.exp(-dt * 2.6); drag.vaz = drag.vaz * d + (drag.used ? 0 : .10) * (1 - d); drag.vel *= d; }
    drag.el = FF.clamp(drag.el, -.62, .95);
    drag.open += (drag.openT - drag.open) * k; drag.ex += (drag.exT - drag.ex) * k;
    var az = -.62 + drag.az, el = .30 + drag.el, fov = .38, T = Math.tan(fov / 2), list = [], op = FF.inout(drag.open);
    sat(list, I4, drag.ex, op, 1, null);
    var tgt = [mix(-2.6, -4, drag.ex), mix(mix(.4, -1.6, op), -1, drag.ex), mix(3.6 * op, .8, drag.ex)], dist = fit(list, tgt, el, T * asp * room.w / W, T * room.h / H);
    var eye = [tgt[0] + dist * Math.sin(-az) * Math.cos(el), tgt[1] + dist * Math.sin(el), tgt[2] + dist * Math.cos(az) * Math.cos(el)];
    var VP = mul(FF.look(eye, tgt), FF.persp(fov, asp, 1, 600, 1 - (room.y + room.h / 2) / H * 2, 0));
    // le etichette solo finché si leggono: di lato i pezzi si coprono a vicenda
    var face = drag.ex > .82 && W > 700 && Math.cos(drag.az) > .7 && Math.abs(drag.el) < .34;
    drag.call += ((face ? 1 : 0) - drag.call) * (still ? 1 : 1 - Math.exp(-dt * 12));
    for(var i = 0; i < list.length; i++) if(list[i][0].slice(0, 4) === 'lead') list[i][2] *= drag.call;
    gl.viewport(0, 0, cv.width, cv.height); gl.clearColor(.067, .071, .078, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    draw(list, VP, { f:[dist - 8, dist + 26, .5], w:W < 600 ? .85 : 1 });
    pins(list, VP, { parts:face, inner:face && rich });
    return !still || (drag.home && Math.abs(drag.az - Math.round(drag.az / TAU) * TAU) > .001) || Math.abs(drag.openT - drag.open) > .001 || Math.abs(drag.exT - drag.ex) > .001 || drag.on;
  }

  /* -------- Avvio ---------------------------------------------------------- */
  var scene = FF.scene(host, { resize:resize, frame:story ? frameStory : frameView, maxDpr:2, maxPx:4.5e6, margin:'200px 0px' }), booted = false;
  FF.satScene = scene;
  // is-flat: la storia come pagina normale, senza 3D (vedi in fondo a site.css)
  function flat(on){ if(story && track){ track.classList.toggle('is-flat', on); steps.forEach(function(li){ var b = li.querySelector('button'); if(b) b.tabIndex = on ? -1 : 0; }); } }
  var dead = false;
  function giveUp(){ dead = true; scene.ready = false; host.classList.remove('is-live', 'has-gl'); flat(true); }
  function load(){
    FF.programs(gl, SRC, function(p){
      prog = p; upload(); scene.start();
      requestAnimationFrame(function(){ host.classList.add('is-live'); });
    }, giveUp);
  }
  function boot(){
    if(booted || dead || story && FF.still()) return; booted = true;
    gl = FF.context(cv, { antialias:false });
    if(!gl) return giveUp();
    load();
    // se il telefono si riprende la scheda grafica si aspetta che la renda
    var wait = 0;
    cv.addEventListener('webglcontextlost', function(e){ e.preventDefault(); scene.ready = false; host.classList.remove('is-live'); wait = setTimeout(giveUp, 6000); });
    cv.addEventListener('webglcontextrestored', function(){ clearTimeout(wait); if(!dead){ vao = {}; load(); } });
  }
  if(FF.noGL || !window.WebGL2RenderingContext) giveUp(); else flat(FF.still());
  var calm = window.matchMedia ? matchMedia('(prefers-reduced-motion:reduce)') : null;
  if(story && calm && calm.addEventListener) calm.addEventListener('change', function(){ flat(dead || calm.matches); boot(); });
  // parte quando la pagina ha finito di caricarsi e ha un momento libero, oppure
  // appena ci si avvicina: all'apertura la scheda grafica serve all'hero
  function idle(){ setTimeout(function(){ window.requestIdleCallback ? requestIdleCallback(boot, { timeout:2000 }) : boot(); }, story ? 1200 : 0); }
  if(document.readyState === 'complete') idle(); else addEventListener('load', idle);
  if(window.IntersectionObserver) new IntersectionObserver(function(e, io){ if(e[e.length - 1].isIntersecting){ io.disconnect(); boot(); } }, { rootMargin:'40% 0px' }).observe(host);
  // cambia la lingua: le scritte cambiano larghezza e il testo cambia altezza
  addEventListener('lingua', function(){ if(scene.ready){ scene.size(); scene.wake(); } });

  if(story){
    // un tocco sul titolo di un passo porta al punto giusto dello scroll
    var STOP = [.02, .30, .555, .72, .93];
    steps.forEach(function(li, i){
      var b = li.querySelector('button');
      function go(){
        var r = track.getBoundingClientRect(), len = r.height - H;
        window.scrollTo({ top:window.scrollY + r.top + len * STOP[i], behavior:'smooth' });
      }
      if(!b) return;
      b.addEventListener('click', go);
      // dove si vede un passo alla volta, chi usa la tastiera ci arriva col tab
      b.addEventListener('focus', function(){ if(!li.classList.contains('is-on') && getComputedStyle(b.parentNode).opacity === '0') go(); });
    });
    if(window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches) addEventListener('pointermove', function(e){ if(scene.on){ mx = e.clientX / window.innerWidth * 2 - 1; my = e.clientY / window.innerHeight * 2 - 1; } }, { passive:true });
  } else {
    // si gira trascinando; in verticale il dito continua a scorrere la pagina
    cv.style.touchAction = 'pan-y';
    var lx, ly, lt;
    cv.addEventListener('pointerdown', function(e){ drag.on = drag.used = true; drag.home = false; lx = e.clientX; ly = e.clientY; lt = e.timeStamp; drag.vaz = drag.vel = 0; try{ cv.setPointerCapture(e.pointerId); }catch(x){} scene.wake(); });
    cv.addEventListener('pointermove', function(e){
      if(!drag.on) return;
      var dx = (e.clientX - lx) / W * 3.4, dy = (e.clientY - ly) / H * 1.6, d = Math.max(.008, (e.timeStamp - lt) / 1000);
      drag.az -= dx; drag.vaz = mix(drag.vaz, -dx / d, .4); if(e.pointerType !== 'touch'){ drag.el += dy; drag.vel = mix(drag.vel, dy / d, .4); }
      lx = e.clientX; ly = e.clientY; lt = e.timeStamp; scene.wake();
    });
    ['pointerup','pointercancel'].forEach(function(n){ cv.addEventListener(n, function(){ drag.on = false; scene.wake(); }); });
    [].forEach.call(host.querySelectorAll('[data-do]'), function(b){
      b.addEventListener('click', function(){
        var k = b.getAttribute('data-do'), on = b.getAttribute('aria-pressed') !== 'true';
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
        if(k === 'open') drag.openT = on ? 1 : 0; else { drag.exT = on ? 1 : 0; drag.home = on; }
        if(FF.still()){ drag.open = drag.openT; drag.ex = drag.exT; }
        scene.wake();
      });
    });
    cv.addEventListener('keydown', function(e){
      var s = .16, k = { ArrowLeft:[s,0], ArrowRight:[-s,0], ArrowUp:[0,s], ArrowDown:[0,-s] }[e.key];
      if(!k) return; e.preventDefault(); drag.used = true; drag.home = false; drag.az += k[0]; drag.el += k[1]; scene.wake();
    });
  }
})(window.FF);
