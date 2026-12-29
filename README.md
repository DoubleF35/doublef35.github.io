# federicofassio.it

Sito statico. Nessun framework, nessuna libreria: HTML, un foglio di stile e due
script. GitHub Pages pubblica il branch `main` sul dominio scritto in `CNAME`.

## Cambiare un testo

I testi di tutte le pagine stanno in `tools/build.mjs`, inglese e italiano uno
accanto all'altro. Dopo ogni modifica:

    node tools/build.mjs

Lo script riscrive `index.html`, le pagine dei progetti e `sitemap.xml`. Non
modificare gli `index.html` a mano: al giro dopo le modifiche si perdono. Il
numero di versione di CSS e script (`?v=...`) si aggiorna da solo.
La pagina `minimal/` è a parte e non passa dallo script.

## Cosa c'è dove

- `tools/build.mjs`: testi, struttura delle pagine, timeline (`PATHS`), foto in fila (`FILM`).
- `assets/style.css`: lo stile. I colori sono in cima, in `:root`.
- `assets/gl.js`: le due scene 3D, in WebGL2 scritto a mano.
- `assets/main.js`: lingua, età, menu, tessere che si girano, timeline, video, slide.
- `assets/ice-data.js`: la scena radar della hero.
- `assets/fonts/`: Host Grotesk, licenza OFL.

## Le due scene 3D

**La hero (`#ice`)** è una scena Sentinel-1 vera, Stretto di Hudson, 1 luglio 2020,
presa dal demo pubblico di IceRoute. Ogni box è una cella: l'altezza viene dal
segnale radar, il colore dalla mappa del ghiaccio calcolata dal modello. Rotta,
linea diretta e tratti vietati sono quelli usciti da IceRoute per una nave PC6
(522 km, 23,5 ore, contro 496 km non percorribili). Lo scroll muove il racconto:
le inquadrature sono nella tabella `wide`, i momenti dei testi in `at`.

**Il CubeSAR (`#sat`)** è un modello semplificato in millimetri, dal disegno
tecnico 227 x 100 x 100. I pezzi sono in `cubesat()`, lo smontaggio in `drawSat()`.

Per non pesare: si disegna solo quando la scena è sullo schermo, la risoluzione
scende da sola se i fotogrammi rallentano, sui telefoni i box sono un quarto. Con
"riduci movimento" attivo resta ferma. Senza WebGL2, o senza script, al suo posto c'è
una foto radar scurita e i testi del racconto stanno in fila sotto il titolo.

## Divulgazione

La sezione `#content` sta in `tools/build.mjs`: `DECKS` sono i caroselli da
sfogliare, `POSTS` i post più visti. Le immagini sono in `img/tiktok/`. I numeri
sono scritti a mano: quando li aggiorni dal profilo, cambia anche `STATS_DAY`.

## Età

L'età nella hero e in "Chi sono" (`<span class="age">`) la calcola `main.js`: dal
1º dicembre di ogni anno sale di uno.

## Logo

Una F fatta di box, con il braccio in mezzo del colore della rotta. `python3 tools/logo.py`
riscrive `favicon.svg`, `favicon.ico`, le icone per telefono e `assets/logo.svg`
(quello nella barra).

## Anteprima dei link

`img/cover.jpg`, 1200x630, è uno scatto della hero. Titolo e descrizione sono
`title` e `desc` di ogni pagina in `tools/build.mjs`.

## Dati

Le scene radar contengono dati Copernicus Sentinel-1 modificati (2018-2020), dal
dataset AI4Arctic di DTU ed ESA.
