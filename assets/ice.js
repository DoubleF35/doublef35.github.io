/* ==========================================================================
   Il campo di ghiaccio dell'hero.

   È una scena radar vera (assets/ice-data.js): ogni cella della mappa è un
   blocco. All'inizio si vede il radar grezzo, piatto e grigio; il satellite
   passa e dietro la linea di scansione i blocchi si alzano, già divisi in
   ghiaccio e acqua. Poi compaiono le due rotte: tratteggiata la più corta,
   piena quella di Egida, che gira intorno al ghiaccio.

   Tutto il lavoro è sulla scheda grafica. A ogni fotogramma il processore
   passa solo una ventina di numeri: per questo non rallenta lo scroll.
   ========================================================================== */
(function(FF){
  'use strict';
  var host = document.querySelector('[data-ice]');
  if(!host || !FF.scene) return;
  var cv = host.querySelector('canvas');
  // Senza WebGL2 al posto della scena va la sua immagine ferma. Si scarica solo
  // in quel caso: gli altri vedono il cielo (nel CSS) e poi la scena.
  function poster(then){
    var im = host.querySelector('img');
    if(im) return then && then();
    im = new Image(); im.alt = '';
    if(then) im.onload = then;
    im.src = host.getAttribute(host.clientWidth < host.clientHeight * .85 ? 'data-poster-alto' : 'data-poster');
    host.insertBefore(im, cv);
  }
  var gl = FF.context(cv);
  if(!gl){ FF.noGL = true; return poster(); }

  var P = window.FF_ICE || {};          // valori di prova, solo in sviluppo
  function v(k, d){ return P[k] === undefined ? d : P[k]; }

  // Il sole è basso, davanti a sinistra: illumina i fianchi dei blocchi a destra
  // e lascia al buio le facce rivolte a chi guarda.
  var AZ = v('az', -.62), EL = v('el', .13);
  var SUN = [Math.sin(AZ) * Math.cos(EL), Math.sin(EL), -Math.cos(AZ) * Math.cos(EL)];
  var LOOP = 19, PASS = 7.2;            // secondi: giro completo, passaggio del satellite

  /* -------- Shader --------------------------------------------------------- */
  var COMMON =
    'uniform sampler2D T;uniform sampler2D K;uniform vec4 G;uniform vec4 Q;uniform vec4 W;uniform vec3 E;uniform vec3 S;\n' +
    // cielo: quasi nero in alto, un filo di luce calda dove sta il sole
    'vec3 sky(vec3 d){float a=max(dot(normalize(d.xz),normalize(S.xz)),0.);float y=max(d.y,0.);' +
    'vec3 c=mix(vec3(.030,.043,.058),vec3(.0022,.0032,.0048),1.-exp(-y*7.5));' +
    'float g=pow(a,9.)*exp(-y*11.)+.55*pow(a,60.)*exp(-y*20.);' +
    'c+=vec3(.62,.395,.235)*g*.62;c+=vec3(.055,.045,.04)*exp(-y*26.);return c;}\n' +
    // stato di una cella rispetto al passaggio: x = quanto è formata, y = luce della linea
    'vec2 state(vec2 g){float p=dot(g,Q.xy)-Q.z;float a=-p/Q.w;' +
    'float f=a<=0.?0.:1.-exp(-4.6*a)*cos(6.4*a);' +
    'float old=W.x*smoothstep(W.y*.35,W.y,p);' +
    'float l=exp(-p*p*.10)+.30*exp(-max(-p,0.)*.10)*step(p,0.);return vec2(max(f,old),l*W.z);}\n' +
    'vec3 radar(float r){return vec3(.90,.96,1.)*(pow(r,1.5)*.30+.004);}\n' +
    'vec3 fogc(vec3 d){return sky(vec3(d.x,0.,d.z));}\n' +
    'float fog(float z){return 1.-exp(-pow(z/W.w,1.7));}\n' +
    'vec3 film(vec3 c){c=max(c,0.);c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(1./2.2));}\n';

  var SRC = {
    // luce, ombre e occlusione: calcolate una volta sola, su una mappa grande come la scena
    light: ['void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(p*2.-1.,0.,1.);}',
      'uniform sampler2D T;uniform vec3 S;out vec4 o;\n' +
      'float H(ivec2 c,ivec2 n){return any(lessThan(c,ivec2(0)))||any(greaterThanEqual(c,n))?0.:texelFetch(T,c,0).r*9.;}\n' +
      'void main(){ivec2 n=textureSize(T,0),c=ivec2(gl_FragCoord.xy);vec2 p=vec2(c)+.5;float h=H(c,n);' +
      'vec2 d=normalize(vec2(S.x,-S.z));float k=S.y/length(S.xz);float a=0.,b=0.;' +
      'for(int i=1;i<=60;i++){float t=float(i)*.85+.3;float q=H(ivec2(p+d*t),n);a=max(a,q-h-k*t);b=max(b,q-h*.4-k*t);}' +
      'float s=0.,m=0.,w=0.;for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){float g=exp(-float(x*x+y*y)*.16);float q=H(c+ivec2(x,y),n);s+=g*clamp((q-h)*.45,0.,1.);m+=g*step(.01,q);w+=g;}' +
      'o=vec4(1.-smoothstep(0.,.7,a),1.-.8*s/w,m/w,1.-smoothstep(0.,1.1,b));}'],

    // i blocchi: solo le tre facce che si possono vedere
    box: ['in vec3 c;uniform mat4 M;' + COMMON +
      'out vec3 vC;out vec2 vU;out float vK;out vec4 vF;\n' +
      'const vec2 q[6]=vec2[6](vec2(0.,0.),vec2(1.,0.),vec2(1.,1.),vec2(0.,0.),vec2(1.,1.),vec2(0.,1.));\n' +
      'void main(){int f=gl_VertexID/6;vec2 u=q[gl_VertexID%6];float z=c.z;int lod=z>1.5?1:0;ivec2 t=ivec2(c.xy)>>lod;' +
      'vec4 d=texelFetch(T,t,lod);vec4 k=texelFetch(K,ivec2(c.xy),0);vec2 g=c.xy+G.zw;' +
      'float H=d.r*9.,land=step(.5,d.b);vec2 st=state(g+z*.5);float on=st.x;' +
      'float h=mix(.05,H,on)+st.y*(1.-land)*.9;' +
      'bool rt=g.x+.5<E.x;float gap=.035*z;vec3 p;' +
      'if(f==0)p=vec3(u.x,1.,u.y);else if(f==1)p=vec3(u.x,u.y,0.);else p=vec3(rt?1.:0.,u.y,u.x);' +
      'vec3 w=vec3(g.x+mix(gap,z-gap,p.x),p.y*h,-(g.y+mix(gap,z-gap,p.z)));' +
      'gl_Position=M*vec4(w,1.);' +
      // materiale
      'vec3 sun=vec3(1.,.70,.45)*2.9,amb=vec3(.105,.148,.19);' +
      'vec3 al=mix(vec3(.60,.70,.78),vec3(.95,.96,.97),clamp(d.g*1.5,0.,1.));al=mix(al,vec3(.052,.048,.046),land);' +
      'float ao=k.g;vec3 L;' +
      'if(f==0)L=al*(sun*(.17+.10*d.g)*k.r+amb*1.35*ao);' +
      'else if(f==1)L=al*amb*(.30+.62*u.y*ao)+vec3(.010,.022,.030)*(1.-land)*u.y;' +
      'else L=rt?al*amb*(.22+.42*u.y*ao):al*(sun*.60*mix(k.a,k.r,u.y)*(.35+.65*u.y)+amb*(.3+.5*u.y*ao));' +
      'vec3 R=radar(d.g)*(f==0?1.:.35);L=mix(R,L,clamp(on,0.,1.));L+=vec3(.62,.80,.95)*st.y*(f==0?.42:.75);' +
      'vec3 V=w-E;float D=length(V);vF=vec4(fogc(V/D),fog(D));vC=L;vU=u;vK=(1.-land*.75)*clamp(on,0.,1.)*(f==0?.30:.16)*(.35+.65*k.r);}',
      'in vec3 vC;in vec2 vU;in float vK;in vec4 vF;out vec4 o;\n' + COMMON.slice(COMMON.indexOf('vec3 film')) +
      'void main(){vec2 w=fwidth(vU);vec2 e=min(vU,1.-vU)/max(w,1e-4);float l=1.-smoothstep(.2,1.3,min(e.x,e.y));' +
      'vec3 c=vC*(1.+l*vK*2.2*smoothstep(.30,.06,max(w.x,w.y)));c=mix(c,vF.rgb,vF.a);' +
      'float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;o=vec4(film(c)+n/255.,1.);}', ['c']],

    // cielo e acqua, dietro a tutto
    sea: ['uniform vec4 B;uniform vec4 C;out vec3 vD;uniform mat3 N;' +
      'void main(){vec2 p=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;gl_Position=vec4(p,1.,1.);vD=N*vec3(p.x*B.x,(p.y-B.z)*B.y,-1.);}',
      'in vec3 vD;out vec4 o;uniform sampler2D Z;uniform float A;uniform int U;\n' + COMMON +
      'vec4 cell(vec2 g){return all(greaterThanEqual(g,vec2(0.)))&&all(lessThan(g,G.xy))?texelFetch(T,ivec2(g),0):vec4(0.,.075,0.,0.);}\n' +
      'void main(){vec3 d=normalize(vD);vec3 c;float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453);' +
      'if(d.y>-.0004){c=sky(d);}else{float D=-E.y/d.y;vec3 p=E+d*D;vec2 g=vec2(p.x,-p.z);vec2 i=g-G.zw;vec4 t=cell(i);vec2 st=state(g);float on=clamp(st.x,0.,1.);' +
      // radar grezzo
      'vec2 f=fract(i),w=fwidth(i);vec2 e=smoothstep(vec2(.02),vec2(.02)+w*1.2,f)*smoothstep(vec2(.02),vec2(.02)+w*1.2,1.-f);float gr=mix(e.x*e.y,1.,smoothstep(.12,.5,max(w.x,w.y)));' +
      'float sp=fract(sin(dot(floor(i),vec2(41.3,289.1)))*9187.3);vec3 R=radar(t.g*(.72+.56*sp))*mix(.45,1.,gr);' +
      // acqua: riflette il cielo e i blocchi vicini
      'vec3 a=texture(Z,g*.021+vec2(A*.006,A*.004)).xyz*2.-1.,b=texture(Z,g*.083-vec2(A*.011,-A*.007)).xyz*2.-1.;' +
      'vec3 m=normalize(vec3((a.x+b.x*.7)*.055,1.,(a.y+b.y*.7)*.055));vec3 r=reflect(d,m);r.y=abs(r.y)+.002;' +
      'float F=.03+.97*pow(1.-max(dot(m,-d),0.),5.);vec3 y=sky(r);' +
      'float ih=t.a>.5?0.:1.;vec4 k=texture(K,i/G.xy);' +
      'if(U>0&&D<150.){float s=.55;for(int j=0;j<7;j++){vec3 q=p+r*s;vec4 z=cell(vec2(q.x,-q.z)-G.zw);if(z.r*9.*on>q.y&&z.r>0.){float lf=smoothstep(-6.,10.,q.x-E.x);y=mix(vec3(.030,.046,.058),vec3(.34,.225,.145)*lf+vec3(.03,.045,.056),.55*texture(K,(vec2(q.x,-q.z)-G.zw)/G.xy).a)*(1.-z.b*.8);break;}s*=1.62;}}' +
      'vec3 deep=vec3(.0035,.0065,.0095)+vec3(.012,.032,.042)*k.b*k.b;' +
      'vec3 q=mix(deep,y,F*.92)+vec3(1.,.66,.40)*pow(max(dot(r,S),0.),380.)*2.2;' +
      'c=mix(R,q,on);c+=vec3(.62,.80,.95)*st.y*.34;c=mix(c,fogc(d),fog(D));}' +
      'o=vec4(film(c)+(n-.5)/255.,1.);}'],

    // rotte e nave
    line: [FF.LINE.head + 'uniform vec4 X;out float vZ;void main(){vec4 A=M*vec4(a,1.),B=M*vec4(b,1.);float w=clamp(s.z*D*X.x/max(gl_VertexID<2?A.w:B.w,.1),X.y*D,X.z*D);quad(A,B,w,.0009);vZ=gl_VertexID<2?A.w:B.w;}',
      FF.LINE.frag + 'in float vZ;uniform vec4 Y;uniform vec4 C;uniform float D;out vec4 o;' +
      'void main(){float e=edge()*C.a;if(vT>.5){float d=fract(vL/5.2);e*=smoothstep(0.,.06,d)*(1.-smoothstep(.52,.58,d))*Y.y;}' +
      'float p=Y.x-vL;e*=clamp(p*2.,0.,1.);if(vT<.5)e*=Y.z;vec3 c=C.rgb*(1.+1.6*exp(-max(p,0.)*.12)*Y.w);' +
      'e*=exp(-pow(vZ/360.,2.4));if(e<.004)discard;o=vec4(c*e,e);}', FF.LINE.attrs],

    // il satellite: parallelepipedi
    sat: ['in vec3 c;in vec3 h;in vec4 k;uniform mat4 M;uniform mat4 O;uniform vec3 E;uniform vec3 S;out vec3 vC;out vec2 vU;out float vG;' +
      'const vec3 P[36]=vec3[36](vec3(-1,-1,1),vec3(1,-1,1),vec3(1,1,1),vec3(-1,-1,1),vec3(1,1,1),vec3(-1,1,1),vec3(1,-1,-1),vec3(-1,-1,-1),vec3(-1,1,-1),vec3(1,-1,-1),vec3(-1,1,-1),vec3(1,1,-1),vec3(1,-1,1),vec3(1,-1,-1),vec3(1,1,-1),vec3(1,-1,1),vec3(1,1,-1),vec3(1,1,1),vec3(-1,-1,-1),vec3(-1,-1,1),vec3(-1,1,1),vec3(-1,-1,-1),vec3(-1,1,1),vec3(-1,1,-1),vec3(-1,1,1),vec3(1,1,1),vec3(1,1,-1),vec3(-1,1,1),vec3(1,1,-1),vec3(-1,1,-1),vec3(-1,-1,-1),vec3(1,-1,-1),vec3(1,-1,1),vec3(-1,-1,-1),vec3(1,-1,1),vec3(-1,-1,1));' +
      'const vec3 J[6]=vec3[6](vec3(0,0,1),vec3(0,0,-1),vec3(1,0,0),vec3(-1,0,0),vec3(0,1,0),vec3(0,-1,0));' +
      'void main(){int f=gl_VertexID/6;vec3 p=P[gl_VertexID],w=(O*vec4(c+p*h,1.)).xyz,n=normalize(mat3(O)*J[f]);gl_Position=M*vec4(w,1.);' +
      'vec3 e=normalize(E-w);float l=max(dot(n,S),0.);vec3 r=reflect(-e,n);float s=pow(max(dot(r,S),0.),24.);' +
      'float up=n.y*.5+.5;vec3 a=mix(vec3(.10,.13,.155),vec3(.030,.040,.052),up);' +
      'vC=k.rgb*(vec3(1.,.72,.48)*3.4*l+a*1.5)+vec3(1.,.75,.5)*s*k.a+vec3(.06,.08,.1)*pow(1.-abs(dot(n,e)),3.);' +
      'vU=f<2?p.xy:f<4?p.zy:p.xz;vG=k.a;}',
      'in vec3 vC;in vec2 vU;in float vG;out vec4 o;\n' + COMMON.slice(COMMON.indexOf('vec3 film')) + 'void main(){o=vec4(film(vC),1.);}', ['c','h','k']],

    // il fascio radar: un velo di luce fra il satellite e la linea a terra
    beam: ['uniform mat4 M;uniform vec3 V[3];out vec2 vU;out vec3 vP;void main(){int i=gl_VertexID;vU=vec2(i==0?0.:1.,i==2?1.:0.);vP=V[i];gl_Position=M*vec4(V[i],1.);}',
      'in vec2 vU;in vec3 vP;uniform vec3 V[3];uniform float A;uniform float I;out vec4 o;void main(){float r=vU.x,y=vU.y/max(r,1e-3);' +
      // gli impulsi sono archi alla stessa distanza dal satellite, e scendono verso terra
      'float d=distance(vP,V[0]);float p=.45+.55*smoothstep(.55,1.,sin(d*1.15-A*13.)*.5+.5);float e=smoothstep(0.,.10,r)*mix(.30,1.,r*r)*exp(-d*.012);float s=smoothstep(0.,.08,y)*smoothstep(0.,.6,1.-y);' +
      'o=vec4(vec3(.62,.80,.95)*e*p*s*I*.13,0.);}']
  };

  /* -------- Dati → GPU ----------------------------------------------------- */
  var D, nx, nz, prog, tex = {}, vBox, vSat, nSat, vLine, cells, nCells = 0, bCell, len = {}, hull = [];
  function bytes(s){ var b = atob(s), n = b.length, a = new Uint8Array(n); for(var i = 0; i < n; i++) a[i] = b.charCodeAt(i); return a; }

  function texture(w, h, data, mip, wrap){
    var t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
    var lin = mip === 'soft';
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip === 'wave' ? gl.LINEAR_MIPMAP_LINEAR : lin ? gl.LINEAR : gl.NEAREST_MIPMAP_NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, mip === 'wave' || lin ? gl.LINEAR : gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if(data && !lin) gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }

  function build(){
    D = FF.ice; nx = D.nx; nz = D.nz;
    var h = bytes(D.h), r = bytes(D.r), n = nx * nz, a = new Uint8Array(n * 4), i;
    cells = h;
    for(i = 0; i < n; i++){
      var q = h[i] & 127;
      a[i * 4] = q ? Math.max(9, Math.round((q - 1) / 30 * 255)) : 0;
      a[i * 4 + 1] = Math.round(r[i] / 31 * 255);
      a[i * 4 + 2] = h[i] & 128 ? 255 : 0;
      a[i * 4 + 3] = q ? 255 : 0;
    }
    tex.T = texture(nx, nz, a, true);
    // increspature dell'acqua: una mattonella di rumore, una volta sola
    var N = 128, f = new Float32Array(N * N), w = new Uint8Array(N * N * 4), s = 9, k, x, y;
    function rnd(){ return (s = (s * 16807) % 2147483647) / 2147483647; }
    for(k = 0; k < 26; k++){
      var kx = Math.round((rnd() - .5) * 16), ky = Math.round((rnd() - .5) * 22), ph = rnd() * 6.283, am = 1 / (1 + Math.sqrt(kx * kx + ky * ky) * .35);
      for(y = 0; y < N; y++) for(x = 0; x < N; x++) f[y * N + x] += am * Math.sin((kx * x + ky * y) / N * 6.2832 + ph);
    }
    for(y = 0; y < N; y++) for(x = 0; x < N; x++){
      i = (y * N + x) * 4;
      w[i] = FF.clamp(128 + 60 * (f[y * N + (x + 1) % N] - f[y * N + x]), 0, 255);
      w[i + 1] = FF.clamp(128 + 60 * (f[((y + 1) % N) * N + x] - f[y * N + x]), 0, 255); w[i + 2] = 128; w[i + 3] = 255;
    }
    tex.Z = texture(N, N, w, 'wave', true);
    // mappa di luce
    tex.K = texture(nx, nz, null, 'soft');
    var fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex.K, 0);
    gl.viewport(0, 0, nx, nz); gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    gl.useProgram(prog.light.p); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.T);
    gl.uniform1i(prog.light.u.T, 0); gl.uniform3fv(prog.light.u.S, SUN);
    gl.bindVertexArray(gl.createVertexArray()); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb);

    vBox = gl.createVertexArray(); gl.bindVertexArray(vBox);
    bCell = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, bCell);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.SHORT, false, 8, 0); gl.vertexAttribDivisor(0, 1);

    // il CubeSAR 2U, in centimetri: 22,7 × 10 × 10, antenna radar aperta sotto
    var m = [], al = [.62,.63,.65,.5], dk = [.030,.032,.038,.9], gd = [.42,.29,.12,.6];
    function box(x, y, z, a, b, c, k){ m.push(x, y, z, a / 2, b / 2, c / 2, k[0], k[1], k[2], k[3]); }
    box(0, 0, 0, 21.6, 9.4, 9.4, dk);
    box(-11.2, 0, 0, .5, 10, 10, al); box(11.2, 0, 0, .5, 10, 10, al);
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(e){ box(0, e[0] * 4.7, e[1] * 4.7, 22.1, .8, .8, al); });
    for(i = 0; i < 4; i++){ box(-8.2 + i * 5.45, 0, 4.78, 5, 7.8, .1, [.035,.05,.10,1]); }
    box(-7.5, 5.1, 0, 3.6, .5, 3.6, al); box(7.9, 5.1, 0, 3.6, .5, 3.6, al);
    box(0, -5.2, 10, 22, .18, 9.8, dk);
    for(i = 0; i < 7; i++) for(k = 0; k < 3; k++) box(-9 + i * 3, -5.33, 6.9 + k * 3, 1.5, .06, 1.7, gd);
    box(-14.2, -3, 1.2, 5.6, .7, .7, dk);
    nSat = m.length / 10;
    for(i = 0; i < m.length; i += 10) for(k = 0; k < 8; k++) hull.push(m[i] + (k & 1 ? 1 : -1) * m[i + 3], m[i + 1] + (k & 2 ? 1 : -1) * m[i + 4], m[i + 2] + (k & 4 ? 1 : -1) * m[i + 5]);
    vSat = gl.createVertexArray(); gl.bindVertexArray(vSat); FF.buffer(gl, new Float32Array(m));
    [[0,3,0],[1,3,12],[2,4,24]].forEach(function(d){ gl.enableVertexAttribArray(d[0]); gl.vertexAttribPointer(d[0], d[1], gl.FLOAT, false, 40, d[2]); gl.vertexAttribDivisor(d[0], 1); });

    var L = [];
    // quota dei blocchi: la rotta corta scavalca il ghiaccio, e lo fa con una
    // curva morbida invece di salire e scendere a ogni blocco
    function top(x, z){
      var a = Math.floor(x - D.x0), b = Math.floor(z - D.z0), q = a < 0 || b < 0 || a >= nx || b >= nz ? 0 : cells[b * nx + a] & 127;
      return q ? (q - 1) / 30 * 9 : 0;
    }
    function route(p, tone, w, key){
      var pts = [[p[0][0], p[0][1], 0]], d = 0, j, q;
      for(j = 1; j < p.length; j++){
        var A = p[j - 1], B = p[j], l = Math.hypot(B[0] - A[0], B[1] - A[1]), c = Math.max(1, Math.ceil(l / (tone ? 1.2 : 6)));
        for(q = 1; q <= c; q++) pts.push([FF.mix(A[0], B[0], q / c), FF.mix(A[1], B[1], q / c), d + l * q / c]);
        d += l;
      }
      var y = pts.map(function(u){ return tone ? Math.max(top(u[0], u[1]), top(u[0] + .8, u[1]), top(u[0] - .8, u[1])) : 0; });
      function pass(r, f){ y = y.map(function(_, i){ var a = y.slice(Math.max(0, i - r), i + r + 1); return f(a); }); }
      if(tone){
        pass(4, function(a){ return Math.max.apply(0, a); });
        for(q = 0; q < 2; q++) pass(5, function(a){ return a.reduce(function(m, v){ return m + v; }, 0) / a.length; });
      }
      for(j = 1; j < pts.length; j++) L.push(pts[j-1][0], y[j-1] + .3, -pts[j-1][1], pts[j][0], y[j] + .3, -pts[j][1], pts[j-1][2], pts[j][2], w, tone, 0);
      len[key] = d;
    }
    route(D.corta, 1, .55, 'corta'); route(D.egida, 0, .85, 'egida');
    vLine = FF.lineVao(gl, L);
    gl.bindVertexArray(null);
  }

  // Quali blocchi servono: solo quelli dentro il cono di vista, dal più vicino
  // al più lontano. Lontano si uniscono a quattro a quattro.
  function cull(){
    var o = [], z, x, i, FAR = v('far', 170);
    for(z = 0; z < nz; z++){
      var gz = z + D.z0, d = gz - cam.z + 3; if(d < 0) continue;
      var half = d * cam.tx * 1.12 + 14, mid = cam.x + d * cam.yaw, big = gz >= FAR;
      if(big && (z & 1)) continue;
      var a = Math.max(0, Math.floor(mid - half - D.x0)), b = Math.min(nx - 1, Math.ceil(mid + half - D.x0));
      if(big) a &= ~1;
      for(x = a; x <= b; x += big ? 2 : 1){
        i = z * nx + x;
        if(big ? (cells[i] || cells[i + 1] || cells[i + nx] || cells[i + nx + 1]) : cells[i]) o.push(x, z, big ? 2 : 1, 0);
      }
    }
    nCells = o.length / 4;
    gl.bindBuffer(gl.ARRAY_BUFFER, bCell); gl.bufferData(gl.ARRAY_BUFFER, new Int16Array(o), gl.STATIC_DRAW);
  }

  /* -------- Camera --------------------------------------------------------- */
  var cam = { x:0, y:0, z:0, yaw:0, tx:1, ty:1, hy:0 }, W = 1, H = 1, dpr = 1, px = 0, py = 0, mx = 0, my = 0, sc = 0;
  // L'inquadratura si adatta al testo dell'hero: l'orizzonte sta sempre sotto i
  // pulsanti, e il satellite vola nello spazio libero fra la barra e il titolo.
  // Non passa mai dietro le parole: se lo spazio non basta, resta solo il fascio.
  var hero = host.closest && host.closest('.hero'), title = hero && hero.querySelector('h1'), btns = hero && hero.querySelector('.btns');
  var SO = v('so', 92), gap = [80, 150];
  function edge(el, side){ // dove sta nella scena: offsetTop non risente dell'animazione d'ingresso
    for(var y = side === 'bottom' ? el.offsetHeight : 0; el && el !== hero; el = el.offsetParent) y += el.offsetTop;
    return y - host.offsetTop;
  }
  function frameSat(){ // lo spazio libero, in pixel: dal bordo della barra alla cima delle lettere
    var n = document.getElementById('nav'), a = (n ? n.offsetHeight : 72) - 4, b = a + 90;
    if(title) b = edge(title, 'top') + parseFloat(getComputedStyle(title).fontSize) * .1 - 8;
    if(b - a > 112){ var m = (a + b) / 2; a = m - 56; b = m + 56; }
    gap = [a, b];
  }
  // Mette il satellite nello spazio libero: ne proietta gli spigoli, poi regola
  // grandezza e quota finché l'ingombro sullo schermo coincide con lo spazio.
  function fit(s, p, R){
    var w = s.M[3] * p[0] + s.M[7] * p[1] + s.M[11] * p[2] + s.M[15], f = H / 2 / cam.ty, k = .3, O, a, b;
    function place(){
      O = FF.mul(FF.mul(FF.move(p[0], p[1], p[2]), R), [k,0,0,0, 0,k,0,0, 0,0,k,0, 0,0,0,1]);
      var M = FF.mul(s.M, O), i, y; a = 1e9; b = -1e9;
      for(i = 0; i < hull.length; i += 3){
        y = (1 - (M[1] * hull[i] + M[5] * hull[i+1] + M[9] * hull[i+2] + M[13]) / (M[3] * hull[i] + M[7] * hull[i+1] + M[11] * hull[i+2] + M[15])) * H / 2;
        if(y < a) a = y; if(y > b) b = y;
      }
    }
    function centre(){ p[1] += ((a + b) - (gap[0] + gap[1])) / 2 * w / f; }
    place(); centre(); place(); k *= (gap[1] - gap[0]) / (b - a); place(); centre(); place();
    return { O:O, k:k };
  }
  function frameCam(){
    var a = W / H, port = a < .85;
    var fov = v('fov', port ? 50 : a < 1.3 ? 42 : 36) * Math.PI / 180;
    cam.fov = fov; cam.ty = Math.tan(fov / 2); cam.tx = cam.ty * a;
    cam.x = v('cx', port ? -9 : -7); cam.y = v('cy', port ? 10.5 : 9.5); cam.z = v('cz', -2);
    cam.yaw = v('yaw', port ? -.02 : .075); cam.pitch = v('pitch', .0);
    var hz = H * .58; if(btns) hz = Math.min(H * .76, Math.max(hz, edge(btns, 'bottom') + H * .055));
    cam.hy = v('hy', 1 - 2 * hz / H);
    frameSat();
  }
  function resize(w, h, d){
    W = w; H = h; dpr = d;
    cv.width = Math.round(w * d); cv.height = Math.round(h * d);
    var k = cam.tx + '/' + cam.x; frameCam();
    if(k !== cam.tx + '/' + cam.x || !nCells) cull();
  }

  function common(p, s){
    var u = p.u;
    gl.useProgram(p.p);
    if(u.M) gl.uniformMatrix4fv(u.M, false, s.M);
    if(u.T){ gl.uniform1i(u.T, 0); } if(u.K) gl.uniform1i(u.K, 1); if(u.Z) gl.uniform1i(u.Z, 2);
    if(u.G) gl.uniform4f(u.G, nx, nz, D.x0, D.z0);
    if(u.Q) gl.uniform4f(u.Q, s.dir[0], s.dir[1], s.pos, 13);
    if(u.W) gl.uniform4f(u.W, s.old, 46, s.line, v('fog', 185));
    if(u.E) gl.uniform3fv(u.E, s.eye); if(u.S) gl.uniform3fv(u.S, SUN); if(u.A) gl.uniform1f(u.A, s.t);
  }

  var stage = -1;
  function tell(n){ // dice alla pagina a che punto è: radar, ghiaccio, rotta
    if(n === stage) return; stage = n; (host.closest('.hero') || host).setAttribute('data-stage', n);
  }

  function frame(t, dt){
    var still = FF.still() && FF.time === null;
    if(still) t = v('still', 11.5);
    var s = { t:t };
    // il puntatore sposta la camera di poco, con inerzia
    var e = 1 - Math.exp(-(dt || .016) * 3.2);
    px += (mx - px) * e; py += (my - py) * e;
    var lift = sc * 7;
    s.eye = [cam.x + px * 2.6 + Math.sin(t * .11) * .7, cam.y + py * -.9 + lift + Math.sin(t * .17) * .16, -(cam.z + t * 0)];
    var yaw = cam.yaw - px * .012, dirv = [yaw, -cam.pitch - sc * .06, -1];
    var V = FF.look(s.eye, [s.eye[0] + dirv[0], s.eye[1] + dirv[1], s.eye[2] + dirv[2]]);
    s.M = FF.mul(FF.persp(cam.fov, W / H, .6, 900, cam.hy), V);

    // il passaggio: la linea va da sinistra a destra, un po' in diagonale
    var n = Math.floor(t / LOOP), k = t - n * LOOP, ang = v('ang', .20);
    s.dir = [Math.cos(ang), Math.sin(ang)];
    var span = v('span', 150), u = k / PASS;
    s.pos = -span + u * (2 * span + 40); s.old = n > 0 ? 1 : 0;
    if(u > 1.02){ s.pos = 1e4; s.old = 1; }
    s.line = u < 1 ? 1 : 0;
    var draw = FF.inout((k - 5.1) / 4.2), gone = n > 0 ? FF.ss(1.5, 2.3, k) : 1;
    tell(u < .42 ? 0 : k < 5.6 ? 1 : 2);

    gl.viewport(0, 0, cv.width, cv.height);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.T);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.K);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.Z);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.depthMask(true); gl.disable(gl.BLEND);
    gl.clear(gl.DEPTH_BUFFER_BIT);

    // satellite
    var so = SO, sp = [s.dir[0] * s.pos - s.dir[1] * so, 20, -(s.dir[1] * s.pos + s.dir[0] * so)];
    var flying = u < 1, sk = 0;
    if(flying){
      var F = fit(s, sp, FF.mul(FF.rot(1, ang + .16 + Math.sin(t * .5) * .05), FF.rot(0, v('roll', -.42) + Math.sin(t * .37) * .05)));
      sk = F.k;
    }
    if(flying && gap[1] - gap[0] > 24){
      common(prog.sat, s);
      gl.uniformMatrix4fv(prog.sat.u.O, false, F.O);
      gl.bindVertexArray(vSat); gl.drawArraysInstanced(gl.TRIANGLES, 0, 36, nSat);
    }

    common(prog.box, s); gl.bindVertexArray(vBox); gl.drawArraysInstanced(gl.TRIANGLES, 0, 18, nCells);

    common(prog.sea, s);
    gl.uniform4f(prog.sea.u.B, cam.tx, cam.ty, cam.hy, 0);
    gl.uniformMatrix3fv(prog.sea.u.N, false, [V[0],V[4],V[8], V[1],V[5],V[9], V[2],V[6],V[10]]);
    gl.uniform1i(prog.sea.u.U, scene.q > .7 ? 1 : 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
    if(flying){
      common(prog.beam, s);
      var a = 6, b = 215, g = function(q){ return [s.dir[0] * s.pos - s.dir[1] * q, 0, -(s.dir[1] * s.pos + s.dir[0] * q)]; };
      gl.uniform3fv(prog.beam.u.V, [].concat([sp[0], sp[1] - 7 * sk, sp[2]], g(a), g(b)));
      gl.uniform1f(prog.beam.u.I, FF.ss(0, .06, u) * FF.ss(1, .9, u));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    var lp = prog.line; common(lp, s);
    gl.uniform2f(lp.u.R, cv.width / 2, cv.height / 2); gl.uniform1f(lp.u.D, dpr);
    gl.uniform4f(lp.u.X, H / 2 / cam.ty, 1.6, 5.2, 0);
    gl.bindVertexArray(vLine.vao);
    var fade = n > 0 && k < 5 ? 1 - gone : 1, dr = n > 0 && k < 5 ? 1 : draw;
    gl.uniform4f(lp.u.Y, dr * len.egida, 1, 1, dr < 1 ? 1 : 0);
    gl.uniform4f(lp.u.C, 1, .985, .95, fade);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, vLine.n);
    gl.depthMask(true);
    return !still;
  }

  /* -------- Avvio ---------------------------------------------------------- */
  // il dispositivo non ce la fa: la scena sfuma nell'immagine ferma e smette di lavorare
  var tired = false;
  function rest(){ poster(function(){ tired = true; scene.ready = false; host.classList.remove('is-live'); tell(2); }); }
  var scene = FF.scene(host, { resize:resize, frame:function(t, dt){ return frame(t, dt); }, rest:rest, maxDpr:1.75, maxPx:2.9e6 });
  FF.iceScene = scene;
  function boot(){
    FF.programs(gl, SRC, function(p){
      prog = p; build(); frameCam();
      scene.start();
      requestAnimationFrame(function(){ requestAnimationFrame(function(){ host.classList.add('is-live'); }); });
    }, function(){ poster(); });
  }
  // il testo cambia altezza (lingua, carattere arrivato dopo): si ricalcola l'inquadratura
  function again(){ if(scene.ready && scene.size()) scene.wake(); }
  addEventListener('lingua', again);
  if(document.fonts && document.fonts.ready) document.fonts.ready.then(again);
  if(FF.ice) boot(); else addEventListener('ice-data', boot);

  if(window.matchMedia && matchMedia('(hover:hover) and (pointer:fine)').matches) addEventListener('pointermove', function(e){
    if(!scene.on) return;
    mx = e.clientX / window.innerWidth * 2 - 1; my = e.clientY / window.innerHeight * 2 - 1;
  }, { passive:true });
  addEventListener('scroll', function(){ if(scene.on) sc = FF.clamp(window.scrollY / (H || 1)); }, { passive:true });
  // i telefoni a volte si riprendono la scheda grafica quando la pagina è in
  // secondo piano: intanto si vede l'immagine ferma, poi la scena riparte
  cv.addEventListener('webglcontextlost', function(e){ e.preventDefault(); scene.ready = false; host.classList.remove('is-live'); poster(); });
  cv.addEventListener('webglcontextrestored', function(){ if(FF.ice && !tired) boot(); });
})(window.FF);
