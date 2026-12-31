// Comprueba el cálculo de paredes y materiales: npm test
import assert from 'node:assert';
import { HOY, arrastrar, pedazosFuera, copiar, correr, problema, diferencia, presupuesto, leer, comoCSV, comoTexto, textoTotal, bajo, r2, conTecho, altoAtras } from './plan.js';
import { TECHO_HOY, TRAMOS, avisosTecho } from './techo.js';
import { MUEBLES, MUEBLES_HOY, ESPACIOS, PISOS, PINTURAS, MESETAS, repartir, espacioEn, medirEspacio, huella, avisosMueble, arrastrarMueble, normalMuebles, normalAcabados } from './interior.js';
import { sobrante, cubiertaDe, problemaAnexos, tramos, pasos, huecosDe, avisosAnexo, arrastrarAnexo } from './ampliar.js';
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

// Ampliaciones: cuarto de 4.00 x 3.50 pegado atrás, a la derecha de la terraza
const P = (lado, a, b) => ({ lado, a, b, abajo: 0, arriba: 2.1, puerta: true }), V = (lado, a, b) => ({ lado, a, b, abajo: 1, arriba: 2, puerta: false });
const cuarto = { id: 'a1', nombre: 'Cuarto', cerrada: true, tipo: 'bloque6', xa: 5.56, ya: 12.9, xb: 9.56, yb: 16.4, alto: 2.5, cae: 'atras', huecos: [P('frente', 1, 1.9), V('atras', 1.5, 2.5)] };
const z = o => ({ ...cuarto, ...o }), sola = o => problemaAnexos([z(o)], HOY);
assert.equal(sola({}), null);
assert.deepEqual(tramos([cuarto], 0).map(t => [t.lado, !!t.contra]), [['frente', true], ['atras', false], ['izq', false], ['der', false]]);
assert.deepEqual(pasos([cuarto]).map(h => [h.lado, h.a, h.b]), [['atras', 6.56, 7.46]]);
for (const [o, dice] of [[{ ya: 12 }, 'casa'], [{ xa: 3.45 }, 'terraza'], [{ xb: 30, xa: 20 }, 'terreno'], [{ xb: 15.5, xa: 11.5 }, 'terreno'], [{ xa: 9 }, 'lado'], [{ alto: 2 }, 'alto'], [{ huecos: [V('frente', 1, 2)] }, 'solo puede ir una puerta'],
  [{ huecos: [P('der', 3, 3.9)] }, 'fuera'], [{ huecos: [P('atras', 1, 1.9), V('atras', 1.5, 2.5)] }, 'enciman'], [{ cerrada: false }, 'abierta'], [{ xa: 9.56, xb: 12.5, ya: 2, yb: 5, cae: 'der', huecos: [P('izq', 1, 1.9)] }, 'pared de adentro']])
  assert(sola(o)?.includes(dice), `${JSON.stringify(o)}: ${sola(o)}`);
assert(problemaAnexos([cuarto], HOY, [[6, 12.8, 7, 12.8, false]]).includes('ventana de hoy'));
// Cantidades a mano: tres paredes nuevas, más lo que sube sobre la pared de la casa (2.20), menos la ventana
d = presupuesto(HOY, {}, undefined, [cuarto]).d;
const h1 = 2.5 + 0.12 * 3.5;
casi(d.nueva.bloque6, 4 * 2.5 + 2 * 3.5 * (2.5 + h1) / 2 + 4 * (h1 - 2.2) - 1, 'paredes de la ampliación');
casi(d.caraVieja, 4 * 2.2 - 0.9 * 2.1, 'cara de la casa que queda adentro'); casi(d.zinc, 4.8 * 3.9 * Math.hypot(1, 0.12), 'zinc'); casi(d.carriola, 4.8 * 5, 'carriolas'); casi(d.canal, 4, 'canal'); casi(d.alero, 4, 'alero');
casi(d.tumbada, 0.9 * 2.1, 'paso hacia la casa'); casi(d.acabado, 14 - 0.18 * 11, 'piso por dentro'); assert(d.puertas === 1 && d.ventanas === 1 && d.dinteles === 2 && d.nueva.bloque4 === 0);
assert(presupuesto(HOY).renglones.length === 0 && presupuesto(HOY, {}, undefined, [z({ cerrada: false, huecos: [] })]).d.nueva.bloque6 === 0);
// Un baño pegado al cuarto usa su pared, y la puerta entre los dos se abre en ella
const bano = z({ id: 'a2', ya: 16.4, yb: 18.4, huecos: [P('frente', 2.8, 3.6)] }), dos = [cuarto, bano];
assert.equal(problemaAnexos(dos, HOY), null);
assert.equal(huecosDe(dos, 0, 'atras').length, 2); assert.equal(huecosDe(dos, 1, 'frente').length, 0);
assert(problemaAnexos([cuarto, { ...bano, huecos: [P('frente', 1.8, 2.6)] }], HOY).includes('enciman'));
assert(!avisosAnexo(dos, 1).includes('No tiene puerta.') && avisosAnexo([z({ huecos: [] })], 0).includes('No tiene puerta.') && avisosAnexo([cuarto], 0).some(t => t.includes('ingeniero')));
// Arrastrar: se pega a la casa; el borde se estira; vuelve al mismo sitio
assert.equal(arrastrarAnexo([z({ ya: 13.5, yb: 17 })], 'a1', 'todo', 0, -0.4)[0].ya, 12.9);
assert.equal(arrastrarAnexo([cuarto], 'a1', 'yb', 0, 0.52)[0].yb, 16.9);
assert.deepEqual(arrastrarAnexo(arrastrarAnexo([cuarto], 'a1', 1, 0.5, 0), 'a1', 1, -0.5, 0), [cuarto]);
assert.deepEqual(arrastrarAnexo([cuarto], 'a1', 'xa', 1.9, 0)[0].huecos.map(h => [h.a, h.b]), [[1, 1.9], [1.01, 2.01]]); // se corren al achicar
// Contacto parcial: baño detrás de la mitad del cuarto. El alero sigue en la mitad libre y hay canal entre los dos
const medio = [z({ huecos: [P('frente', 1, 1.9), V('atras', 0.5, 1.5)] }), { ...bano, xa: 7.56, huecos: [P('frente', 0.9, 1.7)] }];
assert.equal(problemaAnexos(medio, HOY), null);
assert(cubiertaDe(medio, 0).some(q => q[1] === 16.4 && r2(q[0]) === 5.16 && q[2] === 7.56));
casi(presupuesto(HOY, {}, undefined, medio).d.canal, 6, 'canal con la casa y entre ampliaciones');
assert(problemaAnexos([z({ huecos: [P('atras', 1.5, 2.4)] }), { ...medio[1], huecos: [] }], HOY).includes('partida'));
assert(!avisosAnexo([z({ huecos: [P('atras', 2.5, 3.4)] }), { ...medio[1], huecos: [] }], 1).includes('No tiene puerta.'));
// Una terraza abierta con puerta a la casa no quita repello al cuarto
const lateral = z({ id: 'a3', cerrada: false, xa: 9.56, xb: 12, ya: 2, yb: 6, cae: 'der', huecos: [P('izq', 2, 2.9)] });
casi(presupuesto(HOY, {}, undefined, [cuarto, lateral]).d.caraVieja, 6.91, 'repello por dentro');
assert(avisosAnexo([z({ xa: 9.56, xb: 12, ya: 0, yb: 3, cae: 'der', huecos: [] })], 0, [[9.5, 1.35, 9.5, 2.35, false]]).filter(t => /ventana|medidor/.test(t)).length === 2);
// El techo de hoy se recorta bajo una ampliación más alta; bajo una más baja, no
assert.equal(sobrante([0, 10, 9.56, 13.35], () => 2.2, [cuarto]).some(q => q[2] > 6 && q[3] > 13), false);
assert.deepEqual(sobrante([0, 10, 9.56, 13.35], () => 3.5, [cuarto]).reduce((s, q) => s + (q[2] - q[0]) * (q[3] - q[1]), 0).toFixed(3), (9.56 * 3.35).toFixed(3));
// Todo renglón con precio lo conserva al guardar
const todos = presupuesto([...HOY.filter(w => w.id !== 'h6'), pared({ xa: 0.5, ya: 3, xb: 2.5, yb: 3, tipo: 'gypsum' }), pared({ id: 'n2', xa: 4, ya: 3, xb: 6, yb: 3, huecos: [{ a: 4.5, b: 5.4, abajo: 0, arriba: 2.1, puerta: true }] })], {}, undefined, [cuarto]).renglones;
assert.equal(Object.keys(leer({ ...copiar(bueno), precios: Object.fromEntries(todos.map(q => [q.id, 1])) }).precios).length, todos.length);
// Guardar y leer; lo de antes sin ampliaciones sigue sirviendo, y la basura se descarta
const conAnexo = a => leer({ ...copiar(bueno), propuestas: [{ id: 'a', paredes: copiar(HOY), anexos: a }] });
const alta = z({ xb: 9.5, yb: 27.9, alto: 4, cae: 'frente', huecos: [{ ...V('atras', 1, 2), abajo: 4.5, arriba: 5.4 }] });
assert.equal(problemaAnexos([alta], HOY), null); assert.equal(conAnexo([alta]).descartadas, 0);
assert.deepEqual(conAnexo(dos).propuestas[0].anexos, dos); assert.deepEqual(leido.propuestas[0].anexos, []);
for (const o of [{ id: 'x' }, { cae: 'toString' }, { alto: NaN }, { huecos: [null] }, { huecos: [{ ...P('frente', 1, 1.9), lado: 3 }] }, { xa: 0 }, { ya: '1' }]) assert.equal(conAnexo([z(o)]).descartadas, 1);
assert.equal(conAnexo({}).descartadas, 1);
// Techo. Solo zinc nuevo: todo el techo, sin tocar paredes
const T = o => ({ ...TECHO_HOY, ...o }), pt = (t, zs = [], ws = HOY) => presupuesto(ws, {}, undefined, zs, t);
d = pt(T({ lamina: 'zinc' })).d;
const plano = 10.36 * (3.05 * Math.hypot(1, 0.2 / 2.17) + 3.8 * Math.hypot(1, 0.5 / 3.8) + 9.55 * Math.hypot(1, 1.1 / 9.1)) + (6.3 * 4.75 - 5.95 * 0.2) * Math.hypot(1, 0.33 / 4.75); // la terraza empieza 0.20 más atrás donde la pared sale
casi(d.zinc, plano, 'zinc de todo el techo'); casi(d.destechar, plano, 'techo que se quita'); casi(d.cumbrera, 10.36, 'cumbrera');
assert(d.nueva.bloque6 === 0 && d.nueva.bloque4 === 0 && d.carriola === 0 && d.cielo === 0);
assert(pt(T({ lamina: 'rojo' })).d.zinc === 0 && pt(T({ lamina: 'aislante' })).d.panel > 0);
// Solo levantar atrás a 2.60: se reusa el zinc, suben las paredes de afuera y las de adentro, y el cielo raso queda parejo
d = pt(T({ atras: 2.6 })).d;
casi(d.nueva.bloque6, 0.4 * 9.1 + 0.4 * (9.56 + 0.4), 'paredes de afuera que suben'); assert(d.zinc === 0 && d.nueva.bloque4 > 0 && d.nueva.bloque4 < 1 && d.tumbada === 0);
casi(d.techar, 10.36 * 9.55 * Math.hypot(1, 0.7 / 9.1), 'solo la caída de atrás'); assert(altoAtras() === 2.2, 'el alto se devuelve');
assert(conTecho(T({ atras: 2.6 }), () => bajo(12.9)) === 2.4 && bajo(12.9) < 2.2);
casi(d.canal, 3.61, 'canal con la terraza'); casi(d.cielo, 9.56 * 0.28 / (1.1 / 9.1), 'cielo raso de atrás');
casi(pt(T({ carriolas: true })).d.carriola, 10.36 * (4 + 5 + 9) + 6.3 * 5, 'carriolas');
// Con un cuarto pegado: sube menos pared sobre la casa, y la cara vieja no se repella dos veces
casi(pt(T({ atras: 2.6 }), [cuarto]).d.nueva.bloque6 - d.nueva.bloque6, pt(null, [cuarto]).d.nueva.bloque6 - 4 * 0.4, 'sube menos sobre la casa');
casi(pt(T({ atras: 2.6 }), [cuarto]).d.caraVieja, 6.91, 'cara vieja con el techo levantado');
// Las ampliaciones llevan la misma lámina
assert(pt(T({ lamina: 'rojo' }), [cuarto]).d.zinccolor > pt(T({ lamina: 'rojo' })).d.zinccolor - 5 && pt(T({ lamina: 'rojo' }), [cuarto]).d.zinc === 0);
assert.deepEqual([avisosTecho(TECHO_HOY).length, avisosTecho(T({ atras: 2.6 })).length], [0, 4]);
assert.equal(TRAMOS[2].alto(0, 12.9).toFixed(2), '2.28');
const conT = t => leer({ ...copiar(bueno), propuestas: [{ id: 'a', paredes: copiar(HOY), techo: t }] });
assert.deepEqual(conT(T({ lamina: 'rojo', atras: 2.6 })).propuestas[0].techo, T({ lamina: 'rojo', atras: 2.6 }));
assert(conT(undefined).propuestas[0].techo === null && conT(TECHO_HOY).propuestas[0].techo === null);
// Una puerta que solo cabe con el techo levantado no hace perder la propuesta al abrirla
const altaP = [...copiar(HOY), pared({ xa: 4, ya: 12.4, xb: 6, yb: 12.4, huecos: [{ a: 4.5, b: 5.4, abajo: 0, arriba: 2.3, puerta: true }] })], conPuerta = t => leer({ ...copiar(bueno), propuestas: [{ id: 'a', paredes: altaP, techo: t }] }).descartadas;
assert.deepEqual([conPuerta(T({ atras: 2.6 })), conPuerta(null)], [0, 1]);
for (const o of [{ lamina: 'toString' }, { lamina: 3 }, { atras: 5 }, { atras: NaN }, { atras: '2.5' }]) assert.equal(conT(T(o)).descartadas, 1);
assert.equal(conT(7).descartadas, 1);
const conTodo = pt(T({ lamina: 'aislante', carriolas: true, atras: 2.6 })).renglones.concat(pt(T({ lamina: 'rojo' })).renglones);
assert(conTodo.every(q => q.id in leer({ ...copiar(bueno), precios: { [q.id]: 1 } }).precios));
// Interior. Piso de cada espacio: de cara a cara de sus paredes
const E = id => ESPACIOS.findIndex(e => e.id === id), rep = repartir(HOY), pi = (muebles, acabados, ws = HOY, zs = [], t = null) => presupuesto(ws, {}, undefined, zs, t, muebles, acabados);
casi(medirEspacio(rep, HOY, E('cuarto1')).piso, (9.41 - 6.47) * (3.41 - 0.15), 'piso del cuarto 1');
casi(medirEspacio(rep, HOY, E('sala')).piso, (6.35 - 3.61) * (6.89 - 0.15), 'piso de la sala');
casi(medirEspacio(rep, HOY, E('cuarto1')).pintar, 2 * (2.94 + 3.26) * 2.4 - 0.95 * 2.1, 'paredes del cuarto 1');
const banoD = medirEspacio(rep, HOY, E('banoderecha'), 1.8), contornoD = 2 * (2.94 + 1.62);
casi(banoD.azulejo, contornoD * 1.8 - 0.67 * 1.8, 'azulejo'); casi(banoD.pintar, contornoD * 0.6 - 0.67 * 0.2, 'pintura sobre el azulejo');
assert(ESPACIOS.every((_, e) => medirEspacio(rep, HOY, e).piso > 1.5));
// Al correr una pared, el espacio la sigue; al tumbarla, cada uno conserva lo suyo; una pared nueva no se pinta dos veces
const corr = correr(HOY, 'h7', 7.00), rc = repartir(corr);
casi(medirEspacio(rc, corr, E('cuarto2')).piso, 2.94 * 3.41, 'cuarto 2 más grande'); assert.equal(espacioEn(rc, 8, 6.9), E('cuarto2'));
casi(medirEspacio(rc, corr, E('cuarto2')).pintar, (2.94 + 2 * 3.41) * 2.4 - 0.95 * 2.1, 'sin la pared nueva');
const sin6 = HOY.filter(w => w.id !== 'h6'); assert.equal(espacioEn(repartir(sin6), 8, 3), E('cuarto1')); assert.equal(espacioEn(repartir(sin6), 8, 5), E('cuarto2'));
// Corrida apenas, pisando la vieja: es toda nueva y no se pinta otra vez como de hoy
const apenas = correr(HOY, 'h7', 6.85); casi(medirEspacio(repartir(apenas), apenas, E('cuarto2')).pintar, (2.94 + 2 * 3.255) * 2.4 - 0.95 * 2.1, 'corrida 5 cm');
// Corrida más de un metro: la franja es de la sala, no del cuarto que perdió terreno
const ancha = correr(HOY, 'h5', 7.61), ra = repartir(ancha); assert.equal(espacioEn(ra, 7, 2), E('sala')); assert.equal(espacioEn(ra, 8, 2), E('cuarto1'));
// El azulejo sobre una pared nueva no se pinta
const parte = [...copiar(HOY), { id: 'n1', xa: 7.9, ya: 0.15, xb: 7.9, yb: 3.41, tipo: 'bloque4', huecos: [] }];
const sinAz = pi(null, null, parte).d, conAz = pi(null, { cuarto1: { azulejo: 2.4 } }, parte); casi(conAz.d.azulejoNuevo, 2 * 3.26 * 2.4, 'azulejo en pared nueva');
assert(conAz.d.azulejo > conAz.d.azulejoNuevo && sinAz.azulejoNuevo === 0 && !conAz.renglones.some(q => q.id === 'mo-pintura'));
// Acabados: cantidades y renglones
d = pi(null, { cuarto1: { piso: 'claro', quitar: true, pared: 'blanco' }, banoderecha: { azulejo: 1.8 }, sala: { piso: 'madera' } });
const de = id => d.renglones.find(q => q.id === id)?.cantidad;
casi(d.d.porcelanato, 2.94 * 3.26, 'porcelanato'); casi(d.d.vinil, 2.74 * 6.74, 'vinil'); casi(d.d.pisoViejo, 2.94 * 3.26, 'piso que se quita'); casi(d.d.repintar, 2 * 6.2 * 2.4 - 1.995, 'pintura');
assert(de('pegamento') === Math.ceil((2.94 * 3.26 + d.d.azulejo) / 4 * 1.1) && de('piso-viejo') === 9.58 && de('mo-vinil') > 18 && de('baldosa') === undefined);
casi(de('escombro'), 2.94 * 3.26 * 0.03 * 1.3, 'escombro');
d = pi(null, { anexos: { piso: 'gris' } }, HOY, [cuarto]).d; assert(d.baldosa === 0); casi(d.porcelanato, 14 - 0.18 * 11, 'piso de la ampliación');
// Muebles: los de hoy no cuestan; mudar un inodoro es plomería; una meseta mudada se hace otra vez
assert.equal(pi(copiar(MUEBLES_HOY), {}).renglones.length, 0); assert.equal(normalMuebles(copiar(MUEBLES_HOY)), null);
const conM = f => { const l = copiar(MUEBLES_HOY); return f(l) ?? l; }, mueble = (l, id) => l.find(m => m.id === id);
assert.deepEqual(pi(conM(l => { mueble(l, 'm19').x += 0.3; mueble(l, 'm9').x -= 0.5; }), null).renglones.map(q => [q.id, q.cantidad]), [['mo-agua', 1]]);
assert.deepEqual(pi(conM(l => { mueble(l, 'm2').x += 0.3; }), null).renglones.map(q => [q.id, q.cantidad]), [['mesetabase', 1.55], ['quitar-meseta', 1.55]]);
assert.deepEqual(pi(conM(l => [...l.filter(m => m.id !== 'm20'), { id: 'm27', tipo: 'sofa', x: 5, y: 3, w: 1.8, d: 0.8, giro: 0 }]), null).renglones.map(q => [q.id, q.cantidad]), [['mu-sofa', 1], ['quitar-aparato', 1]]);
casi(pi(null, { meseta: 'granito' }).renglones[0].cantidad, 3.75 * 0.6 + 1.55 * 0.6, 'granito');
// Avisos: los de hoy no quedan en una pared ni se enciman, y cada caso avisa
const av = (o, l = MUEBLES_HOY) => avisosMueble({ ...l[8], ...o }, l, HOY, [], [[5.41, 0.07, 6.41, 0.07, true]]).join(' ');
for (const m of MUEBLES_HOY) assert(!avisosMueble(m, MUEBLES_HOY, HOY).some(t => /pared|encima|meseta/.test(t)), m.id + avisosMueble(m, MUEBLES_HOY, HOY));
assert(av({ x: 6.3 }).includes('pared') && av({ x: 5.9, y: 1 }).includes('puerta') && av({ x: 4.8, y: 5.8 }).includes('encima') && av({ x: -5, y: 5 }) === '');
assert(avisosMueble({ ...MUEBLES_HOY[2], x: 5 }, MUEBLES_HOY, HOY).join().includes('meseta'));
// Arrastrar: se pega a la pared y vuelve a su sitio
const corrido = arrastrarMueble(MUEBLES_HOY, 'm9', -1.0, 0, HOY); casi(huella(mueble(corrido, 'm9'))[0], 4.60, 'de 5 en 5');
assert.deepEqual(arrastrarMueble(corrido, 'm9', 0.97, 0.02, HOY), MUEBLES_HOY); casi(huella(mueble(arrastrarMueble(MUEBLES_HOY, 'm9', -1.95, 0, HOY), 'm9'))[0], 3.61, 'pegado a la pared');
// Guardar y leer
const conI = o => leer({ ...copiar(bueno), propuestas: [{ id: 'a', paredes: copiar(HOY), ...o }] }), acab = { sala: { piso: 'gris', quitar: true, pared: 'celeste' }, cocina: { azulejo: 1.5 }, anexos: { piso: 'claro' }, meseta: 'cuarzo' };
assert.deepEqual(conI({ acabados: acab }).propuestas[0].acabados, acab); assert.deepEqual(conI({ muebles: corrido }).propuestas[0].muebles, corrido);
assert(conI({}).propuestas[0].muebles === null && conI({ muebles: MUEBLES_HOY, acabados: { sala: { piso: 'hoy' } } }).propuestas[0].acabados === null);
assert.deepEqual(conI({ muebles: [] }).propuestas[0].muebles, []);
for (const o of [{ tipo: 'toString' }, { giro: 1.5 }, { giro: '1' }, { w: 0 }, { x: NaN }, { x: 1e9 }, { id: 'x' }, { id: 'm10' }]) assert.equal(conI({ muebles: MUEBLES_HOY.map((m, i) => i ? m : { ...m, ...o }) }).descartadas, 1, JSON.stringify(o));
for (const a of [3, [], { sala: null }, { sala: { piso: 'constructor' } }, { sala: { azulejo: 9 } }, { sala: { pared: {} } }, { meseta: 'toString' }]) assert.equal(conI({ acabados: a }).descartadas, 1, JSON.stringify(a));
const tipos = Object.keys(MUEBLES).map((tipo, i) => ({ id: 'm' + (50 + i), tipo, x: 5, y: 3, w: 1, d: 1, giro: 0 }));
const conInterior = Object.keys(MESETAS).slice(1).flatMap((meseta, i) => pi(tipos, { meseta, banoderecha: { azulejo: 2 }, ...Object.fromEntries(Object.keys(PISOS).slice(1).map((piso, k) => [ESPACIOS[k].id, { piso, quitar: true }])) }).renglones);
assert(conInterior.every(q => q.id in leer({ ...copiar(bueno), precios: { [q.id]: 1 } }).precios)); assert(conInterior.filter(q => q.id.startsWith('mu-')).length === 4 * (tipos.length - 1));
assert(Object.keys(PINTURAS).length > 3 && normalAcabados({ meseta: 'hoy', sala: { piso: 'hoy', quitar: true, azulejo: 0 } }) === null);
// Un archivo al máximo no congela el teléfono
const llena = Array.from({ length: 20 }, (_, i) => ({ ...cuarto, id: 'a' + (i + 1), xa: 0, xb: 9, ya: 18 + i * 1.2, yb: 19.2 + i * 1.2, huecos: Array.from({ length: 20 }, (_, k) => V(i % 2 ? 'frente' : 'atras', r2(0.12 + k * 0.44), r2(0.52 + k * 0.44))) }));
const t0 = performance.now(); problemaAnexos(llena, HOY); assert(performance.now() - t0 < 400, 'lento: ' + (performance.now() - t0));
console.log('plan bien');
