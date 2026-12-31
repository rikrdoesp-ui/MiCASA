// Ampliaciones: rectángulos con techo propio, pegados a la casa o sueltos. Sin three ni DOM, para poder probarlo solo.
// xa, ya, xb, yb: contorno por fuera (y negativa: delante de la casa). cae: lado hacia donde bota el agua, que es el bajo; alto: del piso al techo en ese lado.
// huecos: { lado, a, b, abajo, arriba, puerta }, con a y b medidos desde el inicio del lado (izquierda o frente)
import { LARGO, FONDO_CASA, METIDO, ATRAS_RECTO, ALTO_PARED, ALTO_CUMBRERA, CUMBRERA, altoAtras, caida, conTecho, GRUESO, TIPOS, MAX, r2, enX, eje, bajo } from './casa.js';
import { LINDERO } from './terreno-datos.js';

export const PENDIENTE = 0.12, ALERO_NUEVO = 0.40; // la caída del techo de hoy es parecida
export const PORTAL = { xa: 0, ya: -2.40, xb: LARGO, yb: 0 }, TERRAZA = { xa: LARGO - 11.95, ya: FONDO_CASA, xb: LARGO - 5.95, yb: FONDO_CASA + 4.60 };
const CASA = [{ xa: 0, ya: 0, xb: LARGO, yb: FONDO_CASA }, { xa: 0, ya: 0, xb: LARGO - ATRAS_RECTO, yb: FONDO_CASA - METIDO }];
export const LADOS = { frente: 'Frente', atras: 'Atrás', izq: 'Izquierda', der: 'Derecha' };
const OPUESTO = { frente: 'atras', atras: 'frente', izq: 'der', der: 'izq' }, FIJO = { frente: 'ya', atras: 'yb', izq: 'xa', der: 'xb' };
export const aLoAncho = lado => lado === 'frente' || lado === 'atras';
export const fijo = (z, lado) => z[FIJO[lado]];
export const rango = (z, lado) => aLoAncho(lado) ? [z.xa, z.xb] : [z.ya, z.yb];
export const enLado = (z, lado, t) => aLoAncho(lado) ? [t, fijo(z, lado)] : [fijo(z, lado), t];

const perfil = y => y < CUMBRERA ? ALTO_PARED + (ALTO_CUMBRERA - ALTO_PARED) * y / CUMBRERA : Math.max(altoAtras(), ALTO_CUMBRERA - caida() * (y - CUMBRERA));
// Paredes de afuera de la casa donde se puede pegar algo, con su alto
const MUROS = [
  { lado: 'der', c: LARGO, l0: 0, l1: FONDO_CASA, alto: perfil }, { lado: 'izq', c: 0, l0: 0, l1: FONDO_CASA - METIDO, alto: perfil },
  { lado: 'atras', c: FONDO_CASA, l0: LARGO - ATRAS_RECTO, l1: LARGO, alto: altoAtras },
];
// Terreno de hoy: detrás de la casa está más bajo, y a la izquierda también (igual que las losas de césped de frente.js)
export const sueloEn = (x, y) => y > FONDO_CASA - 0.001 ? -0.20 : x < 3.5 ? -0.10 : -0.05;
const esquinas = z => [[z.xa, z.ya], [z.xb, z.ya], [z.xb, z.yb], [z.xa, z.yb]];
export const suelos = z => { const s = esquinas(z).map(q => sueloEn(...q)); return [Math.min(...s), Math.max(...s)]; };
export const pisoDe = z => z.cerrada ? 0 : r2(suelos(z)[1] + 0.05); // cerrada: a nivel con la casa
export const techoEn = (z, x, y) => pisoDe(z) + z.alto + PENDIENTE * { frente: y - z.ya, atras: z.yb - y, izq: x - z.xa, der: z.xb - x }[z.cae];
export const altoMayor = z => z.alto + PENDIENTE * (aLoAncho(z.cae) ? z.yb - z.ya : z.xb - z.xa);
const encima = (p, q) => Math.min(p.xb, q.xb) - Math.max(p.xa, q.xa) > 0.01 && Math.min(p.yb, q.yb) - Math.max(p.ya, q.ya) > 0.01;

// Cada lado en tramos: los que topan con la casa, o con una ampliación cerrada anterior, usan la pared que ya está (contra)
export function tramos(lista, i) {
  const z = lista[i];
  return Object.keys(LADOS).flatMap(lado => {
    const [l0, l1] = rango(z, lado), otro = OPUESTO[lado], c = fijo(z, lado);
    const vecinos = [...MUROS.map(m => ({ ...m, casa: true })),
      ...lista.slice(0, i).flatMap((o, j) => o.cerrada && z.cerrada ? [{ lado: otro, c: fijo(o, otro), l0: rango(o, otro)[0], l1: rango(o, otro)[1], j, alto: t => techoEn(o, ...enLado(o, otro, t)) }] : [])]
      .filter(m => m.lado === otro && Math.abs(m.c - c) < 0.011 && Math.min(m.l1, l1) - Math.max(m.l0, l0) > 0.01).sort((p, q) => p.l0 - q.l0);
    const r = []; let desde = l0;
    for (const m of vecinos) {
      const a = Math.max(desde, m.l0), b = Math.min(l1, m.l1);
      if (b - a < 0.01) continue;
      if (a - desde > 0.01) r.push({ lado, a: desde, b: a, contra: null });
      r.push({ lado, a, b, contra: m }); desde = b;
    }
    if (l1 - desde > 0.01) r.push({ lado, a: desde, b: l1, contra: null });
    return r;
  });
}
const absoluto = (z, h) => { const [l0] = rango(z, h.lado); return { ...h, a: r2(l0 + h.a), b: r2(l0 + h.b) }; };
const tramoDe = (lista, i, h) => tramos(lista, i).find(t => t.lado === h.lado && h.a > t.a - 0.001 && h.b < t.b + 0.001);
// Huecos de la pared propia de la ampliación i en ese lado, incluidos los que abre una vecina, en metros de la planta
export const huecosDe = (lista, i, lado) => lista.flatMap((z, j) => z.huecos.filter(h => h.lado === (j === i ? lado : OPUESTO[lado]) && Math.abs(fijo(z, h.lado) - fijo(lista[i], lado)) < 0.011).map(h => absoluto(z, h)).filter(h => {
  const contra = tramoDe(lista, j, h)?.contra;
  return j === i ? !contra : contra?.j === i;
}).map(h => ({ ...h, lado })));
// Puertas que se abren en las paredes de la casa: lado es el de la casa
export const pasos = lista => lista.flatMap((z, i) => z.huecos.map(h => absoluto(z, h)).filter(h => tramoDe(lista, i, h)?.contra?.casa).map(h => ({ ...h, lado: OPUESTO[h.lado], cerrada: z.cerrada })));

const alSegmento = ([x, y], [xa, ya], [xb, yb]) => { const dx = xb - xa, dy = yb - ya, t = Math.max(0, Math.min(1, ((x - xa) * dx + (y - ya) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - xa - t * dx, y - ya - t * dy); };
const LIMITE = LINDERO.map(([x, z]) => [x, -z]), lados = ps => ps.map((p, i) => [p, ps[(i + 1) % ps.length]]);
const dentro = ([x, y]) => lados(LIMITE).filter(([[xa, ya], [xb, yb]]) => ya > y !== yb > y && x < xa + (xb - xa) * (y - ya) / (yb - ya)).length % 2 === 1;
export const enTerreno = z => esquinas(z).every(dentro) && !LIMITE.some(([x, y]) => x > z.xa && x < z.xb && y > z.ya && y < z.yb);
export const alLindero = z => Math.min(...lados(LIMITE).flatMap(([p, q]) => [...esquinas(z).map(e => alSegmento(e, p, q)), ...lados(esquinas(z)).flatMap(([r, s]) => [alSegmento(p, r, s), alSegmento(q, r, s)])]));

// ¿La abertura de hoy [x, y, x, y] está en la pared de línea c, y toca lo que va de a hasta b?
const sobreLinea = ([xa, ya, xb, yb], mt, c, a, b) => { const [p, q, d] = mt ? [xa, xb, ya] : [ya, yb, xa]; return Math.abs(mt ? ya - yb : xa - xb) < 0.01 && Math.abs(d - c) < 0.25 && Math.min(p, q) < b && Math.max(p, q) > a; };

// Por qué no se puede dejar así, o null. paredes: las de adentro; afuera: puertas y ventanas de hoy, [x, y, x, y]
export function problemaAnexos(lista, paredes = [], afuera = []) {
  for (const [i, z] of lista.entries()) {
    const ancho = z.xb - z.xa, fondo = z.yb - z.ya;
    if (Math.min(ancho, fondo) < 0.999 || Math.max(ancho, fondo) > 15.001) return 'Cada lado de la ampliación debe medir entre 1.00 y 15.00 m.';
    if (z.alto < 2.199 || z.alto > 4.001) return 'El alto en la parte baja debe estar entre 2.20 y 4.00 m.';
    if (CASA.some(c => encima(c, z))) return 'La ampliación se mete en la casa.';
    if (encima(PORTAL, z)) return 'Ahí está el portal.';
    if (encima(TERRAZA, z)) return 'Ahí está la terraza de hoy.';
    if (lista.some((o, j) => j < i && encima(o, z))) return 'Dos ampliaciones se enciman.';
    if (!enTerreno(z)) return 'La ampliación se sale del terreno.';
    for (const h of z.huecos.map(q => absoluto(z, q))) {
      const [l0, l1] = rango(z, h.lado), que = h.puerta ? 'puerta' : 'ventana', t = tramoDe(lista, i, h);
      if (h.b - h.a < 0.399 || h.b - h.a > 4.001) return `La ${que} debe medir entre 0.40 y 4.00 m de ancho.`;
      if (h.a < l0 + 0.099 || h.b > l1 - 0.099) return `Una ${que} queda fuera de su pared. Muévela o hazla más angosta.`;
      if (!t) return `Una ${que} queda mitad contra la casa y mitad afuera.`;
      if (!z.cerrada && !t.contra) return 'Una ampliación abierta solo lleva puertas hacia la casa.';
      if (h.arriba - h.abajo < 0.299) return 'La ventana debe medir al menos 0.30 m de alto.';
      if (t.contra?.casa) {
        if (!h.puerta) return 'Ese lado topa con la casa: ahí solo puede ir una puerta.';
        const mt = h.lado === 'frente', c = t.contra.c; // atrás de la casa el cielo raso es más bajo
        if (h.arriba > (mt ? bajo(c) : Math.min(bajo(h.a), bajo(h.b))) + 0.001) return 'La puerta no cabe ahí: el cielo raso de la casa es más bajo.';
        if (h.a < 0.149 || h.b > t.contra.l1 - 0.149) return 'La puerta hacia la casa queda en la esquina. Muévela un poco.';
        if (paredes.some(w => { const e = eje(w); return enX(w) !== mt && e.c > h.a - 0.05 && e.c < h.b + 0.05 && (Math.abs(e.l0 - c) < 0.25 || Math.abs(e.l1 - c) < 0.25); })) return 'La puerta hacia la casa da contra una pared de adentro.';
        if (afuera.some(q => sobreLinea(q, mt, c, h.a - 0.05, h.b + 0.05)))
          return 'La puerta hacia la casa cae sobre una puerta o ventana de hoy.';
      } else if (h.arriba > Math.min(...[h.a, h.b].flatMap(l => [techoEn(z, ...enLado(z, h.lado, l)), t.contra?.alto(l) ?? 9])) - 0.099) return `La ${que} no cabe: el techo es más bajo ahí.`;
    }
  }
  const vecinas = lista.flatMap((_, i) => tramos(lista, i).filter(t => t.contra && !t.contra.casa));
  for (const i of lista.keys()) for (const lado of Object.keys(LADOS)) {
    const hs = huecosDe(lista, i, lado).sort((p, q) => p.a - q.a);
    if (hs.some((h, k) => k && h.a < hs[k - 1].b + 0.049)) return 'Dos puertas o ventanas se enciman.';
    if (hs.some(h => vecinas.some(t => t.contra.j === i && t.contra.lado === lado && [t.a, t.b].some(l => l > h.a + 0.001 && l < h.b - 0.001)))) return 'Una puerta o ventana queda partida por la pared de la ampliación vecina.';
  }
  const ps = pasos(lista).sort((p, q) => p.a - q.a);
  if (ps.some((h, k) => ps.slice(0, k).some(o => o.lado === h.lado && h.a < o.b + 0.049))) return 'Dos puertas o ventanas se enciman.';
  return null;
}

// Lo que se permite, pero conviene saber
export function avisosAnexo(lista, i, afuera = []) {
  const z = lista[i], contra = tramos(lista, i).filter(t => t.contra?.casa), n = alLindero(z), avisos = [];
  const toca = (lado, a, b) => contra.some(t => t.contra.lado === lado && t.a < b && t.b > a);
  // La puerta puede estar en su pared, en la de la casa o en la de la vecina
  const conPuerta = z.huecos.some(h => h.puerta) || Object.keys(LADOS).some(l => huecosDe(lista, i, l).some(h => h.puerta))
    || tramos(lista, i).some(t => t.contra && !t.contra.casa && huecosDe(lista, t.contra.j, t.contra.lado).some(h => h.puerta && h.a > t.a - 0.001 && h.b < t.b + 0.001));
  if (z.cerrada && !conPuerta) avisos.push('No tiene puerta.');
  const tapadas = afuera.filter(q => z.cerrada && !q[4] && contra.some(t => sobreLinea(q, aLoAncho(t.lado), t.contra.c, t.a, t.b))).length;
  if (tapadas) avisos.push(tapadas === 1 ? 'Tapa una ventana de hoy: ese cuarto pierde aire y luz.' : `Tapa ${tapadas} ventanas de hoy: esos cuartos pierden aire y luz.`);
  if (toca('der', 0, 99) || toca('atras', 0, 99)) avisos.push('Antes de pegar algo a ese lado, que un ingeniero revise la pared de la casa.');
  if (toca('atras', 0, 99)) avisos.push('El techo de hoy bota el agua hacia ahí: lleva canal entre los dos techos.');
  if (toca('der', 0.3, 0.7)) avisos.push('Tapa el medidor de luz: hay que mudarlo.');
  if (toca('izq', 2.3, 3.1)) avisos.push('Tapa el aire acondicionado del cuarto principal.');
  if (n < 1.5) avisos.push(`Queda a ${n.toFixed(2)} m del límite del terreno: confirma el retiro que pide el municipio.`);
  return avisos;
}

// Al achicar, las puertas y ventanas se corren para quedar dentro de su pared, si caben
export const acomodar = z => ({ ...z, huecos: z.huecos.map(h => { const [l0, l1] = rango(z, h.lado), w = h.b - h.a, a = Math.max(0.1, Math.min(h.a, l1 - l0 - 0.1 - w)); return { ...h, a: r2(a), b: r2(a + w) }; }) });

// Arrastrar: que = 'todo', un borde ('xa', 'xb', 'ya', 'yb') o el número de un hueco. De 5 en 5 cm, y se pega a la casa y a lo demás
export function arrastrarAnexo(lista, id, que, dx, dy) {
  const z = lista.find(o => o.id === id), otros = [PORTAL, TERRAZA, ...lista.filter(o => o !== z)];
  const topes = k => k[0] === 'x' ? [0, LARGO, ...otros.flatMap(o => [o.xa, o.xb])] : [0, FONDO_CASA, ...otros.flatMap(o => [o.ya, o.yb])];
  const iman = (n, k) => topes(k).filter(t => Math.abs(t - n) < 0.25).sort((a, b) => Math.abs(a - n) - Math.abs(b - n))[0];
  const paso = n => r2(Math.round(n * 20) / 20);
  let nuevo;
  if (typeof que === 'number') {
    nuevo = { ...z, huecos: z.huecos.map((h, i) => { if (i !== que) return h; const a = paso(h.a + (aLoAncho(h.lado) ? dx : dy)); return { ...h, a, b: r2(a + h.b - h.a) }; }) };
  } else if (que === 'todo') {
    const mover = (ka, kb, d) => { const a = z[ka] + d, b = z[kb] + d, ia = iman(a, ka), ib = iman(b, kb), n = ia !== undefined ? ia : ib !== undefined ? ib - (z[kb] - z[ka]) : paso(a); return { [ka]: r2(n), [kb]: r2(n + z[kb] - z[ka]) }; };
    nuevo = { ...z, ...mover('xa', 'xb', dx), ...mover('ya', 'yb', dy) };
  } else { const n = z[que] + (que[0] === 'x' ? dx : dy); nuevo = acomodar({ ...z, [que]: r2(iman(n, que) ?? paso(n)) }); }
  return lista.map(o => o === z ? nuevo : o);
}

export const areaDe = rs => rs.reduce((s, [xa, ya, xb, yb]) => s + (xb - xa) * (yb - ya), 0);
// Suma las ampliaciones a la diferencia de paredes d (de plan.js). Los cruces de esquina se cuentan en las dos paredes: sobra un poco
export function sumarAnexos(d, lista, separacion) {
  Object.assign(d, { ampliado: 0, caraVieja: 0, zinc: 0, carriola: 0, canal: 0, alero: 0, piso: 0, acabado: 0, ventanas: 0 });
  const integrar = (a, b, f) => { const n = Math.ceil((b - a) / 0.05), p = (b - a) / n; let s = 0; for (let k = 0; k < n; k++) s += f(a + (k + 0.5) * p) * p; return s; };
  for (const [i, z] of lista.entries()) {
    const ts = tramos(lista, i), area = (z.xb - z.xa) * (z.yb - z.ya), techos = cubiertaDe(lista, i), piso = pisoDe(z);
    d.ampliado += area; d.piso += area;
    const cubierto = areaDe(techos), k = aLoAncho(z.cae) ? 1 : 0;
    const baja = Math.max(...techos.map(q => q[k + 2])) - Math.min(...techos.map(q => q[k])); // largo en el sentido de la caída
    d.zinc += cubierto * Math.hypot(1, PENDIENTE);
    d.carriola += cubierto / baja * (Math.ceil(baja / separacion - 1e-6) + 1);
    for (const t of contactos(lista, i)) if (t.j < i) d.canal += t.b - t.a;
    for (const t of ts) {
      if (t.contra?.casa) { d.canal += t.b - t.a; d.alero += integrar(t.a, t.b, l => techoEn(z, ...enLado(z, t.lado, l)) > t.contra.alto(l) - 0.02 ? 1 : 0); }
      if (z.cerrada && t.contra?.casa) d.caraVieja += integrar(t.a, t.b, l => Math.min(techoEn(z, ...enLado(z, t.lado, l)), conTecho(null, () => t.contra.alto(l))) - piso); // lo que se levante ya cuenta como pared nueva
      if (z.cerrada) d.nueva[z.tipo] += integrar(t.a, t.b, l => Math.max(0, techoEn(z, ...enLado(z, t.lado, l)) - (t.contra ? t.contra.alto(l) : piso)));
    }
    if (z.cerrada) {
      const g = TIPOS[z.tipo][1], interior = area - ts.filter(t => !t.contra).reduce((s, t) => s + (t.b - t.a) * g, 0);
      d.acabado += interior;
      for (const lado of Object.keys(LADOS)) for (const h of huecosDe(lista, i, lado)) { d.nueva[z.tipo] -= (h.b - h.a) * (h.arriba - h.abajo); d.dinteles++; if (h.puerta) d.puertas++; else d.ventanas++; }
    }
  }
  for (const h of pasos(lista)) { const m2 = (h.b - h.a) * h.arriba; if (h.cerrada) d.caraVieja -= m2; d.tumbada += m2; d.volumen += m2 * GRUESO; d.puertas++; d.dinteles++; }
  return d;
}
// Pedazos de cada lado que topan con la casa o con otra ampliación: { lado, a, b, j }, con j el número de la vecina
const contactos = (lista, i) => Object.keys(LADOS).flatMap(lado => { const z = lista[i], [l0, l1] = rango(z, lado), otro = OPUESTO[lado];
  return [...MUROS, ...lista.flatMap((o, j) => j === i ? [] : [{ lado: otro, c: fijo(o, otro), l0: rango(o, otro)[0], l1: rango(o, otro)[1], j }])]
    .filter(m => m.lado === otro && Math.abs(m.c - fijo(z, lado)) < 0.011 && Math.min(m.l1, l1) - Math.max(m.l0, l0) > 0.01).map(m => ({ lado, a: Math.max(m.l0, l0), b: Math.min(m.l1, l1), j: m.j })); });
// El techo por rectángulos [xa, ya, xb, yb]: el de la ampliación y su alero en lo que queda libre de cada lado. Las esquinas van con el alero del frente y el de atrás
export function cubiertaDe(lista, i) {
  const z = lista[i], v = ALERO_NUEVO, libres = {};
  for (const lado of Object.keys(LADOS)) {
    let [desde, fin] = rango(z, lado); libres[lado] = [];
    for (const t of contactos(lista, i).filter(q => q.lado === lado).sort((p, q) => p.a - q.a)) { if (t.a - desde > 0.01) libres[lado].push([desde, t.a]); desde = Math.max(desde, t.b); }
    if (fin - desde > 0.01) libres[lado].push([desde, fin]);
  }
  const llega = (lado, t) => libres[lado].some(([a, b]) => Math.abs(a - t) < 0.001 || Math.abs(b - t) < 0.001);
  const franja = (lado, y0, y1, t) => libres[lado].map(([a, b]) => [a - (Math.abs(a - z.xa) < 0.001 && llega('izq', t) ? v : 0), y0, b + (Math.abs(b - z.xb) < 0.001 && llega('der', t) ? v : 0), y1]);
  return [[z.xa, z.ya, z.xb, z.yb], ...franja('frente', z.ya - v, z.ya, z.ya), ...franja('atras', z.yb, z.yb + v, z.yb),
    ...libres.izq.map(([a, b]) => [z.xa - v, a, z.xa, b]), ...libres.der.map(([a, b]) => [z.xb, a, z.xb + v, b])];
}
// Lo que queda de un tramo del techo de hoy al quitarle lo que tapan las ampliaciones más altas
export function sobrante([xa, ya, xb, yb], alto, lista) {
  const corte = (a, b, ns) => [...new Set([a, b, ...ns.filter(n => n > a && n < b)])].sort((p, q) => p - q);
  const xs = corte(xa, xb, lista.flatMap(z => [z.xa, z.xb])), ys = corte(ya, yb, lista.flatMap(z => Array.from({ length: Math.ceil((z.yb - z.ya) / 0.3) + 1 }, (_, i) => Math.min(z.yb, z.ya + i * 0.3)))), r = [];
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) {
    const x = (xs[i - 1] + xs[i]) / 2, y = (ys[j - 1] + ys[j]) / 2;
    if (lista.some(z => x > z.xa && x < z.xb && y > z.ya && y < z.yb && techoEn(z, x, y) > alto(x, y) - 0.12)) continue;
    const ultimo = r.at(-1);
    if (ultimo && ultimo[0] === xs[i - 1] && ultimo[3] === ys[j - 1]) ultimo[3] = ys[j]; else r.push([xs[i - 1], ys[j - 1], xs[i], ys[j]]);
  }
  return r;
}

// Lee ampliaciones guardadas o recibidas; null si alguna no tiene la forma esperada
export function leerAnexos(crudo, paredes) {
  if (crudo === undefined) return []; // propuestas de antes de que hubiera ampliaciones
  if (!Array.isArray(crudo) || crudo.length > MAX.anexos) return null;
  const num = (n, a, b) => typeof n === 'number' && Number.isFinite(n) && n >= a && n <= b, vistos = new Set();
  const lista = crudo.map(z => {
    if (!z || ![z.xa, z.ya, z.xb, z.yb].every(n => num(n, -200, 200)) || z.xa >= z.xb || z.ya >= z.yb || !num(z.alto, 2, 5) || typeof z.id !== 'string' || !/^a\d{1,6}$/.test(z.id) || vistos.has(z.id)
      || typeof z.cae !== 'string' || !Object.hasOwn(LADOS, z.cae) || !Array.isArray(z.huecos) || z.huecos.length > MAX.huecos) return null;
    vistos.add(z.id);
    const huecos = z.huecos.map(h => h && typeof h.lado === 'string' && Object.hasOwn(LADOS, h.lado) && num(h.a, 0, 20) && num(h.b, 0, 20) && num(h.abajo, 0, 6) && num(h.arriba, 0, 6) && (h.puerta !== true || h.abajo === 0)
      ? { lado: h.lado, a: h.a, b: h.b, abajo: h.abajo, arriba: h.arriba, puerta: h.puerta === true } : null);
    return huecos.includes(null) ? null : { id: z.id, nombre: typeof z.nombre === 'string' && z.nombre.trim().slice(0, 30) || 'Ampliación', cerrada: z.cerrada === true, tipo: z.tipo === 'bloque4' ? 'bloque4' : 'bloque6', xa: z.xa, ya: z.ya, xb: z.xb, yb: z.yb, alto: z.alto, cae: z.cae, huecos };
  });
  return lista.includes(null) || problemaAnexos(lista, paredes) ? null : lista;
}
