// Comprueba el cálculo de paredes y materiales: npm test
import assert from 'node:assert';
import { HOY, arrastrar, pedazosFuera, copiar, correr, problema, diferencia, presupuesto, leer, comoCSV, comoTexto, textoTotal, bajo } from './plan.js';
const casi = (a, b, m) => assert(Math.abs(a - b) < 0.005, `${m}: ${a}, se esperaba ${b}`);
const con = f => { const l = copiar(HOY); f(l); return l; };
const pared = (o) => ({ id: 'n1', nombre: 'Nueva', huecos: [], ...o });

assert.equal(problema(HOY), null);
let d = diferencia(HOY);
assert(d.tumbada === 0 && d.nueva.bloque4 === 0 && d.puertas === 0, 'la casa de hoy no cuesta nada');
assert.equal(presupuesto(HOY).renglones.length, 0);

// Pared nueva de 2.00 x 2.40 = 4.80 m²
const nueva = [...copiar(HOY), pared({ xa: 0.5, ya: 3, xb: 2.5, yb: 3 })];
casi(diferencia(nueva).nueva.bloque4, 4.80, 'pared nueva');
const c = Object.fromEntries(presupuesto(nueva).renglones.map(q => [q.id, q.cantidad]));
assert.equal(c.bloque4, 66);          // 4.8 x 12.5 x 1.10
assert.equal(c.cemento, 2);           // (4.8 x 0.0135 + 9.6 x 0.015) x 364 / 42.5 x 1.10 = 1.97
assert.equal(c.arena, 0.3);           // 0.2088 x 1.16 x 1.10 = 0.27
assert.equal(c.pintura, 1);
assert.equal(c['mo-repello'], 9.6);
assert.equal(c.demoler, undefined);

// Tumbar cuarto 1 | cuarto 2: de la línea 6.41 a la cara de adentro (9.41) x 2.40
d = diferencia(HOY.filter(w => w.id !== 'h6'));
casi(d.tumbada, 3.00 * 2.40, 'pared tumbada'); casi(d.volumen, 7.2 * 0.12, 'volumen'); casi(d.parche, 0.36, 'parche');
// Puerta nueva en una pared de hoy: solo se tumba el hueco
d = diferencia(con(l => l[5].huecos.push({ a: 7, b: 7.9, abajo: 0, arriba: 2.1, puerta: true })));
casi(d.tumbada, 0.9 * 2.1, 'hueco'); assert(d.puertas === 1 && d.dinteles === 1 && d.nueva.bloque4 === 0);
// Cerrar una puerta: solo se llena el hueco
d = diferencia(con(l => { l[1].huecos = []; }));
casi(d.nueva.bloque4, 0.75 * 2.1, 'hueco cerrado'); assert(d.puertasQuitadas === 1 && d.tumbada === 0);
// Alargar una pared cuenta solo el pedazo nuevo
d = diferencia(con(l => { l[7].xa = 5.41; }));
casi(d.nueva.bloque4, 2.40, 'pedazo nuevo'); assert.equal(d.tumbada, 0);
// Atrás el cielo raso baja: la pared se mide con su alto real
d = diferencia([...copiar(HOY), pared({ xa: 5, ya: 12, xb: 6, yb: 12 })]);
casi(d.nueva.bloque4, bajo(12), 'alto atrás'); assert(bajo(12) < 2.40);

// Correr la pared arrastra las que topan con ella
const corrida = correr(HOY, 'h6', 4.00);
assert.equal(corrida.find(w => w.id === 'h6').ya, 4.00);
const movida = correr(HOY, 'h1', 3.80);
assert.equal(movida.find(w => w.id === 'h2').xb, 3.80); assert.equal(movida.find(w => w.id === 'h4').xa, 3.80);
assert.equal(problema(movida), null);
assert(problema(correr(HOY, 'h1', 4.20)), 'el arco queda fuera de la pared');
assert(problema(correr(HOY, 'h6', 20)) && problema([pared({ xa: 1, ya: 3, xb: 1.1, yb: 3 })]));
assert(problema(con(l => l[1].huecos.push({ a: 1.5, b: 2.4, abajo: 0, arriba: 2.1, puerta: true }))), 'puertas encimadas');

assert.deepEqual(pedazosFuera(movida.find(w => w.id === 'h2'), HOY), [[3.55, 3.80]]);
assert.deepEqual(pedazosFuera(HOY[0], movida), [[0, 8.90]]); assert.deepEqual(pedazosFuera(HOY[1], movida), []);

// Arrastrar: va de 5 en 5 cm, vuelve exacto a donde estaba hoy y las puntas se pegan
const lejos = arrastrar(HOY, 'h6', 'c', 0, 0.62);
assert.equal(lejos.find(w => w.id === 'h6').ya, 4.10);
assert.deepEqual(arrastrar(lejos, 'h6', 'c', 0, -0.61), HOY);
assert.deepEqual(arrastrar(arrastrar(HOY, 'h2', 0, 0.4, 0), 'h2', 0, -0.41, 0), HOY);
assert.equal(arrastrar(nueva, 'n1', 'l1', 0.9, 0).at(-1).xb, 3.55);
// Paredes encimadas no; gypsum sobre la línea de una de bloque no lleva dintel
assert(problema([...copiar(HOY), pared({ xa: 7, ya: 3.47, xb: 9, yb: 3.47 })]) && problema([...nueva, pared({ id: 'n2', xa: 1, ya: 3.02, xb: 2, yb: 3.02 })]));
d = diferencia([...copiar(HOY), pared({ xa: 1, ya: 3.47, xb: 3, yb: 3.47, tipo: 'gypsum', huecos: [{ a: 1.5, b: 2.4, abajo: 0, arriba: 2.1, puerta: true }] })]);
assert(d.puertas === 1 && d.dinteles === 0);

// Costo
const p = presupuesto(nueva, { bloque4: 1 });
assert(p.total === 66 && p.faltan === p.renglones.length - 1 && textoTotal(p).startsWith('Incompleto'));
const lleno = presupuesto(nueva, Object.fromEntries(p.renglones.map(q => [q.id, 0.5])));
assert(lleno.faltan === 0 && textoTotal(lleno).startsWith('B/.'));
assert(comoCSV('=1+1', p).includes(`"'=1+1"`) && comoTexto('Uno', p).includes('Bloque de 4": 66 unidades x B/. 1.00 = B/. 66.00'));

// Archivos: ida y vuelta, y basura
const bueno = { formato: 'casa-padres-plan', activa: 'a', propuestas: [{ id: 'a', nombre: 'Uno', paredes: nueva, ventanas: [{ nombre: 'Uno', x: 'a', y: 1 }] }], precios: { bloque4: 1, raro: 3, arena: -2 }, rendimientos: { saco: 0, bloque: 13 } };
const leido = leer(copiar(bueno));
assert.deepEqual(leido.propuestas[0].paredes, copiar(nueva.map(w => ({ ...w, estimada: w.estimada ?? false }))));
assert.deepEqual(leido.propuestas[0].ventanas, []);
assert.deepEqual([leido.precios, leido.rendimientos, leido.activa], [{ bloque4: 1 }, { bloque: 13 }, 'a']);
for (const malo of [null, {}, [], { formato: 'otro', propuestas: [] }]) assert.throws(() => leer(malo));
for (const w of [{ xa: 1e9 }, { huecos: [null] }, { id: '<b>' }, { id: 7 }, { id: undefined }, { yb: 5 }]) {
  const r = leer({ ...copiar(bueno), propuestas: [{ id: 'a', paredes: [{ ...nueva.at(-1), ...w }] }] });
  assert(r.propuestas.length === 0 && r.descartadas === 1);
}
assert.equal(leer({ ...copiar(bueno), propuestas: [{ id: 'a', paredes: [{ ...nueva.at(-1), tipo: { toString: 1 } }] }] }).propuestas[0].paredes[0].tipo, undefined);
console.log('plan bien');
