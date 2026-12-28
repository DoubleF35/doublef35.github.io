# Rigenera assets/ice-data.js, la scena 3D dell'hero, partendo dalla mappa di
# Egida (img/egida-rotte.jpg: Sentinel-1, Baia di Hudson, 7 luglio 2018).
#
# Che cosa è preso dalla mappa: le classi di ghiaccio, la luminosità del radar,
# la terra e le due rotte. Che cosa è interpretazione grafica: dove cade ogni
# singolo blocco e quanto è alto. Un pixel di radar non dice lo spessore del
# ghiaccio: qui l'altezza viene dalla classe e dalla luminosità, più un po' di
# irregolarità sempre uguale (il caso parte da un seme fisso).
#
# Uso, dalla cartella del sito:  python3 tools/scena-ghiaccio.py
# Serve: pip install numpy pillow scipy
import base64
import os

import numpy as np
from PIL import Image
from scipy import ndimage as ndi

SITO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
MAPPA = os.path.join(SITO, 'img', 'egida-rotte.jpg')
USCITA = os.path.join(SITO, 'assets', 'ice-data.js')

# Le due rotte, in pixel della mappa, da A a B.
EGIDA = [(1121, 1416), (1070, 1447), (1058, 1470), (1007, 1496), (883, 1496), (715, 1468), (543, 1423), (350, 1280), (290, 1248), (113, 1063), (83, 1006)]
CORTA = [(1121, 1416), (1070, 1447), (1058, 1470), (1030, 1480), (935, 1468), (470, 1315), (173, 1108), (135, 1078), (83, 1006)]


# -------- 1. Dalla mappa colorata alle classi e alla luminosità del radar ----
im = np.array(Image.open(MAPPA).convert('RGB')).astype(np.float32)
H, W, _ = im.shape
r, g, b = im[..., 0], im[..., 1], im[..., 2]
sat = im.max(-1) - im.min(-1)
lum = im.mean(-1)
yy, xx = np.mgrid[0:H, 0:W]

# il riquadro della scena è inclinato: due spigoli bastano per dire che cosa c'è dentro
L, T = np.array([10., 1018.]), np.array([1005., 10.])
e1 = (T - L) / np.linalg.norm(T - L)
e2 = np.array([-e1[1], e1[0]])
U = (xx - L[0]) * e1[0] + (yy - L[1]) * e1[1]
V = (xx - L[0]) * e2[0] + (yy - L[1]) * e2[1]
dentro = (U > 2) & (U < np.linalg.norm(T - L) - 2) & (V > 2)
legenda = (xx < 460) & (yy < 185)

# 0 acqua, 1 ghiaccio sparso, 2 medio, 3 compatto, 4 terra, -1 non si capisce
classe = np.full((H, W), -1, np.int8)
grigio = (sat < 10) & (lum > 62) & (lum <= 150)
classe[(sat < 14) & (lum <= 62)] = 0
classe[(b > g + 22) & (g > r + 18) & (b - r > 50)] = 1
classe[(b > r + 28) & (r > g + 12)] = 2
classe[((sat < 16) & (lum > 150)) | grigio] = 3
classe[(r > g + 5) & (g > b + 4) & (lum > 45) & (lum < 130) & (sat < 48)] = 4

# le linee delle rotte, i due cerchi A e B e la legenda coprono la scena: lì si
# prende il pixel buono più vicino
rosso, verde = (r > g + 55) & (r > b + 50), (g > r + 45) & (g > b + 20)
linee = ndi.binary_dilation(rosso | verde, iterations=6)
cerchi = ((xx - 83) ** 2 + (yy - 1006) ** 2 < 21 ** 2) | ((xx - 1121) ** 2 + (yy - 1416) ** 2 < 21 ** 2)
vicino = ndi.distance_transform_edt(linee | cerchi | legenda | ~dentro | (classe < 0), return_distances=False, return_indices=True)

# la mappa è il radar con sopra una tinta trasparente: tolta la tinta, resta il radar
radar = np.zeros_like(lum)
radar[classe == 0] = lum[classe == 0]
for k, tinta, alfa in ((1, (88, 166, 255), .46), (2, (168, 120, 250), .55), (3, (235, 235, 240), .62)):
    radar[classe == k] = ((lum - np.mean(tinta) * alfa) / (1 - alfa))[classe == k]
radar[grigio] = lum[grigio]
radar[classe == 4] = 30
classe = classe[vicino[0], vicino[1]]
radar = radar[vicino[0], vicino[1]]


# -------- 2. La griglia: allineata a chi guarda, con B davanti ---------------
CELLA = 3.0                          # pixel della mappa per cella
O = np.array([1040., 1502.])         # origine: poco dietro il punto A, sulla rotta
avanti = np.array([-.965, -.262])
avanti /= np.linalg.norm(avanti)
destra = np.array([-avanti[1], avanti[0]])
X0, X1, Z0, Z1 = -150, 210, -20, 350
ix, iz = np.meshgrid(np.arange(X0, X1) + .5, np.arange(Z0, Z1) + .5)
px = O[0] + avanti[0] * iz * CELLA + destra[0] * ix * CELLA
py = O[1] + avanti[1] * iz * CELLA + destra[1] * ix * CELLA
buono = (px >= 0) & (px < W - 1) & (py >= 0) & (py < H - 1)
qx, qy = np.clip(px, 0, W - 1), np.clip(py, 0, H - 1)
jx, jy = qx.round().astype(int), qy.round().astype(int)
c = classe[jy, jx]
s = ndi.map_coordinates(ndi.gaussian_filter(radar, 1.0), [qy, qx], order=1)
buono &= dentro[jy, jx]
c, s = np.where(buono, c, 0), np.where(buono, s, 16)
terra = c == 4


def griglia(P):
    P = np.array(P, float) - O
    return [[round(float(p @ destra / CELLA), 2), round(float(p @ avanti / CELLA), 2)] for p in P]


# -------- 3. Dove c'è un blocco e quanto è alto ------------------------------
# quanta superficie è coperta, in ogni classe; dentro la classe i blocchi vanno
# dove il radar è più luminoso
COPERTA = {0: .012, 1: .26, 2: .60, 3: .955}
caso = np.random.default_rng(4)
n1 = ndi.gaussian_filter(caso.standard_normal(c.shape), 1.3)
n1 /= n1.std()
n2 = ndi.gaussian_filter(caso.standard_normal(c.shape), 3.2)
n2 /= n2.std()
media = ndi.gaussian_filter(s, 14)
z = (s - media) / (np.sqrt(ndi.gaussian_filter((s - media) ** 2, 14)) + 4)
ghiaccio = np.zeros(c.shape, bool)
for k, quota in COPERTA.items():
    m = c == k
    if m.any():
        voto = z + .55 * n1 + .25 * n2
        ghiaccio |= m & (voto > np.quantile(voto[m], 1 - quota))
ghiaccio &= ~terra
# la rotta di Egida resta sgombra
E = [((np.array(p, float) - O) @ destra / CELLA, (np.array(p, float) - O) @ avanti / CELLA) for p in EGIDA]
for (ax, az), (bx, bz) in zip(E[2:-1], E[3:]):
    t = np.clip(((ix - ax) * (bx - ax) + (iz - az) * (bz - az)) / ((bx - ax) ** 2 + (bz - az) ** 2), 0, 1)
    ghiaccio &= ~(np.hypot(ix - ax - t * (bx - ax), iz - az - t * (bz - az)) < 2.3)

alto = np.choose(np.clip(c, 0, 3), [.55, .75, 1.25, 2.05])
alto = alto * (.62 + .30 * np.clip(z, -1.4, 2.4) + .16 * n1) + np.where(c == 3, .85 * np.clip(n2 - .55, 0, 2) ** 1.25, 0)
alto = np.clip(alto, .30, 9) * ghiaccio
# le lastre sono quasi piatte: ogni blocco somiglia ai vicini
lastra = ndi.uniform_filter(alto, 3) / np.maximum(ndi.uniform_filter(ghiaccio.astype(np.float32), 3), .12)
alto = np.where(ghiaccio, .55 * alto + .45 * lastra, 0)
colline = np.clip(.6 + .95 * np.sqrt(ndi.distance_transform_edt(terra)) + .45 * n2, .5, 7)
alto = np.where(terra, colline, alto).astype(np.float32)


# -------- 4. Il file: un byte per l'altezza, uno per il radar ----------------
h = np.where(alto > 0, 1 + np.clip(alto / 9 * 30, 0, 30).round(), 0).astype(np.uint8)
h = np.where(terra, h | 128, h).astype(np.uint8)
q = np.clip(np.maximum(s, 0) / 220 * 31, 0, 31).round().astype(np.uint8)


def js(P):
    return '[' + ','.join('[%g,%g]' % tuple(p) for p in P) + ']'


testo = """/* La scena dell'hero, ricavata dalla mappa di Egida (img/egida-rotte.jpg):
   Sentinel-1, Baia di Hudson, 7 luglio 2018. Classi di ghiaccio, luminosità del
   radar, terra e rotte sono quelle della mappa; il posto e l'altezza dei singoli
   blocchi sono un'interpretazione grafica, non una misura.
     h  un byte per cella: 0 acqua, 1-31 altezza, +128 se è terra
     r  un byte per cella: luminosità del radar, 0-31
   Generato da tools/scena-ghiaccio.py: non si modifica a mano. */
window.FF=window.FF||{};FF.ice={nx:%d,nz:%d,x0:%d,z0:%d,
egida:%s,
corta:%s,
h:"%s",
r:"%s"};
window.dispatchEvent(new Event('ice-data'));
""" % (X1 - X0, Z1 - Z0, X0, Z0, js(griglia(EGIDA)), js(griglia(CORTA)),
       base64.b64encode(h.tobytes()).decode(), base64.b64encode(q.tobytes()).decode())
with open(USCITA, 'w', encoding='utf-8') as f:
    f.write(testo)
print('assets/ice-data.js:', len(testo) // 1024, 'KB,', int(ghiaccio.sum()), 'blocchi di ghiaccio,', int(terra.sum()), 'di terra')
