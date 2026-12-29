// Comprueba mover ventanas sin dibujar: npm test
import assert from 'node:assert';
const nada = new Proxy(() => nada, { get: () => nada, set: () => true, apply: () => nada });
globalThis.document = { createElement: () => ({ getContext: () => nada }) }; // las texturas se dibujan en un canvas
const { paredes, cabe, levantar } = await import('./frente.js');
const todas = paredes.flatMap(p => p.ventanas.map(v => [p, v]));
assert.equal(todas.length, 11);
for (const [p, v] of todas) {
  assert(cabe(p, v), v.nombre + ' no cabe donde está hoy');
  assert(!cabe(p, { ...v, x: -0.5 }) && !cabe(p, { ...v, y: 2.35 - v.h }) && !cabe(p, { ...v, y: -0.5 }), v.nombre + ' se sale');
}
const [p, v] = todas[0], [, otra] = todas[1];
assert(!cabe(p, { ...v, x: otra.x }), 'se encima con otra ventana');
otra.quitada = true;
assert(cabe(p, { ...v, x: otra.x }), 'el sitio de una quitada queda libre');
const antes = p.nodo.children.length; levantar(p);
assert(p.nodo.children.length < antes);
otra.quitada = false; levantar(p);
assert.equal(p.nodo.children.length, antes);
console.log('bien');
