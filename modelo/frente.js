// Casa y terreno en 3D (escena compartida por render-estatico.js y visor.js). Metros. x: izquierda a derecha; y: desde el piso del portal; z: hacia la calle.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ponerEntorno } from './entorno.js';
import { bloqueVisto, pintura, repello, cemento, cesped, grava, madera, zinc, paredInterior, laminas, cielo as fondo } from './materiales.js';

import { LARGO, FONDO_CASA, ALTO_CUMBRERA, ALTO_ATRAS, CUMBRERA, ATRAS_RECTO, METIDO, GRUESO, ALTO_PARED, ALTO_INT, QUIEBRE, CAIDA_ATRAS, bajo, HOY, enX, eje, grueso } from './plan.js';
import { TERRAZA, tramos, huecosDe, pasos, techoEn, pisoDe, suelos, cubiertaDe, sobrante, PORTAL, fijo, aLoAncho } from './ampliar.js';

// Medido con cinta (LEVANTAMIENTO.md)
const DESNIVEL = 0.05; // el piso baja a la izquierda de la segunda columna
const VENTANAS = [
  { nombre: 'Frente: cuarto principal', piso: -DESNIVEL, x: 0.75, y: 1.07 - DESNIVEL, w: 1.00, h: 1.00 },
  { nombre: 'Frente: sala', x: 3.76, y: 0.76, w: 1.20, h: 1.20 },
  { nombre: 'Frente: cuarto 1', x: 7.43, y: 1.00, w: 1.00, h: 1.00 },
];
const PUERTAS = [{ x: 2.35, y: -DESNIVEL, w: 0.96, h: 2.10 }, { x: 5.41, w: 1.00, h: 2.10 }];

// Lado derecho. Largo y alturas medidos; ventanas y puerta, estimadas con la foto. x: desde la esquina del frente hacia atrás
const VENTANAS_D = [
  { nombre: 'Derecha: cuarto 1', x: 1.35, y: 1.00, w: 1.00, h: 1.00 },
  { nombre: 'Derecha: cuarto 2', x: 4.75, y: 1.00, w: 1.00, h: 1.00 },
  { nombre: 'Derecha: cuarto de atrás', x: 10.80, y: 0.85, w: 1.20, h: 0.85, persianas: true },
];
const PUERTAS_D = [{ x: 8.60, w: 1.00, h: 2.10 }];

// Atrás, medido mirando la casa desde atrás: x desde la esquina trasera derecha
// Después de 6.15 la pared cambia 0.20 de plano hasta la otra esquina. Se dijo que se mete, pero el lado
// izquierdo (13.11) solo cuadra con el derecho (12.90) si sale; se ajustó para que cuadre
const PUERTAS_T = [{ x: 0, w: 0.96, h: 2.10 }]; // alto estimado; x medida desde donde se mete la pared
const VENTANAS_T = [{ nombre: 'Atrás: cocina', x: 0.96 + 0.76, y: 2.20 - 0.20 - 0.85, w: 0.87, h: 0.85 }];

// Estimado por la foto: reemplazar al medir
const FONDO = -PORTAL.ya; // medido
const COL = 0.23; // medido
const COLUMNAS = [0.115, 3.495, 6.575, 9.475]; // centros, según separaciones medidas 3.15, 2.85 y 2.67
const CAPITEL = 1.85, REMATE = 0.05, VUELO = (0.32 - COL) / 2; // medido
const VIGA_ABAJO = 2.05; // medido
const VIGA_ARRIBA = VIGA_ABAJO + 0.45; // alto de viga medido, aproximado
const MURETE = 0.20, MURITO = { x: 5.33, w: 0.23, h: 0.40 }; // medido; x sale del paso de 0.90 hasta la columna 3
const ESCALON = 0.05; // medido: el portal sube lo mismo sobre el terreno en los dos niveles
const SUELO = -DESNIVEL - ESCALON, PUNTA = 0.50, ALERO = PUNTA + 0.15;
const CAIDA = 0.20 / (FONDO - COL); // pendiente medida en las vigas: 0.70 a 0.50

// Las sumas medidas en sitio deben cerrar
const cerca = (a, b) => Math.abs(a - b) < 0.005;
if (!cerca(PUERTAS[0].x + PUERTAS[0].w + 2.10, PUERTAS[1].x) || !cerca(PUERTAS[1].x + PUERTAS[1].w + 3.15, LARGO))
  throw new Error('Las medidas del frente no cierran');

export const escena = new THREE.Scene();
escena.fog = new THREE.Fog(0xcfe0ee, 110, 520); // el suelo se pierde en el horizonte
// Cielo como esfera que sigue a la cámara: escena.background se salta el tone mapping en pantalla y cambiaría de color al salir la foto
const esferaCielo = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), new THREE.MeshBasicMaterial({ map: fondo, side: THREE.BackSide, fog: false, depthWrite: false, depthTest: false }));
esferaCielo.renderOrder = -1; esferaCielo.frustumCulled = false;
esferaCielo.onBeforeRender = (r, e, camara) => esferaCielo.matrixWorld.copyPosition(camara.matrixWorld);
escena.add(esferaCielo);
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const M = {
  pared: pintura, columna: pintura, blanco: mat(0xf4f2ec), bloque: cemento,
  piso: mat(0xe9e2d6, { roughness: 0.4 }), junta: mat(0xc9c0b0), madera,
  marco: mat(0x7a4526), vidrio: mat(0x22323c, { roughness: 0.04, transparent: true, opacity: 0.55 }),
  techo: zinc, viga: mat(0x5b4636),
  cesped, grava, cemento, repello, oscuro: mat(0x3b3b3b),
};

export const techo = new THREE.Group(); // techo y cielo raso, para poder quitarlos y ver los cuartos
escena.add(techo);
// Materiales que el visor deja cambiar: piso de adentro y meseta de la cocina
export const ACABADOS = { piso: mat(0xd9d2c4, { roughness: 0.45, userData: { liso: true } }), meseta: mat(0xa7adb3, { roughness: 0.5 }) };
export const pisoReal = new THREE.Group(); // baldosas como están hoy; el visor lo oculta al probar otro piso
escena.add(pisoReal);
let grupo = escena;
function malla(geo, m, x, y, z) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = !m.transparent; o.receiveShadow = true; // el vidrio deja pasar el sol
  grupo.add(o);
  return o;
}
// UV en metros según hacia dónde mira cada cara, para que las texturas salgan a escala
function uvMetros(geo, x = 0, y = 0, z = 0) {
  const p = geo.attributes.position, n = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const X = p.getX(i) + x, Y = p.getY(i) + y, Z = p.getZ(i) + z, a = Math.abs(n.getX(i)), b = Math.abs(n.getY(i)), c = Math.abs(n.getZ(i));
    if (b >= a && b >= c) uv.setXY(i, X, Z); else if (a >= c) uv.setXY(i, Z, Y); else uv.setXY(i, X, Y);
  }
  return geo;
}
// Caja por sus esquinas mínima y máxima, con el canto biselado. Sin bisel (liso) lo que se arma por tramos seguidos: suelos y tabiques
for (const m of [M.piso, M.junta, M.cesped, M.grava]) m.userData.liso = true;
function caja(m, x0, y0, z0, x1, y1, z1) {
  const w = x1 - x0, h = y1 - y0, d = z1 - z0, menor = Math.min(w, h, d), x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2;
  const radio = Math.min(m.userData.radio ?? 0.012, menor * 0.3);
  const geo = m.userData.liso || menor < 0.04 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, radio > 0.03 ? 3 : 1, radio);
  return malla(uvMetros(geo, x, y, z), m, x, y, z);
}

// Pared vista de frente, con sus huecos; contorno de izquierda a derecha, por arriba
// afuera: material de la cara exterior (repello sin pintar, bloque); por dentro sigue pintada
export const paredes = [];
const alturaEn = (contorno, x) => { // alto de la pared en x
  const i = Math.max(1, contorno.findIndex(q => q[0] >= x - 0.001)), [a, b] = [contorno[i - 1], contorno[i]];
  return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
};
function pared(contorno, ventanas, puertas, afuera = M.pared) {
  const p = { contorno, ventanas, puertas, afuera, nodo: new THREE.Group() };
  grupo.add(p.nodo);
  paredes.push(p);
  levantar(p);
}
// Arma la pared, o la rehace después de mover o quitar (quitada: true) una ventana
// pintados: tramos [de, a] que quedaron dentro de una ampliación y van repellados y pintados por fuera
export function levantar({ contorno, ventanas: todas, puertas, afuera, nodo, base = SUELO, pintados = [] }) {
  const antes = grupo, ventanas = todas.filter(v => !v.quitada);
  for (const o of nodo.children) o.geometry.dispose();
  nodo.clear();
  grupo = nodo;
  const largo = contorno.at(-1)[0];
  const forma = new THREE.Shape([[0, base], [largo, base], ...contorno.toReversed()].map(q => new THREE.Vector2(...q)));
  for (const { x, y = 0, w, h } of [...ventanas, ...puertas])
    forma.holes.push(new THREE.Path([[x, y], [x, y + h], [x + w, y + h], [x + w, y]].map(q => new THREE.Vector2(...q))));
  malla(new THREE.ExtrudeGeometry(forma, { depth: GRUESO - 0.02, bevelEnabled: false }), M.pared, 0, 0, -GRUESO);
  malla(new THREE.ExtrudeGeometry(forma, { depth: 0.03, bevelEnabled: false }), afuera, 0, 0, -0.02); // sale 1 cm para tapar las puntas de los tabiques
  for (const [a, b] of pintados) {
    const alto = x => alturaEn(contorno, x);
    const capa = new THREE.Shape([[a, 0], [b, 0], [b, alto(b)], ...contorno.filter(q => q[0] > a && q[0] < b).toReversed(), [a, alto(a)]].map(q => new THREE.Vector2(...q)));
    for (const { x, y = 0, w, h } of [...ventanas, ...puertas]) { const x0 = Math.max(x, a + 0.005), x1 = Math.min(x + w, b - 0.005), y0 = Math.max(y, 0.005); if (x1 - x0 > 0.01) capa.holes.push(new THREE.Path([[x0, y0], [x0, y + h], [x1, y + h], [x1, y0]].map(q => new THREE.Vector2(...q)))); }
    malla(new THREE.ExtrudeGeometry(capa, { depth: 0.012, bevelEnabled: false }), M.pared, 0, 0, 0.008);
  }
  ventanas.forEach(ventana);
  puertas.forEach(puerta);
  grupo = antes;
}
// ¿Cabe la ventana v ahí? Dentro de la pared, bajo el cielo raso (2.40, o 0.08 bajo el techo donde baja; contorno cóncavo: basta mirar las dos esquinas de arriba) y sin tocar otro hueco
export function cabe({ contorno, ventanas, puertas }, v) {
  const m = 0.0999, tope = x => alturaEn(contorno, x) - 0.08;
  return v.x >= m && v.x + v.w <= contorno.at(-1)[0] - m && v.y >= m && v.y + v.h <= Math.min(2.40, tope(v.x), tope(v.x + v.w)) - m
    && [...ventanas.filter(o => o.nombre !== v.nombre && !o.quitada), ...puertas].every(({ x, y = 0, w, h }) =>
      v.x >= x + w + m || v.x + v.w <= x - m || v.y >= y + h + m || v.y + v.h <= y - m);
}
function ventana({ x, y, w, h, persianas }) {
  const b = 0.05;
  caja(M.vidrio, x, y, -0.09, x + w, y + h, -0.07);
  for (const X of [x, x + w / 2 - b / 2, x + w - b]) caja(M.blanco, X, y, -0.07, X + b, y + h, 0.02);
  for (const Y of [y, y + h - b]) caja(M.blanco, x, Y, -0.07, x + w, Y + b, 0.02);
  if (persianas) {
    for (let Y = y + 0.1; Y < y + h - b; Y += 0.09) caja(M.techo, x, Y, -0.06, x + w, Y + 0.07, -0.03);
    return;
  }
  for (const k of [1, 2]) caja(M.blanco, x, y + h * k / 3 - 0.01, -0.05, x + w, y + h * k / 3 + 0.01, -0.02);
  for (const k of [1, 3]) caja(M.blanco, x + w * k / 4 - 0.01, y, -0.05, x + w * k / 4 + 0.01, y + h, -0.02);
}
function puerta({ x, y = 0, w, h }) {
  const b = 0.06;
  caja(M.madera, x + b, y, -0.09, x + w - b, y + h - b, -0.05);
  caja(M.marco, x, y, -GRUESO, x + b, y + h, 0.02);
  caja(M.marco, x + w - b, y, -GRUESO, x + w, y + h, 0.02);
  caja(M.marco, x, y + h - b, -GRUESO, x + w, y + h, 0.02);
  for (const [a, c] of [[0.15, 0.95], [1.10, 1.90]]) for (const i of [0, 1]) {
    const ancho = (w - 2 * b - 0.30) / 2, X = x + b + 0.10 + i * (ancho + 0.10);
    caja(M.madera, X, y + a, -0.05, X + ancho, y + c, -0.03);
  }
  malla(new THREE.SphereGeometry(0.03, 16, 12), M.techo, x + w - 0.13, y + 1.0, -0.02);
}

pared([[0, ALTO_PARED], [LARGO, ALTO_PARED]], VENTANAS, PUERTAS);

// Lados y parte de atrás, con el mismo perfil de techo
const perfilLado = [[0, ALTO_PARED], [CUMBRERA, ALTO_CUMBRERA], [FONDO_CASA, ALTO_ATRAS]];
grupo = new THREE.Group();
grupo.position.x = LARGO; grupo.rotation.y = Math.PI / 2;
pared(perfilLado, VENTANAS_D, PUERTAS_D, M.repello);
escena.add(grupo);
grupo = escena;
for (const [x, z, largo, v, d] of [
  [LARGO, -FONDO_CASA, ATRAS_RECTO, [], []],
  [LARGO - ATRAS_RECTO, -FONDO_CASA + METIDO, LARGO - ATRAS_RECTO, VENTANAS_T, PUERTAS_T],
]) {
  grupo = new THREE.Group();
  grupo.position.set(x, 0, z); grupo.rotation.y = Math.PI;
  pared([[0, ALTO_ATRAS], [largo, ALTO_ATRAS]], v, d, bloqueVisto);
  escena.add(grupo);
}
grupo = escena;
caja(M.bloque, LARGO - ATRAS_RECTO - GRUESO, SUELO, -FONDO_CASA + METIDO, LARGO - ATRAS_RECTO, ALTO_ATRAS, -FONDO_CASA); // escalón de la pared

// Lado izquierdo, visto desde afuera: x desde la esquina de atrás hacia el frente
{
  const L = FONDO_CASA - METIDO; // 13.10; medido 4.66 + 1 + 3.62 + 0.70 + 1.63 + 0.70 + 0.80 = 13.11
  const desdeFrente = [ // medidas desde la esquina del frente; alturas estimadas con la foto
    { nombre: 'Izquierda: cuarto principal', s: 4.66, y: 1.00, w: 1.00, h: 1.00 },
    { nombre: 'Izquierda: cocina, primera', s: 9.28, y: 1.30, w: 0.70, h: 0.80 }, // alto y altura medidos
    { nombre: 'Izquierda: baño principal', s: 7.70, y: 1.70, w: 0.50, h: 0.40 }, // ventanita del baño: centrada en la pared del baño; tamaño estimado
    { nombre: 'Izquierda: cocina, segunda', s: 10.91 + 0.70, y: 1.30, w: 0.70, h: 0.80 }, // igual a la anterior, medido
  ];
  grupo = new THREE.Group();
  grupo.position.z = -L; grupo.rotation.y = -Math.PI / 2;
  pared([[0, ALTO_ATRAS], [L - CUMBRERA, ALTO_CUMBRERA], [L, ALTO_PARED]], desdeFrente.map(({ s, ...v }) => ({ ...v, x: L - s - v.w })), [], bloqueVisto);
  escena.add(grupo);
  grupo = escena;
}

// Piso del portal con baldosas
for (const [a, b, y] of [[0, COLUMNAS[1], -DESNIVEL], [COLUMNAS[1], LARGO, 0]]) {
  caja(M.piso, a, SUELO, 0, b, y, FONDO);
  for (let x = a + 0.45; x < b; x += 0.45) caja(M.junta, x, y, 0, x + 0.006, y + 0.002, FONDO);
  for (let z = 0.45; z < FONDO; z += 0.45) caja(M.junta, a, y, z, b, y + 0.002, z + 0.006);
}

// Columnas
const zc = FONDO - COL / 2;
COLUMNAS.forEach((x, i) => {
  const r = COL / 2;
  caja(M.columna, x - r, i === 0 ? -DESNIVEL : 0, zc - r, x + r, CAPITEL, zc + r);
  caja(M.blanco, x - r - VUELO, CAPITEL, zc - r - VUELO, x + r + VUELO, CAPITEL + REMATE, zc + r + VUELO);
  caja(M.columna, x - r, CAPITEL + REMATE, zc - r, x + r, VIGA_ARRIBA, zc + r);
  if (i === 1) caja(M.bloque, x - 0.21, SUELO, FONDO - 0.30, x + 0.21, 0.60 - DESNIVEL, FONDO + 0.10); // base medida: 0.42 x 0.40 x 0.60
});

// Viga con esquinas en arco entre dos apoyos
function viga(largo, arriba0 = VIGA_ARRIBA, arriba1 = VIGA_ARRIBA, grueso = 0.13) {
  const s = new THREE.Shape(), a = CAPITEL + REMATE, r = 0.32;
  s.moveTo(0, arriba0); s.lineTo(0, a);
  s.quadraticCurveTo(0.03, VIGA_ABAJO, r, VIGA_ABAJO);
  s.lineTo(largo - r, VIGA_ABAJO);
  s.quadraticCurveTo(largo - 0.03, VIGA_ABAJO, largo, a);
  s.lineTo(largo, arriba1);
  return new THREE.ExtrudeGeometry(s, { depth: grueso, bevelEnabled: false });
}
for (let i = 0; i < 3; i++)
  malla(viga(COLUMNAS[i + 1] - COLUMNAS[i] - COL), M.pared, COLUMNAS[i] + COL / 2, 0, zc - 0.065);
for (const x of COLUMNAS)
  malla(viga(FONDO - COL, VIGA_ABAJO + 0.50, VIGA_ABAJO + 0.70, 0.12), M.pared, x - 0.06, 0, FONDO - COL).rotation.y = Math.PI / 2;

// Puntas de esas vigas, que salen hacia la calle pasada la columna
const perfil = new THREE.Shape([[0, 0], [PUNTA, 0], [PUNTA, 0.50 - CAIDA * PUNTA], [0, 0.50]].map(q => new THREE.Vector2(...q)));
for (const x of COLUMNAS)
  malla(new THREE.ExtrudeGeometry(perfil, { depth: 0.12, bevelEnabled: false }), M.columna, x + 0.06, VIGA_ABAJO, FONDO).rotation.y = -Math.PI / 2;

// Murete de bloque a los lados de la entrada
const mz0 = zc - 0.08, mz1 = zc + 0.08;
caja(M.bloque, COLUMNAS[1] + COL / 2, SUELO, mz0, MURITO.x, MURETE, mz1);
const MURITO2 = COLUMNAS[2] + COL / 2 + 1.20; // estimado por la foto, igual al otro en alto y ancho
for (const x of [MURITO.x, MURITO2]) caja(M.bloque, x, 0, mz0 - 0.035, x + MURITO.w, MURITO.h, mz1 + 0.035);
caja(M.bloque, COLUMNAS[2] + COL / 2, SUELO, mz0, COLUMNAS[3] - COL / 2, MURETE, mz1);

// Techo metálico ondulado: baja desde la pared hacia la calle
const zF = FONDO + ALERO, x0 = -0.40, x1 = LARGO + 0.40; // medido; se asume igual a los dos lados
const CAIDA_FRENTE = (ALTO_CUMBRERA - ALTO_PARED) / CUMBRERA;
const techoY = z => 0.08 + (z > 0 ? ALTO_PARED - CAIDA * z
  : z > -CUMBRERA ? ALTO_PARED - CAIDA_FRENTE * z
  : ALTO_CUMBRERA + CAIDA_ATRAS * (z + CUMBRERA));
// Techo de hoy por tramos: [x, y, x, y] en la planta y su alto. Con una ampliación más alta encima, ahí se recorta (levantarAnexos)
const CASA_Y = FONDO_CASA - METIDO + 0.25, PISO_TERRAZA = -0.15, ALTO_TERRAZA = PISO_TERRAZA + 2.02; // escalón de 0.15 bajando de la casa
const enCasa = (x, y) => techoY(-y), enTerraza = (x, y) => ALTO_ATRAS + (ALTO_TERRAZA - ALTO_ATRAS) * (y - FONDO_CASA) / (TERRAZA.yb + 0.15 - FONDO_CASA);
const LAMINAS = [[x0, -zF, x1, 0, enCasa], [x0, 0, x1, CUMBRERA, enCasa], [x0, CUMBRERA, x1, CASA_Y, enCasa], [TERRAZA.xa - 0.15, FONDO_CASA, TERRAZA.xb + 0.15, TERRAZA.yb + 0.15, enTerraza]];
const CARRIOLAS = [0.1, 0.85, 1.6, zF - 0.08, -1.3, -2.5, -3.7, -5, -6.3, -7.6, -8.9, -10.2, -11.5, -12.8].map(z => [x0, -z - 0.03, x1, -z + 0.03]);

// Terraza de atrás. Medido: fondo 4.60 hasta las columnas, ancho 6.00 desde 5.95 de la esquina trasera derecha, 2.02 de alto en el borde
{
  const { xa, xb } = TERRAZA, z0 = -FONDO_CASA, z1 = -TERRAZA.yb, piso = PISO_TERRAZA, alto = ALTO_TERRAZA;
  caja(M.cemento, xa, piso - 0.15, z1, xb, piso, z0); // cemento
  // Tres columnas de bloque de 0.40 (medido). shortcut: posiciones estimadas (puntas y centro), medir la separación
  for (const x of [xa + 0.20, (xa + xb) / 2, xb - 0.20]) caja(M.bloque, x - 0.20, piso, z1, x + 0.20, piso + 1.85, z1 + 0.40); // alto medido desde el piso de la terraza
  for (const y of [piso + 1.85, (piso + 1.85 + alto) / 2]) caja(M.viga, xa, y, z1 + 0.12, xb, y + (alto - piso - 1.85) / 2, z1 + 0.28); // dos carriolas, una sobre otra
}

// Terreno: acompaña el desnivel del piso; shortcut: escalón recto en la columna 2, medir dónde baja de verdad
caja(M.cesped, -40, SUELO - 0.1, -FONDO_CASA, COLUMNAS[1], SUELO, 40);
caja(M.cesped, COLUMNAS[1], SUELO - 0.1, -FONDO_CASA, 50, -ESCALON, 40);
// shortcut: detrás de la casa el terreno se supone 0.05 bajo el piso de la terraza; medirlo
caja(M.cesped, -40, -0.40, -200, 80, -0.20, -FONDO_CASA);
caja(M.cesped, 16, SUELO - 0.1, -FONDO_CASA, 80, -ESCALON, 40); // el resto del terreno al lado derecho
const despejar = ponerEntorno({ escena, mat, caja, malla, M });
caja(M.grava, -1, SUELO, FONDO + 0.5, COLUMNAS[1], SUELO + 0.01, 12.2);
caja(M.grava, COLUMNAS[1], SUELO, FONDO + 0.5, LARGO + 0.5, 0.01 - ESCALON, 12.2);

// Interior, según plano/planta.py y LEVANTAMIENTO.md. Coordenadas de la planta: x desde la esquina izquierda, y del frente hacia atrás (z = -y)
{
  const cielo = laminas;
  const ATRAS_I = FONDO_CASA - METIDO; // la parte izquierda de atrás sale 0.20
  caja(ACABADOS.piso, 0, -0.03, -FONDO_CASA, LARGO, 0, 0);
  caja(ACABADOS.piso, 0, -0.03, -ATRAS_I, LARGO - ATRAS_RECTO, 0, -FONDO_CASA);
  {
    grupo = techo;
    for (const [x, ancho, fin] of [[0, LARGO - ATRAS_RECTO, ATRAS_I], [LARGO - ATRAS_RECTO, ATRAS_RECTO, FONDO_CASA]])
      perfilada(cielo, x, ancho,
        [[0, ALTO_INT], [QUIEBRE, ALTO_INT], [fin, bajo(fin)], [fin, bajo(fin) + 0.02], [QUIEBRE, ALTO_INT + 0.02], [0, ALTO_INT + 0.02]]);
    grupo = escena;
  }
}
// Pieza de perfil constante a lo ancho: puntos [y desde el frente, alto]
function perfilada(m, x, ancho, puntos) {
  malla(new THREE.ExtrudeGeometry(new THREE.Shape(puntos.map(q => new THREE.Vector2(...q))), { depth: ancho, bevelEnabled: false }), m, x, 0, 0).rotation.y = Math.PI / 2;
}
// Paredes de adentro (plan.js): se rehacen todas al cambiar una propuesta
paredInterior.userData.liso = true;
const tabiques = new THREE.Group();
escena.add(tabiques);
export function levantarTabiques(lista) {
  const antes = grupo;
  for (const o of tabiques.children) o.geometry.dispose();
  tabiques.clear();
  grupo = tabiques;
  for (const w of lista) {
    const x = enX(w), { c, l0, l1 } = eje(w), g = grueso(w) / 2;
    const bloque = (mt, a, b, y0, y1, s = g) => x ? caja(mt, a, y0, -c - s, b, y1, -c + s) : caja(mt, c - s, y0, -b, c + s, y1, -a);
    const tramo = (a, b, y0, y1 = Infinity) => { // hasta y1, o hasta el cielo raso
      if (b - a < 0.001) return;
      if (x || b <= QUIEBRE) { bloque(paredInterior, a, b, y0, Math.min(y1, bajo(x ? c : b))); return; }
      const alto = y => Math.min(y1, bajo(y));
      perfilada(paredInterior, c - g, 2 * g, [[a, y0], [b, y0], [b, alto(b)], ...(a < QUIEBRE ? [[QUIEBRE, alto(QUIEBRE)]] : []), [a, alto(a)]]);
    };
    let desde = l0;
    for (const { a, b, abajo, arriba, puerta } of w.huecos.toSorted((p, q) => p.a - q.a)) {
      tramo(desde, a, 0);
      if (abajo > 0) tramo(a, b, 0, abajo);
      tramo(a, b, arriba);
      if (puerta) { // marco
        bloque(M.marco, a, a + 0.04, 0, arriba, g + 0.01); bloque(M.marco, b - 0.04, b, 0, arriba, g + 0.01);
        bloque(M.marco, a, b, arriba - 0.04, arriba, g + 0.01);
      }
      desde = b;
    }
    tramo(desde, l1, 0);
  }
  grupo = antes;
}
levantarTabiques(HOY);

// ---- Ampliaciones (ampliar.js) ----
const obra = new THREE.Group(), cubierta = new THREE.Group(), [, MURO_DER, MURO_ATRAS, , MURO_IZQ] = paredes;
escena.add(obra); techo.add(cubierta);
export const cuartosNuevos = []; // para la lámpara al caminar, como CUARTOS
// Zinc ondulado sobre un rectángulo de la planta, con el alto que dé la función; las ondas corren hacia donde baja
function lamina(xa, ya, xb, yb, alto, ondaEnX = true) {
  const n = l => Math.max(8, Math.ceil(l / 0.0115)), geo = new THREE.PlaneGeometry(xb - xa, yb - ya, ondaEnX ? n(xb - xa) : 1, ondaEnX ? 1 : n(yb - ya)).rotateX(-Math.PI / 2), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + (xa + xb) / 2, y = (ya + yb) / 2 - p.getZ(i);
    p.setXYZ(i, x, alto(x, y) + 0.02 * Math.sin((ondaEnX ? x : y) * 2 * Math.PI / 0.15), -y);
  }
  geo.computeVertexNormals();
  malla(uvMetros(geo), M.techo, 0, 0, 0);
}
// Pieza recta que sigue la caída del techo: de lo a hi metros respecto al alto dado
function inclinada(m, xa, ya, xb, yb, alto, lo, hi) {
  const geo = new THREE.BoxGeometry(xb - xa, 1, yb - ya), p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) + (xa + xb) / 2, y = (ya + yb) / 2 - p.getZ(i); p.setXYZ(i, x, alto(x, y) + (p.getY(i) > 0 ? hi : lo), -y); }
  geo.computeVertexNormals();
  malla(uvMetros(geo), m, 0, 0, 0);
}
// Hacia dónde mira cada pared por fuera: dónde empieza, giro, y su x según los metros de la planta
const ORIENTAR = { frente: (c, a, b) => [a, -c, 0, t => t - a], atras: (c, a, b) => [b, -c, Math.PI, t => b - t], der: (c, a, b) => [c, -a, Math.PI / 2, t => t - a], izq: (c, a, b) => [c, -b, -Math.PI / 2, t => b - t] };
export function levantarAnexos(lista) {
  const antes = grupo;
  for (const g of [obra, cubierta]) { g.traverse(o => o.geometry?.dispose()); g.clear(); }
  cuartosNuevos.length = 0;
  despejar(lista);
  grupo = cubierta;
  for (const [xa, ya, xb, yb, alto] of LAMINAS) for (const q of sobrante([xa, ya, xb, yb], alto, lista)) lamina(...q, alto);
  for (const q of CARRIOLAS) for (const [xa, ya, xb, yb] of sobrante(q, enCasa, lista)) { const y = enCasa(0, (q[1] + q[3]) / 2); caja(M.viga, xa, y - 0.11, -yb, xb, y - 0.035, -ya); }
  // Pasos hacia la casa: puertas nuevas en sus paredes de afuera
  const nuevas = pasos(lista), tapados = lista.flatMap((z, i) => z.cerrada ? tramos(lista, i).filter(t => t.contra?.casa).map(t => ({ lado: t.contra.lado, a: t.a, b: t.b })) : []);
  for (const [p, lado, local] of [[MURO_DER, 'der', h => h.a], [MURO_ATRAS, 'atras', h => LARGO - h.b], [MURO_IZQ, 'izq', h => FONDO_CASA - METIDO - h.b]]) {
    p.puertas = [...p.puertas.filter(q => !q.paso), ...nuevas.filter(h => h.lado === lado).map(h => ({ x: local(h), w: h.b - h.a, h: h.arriba, paso: true }))];
    p.pintados = tapados.filter(t => t.lado === lado).map(t => { const x = local(t); return [x, x + t.b - t.a]; });
    levantar(p);
  }
  lista.forEach((z, i) => {
    const piso = pisoDe(z), [hondo] = suelos(z), alto = (x, y) => techoEn(z, x, y), ts = tramos(lista, i);
    grupo = obra;
    caja(z.cerrada ? ACABADOS.piso : M.cemento, z.xa, hondo - 0.1, -z.yb, z.xb, piso, -z.ya);
    for (const t of ts) {
      const [x, zz, giro, local] = ORIENTAR[t.lado](fijo(z, t.lado), t.a, t.b), L = t.b - t.a;
      const arriba = l => aLoAncho(t.lado) ? alto(l, fijo(z, t.lado)) : alto(fijo(z, t.lado), l);
      if (!z.cerrada && t.contra) continue;
      if (!z.cerrada) { // columnas y viga en los lados libres
        const n = Math.ceil(L / 4), c = fijo(z, t.lado), hacia = t.lado === 'atras' || t.lado === 'der' ? -1 : 1, q = (a, b, s0, s1) => { const [c0, c1] = [c + hacia * s0, c + hacia * s1].sort((p, r) => p - r); return aLoAncho(t.lado) ? [a, c0, b, c1] : [c0, a, c1, b]; };
        for (let k = 0; k <= n; k++) { const l = Math.min(t.b - 0.25, Math.max(t.a, t.a + L * k / n - 0.125)), [xa, ya, xb, yb] = q(l, l + 0.25, 0, 0.25); caja(M.columna, xa, piso, -yb, xb, Math.min(alto(xa, ya), alto(xb, yb)) - 0.30, -ya); }
        inclinada(M.pared, ...q(t.a, t.b, 0.05, 0.20), alto, -0.40, -0.12);
        continue;
      }
      const nodo = new THREE.Group(); nodo.position.set(x, 0, zz); nodo.rotation.y = giro; obra.add(nodo);
      if (!t.contra) {
        const hs = huecosDe(lista, i, t.lado).filter(h => h.a > t.a - 0.001 && h.b < t.b + 0.001).map(h => ({ x: Math.min(local(h.a), local(h.b)), y: h.abajo, w: h.b - h.a, h: h.arriba - h.abajo, puerta: h.puerta }));
        levantar({ contorno: [t.a, t.b].map(l => [local(l), arriba(l) - 0.04]).sort((p, q) => p[0] - q[0]), ventanas: hs.filter(h => !h.puerta), puertas: hs.filter(h => h.puerta), afuera: M.pared, nodo, base: hondo - 0.05 });
        continue;
      }
      // Donde topa con una pared que ya está, solo se levanta lo que falta hasta el techo nuevo
      grupo = nodo;
      const n = Math.ceil(L / 0.25), pares = Array.from({ length: n + 1 }, (_, k) => { const l = t.a + L * k / n; return [local(l), t.contra.alto(l) - 0.02, arriba(l) - 0.04]; });
      for (let k = 0, tira = []; k <= n + 1; k++) {
        if (pares[k] && pares[k][2] - pares[k][1] > 0.02) { tira.push(pares[k]); continue; }
        if (tira.length > 1) { // la pared de la vecina está del otro lado de la línea
          const forma = new THREE.Shape([...tira.map(([d, b]) => [d, b]), ...tira.toReversed().map(([d, , a]) => [d, a])].map(q => new THREE.Vector2(...q)));
          malla(new THREE.ExtrudeGeometry(forma, { depth: GRUESO, bevelEnabled: false }), M.pared, 0, 0, 0);
        }
        tira = [];
      }
      grupo = obra;
    }
    if (z.cerrada) cuartosNuevos.push([z.xa, z.ya, z.xb, z.yb]);
    grupo = cubierta;
    const baja = aLoAncho(z.cae), techos = cubiertaDe(lista, i), k = baja ? 1 : 0, a = Math.min(...techos.map(q => q[k])), b = Math.max(...techos.map(q => q[k + 2])), n = Math.ceil((b - a) / 1.2);
    for (const q of techos) {
      lamina(...q, alto, baja);
      for (let c = 0; c <= n; c++) { const l = a + 0.04 + (b - a - 0.08) * c / n; if (l > q[k] && l < q[k + 2]) inclinada(M.viga, ...(baja ? [q[0], l - 0.03, q[2], l + 0.03] : [l - 0.03, q[1], l + 0.03, q[3]]), alto, -0.12, -0.04); }
    }
    if (z.cerrada) caja(laminas, z.xa + 0.02, Math.min(ALTO_INT, z.alto - 0.14), -z.yb + 0.02, z.xb - 0.02, Math.min(ALTO_INT, z.alto - 0.14) + 0.02, -z.ya - 0.02);
  });
  grupo = antes;
}
levantarAnexos([]);

// Piso de cada espacio como se ve en las fotos 07 a 21. Dibujo de las baldosas hecho a mano en un canvas: es parecido, no igual
{
  const dibujos = {
    grecas: c => { // sala y comedor: blanca con greca negra
      c.fillStyle = '#efeee9'; c.fillRect(0, 0, 256, 256);
      c.strokeStyle = '#2e2e2e'; c.lineWidth = 16; c.beginPath();
      for (const [x, y] of [[36, 220], [36, 36], [220, 36], [220, 220], [100, 220], [100, 100], [156, 100], [156, 160]]) c.lineTo(x, y);
      c.stroke();
    },
    medallon: c => { // cocina, pasillo y baño de la derecha: crema con rombo y medallón café
      c.fillStyle = '#eee4d2'; c.fillRect(0, 0, 256, 256);
      c.strokeStyle = '#7a4a2a'; c.lineWidth = 10; c.beginPath();
      c.moveTo(128, 18); c.lineTo(238, 128); c.lineTo(128, 238); c.lineTo(18, 128); c.closePath(); c.stroke();
      c.fillStyle = '#9c6a44'; c.beginPath(); c.arc(128, 128, 38, 0, 7); c.fill();
      c.fillStyle = '#7a4a2a'; for (const [x, y] of [[0, 0], [256, 0], [0, 256], [256, 256]]) { c.beginPath(); c.arc(x, y, 30, 0, 7); c.fill(); }
    },
    rombos: c => { // baño del cuarto principal: crema con rombos dorados
      c.fillStyle = '#efe2c2'; c.fillRect(0, 0, 256, 256);
      c.fillStyle = '#c69c45';
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
        const x = 32 + i * 64, y = 32 + j * 64;
        c.beginPath(); c.moveTo(x, y - 16); c.lineTo(x + 16, y); c.lineTo(x, y + 16); c.lineTo(x - 16, y); c.fill();
      }
    },
    gris: c => { c.fillStyle = '#c8ccce'; c.fillRect(0, 0, 256, 256); }, // cuartos: claro liso (estimado)
  };
  const texturas = {};
  for (const [nombre, dibujar] of Object.entries(dibujos)) {
    const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 256;
    const c = lienzo.getContext('2d'); dibujar(c);
    c.strokeStyle = '#9d968a'; c.lineWidth = 5; c.strokeRect(0, 0, 256, 256); // junta
    const t = new THREE.CanvasTexture(lienzo);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
    texturas[nombre] = t;
  }
  // Espacio por sus esquinas en la planta (x, y desde el frente), con su baldosa y su lado en metros
  const espacio = (tipo, xa, ya, xb, yb, lado = 0.40) => {
    const t = texturas[tipo].clone();
    t.repeat.set((xb - xa) / lado, (yb - ya) / lado);
    const geo = new THREE.PlaneGeometry(xb - xa, yb - ya).rotateX(-Math.PI / 2);
    const o = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: t, roughness: 0.35 }));
    o.position.set((xa + xb) / 2, 0.002, -(ya + yb) / 2); o.receiveShadow = true;
    pisoReal.add(o);
  };
  espacio('grecas', 3.61, 0.15, 6.35, 6.89, 0.33);
  espacio('medallon', 3.61, 7.01, 6.35, 9.76);
  espacio('medallon', 0.15, 8.96, 3.39, 13.00);
  espacio('medallon', 6.35, 8.60, 9.41, 9.76);
  espacio('medallon', 6.47, 6.86, 9.41, 8.48);
  espacio('rombos', 0.15, 7.06, 3.49, 8.84, 0.30);
  espacio('gris', 0.15, 0.15, 3.49, 6.94, 0.45);
  espacio('gris', 6.47, 0.15, 9.41, 3.41, 0.45);
  espacio('gris', 6.47, 3.53, 9.41, 6.74, 0.45);
  espacio('gris', 3.51, 9.88, 9.41, 12.75, 0.45);
}

// Muebles y cocina, según las fotos 07 a 21. shortcut: tamaños y sitios estimados, piezas sencillas a escala
{
  const tela = mat(0x6f7a3a, { userData: { radio: 0.07 } }), cama = mat(0x4a6fa5, { userData: { radio: 0.08 } }), losa = mat(0xa7adb3, { roughness: 0.5 }), acero = mat(0xb8bcc0, { roughness: 0.35, metalness: 0.6 });
  const loza = mat(0xf7f7f2, { roughness: 0.15, userData: { radio: 0.05 } }), oscuro = mat(0x3b3b3b);
  // Mueble por sus esquinas en la planta (x, y desde el frente) y su alto
  const m = (mt, xa, ya, xb, yb, h, y0 = 0) => caja(mt, xa, y0, -yb, xb, y0 + h, -ya);
  const patas = (xa, ya, xb, yb, h, g) => { for (const x of [xa, xb - g]) for (const y of [ya, yb - g]) m(M.madera, x, y, x + g, y + g, h); };
  const mesa = (xa, ya, xb, yb) => { patas(xa + 0.05, ya + 0.05, xb - 0.05, yb - 0.05, 0.72, 0.06); m(M.madera, xa, ya, xb, yb, 0.045, 0.72); };
  const silla = (x, y, lado) => { // lado: hacia dónde queda el espaldar, -1 al frente de la casa y 1 atrás
    patas(x - 0.20, y - 0.20, x + 0.20, y + 0.20, 0.43, 0.04);
    m(M.madera, x - 0.21, y - 0.21, x + 0.21, y + 0.21, 0.04, 0.43);
    const ya = lado < 0 ? y - 0.20 : y + 0.16;
    for (const X of [x - 0.20, x + 0.16]) m(M.madera, X, ya, X + 0.04, ya + 0.04, 0.50, 0.45);
    for (const h of [0.62, 0.80]) m(M.madera, x - 0.18, ya + 0.005, x + 0.18, ya + 0.035, 0.10, h);
  };
  // Cama: base, colchón y almohadas del lado de la cabecera (extremo derecho)
  const camaDe = (xa, ya, xb, yb) => {
    m(M.madera, xa, ya, xb, yb, 0.28); m(loza, xa + 0.02, ya + 0.02, xb - 0.02, yb - 0.02, 0.22, 0.26); m(cama, xa, ya, xb - 0.55, yb, 0.24, 0.28);
    const n = yb - ya > 1.5 ? 2 : 1, a = (yb - ya) / n;
    for (let i = 0; i < n; i++) m(loza, xb - 0.48, ya + a * i + 0.12, xb - 0.08, ya + a * (i + 1) - 0.12, 0.13, 0.47);
  };
  // Cocina en L: meseta de losa por la pared izquierda y la de atrás, fregadero, estufa, mesa, nevera y repisa con microondas
  m(ACABADOS.meseta, 0.15, 9.20, 0.75, 12.95, 0.90);
  m(ACABADOS.meseta, 0.75, 12.35, 2.30, 12.95, 0.90);
  m(acero, 0.95, 12.45, 1.75, 12.85, 0.02, 0.90);           // fregadero doble
  m(acero, 2.40, 12.30, 3.15, 12.95, 0.90);                  // estufa
  m(oscuro, 2.45, 12.28, 3.10, 12.30, 0.55, 0.15);          // puerta del horno
  mesa(2.30, 10.90, 3.20, 11.80);               // mesa de la cocina
  m(acero, 3.67, 8.00, 4.57, 8.75, 1.78);                    // nevera de dos puertas
  m(oscuro, 3.70, 7.10, 4.30, 7.50, 1.10);                   // repisa
  m(acero, 3.75, 7.15, 4.25, 7.45, 0.30, 1.10);              // microondas
  m(M.blanco, 5.05, 7.10, 5.40, 8.20, 1.90);                 // alacena blanca
  // Sala y comedor
  m(tela, 5.60, 0.90, 6.30, 2.70, 0.45); m(tela, 6.15, 0.90, 6.30, 2.70, 0.85); // sofá verde
  mesa(4.30, 5.40, 5.30, 6.30);                 // mesa del comedor
  for (const [x, y] of [[4.55, 5.10], [5.05, 5.10], [4.55, 6.60], [5.05, 6.60]]) silla(x, y, y - 5.85);
  // Cuarto principal: cama con cabecera contra el tabique derecho, ropero y mesita con nevera pequeña
  camaDe(1.45, 3.50, 3.35, 5.10); m(oscuro, 3.35, 3.40, 3.49, 5.20, 1.10);
  m(M.madera, 2.85, 5.70, 3.45, 6.85, 1.90);
  m(M.madera, 0.20, 6.15, 0.75, 6.85, 0.60); m(acero, 0.25, 6.20, 0.70, 6.80, 0.45, 0.60);
  // Baño del cuarto principal: ducha a la izquierda, inodoro al centro, lavamanos a la derecha
  m(losa, 0.15, 7.60, 1.10, 8.82, 0.10);
  m(loza, 1.45, 8.30, 1.85, 8.82, 0.42); m(loza, 1.45, 8.62, 1.85, 8.82, 0.80);
  m(loza, 2.25, 8.50, 2.75, 8.82, 0.85);
  // Baño de la derecha
  m(loza, 7.40, 6.90, 7.80, 7.40, 0.42); m(loza, 7.40, 6.90, 7.80, 7.10, 0.80);
  m(loza, 8.30, 6.90, 8.80, 7.20, 0.85);
  m(losa, 8.55, 7.40, 9.45, 8.45, 0.10);
  // Camas de los otros cuartos
  camaDe(7.55, 1.00, 9.40, 2.40);
  camaDe(7.55, 4.40, 9.40, 5.80);
  camaDe(7.55, 11.20, 9.40, 12.75);
}

// Luces: sol (principal), relleno del cielo y contraluz suave desde atrás. La bóveda solo la usa foto.js
const CENTRO = [LARGO / 2, 0, -5];
const ambiente = new THREE.HemisphereLight(0xdcecff, 0xb5a88e, 1.7);
const sol = new THREE.DirectionalLight(0xfff0d2, 3.6), boveda = new THREE.DirectionalLight(0xdbe9ff, 2.6), contraluz = new THREE.DirectionalLight(0xffe6c4, 0.35);
sol.position.set(16, 14, 12); contraluz.position.set(-14, 9, -28);
for (const [luz, lado] of [[sol, 2048], [boveda, 1024]]) {
  luz.target.position.set(...CENTRO);
  luz.castShadow = true; luz.shadow.mapSize.set(lado, lado); luz.shadow.bias = -0.0004; luz.shadow.normalBias = 0.025;
  Object.assign(luz.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 0.5, far: 70 });
  escena.add(luz.target);
}
boveda.position.set(5, 30, -5);
contraluz.target.position.set(...CENTRO);
escena.add(ambiente, sol, boveda, contraluz, contraluz.target);
// Lámpara del cuarto donde se camina; una sola, que se muda de cuarto
const lampara = new THREE.SpotLight(0xffecd2, 0, 14, 1.46, 1, 1.4);
lampara.castShadow = true; lampara.shadow.mapSize.set(1024, 1024); lampara.shadow.bias = -0.0006; lampara.shadow.normalBias = 0.02;
lampara.shadow.camera.near = 0.05;
escena.add(lampara, lampara.target);
export const luces = { sol, boveda, ambiente, lampara };
// Cuartos por sus esquinas en la planta: [x, y desde el frente, x, y]
export const CUARTOS = [[3.61, 0, 6.35, 6.95], [0, 0, 3.55, 7.00], [0, 7.00, 3.55, 8.90], [0, 8.90, 3.45, 13.10], [3.45, 6.95, 6.41, 9.82],
  [6.41, 0, 9.56, 3.47], [6.41, 3.47, 9.56, 6.80], [6.41, 6.80, 9.56, 8.54], [6.41, 8.54, 9.56, 9.82], [3.45, 9.82, 9.56, 12.90]];

// Vistas: [campo de visión, cámara, punto que mira]
export const VISTAS = {
  '': [32, [14.6, 3.0, 13.2], [4.8, 1.1, -5.5]], // gira alrededor del centro de la casa, por fuera de sus esquinas
  '#frontal': [34, [4.8, 1.5, 13.5], [4.8, 1.15, 0]],
  '#derecho': [34, [26, 1.6, -4.5], [LARGO, 1.3, -5]],
  '#izquierdo': [34, [-17, 1.6, -4.5], [0, 1.3, -6]],
  '#atras': [40, [1.5, 2.2, -30], [3.5, 1.2, -FONDO_CASA - 2]],
  '#interior': [30, [16, 17, 9], [4.8, 0, -6.4]],
  '#terreno': [45, [75, 85, 45], [14, 0, -70]],
  '#terreno-cerca': [40, [40, 30, 30], [8, 0, -10]],
};

