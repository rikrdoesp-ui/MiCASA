// Casa y terreno en 3D (escena compartida por render-estatico.js y visor.js). Metros. x: izquierda a derecha; y: desde el piso del portal; z: hacia la calle.
import * as THREE from 'three';
import { ponerEntorno, bloqueVisto } from './entorno.js';

// Medido con cinta (LEVANTAMIENTO.md)
const LARGO = 9.56, ALTO_PARED = 2.80;
const DESNIVEL = 0.05; // el piso baja a la izquierda de la segunda columna
const VENTANAS = [
  { nombre: 'Frente: cuarto principal', piso: -DESNIVEL, x: 0.75, y: 1.07 - DESNIVEL, w: 1.00, h: 1.00 },
  { nombre: 'Frente: sala', x: 3.76, y: 0.76, w: 1.20, h: 1.20 },
  { nombre: 'Frente: cuarto 1', x: 7.43, y: 1.00, w: 1.00, h: 1.00 },
];
const PUERTAS = [{ x: 2.35, y: -DESNIVEL, w: 0.96, h: 2.10 }, { x: 5.41, w: 1.00, h: 2.10 }];

// Lado derecho. Largo y alturas medidos; ventanas y puerta, estimadas con la foto. x: desde la esquina del frente hacia atrás
const FONDO_CASA = 4.80 + 3.80 + 4.30, ALTO_CUMBRERA = 3.30, ALTO_ATRAS = 2.20; // medido
const CUMBRERA = 3.80; // estimado: distancia de la esquina del frente al punto más alto
const VENTANAS_D = [
  { nombre: 'Derecha: cuarto 1', x: 1.35, y: 1.00, w: 1.00, h: 1.00 },
  { nombre: 'Derecha: cuarto 2', x: 4.75, y: 1.00, w: 1.00, h: 1.00 },
  { nombre: 'Derecha: cuarto de atrás', x: 10.80, y: 0.85, w: 1.20, h: 0.85, persianas: true },
];
const PUERTAS_D = [{ x: 8.60, w: 1.00, h: 2.10 }];

// Atrás, medido mirando la casa desde atrás: x desde la esquina trasera derecha
// Después de 6.15 la pared cambia 0.20 de plano hasta la otra esquina. Ricardo dijo que se mete, pero el lado
// izquierdo (13.11) solo cuadra con el derecho (12.90) si sale; él pidió ajustarlo para que cuadre
const ATRAS_RECTO = 6.15, METIDO = -0.20;
const PUERTAS_T = [{ x: 0, w: 0.96, h: 2.10 }]; // alto estimado; x medida desde donde se mete la pared
const VENTANAS_T = [{ nombre: 'Atrás: cocina', x: 0.96 + 0.76, y: 2.20 - 0.20 - 0.85, w: 0.87, h: 0.85 }];

// Estimado por la foto: reemplazar al medir
const FONDO = 2.40; // medido
const COL = 0.23; // medido
const COLUMNAS = [0.115, 3.495, 6.575, 9.475]; // centros, según separaciones medidas 3.15, 2.85 y 2.67
const CAPITEL = 1.85, REMATE = 0.05, VUELO = (0.32 - COL) / 2; // medido
const VIGA_ABAJO = 2.05; // medido
const VIGA_ARRIBA = VIGA_ABAJO + 0.45; // alto de viga medido, aproximado
const MURETE = 0.20, MURITO = { x: 5.33, w: 0.23, h: 0.40 }; // medido; x sale del paso de 0.90 hasta la columna 3
const ESCALON = 0.05; // medido: el portal sube lo mismo sobre el terreno en los dos niveles
const SUELO = -DESNIVEL - ESCALON, GRUESO = 0.15, PUNTA = 0.50, ALERO = PUNTA + 0.15;
const CAIDA = 0.20 / (FONDO - COL); // pendiente medida en las vigas: 0.70 a 0.50

// Las sumas medidas en sitio deben cerrar
const cerca = (a, b) => Math.abs(a - b) < 0.005;
if (!cerca(PUERTAS[0].x + PUERTAS[0].w + 2.10, PUERTAS[1].x) || !cerca(PUERTAS[1].x + PUERTAS[1].w + 3.15, LARGO))
  throw new Error('Las medidas del frente no cierran');

export const escena = new THREE.Scene();
escena.background = new THREE.Color(0xbfdcf2);
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.9, ...extra });
const M = {
  pared: mat(0xd8bf95), columna: mat(0xdfc9a3), blanco: mat(0xf4f2ec), bloque: mat(0x9c9c98),
  piso: mat(0xe9e2d6, { roughness: 0.4 }), junta: mat(0xc9c0b0), madera: mat(0xa8653f, { roughness: 0.6 }),
  marco: mat(0x7a4526), vidrio: mat(0x8199a8, { roughness: 0.3 }),
  techo: mat(0xa9adb0, { roughness: 0.5, metalness: 0.3, side: THREE.DoubleSide }), viga: mat(0x5b4636),
  cesped: mat(0x7f9a55), grava: mat(0x8f857a), cemento: mat(0xa3a09a, { roughness: 0.95 }), repello: mat(0xbdb9af), oscuro: mat(0x3b3b3b),
};

export const techo = new THREE.Group(); // techo y cielo raso, para poder quitarlos y ver los cuartos
escena.add(techo);
// Materiales que el visor deja cambiar: piso de adentro y meseta de la cocina
export const ACABADOS = { piso: mat(0xd9d2c4, { roughness: 0.45 }), meseta: mat(0xa7adb3, { roughness: 0.5 }) };
export const pisoReal = new THREE.Group(); // baldosas como están hoy; el visor lo oculta al probar otro piso
escena.add(pisoReal);
let grupo = escena;
function malla(geo, m, x, y, z) {
  const o = new THREE.Mesh(geo, m);
  o.position.set(x, y, z);
  o.castShadow = o.receiveShadow = true;
  grupo.add(o);
  return o;
}
// Caja por sus esquinas mínima y máxima
const caja = (m, x0, y0, z0, x1, y1, z1) =>
  malla(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);

// Pared vista de frente, con sus huecos; contorno de izquierda a derecha, por arriba
// afuera: material de la cara exterior (repello sin pintar, bloque); por dentro sigue pintada
export const paredes = [];
function pared(contorno, ventanas, puertas, afuera = M.pared) {
  const p = { contorno, ventanas, puertas, afuera, nodo: new THREE.Group() };
  grupo.add(p.nodo);
  paredes.push(p);
  levantar(p);
}
// Arma la pared, o la rehace después de mover o quitar (quitada: true) una ventana
export function levantar({ contorno, ventanas: todas, puertas, afuera, nodo }) {
  const antes = grupo, ventanas = todas.filter(v => !v.quitada);
  for (const o of nodo.children) o.geometry.dispose();
  nodo.clear();
  grupo = nodo;
  const largo = contorno.at(-1)[0];
  const forma = new THREE.Shape([[0, SUELO], [largo, SUELO], ...contorno.toReversed()].map(q => new THREE.Vector2(...q)));
  for (const { x, y = 0, w, h } of [...ventanas, ...puertas])
    forma.holes.push(new THREE.Path([[x, y], [x, y + h], [x + w, y + h], [x + w, y]].map(q => new THREE.Vector2(...q))));
  malla(new THREE.ExtrudeGeometry(forma, { depth: GRUESO - 0.02, bevelEnabled: false }), M.pared, 0, 0, -GRUESO);
  malla(new THREE.ExtrudeGeometry(forma, { depth: 0.03, bevelEnabled: false }), afuera, 0, 0, -0.02); // sale 1 cm para tapar las puntas de los tabiques
  ventanas.forEach(ventana);
  puertas.forEach(puerta);
  grupo = antes;
}
// ¿Cabe la ventana v ahí? Dentro de la pared, bajo el cielo raso (2.40, o 0.08 bajo el techo donde baja; contorno cóncavo: basta mirar las dos esquinas de arriba) y sin tocar otro hueco
export function cabe({ contorno, ventanas, puertas }, v) {
  const m = 0.0999, techoEn = x => {
    const i = Math.max(1, contorno.findIndex(q => q[0] >= x)), [a, b] = [contorno[i - 1], contorno[i]];
    return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]);
  };
  return v.x >= m && v.x + v.w <= contorno.at(-1)[0] - m && v.y >= m && v.y + v.h <= Math.min(2.40, techoEn(v.x) - 0.08, techoEn(v.x + v.w) - 0.08) - m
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

// Lados: mismo perfil de techo. El izquierdo y el de atrás van lisos hasta medirlos
const perfilLado = [[0, ALTO_PARED], [CUMBRERA, ALTO_CUMBRERA], [FONDO_CASA, ALTO_ATRAS]];
for (const [x, v, d, fin] of [[LARGO, VENTANAS_D, PUERTAS_D, FONDO_CASA], ]) {
  grupo = new THREE.Group();
  grupo.position.x = x; grupo.rotation.y = Math.PI / 2;
  pared([...perfilLado.slice(0, 2), [fin, ALTO_ATRAS]], v, d, M.repello);
  escena.add(grupo);
}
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
    { nombre: 'Izquierda: baño principal', s: 7.70, y: 1.70, w: 0.50, h: 0.40 }, // ventanita del baño: centrada en la pared del baño (Ricardo); tamaño estimado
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
const CAIDA_ATRAS = (ALTO_CUMBRERA - ALTO_ATRAS) / (FONDO_CASA - CUMBRERA);
const CAIDA_FRENTE = (ALTO_CUMBRERA - ALTO_PARED) / CUMBRERA;
const techoY = z => 0.08 + (z > 0 ? ALTO_PARED - CAIDA * z
  : z > -CUMBRERA ? ALTO_PARED - CAIDA_FRENTE * z
  : ALTO_CUMBRERA + CAIDA_ATRAS * (z + CUMBRERA));
grupo = techo;
for (const [za, zb] of [[0, zF], [-CUMBRERA, 0], [-FONDO_CASA + METIDO - 0.25, -CUMBRERA]]) {
  const lamina = new THREE.PlaneGeometry(x1 - x0, zb - za, 900, 1);
  lamina.rotateX(-Math.PI / 2);
  const p = lamina.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const z = p.getZ(i) + (za + zb) / 2;
    p.setXYZ(i, p.getX(i) + (x0 + x1) / 2, techoY(z) + 0.02 * Math.sin(p.getX(i) * 2 * Math.PI / 0.15), z);
  }
  lamina.computeVertexNormals();
  malla(lamina, M.techo, 0, 0, 0);
}
caja(M.viga, x0, VIGA_ARRIBA, zc - 0.05, x1, techoY(zc) - 0.035, zc + 0.05);
for (const z of [0.1, 0.85, 1.6, zF - 0.08, -1.3, -2.5, -3.7, -5, -6.3, -7.6, -8.9, -10.2, -11.5, -12.8]) caja(M.viga, x0, techoY(z) - 0.11, z - 0.03, x1, techoY(z) - 0.035, z + 0.03);
grupo = escena;

// Terraza de atrás. Medido: fondo 4.60 hasta las columnas, ancho 6.00 desde 5.95 de la esquina trasera derecha, 2.02 de alto en el borde
{
  const xa = LARGO - 5.95 - 6.00, xb = LARGO - 5.95, z0 = -FONDO_CASA, z1 = z0 - 4.60, piso = -0.15, alto = piso + 2.02; // escalón de 0.15 bajando de la casa
  caja(M.cemento, xa, piso - 0.15, z1, xb, piso, z0); // cemento
  // Tres columnas de bloque de 0.40 (medido). shortcut: posiciones estimadas (puntas y centro), medir la separación
  for (const x of [xa + 0.20, (xa + xb) / 2, xb - 0.20]) caja(M.bloque, x - 0.20, piso, z1, x + 0.20, piso + 1.85, z1 + 0.40); // alto medido desde el piso de la terraza
  for (const y of [piso + 1.85, (piso + 1.85 + alto) / 2]) caja(M.viga, xa, y, z1 + 0.12, xb, y + (alto - piso - 1.85) / 2, z1 + 0.28); // dos carriolas, una sobre otra
  {
  grupo = techo;
  const zinc = new THREE.PlaneGeometry(xb - xa + 0.30, Math.hypot(4.75, ALTO_ATRAS - alto));
  zinc.rotateX(-Math.PI / 2 - Math.atan2(ALTO_ATRAS - alto, 4.75));
  malla(zinc, M.techo, (xa + xb) / 2, (ALTO_ATRAS + alto) / 2, z0 - 2.375);
  grupo = escena;
  }
}

// Terreno: acompaña el desnivel del piso; shortcut: escalón recto en la columna 2, medir dónde baja de verdad
caja(M.cesped, -40, SUELO - 0.1, -FONDO_CASA, COLUMNAS[1], SUELO, 40);
caja(M.cesped, COLUMNAS[1], SUELO - 0.1, -FONDO_CASA, 50, -ESCALON, 40);
// shortcut: detrás de la casa el terreno se supone 0.05 bajo el piso de la terraza; medirlo
caja(M.cesped, -40, -0.40, -200, 80, -0.20, -FONDO_CASA);
caja(M.cesped, 16, SUELO - 0.1, -FONDO_CASA, 80, -ESCALON, 40); // el resto del terreno al lado derecho
ponerEntorno({ escena, mat, caja, malla, M });
caja(M.grava, -1, SUELO, FONDO + 0.5, COLUMNAS[1], SUELO + 0.01, 12.2);
caja(M.grava, COLUMNAS[1], SUELO, FONDO + 0.5, LARGO + 0.5, 0.01 - ESCALON, 12.2);

// Interior, según plano/planta.py y LEVANTAMIENTO.md. Coordenadas de la planta: x desde la esquina izquierda, y del frente hacia atrás (z = -y)
{
  const ALTO_INT = 2.40, G = 0.12; // cielo raso medido aprox.; grosor de tabique supuesto
  const interior = mat(0xece5d6), cielo = mat(0xf2f0ea, { side: THREE.DoubleSide });
  const ATRAS_I = FONDO_CASA - METIDO; // la parte izquierda de atrás sale 0.20
  caja(ACABADOS.piso, 0, -0.03, -FONDO_CASA, LARGO, 0, 0);
  caja(ACABADOS.piso, 0, -0.03, -ATRAS_I, LARGO - ATRAS_RECTO, 0, -FONDO_CASA);
  // Tabique de (a,ya) a (b,yb), recto en x o en y; huecos: [desde, hasta, abajo, arriba] a lo largo del tabique
  function tabique(xa, ya, xb, yb, huecos = []) {
    const enX = ya === yb, l0 = enX ? xa : ya, l1 = enX ? xb : yb;
    const tramo = (a, b, y0, y1) => enX ? caja(interior, a, y0, -ya - G / 2, b, y1, -ya + G / 2)
      : caja(interior, xa - G / 2, y0, -b, xa + G / 2, y1, -a);
    let desde = l0;
    for (const [a, b, abajo, arriba] of huecos) if (a < Math.min(l0, l1) || b > Math.max(l0, l1) || a >= b || abajo >= arriba || arriba > ALTO_INT) throw new Error(`Hueco fuera del tabique: ${a}-${b}`);
    for (const [a, b, abajo, arriba] of huecos.toSorted((p, q) => p[0] - q[0])) {
      tramo(desde, a, 0, ALTO_INT);
      if (abajo > 0) tramo(a, b, 0, abajo);
      tramo(a, b, arriba, ALTO_INT);
      desde = b;
    }
    tramo(desde, l1, 0, ALTO_INT);
  }
  // Atrás el techo baja de 2.40: ahí el cielo raso y el tabique lo siguen (supuesto) para no atravesarlo
  const bajo = y => Math.min(ALTO_INT, ALTO_ATRAS + CAIDA_ATRAS * (FONDO_CASA - y) - 0.08);
  const QUIEBRE = FONDO_CASA - (ALTO_INT - ALTO_ATRAS + 0.08) / CAIDA_ATRAS;
  // Pieza de perfil constante a lo ancho: puntos [y desde el frente, alto]
  const perfilada = (m, x, ancho, puntos) => {
    malla(new THREE.ExtrudeGeometry(new THREE.Shape(puntos.map(q => new THREE.Vector2(...q))), { depth: ancho, bevelEnabled: false }), m, x, 0, 0).rotation.y = Math.PI / 2;
  };
  const P = (a, b, h = 2.10) => [a, b, 0, h];
  tabique(3.55, 0, 3.55, 8.90);                           // cuarto principal y su baño | sala-comedor
  tabique(0, 7.00, 3.55, 7.00, [P(1.27, 2.02)]);         // cuarto principal | baño (puerta medida)
  tabique(0, 8.90, 3.55, 8.90);                           // baño | cocina
  tabique(3.55, 6.95, 6.41, 6.95, [[3.95, 4.95, 1.10, 1.68], P(5.45, 6.30)]); // arco medido (forma recta) y paso al pasillo
  tabique(6.41, 0, 6.41, 8.54, [P(2.45, 3.40), P(3.52, 4.47), P(7.22, 7.89, 2.00)]); // puertas medidas
  tabique(6.41, 3.47, LARGO, 3.47);                       // cuarto 1 | cuarto 2
  tabique(6.41, 6.80, LARGO, 6.80);                       // cuarto 2 | baño
  tabique(6.41, 8.54, LARGO, 8.54);                       // baño | pasillo
  tabique(3.45, 9.82, LARGO, 9.82, [P(6.61, 7.61)]);      // pasillo | cuarto de atrás
  tabique(3.45, 9.82, 3.45, QUIEBRE);                     // cocina | cuarto de atrás
  perfilada(interior, 3.45 - G / 2, G, [[QUIEBRE, 0], [FONDO_CASA, 0], [FONDO_CASA, bajo(FONDO_CASA)], [QUIEBRE, ALTO_INT]]);
  {
    grupo = techo;
    for (const [x, ancho, fin] of [[0, LARGO - ATRAS_RECTO, ATRAS_I], [LARGO - ATRAS_RECTO, ATRAS_RECTO, FONDO_CASA]])
      perfilada(cielo, x, ancho,
        [[0, ALTO_INT], [QUIEBRE, ALTO_INT], [fin, bajo(fin)], [fin, bajo(fin) + 0.02], [QUIEBRE, ALTO_INT + 0.02], [0, ALTO_INT + 0.02]]);
    grupo = escena;
  }
}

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
  const tela = mat(0x6f7a3a), cama = mat(0x4a6fa5), losa = mat(0xa7adb3, { roughness: 0.5 }), acero = mat(0xb8bcc0, { roughness: 0.35, metalness: 0.6 });
  const loza = mat(0xf7f7f2, { roughness: 0.3 }), oscuro = mat(0x3b3b3b);
  // Mueble por sus esquinas en la planta (x, y desde el frente) y su alto
  const m = (mt, xa, ya, xb, yb, h, y0 = 0) => caja(mt, xa, y0, -yb, xb, y0 + h, -ya);
  const silla = (x, y) => { m(M.madera, x - 0.21, y - 0.21, x + 0.21, y + 0.21, 0.45); m(M.madera, x - 0.21, y - 0.21, x + 0.21, y - 0.17, 0.55, 0.45); };
  // Cocina en L: meseta de losa por la pared izquierda y la de atrás, fregadero, estufa, mesa, nevera y repisa con microondas
  m(ACABADOS.meseta, 0.15, 9.20, 0.75, 12.95, 0.90);
  m(ACABADOS.meseta, 0.75, 12.35, 2.30, 12.95, 0.90);
  m(acero, 0.95, 12.45, 1.75, 12.85, 0.02, 0.90);           // fregadero doble
  m(acero, 2.40, 12.30, 3.15, 12.95, 0.90);                  // estufa
  m(oscuro, 2.45, 12.28, 3.10, 12.30, 0.55, 0.15);          // puerta del horno
  m(M.madera, 2.30, 10.90, 3.20, 11.80, 0.76);               // mesa de la cocina
  m(acero, 3.67, 8.00, 4.57, 8.75, 1.78);                    // nevera de dos puertas
  m(oscuro, 3.70, 7.10, 4.30, 7.50, 1.10);                   // repisa
  m(acero, 3.75, 7.15, 4.25, 7.45, 0.30, 1.10);              // microondas
  m(M.blanco, 5.05, 7.10, 5.40, 8.20, 1.90);                 // alacena blanca
  // Sala y comedor
  m(tela, 5.60, 0.90, 6.30, 2.70, 0.45); m(tela, 6.15, 0.90, 6.30, 2.70, 0.85); // sofá verde
  m(M.madera, 4.30, 5.40, 5.30, 6.30, 0.76);                 // mesa del comedor
  for (const [x, y] of [[4.55, 5.10], [5.05, 5.10], [4.55, 6.60], [5.05, 6.60]]) silla(x, y);
  // Cuarto principal: cama con cabecera contra el tabique derecho, ropero y mesita con nevera pequeña
  m(cama, 1.45, 3.50, 3.43, 5.10, 0.55); m(oscuro, 3.35, 3.40, 3.49, 5.20, 1.10);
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
  m(cama, 7.55, 1.00, 9.45, 2.40, 0.55);
  m(cama, 7.55, 4.40, 9.45, 5.80, 0.55);
  m(cama, 7.55, 11.20, 9.45, 12.80, 0.55);
}

// Luz y cámara
escena.add(new THREE.HemisphereLight(0xdcecff, 0xb5a88e, 2.9));
const sol = new THREE.DirectionalLight(0xfff1d6, 2.8);
sol.position.set(13, 9, 14); sol.target.position.set(LARGO / 2, 0, 0);
sol.castShadow = true; sol.shadow.mapSize.set(4096, 4096); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.02;
Object.assign(sol.shadow.camera, { left: -18, right: 18, top: 14, bottom: -14, far: 60 });
escena.add(sol, sol.target);

// Vistas: [campo de visión, cámara, punto que mira]
export const VISTAS = {
  '': [27, [12.6, 2.3, 13.2], [5.1, 1.0, 1.2]],
  '#frontal': [34, [4.8, 1.5, 13.5], [4.8, 1.15, 0]],
  '#derecho': [34, [26, 1.6, -4.5], [LARGO, 1.3, -5]],
  '#izquierdo': [34, [-17, 1.6, -4.5], [0, 1.3, -6]],
  '#atras': [40, [1.5, 2.2, -30], [3.5, 1.2, -FONDO_CASA - 2]],
  '#interior': [30, [16, 17, 9], [4.8, 0, -6.4]],
  '#terreno': [45, [75, 85, 45], [14, 0, -70]],
  '#terreno-cerca': [40, [40, 30, 30], [8, 0, -10]],
};

