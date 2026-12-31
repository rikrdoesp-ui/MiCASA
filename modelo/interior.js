// Muebles y acabados por espacio: datos, cuentas, avisos y lectura. Sin three ni DOM, para poder probarlo solo.
// Mueble: { id, tipo, x, y: centro en la planta, w: ancho, d: fondo, giro: hacia dónde va la espalda }. Acabados: { espacio: { piso, quitar, pared, azulejo }, meseta }
import { LARGO, FONDO_CASA, METIDO, ATRAS_RECTO, GRUESO, MAX, bajo, quiebre, conTecho, r2, enX, eje } from './casa.js';
import { HOY, grueso } from './plan.js'; // importación circular: solo se usan dentro de funciones

// Espacios de hoy: zona [x, y, x, y] de eje a eje de sus paredes
export const ESPACIOS = [
  ['sala', 'Sala y comedor', [3.55, 0, 6.41, 6.95]], ['principal', 'Cuarto principal', [0, 0, 3.55, 7.00]], ['banoprincipal', 'Baño principal', [0, 7.00, 3.55, 8.90]],
  ['cocina', 'Cocina', [0, 8.90, 3.45, 13.10]], ['corredor', 'Paso entre comedor y cocina', [3.45, 6.95, 6.41, 9.82]], ['cuarto1', 'Cuarto 1', [6.41, 0, LARGO, 3.47]],
  ['cuarto2', 'Cuarto 2', [6.41, 3.47, LARGO, 6.80]], ['banoderecha', 'Baño de la derecha', [6.41, 6.80, LARGO, 8.54]], ['pasillo', 'Pasillo', [6.41, 8.54, LARGO, 9.82]],
  ['atras', 'Cuarto de atrás', [3.45, 9.82, LARGO, FONDO_CASA]],
].map(([id, nombre, zona]) => ({ id, nombre, zona }));
export const ANEXOS = 'anexos'; // el piso de las ampliaciones cerradas se elige una vez para todas

// Nombre, renglón de la lista, color, aspereza y lado de la pieza (0: sin juntas)
export const PISOS = {
  hoy: ['Como está hoy'], claro: ['Porcelanato claro', 'porcelanato', 0xeeebe4, 0.2, 0.6], gris: ['Porcelanato gris', 'porcelanato', 0x9a9893, 0.25, 0.6],
  madera: ['Vinil tipo madera', 'vinil', 0x9b6b43, 0.6, 0], microcemento: ['Microcemento', 'microcemento', 0xb7b2a8, 0.85, 0], epoxica: ['Resina epóxica gris', 'epoxica', 0x8d9296, 0.08, 0],
};
export const PINTURAS = {
  hoy: ['Como está hoy'], blanco: ['Blanco', 0xf4f3ee], crema: ['Crema', 0xeedfbd], gris: ['Gris claro', 0xc9cccd], celeste: ['Celeste', 0xb5d2e0], verde: ['Verde claro', 0xbfd0b0], terracota: ['Terracota', 0xc98263],
};
export const MESETAS = {
  hoy: ['Losa gris de hoy', null, 0xa7adb3, 0.5, 0], granito: ['Granito negro', 'c-granito', 0x2b2b2d, 0.15, 0], cuarzo: ['Cuarzo blanco', 'c-cuarzo', 0xf2f0ea, 0.15, 0],
  madera: ['Madera', 'c-madera', 0x8a5a35, 0.55, 0], acero: ['Acero inoxidable', 'c-acero', 0xc4c8cc, 0.3, 0.3],
};
export const AZULEJO_MAX = 2.4;

// Nombre, ancho y fondo de partida. agua: lleva tubería; sobre: va encima o por arriba de otro mueble
export const MUEBLES = {
  cama: { n: 'Cama', w: 1.4, d: 1.9 }, camadoble: { n: 'Cama con cabecera', w: 1.6, d: 2.04 }, ropero: { n: 'Ropero', w: 1.2, d: 0.6 }, mesita: { n: 'Mesita con neverita', w: 0.7, d: 0.55 }, escritorio: { n: 'Escritorio', w: 1.2, d: 0.6 },
  sofa: { n: 'Sofá', w: 1.8, d: 0.8 }, tele: { n: 'Mueble con televisor', w: 1.4, d: 0.4 }, mesa: { n: 'Mesa', w: 1, d: 0.9 }, silla: { n: 'Silla', w: 0.42, d: 0.42 },
  meseta: { n: 'Meseta de cocina', w: 1.5, d: 0.6 }, fregadero: { n: 'Fregadero', w: 0.8, d: 0.4, agua: true, sobre: true }, estufa: { n: 'Estufa', w: 0.75, d: 0.65 }, nevera: { n: 'Nevera', w: 0.75, d: 0.75 },
  gabinete: { n: 'Gabinete de pared', w: 1, d: 0.35, sobre: true }, alacena: { n: 'Alacena', w: 1.1, d: 0.35 }, repisa: { n: 'Repisa con microondas', w: 0.6, d: 0.4 }, lavadora: { n: 'Lavadora', w: 0.65, d: 0.65, agua: true },
  inodoro: { n: 'Inodoro', w: 0.4, d: 0.52, agua: true }, lavamanos: { n: 'Lavamanos', w: 0.5, d: 0.4, agua: true }, ducha: { n: 'Ducha', w: 0.9, d: 0.9, agua: true },
};
export const ESPALDA = ['Atrás', 'Derecha', 'Frente (calle)', 'Izquierda'];
// Según las fotos 07 a 21: tamaños y sitios estimados. Por sus esquinas en la planta
const M = (id, tipo, xa, ya, xb, yb, giro) => ({ id, tipo, x: r2((xa + xb) / 2 * 10) / 10, y: r2((ya + yb) / 2 * 10) / 10, w: r2(giro % 2 ? yb - ya : xb - xa), d: r2(giro % 2 ? xb - xa : yb - ya), giro });
export const MUEBLES_HOY = [
  M('m1', 'meseta', 0.15, 9.20, 0.75, 12.95, 3), M('m2', 'meseta', 0.75, 12.35, 2.30, 12.95, 0), M('m3', 'fregadero', 0.95, 12.45, 1.75, 12.85, 0), M('m4', 'estufa', 2.40, 12.30, 3.15, 12.95, 0),
  M('m5', 'mesa', 2.30, 10.90, 3.20, 11.80, 0), M('m6', 'nevera', 3.67, 8.00, 4.57, 8.75, 3), M('m7', 'repisa', 3.70, 7.10, 4.30, 7.50, 2), M('m8', 'alacena', 5.05, 7.10, 5.40, 8.20, 1),
  M('m9', 'sofa', 5.60, 0.90, 6.30, 2.70, 1), M('m10', 'mesa', 4.30, 5.40, 5.30, 6.30, 0),
  M('m11', 'silla', 4.34, 4.89, 4.76, 5.31, 2), M('m12', 'silla', 4.84, 4.89, 5.26, 5.31, 2), M('m13', 'silla', 4.34, 6.39, 4.76, 6.81, 0), M('m14', 'silla', 4.84, 6.39, 5.26, 6.81, 0),
  M('m15', 'camadoble', 1.45, 3.50, 3.49, 5.10, 1), M('m16', 'ropero', 2.85, 5.70, 3.45, 6.85, 1), M('m17', 'mesita', 0.20, 6.15, 0.75, 6.85, 3),
  M('m18', 'ducha', 0.15, 7.60, 1.10, 8.82, 0), M('m19', 'inodoro', 1.45, 8.30, 1.85, 8.82, 0), M('m20', 'lavamanos', 2.25, 8.50, 2.75, 8.82, 0),
  M('m21', 'inodoro', 7.40, 6.90, 7.80, 7.40, 2), M('m22', 'lavamanos', 8.30, 6.90, 8.80, 7.20, 2), M('m23', 'ducha', 8.51, 7.40, 9.41, 8.45, 0),
  M('m24', 'cama', 7.55, 1.00, 9.40, 2.40, 1), M('m25', 'cama', 7.55, 4.40, 9.40, 5.80, 1), M('m26', 'cama', 7.55, 11.20, 9.40, 12.75, 1),
];
// Esquinas de un mueble en la planta: [x, y, x, y]
export const huella = m => { const [a, b] = m.giro % 2 ? [m.d, m.w] : [m.w, m.d]; return [m.x - a / 2, m.y - b / 2, m.x + a / 2, m.y + b / 2]; };
// Dos sillas no se llaman igual en la lista
export const nombreMueble = (m, lista) => { const iguales = lista.filter(o => o.tipo === m.tipo); return MUEBLES[m.tipo].n + (iguales.length > 1 ? ` ${iguales.indexOf(m) + 1}` : ''); };

// ---- Reparto de la casa en espacios, según las paredes que haya ----
const FIN_I = FONDO_CASA - METIDO - GRUESO, FIN_D = FONDO_CASA - GRUESO, PASO_X = LARGO - ATRAS_RECTO - GRUESO; // caras de adentro de la pared de atrás
const orden = ns => [...new Set(ns.map(n => Math.round(n * 1000) / 1000))].sort((a, b) => a - b);
const rectPared = w => { const { c, l0, l1 } = eje(w), g = grueso(w) / 2; return enX(w) ? [l0, c - g, l1, c + g] : [c - g, l0, c + g, l1]; };
// Celdas entre las líneas xs e ys: de[i][j] es el número del espacio, -1 pared de hoy, -2 pared nueva, -3 afuera.
// Un cuarto encerrado por paredes toma el acabado del espacio de hoy que ocupa: al correr una pared, el piso y el color la siguen
export function repartir(paredes) {
  const muros = paredes.map(rectPared), viejos = HOY.map(rectPared), dentro = (n, a, b) => n > a && n < b;
  const xs = orden([GRUESO, LARGO - GRUESO, PASO_X, ...ESPACIOS.flatMap(e => [e.zona[0], e.zona[2]]), ...[...muros, ...viejos].flatMap(r => [r[0], r[2]])].filter(n => n >= GRUESO && n <= LARGO - GRUESO));
  const ys = orden([GRUESO, FIN_I, FIN_D, quiebre(), ...ESPACIOS.flatMap(e => [e.zona[1], e.zona[3]]), ...[...muros, ...viejos].flatMap(r => [r[1], r[3]])].filter(n => n >= GRUESO && n <= FIN_I));
  const mx = xs.slice(1).map((n, i) => (n + xs[i]) / 2), my = ys.slice(1).map((n, j) => (n + ys[j]) / 2);
  const de = mx.map(x => my.map(y => y > FIN_D && x > PASO_X ? -3 : null));
  const marcar = (r, f) => mx.forEach((x, i) => { if (dentro(x, r[0], r[2])) my.forEach((y, j) => { if (dentro(y, r[1], r[3]) && de[i][j] !== -3) de[i][j] = f(de[i][j]); }); });
  for (const r of muros) marcar(r, () => -2);
  // De hoy es solo lo que sigue en su misma línea, igual que en diferencia(): una pared corrida es nueva aunque pise la vieja
  for (const o of HOY) for (const w of paredes) if (enX(o) === enX(w) && eje(o).c.toFixed(2) === eje(w).c.toFixed(2)) {
    const p = rectPared(o), q = rectPared(w);
    marcar([Math.max(p[0], q[0]), Math.max(p[1], q[1]), Math.min(p[2], q[2]), Math.min(p[3], q[3])], v => v === -2 ? -1 : v);
  }
  const zonaEn = mx.map(x => my.map(y => ESPACIOS.findIndex(({ zona: q }) => dentro(x, q[0], q[2]) && dentro(y, q[1], q[3]))));
  for (let i = 0; i < mx.length; i++) for (let j = 0; j < my.length; j++) {
    if (de[i][j] !== null) continue;
    const cuarto = [[i, j]], area = {}; de[i][j] = -9;
    for (let k = 0; k < cuarto.length; k++) {
      const [a, b] = cuarto[k], z = zonaEn[a][b];
      if (z >= 0) area[z] = (area[z] ?? 0) + (xs[a + 1] - xs[a]) * (ys[b + 1] - ys[b]);
      for (const [p, q] of [[a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]]) if (de[p]?.[q] === null) { de[p][q] = -9; cuarto.push([p, q]); }
    }
    const zs = Object.keys(area).map(Number).sort((p, q) => area[q] - area[p]);
    // Dos cuartos unidos conservan cada uno lo suyo; si solo se ganó una franja del vecino, toma el acabado del cuarto
    const ocupa = zs.filter((z, k) => { const q = ESPACIOS[z].zona; return !k || area[z] > 0.6 * (q[2] - q[0]) * (q[3] - q[1]); });
    const lejos = (z, x, y) => { const q = ESPACIOS[z].zona; return Math.hypot(Math.max(q[0] - x, 0, x - q[2]), Math.max(q[1] - y, 0, y - q[3])); };
    for (const [a, b] of cuarto) de[a][b] = ocupa.includes(zonaEn[a][b]) ? zonaEn[a][b] : ocupa.toSorted((p, q) => lejos(p, mx[a], my[b]) - lejos(q, mx[a], my[b]))[0] ?? -3;
  }
  return { xs, ys, de };
}
export const espacioEn = ({ xs, ys, de }, x, y) => { const i = xs.findIndex((n, k) => x >= n && x < xs[k + 1]), j = ys.findIndex((n, k) => y >= n && y < ys[k + 1]); return de[i]?.[j] ?? -3; };
// El piso de un espacio en rectángulos [x, y, x, y]
export function pedazos({ xs, ys, de }, e) {
  const r = [];
  for (let i = 0; i < de.length; i++) for (let j = 0; j < de[i].length; j++) if (de[i][j] === e) {
    const u = r.at(-1);
    if (u && u[0] === xs[i] && u[3] === ys[j]) u[3] = ys[j + 1]; else r.push([xs[i], ys[j], xs[i + 1], ys[j + 1]]);
  }
  return r;
}
// m² de piso, de pared para pintar y de azulejo de un espacio. Lo nuevo ya se pinta aparte (diferencia): aquí solo la pared de hoy.
// Se descuentan los huecos de las paredes de adentro; los de afuera no
export function medirEspacio(rep, paredes, e, azulejo = 0) {
  const { xs, ys, de } = rep, m = { piso: 0, pintar: 0, azulejo: 0, azulejoNuevo: 0 }, hoy = y => conTecho(null, () => bajo(y));
  const cara = (vecino, largo, ya, yb) => {
    const media = f => largo * (f(ya) + f(yb)) / 2;
    if (vecino >= 0) return;
    const z = media(y => Math.min(azulejo, bajo(y)));
    m.azulejo += z; if (vecino === -2) m.azulejoNuevo += z;
    if (vecino !== -2) m.pintar += media(y => Math.max(0, hoy(y) - azulejo));
  };
  for (let i = 0; i < de.length; i++) for (let j = 0; j < de[i].length; j++) if (de[i][j] === e) {
    const w = xs[i + 1] - xs[i], h = ys[j + 1] - ys[j];
    m.piso += w * h;
    cara(de[i - 1]?.[j] ?? -3, h, ys[j], ys[j + 1]); cara(de[i + 1]?.[j] ?? -3, h, ys[j], ys[j + 1]);
    cara(de[i][j - 1] ?? -3, w, ys[j], ys[j]); cara(de[i][j + 1] ?? -3, w, ys[j + 1], ys[j + 1]);
  }
  for (const p of paredes) for (const h of p.huecos) for (const s of [-1, 1]) {
    const { c } = eje(p), t = c + s * (grueso(p) / 2 + 0.02), l = (h.a + h.b) / 2, [x, y] = enX(p) ? [l, t] : [t, l];
    if (espacioEn(rep, x, y) !== e) continue;
    const z = (h.b - h.a) * Math.max(0, Math.min(h.arriba, azulejo) - h.abajo);
    m.azulejo -= z;
    if (espacioEn(rep, ...(enX(p) ? [l, c] : [c, l])) === -2) m.azulejoNuevo -= z; else m.pintar -= (h.b - h.a) * Math.max(0, h.arriba - Math.max(h.abajo, azulejo));
  }
  return { piso: m.piso, pintar: Math.max(0, m.pintar), azulejo: Math.max(0, m.azulejo), azulejoNuevo: Math.max(0, m.azulejoNuevo) };
}

// ---- Cantidades ----
const FIJO = m => !!MUEBLES[m.tipo].agua, mismo = (a, b) => a.tipo === b.tipo && Math.abs(a.w - b.w) < 0.005 && Math.abs(a.d - b.d) < 0.005;
const quieto = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) < 0.005 && a.giro === b.giro;
// Qué cambió respecto a hoy: piezas nuevas (o de otro tamaño), quitadas y mudadas
export function cambiosMuebles(lista) {
  const l = lista ?? MUEBLES_HOY, antes = m => MUEBLES_HOY.find(h => h.id === m.id);
  return { nuevos: l.filter(m => !antes(m) || !mismo(antes(m), m)), quitados: MUEBLES_HOY.filter(h => !l.some(m => m.id === h.id && mismo(m, h))), mudados: l.filter(m => antes(m) && mismo(antes(m), m) && !quieto(antes(m), m)) };
}
// Suma muebles y acabados a las cantidades d, con el techo de la propuesta puesto (conTecho)
export function sumarInterior(d, paredes, muebles, acabados) {
  Object.assign(d, { baldosa: d.acabado, porcelanato: 0, vinil: 0, microcemento: 0, epoxica: 0, azulejo: 0, azulejoNuevo: 0, repintar: 0, pisoViejo: 0, compras: {}, aparatos: 0, quitarAparatos: 0, meseta: 0, quitarMeseta: 0, cubierta: 0, cubiertaDe: null });
  const { nuevos, quitados, mudados } = cambiosMuebles(muebles), esMeseta = m => m.tipo === 'meseta', largo = l => l.filter(esMeseta).reduce((s, m) => s + Math.max(m.w, m.d), 0);
  for (const m of nuevos) if (!esMeseta(m)) d.compras[m.tipo] = (d.compras[m.tipo] ?? 0) + 1;
  d.aparatos = [...nuevos, ...mudados].filter(FIJO).length; d.quitarAparatos = quitados.filter(FIJO).length;
  d.meseta = largo([...nuevos, ...mudados]); d.quitarMeseta = largo([...quitados, ...mudados]); // la de hoy es de losa: mudarla es hacerla otra vez
  if (!acabados) return d;
  if (acabados.meseta) { d.cubiertaDe = MESETAS[acabados.meseta][1]; d.cubierta = (muebles ?? MUEBLES_HOY).filter(esMeseta).reduce((s, m) => s + m.w * m.d, 0); }
  const deAnexos = acabados[ANEXOS]?.piso;
  if (deAnexos) { d[PISOS[deAnexos][1]] += d.acabado; d.baldosa = 0; }
  let rep = null;
  ESPACIOS.forEach(({ id }, e) => {
    const a = acabados[id]; if (!a) return;
    const m = medirEspacio(rep ??= repartir(paredes), paredes, e, a.azulejo);
    if (a.piso) { d[PISOS[a.piso][1]] += m.piso; if (a.quitar) d.pisoViejo += m.piso; }
    d.azulejo += m.azulejo; d.azulejoNuevo += m.azulejoNuevo;
    if (a.pared) d.repintar += m.pintar;
  });
  return d;
}

// ---- Avisos y arrastre ----
const chocan = (a, b, t = 0.03) => a[0] < b[2] - t && a[2] > b[0] + t && a[1] < b[3] - t && a[3] > b[1] + t;
const AFUERA = [[0, 0, LARGO, GRUESO], [0, 0, GRUESO, FONDO_CASA - METIDO], [LARGO - GRUESO, 0, LARGO, FONDO_CASA], [PASO_X, FIN_D, LARGO, FONDO_CASA], [0, FIN_I, PASO_X + GRUESO, FONDO_CASA - METIDO]];
// afuera: aberturas de hoy [x, y, x, y, es puerta]
export function avisosMueble(m, lista, paredes, anexos = [], afuera = []) {
  const r = huella(m), avisos = [], tipo = MUEBLES[m.tipo], nombre = o => nombreMueble(o, lista).toLowerCase();
  // El tramo de una pared donde hay un paso o una puerta no topa: eso lo dice el aviso de la puerta
  const pared = w => { const e = eje(w), [a, b] = enX(w) ? [r[0], r[2]] : [r[1], r[3]]; return chocan(r, rectPared(w)) && !w.huecos.some(h => h.abajo === 0 && Math.max(a, e.l0) > h.a - 0.01 && Math.min(b, e.l1) < h.b + 0.01); };
  if (paredes.some(pared) || AFUERA.some(q => chocan(r, q)) || anexos.some(z => { const q = [z.xa, z.ya, z.xb, z.yb], g = GRUESO; return z.cerrada && chocan(r, q) && !(r[0] > q[0] + g - 0.03 && r[1] > q[1] + g - 0.03 && r[2] < q[2] - g + 0.03 && r[3] < q[3] - g + 0.03); })) avisos.push('Queda metido en una pared.');
  const claro = 0.6, puertas = [...paredes.flatMap(w => { const { c } = eje(w); return w.huecos.filter(h => h.abajo === 0).map(h => enX(w) ? [h.a, c - claro, h.b, c + claro] : [c - claro, h.a, c + claro, h.b]); }),
    ...afuera.filter(q => q[4]).map(([xa, ya, xb, yb]) => Math.abs(xa - xb) < 0.01 ? [xa - claro, Math.min(ya, yb), xa + claro, Math.max(ya, yb)] : [Math.min(xa, xb), ya - claro, Math.max(xa, xb), ya + claro])];
  if (puertas.some(q => chocan(r, q))) avisos.push('Estorba el paso de una puerta.');
  const encima = lista.filter(o => o !== m && !tipo.sobre && !MUEBLES[o.tipo].sobre && chocan(r, huella(o)));
  if (encima.length) avisos.push(`Se encima con: ${encima.slice(0, 3).map(nombre).join(', ')}.`);
  if (m.tipo === 'fregadero' && !lista.some(o => o.tipo === 'meseta' && chocan(r, huella(o)))) avisos.push('El fregadero va sobre una meseta: ponle una debajo.');
  return avisos;
}
const MUEBLE_MIN = 0.2, MUEBLE_MAX = 6, LEJOS = 60;
export const problemaMuebles = lista => lista.length > MAX.muebles ? `Ya hay ${MAX.muebles} muebles.`
  : lista.some(m => !(m.w >= MUEBLE_MIN && m.w <= MUEBLE_MAX && m.d >= MUEBLE_MIN && m.d <= MUEBLE_MAX)) ? 'Cada lado del mueble debe medir entre 0.20 y 6.00 m.'
  : lista.some(m => !(Math.abs(m.x) <= LEJOS && Math.abs(m.y) <= LEJOS)) ? 'El mueble queda demasiado lejos de la casa.' : null;
// Va de 5 en 5 cm y se pega a las paredes y a donde estaba hoy
export function arrastrarMueble(lista, id, dx, dy, paredes) {
  const m = lista.find(o => o.id === id), h = MUEBLES_HOY.find(o => o.id === id), r = huella(m), muros = [...paredes.map(rectPared), ...AFUERA];
  const mover = (k, d) => {
    const otro = 1 - k, a = r[k] + d, b = r[k + 2] + d, caras = muros.filter(q => q[otro] < r[otro + 2] + (k ? dx : dy) && q[otro + 2] > r[otro] + (k ? dx : dy));
    const deltas = [...caras.map(q => q[k + 2] - a), ...caras.map(q => q[k] - b), ...(h ? [(k ? h.y : h.x) - (k ? m.y : m.x) - d] : [])].filter(n => Math.abs(n) < 0.1).sort((p, q) => Math.abs(p) - Math.abs(q));
    return (k ? m.y : m.x) + d + (deltas[0] ?? Math.round(a * 20) / 20 - a);
  };
  const mil = n => Math.round(n * 1000) / 1000;
  return lista.map(o => o === m ? { ...m, x: mil(mover(0, dx)), y: mil(mover(1, dy)) } : o);
}

// ---- Lo que se guarda ----
// Igual a la casa de hoy se guarda como null
export const normalMuebles = l => { const c = cambiosMuebles(l); return c.nuevos.length || c.quitados.length || c.mudados.length ? l : null; };
const limpio = a => { const q = {}; if (a.piso && a.piso !== 'hoy') { q.piso = a.piso; if (a.quitar) q.quitar = true; } if (a.pared && a.pared !== 'hoy') q.pared = a.pared; if (a.azulejo > 0) q.azulejo = a.azulejo; return Object.keys(q).length ? q : null; };
export function normalAcabados(a) {
  const r = {};
  for (const id of [...ESPACIOS.map(e => e.id), ANEXOS]) { const q = a[id] && limpio(a[id]); if (q) r[id] = q; }
  if (a.meseta && a.meseta !== 'hoy') r.meseta = a.meseta;
  return Object.keys(r).length ? r : null;
}
// El piso si es el mismo en toda la casa; '' si cambia de un cuarto a otro
export const pisoParejo = a => { const ps = new Set(ESPACIOS.map(e => a?.[e.id]?.piso ?? 'hoy')); return ps.size === 1 ? [...ps][0] : ''; };
// Leen lo guardado o recibido: null si es como hoy, undefined si no tiene la forma esperada
const num = (n, a, b) => typeof n === 'number' && Number.isFinite(n) && n >= a && n <= b, clave = (k, o) => typeof k === 'string' && Object.hasOwn(o, k);
export function leerMuebles(crudo) {
  if (crudo === undefined || crudo === null) return null;
  if (!Array.isArray(crudo) || crudo.length > MAX.muebles) return undefined;
  const vistos = new Set(), lista = crudo.map(m => {
    if (!m || typeof m.id !== 'string' || !/^m\d{1,6}$/.test(m.id) || vistos.has(m.id) || !clave(m.tipo, MUEBLES) || ![0, 1, 2, 3].includes(m.giro)) return null;
    vistos.add(m.id);
    return [m.w, m.d].every(n => num(n, MUEBLE_MIN, MUEBLE_MAX)) && [m.x, m.y].every(n => num(n, -LEJOS, LEJOS)) ? { id: m.id, tipo: m.tipo, x: m.x, y: m.y, w: m.w, d: m.d, giro: m.giro } : null;
  });
  return lista.includes(null) ? undefined : normalMuebles(lista);
}
export function leerAcabados(crudo) {
  if (crudo === undefined || crudo === null) return null;
  if (typeof crudo !== 'object' || Array.isArray(crudo)) return undefined;
  const r = {}, de = k => Object.hasOwn(crudo, k) ? crudo[k] : undefined;
  for (const id of [...ESPACIOS.map(e => e.id), ANEXOS]) {
    const a = de(id); if (a === undefined) continue;
    if (!a || typeof a !== 'object' || (a.piso !== undefined && !clave(a.piso, PISOS)) || (a.pared !== undefined && !clave(a.pared, PINTURAS)) || (a.azulejo !== undefined && !num(a.azulejo, 0, AZULEJO_MAX))) return undefined;
    r[id] = id === ANEXOS ? { piso: a.piso } : { piso: a.piso, quitar: a.quitar === true, pared: a.pared, azulejo: a.azulejo };
  }
  const meseta = de('meseta');
  if (meseta !== undefined) { if (!clave(meseta, MESETAS)) return undefined; r.meseta = meseta; }
  return normalAcabados(r);
}
