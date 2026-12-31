// Medidas de la casa y cuentas básicas que usan plan.js y ampliar.js. Metros.
// x: desde la esquina izquierda del frente; y: desde la pared del frente hacia atrás
export const LARGO = 9.56, FONDO_CASA = 4.80 + 3.80 + 4.30, ALTO_PARED = 2.80, ALTO_CUMBRERA = 3.30, ALTO_ATRAS = 2.20; // medido
export const CUMBRERA = 3.80; // estimado: distancia de la esquina del frente al punto más alto
export const ATRAS_RECTO = 6.15, METIDO = -0.20; // atrás, a la izquierda, la casa sale 0.20 (ver frente.js)
export const GRUESO = 0.15, ALTO_INT = 2.40; // cielo raso aproximado; grosor de tabique supuesto
export const GRUESO_HOY = 0.12;
export const CAIDA_ATRAS = (ALTO_CUMBRERA - ALTO_ATRAS) / (FONDO_CASA - CUMBRERA);
// Atrás el techo baja de 2.40: ahí el cielo raso y las paredes lo siguen (supuesto) para no atravesarlo
export const bajo = y => Math.min(ALTO_INT, ALTO_ATRAS + CAIDA_ATRAS * (FONDO_CASA - y) - 0.08);
export const QUIEBRE = FONDO_CASA - (ALTO_INT - ALTO_ATRAS + 0.08) / CAIDA_ATRAS;
export const fondoEn = x => x <= LARGO - ATRAS_RECTO ? FONDO_CASA - METIDO : FONDO_CASA;

export const TIPOS = { bloque4: ['Bloque de 4" repellado', 0.13], bloque6: ['Bloque de 6" repellado', 0.18], gypsum: ['Gypsum', 0.12] };
export const MAX = { propuestas: 50, paredes: 100, anexos: 20, huecos: 20 }; // lo usan la pantalla y el lector: si no coinciden, se descarta lo guardado
export const r2 = n => Math.round(n * 100) / 100;
// Una pared va a lo ancho (en x) o hacia atrás (en y): c es su posición fija; de l0 a l1, su largo
export const enX = w => w.ya === w.yb;
export const eje = w => enX(w) ? { c: w.ya, l0: w.xa, l1: w.xb } : { c: w.xa, l0: w.ya, l1: w.yb };
