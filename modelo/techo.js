// Techo de la casa: cambiar la lámina y las carriolas, o levantar la parte de atrás. Sin three ni DOM, para poder probarlo solo.
// Un techo es { lamina, carriolas: true si van nuevas, atras: alto de la pared de atrás }, o null si se queda como hoy
import { LARGO, FONDO_CASA, METIDO, ATRAS_RECTO, ALTO_PARED, ALTO_CUMBRERA, ALTO_ATRAS, CUMBRERA, QUIEBRE_HOY, r2, altoAtras, caida } from './casa.js';
import { PORTAL, TERRAZA, sobrante, areaDe } from './ampliar.js';

// Nombre, renglón de la lista de materiales y color en el 3D
export const LAMINAS = {
  hoy: ['El zinc de hoy', null, null], zinc: ['Zinc natural nuevo', 'zinc', 0xc3c9cd], rojo: ['Zinc esmaltado rojo', 'zinccolor', 0x9c3a30],
  verde: ['Zinc esmaltado verde', 'zinccolor', 0x3f6b4f], blanco: ['Zinc esmaltado blanco', 'zinccolor', 0xe8e8e3], aislante: ['Lámina con aislante, blanca', 'panel', 0xf0f0ec],
};
const ATRAS_MAX = 2.85; // con más, el agua casi no corre hacia atrás
export const TECHO_HOY = { lamina: 'hoy', carriolas: false, atras: ALTO_ATRAS };

export const VUELO_TECHO = 0.40, ALERO = 0.65, CAIDA_PORTAL = 0.20 / (-PORTAL.ya - 0.23); // medido: sale 0.40 a los lados y 0.65 al frente; caída de las vigas, de 0.70 a 0.50
export const PISO_TERRAZA = -0.15, ALTO_TERRAZA = PISO_TERRAZA + 2.02; // escalón de 0.15 bajando de la casa
const FIN_TERRAZA = TERRAZA.yb + 0.15, CAIDA_FRENTE = (ALTO_CUMBRERA - ALTO_PARED) / CUMBRERA, CAIDA_TERRAZA = (ALTO_ATRAS - ALTO_TERRAZA) / (FIN_TERRAZA - FONDO_CASA);
export const enCasa = (x, y) => 0.08 + (y < 0 ? ALTO_PARED + CAIDA_PORTAL * y : y < CUMBRERA ? ALTO_PARED + CAIDA_FRENTE * y : ALTO_CUMBRERA - caida() * (y - CUMBRERA));
const enTerraza = (x, y) => ALTO_ATRAS - CAIDA_TERRAZA * (y - FONDO_CASA), ESCALON_X = LARGO - ATRAS_RECTO; // hasta ahí la pared de atrás sale 0.20
const x0 = -VUELO_TECHO, x1 = LARGO + VUELO_TECHO;
// Tramos del techo: rectángulo en la planta, alto y caída
export const TRAMOS = [
  { r: [x0, PORTAL.ya - ALERO, x1, 0], alto: enCasa, baja: () => CAIDA_PORTAL }, { r: [x0, 0, x1, CUMBRERA], alto: enCasa, baja: () => CAIDA_FRENTE },
  { r: [x0, CUMBRERA, x1, FONDO_CASA - METIDO + 0.25], alto: enCasa, baja: caida, atras: true },
  { r: [TERRAZA.xa - 0.15, FONDO_CASA - METIDO, ESCALON_X, FIN_TERRAZA], alto: enTerraza, baja: () => CAIDA_TERRAZA }, { r: [ESCALON_X, FONDO_CASA, TERRAZA.xb + 0.15, FIN_TERRAZA], alto: enTerraza, baja: () => CAIDA_TERRAZA },
];

export const problemaTecho = t => !(t.atras > ALTO_ATRAS - 0.001 && t.atras < ATRAS_MAX + 0.001) ? `El alto de atrás debe estar entre ${ALTO_ATRAS.toFixed(2)} y ${ATRAS_MAX.toFixed(2)} m.` : null;
// Igual a la casa de hoy se guarda como null
export const normalTecho = t => t.lamina === 'hoy' && !t.carriolas && t.atras === ALTO_ATRAS ? null : t;
export const pendienteAtras = t => (ALTO_CUMBRERA - t.atras) / (FONDO_CASA - CUMBRERA);
export function avisosTecho(t) {
  if (!normalTecho(t)) return [];
  const avisos = [], p = pendienteAtras(t);
  if (t.atras > ALTO_ATRAS) avisos.push('Antes de levantar, que un ingeniero revise las paredes y cómo se amarra el techo.');
  if (p < 0.1) avisos.push(`Atrás queda con ${(p * 100).toFixed(1)} % de caída: confirma con quien te venda la lámina que sirve con tan poca.`);
  if (t.lamina === 'hoy') avisos.push('El zinc de hoy se quita y se vuelve a poner: por los huecos viejos de los tornillos pueden salir goteras.');
  avisos.push('La casa queda destapada unos días: mejor en verano.');
  return avisos;
}

// Suma el techo a las cantidades d (de plan.js), ya con el alto nuevo puesto (conTecho). Lo que tapa una ampliación más alta no se cuenta
export function sumarTecho(d, techo, anexos, separacion) {
  Object.assign(d, { zinccolor: 0, panel: 0, destechar: 0, cumbrera: 0, cielo: 0 });
  const t = techo ?? TECHO_HOY, nuevo = LAMINAS[t.lamina][1], sube = altoAtras() - ALTO_ATRAS;
  if (nuevo && nuevo !== 'zinc') { d[nuevo] = d.zinc; d.zinc = 0; } // las ampliaciones llevan la misma lámina
  d.techar = d.zinc + d.zinccolor + d.panel;
  if (!techo) return d;
  for (const q of TRAMOS) {
    if (!nuevo && !t.carriolas && !q.atras) continue; // si solo se levanta, lo demás no se toca
    const planta = areaDe(sobrante(q.r, q.alto, anexos)), area = planta * Math.hypot(1, q.baja()), largo = q.r[3] - q.r[1];
    d.techar += area; d.destechar += area;
    if (nuevo) d[nuevo] += area;
    if (t.carriolas) d.carriola += planta / largo * (Math.ceil(largo / separacion - 1e-6) + 1);
  }
  if (nuevo) d.cumbrera += x1 - x0;
  if (sube > 0) {
    d.nueva.bloque6 += sube * (FONDO_CASA - CUMBRERA) + (LARGO - 2 * METIDO) * sube; // las dos cuñas de los lados, la pared de atrás, su escalón y el pedazo que sale
    d.cielo += LARGO * (FONDO_CASA - QUIEBRE_HOY);
    d.canal += TERRAZA.xb; // la terraza se queda a su alto y topa con la pared
  }
  return d;
}

// Lee un techo guardado o recibido: null si es el de hoy, undefined si no tiene la forma esperada
export function leerTecho(c) {
  if (c === undefined || c === null) return null;
  if (typeof c !== 'object' || typeof c.lamina !== 'string' || !Object.hasOwn(LAMINAS, c.lamina) || typeof c.atras !== 'number' || !Number.isFinite(c.atras) || problemaTecho(c)) return undefined;
  return normalTecho({ lamina: c.lamina, carriolas: c.carriolas === true, atras: r2(c.atras) });
}
