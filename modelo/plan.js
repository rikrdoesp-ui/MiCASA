// Paredes de adentro, propuestas y cálculo de materiales. Sin three ni DOM, para poder probarlo solo.
// Metros. x: desde la esquina izquierda del frente; y: desde la pared del frente hacia atrás
import { LARGO, FONDO_CASA, GRUESO, GRUESO_HOY, QUIEBRE_HOY, conTecho, quiebre, TIPOS, MAX, bajo, fondoEn, r2, enX, eje } from './casa.js';
import { sumarAnexos, leerAnexos } from './ampliar.js';
import { sumarTecho, leerTecho } from './techo.js';
import { MUEBLES, sumarInterior, leerMuebles, leerAcabados } from './interior.js';
export * from './casa.js';

const P = (a, b, arriba = 2.10) => ({ a, b, abajo: 0, arriba, puerta: true });
const T = (id, nombre, xa, ya, xb, yb, huecos = [], estimada = false) => ({ id, nombre, xa, ya, xb, yb, huecos, estimada });
export const HOY = [
  T('h1', 'Cuarto principal y sala', 3.55, 0, 3.55, 8.90, [], true),
  T('h2', 'Cuarto principal y su baño', 0, 7.00, 3.55, 7.00, [P(1.27, 2.02)], true),
  T('h3', 'Baño principal y cocina', 0, 8.90, 3.55, 8.90, [], true),
  T('h4', 'Pared del arco', 3.55, 6.95, 6.41, 6.95, [{ a: 3.95, b: 4.95, abajo: 1.10, arriba: 1.68, puerta: false }, { a: 5.45, b: 6.30, abajo: 0, arriba: 2.10, puerta: false }], true),
  T('h5', 'Sala y cuartos de la derecha', 6.41, 0, 6.41, 8.54, [P(2.45, 3.40), P(3.52, 4.47), P(7.22, 7.89, 2.00)]),
  T('h6', 'Cuarto 1 y cuarto 2', 6.41, 3.47, LARGO, 3.47, [], true),
  T('h7', 'Cuarto 2 y baño', 6.41, 6.80, LARGO, 6.80, [], true),
  T('h8', 'Baño y pasillo', 6.41, 8.54, LARGO, 8.54),
  T('h9', 'Pasillo y cuarto de atrás', 3.45, 9.82, LARGO, 9.82, [P(6.61, 7.61)]),
  T('h10', 'Cocina y cuarto de atrás', 3.45, 9.82, 3.45, FONDO_CASA),
];

export const copiar = o => JSON.parse(JSON.stringify(o));
const cerca = (a, b, t = 0.006) => Math.abs(a - b) < t;
export const conEje = (w, { c, l0, l1 }) => enX(w) ? { ...w, xa: l0, ya: c, xb: l1, yb: c } : { ...w, xa: c, ya: l0, xb: c, yb: l1 };
const lineaDeHoy = w => HOY.some(h => enX(h) === enX(w) && cerca(eje(h).c, eje(w).c));
// Pedazos de la pared w que no están en ninguna de las otras, sobre la misma línea
export function pedazosFuera(w, otras) {
  const { c, l0, l1 } = eje(w);
  let libres = [[l0, l1]];
  for (const o of otras) {
    const e = eje(o);
    if (enX(o) === enX(w) && cerca(e.c, c)) libres = libres.flatMap(([a, b]) => [[a, Math.min(b, e.l0)], [Math.max(a, e.l1), b]].filter(([p, q]) => q - p > 0.01));
  }
  return libres;
}
export const grueso = w => lineaDeHoy(w) ? GRUESO_HOY : TIPOS[w.tipo ?? 'bloque4'][1];

// Mueve la pared a la posición c; las que topaban con ella se alargan o se acortan
export function correr(lista, id, c) {
  const w = lista.find(o => o.id === id), { c: antes, l0, l1 } = eje(w);
  return lista.map(o => {
    if (o.id === id) return conEje(o, { c, l0, l1 });
    const e = eje(o);
    if (enX(o) === enX(w) || e.c < l0 - 0.15 || e.c > l1 + 0.15) return o;
    if (cerca(e.l0, antes, 0.11)) return conEje(o, { ...e, l0: r2(e.l0 + c - antes) });
    if (cerca(e.l1, antes, 0.11)) return conEje(o, { ...e, l1: r2(e.l1 + c - antes) });
    return o;
  });
}

// Resultado de arrastrar desde la lista base: que = 'c' (la pared), 'l0' o 'l1' (una punta) o el número de la puerta; dl y dt, metros a lo largo y a lo ancho.
// Va de 5 en 5 cm, y se pega a donde estaba hoy para que devolver algo a su sitio no cueste nada
export function arrastrar(base, id, que, dl, dt) {
  const w = base.find(o => o.id === id), e = eje(w), h = HOY.find(o => o.id === id), libre = { c: e.c + dt, l0: e.l0 + dl, l1: e.l1 + dl };
  const paso = (n, imanes, radio) => { const i = imanes.toSorted((a, b) => Math.abs(a - n) - Math.abs(b - n))[0]; return i !== undefined && Math.abs(i - n) < radio ? i : r2(Math.round(n * 20) / 20); };
  if (que === 'c') return correr(base, id, paso(libre.c, h ? [eje(h).c] : [], 0.05));
  if (typeof que === 'number') return base.map(o => o.id !== id ? o : { ...o, huecos: o.huecos.map((q, i) => {
    if (i !== que) return q;
    const a = paso(q.a + dl, h ? h.huecos.map(k => k.a) : [], 0.05);
    return { ...q, a, b: r2(a + q.b - q.a) };
  }) });
  // La punta se pega a la pared que tenga cerca, o a la de afuera
  const topes = [...base.filter(o => enX(o) !== enX(w) && eje(o).l0 <= e.c + 0.1 && eje(o).l1 >= e.c - 0.1).map(o => eje(o).c), 0, enX(w) ? LARGO : fondoEn(e.c), ...(h ? [eje(h)[que]] : [])];
  return base.map(o => o.id === id ? conEje(o, { ...e, [que]: paso(libre[que], topes, 0.2) }) : o);
}

// Por qué no se puede dejar así, o null si está bien
export function problema(lista) {
  for (const w of lista) {
    const { c, l0, l1 } = eje(w), x = enX(w);
    if (l1 - l0 < 0.299) return 'La pared queda demasiado corta: el mínimo es 0.30 m.';
    if (c < 0.30 || c > (x ? FONDO_CASA : LARGO) - 0.30) return 'La pared queda pegada a la pared de afuera o fuera de la casa.';
    if (l0 < 0 || l1 > (x ? LARGO : fondoEn(c)) + 0.001) return 'La pared se sale de la casa.';
    // Se permite un roce de esquinas, no dos paredes una sobre otra: el costo saldría doble
    if (lista.some(o => { const e = eje(o); return o !== w && enX(o) === x && Math.abs(e.c - c) < (grueso(o) + grueso(w)) / 2 - 0.001 && Math.min(e.l1, l1) - Math.max(e.l0, l0) > 0.01; }))
      return 'Queda encima de otra pared. Para abrir una puerta o alargar, cambia la pared que ya está.';
    const hs = w.huecos.toSorted((p, q) => p.a - q.a);
    for (const [i, h] of hs.entries()) {
      if (h.b - h.a < 0.499 || h.b - h.a > 4.001) return 'La puerta debe medir entre 0.50 y 4.00 m de ancho.';
      if (h.a < l0 - 0.001 || h.b > l1 + 0.001) return 'Una puerta o abertura queda fuera de la pared. Muévela o quítala primero.';
      if (i && h.a < hs[i - 1].b - 0.001) return 'Dos puertas o aberturas se enciman.';
      if (h.arriba > Math.min(...(x ? [bajo(c)] : [bajo(h.a), bajo(h.b)])) + 0.001) return 'La puerta no cabe ahí: el cielo raso baja hacia atrás.';
    }
  }
  return null;
}

// Rendimientos: valores de partida que se pueden corregir en la pantalla.
// Mortero 1:4: 364 kg de cemento y 1.16 m³ de arena por m³. Bloque de 40 x 20 cm: 12.5 por m². El resto, reglas usuales de obra
export const RENDIMIENTOS = {
  extra: ['Material extra por cortes y roturas (%)', 10],
  bloque: ['Bloques por m² de pared', 12.5],
  pega4: ['Mezcla para pegar bloque de 4" (m³ por m²)', 0.0135],
  pega6: ['Mezcla para pegar bloque de 6" (m³ por m²)', 0.020],
  repello: ['Espesor del repello en cada cara (cm)', 1.5],
  cemento: ['Cemento por m³ de mezcla (kg)', 364],
  saco: ['Peso del saco de cemento (kg)', 42.5],
  arena: ['Arena por m³ de mezcla (m³)', 1.16],
  pintura: ['m² que cubre un galón, por mano', 35],
  manos: ['Manos de pintura', 2],
  lamina: ['Tamaño de la lámina de gypsum (m²)', 2.98],
  poste: ['Postes de gypsum por m² de pared', 0.62],
  riel: ['Rieles de gypsum por m² de pared', 0.27],
  masilla: ['Masilla por m² de pared de gypsum (kg)', 1],
  tornillo: ['Tornillos por m² de pared de gypsum', 30],
  carriola: ['Separación entre carriolas del techo (m)', 1.2],
  tornillotecho: ['Tornillos por m² de techo', 6],
  pega: ['m² de baldosa por saco de pegamento', 4],
  lechada: ['Lechada para juntas (kg por m² de baldosa)', 0.5],
  pisoviejo: ['Espesor del piso que se quita, con su mezcla (cm)', 3],
  losa: ['Espesor del piso de concreto (cm)', 10],
  escombro: ['Cuánto crece el escombro suelto (veces)', 1.3],
};
export const rendimientosBase = () => Object.fromEntries(Object.entries(RENDIMIENTOS).map(([k, v]) => [k, v[1]]));

// Diferencia entre la casa de hoy y la propuesta: m² de pared nueva por tipo y m² que se tumban.
// Si el techo se levanta atrás, las paredes de hoy suben hasta el cielo raso nuevo.
// Compara por línea de pared, en celdas, para que alargar una pared solo cuente el pedazo nuevo
export function diferencia(lista) {
  const d = { nueva: { bloque4: 0, bloque6: 0, gypsum: 0 }, tumbada: 0, volumen: 0, parche: 0, puertas: 0, dinteles: 0, puertasQuitadas: 0 };
  const clave = w => (enX(w) ? 'x' : 'y') + eje(w).c.toFixed(2);
  const huecoEn = (w, l, h) => w.huecos.some(o => l > o.a && l < o.b && h > o.abajo && h < o.arriba);
  const cubre = (ws, l, h) => ws.find(w => { const e = eje(w); return l > e.l0 && l < e.l1 && !huecoEn(w, l, h); });
  for (const k of new Set([...HOY, ...lista].map(clave))) {
    const antes = HOY.filter(w => clave(w) === k), ahora = lista.filter(w => clave(w) === k), todas = [...antes, ...ahora];
    const x = k[0] === 'x', c = eje(todas[0]).c, hasta = (x ? LARGO : fondoEn(c)) - GRUESO;
    const ls = [...new Set([...todas.flatMap(w => [eje(w).l0, eje(w).l1, ...w.huecos.flatMap(h => [h.a, h.b])]), GRUESO, hasta, ...(x ? [] : [QUIEBRE_HOY, quiebre()])])]
      .filter(l => l >= GRUESO && l <= hasta).sort((p, q) => p - q);
    for (let i = 1; i < ls.length; i++) {
      const l = (ls[i - 1] + ls[i]) / 2, y = x ? c : l, tope = bajo(y), topeHoy = conTecho(null, () => bajo(y));
      const hs = [...new Set([0, topeHoy, ...todas.flatMap(w => w.huecos.flatMap(h => [h.abajo, h.arriba]))])].filter(h => h < tope).sort((p, q) => p - q);
      hs.push(tope);
      for (let j = 1; j < hs.length; j++) {
        const h = (hs[j - 1] + hs[j]) / 2, area = (ls[i] - ls[i - 1]) * (hs[j] - hs[j - 1]), a = h < topeHoy && cubre(antes, l, h), b = cubre(ahora, l, h);
        if (b && !a) d.nueva[b.tipo ?? 'bloque4'] += area;
        if (a && !b) { d.tumbada += area; d.volumen += area * GRUESO_HOY; if (j === 1) d.parche += (ls[i] - ls[i - 1]) * GRUESO_HOY; }
      }
    }
    const abren = ws => ws.flatMap(w => w.huecos.filter(h => h.puerta).map(h => ({ ...h, w })));
    const igual = (p, q) => cerca(p.a, q.a) && cerca(p.b, q.b);
    for (const p of abren(ahora)) if (!abren(antes).some(q => igual(p, q))) {
      d.puertas++;
      // En una pared de hoy el hueco se abre en bloque, sea cual sea el material elegido para lo nuevo
      if (antes.some(o => eje(o).l0 < p.b && eje(o).l1 > p.a) || p.w.tipo !== 'gypsum') d.dinteles++;
    }
    for (const p of abren(antes)) if (!abren(ahora).some(q => igual(p, q))) d.puertasQuitadas++;
  }
  return d;
}

const CUBIERTAS = [['c-granito', 'granito'], ['c-cuarzo', 'cuarzo'], ['c-madera', 'madera'], ['c-acero', 'acero inoxidable']];
// Renglones con cantidad para comprar o contratar. Precio en precios[id]; null si falta
export function presupuesto(lista, precios = {}, rend = rendimientosBase(), anexos = [], techo = null, muebles = null, acabados = null) {
  const R = { ...rendimientosBase(), ...rend }, d = conTecho(techo, () => sumarInterior(sumarTecho(sumarAnexos(diferencia(lista), anexos, R.carriola), techo, anexos, R.carriola), lista, muebles, acabados)), { bloque4: b4, bloque6: b6, gypsum: g } = d.nueva;
  const caras = (b4 + b6) * 2 + d.caraVieja; // más la pared de la casa que queda dentro de una ampliación
  const pegado = d.baldosa + d.porcelanato + d.azulejo, pintado = Math.max(0, caras + g * 2 - d.azulejoNuevo) + d.repintar;
  const mezcla = b4 * R.pega4 + b6 * R.pega6 + caras * R.repello / 100, extra = 1 + R.extra / 100;
  const arriba = (n, paso = 1) => r2(Math.ceil(n / paso - 1e-6) * paso);
  const m = (id, nombre, unidad, n, paso = 1) => ({ id, grupo: 'Materiales', nombre, unidad, cantidad: arriba(n * extra, paso) });
  const s = (grupo, id, nombre, unidad, n) => ({ id, grupo, nombre, unidad, cantidad: r2(n) });
  const renglones = [
    m('bloque4', 'Bloque de 4"', 'unidades', b4 * R.bloque),
    m('bloque6', 'Bloque de 6"', 'unidades', b6 * R.bloque),
    m('cemento', `Cemento en saco de ${R.saco} kg`, 'sacos', mezcla * R.cemento / R.saco),
    m('arena', 'Arena', 'm³', mezcla * R.arena, 0.1),
    m('lamina', 'Lámina de gypsum', 'unidades', g * 2 / R.lamina),
    m('poste', 'Poste metálico para gypsum', 'unidades', g * R.poste),
    m('riel', 'Riel metálico para gypsum', 'unidades', g * R.riel),
    m('masilla', 'Masilla para gypsum', 'kg', g * R.masilla),
    m('tornillo', 'Tornillos para gypsum', 'unidades', g * R.tornillo),
    m('pintura', 'Pintura', 'galones', pintado * R.manos / R.pintura),
    s('Materiales', 'puerta', 'Puerta con marco', 'unidades', d.puertas),
    s('Materiales', 'dintel', 'Dintel (viguita sobre puerta o ventana)', 'unidades', d.dinteles),
    s('Materiales', 'ventana', 'Ventana', 'unidades', d.ventanas),
    m('zinc', 'Zinc para techo', 'm²', d.zinc, 0.1),
    m('zinccolor', 'Zinc esmaltado para techo', 'm²', d.zinccolor, 0.1),
    m('panel', 'Lámina con aislante para techo', 'm²', d.panel, 0.1),
    m('cumbrera', 'Cumbrera (tapa donde se dividen las aguas)', 'm', d.cumbrera, 0.1),
    m('carriola', 'Carriola para techo', 'm', d.carriola, 0.1),
    m('tornillotecho', 'Tornillos para techo', 'unidades', d.techar * R.tornillotecho),
    m('canal', 'Canal o botaguas donde un techo topa con otra pared', 'm', d.canal, 0.1),
    m('concreto', 'Concreto para el piso', 'm³', d.piso * R.losa / 100, 0.1),
    m('baldosa', 'Baldosa', 'm²', d.baldosa, 0.1),
    m('porcelanato', 'Porcelanato para piso', 'm²', d.porcelanato, 0.1),
    m('azulejo', 'Azulejo para pared', 'm²', d.azulejo, 0.1),
    m('pegamento', 'Pegamento de baldosa', 'sacos', pegado / R.pega),
    m('lechada', 'Lechada para juntas', 'kg', pegado * R.lechada),
    m('vinil', 'Vinil tipo madera para piso', 'm²', d.vinil, 0.1),
    m('microcemento', 'Microcemento para piso', 'm²', d.microcemento, 0.1),
    m('epoxica', 'Resina epóxica para piso', 'm²', d.epoxica, 0.1),
    s('Materiales', 'mesetabase', 'Base de meseta de cocina, hecha', 'm', d.meseta),
    ...CUBIERTAS.map(([id, nombre]) => s('Materiales', id, `Cubierta de meseta: ${nombre}`, 'm²', id === d.cubiertaDe ? d.cubierta : 0)),
    m('cieloraso', 'Cielo raso', 'm²', d.acabado + d.cielo, 0.1),
    s('Estructura de la ampliación', 'estructura', 'Bases, columnas, vigas y acero, con el precio que dé el ingeniero', 'm²', d.ampliado),
    ...Object.entries(MUEBLES).map(([k, { n }]) => s('Muebles y aparatos', 'mu-' + k, n, 'unidades', d.compras[k] ?? 0)),
    s('Mano de obra', 'mo-bloque', 'Pegar bloque', 'm²', b4 + b6),
    s('Mano de obra', 'mo-repello', 'Repellar', 'm²', caras),
    s('Mano de obra', 'mo-gypsum', 'Instalar gypsum', 'm²', g),
    s('Mano de obra', 'mo-pintura', 'Pintar', 'm²', pintado),
    s('Mano de obra', 'mo-puerta', 'Instalar puerta', 'unidades', d.puertas),
    s('Mano de obra', 'mo-ventana', 'Instalar ventana', 'unidades', d.ventanas),
    s('Mano de obra', 'mo-techo', 'Techar', 'm²', d.techar),
    s('Mano de obra', 'mo-piso', 'Vaciar el piso', 'm²', d.piso),
    s('Mano de obra', 'mo-baldosa', 'Pegar baldosa, porcelanato o azulejo', 'm²', pegado),
    s('Mano de obra', 'mo-vinil', 'Instalar vinil', 'm²', d.vinil),
    s('Mano de obra', 'mo-microcemento', 'Aplicar microcemento', 'm²', d.microcemento),
    s('Mano de obra', 'mo-epoxica', 'Aplicar resina epóxica', 'm²', d.epoxica),
    s('Mano de obra', 'mo-agua', 'Instalar o mudar aparato con agua y desagüe', 'unidades', d.aparatos),
    s('Mano de obra', 'mo-cielo', 'Instalar cielo raso', 'm²', d.acabado + d.cielo),
    s('Demolición', 'destechar', 'Quitar el techo de hoy', 'm²', d.destechar),
    s('Demolición', 'cielo-viejo', 'Quitar el cielo raso de atrás', 'm²', d.cielo),
    s('Demolición', 'alero', 'Recortar el alero de hoy', 'm', d.alero),
    s('Demolición', 'piso-viejo', 'Quitar el piso de hoy', 'm²', d.pisoViejo),
    s('Demolición', 'quitar-meseta', 'Quitar meseta de cocina', 'm', d.quitarMeseta),
    s('Demolición', 'quitar-aparato', 'Quitar inodoro, lavamanos, ducha o fregadero', 'unidades', d.quitarAparatos),
    s('Demolición', 'demoler', 'Tumbar pared', 'm²', d.tumbada),
    s('Demolición', 'escombro', 'Botar escombro', 'm³', (d.volumen + d.pisoViejo * R.pisoviejo / 100) * R.escombro),
    s('Demolición', 'parche', 'Parchar piso y cielo raso donde estaba la pared', 'm²', d.parche),
  ].filter(q => q.cantidad > 0).map(q => ({ ...q, unidad: q.cantidad === 1 && q.unidad.length > 2 ? { unidades: 'unidad', sacos: 'saco', galones: 'galón' }[q.unidad] : q.unidad, precio: precios[q.id] ?? null }));
  const conPrecio = renglones.filter(q => q.precio !== null);
  return { d, renglones, total: r2(conPrecio.reduce((t, q) => t + r2(q.cantidad * q.precio), 0)), faltan: renglones.length - conPrecio.length };
}

const dinero = n => 'B/. ' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const textoTotal = ({ renglones, total, faltan }) => !renglones.length ? 'Sin cambios' : faltan === renglones.length ? 'Incompleto: faltan los precios'
  : faltan ? `Incompleto: ${dinero(total)} y ${faltan === 1 ? 'falta 1 precio' : `faltan ${faltan} precios`}` : dinero(total);
export const AVISO_INGENIERO = 'Las bases, columnas, vigas y el acero los define un ingeniero estructural.';
export function comoTexto(nombre, p) {
  const l = [nombre, ''];
  for (const g of new Set(p.renglones.map(q => q.grupo))) {
    l.push(g.toUpperCase());
    for (const q of p.renglones.filter(o => o.grupo === g)) l.push(`- ${q.nombre}: ${q.cantidad} ${q.unidad}${q.precio === null ? '' : ` x ${dinero(q.precio)} = ${dinero(r2(q.cantidad * q.precio))}`}`);
    l.push('');
  }
  return [...l, `Total: ${textoTotal(p)}`, AVISO_INGENIERO].join('\n');
}
export function comoCSV(nombre, p) {
  // El apóstrofo evita que Excel tome como fórmula un nombre que empiece con = + - @
  const celda = v => typeof v === 'number' ? v : '"' + String(v).replace(/^[=+\-@\t\r]/, "'$&").replaceAll('"', '""') + '"';
  const filas = [[nombre], ['Grupo', 'Renglón', 'Cantidad', 'Unidad', 'Precio (B/.)', 'Subtotal (B/.)'],
    ...p.renglones.map(q => [q.grupo, q.nombre, q.cantidad, q.unidad, q.precio ?? '', q.precio === null ? '' : r2(q.cantidad * q.precio)]),
    ['', 'Total', '', '', '', textoTotal(p)], [AVISO_INGENIERO]];
  return '\ufeff' + filas.map(f => f.map(celda).join(',')).join('\r\n');
}

// Lee lo guardado o un archivo recibido: solo pasa lo que tenga la forma y los valores esperados
const num = (n, a, b) => typeof n === 'number' && Number.isFinite(n) && n >= a && n <= b;
const texto = (t, n) => typeof t === 'string' ? t.trim().slice(0, n) : '';
const lector = (o, claves, a, b) => Object.fromEntries(claves.filter(k => o && Object.hasOwn(o, k) && num(o[k], a, b)).map(k => [k, o[k]]));
const RENGLONES = ['bloque4', 'bloque6', 'cemento', 'arena', 'lamina', 'poste', 'riel', 'masilla', 'tornillo', 'pintura', 'puerta', 'dintel',
  'mo-bloque', 'mo-repello', 'mo-gypsum', 'mo-pintura', 'mo-puerta', 'demoler', 'escombro', 'parche',
  'ventana', 'zinc', 'carriola', 'tornillotecho', 'canal', 'concreto', 'baldosa', 'cieloraso', 'estructura', 'mo-ventana', 'mo-techo', 'mo-piso', 'mo-baldosa', 'mo-cielo', 'alero', 'zinccolor', 'panel', 'cumbrera', 'destechar', 'cielo-viejo',
  'porcelanato', 'azulejo', 'pegamento', 'lechada', 'vinil', 'microcemento', 'epoxica', 'mesetabase', ...CUBIERTAS.map(q => q[0]), 'mo-vinil', 'mo-microcemento', 'mo-epoxica', 'mo-agua', 'piso-viejo', 'quitar-meseta', 'quitar-aparato'];
const clavesPrecio = () => [...RENGLONES, ...Object.keys(MUEBLES).map(k => 'mu-' + k)];
export const RENDIMIENTO_MIN = k => ['extra', 'pega4', 'pega6', 'repello', 'manos', 'arena', 'poste', 'riel', 'masilla', 'tornillo', 'tornillotecho', 'losa', 'lechada', 'pisoviejo'].includes(k) ? 0 : k === 'carriola' ? 0.2 : 0.01;
export function leer(crudo) {
  if (crudo?.formato !== 'casa-padres-plan' || !Array.isArray(crudo.propuestas)) throw new Error('El archivo no es de este planificador.');
  const ids = new Set();
  let descartadas = 0;
  const propuestas = crudo.propuestas.slice(0, MAX.propuestas).flatMap(p => { const techo = leerTecho(p?.techo), muebles = leerMuebles(p?.muebles), acabados = leerAcabados(p?.acabados); return conTecho(techo, () => {
    const id = texto(p?.id, 40), vistos = new Set();
    const paredes = Array.isArray(p?.paredes) ? p.paredes.slice(0, MAX.paredes).map(w => {
      if (!w || ![w.xa, w.ya, w.xb, w.yb].every(n => num(n, 0, 20)) || (w.xa === w.xb) === (w.ya === w.yb) || !Array.isArray(w.huecos) || typeof w.id !== 'string' || !/^[\w-]{1,40}$/.test(w.id) || vistos.has(w.id)) return null;
      vistos.add(w.id);
      const huecos = w.huecos.slice(0, 20).map(h => h && num(h.a, 0, 20) && num(h.b, 0, 20) && num(h.abajo, 0, 3) && num(h.arriba, 0, 3) && h.arriba > h.abajo ? { a: h.a, b: h.b, abajo: h.abajo, arriba: h.arriba, puerta: h.puerta === true } : null);
      return huecos.includes(null) ? null : { id: w.id, nombre: texto(w.nombre, 60) || 'Pared', xa: w.xa, ya: w.ya, xb: w.xb, yb: w.yb, huecos, estimada: w.estimada === true, ...(typeof w.tipo === 'string' && Object.hasOwn(TIPOS, w.tipo) ? { tipo: w.tipo } : {}) };
    }) : [null];
    const anexos = paredes.includes(null) ? null : leerAnexos(p.anexos, paredes);
    if (!id || ids.has(id) || !anexos || techo === undefined || muebles === undefined || acabados === undefined || problema(paredes)) { descartadas++; return []; }
    ids.add(id);
    const ventanas = (Array.isArray(p.ventanas) ? p.ventanas.slice(0, 40) : []).filter(v => v && typeof v.nombre === 'string' && num(v.x, 0, 20) && num(v.y, 0, 3))
      .map(v => ({ nombre: v.nombre.slice(0, 60), x: v.x, y: v.y, quitada: v.quitada === true }));
    return [{ id, nombre: texto(p.nombre, 40) || 'Propuesta', paredes, ventanas, anexos, techo, muebles, acabados }];
  }); });
  const rend = lector(crudo.rendimientos, Object.keys(RENDIMIENTOS), 0, 10000);
  for (const k in rend) if (rend[k] < RENDIMIENTO_MIN(k)) delete rend[k];
  return { formato: 'casa-padres-plan', activa: ids.has(crudo.activa) ? crudo.activa : null, propuestas, precios: lector(crudo.precios, clavesPrecio(), 0, 1e6), rendimientos: rend, descartadas };
}
