# Albanyà – Canigó · Estudi de vídeo

Pàgina web per generar el vídeo animat de la travessa Albanyà – Canigó (6 dies, 78,5 km, +4.800 m), pensada per a muntatge de pel·lícula. Tot funciona al navegador: no cal servidor ni instal·lar res.

## Com publicar-la a GitHub Pages

1. Crea un repositori nou a GitHub (per exemple `ruta-canigo-video`).
2. Puja-hi tot el contingut d'aquesta carpeta (pots arrossegar els fitxers a la web de GitHub amb *Add file → Upload files*).
3. Ves a **Settings → Pages**, a *Build and deployment* tria **Deploy from a branch**, branca `main` i carpeta `/ (root)`, i desa.
4. En un minut la pàgina serà a `https://<el-teu-usuari>.github.io/ruta-canigo-video/`.

Per provar-la abans en local: obre un terminal en aquesta carpeta i executa `python3 -m http.server`, i ves a `http://localhost:8000`. (Obrir `index.html` amb doble clic no funciona perquè el navegador bloqueja la lectura de les dades.)

## Què es pot personalitzar

Tot es configura al panell de la dreta i es veu al moment a la previsualització. La configuració es guarda sola al navegador i es pot desar en un fitxer (`Configuració i dades → Desa configuració`) per passar-la a algú altre.

- **Mapa en 3D**: relleu real amb càmera de dron que segueix el caminant. Es pot ajustar l'exageració del relleu, la inclinació i la distància de la càmera, l'angle de visió, l'orientació (darrere del caminant, cap al nord, angle fix o girant), el color del cel, la boira i el detall del mapa. Totes les altres opcions (capes, colors, textos, panell de dades, rètols) també funcionen en 3D.
- **Dies**: color de cada dia, títol i subtítol del rètol, i incloure o treure dies.
- **Mapa**: capa de fons (topogràfic propi, relleu en gris, satèl·lit, topogràfic Esri, OpenTopoMap, OpenStreetMap, clar o fosc minimalista, o cap), opacitat, ombrejat del relleu a sobre, brillantor, contrast, saturació, tint de color i vinyeta. També es pot fer el vídeo amb **fons croma** o **fons transparent** per posar la ruta sobre altres imatges.
- **Elements del mapa**: camins, pistes, carreteres, frontera i noms (pobles, cims, colls, refugis, fonts, ermites), amb mida, densitat i estil.
- **Traç de la ruta**: gruix, vora, resplendor, ruta pendent en fantasma, com es veuen els dies ja fets, marcador del caminant i el tram en cotxe.
- **Waypoints**: estil, quan apareixen, mida, altitud, animació, rètol gran en arribar-hi i pausa a cada waypoint.
- **Textos i dades**: tipus de lletra, mida i color; panell de dades (franja, targeta, només text o amagat) a dalt o a baix, amb km del dia, km totals, altitud, desnivell i perfil; títol fix a la cantonada.
- **Animació i càmera**: introducció, rètols de cada dia, durada per dia o velocitat en km/s, acceleració entre waypoints, càmera (segueix el caminant, molt a prop, dia sencer o ruta sencera), zoom, transicions i final amb resum.

Els botons d'**Estils** de la part de dalt són punts de partida ràpids (Clàssic, Satèl·lit, Cinema fosc, Paper, 3D dron, 3D satèl·lit, Croma, Només ruta).

El mapa té dues capes: una de detallada al voltant de la ruta (camins, corbes de nivell) i una de més general d'uns 156 × 128 km (del Cadí i la Cerdanya fins al mar, i del Rosselló fins a Girona), que es veu en les vistes generals i en la panoràmica.

**Panoràmica al cim (3D)**: quan el caminant arriba al waypoint triat (per defecte el Pic del Canigó), la càmera s'atura i fa un gir de 360° des del cim, amb els noms dels cims i pobles que es veuen. Es pot ajustar la durada, el gir, l'altura i la inclinació de la càmera, i el text del rètol, o desactivar-la.

**Zoom de cada dia**: a l'inici de cada dia la càmera mostra la vista general i s'acosta al caminant, i en acabar el dia s'allunya per mostrar el dia sencer. Es pot activar o desactivar per separat, triar-ne la durada i si la vista general és el dia o tota la ruta (secció «Animació i càmera»).

## Exportació

- **MP4 (H.264)** i **WebM (VP9)**: es generen fotograma a fotograma, sense salts, a la resolució i fotogrames per segon que triïs (fins a 4K i 60 fps). Cal **Chrome o Edge** d'escriptori.
- **WebM amb transparència**: per sobreposar la ruta en el muntatge (Premiere, DaVinci Resolve…). És més lent de generar.
- **Seqüència PNG (ZIP)**: una imatge per fotograma, amb transparència si el fons és transparent. És el format més segur per a muntatge professional, però ocupa molt.
- **Gravació en temps real**: per a navegadors sense WebCodecs; pot tenir algun salt.

Exportar triga una mica: depèn de la resolució i de la capa de mapa (les capes web, com el satèl·lit, s'han de descarregar mentre es genera).

## Dades i crèdits

- Ruta: `data/route.json`, marcada a mà sobre el mapa. També es pot descarregar en GPX des de la pàgina.
- Relleu: Copernicus DEM GLO-30 (© DLR e.V. 2010-2014 i © Airbus Defence and Space GmbH 2014-2018, proporcionat sota programa COPERNICUS per l'ESA).
- Camins, pobles i cims: © col·laboradors d'OpenStreetMap (ODbL), via Overture Maps Foundation.
- Capes web: Esri (World Imagery i World Topo Map), OpenTopoMap (CC-BY-SA), OpenStreetMap i CARTO. Cada proveïdor té les seves condicions d'ús; mantén l'atribució activada al vídeo quan les facis servir.
- Llibreries incloses a `lib/`: [mp4-muxer](https://github.com/Vanilagy/mp4-muxer), [webm-muxer](https://github.com/Vanilagy/webm-muxer) i [fflate](https://github.com/101arrowz/fflate) i [three.js](https://threejs.org) r149, totes amb llicència MIT.

## Estructura

```
index.html      la pàgina
app.js          tot el codi (render, animació, exportació)
style.css       estils de la interfície
data/           ruta, elements del mapa i model d'elevació
tiles/          mapa topogràfic i relleu propis
lib/            llibreries d'exportació de vídeo
```
