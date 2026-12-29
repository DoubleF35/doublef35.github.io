/* 3D del sito: WebGL2 scritto a mano, nessuna libreria.
   Due scene, un motore solo:
   - #ice   il campo di box della hero: una scena Sentinel-1 vera e la rotta vera di IceRoute
   - #sat   il CubeSAR che si smonta con lo scroll
   Si disegna solo quando il canvas e' sullo schermo, e la risoluzione scende
   da sola se il dispositivo non tiene i 60 fotogrammi. */
(function(){
'use strict';
var calm = matchMedia('(prefers-reduced-motion: reduce)');
var small = Math.min(innerWidth, innerHeight) < 760;

/* ---------- matematica ---------- */
function clamp(x,a,b){ return x<a?a:x>b?b:x; }
function mix(a,b,t){ return a+(b-a)*t; }
function ss(a,b,x){ x=clamp((x-a)/(b-a),0,1); return x*x*(3-2*x); }
function sub(a,b){ return [a[0]-b[0],a[1]-b[1],a[2]-b[2]]; }
function norm(v){ var l=Math.hypot(v[0],v[1],v[2])||1; return [v[0]/l,v[1]/l,v[2]/l]; }
function cross(a,b){ return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]; }
function dot(a,b){ return a[0]*b[0]+a[1]*b[1]+a[2]*b[2]; }
function mul(a,b){
  var o=new Float32Array(16),i,j;
  for(i=0;i<4;i++) for(j=0;j<4;j++)
    o[i*4+j]=a[j]*b[i*4]+a[4+j]*b[i*4+1]+a[8+j]*b[i*4+2]+a[12+j]*b[i*4+3];
  return o;
}
/* sx, sy spostano l'inquadratura senza girare la camera: servono a lasciare posto al testo */
function persp(fov,asp,n,f,sx,sy){
  var t=1/Math.tan(fov/2);
  return new Float32Array([t/asp,0,0,0, 0,t,0,0, -sx,-sy,(f+n)/(n-f),-1, 0,0,2*f*n/(n-f),0]);
}
function look(e,c){
  var z=norm(sub(e,c)),x=norm(cross([0,1,0],z)),y=cross(z,x);
  return new Float32Array([x[0],y[0],z[0],0, x[1],y[1],z[1],0, x[2],y[2],z[2],0, -dot(x,e),-dot(y,e),-dot(z,e),1]);
}
function trs(x,y,z,s){ return new Float32Array([s,0,0,0, 0,s,0,0, 0,0,s,0, x,y,z,1]); }
function rotY(a){ var c=Math.cos(a),s=Math.sin(a); return new Float32Array([c,0,-s,0, 0,1,0,0, s,0,c,0, 0,0,0,1]); }
function rotX(a){ var c=Math.cos(a),s=Math.sin(a); return new Float32Array([1,0,0,0, 0,c,s,0, 0,-s,c,0, 0,0,0,1]); }

/* ---------- shader ---------- */
var FIELD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 p;
layout(location=1) in float f;
layout(location=2) in vec4 c;          // x, z, dato, posizione lungo la rotta
uniform mat4 vp; uniform vec3 eye; uniform vec4 grid; // w, h, passo, distanza della nebbia
uniform float uMap,uBeam,uFlat,uIn,uRoute,uTime; uniform vec4 uPtr;
out vec3 col;
float hash(vec2 q){ return fract(sin(dot(q,vec2(12.9898,78.233)))*43758.5453); }
void main(){
  int d=int(c.z+.5); int k=d&3; float sar=float(d>>2)/63.;
  vec2 q=c.xy+grid.z*.5-grid.xy*.5; float r=hash(c.xy);
  float t=dot(q,vec2(.72,.694))/262.+.5;
  float edge=uMap*1.16-.06-t;
  float m=smoothstep(-.012,.02,edge+(r-.5)*.03);
  float flash=exp(-edge*edge*2200.)*step(.002,uMap)*step(uMap,.998);
  float beam=exp(-(t-uBeam)*(t-uBeam)*2600.)*(1.-uFlat);

  float hr=.7+sar*sar*11.+sar*1.6;
  float hm=k==1?.7+sar*.5:(k==2?3.2+sar*1.6:5.6+sar*3.4);
  float h=mix(hr,hm,m)+flash*7.+beam*(1.2+sar*3.);
  vec3 cr=vec3(.90,.95,1.)*(pow(sar,1.9)*1.05+.022+sar*.05);
  vec3 cm=k==1?vec3(.028,.082,.155)*(1.+sar*.7):(k==2?vec3(.30,.52,.68):vec3(.80,.86,.90)*(.78+.3*sar));
  vec3 a=mix(cr,cm,m);
  a+=beam*vec3(.42,.5,.56)*(.35+sar)+flash*vec3(.55,.68,.78);

  float w=.9;
  float dq=length(q-uPtr.xy); float bump=exp(-dq*dq/(uPtr.w))*uPtr.z;
  h+=bump*8.*(1.-uFlat); a*=1.+bump*.7;

  // dove passa la nave il ghiaccio si apre e la rotta si accende
  float on=0.,side=0.;
  if(c.w>.5){ float s=floor(c.w*.5)/127.; float near=mod(c.w,2.); float o=smoothstep(0.,.015,uRoute*1.02-s);
    on=o*near; side=o*(1.-near); }
  h=mix(h,.5,side); a=mix(a,a*.18,side);

  // il pacchetto: del campo resta solo la mappa, in punti
  float z=smoothstep(0.,1.,uFlat*1.6-r*.6);
  w=mix(w,.36,z*(1.-on)); h=mix(h,.35,z);
  a=mix(a,k==1?vec3(.06,.17,.30):(k==2?vec3(.40,.66,.84):vec3(.86,.93,.98)),z);

  h=mix(h,2.6+sin(uTime*2.2-c.w*.09)*.5+flash,on); w=mix(w,1.,on);

  float e=smoothstep(0.,1.,uIn*2.1-length(q)/150.-r*.12); h*=e;
  vec3 wp=vec3(q.x+p.x*w*grid.z,p.y*h,q.y+p.z*w*grid.z);
  float lit=f<.5?1.:(f<1.5?.50:(f<2.5?.30:.62));
  float ao=f<.5?1.:mix(.32,1.,p.y);
  vec3 base=a*lit*ao;
  base=mix(base,vec3(1.,.215,.62)*(f<.5?1.:.62),on);
  float fog=clamp(1.-(distance(wp,eye)-grid.w)/210.,0.,1.);
  col=pow(base*e,vec3(.80))*fog;
  gl_Position=vp*vec4(wp,1.);
}`;
var FLAT_FS = `#version 300 es
precision mediump float; in vec3 col; out vec4 o; void main(){ o=vec4(col,1.); }`;

var SOLID_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 p; layout(location=1) in vec3 n;
layout(location=2) in vec3 ce; layout(location=3) in vec3 sz; layout(location=4) in vec4 cm; layout(location=5) in float s;
uniform mat4 vp,model; uniform float uS;
out vec3 wn,wp,lp,co; flat out vec3 si,fn; flat out float mt;
void main(){
  float k=s<=uS?1.:0.;
  vec4 w=model*vec4(ce+p*sz*k,1.); wp=w.xyz; wn=mat3(model)*n; fn=n; lp=p*sz; si=sz; co=cm.rgb; mt=cm.a;
  gl_Position=vp*w;
}`;
/* materiali: 0 opaco, 1 metallo, 2 cella solare, 3 luce propria, 4 oro */
var SOLID_FS = `#version 300 es
precision highp float;
in vec3 wn,wp,lp,co; flat in vec3 si,fn; flat in float mt; uniform vec3 eye,ctr; uniform vec2 uFog; uniform float uKey; out vec4 o;
float strip(float y,float a,float b,float s){ return smoothstep(a-s,a+s,y)*(1.-smoothstep(b-s,b+s,y)); }
vec3 env(vec3 r){ // uno studio con tre pannelli di luce
  float v=strip(r.y,-.06,.24,.10)*(.55+.45*r.x)+strip(r.y,.62,.96,.14)*.95+strip(r.y,-.72,-.40,.12)*.32;
  return vec3(.93,.97,1.)*v+vec3(.07,.08,.095);
}
void main(){
  if(mt>2.5&&mt<3.5){ o=vec4(co,1.); return; }
  vec3 N=normalize(wn),V=normalize(eye-wp),R=normalize(reflect(-V,N)+(wp-ctr)*uKey);
  float key=max(dot(N,normalize(vec3(.45,.85,.55))),0.),fill=max(dot(N,normalize(vec3(-.8,.15,.4))),0.);
  float fr=pow(1.-max(dot(N,V),0.),4.);
  vec3 c;
  // spigoli: una faccia piatta senza smusso sembra finta
  vec3 d=si*.5-abs(lp); vec3 a=abs(fn); float e=min(min(a.x>.5?1e3:d.x,a.y>.5?1e3:d.y),a.z>.5?1e3:d.z);
  float aa=fwidth(e)+1e-4; float bev=1.-smoothstep(.0,.55+aa,e);
  if(mt<.5) c=co*(.25+1.*key+.35*fill)+env(R)*(.085+.4*fr);
  else if(mt<1.5) c=co*(.12+.42*key+.12*fill)+env(R)*co*(.85+.5*fr);
  else if(mt<2.5){ vec2 g=fn.y*fn.y>.5?lp.xz:(fn.z*fn.z>.5?lp.xy:lp.zy);
    float l=smoothstep(.55,.2,abs(fract(g.x/3.2)-.5)*3.2)*.5+smoothstep(.9,.4,abs(g.y))*.8;
    c=co*(.25+.6*key)+vec3(.35,.42,.5)*l*.14+env(R)*vec3(.35,.45,.62)*(.5+fr); }
  else c=co*(.18+.65*key)+env(R)*co*1.05;
  c+=bev*(env(R)*.4+.05)*(mt<.5?.55:1.);
  c*=clamp(1.-(distance(wp,eye)-uFog.x)/uFog.y,0.,1.);
  o=vec4(pow(c,vec3(.86)),1.);
}`;
var BEAM_VS = `#version 300 es
precision highp float; layout(location=0) in vec2 u; uniform mat4 vp; uniform vec3 A,B,C; out vec2 v;
void main(){ v=u; vec3 g=mix(B,C,u.x); gl_Position=vp*vec4(mix(A,g,u.y),1.); }`;
var BEAM_FS = `#version 300 es
precision mediump float; in vec2 v; uniform vec4 k; out vec4 o;
void main(){ float x=v.x*2.-1.; float a=(1.-x*x)*(1.-.80*v.y)*k.a; o=vec4(k.rgb*a,a); }`;

function prog(gl,v,f){
  var p=gl.createProgram();
  [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]].forEach(function(x){
    var s=gl.createShader(x[0]); gl.shaderSource(s,x[1]); gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p,s);
  });
  gl.linkProgram(p);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  var u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
  for(var i=0;i<n;i++){ var nm=gl.getActiveUniform(p,i).name; u[nm]=gl.getUniformLocation(p,nm); }
  return {p:p,u:u};
}
function buf(gl,data,t){ var b=gl.createBuffer(); t=t||gl.ARRAY_BUFFER; gl.bindBuffer(t,b); gl.bufferData(t,data,gl.STATIC_DRAW); return b; }

/* cubo con le normali, e cilindro lungo x */
function cubeMesh(){
  var v=[],ix=[],F=[[0,1,2],[1,2,0],[2,0,1]],k=0;
  F.forEach(function(a){ [1,-1].forEach(function(s){
    [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(q){
      var p=[0,0,0],n=[0,0,0]; p[a[0]]=s*.5; p[a[1]]=q[0]*.5*s; p[a[2]]=q[1]*.5; n[a[0]]=s; v.push.apply(v,p.concat(n));
    });
    ix.push(k,k+1,k+2,k,k+2,k+3); k+=4;
  }); });
  return {v:new Float32Array(v),i:new Uint16Array(ix)};
}
function cylMesh(N){
  var v=[],ix=[],i,a,b,k=0;
  for(i=0;i<N;i++){ a=i/N*6.28318; b=(i+1)/N*6.28318;
    var ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b);
    v.push(-.5,ca/2,sa/2,0,ca,sa, .5,ca/2,sa/2,0,ca,sa, .5,cb/2,sb/2,0,cb,sb, -.5,cb/2,sb/2,0,cb,sb);
    ix.push(k,k+2,k+1,k,k+3,k+2); k+=4;
    v.push(.5,0,0,1,0,0, .5,ca/2,sa/2,1,0,0, .5,cb/2,sb/2,1,0,0, -.5,0,0,-1,0,0, -.5,cb/2,sb/2,-1,0,0, -.5,ca/2,sa/2,-1,0,0);
    ix.push(k,k+1,k+2,k+3,k+4,k+5); k+=6;
  }
  return {v:new Float32Array(v),i:new Uint16Array(ix)};
}

/* ---------- base comune: canvas, ciclo, risoluzione ---------- */
function Stage(cv,draw){
  var gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance',stencil:false});
  if(!gl) throw new Error('niente WebGL2');
  var S=this; S.gl=gl; S.cv=cv; S.q=1; S.live=false; S.dirty=true; S.t=0;
  S.meshC=cubeMesh(); S.meshY=cylMesh(28);
  var last=0,acc=0,n=0,raf=0,W=0,H=0;
  function size(){
    var r=cv.getBoundingClientRect(); W=r.width; H=r.height;
    var d=Math.min(devicePixelRatio||1,small?1.6:1.5)*S.q, w=Math.max(2,Math.round(W*d)),h=Math.max(2,Math.round(H*d));
    if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; }
    S.w=W; S.h=H; S.dirty=true;
  }
  S.size=size;
  function frame(now){
    raf=0; if(!S.live) return;
    var dt=Math.min((now-last)/1000||.016,.05);
    if(last&&now-last<100){ acc+=now-last; n++;
      if(n===45){ if(acc/n>21&&S.q>.55){ S.q*=.82; size(); } acc=0; n=0; } }
    last=now; S.t+=dt;
    if(draw(S,dt)!==false||S.dirty){ S.dirty=false; }
    raf=requestAnimationFrame(frame);
  }
  S.start=function(){ if(S.live) return; S.live=true; last=0; acc=n=0; size(); raf=requestAnimationFrame(frame); };
  S.stop=function(){ S.live=false; if(raf) cancelAnimationFrame(raf); raf=0; };
  var seen=false;
  function sync(){ seen&&!document.hidden?S.start():S.stop(); }
  new IntersectionObserver(function(e){ seen=e[e.length-1].isIntersecting; sync(); },{rootMargin:'80px'}).observe(cv);
  document.addEventListener('visibilitychange',sync);
  new ResizeObserver(size).observe(cv);
  cv.addEventListener('webglcontextlost',function(e){ e.preventDefault(); S.stop(); cv.parentNode.classList.add('no-gl'); });
  gl.enable(gl.DEPTH_TEST); gl.enable(gl.CULL_FACE); gl.clearColor(0,0,0,1);
  S.solid=prog(gl,SOLID_VS,SOLID_FS);
  /* gruppo di pezzi: [centro, misure, colore, materiale, s, cilindro] */
  S.group=function(list){
    var out=[]; [0,1].forEach(function(cy){
      var L=list.filter(function(b){ return (b.cy?1:0)===cy; }); if(!L.length) return;
      var a=new Float32Array(L.length*11); L.forEach(function(b,i){ a.set(b.c.concat(b.s,b.k,[b.m||0,b.t||0]),i*11); });
      var M=cy?S.meshY:S.meshC,va=gl.createVertexArray(); gl.bindVertexArray(va);
      buf(gl,M.v); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,24,0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,3,gl.FLOAT,false,24,12);
      buf(gl,a); [[2,3,0],[3,3,12],[4,4,24],[5,1,40]].forEach(function(x){
        gl.enableVertexAttribArray(x[0]); gl.vertexAttribPointer(x[0],x[1],gl.FLOAT,false,44,x[2]); gl.vertexAttribDivisor(x[0],1); });
      buf(gl,M.i,gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
      out.push({va:va,n:M.i.length,c:L.length});
    }); return out;
  };
  S.useSolid=function(vp,eye,fog,key,ctr){  gl.useProgram(S.solid.p); gl.uniformMatrix4fv(S.solid.u.vp,false,vp); gl.uniform3fv(S.solid.u.eye,eye); gl.uniform2fv(S.solid.u.uFog,fog); gl.uniform1f(S.solid.u.uKey,key); gl.uniform3fv(S.solid.u.ctr,ctr); };
  S.put=function(g,m,s){ gl.uniformMatrix4fv(S.solid.u.model,false,m); gl.uniform1f(S.solid.u.uS,s===undefined?9:s);
    g.forEach(function(x){ gl.bindVertexArray(x.va); gl.drawElementsInstanced(gl.TRIANGLES,x.n,gl.UNSIGNED_SHORT,0,x.c); }); };
}

/* ---------- il CubeSAR 2U, in millimetri (227 x 100 x 100), dal disegno tecnico ---------- */
var AL=[.74,.76,.78],BK=[.035,.037,.042],GO=[.86,.62,.30],PC=[.03,.045,.04],CE=[.05,.075,.14],GY=[.42,.44,.46];
function b(c,s,k,m,cy,t){ return {c:c,s:s,k:k,m:m||0,cy:cy,t:t}; }
function cubesat(){
  var P={},i,j,r=(function(){ var x=7; return function(){ x=(x*16807)%2147483647; return x/2147483647; }; })();
  P.rails=[]; [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(q){ P.rails.push(b([0,q[0]*45.5,q[1]*45.5],[221,8.5,8.5],AL,1)); });
  function end(s){
    var L=[b([0,43,0],[3,14,100],AL,1),b([0,-43,0],[3,14,100],AL,1),b([0,0,43],[3,72,14],AL,1),b([0,0,-43],[3,72,14],AL,1),b([-s*1.2,0,0],[1.4,74,74],BK,0)];
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(q){ L.push(b([s*1.6,q[0]*43,q[1]*43],[1.6,6,6],[.2,.21,.22],1,1)); });
    return L; }
  P.endA=end(-1); P.endA.push(b([-6,-24,-12],[10,8,8],GO,4,1),b([-34,-24,-12],[46,7,7],BK,0,1));
  P.endB=end(1); P.endB.push(b([6,-36,30],[10,12,10],[.75,.03,.03],0));
  P.sol=[b([0,0,0],[214,82,1.6],PC,0)]; for(i=0;i<4;i++) P.sol.push(b([-79.5+i*53,0,-1.4],[50,76,1],CE,2));
  P.ant=[b([0,48,0],[214,96,1.8],BK,0)]; for(i=0;i<7;i++) for(j=0;j<3;j++) P.ant.push(b([-87+i*29,20+j*29,1.2],[12.5,16.5,.7],GO,4));
  P.cov=[b([0,0,0],[214,82,1.4],[.055,.058,.064],0)];
  P.top=[b([0,0,0],[214,1.8,82],[.30,.31,.33],1),b([-26,1.5,0],[50,1,76],CE,2),b([27,1.5,0],[50,1,76],CE,2),b([-80,4.5,-6],[36,7,36],GY,1),b([80,4.5,6],[36,7,36],GY,1),b([-80,3,24],[15,4,12],GY,1)];
  [[-104,40],[104,40]].forEach(function(q){ P.top.push(b([q[0],8,q[1]],[1.6,11,1.6],AL,1),b([q[0],13,q[1]],[1.6,2,9],AL,1),b([q[0],21,q[1]],[1.6,2,9],AL,1),b([q[0],17,q[1]-4.4],[1.6,9,1.6],AL,1),b([q[0],17,q[1]+4.4],[1.6,9,1.6],AL,1)); });
  P.bot=[b([0,0,0],[214,1.8,82],[.28,.29,.31],1)];
  function board(n,col,big){ var L=[b([0,0,0],[1.6,80,80],PC,0)],i;
    [[1,1],[1,-1],[-1,1],[-1,-1]].forEach(function(q){ L.push(b([0,q[0]*36,q[1]*36],[2.4,5,5],GO,4,1)); });
    big.forEach(function(x){ L.push(b([1.8,x[0],x[1]],[2.2,x[2],x[3]],BK,0)); });
    for(i=0;i<n;i++) L.push(b([1.3,(r()-.5)*66,(r()-.5)*66],[1.3,1.5+r()*3.5,1.5+r()*3.5],r()>.55?col:[.55,.56,.58],r()>.5?1:0));
    return L; }
  P.b1=board(46,GO,[[12,8,12,12],[-14,-10,9,9],[10,-20,6,6]]); P.b1.push(b([2.5,33,14],[3,14,5],GO,4),b([2.5,33,-14],[3,14,5],GO,4));
  P.b2=board(30,[.3,.32,.35],[[0,0,24,24],[24,-16,12,10],[-24,20,10,14]]); P.b2.push(b([3.6,0,0],[2,18,18],[.6,.62,.64],1));
  P.bat=[b([0,0,0],[1.6,80,80],PC,0)]; [-20,0,20].forEach(function(y){ P.bat.push(b([24,y,0],[46,18.4,18.4],[.12,.24,.36],0,1),b([47.6,y,0],[1.4,8,8],AL,1,1)); });
  return P;
}
/* disegna il satellite: x = quanto e' smontato (0-1), h = apertura dell'antenna (0-1) */
function drawSat(S,G,M,x,h){
  var T=function(a,b,c){ return mul(M,trs(a,b,c,1)); };
  S.put(G.rails,M);
  S.put(G.endA,T(-111.8-x*58,0,0)); S.put(G.endB,T(111.8+x*58,0,0));
  S.put(G.sol,T(0,0,-49.4-x*64)); S.put(G.top,T(0,49.6+x*62,0)); S.put(G.bot,T(0,-49.6-x*50,0));
  S.put(G.cov,T(0,0,47.6+x*36)); S.put(G.ant,mul(T(0,-48,50.6+x*70),rotX(h*1.5708)));
  S.put(G.b1,T(-60-x*22,0,0)); S.put(G.b2,T(-10,0,0)); S.put(G.bat,T(30+x*22,0,0));
}
function groups(S){ var P=cubesat(),G={}; for(var k in P) G[k]=S.group(P[k]); return G; }

/* =====================================================================
   1. Il ghiaccio
   ===================================================================== */
function ice(){
  var cv=document.getElementById('ice'),D=window.ICE; if(!cv||!D) return;
  var sec=cv.closest('.story'),caps=[].slice.call(sec.querySelectorAll('.cap')),hero=sec.querySelector('.hero'),bars=[].slice.call(sec.querySelectorAll('.ticks i'));
  var raw=atob(D.d),W=D.w,H=D.h,step=small?2:1,inst=[],i,j;
  /* posizione di ogni cella lungo la rotta: dispari = sulla rotta, pari = sul bordo */
  var L=[0]; for(i=1;i<D.wp.length;i++) L.push(L[i-1]+Math.hypot(D.wp[i][0]-D.wp[i-1][0],D.wp[i][1]-D.wp[i-1][1]));
  var tot=L[L.length-1];
  function along(s){ s=clamp(s,0,1)*tot; for(var i=1;i<L.length-1&&s>L[i];i++); var u=(s-L[i-1])/(L[i]-L[i-1]),a=D.wp[i-1],c=D.wp[i];
    return [mix(a[0],c[0],u)-W/2,mix(a[1],c[1],u)-H/2,Math.atan2(c[1]-a[1],c[0]-a[0])]; }
  function route(x,y){ var best=9,s=0; for(var i=1;i<L.length;i++){ var a=D.wp[i-1],c=D.wp[i],dx=c[0]-a[0],dy=c[1]-a[1],u=clamp(((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy),0,1),d=Math.hypot(x-a[0]-dx*u,y-a[1]-dy*u);
      if(d<best){ best=d; s=(L[i-1]+u*(L[i]-L[i-1]))/tot; } }
    var a1=small?1.15:.95,a2=small?3:2.7; return best<a1?Math.round(s*126)*2+3:best<a2?Math.round(s*126)*2+2:0; }
  for(j=0;j<H;j+=step) for(i=0;i<W;i+=step){ var d=raw.charCodeAt(j*W+i); if(d&3) inst.push(i,j,d,Math.min(255,route(i+step/2,j+step/2))); }
  var N=inst.length/4;

  var S=new Stage(cv,draw),gl=S.gl,F=prog(gl,FIELD_VS,FLAT_FS),B=prog(gl,BEAM_VS,BEAM_FS),G=groups(S);
  /* box senza la faccia di sotto: nessuno la vede */
  var V=[],I=[],k=0; [[[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1],0],[[1,0,1],[1,0,-1],[1,1,-1],[1,1,1],1],[[-1,0,-1],[-1,0,1],[-1,1,1],[-1,1,-1],1],[[-1,0,1],[1,0,1],[1,1,1],[-1,1,1],3],[[1,0,-1],[-1,0,-1],[-1,1,-1],[1,1,-1],2]].forEach(function(f){
    for(var q=0;q<4;q++) V.push(f[q][0]/2,f[q][1],f[q][2]/2,f[4]); I.push(k,k+1,k+2,k,k+2,k+3); k+=4; });
  var va=gl.createVertexArray(); gl.bindVertexArray(va);
  buf(gl,new Float32Array(V)); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1,1,gl.FLOAT,false,16,12);
  buf(gl,new Uint8Array(inst)); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2,4,gl.UNSIGNED_BYTE,false,4,0); gl.vertexAttribDivisor(2,1);
  buf(gl,new Uint16Array(I),gl.ELEMENT_ARRAY_BUFFER); gl.bindVertexArray(null);
  var bv=gl.createVertexArray(); gl.bindVertexArray(bv); buf(gl,new Float32Array([0,0,0,1,1,1])); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0); gl.bindVertexArray(null);

  /* la rotta diretta: bianca dove si passa, rossa dove POLARIS vieta, spenta sulla terra */
  var R=D.direct,ang=Math.atan2(R[R.length-1][1]-R[0][1],R[R.length-1][0]-R[0][0]);
  var line=S.group(R.map(function(p,i){ return {c:[Math.cos(ang)*(p[0]-R[0][0])+Math.sin(ang)*(p[1]-R[0][1]),0,0],s:[1.25,p[2]===1?1.7:.7,p[2]===1?1.7:.7],k:p[2]===1?[1,.16,.12]:p[2]===2?[.34,.36,.38]:[.95,.97,1],m:3,t:i/R.length}; }));
  var lineM=mul(trs(R[0][0]-W/2,13,R[0][1]-H/2,1),rotY(-ang));
  var ship=S.group([b([0,1.3,0],[8,2,2.6],[.93,.94,.95],0),b([4.6,1.5,0],[2,1.6,1.5],[.93,.94,.95],0),b([-2.2,3.2,0],[2.2,2.4,2.2],[1,1,1],0),b([1.6,2.5,0],[3.6,.5,2],[.75,.1,.1],0)]);

  var ptr=[0,0,0,0],pw=[0,0],near=0;
  if(!small) addEventListener('pointermove',function(e){ ptr[0]=e.clientX; ptr[1]=e.clientY; near=1; },{passive:true});

  /* camera: [progresso, bersaglio x,y,z, giro, altezza, distanza, spostamento x, y] */
  var wide=[
    [0,   -4,0,-8,  .56,.43,322, .44,-.40],
    [.10, -4,0,-8,  .56,.43,322, .44,-.40],
    [.27, 14,2,10,  .16,.30,215, .36,-.14],
    [.45,  6,0, 4,  .02,.62,300, .40,-.06],
    [.60,  0,0, 8, -.10,.78,290, .40,-.02],
    [.76,  4,0, 6, -.16,.86,284, .40, .00],
    [.90, 22,8, 0, -.42,.50,350, .36,-.20],
    [1,   22,8, 0, -.50,.46,354, .36,-.20]];
  var tall=wide.map(function(k){ k=k.slice(); k[6]*=1.62; k[7]=0; k[8]=k[0]<.2?-.34:.26; if(k[0]>=.9){ k[1]=46; k[6]*=1.12; k[8]=.34; } return k; });
  function cam(p){ var K=S.w/S.h<.95?tall:wide,i=1; while(i<K.length-1&&p>K[i][0]) i++;
    var a=K[i-1],c=K[i],u=ss(a[0],c[0],p); return a.map(function(v,j){ return mix(v,c[j],u); }); }

  var P=-1,intro=calm.matches?1:0,top=0,span=1,cur=-2;
  var edge=0; /* dove finisce il titolo, in pixel: il satellite sta a destra di qui */
  function measure(){ var r=sec.getBoundingClientRect(); top=r.top+scrollY; span=Math.max(1,r.height-innerHeight);
    var h1=hero&&hero.querySelector('h1'); if(h1){ var g=document.createRange(); g.selectNodeContents(h1); edge=0; [].forEach.call(g.getClientRects(),function(q){ if(q.width) edge=Math.max(edge,q.right); }); } }
  measure(); addEventListener('resize',measure); addEventListener('load',measure);
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(measure);
  new MutationObserver(measure).observe(document.documentElement,{attributes:true,attributeFilter:['data-lang']});

  function draw(S,dt){
    var goal=clamp((scrollY-top)/span,0,1);
    P=P<0||calm.matches?goal:P+(goal-P)*(1-Math.exp(-dt*9));
    intro=Math.min(1,intro+dt/2.4);
    var p=P,c=cam(p),asp=S.w/S.h,t=calm.matches?4:S.t;
    if(asp>=.95&&asp<1.9) c[8]-=(1.9-asp)*.2*(1-ss(.10,.27,p)); /* schermi meno larghi: la mappa scende sotto il testo */
    var yaw=c[4]+(calm.matches?0:Math.sin(t*.13)*.035),pit=c[5],D0=c[6]*(asp<1.5&&asp>=.95?1.5/asp:1);
    D0*=1+(1-ss(0,1,intro))*.18;
    var tg=[c[1],c[2],c[3]],eye=[tg[0]+Math.sin(yaw)*Math.cos(pit)*D0,tg[1]+Math.sin(pit)*D0,tg[2]+Math.cos(yaw)*Math.cos(pit)*D0];
    var pr=persp(.56,asp,8,1400,c[7],c[8]),vw=look(eye,tg),vp=mul(pr,vw);

    var map=ss(0,1,(p-.30)/.20),rt=clamp((p-.62)/.15,0,1),flat=ss(.80,.90,p),dir=clamp((p-.53)/.08,0,1);
    /* bt: dove cade il fascio. tb: dove sta il satellite. Nella hero il satellite resta fuori dal testo
       e scorre solo il fascio, poi segue il fronte della mappa, poi torna sopra la nave */
    var idle=((t+5.2)/11)%1*1.5-.25, lock=ss(.26,.31,p), tb=map*1.16-.06, bt=mix(idle,tb,lock);
    if(p>.505) tb=bt=mix(1.10,2.4,ss(.505,.60,p));
    var alt=92,dx=.72,dz=.694,L0=(tb-.5)*262,sx=dx*L0,sz=dz*L0,L1=(bt-.5)*262,gx=dx*L1,gz=dz*L1,down=ss(.86,.93,p),sh=along(rt);
    var upright=asp<.95,park=1-ss(upright?.07:.12,upright?.24:.31,p);
    if(park>0){
      /* un punto dello schermo riportato nella scena: accanto al titolo, o sopra il bordo in verticale */
      var vw0=cv.clientWidth||innerWidth,vh0=cv.clientHeight||innerHeight,gap=vw0-edge,
          X=upright?vw0*.6:edge+gap*.52+Math.sin(t*.21)*gap*.03,Y=upright?-vh0*.35:vh0*.27,
          dist=D0*.8*(upright?1:Math.max(1,.5*vh0*Math.min(1,asp/1.5)/Math.max(80,gap-56)));
      var fw=norm(sub(tg,eye)),rt0=norm(cross(fw,[0,1,0])),up0=cross(rt0,fw),k=Math.tan(.28),
          hx=(X/vw0*2-1-c[7])*k*asp,hy=(1-Y/vh0*2-c[8])*k,at0=[0,1,2].map(function(j){ return eye[j]+(fw[j]+rt0[j]*hx+up0[j]*hy)*dist; });
      sx=mix(sx,at0[0],park); alt=mix(alt,at0[1],park); sz=mix(sz,at0[2],park);
    }
    if(p>.80){ sx=mix(-250,44,ss(.80,.92,p)); sz=mix(-170,-70,ss(.80,.92,p)); alt=74; }

    /* il puntatore sulla scena */
    if(near){ var r=cv.getBoundingClientRect(),nx=((ptr[0]-r.left)/r.width*2-1),ny=1-(ptr[1]-r.top)/r.height*2;
      var f=norm(sub(tg,eye)),rr=norm(cross(f,[0,1,0])),uu=cross(rr,f),th=Math.tan(.28);
      var vx=(nx-c[7])*th*asp,vy=(ny-c[8])*th,q=[f[0]+rr[0]*vx+uu[0]*vy,f[1]+rr[1]*vx+uu[1]*vy,f[2]+rr[2]*vx+uu[2]*vy];
      if(q[1]<-.02){ var u=-eye[1]/q[1]; pw[0]+=(eye[0]+q[0]*u-pw[0])*(1-Math.exp(-dt*7)); pw[1]+=(eye[2]+q[2]*u-pw[1])*(1-Math.exp(-dt*7)); ptr[2]+=(1-ptr[2])*.06; } else ptr[2]*=.92; }

    gl.viewport(0,0,cv.width,cv.height); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(F.p); var u=F.u;
    gl.uniformMatrix4fv(u.vp,false,vp); gl.uniform3fv(u.eye,eye); gl.uniform4f(u.grid,W,H,step,D0*.98);
    gl.uniform1f(u.uMap,map); gl.uniform1f(u.uBeam,p<.505?bt:-3); gl.uniform1f(u.uFlat,flat); gl.uniform1f(u.uIn,ss(0,1,intro)); gl.uniform1f(u.uRoute,rt); gl.uniform1f(u.uTime,t);
    gl.uniform4f(u.uPtr,pw[0],pw[1],ptr[2]*(1-ss(.5,.6,p)),190);
    gl.bindVertexArray(va); gl.drawElementsInstanced(gl.TRIANGLES,I.length,gl.UNSIGNED_SHORT,0,N);

    S.useSolid(vp,eye,[D0*1.25,420],.022,[sx,alt,sz]);
    if(dir>0&&flat<.6){ var lm=lineM; if(flat>0){ lm=mul(trs(0,-flat*20,0,1),lineM); } S.put(line,lm,dir*(1-flat*1.6)); }
    if(rt>0) S.put(ship,mul(trs(sh[0],3+Math.sin(t*1.7)*.2,sh[1],small?1.9:1.25),rotY(-sh[2])));
    var sc=(small?.2:.165);
    if(intro>.12&&tb<2.3||p>.8) drawSat(S,G,mul(mul(trs(sx,alt+Math.sin(t*.7)*.8,sz,sc),rotY(-Math.atan2(dz,dx)+1.02)),rotX(-.30)),0,1);

    var ba=p<.505?ss(-.12,.02,bt)*(1-ss(.98,1.1,bt))*.34*ss(.3,.8,intro)*(upright?1-park:1):down*.85;
    if(ba>.005){
      gl.useProgram(B.p); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE); gl.depthMask(false); gl.disable(gl.CULL_FACE);
      gl.uniformMatrix4fv(B.u.vp,false,vp); gl.uniform3f(B.u.A,sx,alt-3,sz);
      if(p<.505){ gl.uniform3f(B.u.B,gx-dz*112,1,gz+dx*112); gl.uniform3f(B.u.C,gx+dz*112,1,gz-dx*112); gl.uniform4f(B.u.k,.62,.78,.92,ba); }
      else { gl.uniform3f(B.u.B,sh[0]-5,3,sh[1]); gl.uniform3f(B.u.C,sh[0]+5,3,sh[1]); gl.uniform4f(B.u.k,1,.22,.62,ba); }
      gl.bindVertexArray(bv); gl.drawArrays(gl.TRIANGLES,0,3);
      gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
    }

    /* testi: solo trasparenza e spostamento, niente layout */
    var ho=1-ss(.02,.09,p); if(hero){ hero.style.opacity=ho; hero.style.transform='translate3d(0,'+(-(1-ho)*60).toFixed(1)+'px,0)'; hero.style.visibility=ho<.01?'hidden':'visible'; }
    var at=[[.12,.30],[.34,.52],[.56,.78],[.83,1.2]],now=-1;
    caps.forEach(function(el,i){ var a=ss(at[i][0],at[i][0]+.035,p),z=1-ss(at[i][1]-.03,at[i][1],p),o=a*z; if(p>=at[i][0]) now=i;
      el.style.opacity=o.toFixed(3); el.style.transform='translate3d(0,'+((1-a)*46-(1-z)*46).toFixed(1)+'px,0)'; el.style.visibility=o<.01?'hidden':'visible'; });
    var ed=[.10,.32,.54,.80,1]; bars.forEach(function(el,i){ el.style.transform='scaleX('+clamp((p-ed[i])/(ed[i+1]-ed[i]),0,1).toFixed(3)+')'; });
    if(now!==cur){ cur=now; sec.setAttribute('data-step',now); }
  }
  window.__ice=S;
}

/* =====================================================================
   2. Il CubeSAR
   ===================================================================== */
function sat(){
  var cv=document.getElementById('sat'); if(!cv) return;
  var box=cv.parentNode,tags=[].slice.call(box.querySelectorAll('.tag')),S,G,x=0,yaw=.62,vy=0,pit=.34,drag=null,idle=9;
  /* punto a cui si aggancia ogni etichetta, in funzione dello smontaggio */
  var A={ ant:function(x,h){ return [-30,-48+Math.cos(h)*10,51+x*70+Math.sin(h)*10]; }, sol:function(x){ return [52,52+x*62,10]; }, rad:function(x){ return [-58-x*22,40,30]; },
          obc:function(x){ return [-8,40,30]; } };
  function draw(S,dt){
    var r=box.getBoundingClientRect(),vh=innerHeight,goal=clamp((vh*.80-r.top)/(r.height*.92),0,1);
    x+=(goal-x)*(calm.matches?1:1-Math.exp(-dt*6));
    /* dondola intorno all'angolo migliore; se lo giri, dopo un po' ci torna */
    if(!drag){ yaw+=vy*dt; vy*=Math.exp(-dt*2.4); idle+=dt; var home=.56+(calm.matches?0:Math.sin(S.t*.32)*.26); home+=Math.round((yaw-home)/6.2832)*6.2832;
      yaw+=(home-yaw)*(1-Math.exp(-dt*(idle>1.6?1.1:0))); pit+=(.34-pit)*(1-Math.exp(-dt*(idle>1.6?1.1:0))); }
    /* side: il testo sta a sinistra, il modello gli lascia posto */
    var ex=ss(.34,.84,x),hi=ss(.04,.36,x),asp=S.w/S.h,side=innerWidth>820,D=mix(560,780,ex)*(side?Math.max(1,1.62/asp):asp<1.25?1.42/Math.max(asp,.6)*.94:1);
    var tg=[0,0,mix(18,0,ex)],eye=[tg[0]+Math.sin(yaw)*Math.cos(pit)*D,Math.sin(pit)*D,tg[2]+Math.cos(yaw)*Math.cos(pit)*D];
    var vp=mul(persp(.5,asp,20,3000,side?.27:0,side?0:.10),look(eye,tg));
    var gl=S.gl; gl.viewport(0,0,cv.width,cv.height); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    S.useSolid(vp,eye,[2000,2000],.0036,[0,0,0]); drawSat(S,G,trs(0,0,0,1),ex,hi*(1-ex*.98));
    tags.forEach(function(el){ var q=A[el.getAttribute('data-at')](ex,hi*(1-ex*.98)*1.5708),w=vp[3]*q[0]+vp[7]*q[1]+vp[11]*q[2]+vp[15],X=(vp[0]*q[0]+vp[4]*q[1]+vp[8]*q[2]+vp[12])/w,Y=(vp[1]*q[0]+vp[5]*q[1]+vp[9]*q[2]+vp[13])/w;
      el.style.transform='translate3d('+((X*.5+.5)*S.w).toFixed(1)+'px,'+((.5-Y*.5)*S.h).toFixed(1)+'px,0)'; el.style.opacity=ss(.62,.95,ex).toFixed(2); });
  }
  S=new Stage(cv,draw); G=groups(S); window.__sat=S;
  cv.addEventListener('pointerdown',function(e){ drag=[e.clientX,e.clientY]; try{ cv.setPointerCapture(e.pointerId); }catch(_){ } cv.classList.add('is-drag'); });
  cv.addEventListener('pointermove',function(e){ if(!drag) return; var dx=e.clientX-drag[0],dy=e.clientY-drag[1]; yaw-=dx*.007; if(e.pointerType==='mouse') pit=clamp(pit+dy*.005,-.5,1.2); vy=-dx*.25; drag=[e.clientX,e.clientY]; });
  ['pointerup','pointercancel','lostpointercapture'].forEach(function(n){ cv.addEventListener(n,function(){ drag=null; idle=0; cv.classList.remove('is-drag'); }); });
}

function safe(f,id){ try{ f(); }catch(e){ var c=document.getElementById(id); if(c) document.documentElement.classList.add('no-'+id); if(window.console) console.warn(e); } }
safe(ice,'ice');
/* il satellite si prepara solo quando ci si avvicina: la hero parte prima */
var sc=document.getElementById('sat');
if(sc){ var io=new IntersectionObserver(function(e){ if(e[e.length-1].isIntersecting){ io.disconnect(); safe(sat,'sat'); } },{rootMargin:'900px'}); io.observe(sc); }
})();
