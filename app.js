/* Albanyà – Canigó · Estudi de vídeo
   Tot es renderitza en un <canvas>. El temps és determinista: renderFrame(t) sempre dona el mateix fotograma,
   així l'exportació (WebCodecs) pot generar fotograma a fotograma sense salts. */
(() => {
'use strict';
const $ = id => document.getElementById(id);
const DEF_COLORS = ['#d6246e', '#1f5fd1', '#e8590c', '#7b2fbf', '#0b8a7a', '#b8860b', '#c2185b', '#2e7d32'];

// ---------------------------------------------------------------- settings
const LAYERS = {
  topo:      { name: 'Topogràfic propi (relleu + camins)', local: 'tiles/topo/' },
  relleu:    { name: 'Relleu en gris (propi)', local: 'tiles/relleu/' },
  sat:       { name: 'Satèl·lit (Esri World Imagery)', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', max: 18, attr: 'Imatges: Esri, Maxar, Earthstar Geographics' },
  esritopo:  { name: 'Topogràfic Esri', url: 'https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', max: 18, attr: 'Mapa: Esri, HERE, Garmin, OpenStreetMap' },
  otm:       { name: 'OpenTopoMap', url: 'https://tile.opentopomap.org/{z}/{x}/{y}.png', max: 17, attr: 'Mapa: OpenTopoMap (CC-BY-SA), dades © OpenStreetMap' },
  osm:       { name: 'OpenStreetMap', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', max: 19, attr: '© OpenStreetMap' },
  light:     { name: 'Clar minimalista (Carto)', url: 'https://basemaps.cartocdn.com/light_nolabels/{z}/{x}/{y}.png', max: 19, attr: '© OpenStreetMap, © CARTO' },
  dark:      { name: 'Fosc minimalista (Carto)', url: 'https://basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}.png', max: 19, attr: '© OpenStreetMap, © CARTO' },
  none:      { name: 'Cap (color de fons)' }
};
const FONTS = ['Barlow Condensed', 'Bebas Neue', 'Oswald', 'Montserrat', 'Inter', 'Barlow', 'Playfair Display', 'Roboto Slab'];

const SCHEMA = [
 ['Mapa en 3D', [
  ['mode3d', 'Activa el mapa en 3D', 'check'],
  ['exag', 'Exageració del relleu', 'range', 1, 3, .05],
  ['pitch', 'Inclinació de la càmera (graus)', 'range', 8, 85, 1],
  ['dist', 'Distància de la càmera (km)', 'range', .5, 20, .1],
  ['fov', 'Angle de visió (graus)', 'range', 20, 75, 1],
  ['bearing', 'Orientació', 'select', { route: 'Darrere del caminant', north: 'Mirant al nord', fixed: 'Angle fix', orbit: 'Girant lentament' }],
  ['bearingDeg', 'Angle (0 = nord, 90 = est)', 'range', 0, 359, 1],
  ['orbitSpeed', 'Velocitat de gir (graus/s)', 'range', -20, 20, .5],
  ['skyTop', 'Cel (a dalt)', 'color'],
  ['skyBottom', 'Cel (horitzó)', 'color'],
  ['fog', 'Boira / atmosfera', 'range', 0, 1, .05],
  ['texRes', 'Detall del mapa en 3D', 'select', { 1024: 'Normal', 1536: 'Alt', 2048: 'Molt alt (més memòria)' }]
 ]],
 ['Panoràmica al cim (3D)', [
  ['pano', 'Mostra la panoràmica de 360° al cim (desmarca-ho per treure-la)', 'check'],
  ['panoWp', 'Waypoint on es fa', 'wpselect'],
  ['panoSec', 'Durada (s)', 'range', 4, 40, 1],
  ['panoTurn', 'Gir (graus)', 'range', 90, 720, 10],
  ['panoPitch', 'Mirada cap avall (graus)', 'range', 0, 30, .5],
  ['panoHeight', 'Altura de la càmera sobre el cim (m)', 'range', 30, 1500, 10],
  ['panoText', 'Rètol durant la panoràmica', 'text']
 ]],
 ['Mapa', [
  ['base', 'Capa de fons', 'select', Object.fromEntries(Object.entries(LAYERS).map(([k, v]) => [k, v.name]))],
  ['bgColor', 'Color de fons', 'color'],
  ['baseOpacity', 'Opacitat del mapa', 'range', 0, 1, .05],
  ['relleuOver', 'Ombrejat del relleu a sobre', 'range', 0, 1, .05],
  ['brightness', 'Brillantor', 'range', 40, 160, 5],
  ['contrast', 'Contrast', 'range', 40, 180, 5],
  ['saturate', 'Saturació', 'range', 0, 200, 5],
  ['tint', 'Tint de color', 'color'],
  ['tintAmt', 'Intensitat del tint', 'range', 0, 1, .05],
  ['vignette', 'Vinyeta', 'range', 0, 1, .05],
  ['background', 'Fons del vídeo', 'select', { map: 'Mapa', chroma: 'Croma (color pla)', transparent: 'Transparent (WebM alfa / PNG)' }],
  ['chroma', 'Color croma', 'color'],
  ['attribution', 'Mostra l’atribució del mapa', 'check']
 ]],
 ['Elements del mapa', [
  ['paths', 'Camins i corriols', 'check'],
  ['tracks', 'Pistes', 'check'],
  ['roads', 'Carreteres', 'check'],
  ['border', 'Frontera', 'check'],
  ['labPoble', 'Noms de pobles', 'check'],
  ['labPeak', 'Noms de cims', 'check'],
  ['labColl', 'Noms de colls', 'check'],
  ['labRefugi', 'Refugis', 'check'],
  ['labFont', 'Fonts', 'check'],
  ['labErmita', 'Ermites i esglésies', 'check'],
  ['labScale', 'Mida dels noms', 'range', .6, 2.2, .05],
  ['labDensity', 'Densitat de noms', 'range', .3, 2, .05],
  ['labTheme', 'Estil dels noms', 'select', { auto: 'Automàtic', dark: 'Text fosc, vora blanca', light: 'Text blanc, vora fosca' }]
 ]],
 ['Traç de la ruta', [
  ['lineW', 'Gruix de la línia', 'range', 1, 16, .5],
  ['casing', 'Vora de la línia', 'check'],
  ['casingColor', 'Color de la vora', 'color'],
  ['casingW', 'Gruix de la vora', 'range', 1, 10, .5],
  ['glow', 'Resplendor', 'range', 0, 30, 1],
  ['ghost', 'Ruta pendent en fantasma', 'range', 0, 1, .05],
  ['past', 'Dies ja fets', 'select', { color: 'Amb el seu color', dim: 'Atenuats', hide: 'Amagats' }],
  ['head', 'Marcador del caminant', 'select', { pulse: 'Punt amb pols', dot: 'Punt', ring: 'Anell', none: 'Cap' }],
  ['headSize', 'Mida del marcador', 'range', .5, 3, .1],
  ['headImg', 'Imatge del caminant', 'image'],
  ['carImg', 'Imatge del cotxe', 'image'],
  ['imgShape', 'Forma de la imatge', 'select', { circle: 'Rodona amb vora', free: 'Tal com és (PNG transparent)' }],
  ['imgBorder', 'Vora de la imatge', 'select', { white: 'Blanca', day: 'Color del dia' }],
  ['imgAnchor', 'Posició de la imatge', 'select', { center: 'Centrada al punt', bottom: 'A sobre del punt (com una agulla)' }],
  ['imgSize', 'Mida de la imatge', 'range', 1, 8, .1],
  ['car', 'Tram en cotxe', 'check'],
  ['carColor', 'Color del tram en cotxe', 'color'],
  ['carText', 'Text del tram en cotxe', 'text'],
  ['carSec', 'Durada del tram en cotxe (s)', 'range', 0, 15, .5]
 ]],
 ['Waypoints', [
  ['wpStyle', 'Estil', 'select', { pill: 'Etiqueta de color', text: 'Només text', dot: 'Només punt', none: 'Amagats' }],
  ['wpWhen', 'Quan es mostren', 'select', { reached: 'Quan s’hi arriba (i es queden)', current: 'Només els del dia', last: 'Només l’últim assolit', always: 'Tots des del principi' }],
  ['wpScale', 'Mida', 'range', .6, 2.5, .05],
  ['wpElev', 'Mostra l’altitud', 'check'],
  ['wpPop', 'Animació en arribar', 'check'],
  ['announce', 'Rètol gran en arribar', 'check'],
  ['announceSec', 'Durada del rètol (s)', 'range', 1, 8, .5],
  ['announcePos', 'Posició del rètol', 'select', { lower: 'Terç inferior', upper: 'Terç superior', center: 'Centre' }],
  ['wpPause', 'Pausa a cada waypoint (s)', 'range', 0, 5, .25],
  ['outroWp', 'Waypoints al resum final', 'select', { nights: 'Només on vau dormir', all: 'Tots', none: 'Cap' }]
 ]],
 ['Textos i dades', [
  ['font', 'Tipus de lletra dels títols', 'select', Object.fromEntries(FONTS.map(f => [f, f]))],
  ['fontText', 'Tipus de lletra del text', 'select', Object.fromEntries(FONTS.map(f => [f, f]))],
  ['textScale', 'Mida dels textos', 'range', .6, 2, .05],
  ['textColor', 'Color del text', 'color'],
  ['hud', 'Panell de dades', 'select', { bar: 'Franja', floating: 'Targeta flotant', minimal: 'Només text', none: 'Amagat' }],
  ['hudPos', 'Posició del panell', 'select', { bottom: 'A baix', top: 'A dalt' }],
  ['hudBg', 'Color del panell', 'color'],
  ['hudOpacity', 'Opacitat del panell', 'range', 0, 1, .05],
  ['dDay', 'Nom del dia', 'check'],
  ['dKmDay', 'Km del dia', 'check'],
  ['dKmTot', 'Km totals', 'check'],
  ['dAlt', 'Altitud actual', 'check'],
  ['dUp', 'Desnivell positiu del dia', 'check'],
  ['dProfile', 'Perfil d’altitud', 'check'],
  ['kmDec', 'Decimals dels km', 'select', { 0: '0', 1: '1', 2: '2' }],
  ['showTitle', 'Títol fix a la cantonada', 'check'],
  ['titleText', 'Títol', 'text'],
  ['subText', 'Subtítol', 'text']
 ]],
 ['Animació i càmera', [
  ['intro', 'Introducció', 'check'],
  ['introSec', 'Durada de la introducció (s)', 'range', 1, 12, .5],
  ['introTitle', 'Títol de la introducció', 'text'],
  ['introSub', 'Subtítol de la introducció', 'text'],
  ['cards', 'Rètol a l’inici de cada dia', 'select', { center: 'Centrat', lower: 'Terç inferior', none: 'Cap' }],
  ['cardSec', 'Durada del rètol del dia (s)', 'range', .5, 6, .25],
  ['timing', 'Velocitat', 'select', { perDay: 'Mateixa durada per dia', speed: 'Proporcional als km' }],
  ['secPerDay', 'Segons per dia', 'range', 3, 60, 1],
  ['kmPerSec', 'Km per segon', 'range', .2, 5, .1],
  ['ease', 'Accelera i frena entre waypoints', 'check'],
  ['camera', 'Càmera', 'select', { follow: 'Segueix el caminant', close: 'Molt a prop del caminant', day: 'Tot el dia sencer', all: 'Tota la ruta (fixa)' }],
  ['zoom', 'Zoom', 'range', .4, 3, .05],
  ['stab', 'Estabilitat de la càmera (km suavitzats)', 'range', .1, 4, .1],
  ['follow', 'Com de fort segueix', 'range', 0, 1, .05],
  ['transSec', 'Transició entre dies (s)', 'range', .3, 4, .1],
  ['dayIntro', 'Zoom d’entrada a cada dia (de la vista general al caminant)', 'check'],
  ['dayIntroSec', 'Durada del zoom d’entrada (s)', 'range', 1, 8, .25],
  ['dayOutro', 'Zoom de sortida a cada dia (s’allunya per veure el dia sencer)', 'check'],
  ['dayOutroSec', 'Durada del zoom de sortida (s)', 'range', 1, 8, .25],
  ['dayOv', 'Vista general de cada dia', 'select', { day: 'El dia sencer', all: 'Tota la ruta' }],
  ['outro', 'Final amb resum', 'check'],
  ['outroSec', 'Durada del final (s)', 'range', 1, 15, .5],
  ['outroText', 'Text del final', 'text']
 ]]
];
const DEFAULTS = {
  base: 'topo', bgColor: '#dfe6c8', baseOpacity: 1, relleuOver: 0, brightness: 100, contrast: 100, saturate: 100, tint: '#000000', tintAmt: 0, vignette: .25,
  background: 'map', chroma: '#00b140', attribution: true,
  paths: true, tracks: true, roads: true, border: true, labPoble: true, labPeak: true, labColl: true, labRefugi: true, labFont: false, labErmita: false, labScale: 1.45, labDensity: 1, labTheme: 'auto',
  lineW: 5, casing: true, casingColor: '#ffffff', casingW: 2, glow: 0, ghost: 0, past: 'color', head: 'pulse', headSize: 1, car: true, carColor: '#6b6f6c', carText: 'En cotxe de l’ADF', carSec: 5, headImg: '', carImg: '', imgShape: 'circle', imgBorder: 'white', imgAnchor: 'center', imgSize: 3, stab: 1.5,
  outroWp: 'nights', wpStyle: 'pill', wpWhen: 'reached', wpScale: 1.3, wpElev: false, wpPop: true, announce: false, announceSec: 3, announcePos: 'lower', wpPause: 0,
  font: 'Barlow Condensed', fontText: 'Barlow', textScale: 1, textColor: '#ffffff', hud: 'bar', hudPos: 'bottom', hudBg: '#101813', hudOpacity: .9,
  dDay: true, dKmDay: true, dKmTot: true, dAlt: true, dUp: false, dProfile: true, kmDec: '1', showTitle: false, titleText: 'Albanyà – Canigó', subText: '',
  intro: true, introSec: 4.5, introTitle: 'Albanyà – Canigó', introSub: '', cards: 'center', cardSec: 1.2, timing: 'perDay', secPerDay: 10, kmPerSec: 1.5, ease: false,
  dayIntro: true, dayIntroSec: 3, dayOutro: true, dayOutroSec: 3, dayOv: 'day', camera: 'follow', zoom: 1.4, follow: .55, transSec: 1, outro: true, outroSec: 4, outroText: '',
  mode3d: false, exag: 1.5, pitch: 32, dist: 4, fov: 40, bearing: 'route', bearingDeg: 320, orbitSpeed: 4, skyTop: '#6fa3d8', skyBottom: '#e6edf2', fog: .35, texRes: '1536', pano: true, panoWp: 'Pic del Canigó', panoSec: 14, panoTurn: 360, panoPitch: 7, panoHeight: 180, panoText: '',
  days: []
};
const PRESETS = {
  'Clàssic': {},
  'Satèl·lit': { base: 'sat', relleuOver: .25, saturate: 110, paths: false, tracks: false, roads: false, labTheme: 'light', casingColor: '#000000', casingW: 1.5, glow: 10, vignette: .35, hud: 'floating' },
  'Cinema fosc': { base: 'dark', relleuOver: .55, paths: false, tracks: false, roads: false, labTheme: 'light', labPeak: true, labColl: false, glow: 14, casing: false, lineW: 4, vignette: .5, hud: 'minimal', cards: 'lower', font: 'Bebas Neue', fontText: 'Montserrat', announce: true, wpStyle: 'dot', camera: 'close', zoom: 1.6 },
  'Paper': { base: 'relleu', tint: '#f0e2c4', tintAmt: .45, contrast: 90, paths: true, tracks: false, roads: false, labTheme: 'dark', hud: 'floating', hudBg: '#2b2118', font: 'Playfair Display', fontText: 'Roboto Slab', vignette: .3 },
  '3D dron': { mode3d: true, hud: 'floating', vignette: .2, labScale: 1.3, camera: 'follow', bearing: 'route', pitch: 32, dist: 4 },
  '3D satèl·lit': { mode3d: true, base: 'sat', relleuOver: .2, paths: false, tracks: false, roads: false, labTheme: 'light', casingColor: '#000000', hud: 'minimal', cards: 'lower', announce: true, pitch: 28, dist: 3.5, fog: .45 },
  'Croma per a muntatge': { background: 'chroma', hud: 'none', cards: 'none', intro: false, outro: false, wpStyle: 'pill', showTitle: false, attribution: false },
  'Només ruta (transparent)': { background: 'transparent', hud: 'none', cards: 'none', intro: false, outro: false, attribution: false, glow: 0 }
};
let S = load() || structuredClone(DEFAULTS);
function load() { try { const s = JSON.parse(localStorage.getItem('rcv-settings')); return s ? { ...structuredClone(DEFAULTS), ...s } : null } catch (e) { return null } }
function persist() { try { localStorage.setItem('rcv-settings', JSON.stringify(S)) } catch (e) {} }

// ---------------------------------------------------------------- data
let MAP, ROUTE, LINES = {}, LABELS = [], ELEV, EW, EH, OUT = null, OELEV = null;
const LOCAL = {};
const toLL = (x, y) => [MAP.proj.lon0 + x / (MAP.proj.m * MAP.proj.k), MAP.proj.lat1 - y / MAP.proj.m];
const toXY = (lon, lat) => [(lon - MAP.proj.lon0) * MAP.proj.m * MAP.proj.k, (MAP.proj.lat1 - lat) * MAP.proj.m];
function elevOut(x, y) {
  if (!OELEV) return 0; let gx = (x - OUT.x0) / OUT.res - .5, gy = (y - OUT.y0) / OUT.res - .5; gx = Math.max(0, Math.min(OUT.nx - 1.001, gx)); gy = Math.max(0, Math.min(OUT.ny - 1.001, gy));
  const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, k = j * OUT.nx + i, n = OUT.nx;
  return OELEV[k] * (1 - fx) * (1 - fy) + OELEV[k + 1] * fx * (1 - fy) + OELEV[k + n] * (1 - fx) * fy + OELEV[k + n + 1] * fx * fy;
}
const inCore = (x, y) => x >= 0 && y >= 0 && x <= MAP.W && y <= MAP.H;
function elev(x, y) {
  if (OELEV && !inCore(x, y)) return elevOut(x, y);
  let gx = x / 25 - .5, gy = y / 25 - .5; gx = Math.max(0, Math.min(EW - 1.001, gx)); gy = Math.max(0, Math.min(EH - 1.001, gy));
  const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, k = j * EW + i;
  return ELEV[k] * (1 - fx) * (1 - fy) + ELEV[k + 1] * fx * (1 - fy) + ELEV[k + EW] * (1 - fx) * fy + ELEV[k + EW + 1] * fx * fy;
}
let HM, HMW, HMH;
function buildHMax() {
  const c = 20; HMW = Math.ceil(EW / c); HMH = Math.ceil(EH / c); const m = new Float32Array(HMW * HMH);
  for (let j = 0; j < EH; j++) for (let i = 0; i < EW; i++) { const k = ((j / c) | 0) * HMW + ((i / c) | 0), z = ELEV[j * EW + i]; if (z > m[k]) m[k] = z }
  HM = new Float32Array(HMW * HMH);
  for (let j = 0; j < HMH; j++) for (let i = 0; i < HMW; i++) { let v = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const x = i + a, y = j + b; if (x >= 0 && y >= 0 && x < HMW && y < HMH && m[y * HMW + x] > v) v = m[y * HMW + x] } HM[j * HMW + i] = v }
}
function hmax(x, y) { if (!inCore(x, y)) return elevOut(x, y) + 40; let gx = x / 500 - .5, gy = y / 500 - .5; gx = Math.max(0, Math.min(HMW - 1.001, gx)); gy = Math.max(0, Math.min(HMH - 1.001, gy)); const i = gx | 0, j = gy | 0, fx = gx - i, fy = gy - j, k = j * HMW + i; return HM[k] * (1 - fx) * (1 - fy) + HM[k + 1] * fx * (1 - fy) + HM[k + HMW] * (1 - fx) * fy + HM[k + HMW + 1] * fx * fy }
const imgLoad = src => new Promise(r => { const im = new Image(); im.onload = () => r(im); im.onerror = () => r(null); im.src = src });
async function loadLocal(name) {
  if (LOCAL[name]) return LOCAL[name];
  const [T, tw, th] = MAP.tiles, res = MAP.res, dir = LAYERS[name].local, tiles = [];
  const ov = await imgLoad(dir + 'overview.jpg'), outer = OUT ? await imgLoad(dir + 'outer.jpg') : null;
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) tiles.push({ x: i * tw * res, y: j * th * res, w: Math.min(tw, MAP.nx - i * tw) * res, h: Math.min(th, MAP.ny - j * th) * res, p: imgLoad(dir + `t${j}${i}.jpg`) });
  for (const t of tiles) t.im = await t.p;
  return LOCAL[name] = { ov, tiles, outer };
}
function decodeLines() {
  for (const k in MAP.lines) LINES[k] = MAP.lines[k].map(a => {
    const p = new Float32Array(a.length); let x = 0, y = 0, x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (let i = 0; i < a.length; i += 2) { x += a[i]; y += a[i + 1]; p[i] = x; p[i + 1] = y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y }
    return { p, b: [x0, y0, x1, y1] };
  });
}

// ---------------------------------------------------------------- route model
const legPts = s => { const a = s.split(',').map(Number), o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o };
let DAYS = [];   // per-day computed data
function computeDays() {
  DAYS = []; let prev = [ROUTE.start.x, ROUTE.start.y], prevName = ROUTE.start.n || '';
  ROUTE.days.forEach((d, i) => {
    const line = [prev];
    for (const p of d.pts) { const l = legPts(p.leg); for (let k = 1; k < l.length; k++) line.push(l[k]) }
    // resample every 15 m
    const D = [0], X = [line[0][0]], Y = [line[0][1]]; let acc = 0;
    for (let k = 1; k < line.length; k++) {
      const [ax, ay] = line[k - 1], [bx, by] = line[k], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 15));
      for (let j = 1; j <= n; j++) { acc += L / n; D.push(acc); X.push(ax + (bx - ax) * j / n); Y.push(ay + (by - ay) * j / n) }
    }
    const Z = X.map((x, k) => elev(x, Y[k]));
    const UP = [0]; let up = 0, dn = 0, ref = Z[0];
    for (let k = 1; k < Z.length; k++) { const z = Z[k]; if (z - ref > 6) { up += z - ref; ref = z } else if (ref - z > 6) { dn += ref - z; ref = z } UP.push(up) }
    // waypoints with distances (walk the legs)
    const wps = []; let dist = 0, pp = prev, ci = 0;
    for (const p of d.pts) { const l = legPts(p.leg); for (let k = 1; k < l.length; k++) { dist += Math.hypot(l[k][0] - pp[0], l[k][1] - pp[1]); pp = l[k] } if (p.n) wps.push({ n: p.n, d: dist, x: p.x, y: p.y, z: elev(p.x, p.y) }) }
    const last = d.pts[d.pts.length - 1];
    DAYS.push({ i, line, D, X, Y, Z, UP, len: acc, up, dn, mx: Math.max(...Z), mn: Math.min(...Z), wps, from: prevName, to: last?.n || '', bbox: bbox(line, 0) });
    prev = line[line.length - 1]; prevName = last?.n || prevName;
  });
  SMC.clear(); mkCar();
  while (S.days.length < DAYS.length) S.days.push({});
  DAYS.forEach((d, i) => { const s = S.days[i]; s.color ??= DEF_COLORS[i % DEF_COLORS.length]; s.on ??= true; s.title ??= ''; s.sub ??= '' });
}
const dayColor = i => S.days[i]?.color || DEF_COLORS[i % DEF_COLORS.length];
const dayTitle = i => S.days[i]?.title || `Dia ${i + 1}`;
const daySub = i => S.days[i]?.sub || `${DAYS[i].from || 'Sortida'} → ${DAYS[i].to || 'Final'}`;
function bbox(pts, pad) { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } return [x0 - pad, y0 - pad, x1 + pad, y1 + pad] }
const carPts = () => ROUTE.car ? legPts(ROUTE.car) : [];
let CAR = null;
function mkCar() {
  const line = carPts(); if (line.length < 2) return CAR = null;
  const D = [0], X = [line[0][0]], Y = [line[0][1]]; let acc = 0;
  for (let k = 1; k < line.length; k++) { const [ax, ay] = line[k - 1], [bx, by] = line[k], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(L / 15)); for (let j = 1; j <= n; j++) { acc += L / n; D.push(acc); X.push(ax + (bx - ax) * j / n); Y.push(ay + (by - ay) * j / n) } }
  const Z = X.map((x, k) => elev(x, Y[k]));
  CAR = { i: 'car', line, D, X, Y, Z, UP: Z.map(() => 0), len: acc, up: 0, dn: 0, mx: Math.max(...Z), mn: Math.min(...Z), wps: [], from: ROUTE.carFrom || '', to: ROUTE.start.n || '', bbox: bbox(line, 0) };
}
// heavily smoothed track for a steady camera
const SMC = new Map();
function smooth(d) {
  const key = d.i + ':' + S.stab; let o = SMC.get(key); if (o) return o;
  const n = d.X.length, r = Math.max(1, Math.round(S.stab * 1000 / 15 / 3));
  const box = A => { const P = new Float64Array(n + 1); for (let i = 0; i < n; i++) P[i + 1] = P[i] + A[i]; const O = new Float64Array(n); for (let i = 0; i < n; i++) { const a = Math.max(0, i - r), b = Math.min(n - 1, i + r); O[i] = (P[b + 1] - P[a]) / (b - a + 1) } return O };
  const b3 = A => box(box(box(A)));
  const SX = b3(d.X), SY = b3(d.Y), SZ = b3(d.Z); let HX = new Float64Array(n), HY = new Float64Array(n);
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 2 * r), b = Math.min(n - 1, i + 2 * r); HX[i] = SX[b] - SX[a]; HY[i] = SY[b] - SY[a] }
  HX = b3(HX); HY = b3(HY);
  const HA = new Float64Array(n); let prev = 0;
  for (let i = 0; i < n; i++) { let a = Math.atan2(HY[i], HX[i]); if (i) { while (a - prev > Math.PI) a -= 2 * Math.PI; while (a - prev < -Math.PI) a += 2 * Math.PI } HA[i] = prev = a }
  o = { SX, SY, SZ, HA: b3(b3(HA)) }; SMC.set(key, o); return o;
}
function sAt(d, dist) {
  const A = smooth(d), D = d.D, n = D.length; let lo, hi, f;
  if (dist <= 0) { lo = hi = 0; f = 0 } else if (dist >= d.len) { lo = hi = n - 1; f = 0 } else { lo = 0; hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] < dist) lo = m; else hi = m } f = (dist - D[lo]) / (D[hi] - D[lo] || 1) }
  const L = k => A[k][lo] + (A[k][hi] - A[k][lo]) * f, a = L('HA');
  return { x: L('SX'), y: L('SY'), z: L('SZ'), hx: Math.cos(a), hy: Math.sin(a) };
}
function posAt(day, d) {  // position at distance d along day
  const D = day.D; if (d <= 0) return [day.X[0], day.Y[0], 0]; if (d >= day.len) { const n = D.length - 1; return [day.X[n], day.Y[n], n] }
  let lo = 0, hi = D.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] < d) lo = m; else hi = m }
  const f = (d - D[lo]) / (D[hi] - D[lo] || 1); return [day.X[lo] + (day.X[hi] - day.X[lo]) * f, day.Y[lo] + (day.Y[hi] - day.Y[lo]) * f, f < .5 ? lo : hi];
}

// ---------------------------------------------------------------- timeline
let TL;
function buildTL() {
  const segs = []; let t = 0;
  const intro = S.intro ? S.introSec : 0;
  if (intro) segs.push({ type: 'intro', t0: 0, t1: intro }); t = intro;
  if (S.car && CAR && S.carSec > 0) { const card = Math.max(S.transSec, S.cards !== 'none' ? S.cardSec : 0); segs.push({ type: 'car', day: CAR, t0: t, card, kf: [[0, 0], [S.carSec, CAR.len]], t1: t + card + S.carSec }); t += card + S.carSec }
  const on = DAYS.filter(d => S.days[d.i].on && d.len > 0);
  for (const d of on) {
    const introDur = S.dayIntro ? S.dayIntroSec : 0, outroDur = S.dayOutro ? S.dayOutroSec : 0;
    const card = Math.max(S.transSec, S.cards !== 'none' ? S.cardSec : 0, introDur);
    const move = S.timing === 'perDay' ? S.secPerDay : Math.max(1, d.len / 1000 / S.kmPerSec);
    // keyframes distance(t) with pauses
    const kf = [[0, 0]]; let tt = 0, pd = 0;
    let pano = null; const pn = (S.panoWp || '').trim().toLowerCase();
    for (const w of d.wps) { if (w.d <= 0 || w.d >= d.len - 1) continue; tt += move * (w.d - pd) / d.len; kf.push([tt, w.d]); if (S.wpPause > 0) { tt += S.wpPause; kf.push([tt, w.d]) } if (S.mode3d && S.pano && pn && w.n.trim().toLowerCase() === pn && !pano) { pano = { ta: tt, tb: tt + S.panoSec, w }; tt += S.panoSec; kf.push([tt, w.d]) } pd = w.d }
    tt += move * (d.len - pd) / d.len; kf.push([tt, d.len]);
    if (S.wpPause > 0 && d.wps.length && d.wps[d.wps.length - 1].d >= d.len - 1) { tt += S.wpPause; kf.push([tt, d.len]) }
    segs.push({ type: 'day', day: d, t0: t, card, kf, pano, introDur, outroDur, t1: t + card + tt + outroDur }); t += card + tt + outroDur;
  }
  if (S.outro) { segs.push({ type: 'outro', t0: t, t1: t + S.outroSec }); t += S.outroSec }
  TL = { segs, total: Math.max(t, .1), on };
}
const ease = x => x < .5 ? 2 * x * x : 1 - (-2 * x + 2) ** 2 / 2;
function distAt(seg, lt) {
  const kf = seg.kf; if (lt <= 0) return 0;
  for (let i = 1; i < kf.length; i++) if (lt <= kf[i][0]) { const [ta, da] = kf[i - 1], [tb, db] = kf[i]; let f = (lt - ta) / (tb - ta || 1); if (S.ease) f = ease(f); return da + (db - da) * f }
  return kf[kf.length - 1][1];
}
function stateAt(t) {
  t = Math.max(0, Math.min(TL.total, t));
  for (const s of TL.segs) if (t < s.t1 || s === TL.segs[TL.segs.length - 1]) {
    if (s.type === 'day' || s.type === 'car') { const lt = t - s.t0 - s.card; return { seg: s, type: s.type, day: s.day, lt: t - s.t0, mt: lt, dist: distAt(s, lt), t } }
    return { seg: s, type: s.type, lt: t - s.t0, t };
  }
}

// ---------------------------------------------------------------- camera
const lerpV = (a, b, f) => ({ cx: a.cx + (b.cx - a.cx) * f, cy: a.cy + (b.cy - a.cy) * f, s: Math.exp(Math.log(a.s) + (Math.log(b.s) - Math.log(a.s)) * f) });
function fit(b, W, H, pad) { return { cx: (b[0] + b[2]) / 2, cy: (b[1] + b[3]) / 2, s: Math.min((W - pad * 2) / (b[2] - b[0] || 1), (H - pad * 2) / (b[3] - b[1] || 1)) } }
function frameBox(W, H) {  // usable area (excluding HUD)
  const h = hudH(W, H), top = S.hudPos === 'top' && S.hud !== 'none' && S.hud !== 'minimal' ? h : 0, bot = S.hudPos === 'bottom' && S.hud !== 'none' && S.hud !== 'minimal' ? h : 0;
  return { top, bot, h: H - top - bot };
}
function shiftV(v, W, H) { const fb = frameBox(W, H); return { ...v, cy: v.cy + (fb.bot - fb.top) / 2 / v.s } }
function allView(W, H) { const pts = [...carPts(), ...TL.on.flatMap(d => d.line)]; const fb = frameBox(W, H); return shiftV(fit(bbox(pts, 600), W, fb.h, Math.min(W, H) * .06), W, H) }
function outroCardW(W, H) { const tu = Math.min(W, H) / 720 * S.textScale; return W > H * 1.1 ? Math.min(W * .42, 520 * tu) : 0 }
function outroView(W, H) { const cw = outroCardW(W, H); if (!cw) { const tu = Math.min(W, H) / 720 * S.textScale, ch = 150 * tu + TL.on.length * 30 * tu, pts = [...carPts(), ...TL.on.flatMap(d => d.line)], fb = frameBox(W, H), v = fit(bbox(pts, 600), W, fb.h - ch - 30 * tu, Math.min(W, H) * .06); v.cy += (ch + 30 * tu) / 2 / v.s; return shiftV(v, W, H) } const pts = [...carPts(), ...TL.on.flatMap(d => d.line)], fb = frameBox(W, H), v = fit(bbox(pts, 600), W - cw - 40, fb.h, Math.min(W, H) * .06); v.cx += (cw + 40) / 2 / v.s; return shiftV(v, W, H) }
function dayView(d, W, H) { const fb = frameBox(W, H); const v = fit(d.bbox, W, fb.h, Math.min(W, H) * .08); v.s = Math.min(v.s, Math.min(W, H) / 720 * .6); return shiftV(v, W, H) }
function camAt(d, dist, W, H) {
  const mode = S.camera, u = Math.min(W, H) / 720;
  if (mode === 'all') return allView(W, H);
  const dv = dayView(d, W, H); if (mode === 'day') return dv;
  const fb = frameBox(W, H), sm = sAt(d, dist), [hx, hy] = posAt(d, dist);
  const s = mode === 'close' ? u * .5 * S.zoom : dv.s * S.zoom, f = mode === 'close' ? 1 : S.follow;
  const base = { cx: dv.cx, cy: dv.cy - (fb.bot - fb.top) / 2 / dv.s };
  let cx = base.cx + (sm.x - base.cx) * f, cy = base.cy + (sm.y - base.cy) * f;
  const soft = (d, m) => { const a = Math.abs(d), k = m * .6; return a <= k ? d : Math.sign(d) * (k + (m - k) * Math.tanh((a - k) / (m - k))) };
  cx = hx + soft(cx - hx, W * .38 / s); cy = hy + soft(cy - hy, fb.h * .38 / s);
  return shiftV({ cx, cy, s }, W, H);
}
const isMove = s => s.type === 'day' || s.type === 'car';
function prevMove(seg) { for (let k = TL.segs.indexOf(seg) - 1; k >= 0; k--) if (isMove(TL.segs[k])) return TL.segs[k]; return null }
const firstMove = () => TL.segs.find(isMove), lastMove = () => [...TL.segs].reverse().find(isMove);
const introF = st => { const dur = st.seg.t1 - st.seg.t0; return ease(Math.max(0, Math.min(1, (st.lt - dur * .4) / (dur * .6)))) };
const ovView2 = (d, W, H) => S.dayOv === 'all' ? allView(W, H) : dayView(d, W, H);
const segEnd2 = (seg, W, H) => seg.outroDur ? ovView2(seg.day, W, H) : camAt(seg.day, seg.day.len, W, H);
function viewAt(st, W, H) {
  const all = allView(W, H);
  if (st.type === 'intro') { const fm = firstMove(); return fm ? lerpV(all, camAt(fm.day, 0, W, H), introF(st)) : all }
  if (st.type === 'outro') { const L = lastMove(); return lerpV(L ? segEnd2(L, W, H) : all, outroView(W, H), ease(Math.min(1, st.lt / Math.min(1.8, S.outroSec * .5)))) }
  const d = st.day, seg = st.seg, tr = Math.min(S.transSec, seg.card);
  const fromV = () => { const p = prevMove(seg); return p ? segEnd2(p, W, H) : S.intro ? viewAt({ type: 'intro', lt: 1e9, seg: TL.segs[0] }, W, H) : camAt(d, 0, W, H) };
  if (seg.introDur && st.lt < seg.card) { const a = seg.card * .35, ov = ovView2(d, W, H); return st.lt < a ? lerpV(fromV(), ov, ease(st.lt / a)) : lerpV(ov, camAt(d, 0, W, H), ease((st.lt - a) / (seg.card - a))) }
  if (st.lt < tr) return lerpV(fromV(), camAt(d, 0, W, H), ease(st.lt / tr));
  if (st.lt < seg.card) return camAt(d, 0, W, H);
  const endT = seg.kf[seg.kf.length - 1][0];
  if (seg.outroDur && st.mt > endT) return lerpV(camAt(d, d.len, W, H), ovView2(d, W, H), ease(Math.min(1, (st.mt - endT) / Math.min(seg.outroDur, 2.2))));
  return camAt(d, st.dist, W, H);
}

// ---------------------------------------------------------------- web tiles
const tileCache = new Map();
function tileImg(url) {
  let e = tileCache.get(url); if (e) { e.used = performance.now(); return e }
  e = { im: new Image(), ok: false, done: false, used: performance.now() }; e.im.crossOrigin = 'anonymous';
  e.p = new Promise(r => { e.im.onload = () => { e.ok = true; e.done = true; r(); onTile() }; e.im.onerror = () => { e.done = true; r() } });
  e.im.src = url; tileCache.set(url, e);
  if (tileCache.size > 900) { const arr = [...tileCache.entries()].sort((a, b) => a[1].used - b[1].used); for (let i = 0; i < 200; i++) tileCache.delete(arr[i][0]) }
  return e;
}
let onTile = () => {};
const lon2t = (lon, z) => (lon + 180) / 360 * 2 ** z;
const lat2t = (lat, z) => { const r = lat * Math.PI / 180; return (1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z };
const t2lat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;
function webTiles(layer, v, W, H) {
  const L = LAYERS[layer], x0 = v.cx - W / 2 / v.s, x1 = v.cx + W / 2 / v.s, y0 = v.cy - H / 2 / v.s, y1 = v.cy + H / 2 / v.s;
  const [lonW, latN] = toLL(x0, y0), [lonE, latS] = toLL(x1, y1), lat = (latN + latS) / 2;
  const mpp = 1 / v.s, z = Math.max(3, Math.min(L.max, Math.ceil(Math.log2(156543.034 * Math.cos(lat * Math.PI / 180) / mpp) - .35)));
  const tx0 = Math.floor(lon2t(lonW, z)), tx1 = Math.floor(lon2t(lonE, z)), ty0 = Math.floor(lat2t(latN, z)), ty1 = Math.floor(lat2t(latS, z)), out = [];
  for (let ty = ty0; ty <= ty1; ty++) for (let tx = tx0; tx <= tx1; tx++) {
    const lw = tx / 2 ** z * 360 - 180, le = (tx + 1) / 2 ** z * 360 - 180, ln = t2lat(ty, z), ls = t2lat(ty + 1, z);
    const [ax, ay] = toXY(lw, ln), [bx, by] = toXY(le, ls);
    out.push({ url: L.url.replace('{z}', z).replace('{x}', tx).replace('{y}', ty), ax, ay, bx, by, z, tx, ty });
  }
  return out;
}
function drawWeb(g, layer, v, W, H) {
  const ox = W / 2 - v.cx * v.s, oy = H / 2 - v.cy * v.s;
  for (const t of webTiles(layer, v, W, H)) {
    const e = tileImg(t.url);
    if (e.ok) g.drawImage(e.im, ox + t.ax * v.s, oy + t.ay * v.s, (t.bx - t.ax) * v.s + .6, (t.by - t.ay) * v.s + .6);
    else { // fallback: parent tile part
      for (let up = 1; up <= 4; up++) { const z = t.z - up, px = t.tx >> up, py = t.ty >> up, pe = tileCache.get(LAYERS[layer].url.replace('{z}', z).replace('{x}', px).replace('{y}', py)); if (pe && pe.ok) { const n = 1 << up, sx = (t.tx - px * n) * 256 / n, sy = (t.ty - py * n) * 256 / n; g.drawImage(pe.im, sx, sy, 256 / n, 256 / n, ox + t.ax * v.s, oy + t.ay * v.s, (t.bx - t.ax) * v.s + .6, (t.by - t.ay) * v.s + .6); break } }
    }
  }
}
async function ensureTiles(v, W, H) {
  if (S.background !== 'map' || !LAYERS[S.base].url) return;
  const ps = webTiles(S.base, v, W, H).map(t => tileImg(t.url).p);
  await Promise.race([Promise.all(ps), new Promise(r => setTimeout(r, 15000))]);
}
function drawLocal(g, name, v, W, H) {
  const L = LOCAL[name]; if (!L) return; const s = v.s, ox = W / 2 - v.cx * s, oy = H / 2 - v.cy * s;
  const x0 = v.cx - W / 2 / s, x1 = v.cx + W / 2 / s, y0 = v.cy - H / 2 / s, y1 = v.cy + H / 2 / s;
  if (L.outer && (x0 < 0 || y0 < 0 || x1 > MAP.W || y1 > MAP.H)) g.drawImage(L.outer, ox + OUT.x0 * s, oy + OUT.y0 * s, OUT.W * s, OUT.H * s);
  if (s * MAP.res < .45 && L.ov) { g.drawImage(L.ov, ox, oy, MAP.W * s, MAP.H * s); return }
  for (const t of L.tiles) { if (t.x > x1 || t.x + t.w < x0 || t.y > y1 || t.y + t.h < y0 || !t.im) continue; g.drawImage(t.im, ox + t.x * s, oy + t.y * s, t.w * s + .6, t.h * s + .6) }
}

// ---------------------------------------------------------------- drawing helpers
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath() }
const hex2rgba = (h, a) => { const n = parseInt(h.slice(1), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})` };
const fmtKm = m => (m / 1000).toLocaleString('ca', { minimumFractionDigits: +S.kmDec, maximumFractionDigits: +S.kmDec });
const fmtInt = n => Math.round(n).toLocaleString('ca');
const F = (w, px, fam) => `${w} ${px}px "${fam}"`;
function hudH(W, H) { const u = Math.min(W, H) / 720 * S.textScale; if (S.hud === 'none' || S.hud === 'minimal') return 0; return (S.dProfile ? (W < H ? 250 : 170) : 92) * u }
function darkBase() { return S.labTheme === 'light' || (S.labTheme === 'auto' && ['sat', 'dark'].includes(S.base)) }

function drawVectors(g, v, W, H, u) {
  const s = v.s, ox = W / 2 - v.cx * s, oy = H / 2 - v.cy * s, x0 = v.cx - W / 2 / s, x1 = v.cx + W / 2 / s, y0 = v.cy - H / 2 / s, y1 = v.cy + H / 2 / s, ms = s / u;
  const st = { border: [2.2, '#7d3c98', [8, 4, 2, 4]], track: [1.4, '#7a4b22', [6, 3]], path: [1.5, '#b3261e', [2.5, 2.5]], minor: [2.4, '#fffdf5', null, '#8c8577', 3.6], main: [3.6, '#f2b84b', null, '#8a5a1a', 5.4] };
  const want = { border: S.border, track: S.tracks && ms > .03, path: S.paths && ms > .03, minor: S.roads && ms > .025, main: S.roads };
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (const k of ['border', 'track', 'path', 'minor', 'main']) {
    if (!want[k]) continue; const [w0, c, dash, cas, cw] = st[k], sc = Math.min(1.25, Math.max(.6, ms * 12)) * u;
    const pass = (col, w, ds) => { g.beginPath(); for (const l of LINES[k]) { const b = l.b; if (b[0] > x1 || b[2] < x0 || b[1] > y1 || b[3] < y0) continue; const p = l.p; g.moveTo(ox + p[0] * s, oy + p[1] * s); for (let i = 2; i < p.length; i += 2) g.lineTo(ox + p[i] * s, oy + p[i + 1] * s) } g.strokeStyle = col; g.lineWidth = w; g.setLineDash(ds ? ds.map(d => d * sc) : []); g.stroke() };
    if (cas && ms > .04) pass(cas, cw * sc, null); pass(c, w0 * sc, dash);
  }
  g.setLineDash([]);
}
const LT = { ciutat: ['labPoble', .0015, -1, 700, 16], mar: ['labPoble', 0, -2, 500, 18], vila: ['labPoble', .006, 0, 600, 14], poble: ['labPoble', .012, 0, 600, 15], refugi: ['labRefugi', .02, 1, 600, 13], cim: ['labPeak', .012, 2, 500, 12.5], peak: ['labPeak', .035, 2, 500, 12.5], coll: ['labColl', .06, 3, 500, 12], ermita: ['labErmita', .09, 4, 500, 12], font: ['labFont', .1, 5, 500, 12] };
const LCOL = { ciutat: '#111', vila: '#1d1d1b', cim: '#4a2d14', mar: '#2a6a9a', poble: '#1d1d1b', refugi: '#9d1c1c', peak: '#4a2d14', coll: '#4a2d14', font: '#1b5d97', ermita: '#3a3a3a' };
function drawLabels(g, v, W, H, u, boxes) {
  const s = v.s, ox = W / 2 - v.cx * s, oy = H / 2 - v.cy * s, lu = u * S.labScale, ms = s / lu * S.labDensity, light = darkBase(), cand = [];
  for (const l of LABELS) {
    const t = LT[l.t]; if (!t || !S[t[0]]) continue; let need = t[1]; if ((l.t === 'peak' || l.t === 'cim') && l.e > 2400) need = .008; else if ((l.t === 'peak' || l.t === 'cim') && l.e > 1500) need = .022; if (ms < need) continue;
    const x = ox + l.x * s, y = oy + l.y * s; if (x < -50 || y < -20 || x > W + 50 || y > H + 20) continue; cand.push([t[2] - (l.e || 0) / 4000, l, x, y, t]);
  }
  cand.sort((a, b) => a[0] - b[0]);
  g.textBaseline = 'middle';
  for (const [, l, x, y, t] of cand) {
    const txt = l.t === 'peak' || l.t === 'coll' || l.t === 'cim' ? `${l.n} ${l.e}` : l.n; g.font = (l.t === 'coll' || l.t === 'mar' ? 'italic ' : '') + F(t[3], t[4] * lu, S.fontText);
    const w = g.measureText(txt).width, h = 14 * lu, bx = x + 7 * lu, by = y - h / 2;
    if (boxes.some(b => bx < b[2] && bx + w > b[0] && by < b[3] && by + h > b[1])) continue; boxes.push([x - 6 * lu, by - 2, bx + w + 2, by + h + 2]);
    sym(g, l.t, x, y, lu, light);
    g.lineWidth = 3.2 * lu; g.lineJoin = 'round'; g.strokeStyle = light ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)'; g.fillStyle = light ? '#fff' : LCOL[l.t];
    g.strokeText(txt, bx, y); g.fillText(txt, bx, y);
  }
}
function sym(g, t, x, y, u, light) {
  g.save(); g.translate(x, y); g.scale(u, u); g.lineWidth = 1.5; const ink = light ? '#fff' : '#4a2d14', edge = light ? '#000' : '#fff';
  if (t === 'cim') t = 'peak'; if (t === 'vila') t = 'poble'; if (t === 'mar') { g.restore(); return }
  if (t === 'ciutat') { g.fillStyle = light ? '#fff' : '#111'; g.fillRect(-4.5, -4.5, 9, 9); g.strokeStyle = edge; g.strokeRect(-4.5, -4.5, 9, 9) }
  else if (t === 'peak') { g.beginPath(); g.moveTo(0, -5); g.lineTo(4.5, 3.5); g.lineTo(-4.5, 3.5); g.closePath(); g.fillStyle = ink; g.fill() }
  else if (t === 'coll') { g.strokeStyle = ink; g.lineWidth = 1.6; g.beginPath(); g.arc(-6, 0, 4.5, -.9, .9); g.stroke(); g.beginPath(); g.arc(6, 0, 4.5, Math.PI - .9, Math.PI + .9); g.stroke() }
  else if (t === 'poble') { g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fillStyle = light ? '#fff' : '#1d1d1b'; g.fill(); g.strokeStyle = edge; g.stroke() }
  else if (t === 'refugi') { g.beginPath(); g.moveTo(-5, 4); g.lineTo(-5, -1); g.lineTo(0, -6); g.lineTo(5, -1); g.lineTo(5, 4); g.closePath(); g.fillStyle = '#c62828'; g.fill(); g.strokeStyle = '#fff'; g.stroke() }
  else if (t === 'font') { g.beginPath(); g.arc(0, 0, 3.5, 0, 7); g.fillStyle = '#1e88e5'; g.fill(); g.strokeStyle = '#fff'; g.stroke() }
  else if (t === 'ermita') { g.strokeStyle = ink; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -5); g.lineTo(0, 5); g.moveTo(-3.5, -1.5); g.lineTo(3.5, -1.5); g.stroke() }
  g.restore();
}
function strokePath(g, pts, P) { g.beginPath(); let pen = false; const step = P.D ? 2 : 1; for (let i = 0; i < pts.length; i += (i + step < pts.length ? step : 1)) { const [x, y] = P(pts[i][0], pts[i][1]); if (x < -5e4) { pen = false; continue } if (pen) g.lineTo(x, y); else { g.moveTo(x, y); pen = true } if (i === pts.length - 1) break } }
function routeLine(g, pts, color, P, u, alpha = 1, dash = null) {
  if (pts.length < 2) return; g.save(); g.globalAlpha = alpha; g.lineCap = 'round'; g.lineJoin = 'round';
  if (S.casing) { strokePath(g, pts, P); g.strokeStyle = S.casingColor; g.lineWidth = (S.lineW + S.casingW * 2) * u; g.setLineDash(dash ? dash.map(d => d * u) : []); g.stroke() }
  if (S.glow > 0) { g.shadowColor = color; g.shadowBlur = S.glow * u }
  strokePath(g, pts, P); g.strokeStyle = color; g.lineWidth = S.lineW * u; g.setLineDash(dash ? dash.map(d => d * u) : []); g.stroke(); g.restore();
}
function lineUpTo(d, dist) { const [x, y, i] = posAt(d, dist); const o = []; for (let k = 0; k <= Math.min(i, d.X.length - 1); k++) { if (d.D[k] > dist) break; o.push([d.X[k], d.Y[k]]) } o.push([x, y]); return o }

// ---------------------------------------------------------------- frame
function carFrac(st) { const hasSeg = TL.segs.some(s => s.type === 'car'); if (st.type === 'intro') return hasSeg ? 0 : Math.min(1, Math.max(0, (st.lt - .6) / Math.max(.5, st.seg.t1 - 1.6))); if (st.type === 'car') return st.dist / st.day.len; return 1 }
function paintBase(g, v, W, H, u) {
  g.fillStyle = S.bgColor; g.fillRect(0, 0, W, H);
  const filt = `brightness(${S.brightness}%) contrast(${S.contrast}%) saturate(${S.saturate}%)`;
  g.save(); g.globalAlpha = S.baseOpacity; if (filt !== 'brightness(100%) contrast(100%) saturate(100%)') g.filter = filt;
  if (LAYERS[S.base].local) drawLocal(g, S.base, v, W, H); else if (LAYERS[S.base].url) drawWeb(g, S.base, v, W, H);
  g.restore();
  if (S.relleuOver > 0) { g.save(); g.globalCompositeOperation = 'multiply'; g.globalAlpha = S.relleuOver; drawLocal(g, 'relleu', v, W, H); g.restore() }
  if (S.tintAmt > 0) { g.save(); g.globalCompositeOperation = 'color'; g.globalAlpha = S.tintAmt; g.fillStyle = S.tint; g.fillRect(0, 0, W, H); g.restore() }
  drawVectors(g, v, W, H, u);
}
function renderFrame(g, W, H, t) {
  const st = stateAt(t), u = Math.min(W, H) / 720, tu = u * S.textScale;
  g.save(); g.clearRect(0, 0, W, H);
  const cur = st.type === 'day' || st.type === 'car' ? st.day : null, curIdx = st.type === 'day' ? TL.on.indexOf(cur) : (st.type === 'outro' ? TL.on.length : -1);
  const car = carPts(), start = TL.on[0]?.line[0];
  let P, v = null, mapOn = S.background === 'map';
  if (S.mode3d && window.THREE) { P = render3D(g, W, H, st, t, curIdx); mapOn = true }
  else {
    v = viewAt(st, W, H); const s = v.s, ox = W / 2 - v.cx * s, oy = H / 2 - v.cy * s;
    if (S.background === 'chroma') { g.fillStyle = S.chroma; g.fillRect(0, 0, W, H) }
    else if (mapOn) paintBase(g, v, W, H, u);
    P = (x, y) => [ox + x * s, oy + y * s];
  }
  const pw = S.mode3d && window.THREE ? (panoInfo(st)?.w || 0) : 0;
  if (S.car && CAR) { const f = carFrac(st); if (f > 0) routeLine(g, f >= 1 ? CAR.line : lineUpTo(CAR, f * CAR.len), S.carColor, P, u, 1 - pw * .85, [10, 7]) }
  if (S.ghost > 0) for (const d of TL.on) if (TL.on.indexOf(d) >= curIdx) routeLine(g, d.line, dayColor(d.i), P, u, S.ghost * .5);
  TL.on.forEach((d, k) => {
    if (k < curIdx) { if (S.past === 'hide' && st.type !== 'outro') return; routeLine(g, d.line, dayColor(d.i), P, u, (S.past === 'dim' && st.type !== 'outro' ? .45 : 1) * (1 - pw * .85)) }
    else if (k === curIdx && cur) routeLine(g, lineUpTo(d, st.dist), dayColor(d.i), P, u);
  });
  if (start && st.type !== 'intro' || (start && S.car)) { const [x, y] = P(start[0], start[1]); g.beginPath(); g.arc(x, y, 5 * u, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 2.5 * u; g.strokeStyle = dayColor(TL.on[0].i); g.stroke() }
  // ---- waypoints (collect visible)
  const vis = [];
  TL.on.forEach((d, k) => {
    if (st.type === 'intro' && S.wpWhen !== 'always') return;
    for (const w of d.wps) {
      let show = false, age = 1e9;
      if (S.wpWhen === 'always') show = true;
      else if (st.type === 'outro') show = S.wpWhen !== 'last' && S.wpWhen !== 'current';
      else if (k < curIdx) show = S.wpWhen === 'reached';
      else if (k === curIdx) { show = w.d <= st.dist + 1; if (show) { const vt = timeReach(st.seg, w.d); age = st.mt - vt } if (S.wpWhen === 'current' && k !== curIdx) show = false }
      if (show) vis.push({ w, d, age });
    }
  });
  let wps = vis;
  if (S.wpWhen === 'last' && st.type === 'day') { const r = vis.filter(o => o.d === cur); wps = r.length ? [r[r.length - 1]] : [] }
  if (S.wpWhen === 'current' && st.type === 'day') wps = vis.filter(o => o.d === cur);
  if (st.type === 'outro') wps = S.outroWp === 'none' ? [] : S.outroWp === 'nights' ? TL.on.flatMap(d => d.wps.filter(w => w.d >= d.len - 2).map(w => ({ w, d, age: 1e9 }))) : TL.on.flatMap(d => d.wps.map(w => ({ w, d, age: 1e9 })));
  // start / car label
  const boxes = [];
  if (S.car && car.length > 1 && ROUTE.carFrom && S.background !== 'transparent' && pw < .5) { const p = car[0]; boxes.push(...pill(g, ROUTE.carFrom, ...P(p[0], p[1]), S.carColor, u * S.wpScale, 1, null)) }
  else if (start && ROUTE.start.n && st.type !== 'intro' && S.wpStyle !== 'none' && pw < .5) boxes.push(...pill(g, ROUTE.start.n, ...P(start[0], start[1]), dayColor(TL.on[0].i), u * S.wpScale, 1, null));
  // map labels avoid waypoints
  const wpBoxes = wps.map(o => { const [x, y] = P(o.w.x, o.w.y); return [x - 10 * u, y - 18 * u * S.wpScale, x + 240 * u * S.wpScale, y + 18 * u * S.wpScale] });
  const fbx = frameBox(W, H), hb = []; if (fbx.top) hb.push([-1e4, -1e4, 1e5, fbx.top]); if (fbx.bot) hb.push([-1e4, H - fbx.bot, 1e5, 1e5]);
  const LB = [...boxes, ...wpBoxes, ...hb]; if (mapOn) { if (v) drawLabels(g, v, W, H, u, LB); else drawLabels3D(g, P, W, H, u, LB) }
  if (pw > .5) wps = wps.filter(o => o.d === cur);
  const placed = [...boxes];
  wps.sort((p, q) => p.age - q.age);
  for (const o of wps) {
    const [x, y] = P(o.w.x, o.w.y), c = dayColor(o.d.i), a = Math.min(1, Math.max(0, o.age / .35)), pop = S.wpPop && o.age < .6 ? 1 + .35 * Math.sin(Math.min(1, o.age / .6) * Math.PI) : 1;
    const txt = S.wpElev ? `${o.w.n} · ${fmtInt(o.w.z)} m` : o.w.n;
    pill(g, txt, x, y, c, u * S.wpScale * pop, o.age === 1e9 ? 1 : a, placed);
  }
  // head
  if (cur) {
    const [hx, hy] = posAt(cur, st.dist), [x, y] = P(hx, hy), c = cur === CAR ? S.carColor : dayColor(cur.i), r = 8 * u * S.headSize, im = markerImg(cur === CAR ? (S.carImg || S.headImg) : S.headImg);
    if (S.head === 'pulse') { const ph = (t * 1.2) % 1, rr0 = im ? r * S.imgSize : r; g.beginPath(); g.arc(x, y, rr0 * (1 + ph * 1.2), 0, 7); g.fillStyle = hex2rgba(c, .45 * (1 - ph)); g.fill() }
    if (im) drawMarkerImg(g, im, x, y, r * S.imgSize, c, u);
    else if (S.head !== 'none') {
      g.beginPath(); g.arc(x, y, r, 0, 7);
      if (S.head === 'ring') { g.lineWidth = 3.5 * u * S.headSize; g.strokeStyle = c; g.stroke(); g.lineWidth = 1.5 * u; g.strokeStyle = '#fff'; g.stroke() }
      else { g.fillStyle = c; g.fill(); g.lineWidth = 3 * u * S.headSize; g.strokeStyle = '#fff'; g.stroke() }
    }
  }
  // vignette
  if (mapOn && S.vignette > 0) { const gr = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .35, W / 2, H / 2, Math.hypot(W, H) * .6); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, `rgba(0,0,0,${S.vignette * .75})`); g.fillStyle = gr; g.fillRect(0, 0, W, H) }
  // ---- overlays
  drawHUD(g, W, H, st, tu);
  if (S.showTitle && S.titleText) { g.textBaseline = 'alphabetic'; const fb = frameBox(W, H), y0 = fb.top + 52 * tu; shadowText(g, S.titleText, 28 * tu, y0, F(700, 40 * tu, S.font), S.textColor); if (S.subText) shadowText(g, S.subText, 28 * tu, y0 + 30 * tu, F(500, 20 * tu, S.fontText), S.textColor) }
  if (st.type === 'intro') introCard(g, W, H, st, tu);
  if (st.type === 'outro') outroCard(g, W, H, st, tu);
  if (st.type === 'day' && S.cards !== 'none' && st.lt < st.seg.card + .35) dayCard(g, W, H, st, tu);
  if (st.type === 'car' && S.cards !== 'none' && st.lt < st.seg.card + Math.min(1.5, S.carSec * .5)) centerCard(g, W, H, S.carText || 'En cotxe', `${ROUTE.carFrom || ''} → ${ROUTE.start.n || ''}`, fadeIO(st.lt, st.seg.card + Math.min(1.5, S.carSec * .5)), tu, S.carColor, S.cards);
  if (st.type === 'day' && S.announce) announce(g, W, H, st, tu);
  if (S.mode3d && window.THREE) { const pi = panoInfo(st); if (pi && pi.w > .05) centerCard(g, W, H, S.panoText || `Vista des del ${pi.pz.w.n}`, `${fmtInt(pi.pz.w.z)} m`, pi.w, tu, dayColor(st.day.i), 'upper') }
  if (S.attribution && mapOn) { const a = [LAYERS[S.base].attr, 'Relleu: Copernicus DEM', 'Camins: © OpenStreetMap'].filter(Boolean).join(' · '); g.font = F(500, 11 * u, 'Barlow'); g.textBaseline = 'alphabetic'; g.textAlign = 'right'; const fb = frameBox(W, H); g.fillStyle = 'rgba(255,255,255,.8)'; g.strokeStyle = 'rgba(0,0,0,.6)'; g.lineWidth = 3 * u; const y = H - fb.bot - 6 * u; g.strokeText(a, W - 8 * u, y); g.fillText(a, W - 8 * u, y); g.textAlign = 'left' }
  g.restore();
  return v;
}
const IMGC = new Map();
function markerImg(src) { if (!src) return null; let e = IMGC.get(src); if (!e) { e = new Image(); e.onload = () => draw(); e.src = src; IMGC.set(src, e) } return e.complete && e.naturalWidth ? e : null }
function drawMarkerImg(g, im, x, y, R, c, u) {
  const iw = im.naturalWidth, ih = im.naturalHeight;
  g.save();
  if (S.imgShape === 'circle') {
    g.beginPath(); g.arc(x, y, R + 3.5 * u, 0, 7); g.fillStyle = S.imgBorder === 'day' ? c : '#fff'; g.fill();
    g.beginPath(); g.arc(x, y, R, 0, 7); g.clip(); const k = Math.max(2 * R / iw, 2 * R / ih); g.drawImage(im, x - iw * k / 2, y - ih * k / 2, iw * k, ih * k);
  } else {
    const k = Math.min(2 * R / iw, 2 * R / ih); g.shadowColor = 'rgba(0,0,0,.45)'; g.shadowBlur = 6 * u; g.shadowOffsetY = 2 * u;
    g.drawImage(im, x - iw * k / 2, S.imgAnchor === 'bottom' ? y - ih * k : y - ih * k / 2, iw * k, ih * k);
  }
  g.restore();
}
function timeReach(seg, d) { const kf = seg.kf; for (let i = 1; i < kf.length; i++) if (kf[i][1] >= d - .5) { const [ta, da] = kf[i - 1], [tb, db] = kf[i]; return db === da ? ta : ta + (tb - ta) * (d - da) / (db - da) } return 0 }
function pill(g, txt, x, y, c, u, alpha, placed) {
  const st = S.wpStyle; if (st === 'none') return [];
  g.save(); g.globalAlpha = alpha;
  g.beginPath(); g.arc(x, y, 5.5 * u, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 3 * u; g.strokeStyle = c; g.stroke();
  let box = [x - 8 * u, y - 8 * u, x + 8 * u, y + 8 * u];
  if (st !== 'dot') {
    g.font = F(600, 15 * u, S.fontText); g.textBaseline = 'middle'; const w = g.measureText(txt).width, bw = w + 16 * u, bh = 26 * u;
    const opts = [[x + 10 * u, y - bh / 2], [x - 10 * u - bw, y - bh / 2], [x + 6 * u, y - bh - 8 * u], [x + 6 * u, y + 8 * u], [x - 6 * u - bw, y - bh - 8 * u], [x - 6 * u - bw, y + 8 * u]];
    const CW = g.canvas.width, CH = g.canvas.height, hit = a => a[0] < 2 || a[1] < 2 || a[2] > CW - 2 || a[3] > CH - 2 || (placed || []).some(b => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1]);
    const pos = placed ? opts.find(([px, py]) => !hit([px, py, px + bw, py + bh])) : (opts.find(([px, py]) => !hit([px, py, px + bw, py + bh])) || opts[0]);
    if (pos) {
      const [px, py] = pos;
      if (st === 'pill') { g.fillStyle = c; rr(g, px, py, bw, bh, 7 * u); g.fill(); g.fillStyle = '#fff'; g.fillText(txt, px + 8 * u, py + bh / 2 + .5 * u) }
      else { g.lineWidth = 4 * u; g.strokeStyle = 'rgba(0,0,0,.7)'; g.lineJoin = 'round'; g.strokeText(txt, px + 4 * u, py + bh / 2); g.fillStyle = '#fff'; g.fillText(txt, px + 4 * u, py + bh / 2) }
      box = [px, py, px + bw, py + bh]; if (placed) placed.push(box);
    }
  }
  g.restore(); return [box];
}
function shadowText(g, txt, x, y, font, color, align = 'left') { g.font = font; g.textAlign = align; g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 8; g.shadowOffsetY = 2; g.fillStyle = color; g.fillText(txt, x, y); g.restore(); g.textAlign = 'left' }
function hudBox(g, W, H, tu) {
  const h = hudH(W, H), top = S.hudPos === 'top';
  if (S.hud === 'bar') { g.fillStyle = hex2rgba(S.hudBg, S.hudOpacity); g.fillRect(0, top ? 0 : H - h, W, h); return { x: 24 * tu, y: top ? 0 : H - h, w: W - 48 * tu, h } }
  const m = 18 * tu, w = Math.min(W - 2 * m, 760 * tu), hh = h - m * .6; const x = m, y = top ? m : H - hh - m;
  g.fillStyle = hex2rgba(S.hudBg, S.hudOpacity); rr(g, x, y, w, hh, 14 * tu); g.fill(); return { x: x + 18 * tu, y: y - 4 * tu, w: w - 36 * tu, h: hh };
}
function drawHUD(g, W, H, st, tu) {
  if (S.hud === 'none' || st.type !== 'day') return;
  const d = st.day, k = TL.on.indexOf(d), c = dayColor(d.i), [, , i] = posAt(d, st.dist), before = TL.on.slice(0, k).reduce((a, q) => a + q.len, 0);
  const items = [];
  if (S.dKmDay) items.push([fmtKm(st.dist) + ' km', 'del dia']);
  if (S.dKmTot) items.push([fmtKm(before + st.dist) + ' km', 'total']);
  if (S.dAlt) items.push([fmtInt(d.Z[i]) + ' m', 'altitud']);
  if (S.dUp) items.push(['+' + fmtInt(d.UP[i]) + ' m', 'pujada del dia']);
  g.textBaseline = 'alphabetic';
  if (S.hud === 'minimal') {
    const top = S.hudPos === 'top', y = top ? 60 * tu : H - 30 * tu; let x = 28 * tu;
    if (S.dDay) { shadowText(g, dayTitle(d.i).toUpperCase(), x, y, F(700, 34 * tu, S.font), c === '#000000' ? S.textColor : S.textColor); g.fillStyle = c; g.fillRect(x, y + 6 * tu, g.measureText(dayTitle(d.i).toUpperCase()).width, 4 * tu); x += g.measureText(dayTitle(d.i).toUpperCase()).width + 30 * tu }
    for (const [a, b] of items) { shadowText(g, a, x, y, F(600, 30 * tu, S.font), S.textColor); const w = g.measureText(a).width; shadowText(g, b, x, y + 20 * tu, F(500, 14 * tu, S.fontText), S.textColor); x += Math.max(w, 60 * tu) + 30 * tu }
    return;
  }
  const b = hudBox(g, W, H, tu); let x = b.x, y = b.y + 50 * tu;
  if (S.dDay) { g.font = F(700, 28 * tu, S.font); const tw = g.measureText(dayTitle(d.i).toUpperCase()).width; g.fillStyle = c; rr(g, x, y - 32 * tu, tw + 28 * tu, 42 * tu, 8 * tu); g.fill(); g.fillStyle = '#fff'; g.fillText(dayTitle(d.i).toUpperCase(), x + 14 * tu, y - 2 * tu); x += tw + 50 * tu }
  for (const [a, l] of items) {
    if (x > b.x + b.w - 90 * tu) { x = b.x; y += 62 * tu }
    g.fillStyle = S.textColor; g.font = F(600, 30 * tu, S.font); g.fillText(a, x, y); const w = g.measureText(a).width;
    g.globalAlpha = .7; g.font = F(500, 14 * tu, S.fontText); g.fillText(l, x, y + 18 * tu); g.globalAlpha = 1; x += Math.max(w, 70 * tu) + 34 * tu;
  }
  if (S.dProfile) {
    const L = b.x, R = b.x + b.w, B = b.y + b.h - 14 * tu, T0 = Math.max(y + 34 * tu, B - (W < H ? 120 : 70) * tu), zmin = d.mn - 30, zmax = d.mx + 30;
    const X = q => L + (R - L) * q / d.len, Y = z => B - (B - T0) * (z - zmin) / (zmax - zmin);
    const area = () => { g.beginPath(); g.moveTo(L, B); for (let q = 0; q < d.Z.length; q += 2) g.lineTo(X(d.D[q]), Y(d.Z[q])); g.lineTo(R, Y(d.Z[d.Z.length - 1])); g.lineTo(R, B); g.closePath() };
    area(); g.fillStyle = hex2rgba(S.textColor, .16); g.fill();
    g.save(); g.beginPath(); g.rect(L, T0 - 10, X(st.dist) - L, B - T0 + 10); g.clip(); area(); g.fillStyle = c; g.fill(); g.restore();
    g.beginPath(); g.arc(X(st.dist), Y(d.Z[i]), 5 * tu, 0, 7); g.fillStyle = '#fff'; g.fill();
  }
}
function centerCard(g, W, H, title, sub, alpha, tu, color, pos = 'center') {
  g.save(); g.globalAlpha = alpha; const fb = frameBox(W, H);
  g.font = F(700, 64 * tu, S.font); const w1 = g.measureText(title).width; g.font = F(500, 24 * tu, S.fontText); const w2 = sub ? g.measureText(sub).width : 0;
  const bw = Math.min(W - 40 * tu, Math.max(w1, w2) + 64 * tu), bh = sub ? 132 * tu : 96 * tu;
  const minB = S.hud === 'minimal' && S.hudPos === 'bottom' ? 80 * tu : 0, minT = S.hud === 'minimal' && S.hudPos === 'top' ? 90 * tu : 0;
  let x, y; if (pos === 'lower') { x = 28 * tu; y = fb.top + fb.h - bh - 28 * tu - minB } else if (pos === 'upper') { x = (W - bw) / 2; y = fb.top + fb.h * .08 + minT } else { x = (W - bw) / 2; y = fb.top + (fb.h - bh) / 2 }
  g.fillStyle = hex2rgba(S.hudBg, Math.max(.55, S.hudOpacity * .9)); rr(g, x, y, bw, bh, 14 * tu); g.fill();
  if (color) { g.fillStyle = color; g.fillRect(x, y + 14 * tu, 6 * tu, bh - 28 * tu) }
  g.fillStyle = S.textColor; g.textBaseline = 'alphabetic'; const cx = pos === 'lower' ? x + 30 * tu : W / 2; g.textAlign = pos === 'lower' ? 'left' : 'center';
  g.font = F(700, 64 * tu, S.font); g.fillText(title, cx, y + 76 * tu); if (sub) { g.globalAlpha = alpha * .85; g.font = F(500, 24 * tu, S.fontText); g.fillText(sub, cx, y + 112 * tu) }
  g.restore(); g.textAlign = 'left';
}
const fadeIO = (lt, dur, f = .35) => Math.max(0, Math.min(1, lt / f, (dur - lt) / f));
function dayCard(g, W, H, st, tu) { centerCard(g, W, H, dayTitle(st.day.i), daySub(st.day.i), fadeIO(st.lt, st.seg.card + .35), tu, dayColor(st.day.i), S.cards) }
function introCard(g, W, H, st, tu) {
  const dur = st.seg.t1 - st.seg.t0, a = fadeIO(st.lt, dur, .5); const tot = TL.on.reduce((x, d) => x + d.len, 0), up = TL.on.reduce((x, d) => x + d.up, 0);
  const sub = S.introSub || `${TL.on.length} dies · ${fmtKm(tot)} km · +${fmtInt(up)} m`;
  centerCard(g, W, H, S.introTitle || ROUTE.title, sub, a, tu, null, 'upper');
  if (S.car && carPts().length > 1 && S.carText && st.lt > .6 && !TL.segs.some(s => s.type === 'car')) { const fb = frameBox(W, H); g.save(); g.globalAlpha = Math.min(1, (st.lt - .6) / .4) * a; const txt = `${S.carText}: ${ROUTE.carFrom || ''} → ${ROUTE.start.n || ''}`; g.font = F(600, 20 * tu, S.fontText); const w = g.measureText(txt).width, bx = (W - w) / 2 - 16 * tu, by = fb.top + fb.h - 64 * tu; g.fillStyle = hex2rgba(S.hudBg, Math.max(.6, S.hudOpacity)); rr(g, bx, by, w + 32 * tu, 40 * tu, 10 * tu); g.fill(); g.fillStyle = S.carColor; g.fillRect(bx, by + 8 * tu, 5 * tu, 24 * tu); g.fillStyle = S.textColor; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(txt, W / 2 + 2 * tu, by + 20 * tu); g.textAlign = 'left'; g.restore() }
}
function outroCard(g, W, H, st, tu) {
  const a = Math.min(1, st.lt / .6), tot = TL.on.reduce((x, d) => x + d.len, 0), up = TL.on.reduce((x, d) => x + d.up, 0), fb = frameBox(W, H);
  g.save(); g.globalAlpha = a;
  const lines = TL.on.map(d => [dayTitle(d.i), `${fmtKm(d.len)} km · +${fmtInt(d.up)} m`, dayColor(d.i)]);
  const lh = 30 * tu, bh = 120 * tu + lines.length * lh, cw = outroCardW(W, H), bw = cw || Math.min(W - 40 * tu, 520 * tu), x = cw ? W - bw - 28 * tu : (W - bw) / 2, y = cw ? fb.top + Math.max(10 * tu, (fb.h - bh) / 2) : fb.top + fb.h - bh - 24 * tu;
  g.fillStyle = hex2rgba(S.hudBg, Math.max(.6, S.hudOpacity)); rr(g, x, y, bw, bh, 14 * tu); g.fill();
  g.fillStyle = S.textColor; g.textBaseline = 'alphabetic'; g.font = F(700, 44 * tu, S.font); g.fillText(S.outroText || S.introTitle || ROUTE.title, x + 28 * tu, y + 56 * tu);
  g.font = F(500, 20 * tu, S.fontText); g.globalAlpha = a * .85; g.fillText(`${fmtKm(tot)} km · +${fmtInt(up)} m de desnivell`, x + 28 * tu, y + 88 * tu); g.globalAlpha = a;
  lines.forEach(([t1, t2, c], j) => { const yy = y + 124 * tu + j * lh; g.fillStyle = c; g.fillRect(x + 28 * tu, yy - 13 * tu, 14 * tu, 14 * tu); g.fillStyle = S.textColor; g.font = F(600, 18 * tu, S.fontText); g.fillText(t1, x + 52 * tu, yy); g.font = F(500, 18 * tu, S.fontText); g.textAlign = 'right'; g.fillText(t2, x + bw - 28 * tu, yy); g.textAlign = 'left' });
  g.restore();
}
function announce(g, W, H, st, tu) {
  const d = st.day; let best = null;
  for (const w of d.wps) { if (w.d > st.dist + 1) continue; const age = st.mt - timeReach(st.seg, w.d); if (age >= 0 && age < S.announceSec) best = { w, age } }
  if (!best) return; const a = fadeIO(best.age, S.announceSec, .4), fb = frameBox(W, H), c = dayColor(d.i);
  g.save(); g.globalAlpha = a; g.textBaseline = 'alphabetic';
  g.font = F(700, 46 * tu, S.font); const w1 = g.measureText(best.w.n).width; const sub = `${fmtInt(best.w.z)} m · ${dayTitle(d.i)} · km ${fmtKm(best.w.d)}`; g.font = F(500, 20 * tu, S.fontText); const w2 = g.measureText(sub).width;
  const bw = Math.max(w1, w2) + 56 * tu, bh = 100 * tu, slide = (1 - Math.min(1, best.age / .4)) * 40 * tu;
  const minB = S.hud === 'minimal' && S.hudPos === 'bottom' ? 80 * tu : 0, minT = S.hud === 'minimal' && S.hudPos === 'top' ? 90 * tu : 0;
  let x = 28 * tu - slide, y = S.announcePos === 'upper' ? fb.top + 28 * tu + minT : S.announcePos === 'center' ? fb.top + (fb.h - bh) / 2 : fb.top + fb.h - bh - 28 * tu - minB;
  if (S.announcePos === 'center') x = (W - bw) / 2;
  g.fillStyle = hex2rgba(S.hudBg, Math.max(.6, S.hudOpacity)); rr(g, x, y, bw, bh, 12 * tu); g.fill(); g.fillStyle = c; g.fillRect(x, y, 8 * tu, bh);
  g.fillStyle = S.textColor; g.font = F(700, 46 * tu, S.font); g.fillText(best.w.n, x + 28 * tu, y + 56 * tu); g.globalAlpha = a * .85; g.font = F(500, 20 * tu, S.fontText); g.fillText(sub, x + 28 * tu, y + 84 * tu);
  g.restore();
}

// ---------------------------------------------------------------- 3D
let G3 = null, rpT = 0, tileVer = 0;
const h3 = (x, y) => elev(x, y) * S.exag;
function init3D() {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true, logarithmicDepthBuffer: true });
  r.outputEncoding = THREE.sRGBEncoding; r.setPixelRatio(1);
  G3 = { r, scene: new THREE.Scene(), cam: new THREE.PerspectiveCamera(40, 16 / 9, 20, 400000), chunks: [], tubes: [], car: null, texKey: '', geoKey: '', tubeKey: '' };
}
function buildTerrain() {
  const N = 4, seg = 150, cw = MAP.W / N, ch = MAP.H / N, old = G3.chunks; G3.chunks = [];
  for (const c of old) { G3.scene.remove(c.mesh); c.mesh.geometry.dispose() }
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x0 = i * cw, y0 = j * ch, sx = seg, sy = Math.round(seg * ch / cw), n = (sx + 1) * (sy + 1);
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(sx * sy * 6); let q = 0;
    for (let b = 0; b <= sy; b++) for (let a = 0; a <= sx; a++) { const k = b * (sx + 1) + a, X = x0 + cw * a / sx, Y = y0 + ch * b / sy; pos[k * 3] = X; pos[k * 3 + 1] = h3(X, Y); pos[k * 3 + 2] = Y; uv[k * 2] = a / sx; uv[k * 2 + 1] = 1 - b / sy }
    for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) { const k = b * (sx + 1) + a; idx.set([k, k + sx + 1, k + 1, k + 1, k + sx + 1, k + sx + 2], q); q += 6 }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const prev = old[j * N + i], mat = prev ? prev.mesh.material : new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat); G3.scene.add(mesh);
    G3.chunks.push({ mesh, canvas: prev ? prev.canvas : document.createElement('canvas'), tex: prev ? prev.tex : null, x0, y0, cw, ch });
  }
  if (OUT && OELEV) {  // wide, low-detail terrain around the route (for long views and the summit panorama)
    const x0 = OUT.x0, y0 = OUT.y0, cw = OUT.W, ch = OUT.H, sx = Math.round(cw / 250), sy = Math.round(ch / 250), n = (sx + 1) * (sy + 1);
    const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), idx = new Uint32Array(sx * sy * 6); let q = 0;
    for (let b = 0; b <= sy; b++) for (let a = 0; a <= sx; a++) { const k = b * (sx + 1) + a, X = x0 + cw * a / sx, Y = y0 + ch * b / sy; pos[k * 3] = X; pos[k * 3 + 1] = h3(X, Y) - (X > 0 && Y > 0 && X < MAP.W && Y < MAP.H ? 12 * S.exag : 0); pos[k * 3 + 2] = Y; uv[k * 2] = a / sx; uv[k * 2 + 1] = 1 - b / sy }
    for (let b = 0; b < sy; b++) for (let a = 0; a < sx; a++) { const k = b * (sx + 1) + a; idx.set([k, k + sx + 1, k + 1, k + 1, k + sx + 1, k + sx + 2], q); q += 6 }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); geo.setIndex(new THREE.BufferAttribute(idx, 1));
    const prev = old.find(c => c.outer), mat = prev ? prev.mesh.material : new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(geo, mat); G3.scene.add(mesh);
    G3.chunks.push({ outer: true, mesh, canvas: prev ? prev.canvas : document.createElement('canvas'), tex: prev ? prev.tex : null, x0, y0, cw, ch });
  }
}
const texKeyNow = () => JSON.stringify([S.base, S.bgColor, S.baseOpacity, S.relleuOver, S.brightness, S.contrast, S.saturate, S.tint, S.tintAmt, S.paths, S.tracks, S.roads, S.border, S.texRes, tileVer, !!LOCAL[S.base] || !LAYERS[S.base].local]);
const chunkView = c => { const W = c.outer ? 2048 : +S.texRes, H = Math.round(W * c.ch / c.cw); return { v: { cx: c.x0 + c.cw / 2, cy: c.y0 + c.ch / 2, s: W / c.cw }, W, H } };
function paintTextures(force) {
  const key = texKeyNow(); if (!force && key === G3.texKey) return; G3.texKey = key;
  for (const c of G3.chunks) {
    const { v, W, H } = chunkView(c); if (c.canvas.width !== W || c.canvas.height !== H) { c.canvas.width = W; c.canvas.height = H; if (c.tex) { c.tex.dispose(); c.tex = null } }
    paintBase(c.canvas.getContext('2d'), v, W, H, .65);
    if (!c.tex) { c.tex = new THREE.CanvasTexture(c.canvas); c.tex.encoding = THREE.sRGBEncoding; c.tex.anisotropy = G3.r.capabilities.getMaxAnisotropy(); c.mesh.material.map = c.tex; c.mesh.material.needsUpdate = true } else c.tex.needsUpdate = true;
  }
}
async function ensureTex3D() {
  if (!window.THREE) return; if (!G3) init3D(); if (!G3.chunks.length) { buildTerrain(); G3.geoKey = String(S.exag) }
  await ensureLocal();
  if (LAYERS[S.base].url) for (const c of G3.chunks) { const { v, W, H } = chunkView(c); const ps = webTiles(S.base, v, W, H).map(t => tileImg(t.url).p); await Promise.race([Promise.all(ps), new Promise(r => setTimeout(r, 20000))]) }
  paintTextures(true);
}
function buildTubes() {
  const R = S.lineW * S.dist * .9, key = JSON.stringify([S.exag, R, S.casing, S.casingW, S.casingColor, S.days.map(d => d.color), S.carColor, S.car, DAYS.length, ROUTE.title]);
  if (key === G3.tubeKey) return; G3.tubeKey = key;
  const kill = o => { if (!o) return; for (const m of [o.mesh, o.cas, o.ghost]) if (m) { G3.scene.remove(m); if (m !== o.ghost) m.geometry.dispose(); m.material.dispose() } };
  G3.tubes.forEach(kill); kill(G3.car); G3.tubes = [];
  const mk = (pts, color, rad) => {
    if (pts.length < 2) return null; const step = Math.max(1, Math.floor(pts.length / 1800)), v3 = [];
    for (let i = 0; i < pts.length; i += step) { const [x, y] = pts[i]; v3.push(new THREE.Vector3(x, h3(x, y) + rad + 12, y)) }
    const L = pts[pts.length - 1]; v3.push(new THREE.Vector3(L[0], h3(L[0], L[1]) + rad + 12, L[1]));
    const curve = new THREE.CatmullRomCurve3(v3, false, 'centripetal'), segs = v3.length * 2, geo = new THREE.TubeGeometry(curve, segs, rad, 8, false);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true })); G3.scene.add(mesh);
    const ghost = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, transparent: true, opacity: .3, depthWrite: false })); G3.scene.add(ghost);
    let cas = null; if (S.casing) { cas = new THREE.Mesh(new THREE.TubeGeometry(curve, segs, rad + S.casingW * S.dist * .9, 8, false), new THREE.MeshBasicMaterial({ color: S.casingColor, side: THREE.BackSide, transparent: true })); G3.scene.add(cas) }
    return { mesh, cas, ghost, segs };
  };
  DAYS.forEach(d => G3.tubes[d.i] = mk(d.line, dayColor(d.i), R));
  G3.car = mk(carPts(), S.carColor, R * .7);
}
function showTube(o, frac, opacity, ghost) {
  if (!o) return; const n = Math.round(Math.max(0, Math.min(1, frac)) * o.segs) * 8 * 6;
  for (const m of [o.mesh, o.cas]) if (m) { m.visible = n > 0 && opacity > 0; m.geometry.setDrawRange(0, n); m.material.opacity = opacity }
  o.ghost.visible = ghost > 0; o.ghost.material.opacity = ghost;
}
function heading(d, dist) {
  let dx = 0, dy = 0; for (let k = -8; k <= 8; k++) { const a = posAt(d, dist + k * 100 - 60), b = posAt(d, dist + k * 100 + 60), l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l > 1) { dx += (b[0] - a[0]) / l; dy += (b[1] - a[1]) / l } }
  const l = Math.hypot(dx, dy); return l < 1e-6 ? [0, -1] : [dx / l, dy / l];
}
function rig(tx, ty, D, dir, pitchDeg, tz0) { return { tx, ty, tz: tz0 ?? h3(tx, ty), D, ang: Math.atan2(dir[1], dir[0]), pitch: pitchDeg } }
function toPose(c) {
  const p = c.pitch * Math.PI / 180, dx = Math.cos(c.ang), dy = Math.sin(c.ang), pos = [c.tx - dx * c.D * Math.cos(p), c.tz + c.D * Math.sin(p), c.ty - dy * c.D * Math.cos(p)];
  const gnd = hmax(pos[0], pos[2]) * S.exag + 150; if (pos[1] < gnd) pos[1] = gnd; return { pos, tgt: [c.tx, c.tz, c.ty] };
}
function lookDir(t, d, dist) { if (S.bearing === 'route' && d) { const q = sAt(d, dist); return [q.hx, q.hy] } let a = S.bearingDeg * Math.PI / 180; if (S.bearing === 'orbit') a += t * S.orbitSpeed * Math.PI / 180; return [Math.sin(a), -Math.cos(a)] }
function overview3(t) { const pts = [...carPts(), ...TL.on.flatMap(d => d.line)], b = bbox(pts, 0), cx = (b[0] + b[2]) / 2, cy = (b[1] + b[3]) / 2, size = Math.max(b[2] - b[0], b[3] - b[1]); return rig(cx, cy, size * 1.75, lookDir(t, null, 0), Math.min(80, Math.max(55, S.pitch + 15))) }
function cam3At(d, dist, t) {
  if (S.camera === 'all') return overview3(t);
  if (S.camera === 'day') { const b = d.bbox, size = Math.max(b[2] - b[0], b[3] - b[1]); return rig((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, size * 1.3 / S.zoom + 1500, lookDir(t, null, 0), Math.min(80, S.pitch + 8)) }
  const D = S.dist * 1000 / S.zoom * (S.camera === 'close' ? .45 : 1), q = sAt(d, dist), dir = lookDir(t, d, dist);
  return rig(q.x + dir[0] * D * .1, q.y + dir[1] * D * .1, D, dir, S.pitch, q.z * S.exag);
}
const lerpC = (A, B, f) => { let da = B.ang - A.ang; da = Math.atan2(Math.sin(da), Math.cos(da)); return { tx: A.tx + (B.tx - A.tx) * f, ty: A.ty + (B.ty - A.ty) * f, tz: A.tz + (B.tz - A.tz) * f, D: Math.exp(Math.log(A.D) + (Math.log(B.D) - Math.log(A.D)) * f), ang: A.ang + da * f, pitch: A.pitch + (B.pitch - A.pitch) * f } };
function panoInfo(st) {
  const pz = st.seg?.pano; if (st.type !== 'day' || !pz) return null; const mt = st.mt, ta = pz.ta, tb = pz.tb;
  if (mt < ta || mt > tb) return null; const r = Math.min(1.8, (tb - ta) / 3), w = Math.min(ease(Math.min(1, (mt - ta) / r)), ease(Math.min(1, (tb - mt) / r)));
  return { w, f: (mt - ta) / (tb - ta), pz };
}
function panoCam(st, pi) {
  const w = pi.pz.w, base = cam3At(st.day, w.d, st.seg.t0 + st.seg.card + pi.pz.ta), p = S.panoPitch * Math.PI / 180, Dl = 20000;
  const sm = x => x * x * (3 - 2 * x), A = base.ang + S.panoTurn * Math.PI / 180 * sm(Math.max(0, Math.min(1, pi.f)));
  return { tx: w.x + Math.cos(A) * Dl * Math.cos(p), ty: w.y + Math.sin(A) * Dl * Math.cos(p), tz: h3(w.x, w.y) + S.panoHeight - Dl * Math.sin(p), D: Dl, ang: A, pitch: S.panoPitch };
}
function view3At(st) {
  const pi = panoInfo(st); if (pi) { const base = view3Base(st); return lerpC(base, panoCam(st, pi), pi.w) }
  return view3Base(st);
}
function ov3(d, t) { if (S.dayOv === 'all') return overview3(t); const b = d.bbox, size = Math.max(b[2] - b[0], b[3] - b[1], 2000); return rig((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, size * 1.5 + 1500, lookDir(t, null, 0), Math.min(80, Math.max(45, S.pitch + 15))) }
const segEnd3 = (seg, t) => seg.outroDur ? ov3(seg.day, t) : cam3At(seg.day, seg.day.len, t);
function view3Base(st) {
  if (st.type === 'intro') { const fm = firstMove(), ov = overview3(st.t); return fm ? lerpC(ov, cam3At(fm.day, 0, st.t), introF(st)) : ov }
  if (st.type === 'outro') { const L = lastMove(); return lerpC(L ? segEnd3(L, st.t) : overview3(st.t), overview3(st.t), ease(Math.min(1, st.lt / Math.min(2.5, S.outroSec * .6)))) }
  const d = st.day, seg = st.seg, tr = Math.min(S.transSec, seg.card);
  const fromC = () => { const p = prevMove(seg); return p ? segEnd3(p, st.t) : S.intro ? view3Base({ type: 'intro', t: st.t, lt: 1e9, seg: TL.segs[0] }) : cam3At(d, 0, st.t) };
  if (seg.introDur && st.lt < seg.card) { const a = seg.card * .35, ov = ov3(d, st.t); return st.lt < a ? lerpC(fromC(), ov, ease(st.lt / a)) : lerpC(ov, cam3At(d, 0, st.t), ease((st.lt - a) / (seg.card - a))) }
  if (st.lt < tr) return lerpC(fromC(), cam3At(d, 0, st.t), ease(st.lt / tr));
  if (st.lt < seg.card) return cam3At(d, 0, st.t);
  const endT = seg.kf[seg.kf.length - 1][0];
  if (seg.outroDur && st.mt > endT) return lerpC(cam3At(d, d.len, st.t), ov3(d, st.t), ease(Math.min(1, (st.mt - endT) / Math.min(seg.outroDur, 2.5))));
  return cam3At(d, st.dist, st.t);
}
function render3D(g, W, H, st, t, curIdx) {
  if (!G3) init3D();
  if (G3.geoKey !== String(S.exag) || !G3.chunks.length) { buildTerrain(); G3.geoKey = String(S.exag); G3.texKey = ''; G3.tubeKey = '' }
  paintTextures(false);
  const r = G3.r, cam = G3.cam; if (r.domElement.width !== W || r.domElement.height !== H) r.setSize(W, H, false);
  const fb = frameBox(W, H), c = toPose(view3At(st));
  cam.aspect = W / H; cam.fov = S.fov; cam.position.set(...c.pos); cam.lookAt(...c.tgt);
  const D = Math.hypot(c.pos[0] - c.tgt[0], c.pos[1] - c.tgt[1], c.pos[2] - c.tgt[2]), clr = c.pos[1] - h3(c.pos[0], c.pos[2]); cam.near = Math.max(2, Math.min(D * .01, clr * .3)); cam.far = 600000;
  let offX = 0, offY = (fb.bot - fb.top) / 2; if (st.type === 'outro') { const f = ease(Math.min(1, st.lt / Math.min(2.5, S.outroSec * .6))), cw = outroCardW(W, H), tu = Math.min(W, H) / 720 * S.textScale; if (cw) offX = (cw + 40) / 2 * f; else offY += (150 * tu + TL.on.length * 30 * tu) / 2 * f }
  cam.setViewOffset(W, H, offX, offY, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  G3.scene.fog = S.fog > 0 ? new THREE.Fog(S.skyBottom, D * (2.6 - 1.6 * S.fog), D * (16 - 12 * S.fog)) : null;
  if (S.background === 'transparent') g.clearRect(0, 0, W, H);
  else { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, S.skyTop); gr.addColorStop(.75, S.skyBottom); g.fillStyle = gr; g.fillRect(0, 0, W, H) }
  r.setClearColor(0x000000, 0); r.render(G3.scene, cam); g.drawImage(r.domElement, 0, 0, W, H);
  const v = new THREE.Vector3(), cp = cam.position.clone();
  const P = (x, y, z) => { v.set(x, z ?? h3(x, y), y).project(cam); if (v.z > 1 || v.z < -1) return [-1e5, -1e5]; return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H] };
  P.dist = (x, y) => Math.hypot(x - cp.x, h3(x, y) - cp.y, y - cp.z); P.D = D; P.pano = panoInfo(st)?.w > .5;
  P.seen = (x, y, z) => { const n = 28; for (let i = 2; i < n - 1; i++) { const f = i / n, X = cp.x + (x - cp.x) * f, Y = cp.z + (y - cp.z) * f, H = cp.y + (z - cp.y) * f; if (h3(X, Y) > H + 8) return false } return true };
  return P;
}
function drawLabels3D(g, P, W, H, u, boxes) {
  const lu = u * S.labScale, light = darkBase(), cand = [], far = P.pano, maxD = far ? 160000 * S.labDensity : P.D * 2.6 * S.labDensity;
  for (const l of LABELS) {
    const t = LT[l.t]; if (!t || !S[t[0]]) continue; const dd = P.dist(l.x, l.y);
    let lim;
    if (far) lim = l.t === 'mar' ? 1e9 : l.t === 'ciutat' ? maxD : (l.t === 'cim' || l.t === 'peak') ? (l.e > 2400 ? maxD : l.e > 1900 ? maxD * .45 : 15000) : l.t === 'vila' ? maxD * .35 : (l.t === 'poble' || l.t === 'refugi') ? 9000 : 3000;
    else lim = maxD * (l.t === 'ciutat' ? 4 : l.t === 'mar' ? 1e9 : l.t === 'vila' ? 1.8 : l.t === 'poble' ? 1.3 : (l.t === 'peak' || l.t === 'cim') ? (l.e > 2200 ? 2.5 : l.e > 1500 ? 1.2 : .8) : l.t === 'refugi' ? 1.2 : .7);
    if (dd > lim) continue; const [x, y] = P(l.x, l.y); if (x < -50 || y < -20 || x > W + 50 || y > H + 20) continue;
    if (dd > 1500 && l.t !== 'mar' && !P.seen(l.x, l.y, h3(l.x, l.y) + 25)) continue;
    cand.push([(far ? 0 : t[2]) - (l.e || 0) / (far ? 1500 : 4000) + dd / maxD * (far ? .5 : 2) - (l.t === 'ciutat' ? 2 : 0), l, x, y, t]);
  }
  cand.sort((a, b) => a[0] - b[0]); g.textBaseline = 'middle'; let shown = 0; const cap = Math.round(45 * S.labDensity * Math.sqrt(W * H) / 1100);
  for (const [, l, x, y, t] of cand) {
    if (shown >= cap) break;
    const txt = l.t === 'peak' || l.t === 'coll' || l.t === 'cim' ? `${l.n} ${l.e}` : l.n; g.font = (l.t === 'coll' || l.t === 'mar' ? 'italic ' : '') + F(t[3], t[4] * lu, S.fontText);
    const w = g.measureText(txt).width, h = 14 * lu, bx = x + 7 * lu, by = y - h / 2;
    if (boxes.some(b => bx < b[2] && bx + w > b[0] && by < b[3] && by + h > b[1])) continue; boxes.push([x - 6 * lu, by - 2, bx + w + 2, by + h + 2]); shown++;
    sym(g, l.t, x, y, lu, light); g.lineWidth = 3.2 * lu; g.lineJoin = 'round'; g.strokeStyle = light ? 'rgba(0,0,0,.75)' : 'rgba(255,255,255,.85)'; g.fillStyle = light ? '#fff' : LCOL[l.t]; g.strokeText(txt, bx, y); g.fillText(txt, bx, y);
  }
}

// ---------------------------------------------------------------- export size
const RES = { '1280x720': 'HD 720p (16:9)', '1920x1080': 'Full HD 1080p (16:9)', '2560x1440': '1440p (16:9)', '3840x2160': '4K UHD (16:9)', '4096x1716': 'Cinema 2.39:1 (4K)', '1080x1920': 'Vertical 9:16 (1080×1920)', '1080x1350': 'Instagram 4:5', '1080x1080': 'Quadrat 1:1', custom: 'Personalitzada…' };
function outSize() { const r = $('xres').value; if (r === 'custom') return [(+$('xw').value || 1920) & ~1, (+$('xh').value || 1080) & ~1]; return r.split('x').map(Number) }

// ---------------------------------------------------------------- preview
const cv = $('cv'), ctx = cv.getContext('2d');
let playing = false, t0 = 0, tNow = 0, rafId = 0, exporting = false;
function sizePreview() {
  const [W, H] = outSize(), dpr = Math.min(2, devicePixelRatio || 1); $('stage').style.aspectRatio = innerWidth <= 900 ? `${W} / ${H}` : ''; const st = $('stage').getBoundingClientRect();
  const sc = Math.min(st.width / W, st.height / H); cv.style.width = W * sc + 'px'; cv.style.height = H * sc + 'px';
  const k = Math.min(1, (W * sc * dpr) / W); cv.width = Math.round(W * k); cv.height = Math.round(H * k);
}
let drawQ = false;
function draw() { if (drawQ || !TL) return; drawQ = true; requestAnimationFrame(() => { drawQ = false; renderFrame(ctx, cv.width, cv.height, tNow); updTime() }) }
onTile = () => { if (S.mode3d && LAYERS[S.base].url) { clearTimeout(rpT); rpT = setTimeout(() => { tileVer++; if (!exporting) draw() }, 400) } if (!exporting) draw() };
function estimate() { if (exporting || !TL) return; const [W, H] = outSize(), fps = +$('xfps').value, n = Math.ceil(TL.total * fps), f = s => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`; msg(`Durada ${f(TL.total)} · ${n.toLocaleString('ca')} fotogrames a ${W}×${H}` + ($('xfmt').value === 'png' ? ` · uns ${Math.round(n * W * H * 1.1 / 1e6 / 1000 * .9).toLocaleString('ca')} GB de PNG` : '')) }
function updTime() { const f = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`; $('time').textContent = `${f(tNow)} / ${f(TL.total)}`; $('scrub').value = Math.round(tNow / TL.total * 1000) }
function loop(ts) { if (!playing) return; tNow = (ts - t0) / 1000; if (tNow >= TL.total) { tNow = TL.total; playing = false; $('play').textContent = '▶' } renderFrame(ctx, cv.width, cv.height, tNow); updTime(); rafId = requestAnimationFrame(loop) }
$('play').onclick = () => { if (playing) { playing = false; $('play').textContent = '▶'; return } if (tNow >= TL.total - .05) tNow = 0; playing = true; $('play').textContent = '❚❚'; t0 = performance.now() - tNow * 1000; rafId = requestAnimationFrame(loop) };
$('scrub').oninput = e => { tNow = e.target.value / 1000 * TL.total; if (playing) t0 = performance.now() - tNow * 1000; draw() };

// ---------------------------------------------------------------- settings UI
function changed(rebuild) { persist(); if (rebuild) buildTL(); if (tNow > TL.total) tNow = TL.total; draw(); estimate() }
function buildUI() {
  const side = $('side'); let h = '';
  h += `<details open><summary>Dades per dia</summary><div class="sec" id="stats"></div></details>`;
  h += `<details><summary>Dies</summary><div class="sec" id="days"></div></details>`;
  SCHEMA.forEach(([title, ctrls], i) => {
    h += `<details${i === 0 ? ' open' : ''}><summary>${title}</summary><div class="sec">`;
    for (const [k, label, type, a, b, c] of ctrls) {
      const id = 'c_' + k;
      if (type === 'check') h += `<label class="chk"><input type="checkbox" id="${id}" data-k="${k}"> ${label}</label>`;
      else if (type === 'wpselect') { const names = [...new Set(DAYS.flatMap(d => d.wps.map(w => w.n)))]; h += `<label class="row"><span>${label}</span><select id="${id}" data-k="${k}">${names.map(n => `<option>${n.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]))}</option>`).join('')}</select></label>` }
      else if (type === 'select') h += `<label class="row"><span>${label}</span><select id="${id}" data-k="${k}">${Object.entries(a).map(([v, n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>`;
      else if (type === 'range') h += `<label class="row"><span>${label}</span><span class="rv"><input type="range" id="${id}" data-k="${k}" min="${a}" max="${b}" step="${c}"><output id="o_${k}"></output></span></label>`;
      else if (type === 'image') h += `<div class="row"><span>${label}</span><span class="imgc"><img id="pv_${k}" alt=""><label class="btn">Tria…<input type="file" accept="image/*" data-img="${k}" hidden></label><button class="btn" data-noimg="${k}">Treu</button></span></div>`;
      else if (type === 'color') h += `<label class="row"><span>${label}</span><input type="color" id="${id}" data-k="${k}"></label>`;
      else h += `<label class="row"><span>${label}</span><input type="text" id="${id}" data-k="${k}" placeholder="(automàtic)"></label>`;
    }
    h += `</div></details>`;
  });
  h += `<details><summary>Configuració i dades</summary><div class="sec">
   <p class="note">Desa la configuració per reutilitzar-la o passar-la a algú altre.</p>
   <div class="tools"><button class="btn" id="sExp">Desa configuració</button><label class="btn">Carrega configuració<input type="file" id="sImp" accept=".json" hidden></label><button class="btn" id="sReset">Restableix</button></div>
   <p class="note">Ruta: pots carregar un altre <code>route.json</code> amb el mateix format.</p>
   <div class="tools"><label class="btn">Carrega route.json<input type="file" id="rImp" accept=".json" hidden></label><button class="btn" id="rGpx">Descarrega GPX</button></div>
   <p class="note">Les capes web (satèl·lit, OpenTopoMap, etc.) es descarreguen en directe; per exportar, cal connexió. Respecta les condicions d’ús de cada proveïdor i mantén l’atribució.</p>
  </div></details>`;
  side.innerHTML = h;
  side.querySelectorAll('[data-k]').forEach(el => {
    const k = el.dataset.k, upd = () => { const o = $('o_' + k); if (o) o.textContent = (+el.value).toLocaleString('ca', { maximumFractionDigits: 2 }) };
    if (el.type === 'checkbox') el.checked = !!S[k]; else el.value = S[k]; upd();
    el.addEventListener('input', () => { S[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value; upd(); if (k === 'base' || k === 'relleuOver') ensureLocal(); if (k === 'font' || k === 'fontText') document.fonts.load(`700 40px "${S[k]}"`).then(draw, () => {}); changed(['intro', 'introSec', 'cards', 'cardSec', 'timing', 'secPerDay', 'kmPerSec', 'wpPause', 'outro', 'outroSec', 'transSec', 'car', 'carSec', 'pano', 'panoWp', 'panoSec', 'mode3d', 'dayIntro', 'dayIntroSec', 'dayOutro', 'dayOutroSec', 'hud', 'dProfile', 'textScale', 'hudPos'].includes(k)) });
  });
  side.querySelectorAll('[data-img]').forEach(el => { const k = el.dataset.img; showPv(k); el.onchange = async () => { const f = el.files[0]; if (!f) return; S[k] = await shrinkImg(f); showPv(k); changed() } });
  side.querySelectorAll('[data-noimg]').forEach(el => { const k = el.dataset.noimg; el.onclick = () => { S[k] = ''; showPv(k); changed() } });
  buildStats(); buildDays();
  $('sExp').onclick = () => download(new Blob([JSON.stringify(S, null, 1)], { type: 'application/json' }), 'configuracio-video.json');
  $('sImp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { S = { ...structuredClone(DEFAULTS), ...JSON.parse(await f.text()) }; computeDays(); buildUI(); ensureLocal(); changed(true) } catch (err) { alert('Fitxer no vàlid') } };
  $('sReset').onclick = () => { S = structuredClone(DEFAULTS); computeDays(); buildUI(); ensureLocal(); changed(true) };
  $('rImp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { ROUTE = JSON.parse(await f.text()); S.days = []; computeDays(); buildUI(); changed(true) } catch (err) { alert('Ruta no vàlida') } };
  $('rGpx').onclick = gpx;
}
function showPv(k) { const im = $('pv_' + k); if (!im) return; im.hidden = !S[k]; if (S[k]) im.src = S[k] }
async function shrinkImg(file) {
  const url = URL.createObjectURL(file), im = await imgLoad(url); URL.revokeObjectURL(url); if (!im) { alert('No s’ha pogut llegir la imatge'); return '' }
  const k = Math.min(1, 384 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
  c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); return c.toDataURL('image/png');
}
const hmStr = h => { const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min` };
const mide = d => { const th = d.len / 1000 / 4, tv = d.up / 400 + d.dn / 600; return Math.max(th, tv) + Math.min(th, tv) / 2 };
function statsData() {
  const rows = DAYS.map(d => { const imx = d.Z.indexOf(d.mx); return { t: dayTitle(d.i), sub: daySub(d.i), km: d.len, up: d.up, dn: d.dn, mx: d.mx, mn: d.mn, h: mide(d), maxKm: d.D[imx], wps: d.wps.map(w => w.n), pend: maxSlope(d) } });
  const T = rows.reduce((a, r) => ({ km: a.km + r.km, up: a.up + r.up, dn: a.dn + r.dn, mx: Math.max(a.mx, r.mx), mn: Math.min(a.mn, r.mn), h: a.h + r.h }), { km: 0, up: 0, dn: 0, mx: -1e9, mn: 1e9, h: 0 });
  return { rows, T };
}
function maxSlope(d) { let best = 0; for (let i = 0, j = 0; i < d.D.length; i++) { while (j < d.D.length - 1 && d.D[j] - d.D[i] < 300) j++; if (d.D[j] - d.D[i] >= 250) { const sl = Math.abs(d.Z[j] - d.Z[i]) / (d.D[j] - d.D[i]); if (sl > best) best = sl } } return best * 100 }
function statsText() {
  const { rows, T } = statsData(), f1 = m => fmtKmFix(m), L = [];
  L.push(`${ROUTE.title}`);
  if (CAR) L.push(`${S.carText || 'En cotxe'}: ${ROUTE.carFrom || ''} → ${ROUTE.start.n || ''} (${f1(CAR.len)} km, no compten)`);
  L.push('');
  rows.forEach(r => { L.push(`${r.t}: ${r.sub}`); L.push(`  ${f1(r.km)} km · +${fmtInt(r.up)} m · −${fmtInt(r.dn)} m · màx. ${fmtInt(r.mx)} m · mín. ${fmtInt(r.mn)} m · temps estimat ${hmStr(r.h)} · pendent màx. ${Math.round(r.pend)} %`); if (r.wps.length) L.push(`  Pas per: ${r.wps.join(', ')}`); L.push('') });
  L.push(`Total: ${rows.length} dies · ${f1(T.km)} km · +${fmtInt(T.up)} m · −${fmtInt(T.dn)} m · punt més alt ${fmtInt(T.mx)} m · temps estimat ${hmStr(T.h)}`);
  L.push('Temps estimat amb el mètode MIDE (4 km/h, 400 m/h de pujada, 600 m/h de baixada), sense parades. Altituds del model Copernicus de 30 m.');
  return L.join('\n');
}
const fmtKmFix = m => (m / 1000).toLocaleString('ca', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
function buildStats() {
  const el = $('stats'); if (!el) return; const { rows, T } = statsData(), esc = x => String(x).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  el.innerHTML = `<div class="tot"><b>${fmtKmFix(T.km)} km</b><span>+${fmtInt(T.up)} m · −${fmtInt(T.dn)} m</span><span>${rows.length} dies · punt més alt ${fmtInt(T.mx)} m · ${hmStr(T.h)} caminant</span>${CAR ? `<span>${esc(S.carText || 'En cotxe')}: ${fmtKmFix(CAR.len)} km (no compten)</span>` : ''}</div>` +
    rows.map((r, i) => `<div class="st"><div class="sth"><i style="background:${S.days[i].color}"></i><b>${esc(r.t)}</b><span>${esc(r.sub)}</span></div>
     <dl><div><dt>Distància</dt><dd>${fmtKmFix(r.km)} km</dd></div><div><dt>Pujada</dt><dd>+${fmtInt(r.up)} m</dd></div><div><dt>Baixada</dt><dd>−${fmtInt(r.dn)} m</dd></div><div><dt>Temps</dt><dd>${hmStr(r.h)}</dd></div><div><dt>Màxima</dt><dd>${fmtInt(r.mx)} m</dd></div><div><dt>Mínima</dt><dd>${fmtInt(r.mn)} m</dd></div><div><dt>Pendent</dt><dd>${Math.round(r.pend)} %</dd></div><div><dt>Waypoints</dt><dd>${r.wps.length}</dd></div></dl>
     ${r.wps.length ? `<p class="note">Pas per: ${r.wps.map(esc).join(' · ')}</p>` : ''}</div>`).join('') +
    `<p class="note">Temps: estimació MIDE. Màxima i mínima: altitud del dia. Pendent: el més fort en trams de 250–300 m.</p><p class="note">Temps estimat amb el mètode MIDE (4 km/h, 400 m/h de pujada, 600 m/h de baixada), sense parades.</p><div class="tools"><button class="btn" id="stCopy">Copia el text</button><button class="btn" id="stTxt">Descarrega .txt</button><button class="btn" id="stCsv">Descarrega .csv</button></div>`;
  $('stCopy').onclick = async () => { try { await navigator.clipboard.writeText(statsText()); $('stCopy').textContent = 'Copiat' } catch (e) { $('stCopy').textContent = 'No s’ha pogut copiar' } setTimeout(() => $('stCopy').textContent = 'Copia el text', 2000) };
  $('stTxt').onclick = () => download(new Blob([statsText()], { type: 'text/plain' }), 'dades-ruta-albanya-canigo.txt');
  $('stCsv').onclick = () => { const q = x => '"' + String(x).replace(/"/g, '""') + '"'; const lines = [['Dia', 'Tram', 'Km', 'Pujada (m)', 'Baixada (m)', 'Alt. màx (m)', 'Alt. mín (m)', 'Temps estimat', 'Pendent màx (%)', 'Waypoints'].map(q).join(';')]; rows.forEach(r => lines.push([r.t, r.sub, fmtKmFix(r.km), Math.round(r.up), Math.round(r.dn), Math.round(r.mx), Math.round(r.mn), hmStr(r.h), Math.round(r.pend), r.wps.join(', ')].map(q).join(';'))); download(new Blob(['\ufeff' + lines.join('\n')], { type: 'text/csv' }), 'dades-ruta-albanya-canigo.csv') };
}
function buildDays() {
  $('days').innerHTML = DAYS.map((d, i) => `<div class="day"><div class="dayh"><input type="checkbox" data-d="${i}" data-f="on" ${S.days[i].on ? 'checked' : ''} aria-label="Inclou el dia"><input type="color" data-d="${i}" data-f="color" value="${S.days[i].color}" aria-label="Color"><b>Dia ${i + 1}</b><small>${fmtKm(d.len)} km · +${fmtInt(d.up)} m</small></div>
   <input type="text" data-d="${i}" data-f="title" placeholder="Dia ${i + 1}"><input type="text" data-d="${i}" data-f="sub" placeholder=""></div>`).join('') +
   `<p class="note">Desmarca un dia per treure’l del vídeo. Els textos buits fan servir el text automàtic.</p><div class="tools"><button class="btn" id="palette">Colors per defecte</button></div>`;
  $('days').querySelectorAll('[data-d]').forEach(el => {
    const i = +el.dataset.d, f = el.dataset.f; if (el.type === 'text') { el.value = S.days[i][f] || ''; if (f === 'sub') el.placeholder = `${DAYS[i].from || 'Sortida'} → ${DAYS[i].to || 'Final'}` }
    el.addEventListener('input', () => { S.days[i][f] = el.type === 'checkbox' ? el.checked : el.value; changed(f === 'on'); buildStats() });
  });
  $('palette').onclick = () => { S.days.forEach((d, i) => d.color = DEF_COLORS[i % DEF_COLORS.length]); buildDays(); changed() };
}
function buildPresets() {
  $('presets').innerHTML = '<span>Estils:</span>' + Object.keys(PRESETS).map(n => `<button class="btn" data-p="${n}">${n}</button>`).join('');
  $('presets').querySelectorAll('[data-p]').forEach(b => b.onclick = () => { const keep = { days: S.days, headImg: S.headImg, carImg: S.carImg, titleText: S.titleText, introTitle: S.introTitle, introSub: S.introSub, outroText: S.outroText, carText: S.carText, panoText: S.panoText, panoWp: S.panoWp }; S = { ...structuredClone(DEFAULTS), ...PRESETS[b.dataset.p], ...keep }; buildUI(); ensureLocal(); changed(true) });
  $('xres').innerHTML = Object.entries(RES).map(([k, v]) => `<option value="${k}"${k === '1920x1080' ? ' selected' : ''}>${v}</option>`).join('');
  $('xres').onchange = () => { $('xcustom').hidden = $('xres').value !== 'custom'; sizePreview(); buildTL(); draw(); estimate() };
  $('xfps').onchange = $('xfmt').onchange = estimate;
  $('xw').oninput = $('xh').oninput = () => { sizePreview(); draw() };
}
async function ensureLocal() { const need = []; if (LAYERS[S.base].local) need.push(S.base); if (S.relleuOver > 0) need.push('relleu'); for (const n of need) if (!LOCAL[n]) { await loadLocal(n); draw() } }

// ---------------------------------------------------------------- downloads
async function download(blob, name) { try { const dl = window.claude?.use ? await window.claude.use('downloads') : null; if (dl) { await dl.save({ filename: name, data: blob }); return } } catch (e) { if (e?.code === 'declined') return; if (e?.code) { msg('No s’ha pogut descarregar (' + e.code + ')'); return } } const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 4000) }
function gpx() {
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const pt = (x, y, tag, inner = '') => { const [lo, la] = toLL(x, y); return `<${tag} lat="${la.toFixed(6)}" lon="${lo.toFixed(6)}"><ele>${elev(x, y).toFixed(0)}</ele>${inner}</${tag}>` };
  let w = '', t = ''; if (ROUTE.start.n) w += pt(ROUTE.start.x, ROUTE.start.y, 'wpt', `<name>${esc(ROUTE.start.n)}</name>`);
  const car = carPts(); if (car.length > 1) t += `<trk><name>${esc(S.carText || 'En cotxe')}</name><trkseg>${car.map(p => pt(p[0], p[1], 'trkpt')).join('')}</trkseg></trk>`;
  DAYS.forEach(d => { d.wps.forEach(p => w += pt(p.x, p.y, 'wpt', `<name>${esc(p.n)}</name><desc>${esc(dayTitle(d.i))}</desc>`)); t += `<trk><name>${esc(dayTitle(d.i))}: ${esc(daySub(d.i))}</name><trkseg>${d.line.map(p => pt(p[0], p[1], 'trkpt')).join('')}</trkseg></trk>` });
  download(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="ruta-canigo-video" xmlns="http://www.topografix.com/GPX/1/1"><metadata><name>${esc(ROUTE.title)}</name></metadata>${w}${t}</gpx>`], { type: 'application/gpx+xml' }), 'ruta-albanya-canigo.gpx');
}

// ---------------------------------------------------------------- export
let cancel = false;
$('xcancel').onclick = () => { cancel = true };
$('xgo').onclick = async () => {
  if (exporting) return; playing = false; $('play').textContent = '▶';
  const fmt = $('xfmt').value, [W, H] = outSize(), fps = +$('xfps').value, br = +$('xbr').value * 1e6 * (W * H / (1920 * 1080)) ** .75;
  if ((fmt === 'mp4' || fmt === 'webm' || fmt === 'webm-alpha') && !window.VideoEncoder) { msg('Aquest navegador no té WebCodecs. Fes servir Chrome o Edge, o tria «Gravació en temps real».'); return }
  if (fmt === 'mp4' && S.background === 'transparent') msg('Avís: l’MP4 no admet transparència; el fons sortirà negre.');
  exporting = true; cancel = false; $('xgo').disabled = true; $('xcancel').hidden = false; $('xbarw').hidden = false;
  try {
    await Promise.all([S.font, S.fontText].map(f => document.fonts.load(`700 40px "${f}"`))); await document.fonts.ready; await ensureLocal();
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { alpha: true });
    const N = Math.ceil(TL.total * fps), name = `albanya-canigo-${S.mode3d ? '3d-' : ''}${W}x${H}`;
    if (S.mode3d && window.THREE) { msg('Preparant el mapa 3D…'); await ensureTex3D() }
    if (fmt === 'rt') await exportRealtime(c, g, W, H, fps, br, name);
    else if (fmt === 'png') await exportPNG(c, g, W, H, fps, N, name);
    else await exportCodec(c, g, W, H, fps, N, br, fmt, name);
  } catch (e) { console.error(e); msg('Error: ' + (e.message || e)) }
  exporting = false; $('xgo').disabled = false; $('xcancel').hidden = true; draw();
};
const msg = t => $('xmsg').textContent = t;
const prog = (i, N, extra = '') => { $('xbar').style.width = (100 * i / N).toFixed(1) + '%'; msg(`Fotograma ${i} de ${N}${extra}`) };
async function frameAt(c, g, W, H, t) { if (!(S.mode3d && window.THREE)) { const st = stateAt(t), v = viewAt(st, W, H); await ensureTiles(v, W, H) } renderFrame(g, W, H, t) }
async function exportCodec(c, g, W, H, fps, N, br, fmt, name) {
  const alpha = fmt === 'webm-alpha', mp4 = fmt === 'mp4';
  const cands = mp4 ? ['avc1.640034', 'avc1.640033', 'avc1.640028', 'avc1.4d0034', 'avc1.42003e'] : ['vp09.00.51.08', 'vp09.00.41.08', 'vp09.00.31.08', 'vp8'];
  let cfg = null;
  for (const codec of cands) { const c0 = { codec, width: W, height: H, bitrate: Math.round(br), framerate: fps, ...(mp4 ? { avc: { format: 'avc' } } : {}), ...(alpha ? { alpha: 'keep' } : {}) }; try { const r = await VideoEncoder.isConfigSupported(c0); if (r.supported) { cfg = c0; break } } catch (e) {} }
  if (!cfg) throw new Error(alpha ? 'Aquest navegador no pot codificar vídeo amb transparència; prova la seqüència PNG.' : 'Còdec no disponible per a aquesta resolució.');
  const muxer = mp4 ? new Mp4Muxer.Muxer({ target: new Mp4Muxer.ArrayBufferTarget(), video: { codec: 'avc', width: W, height: H, frameRate: fps }, fastStart: 'in-memory' })
    : new WebMMuxer.Muxer({ target: new WebMMuxer.ArrayBufferTarget(), video: { codec: cfg.codec === 'vp8' ? 'V_VP8' : 'V_VP9', width: W, height: H, frameRate: fps, alpha } });
  let err = null; const enc = new VideoEncoder({ output: (ch, meta) => muxer.addVideoChunk(ch, meta), error: e => err = e });
  enc.configure(cfg);
  const t0 = performance.now();
  for (let i = 0; i < N; i++) {
    if (cancel) { enc.close(); msg('Exportació aturada.'); return } if (err) throw err;
    await frameAt(c, g, W, H, i / fps);
    const fr = new VideoFrame(c, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps), ...(alpha ? {} : { alpha: 'discard' }) });
    enc.encode(fr, { keyFrame: i % (fps * 2) === 0 }); fr.close();
    while (enc.encodeQueueSize > 6) await new Promise(r => setTimeout(r, 4));
    if (i % 5 === 0) { const el = (performance.now() - t0) / 1000, rem = el / (i + 1) * (N - i - 1); prog(i + 1, N, ` · queden ~${Math.ceil(rem)} s`); await new Promise(r => setTimeout(r, 0)) }
  }
  await enc.flush(); muxer.finalize(); enc.close();
  const blob = new Blob([muxer.target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' });
  download(blob, `${name}.${mp4 ? 'mp4' : 'webm'}`); prog(N, N); msg(`Fet: ${(blob.size / 1e6).toFixed(1)} MB, ${N} fotogrames.`);
}
async function exportPNG(c, g, W, H, fps, N, name) {
  const parts = []; const zip = new fflate.Zip((e, d, final) => { if (e) throw e; parts.push(d) });
  for (let i = 0; i < N; i++) {
    if (cancel) { msg('Exportació aturada.'); return }
    await frameAt(c, g, W, H, i / fps);
    const b = await new Promise(r => c.toBlob(r, 'image/png')); const f = new fflate.ZipPassThrough(`${name}/frame_${String(i).padStart(5, '0')}.png`); zip.add(f); f.push(new Uint8Array(await b.arrayBuffer()), true);
    if (i % 3 === 0) prog(i + 1, N);
  }
  zip.end(); const blob = new Blob(parts, { type: 'application/zip' }); download(blob, `${name}-png-${fps}fps.zip`); prog(N, N); msg(`Fet: ${N} imatges PNG a ${fps} fps (${(blob.size / 1e6).toFixed(0)} MB).`);
}
async function exportRealtime(c, g, W, H, fps, br, name) {
  if (!window.MediaRecorder) throw new Error('Aquest navegador no pot gravar vídeo.');
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'], type = types.find(t => MediaRecorder.isTypeSupported(t));
  // preload tiles of the whole timeline first (coarse)
  for (let t = 0; t < TL.total; t += .5) { if (cancel) return; const st = stateAt(t); await ensureTiles(viewAt(st, W, H), W, H); prog(Math.round(t * 10), Math.round(TL.total * 10), ' · preparant el mapa') }
  const rec = new MediaRecorder(c.captureStream(fps), { mimeType: type, videoBitsPerSecond: br }), ch = [];
  rec.ondataavailable = e => e.data.size && ch.push(e.data);
  const done = new Promise(r => rec.onstop = r); rec.start(500); const t0 = performance.now();
  await new Promise(r => { const step = () => { const t = (performance.now() - t0) / 1000; renderFrame(g, W, H, Math.min(t, TL.total)); prog(Math.round(Math.min(t, TL.total) * 10), Math.round(TL.total * 10), ' · gravant en temps real'); if (t < TL.total && !cancel) requestAnimationFrame(step); else r() }; step() });
  rec.stop(); await done; const blob = new Blob(ch, { type: type.split(';')[0] }); download(blob, `${name}.${type.includes('mp4') ? 'mp4' : 'webm'}`); msg(`Fet: ${(blob.size / 1e6).toFixed(1)} MB.`);
}

// ---------------------------------------------------------------- boot
(async function boot() {
  MAP = await (await fetch('data/map.json')).json(); ROUTE = await (await fetch('data/route.json')).json();
  decodeLines(); LABELS = MAP.labels;
  try { OUT = await (await fetch('data/outer.json')).json(); const eo = await imgLoad('data/elev_outer.png'); if (eo) { const c2 = document.createElement('canvas'); c2.width = eo.width; c2.height = eo.height; const g2 = c2.getContext('2d', { willReadFrequently: true }); g2.drawImage(eo, 0, 0); const d2 = g2.getImageData(0, 0, eo.width, eo.height).data; OELEV = new Float32Array(eo.width * eo.height); for (let i = 0; i < OELEV.length; i++) OELEV[i] = (d2[i * 4] * 256 + d2[i * 4 + 1]) / 10 - 50 } LABELS = LABELS.concat(OUT.labels) } catch (e) { OUT = null }
  const el = await imgLoad('data/elev.png'), c = document.createElement('canvas'); c.width = EW = el.width; c.height = EH = el.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(el, 0, 0);
  const px = g.getImageData(0, 0, EW, EH).data; ELEV = new Float32Array(EW * EH); for (let i = 0; i < EW * EH; i++) ELEV[i] = (px[i * 4] * 256 + px[i * 4 + 1]) / 10 - 50;
  buildHMax(); computeDays(); if (!S.introTitle) S.introTitle = ROUTE.title; $('htitle').textContent = ROUTE.title;
  buildPresets(); buildUI(); sizePreview(); buildTL();
  await ensureLocal(); await document.fonts.ready;
  $('loading').hidden = true; estimate(); tNow = Math.min(TL.total, (S.intro ? S.introSec : 0) + 4); draw();
  new ResizeObserver(() => { sizePreview(); draw() }).observe($('stage'));
})();
})();
