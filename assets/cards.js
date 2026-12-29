/* ==========================================================================
   Le animazioni nei box. Canvas 2D: poche centinaia di forme, niente WebGL.

   Ognuna fa vedere un dato vero del progetto, non una decorazione:
     pack    IceRoute  la scena radar rimpicciolita di 439 volte (in area)
     race    Egida     due navi partono insieme: arriva prima quella che fa
                       più strada, perché evita il ghiaccio (−17,8% di tempo)
     crowd   YET       200 punti, uno per membro
     bus     To.Be     il pod apre la segnalazione dopo tre fotogrammi di fila
                       con l'oggetto, e la chiude quando non lo vede più
     rocket  Seeker    il profilo di Seeker-II da OpenRocket, 638 mm
     tiles   OPS-SAT   una scena radar vera, tessera per tessera, diventa la
                       mappa del ghiaccio che ne ricava la rete

   Si usano con <div data-vis="nome"><canvas></canvas></div>. Girano solo
   quando sono sullo schermo; con "riduci movimento" disegnano un'immagine.
   ========================================================================== */
(function(FF){
  'use strict';
  if(!FF.scene) return;
  var mix = FF.mix, ss = FF.ss, clamp = FF.clamp, inout = FF.inout;

  function vis(host, o){
    var cv = host.querySelector('canvas'), c = cv && cv.getContext('2d');
    if(!c) return;
    var s = FF.scene(host, { pace:false, maxDpr:2, maxPx:3.2e6, margin:'0px',
      resize:function(w, h, d){ cv.width = Math.round(w * d); cv.height = Math.round(h * d); c.setTransform(cv.width / w, 0, 0, cv.height / h, 0, 0); o.size(w, h, d); },
      frame:function(t, dt){ var st = FF.still() && FF.time === null; c.clearRect(0, 0, s.w, s.h); o.draw(c, st ? o.still : t, dt); return !st; }
    });
    s.start();
    host.classList.add('is-live');
    return s;
  }

  /* -------- La scena radar, ridotta ---------------------------------------- */
  var raw = null;
  function data(){
    if(raw) return raw;
    function b(s){ s = atob(s); var a = new Uint8Array(s.length); for(var i = 0; i < a.length; i++) a[i] = s.charCodeAt(i); return a; }
    var D = FF.ice; raw = { h:b(D.h), r:b(D.r), nx:D.nx, nz:D.nz, x0:D.x0, z0:D.z0 };
    return raw;
  }
  // media di un quadrato di lato k: luminosità radar, quanto ghiaccio, terra
  function cell(x, z, k){
    var D = data(), r = 0, f = 0, l = 0, n = 0, i, j;
    for(j = 0; j < k; j++) for(i = 0; i < k; i++){
      var a = Math.round(x + i - D.x0), b = Math.round(z + j - D.z0);
      if(a < 0 || b < 0 || a >= D.nx || b >= D.nz) continue;
      var q = D.h[b * D.nx + a]; n++; r += D.r[b * D.nx + a]; if(q & 128) l++; else if(q) f++;
    }
    return n ? { r:r / n / 31, f:f / n, l:l / n } : null;
  }
  // una rotta come spezzata con le distanze già sommate
  function path(p){ var d = [0]; for(var i = 1; i < p.length; i++) d.push(d[i-1] + Math.hypot(p[i][0] - p[i-1][0], p[i][1] - p[i-1][1])); return { p:p, d:d, len:d[d.length - 1] }; }
  function at(r, s){ var i = 1; while(i < r.d.length - 1 && r.d[i] < s) i++; var u = clamp((s - r.d[i-1]) / (r.d[i] - r.d[i-1])); return [mix(r.p[i-1][0], r.p[i][0], u), mix(r.p[i-1][1], r.p[i][1], u)]; }
  function trace(c, r, s, f){
    var i, q = f(r.p[0]); c.beginPath(); c.moveTo(q[0], q[1]);
    for(i = 1; i < r.p.length && r.d[i] <= s; i++){ q = f(r.p[i]); c.lineTo(q[0], q[1]); }
    if(i < r.p.length){ q = f(at(r, s)); c.lineTo(q[0], q[1]); }
    c.stroke();
  }

  /* -------- IceRoute: 439 a 1 ---------------------------------------------- */
  function pack(host){
    var W, H, N, M, u, cells, route, K = 1 / Math.sqrt(439), say = host.closest('[data-phase]') || host, ph = '';
    var s = vis(host, {
      still:7.6,
      size:function(w, h){
        W = w; H = h;
        // la mappa è girata: la rotta va da sinistra a destra
        u = Math.max(8, Math.min(15, w / 60)); N = Math.ceil(w / u); M = Math.ceil(h / u); u = w / N;
        var k = 366 / N, i, j; cells = [];
        for(j = 0; j < M; j++) for(i = 0; i < N; i++){
          var x = 24 + (M / 2 - j - .5) * k, z = -16 + i * k, q = cell(x - k / 2, z, Math.max(1, Math.round(k))) || { r:.04, f:0, l:0 };
          cells.push({ x:i, y:j, r:q.r, f:q.f, l:q.l, d:((i * 7919 + j * 104729) % 97) / 97 });
        }
        route = path(FF.ice.egida.map(function(p){ return [(p[1] + 16) / k * u, (M / 2 - (p[0] - 24) / k) * u]; }));
      },
      draw:function(c, t){
        t %= 11.5;
        var scan = (t - .9) / 2.3 * 1.15, go = inout((t - 5.1) / 1.5), back = ss(10.7, 11.4, t), i, q;
        var p = t < .9 ? 'raw' : t < 5.1 ? 'read' : t < 6.2 ? 'move' : 'sent'; if(t > 10.7) p = 'raw';
        if(p !== ph){ ph = p; say.setAttribute('data-phase', p); }
        // dove finisce il pacchetto: a destra, a metà altezza
        var tw = W * K, th = H * K, tx = W * (W < 520 ? .80 : .79) - tw / 2, ty = H * (W < 520 ? .60 : .5) - th / 2;
        // il contorno resta: è la scena intera, il pacchetto è grande 1/439
        for(i = 0; i < cells.length; i++){
          q = cells[i];
          var e = go <= 0 ? 0 : inout(clamp((t - 5.1 - q.d * .5) / 1.25)), X = q.x * u, Y = q.y * u, z = mix(1, K, e);
          X = mix(X, tx + q.x * u * K, e); Y = mix(Y, ty + q.y * u * K, e);
          var done = clamp((scan * N - q.x) / 2.2), g = Math.min(238, Math.pow(q.r, .92) * 300 + 9), a = 1, sz = u - 1, r0 = g, g0 = g * 1.01, b0 = g * 1.03;
          if(done > 0){
            var on = q.l > .5 ? [46, 41, 36] : q.f > .12 ? [mix(120, 244, q.f), mix(146, 246, q.f), mix(168, 246, q.f)] : [15, 22, 28];
            r0 = mix(r0, on[0], done); g0 = mix(g0, on[1], done); b0 = mix(b0, on[2], done);
            if(q.l <= .5 && q.f > .12) sz = mix(sz, (u - 1) * (.42 + .58 * q.f), done);
            var fl = done < 1 ? 1 - done : 0; r0 += fl * 90; g0 += fl * 110; b0 += fl * 125;
          }
          if(e > 0 && e < 1) sz *= mix(1, 1.35, Math.sin(e * 3.1416));
          sz *= z; if(e >= 1) sz = Math.max(u * K, .8);
          a = 1 - back; if(a <= 0) continue;
          c.globalAlpha = a; c.fillStyle = 'rgb(' + (r0 | 0) + ',' + (g0 | 0) + ',' + (b0 | 0) + ')';
          c.fillRect(X + (u * z - sz) / 2, Y + (u * z - sz) / 2, sz, sz);
        }
        // la nuova passata riappare sotto
        if(back > 0) for(i = 0; i < cells.length; i++){ q = cells[i]; c.globalAlpha = back; g = Math.min(238, Math.pow(q.r, .92) * 300 + 9); c.fillStyle = 'rgb(' + (g | 0) + ',' + (g * 1.01 | 0) + ',' + (g * 1.03 | 0) + ')'; c.fillRect(q.x * u + .5, q.y * u + .5, u - 1, u - 1); }
        // la rotta, disegnata dopo la mappa
        var dr = inout((t - 3.3) / 1.5);
        if(dr > 0 && go < 1 && back <= 0){
          c.globalAlpha = 1 - ss(5.05, 5.35, t); c.lineWidth = Math.max(2.5, W / 260); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = '#0b0c0e';
          c.lineWidth += 4; trace(c, route, route.len * dr, function(p){ return p; }); c.lineWidth -= 4; c.strokeStyle = '#ffb27a'; trace(c, route, route.len * dr, function(p){ return p; });
        }
        // la linea di scansione
        if(scan > 0 && scan < 1.12){ c.globalAlpha = .9 * (1 - ss(1, 1.12, scan)); c.fillStyle = '#eaf4ff'; c.fillRect(scan * W - 1, 0, 2, H); }
        // cornice del pacchetto arrivato
        var fr = ss(6.5, 6.9, t) * (1 - back);
        if(fr > 0){ c.globalAlpha = fr; c.strokeStyle = '#fff'; c.lineWidth = 1.25; c.strokeRect(tx - 6, ty - 6, tw + 12, th + 12); }
        // nel vuoto che resta, il rapporto fra le due aree
        var nr = FF.out((t - 6.1) / .9) * (1 - back);
        if(nr > 0 && t > 6.1){
          var fs = clamp(W * .13, 46, 128); c.globalAlpha = nr; c.fillStyle = '#fff'; c.textAlign = 'left'; c.textBaseline = 'alphabetic';
          c.font = '400 ' + fs + 'px "Albert Sans","Albert riserva",Arial,sans-serif'; if('letterSpacing' in c) c.letterSpacing = (-fs * .045) + 'px';
          c.fillText('439 : 1', W < 520 ? 18 : 29, ty + th / 2 + fs * .35 + (1 - nr) * 18); if('letterSpacing' in c) c.letterSpacing = '0px';
        }
        c.globalAlpha = 1;
      }
    });
    return s;
  }

  /* -------- Egida: la gara ------------------------------------------------- */
  function race(host){
    var W, H, map, u, k, ox, oz, A, B, wide = false;
    function P(p){ return wide ? [(p[1] - oz) * u, H / 2 - (p[0] - ox) * u] : [W / 2 + (p[0] - ox) * u, H - (p[1] - oz) * u]; }
    var ink = getComputedStyle(host), col = function(n, d){ return ink.getPropertyValue(n).trim() || d; };
    vis(host, {
      still:9,
      size:function(w, h, d){
        W = w; H = h;
        // inquadratura: tutta la rotta, con lo stesso margine ai due capi. La
        // versione larga sta sdraiata; sul telefono il box è alto e torna in piedi
        wide = host.getAttribute('data-dir') === 'wide' && w > h;
        var L = wide ? w : h, pad = wide ? Math.max(30, w * .033) : 30; u = (L - pad * 2) / 371; oz = -18.55 - pad / u; ox = wide ? 26 : 12;
        k = Math.max(3, Math.round(6.2 / u)); var s = k * u, i, j, X = Math.ceil((wide ? h : w) / s / 2) + 1, Z = Math.ceil(L / s) + 1;
        map = document.createElement('canvas'); map.width = Math.round(w * d); map.height = Math.round(h * d);
        var c = map.getContext('2d'); c.scale(d, d);
        for(j = 0; j < Z; j++) for(i = -X; i < X; i++){
          var x = ox + i * k, z = oz + j * k, q = cell(x, z, k), p = P([x + k / 2, z + k / 2]), z1;
          if(!q) q = { f:0, l:0 };
          if(q.l > .45){ c.fillStyle = col('--land', '#0e2219'); c.fillRect(p[0] - s / 2 + .4, p[1] - s / 2 + .4, s - .8, s - .8); }
          else if(q.f > .05){ z1 = s * (.24 + .62 * q.f); c.fillStyle = col('--ice', 'rgba(226,238,230,.62)'); c.fillRect(p[0] - z1 / 2, p[1] - z1 / 2, z1, z1); }
          else { c.fillStyle = col('--sea', 'rgba(255,255,255,.10)'); c.fillRect(p[0] - .7, p[1] - .7, 1.4, 1.4); }
        }
        A = path(FF.ice.egida); B = path(FF.ice.corta);
      },
      draw:function(c, t){
        var T = 5.4, slow = T / (1 - .178); t %= T / .822 + 4.2; // la più corta ci mette di più
        c.drawImage(map, 0, 0, W, H);
        var a = clamp((t - .6) / T), b = clamp((t - .6) / slow), out = ss(T / .822 + 3.5, T / .822 + 4.1, t), q;
        c.globalAlpha = ss(0, .5, t) * (1 - out); c.lineJoin = c.lineCap = 'round';
        // la più corta, tratteggiata
        c.lineWidth = 2.6; c.strokeStyle = col('--short', '#e2b48c'); c.setLineDash([.5, 6.5]); trace(c, B, B.len * b, P); c.setLineDash([]);
        // Egida
        c.lineWidth = 3.2; c.strokeStyle = col('--egida', '#fff'); trace(c, A, A.len * a, P);
        // le navi: due triangoli orientati lungo la rotta
        [[B, b, col('--short', '#e2b48c')], [A, a, col('--egida', '#fff')]].forEach(function(n){
          if(n[1] <= 0 || n[1] >= 1) return;
          var p = P(at(n[0], n[0].len * n[1])), o = P(at(n[0], n[0].len * Math.max(0, n[1] - .012))), g = Math.atan2(p[1] - o[1], p[0] - o[0]);
          c.save(); c.translate(p[0], p[1]); c.rotate(g); c.fillStyle = n[2]; c.beginPath(); c.moveTo(11, 0); c.lineTo(-6, 6); c.lineTo(-3, 0); c.lineTo(-6, -6); c.closePath(); c.fill(); c.restore();
        });
        // partenza e arrivo; l'arrivo si accende quando arriva la prima
        c.globalAlpha = 1 - out;
        [['A', A.p[0], 0], ['B', A.p[A.p.length - 1], ss(1, 1.0001, a)]].forEach(function(m){
          q = P(m[1]); var on = m[0] === 'A' || a >= 1, pul = m[0] === 'B' && a >= 1 ? (t - .6 - T) * .9 : -1;
          if(pul > 0 && pul < 1){ c.strokeStyle = col('--egida', '#fff'); c.lineWidth = 1.5; c.globalAlpha = (1 - pul) * (1 - out); c.beginPath(); c.arc(q[0], q[1], 11 + pul * 26, 0, 6.2832); c.stroke(); c.globalAlpha = 1 - out; }
          c.beginPath(); c.arc(q[0], q[1], 11, 0, 6.2832); c.fillStyle = on ? col('--egida', '#fff') : col('--card', '#193a29'); c.fill(); c.strokeStyle = col('--egida', '#fff'); c.lineWidth = 1.5; c.stroke();
          c.fillStyle = on ? col('--card', '#193a29') : col('--egida', '#fff'); c.font = '500 12px "Albert Sans",sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(m[0], q[0], q[1] + .5);
        });
        c.globalAlpha = 1;
      }
    });
  }

  /* -------- YET: 200 punti, uno per membro --------------------------------- */
  function crowd(host){
    var N = 200, W, H, forms, r, ink = getComputedStyle(host).color;
    // le scritte sono disegnate a mano, punto per punto: 200 cancelletti ciascuna
    var MAP = {
      n:'..#####.......#####.......#####..|.#######.....#######.....#######.|###...###...##.....##...##.....##|##.....##...##.....##...##.....##|.......##...##.....##...##.....##|.......##...##.....##...##.....##|......###...##.....##...##.....##|.....###....##.....##...##.....##|....###.....##.....##...##.....##|...###......##.....##...##.....##|..###.......##.....##...##.....##|.###........##.....##...##.....##|##..........##.....##...##.....##|#########....#######.....#######.|#########.....#####.......#####..',
      y:'###.....###..########..###########|###.....###..########..###########|.###...###...###...........###....|.###...###...###...........###....|..###.###....###...........###....|..#######....###...........###....|...#####.....#######.......###....|....###......#######.......###....|....###......###...........###....|....###......###...........###....|....###......###...........###....|....###......###...........###....|....###......###...........###....|....###......########......###....|....###......########......###....'
    };
    function word(m, w, h){
      var g = MAP[m].split('|'), p = [], i, j, k = Math.min(w / (g[0].length - 1), h / (g.length - 1));
      for(i = 0; i < g[0].length; i++) for(j = 0; j < g.length; j++) if(g[j].charAt(i) === '#') p.push([(i - (g[0].length - 1) / 2) * k, (j - (g.length - 1) / 2) * k]);
      return p;
    }
    // una platea: file curve, come alle serate
    function seats(w, h){
      var p = [], rows = [13,15,17,19,20,21,22,23,24,26], x1 = 0, y0 = 1e9, y1 = -1e9;
      rows.forEach(function(m, i){ var R = 1.7 + i * .3; for(var j = 0; j < m; j++){ var a = mix(-.66, .66, j / (m - 1)); p.push([Math.sin(a) * R, (Math.cos(a) - 1) * R * .62 + i * .2]); } });
      p.forEach(function(q){ x1 = Math.max(x1, Math.abs(q[0])); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); });
      var k = Math.min(w / x1 / 2, h / (y1 - y0)); return p.map(function(q){ return [q[0] * k, (q[1] - (y0 + y1) / 2) * k]; }).sort(function(a, b){ return a[0] - b[0]; });
    }
    function build(){ var w = Math.min(W * .84, 470), h = Math.min(H * .62, 210); r = clamp(w / 124, 1.9, 3.8); forms = [seats(w, h), word('n', w * .86, h), word('y', w * .94, h)]; }
    vis(host, {
      still:5.2,
      size:function(w, h){ W = w; H = h; build(); },
      draw:function(c, t){
        var L = 3.9, n = Math.floor(t / L) % 3, k = (t % L), A = forms[n], B = forms[(n + 1) % 3], i;
        c.fillStyle = ink; c.beginPath();
        for(i = 0; i < N; i++){
          var g = ((i * 7919) % 101) / 101, e = inout(clamp((k - 2.35 - g * .5) / 1.0)), w = Math.sin(e * 3.1416);
          var x = W / 2 + mix(A[i][0], B[i][0], e) + Math.sin(i * 2.4 + t * .9) * (1.1 + w * 16), y = H / 2 + mix(A[i][1], B[i][1], e) + Math.cos(i * 1.7 + t * .8) * (1.1 + w * 16) - w * 10;
          c.moveTo(x + r, y); c.arc(x, y, r, 0, 6.2832);
        }
        c.fill();
      }
    });
  }

  /* -------- To.Be: un bus, tre fotogrammi, una segnalazione ------------------ */
  function bus(host){
    var W, H, u, ox, oy, city, ink = '#000';
    // isometria: a corre lungo la strada (verso destra in basso), b verso chi guarda
    function I(a, b, z){ return [ox + (a - b) * .866 * u, oy + (a + b) * .5 * u - (z || 0) * u]; }
    function poly(c, p, fill, line){ c.beginPath(); p.forEach(function(q, i){ i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); }); c.closePath(); if(fill){ c.fillStyle = fill; c.fill(); } if(line){ c.strokeStyle = line; c.stroke(); } }
    function box(c, a, b, z, la, lb, h, t, l, r, line){
      poly(c, [I(a, b, z + h), I(a + la, b, z + h), I(a + la, b + lb, z + h), I(a, b + lb, z + h)], t, line);
      poly(c, [I(a, b + lb, z), I(a + la, b + lb, z), I(a + la, b + lb, z + h), I(a, b + lb, z + h)], l, line);
      poly(c, [I(a + la, b, z), I(a + la, b + lb, z), I(a + la, b + lb, z + h), I(a + la, b, z + h)], r, line);
    }
    function build(w, h, d){
      city = document.createElement('canvas'); city.width = Math.round(w * d); city.height = Math.round(h * d);
      var c = city.getContext('2d'), i, a, L = 'rgba(0,0,0,.62)'; c.scale(d, d); c.lineWidth = 1; c.lineJoin = 'round';
      // strada, con la mezzeria e i marciapiedi
      poly(c, [I(-30, 0), I(30, 0), I(30, 3.1), I(-30, 3.1)], 'rgba(0,0,0,.17)');
      [0, 3.1].forEach(function(b){ var p = I(-30, b), q = I(30, b); c.strokeStyle = L; c.beginPath(); c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.stroke(); });
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.5; c.setLineDash([u * .7, u * .55]); a = I(-30, 1.55); i = I(30, 1.55); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(i[0], i[1]); c.stroke(); c.setLineDash([]); c.lineWidth = 1;
      // isolati: dietro la strada quelli alti, davanti solo aiuole basse
      [[-17,3,3.2],[-13.4,2.8,4.4],[-10,2.6,2.6],[-6.8,2.3,5.2],[-4,2.6,3.3],[-.9,2.4,2.2],[2,2.7,4.3],[5.3,2.3,2.9],[8.2,2.8,3.8],[11.6,2.6,2.4]].forEach(function(q){
        box(c, q[0], -4.6, 0, q[1], 3.4, q[2], '#dbe4ec', '#b4c5d4', '#9bb1c4', L);
        // finestre: righe sottili sulla facciata verso la strada
        c.strokeStyle = 'rgba(0,0,0,.28)'; c.beginPath();
        for(var z = .7; z < q[2] - .3; z += .62){ var m = I(q[0] + .35, -1.2, z), n = I(q[0] + q[1] - .35, -1.2, z); c.moveTo(m[0], m[1]); c.lineTo(n[0], n[1]); }
        c.stroke();
      });
      [[-12,3.6],[-7.6,4],[-2.8,3.4],[1.4,4.2],[6.4,3.6]].forEach(function(q){ box(c, q[0], 4, 0, q[1], 3.2, .16, '#a6bacb', '#8fa7bb', '#8aa2b7', L); });
    }
    var A0 = .2, B0 = -.62; // dove sta il rifiuto: sul marciapiede dietro
    function waste(c, k){
      if(k <= .01) return; var s = k;
      [[0,0,.42],[.5,.05,.34],[.18,.42,.3]].forEach(function(q){ box(c, A0 + q[0] * s - .1, B0 + q[1] * s - .1, 0, q[2] * s, q[2] * s, q[2] * s, '#fff', '#e6e6e6', '#cfcfcf', ink); });
    }
    function drive(c, a){
      c.lineWidth = 1;
      box(c, a - 3.6, .5, .18, 3.6, 1.05, 1.15, '#2a2a2a', '#000', '#141414', '#000');
      // finestrini e pod
      for(var i = 0; i < 5; i++){ var o = a - 3.42 + i * .68; poly(c, [I(o, 1.55, .72), I(o + .54, 1.55, .72), I(o + .54, 1.55, 1.12), I(o, 1.55, 1.12)], '#c9d6e2'); }
      poly(c, [I(a, .66, .62), I(a, 1.4, .62), I(a, 1.4, 1.14), I(a, .66, 1.14)], '#c9d6e2');
      box(c, a - .75, .52, 1.33, .34, .34, .22, '#fff', '#fff', '#ddd', '#000');
    }
    vis(host, {
      still:2.75,
      size:function(w, h, d){ W = w; H = h; u = clamp(w / 13.5, 22, 36); ox = w * .50; oy = h * .60; build(w, h, d); },
      draw:function(c, t){
        var LOOP = 11.4, V = 4.1; t %= LOOP;
        c.drawImage(city, 0, 0, W, H);
        var a1 = mix(-13, 15, t / V), a2 = mix(-13, 15, (t - 5.6) / V), second = t > 5.6, a = second ? a2 : a1;
        var there = (1 - ss(4.7, 5.1, t)) + ss(10.6, 11, t), look = a - .6; // il pod guarda verso il marciapiede
        c.lineWidth = 1; waste(c, there);
        var near = Math.abs(look - (A0 + .2)), n = 0, i, p, q;
        // il campo visivo del pod
        if(a > -13 && a < 15){
          var P0 = I(a - .58, .52, 1.42), f = .62 * (1 - ss(2.2, 3.4, near)) + .16;
          poly(c, [P0, I(a - 2.3, -1.15, 0), I(a + 1.3, -1.15, 0), I(a + .9, .1, 0)], 'rgba(255,255,255,' + f.toFixed(3) + ')');
          drive(c, a);
        }
        // i tre fotogrammi
        var s0 = 1.72; for(i = 0; i < 3; i++) if(t > s0 + i * .19) n = i + 1;
        var ctr = I(A0 + .25, B0 + .25, .2), r = u * .92, show = t > s0 && t < 5 ? 1 - ss(4.6, 4.9, t) : 0;
        if(show > 0){
          c.globalAlpha = show; c.strokeStyle = '#000'; c.lineWidth = 2;
          [[-1,-1],[1,-1],[1,1],[-1,1]].forEach(function(e){ c.beginPath(); c.moveTo(ctr[0] + e[0] * r, ctr[1] + e[1] * r * .45); c.lineTo(ctr[0] + e[0] * r, ctr[1] + e[1] * r); c.lineTo(ctr[0] + e[0] * r * .45, ctr[1] + e[1] * r); c.stroke(); });
          for(i = 0; i < 3; i++){ c.fillStyle = i < n ? '#000' : 'rgba(0,0,0,.25)'; c.fillRect(ctr[0] - r + i * (r * .72), ctr[1] + r + 7, r * .56, 4); }
          c.globalAlpha = 1;
        }
        // il segnaposto: si pianta dopo il terzo fotogramma, si chiude quando il bus ripassa e non vede più niente
        var on = inout((t - 2.35) / .5), done = t > 7.75, off = ss(9.6, 10, t);
        if(on > 0 && off < 1){
          var top = [ctr[0], ctr[1] - r - u * (.4 + 1.5 * on)], it = document.documentElement.lang === 'it';
          var txt = done ? (it ? 'Chiusa' : 'Closed') : (it ? 'Segnalazione' : 'Report'); c.globalAlpha = on * (1 - off);
          c.font = '500 14px "Albert Sans",Arial,sans-serif'; var tw = c.measureText(txt).width + 42, x = clamp(top[0] - 16, 12, W - tw - 12), y = top[1] - 30;
          c.strokeStyle = '#000'; c.lineWidth = 2; c.beginPath(); c.moveTo(top[0], top[1]); c.lineTo(top[0], ctr[1] - r - 3); c.stroke();
          c.fillStyle = done ? '#fff' : '#000'; c.beginPath(); if(c.roundRect) c.roundRect(x, y, tw, 32, 8); else c.rect(x, y, tw, 32); c.fill();
          c.strokeStyle = c.fillStyle = done ? '#000' : '#fff'; c.lineWidth = 2; c.lineCap = 'round';
          if(done){ c.beginPath(); c.moveTo(x + 12, y + 16.5); c.lineTo(x + 16, y + 20.5); c.lineTo(x + 23, y + 12); c.stroke(); }
          else { c.beginPath(); c.arc(x + 17.5, y + 16, 4.5, 0, 6.2832); c.fill(); }
          c.lineCap = 'butt'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(txt, x + 31, y + 16.8); c.globalAlpha = 1;
        }
      }
    });
  }

  /* -------- Seeker-II ------------------------------------------------------
     Profilo preso dal disegno OpenRocket (img/seeker-ii-openrocket.png),
     1 unità = 0,357 mm. Asse x dall'ogiva alla coda.                        */
  function rocket(host){
    var W, H, k, st = getComputedStyle(host), ink = st.color, bg = st.getPropertyValue('--card').trim() || '#f2f2f2', flat = host.getAttribute('data-dir') === 'flat';
    var L = 1786, R = 53, prof = [], i, tilt = .34;
    for(i = 0; i <= 14; i++){ var x = 414 * i / 14, rho = (R * R + 414 * 414) / (2 * R); prof.push([x, Math.sqrt(rho * rho - (414 - x) * (414 - x)) + R - rho]); }
    prof.push([717, R], [L, R]);
    var fin = [[1616, R], [1697, 200], [1754, 186], [1786, R]], strake = [[1303, R], [1311, 69.5], [1488, 80], [1496, R]];
    // punto (lungo l'asse, raggio, angolo) → schermo. Proiezione ortogonale, asse un po' inclinato verso chi guarda
    function P(x, r, a){ var y = r * Math.sin(a), z = r * Math.cos(a); return [(x - L / 2) * Math.cos(tilt) + z * Math.sin(tilt), -y, z]; }
    vis(host, {
      still:1.2,
      size:function(w, h){
        W = w; H = h;
        var g = flat ? 0 : -1.02, len = L * Math.cos(tilt) + 120;
        k = Math.min((w - 56) / (len * Math.abs(Math.cos(g)) + 230 * Math.abs(Math.sin(g))), (h - 48) / (len * Math.abs(Math.sin(g)) + 260 * Math.abs(Math.cos(g))));
      },
      draw:function(c, t){
        var roll = t * .55, g = flat ? Math.sin(t * .5) * .012 : -1.02 + Math.sin(t * .5) * .012, a, j, q, p;
        c.save(); c.translate(W / 2, H / 2); c.rotate(g); c.scale(-k, k); // l'ogiva guarda a destra, in alto
        c.lineJoin = 'round'; c.strokeStyle = ink; c.fillStyle = bg; var lw = 1.25 / k;
        function poly(pts, al, w){ c.globalAlpha = 1; c.beginPath(); pts.forEach(function(p, i){ i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.closePath(); c.fill(); c.globalAlpha = al; c.lineWidth = lw * (w || 1); c.stroke(); }
        var fins = []; for(i = 0; i < 3; i++){ a = roll + i * 2.0944; fins.push([Math.cos(a), a]); } fins.sort(function(m, n){ return m[0] - n[0]; });
        function blade(shape, a, al){ poly(shape.map(function(s){ return P(s[0], s[1], a); }), al); }
        // dietro: alette nascoste dal corpo
        fins.forEach(function(f){ if(f[0] < 0){ blade(fin, f[1], .85); blade(strake, f[1], .85); } });
        // corpo: contorno pieno dello sfondo, così copre quello che sta dietro
        var up = prof.map(function(s){ return P(s[0], s[1], 1.5708); }), dn = prof.map(function(s){ return P(s[0], s[1], -1.5708); }).reverse(), tail = [];
        for(i = 1; i < 12; i++) tail.push(P(L, R, 1.5708 - i / 12 * 3.1416));
        var seen = Math.sin(tilt) > 0; // si vede il cerchio di coda
        c.globalAlpha = 1; c.beginPath(); up.forEach(function(p, i){ i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); tail.forEach(function(p){ c.lineTo(p[0], p[1]); }); dn.forEach(function(p){ c.lineTo(p[0], p[1]); }); c.closePath(); c.fill();
        c.lineWidth = lw * 1.25; c.stroke();
        // meridiani: girano con il razzo e si spengono verso il bordo
        for(i = 0; i < 12; i++){ a = roll + i * .5236; q = Math.cos(a); if(q <= .05) continue; c.globalAlpha = .34 * q; c.lineWidth = lw * .9; c.beginPath(); prof.forEach(function(s, j){ p = P(s[0], s[1], a); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); }); c.stroke(); }
        // anelli: solo la metà davanti
        [[6, .3], [10, .3], [14, 1], [15, .8]].forEach(function(o){ ring(prof[o[0]][0], prof[o[0]][1], o[1]); });
        for(j = 860; j < L; j += 150) ring(j, R, .22);
        function ring(x, r, al){ c.globalAlpha = al; c.lineWidth = lw; c.beginPath(); for(var i = 0; i <= 16; i++){ p = P(x, r, 1.5708 - i / 16 * 3.1416); i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.stroke(); }
        // davanti
        fins.forEach(function(f){ if(f[0] >= 0){ blade(strake, f[1], 1); blade(fin, f[1], 1); } });
        c.restore(); c.globalAlpha = 1;
      }
    });
  }

  /* -------- OPS-SAT PRETTY: le tessere si girano ----------------------------
     In data-src ci sono due immagini vere della stessa zona, 1200x720: la scena
     radar e la mappa. La passata gira le tessere da sinistra a destra, e col
     mouse o col dito si girano a mano. Sul telefono si vede la parte destra
     dell'immagine, quella con il ghiaccio: sette tessere per sei.            */
  function tiles(host){
    var im = host.getAttribute('data-src').split(' ').map(function(src){ var m = new Image(); m.onload = function(){ if(!--left) start(); }; m.src = src; return m; }), left = 2;
    function start(){
      var W, H, N, M = 6, u, su, face, T, now = 0, ph = '', K = 6;
      var s = vis(host, {
        still:2.75,
        size:function(w, h, d){
          var small = w < 520, i, j; W = w; H = h; N = small ? 7 : 10; u = W / N; su = u * d;
          face = im.map(function(m){
            var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(w * d); c.height = Math.round(h * d);
            x.imageSmoothingQuality = 'high'; x.drawImage(m, small ? 360 : 0, 0, small ? 840 : 1200, 720, 0, 0, c.width, c.height); return c;
          });
          T = []; for(j = 0; j < M; j++) for(i = 0; i < N; i++) T.push({ i:i, j:j, d:(i + ((i * 53 + j * 97) % 11) / 11 * 1.6) / (N + .6), hot:-1, e:0 });
        },
        draw:function(c, t, dt){
          now = t; t %= 12.2;
          var p = t < 1.1 ? 'raw' : t < 4.4 ? 'read' : t < 9.4 ? 'sent' : 'raw', gap = Math.max(1.5, u * .024), late = [];
          if(p !== ph){ ph = p; host.setAttribute('data-phase', p); }
          T.forEach(function(q){
            var want = q.hot > now || q.fix ? 1 : 0;
            q.e = FF.still() ? want : q.e + (want - q.e) * Math.min(1, dt * 8);
            q.a = inout(clamp((t - 1.1 - q.d * 2.4) / .9)) + inout(clamp((t - 9.4 - q.d * 1.5) / .9)) + q.e;
            var r = q.a % 2, f = r > .5 && r < 1.5 ? 1 : 0; if(Math.abs(r - Math.round(r)) > .004) late.push(q);
            else c.drawImage(face[f], q.i * su, q.j * su, su, su, q.i * u + gap / 2, q.j * u + gap / 2, u - gap, u - gap);
          });
          // quelle che si stanno girando, a strisce verticali: così hanno la prospettiva
          late.forEach(function(q){
            var a = q.a * 3.14159, co = Math.cos(a), si = Math.sin(a), f = co < 0 ? 1 : 0, b = u - gap, X = (q.i + .5) * u, Y = (q.j + .5) * u, k, m, z0, z1, x0, x1, h;
            for(k = 0; k < K; k++){
              m = k / K - .5; z0 = 1 + .5 * m * si; z1 = 1 + .5 * (m + 1 / K) * si; x0 = X + m * co * b / z0; x1 = X + (m + 1 / K) * co * b / z1; h = b * 2 / (z0 + z1);
              c.drawImage(face[f], (q.i + (f ? 1 - (k + 1) / K : k / K)) * su, q.j * su, su / K, su, Math.min(x0, x1) - .25, Y - h / 2, Math.abs(x1 - x0) + .5, h);
            }
            z0 = 1 - .25 * si; z1 = 1 + .25 * si; x0 = X - .5 * co * b / z0; x1 = X + .5 * co * b / z1;
            c.fillStyle = 'rgba(' + (f ? '255,255,255,' : '0,0,0,') + (Math.abs(si) * (f ? .22 : .5)).toFixed(3) + ')';
            c.beginPath(); c.moveTo(x0, Y - b / z0 / 2); c.lineTo(x1, Y - b / z1 / 2); c.lineTo(x1, Y + b / z1 / 2); c.lineTo(x0, Y + b / z0 / 2); c.closePath(); c.fill();
          });
        }
      });
      function touch(e){
        var r = host.getBoundingClientRect(), i = Math.floor((e.clientX - r.left) / u), j = Math.floor((e.clientY - r.top) / u), q = T[j * N + i];
        if(i < 0 || i >= N || !q) return;
        if(FF.still()){ if(e.type === 'pointerdown'){ q.fix = !q.fix; s.wake(); } } else q.hot = now + (e.pointerType === 'mouse' ? .9 : 1.6);
      }
      host.addEventListener('pointermove', touch, { passive:true }); host.addEventListener('pointerdown', touch, { passive:true });
    }
  }

  /* -------- Avvio: quando il box sta per arrivare -------------------------- */
  var kinds = { pack:pack, race:race, crowd:crowd, bus:bus, rocket:rocket, tiles:tiles }, needs = { pack:1, race:1 }, all = document.querySelectorAll('[data-vis]');
  function run(el){
    var k = el.getAttribute('data-vis');
    if(el._on || !kinds[k]) return; el._on = true;
    if(needs[k] && !FF.ice) addEventListener('ice-data', function(){ kinds[k](el); }, { once:true }); else kinds[k](el);
  }
  if(!window.IntersectionObserver){ [].forEach.call(all, run); return; }
  var io = new IntersectionObserver(function(e){ e.forEach(function(x){ if(x.isIntersecting){ io.unobserve(x.target); run(x.target); } }); }, { rootMargin:'300px 0px' });
  [].forEach.call(all, function(el){ io.observe(el); });
})(window.FF);
