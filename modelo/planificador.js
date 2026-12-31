// Pantalla para planificar: plano que se edita con el dedo, propuestas guardadas en este equipo y lista de materiales
import { HOY, LARGO, FONDO_CASA, ATRAS_RECTO, METIDO, GRUESO, TIPOS, RENDIMIENTOS, RENDIMIENTO_MIN, r2, copiar, enX, eje, conEje, grueso, pedazosFuera, correr, arrastrar, problema,
  presupuesto, rendimientosBase, textoTotal, comoTexto, comoCSV, leer, AVISO_INGENIERO } from './plan.js';

const CLAVE = 'casa-padres.plan'; // el dominio se comparte con otras apps: el nombre lleva prefijo
const $ = id => document.getElementById(id);
const nuevoId = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const elem = (tipo, props = {}, ...hijos) => { const e = Object.assign(document.createElement(tipo), props); e.append(...hijos); return e; };
const elemSVG = (tipo, atributos, texto) => {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tipo);
  for (const k in atributos) e.setAttribute(k, atributos[k]);
  if (texto !== undefined) e.textContent = texto;
  return e;
};
const cuantas = (n, que) => `${n} ${que}${n === 1 ? '' : 's'}`;
const numero = t => { const s = t.trim().replace(',', '.'); return /^\d+(\.\d+)?$|^\.\d+$/.test(s) ? Number(s) : null; };

// ventanas: { leer(): cambios de hoy, poner(cambios) }; aberturas(): puertas y ventanas de afuera en la planta; aplicar(paredes): las levanta en 3D; ver(): muestra el 3D
export function crearPlanificador({ ventanas, aberturas, aplicar, ver }) {
  const dialogo = $('planificador'), plano = $('pl-plano');
  const vacio = () => ({ formato: 'casa-padres-plan', activa: null, propuestas: [], precios: {}, rendimientos: {} });
  let datos = vacio(), sel = null, pestana = 'plano', borrador = null;
  const historia = [];
  const activa = () => datos.propuestas.find(p => p.id === datos.activa) ?? null;
  const paredes = () => borrador ?? activa()?.paredes ?? HOY;
  const rend = () => ({ ...rendimientosBase(), ...datos.rendimientos });
  const nombreActivo = () => activa()?.nombre ?? 'Casa de hoy';
  const avisar = t => { $('pl-aviso').textContent = t; };

  // Guardado en el equipo
  function cargar() {
    let crudo = null;
    try {
      crudo = localStorage.getItem(CLAVE);
      if (crudo) {
        datos = leer(JSON.parse(crudo));
        if (datos.descartadas) {
          try { localStorage.setItem(CLAVE + '.copia', crudo); } catch { /* sin espacio: las que sí se leen no se pierden */ }
          avisar(`No se pudieron leer ${cuantas(datos.descartadas, 'propuesta')} de las guardadas.`);
        }
      } else datos = vacio();
    } catch {
      datos = vacio();
      try { if (crudo) localStorage.setItem(CLAVE + '.copia', crudo); } catch { /* sin espacio para la copia */ }
      avisar('No se pudo leer lo guardado en este equipo.');
    }
  }
  const recordar = () => { historia.push(JSON.stringify(datos)); if (historia.length > 50) historia.shift(); };
  function guardar() {
    try { localStorage.setItem(CLAVE, JSON.stringify(datos)); return true; } catch { return false; }
  }
  const FALLO = ' Ojo: no se pudo guardar en este equipo. Usa "Pasar a otro equipo" para no perderlo.';
  // Todo cambio pasa por aquí: deja cómo deshacer, guarda y actualiza el plano y el 3D
  function cambiar(hacer, mensaje, actualizar3D = true) {
    recordar();
    hacer();
    const bien = guardar();
    if (actualizar3D) aplicarTodo();
    dibujar();
    avisar(mensaje + (bien ? '' : FALLO));
  }
  function aplicarTodo() { aplicar(paredes()); ventanas.poner(activa()?.ventanas ?? []); }
  const nombreLibre = base => { let n = base, i = 2; while (datos.propuestas.some(p => p.nombre === n)) n = `${base} (${i++})`; return n; };
  const numerada = () => { let i = 1; while (datos.propuestas.some(p => p.nombre === `Propuesta ${i}`)) i++; return `Propuesta ${i}`; };
  function agregarPropuesta(p) {
    const nueva = { id: nuevoId(), nombre: p ? nombreLibre(`Copia de ${p.nombre}`.slice(0, 36)) : numerada(), paredes: copiar(p?.paredes ?? HOY), ventanas: copiar(p?.ventanas ?? []) };
    datos.propuestas.push(nueva); datos.activa = nueva.id;
    return nueva;
  }
  // La casa de hoy no se toca: el primer cambio abre una propuesta
  const editable = () => activa() ?? agregarPropuesta();
  const sinCupo = () => { if (datos.propuestas.length < 50) return false; avisar('Ya hay 50 propuestas. Borra una para seguir.'); return true; };
  function ponerParedes(lista, mensaje) {
    const mal = problema(lista);
    if (mal) { avisar(mal); dibujar(); return false; }
    if (!activa() && sinCupo()) { dibujar(); return false; }
    const nota = avisoVentana(lista);
    const nueva = !activa();
    cambiar(() => { editable().paredes = copiar(lista); }, (nueva ? `Se creó "${numerada()}"; la casa de hoy queda igual. ` : '') + mensaje + nota);
    return true;
  }
  // Una pared que termina en medio de una puerta o ventana de afuera se permite, pero se avisa
  function avisoVentana(lista) {
    const w = lista.find(o => o.id === sel); if (!w) return '';
    const x = enX(w), { c, l0, l1 } = eje(w);
    const choca = aberturas().some(([xa, ya, xb, yb]) => {
      const vertical = Math.abs(xa - xb) < 0.01;
      if (vertical !== x) return false;
      const [a, b, fijo] = vertical ? [Math.min(ya, yb), Math.max(ya, yb), xa] : [Math.min(xa, xb), Math.max(xa, xb), ya];
      return c > a + 0.06 && c < b - 0.06 && (Math.abs(l0 - fijo) < 0.25 || Math.abs(l1 - fijo) < 0.25);
    });
    return choca ? ' Ojo: termina en medio de una ventana o puerta de afuera.' : '';
  }

  // ---- Plano ----
  const textoMedida = n => n.toFixed(2);
  function dibujar() {
    dibujarPlano();
    if (borrador) return;
    const foco = document.activeElement?.id;
    dibujarPanel();
    dibujarMateriales();
    dibujarPropuestas();
    $('pl-propuesta').replaceChildren(new Option('Casa de hoy', ''), ...datos.propuestas.map(p => new Option(p.nombre, p.id)));
    $('pl-propuesta').value = datos.activa ?? '';
    $('pl-total').textContent = textoTotal(actual());
    $('pl-deshacer').disabled = !historia.length;
    if (foco && dialogo.open && document.activeElement?.id !== foco) {
      const mismo = $(foco);
      (mismo && !mismo.disabled && mismo.offsetParent ? mismo : $({ plano: 'pl-pared', materiales: 'pl-csv', propuestas: 'pl-nueva' }[pestana])).focus({ preventScroll: true });
    }
  }
  function dibujarPlano() {
    const g = [], ws = paredes(), xa = LARGO - ATRAS_RECTO, ya = FONDO_CASA - METIDO, e = GRUESO;
    g.push(elemSVG('path', { class: 'afuera', 'fill-rule': 'evenodd',
      d: `M0 0H${LARGO}V${FONDO_CASA}H${xa}V${ya}H0ZM${e} ${e}V${ya - e}H${xa - e}V${FONDO_CASA - e}H${LARGO - e}V${e}Z` }));
    for (const [a, b, c, d, puerta] of aberturas()) g.push(...['contorno', puerta ? 'hueco' : 'vidrio'].map(k => elemSVG('line', { class: k, x1: a, y1: b, x2: c, y2: d })));
    const rect = (w, clase, a, b, grosor) => { const { c } = eje(w), m = grosor / 2;
      return enX(w) ? elemSVG('rect', { class: clase, x: a, y: c - m, width: b - a, height: grosor }) : elemSVG('rect', { class: clase, x: c - m, y: a, width: grosor, height: b - a }); };
    for (const h of HOY) for (const [a, b] of pedazosFuera(h, ws)) g.push(rect(h, 'tumbada', a, b, 0.12));
    for (const w of ws) {
      const { l0, l1 } = eje(w), gr = grueso(w);
      g.push(rect(w, 'pared', l0, l1, gr), ...pedazosFuera(w, HOY).map(([a, b]) => rect(w, 'nueva', a, b, gr)));
      if (w.id === sel) g.push(rect(w, 'elegida', l0, l1, gr));
      for (const h of w.huecos) g.push(rect(w, h.abajo > 0 ? 'hueco alto' : 'hueco', h.a, h.b, gr + 0.02));
    }
    const w = ws.find(o => o.id === sel);
    for (const o of ws) {
      const { c, l0, l1 } = eje(o), m = (l0 + l1) / 2, x = enX(o);
      const t = elemSVG('text', { class: o === w ? 'medida elegida' : 'medida', ...(x ? { x: m, y: c - 0.14 } : { x: c - 0.14, y: m, transform: `rotate(-90 ${c - 0.14} ${m})` }) }, (o.estimada ? '≈' : '') + textoMedida(l1 - l0));
      g.push(t);
    }
    if (w) { const { c, l0, l1 } = eje(w); for (const l of [l0, l1]) g.push(elemSVG('circle', { class: 'punta', r: 0.17, ...(enX(w) ? { cx: l, cy: c } : { cx: c, cy: l }) })); }
    g.push(elemSVG('text', { class: 'lado', x: LARGO / 2, y: -0.2 }, 'Frente (calle)'), elemSVG('text', { class: 'lado', x: LARGO / 2, y: ya + 0.42 }, 'Atrás (terraza)'));
    plano.replaceChildren(...g);
  }

  // Arrastrar en el plano: la pared se corre, las puntas la alargan y las puertas se deslizan
  const punto = e => { const m = plano.getScreenCTM(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y, px: 1 / m.a }; };
  const distancia = (w, p) => { const { c, l0, l1 } = eje(w), [l, t] = enX(w) ? [p.x, p.y] : [p.y, p.x]; return Math.hypot(t - c, Math.max(l0 - l, 0, l - l1)); };
  let gesto = null;
  plano.addEventListener('pointerdown', e => {
    if (gesto || e.button) return;
    const p = punto(e), ws = paredes(), actual = ws.find(w => w.id === sel);
    let que = null;
    if (actual) {
      const { c, l0, l1 } = eje(actual), l = enX(actual) ? p.x : p.y, t = enX(actual) ? p.y : p.x;
      const d0 = Math.hypot(l - l0, t - c), d1 = Math.hypot(l - l1, t - c);
      const h = actual.huecos.findIndex(o => l > o.a && l < o.b);
      if (Math.min(d0, d1) < 24 * p.px) que = d0 < d1 ? 'l0' : 'l1';
      else if (Math.abs(t - c) < 20 * p.px && h >= 0) que = h;
      else if (distancia(actual, p) < 20 * p.px) que = 'c';
    }
    if (que === null) {
      const cercana = ws.toSorted((a, b) => distancia(a, p) - distancia(b, p))[0];
      sel = cercana && distancia(cercana, p) < 26 * p.px ? cercana.id : null;
      dibujar();
      if (sel) { que = 'c'; decir(); }
    }
    if (que === null) return;
    gesto = { id: e.pointerId, que, desde: [e.clientX, e.clientY], base: copiar(paredes()), movio: false };
    plano.setPointerCapture(e.pointerId);
  });
  plano.addEventListener('pointermove', e => {
    if (e.pointerId !== gesto?.id) return;
    // En píxeles desde donde empezó: si el plano cambia de tamaño al elegir la pared, un toque no la mueve
    const { px } = punto(e), dx = (e.clientX - gesto.desde[0]) * px, dy = (e.clientY - gesto.desde[1]) * px;
    const w = gesto.base.find(o => o.id === sel), x = enX(w), [dl, dt] = x ? [dx, dy] : [dy, dx];
    if (!gesto.movio && Math.hypot(dl, dt) < 7 * px) return;
    gesto.movio = true;
    const lista = arrastrar(gesto.base, sel, gesto.que, dl, dt);
    const mal = problema(lista);
    if (mal) { avisar(mal); return; }
    borrador = lista; avisar(''); dibujar();
  });
  const soltar = e => {
    if (e.pointerId !== gesto?.id) return;
    const lista = borrador, seguir = e.type === 'pointerup' && lista && JSON.stringify(lista) !== JSON.stringify(gesto.base);
    gesto = null; borrador = null;
    if (seguir) { if (ponerParedes(lista, 'Pared cambiada.')) return; }
    dibujar();
  };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) plano.addEventListener(ev, soltar);

  // ---- Panel de la pared elegida ----
  function decir() {
    const w = paredes().find(o => o.id === sel); if (!w) return;
    const { l0, l1 } = eje(w);
    avisar(`${w.nombre}: ${textoMedida(l1 - l0)} m de largo${w.estimada ? ', medida estimada' : ''}. Arrástrala para moverla, o usa los puntos para alargarla.`);
  }
  // Error de un campo: se marca y queda unido al mensaje
  const malo = (i, mensaje) => { i.setAttribute('aria-invalid', 'true'); i.setAttribute('aria-describedby', 'pl-aviso'); avisar(mensaje); };
  const poner = (i, valor) => { i.value = valor; i.removeAttribute('aria-invalid'); i.removeAttribute('aria-describedby'); };
  const boton = (id, texto, hacer, etiqueta) => { const b = elem('button', { id, type: 'button', textContent: texto }); if (etiqueta) b.setAttribute('aria-label', etiqueta); b.addEventListener('click', hacer); return b; };
  const elegida = () => paredes().find(o => o.id === sel);
  const conElegida = f => paredes().map(o => o.id === sel ? f(copiar(o)) : o);
  const deHoy = id => HOY.find(h => h.id === id);
  const estadoDe = w => !deHoy(w.id) ? '' : pedazosFuera(w, HOY).length || pedazosFuera(deHoy(w.id), paredes()).length ? ' (cambiada)' : '';
  // Los campos solo se arman de nuevo si cambia la pared o sus puertas; si no, se actualizan en su sitio para no perder el foco ni el teclado
  let armado = '', campos = [];
  function dibujarPanel() {
    const ws = paredes(), lista = $('pl-pared'), fuera = sel?.startsWith('fuera:') ? deHoy(sel.slice(6)) : null;
    if (sel && (fuera ? ws.some(w => w.id === fuera.id) : !elegida())) sel = null;
    lista.replaceChildren(new Option('Toca una pared o elígela aquí', ''), ...ws.map(w => new Option(w.nombre + estadoDe(w), w.id)),
      ...HOY.filter(h => !ws.some(w => w.id === h.id)).map(h => new Option(`${h.nombre} (tumbada)`, 'fuera:' + h.id)));
    lista.value = sel ?? '';
    const w = elegida(), clave = w ? `${sel} ${enX(w)} ${w.huecos.map(h => h.puerta ? 'p' : h.abajo > 0 ? 'a' : 'o').join('')}` : String(sel);
    if (clave !== armado) { armado = clave; armarPanel(w, sel && fuera); }
    for (const f of campos) f();
  }
  function armarPanel(w, fuera) {
    const panel = $('pl-detalle'); campos = [];
    if (fuera) {
      panel.replaceChildren(elem('p', { textContent: 'Esa pared está tumbada en esta propuesta.' }), boton('pl-volver', 'Poner otra vez', () => {
        const antes = sel; sel = fuera.id;
        if (!ponerParedes([...paredes(), copiar(fuera)], `${fuera.nombre}: puesta otra vez.`)) { sel = antes; dibujar(); }
      }));
      return;
    }
    if (!w) { panel.replaceChildren(elem('p', { textContent: 'Gris: pared de hoy. Verde con borde: lo que se construye. Rojo a rayas: lo que se tumba. El signo ≈ marca una medida estimada: confírmala con cinta antes de comprar.' })); return; }
    const x = enX(w), piezas = [];
    const campo = (id, texto, valor, alCambiar) => {
      const i = elem('input', { id, type: 'text', inputMode: 'decimal', autocomplete: 'off' });
      campos.push(() => poner(i, textoMedida(valor(elegida()))));
      i.addEventListener('change', () => { const n = numero(i.value); if (n === null) malo(i, 'Escribe la medida en metros, por ejemplo 2.45.'); else alCambiar(r2(n)); });
      return elem('label', {}, texto, i);
    };
    const punta = (id, texto, k) => campo(id, texto, o => eje(o)[k], n => ponerParedes(conElegida(o => conEje(o, { ...eje(o), [k]: n })), 'Pared cambiada.'));
    piezas.push(elem('div', { className: 'pl-campos' },
      campo('pl-c', x ? 'Desde el frente' : 'Desde la izquierda', o => eje(o).c, n => ponerParedes(correr(paredes(), sel, n), 'Pared movida.')),
      punta('pl-l0', 'Empieza en', 'l0'), punta('pl-l1', 'Termina en', 'l1')));
    const tipo = elem('select', { id: 'pl-tipo' }, ...Object.entries(TIPOS).map(([k, [t]]) => new Option(t, k)));
    campos.push(() => { tipo.value = elegida().tipo ?? 'bloque4'; });
    tipo.addEventListener('change', () => ponerParedes(conElegida(o => ({ ...o, tipo: tipo.value })), 'Material cambiado.'));
    piezas.push(elem('label', {}, 'Material de lo que se construya', tipo));
    let n = 0;
    w.huecos.forEach((h, i) => {
      const que = h.puerta ? `Puerta ${++n}` : h.abajo > 0 ? 'Arco' : 'Paso abierto';
      const cambiarHueco = f => conElegida(o => { f(o.huecos[i]); return o; });
      piezas.push(elem('fieldset', {}, elem('legend', { textContent: que }), elem('div', { className: 'pl-campos' },
        campo(`pl-h${i}a`, 'Empieza en', o => o.huecos[i].a, v => ponerParedes(cambiarHueco(o => { o.b = r2(v + o.b - o.a); o.a = v; }), `${que}: cambió de sitio.`)),
        campo(`pl-h${i}w`, 'Ancho', o => o.huecos[i].b - o.huecos[i].a, v => ponerParedes(cambiarHueco(o => { o.b = r2(o.a + v); }), `${que}: ancho cambiado.`)),
        boton(`pl-h${i}q`, 'Quitar', () => ponerParedes(conElegida(o => { o.huecos.splice(i, 1); return o; }), `${que}: se quitó y el hueco se cierra.`), `Quitar ${que}`))));
    });
    piezas.push(elem('div', { className: 'pl-fila' },
      boton('pl-puerta', 'Agregar puerta', () => {
        const { l0, l1 } = eje(elegida());
        for (let a = r2(l0 + 0.2); a + 0.9 <= l1 - 0.05; a = r2(a + 0.05)) {
          const lista = conElegida(o => { o.huecos.push({ a, b: r2(a + 0.9), abajo: 0, arriba: 2.10, puerta: true }); return o; });
          if (elegida().huecos.every(h => a >= h.b + 0.1 || a + 0.9 <= h.a - 0.1) && !problema(lista)) { ponerParedes(lista, 'Puerta agregada. Deslízala con el dedo o escribe dónde empieza.'); return; }
        }
        avisar('No hay espacio para una puerta de 0.90 m en esa pared.');
      }),
      ...(deHoy(w.id) ? [] : [boton('pl-girar', 'Girar', () => {
        const { c, l0, l1 } = eje(elegida()), m = r2((l0 + l1) / 2), mitad = (l1 - l0) / 2, a = r2(c - mitad), b = r2(c + mitad);
        ponerParedes(conElegida(o => ({ ...o, huecos: [], ...(enX(o) ? { xa: m, xb: m, ya: a, yb: b } : { xa: a, xb: b, ya: m, yb: m }) })), elegida().huecos.length ? 'Pared girada; sus puertas se quitaron.' : 'Pared girada.');
      })]),
      boton('pl-tumbar', deHoy(w.id) ? 'Tumbar' : 'Quitar pared', () => {
        const { id, nombre } = elegida();
        ponerParedes(paredes().filter(o => o.id !== id), deHoy(id) ? `${nombre}: tumbada. Antes de la obra, que un ingeniero revise si esa pared sostiene el techo.` : 'Pared nueva quitada.');
      })));
    panel.replaceChildren(...piezas);
  }
  $('pl-pared').addEventListener('change', e => { sel = e.target.value || null; dibujar(); if (elegida()) decir(); else avisar(''); });
  $('pl-agregar').addEventListener('click', () => {
    const usados = paredes().map(w => Number(/^n(\d+)$/.exec(w.id)?.[1] ?? 0)), n = Math.max(0, ...usados) + 1;
    if (paredes().length >= 100) { avisar('Ya hay 100 paredes.'); return; }
    const antes = sel, id = 'n' + n, nueva = y => [...paredes(), { id, nombre: `Pared nueva ${n}`, xa: 4.00, ya: y, xb: 6.00, yb: y, huecos: [], estimada: false }];
    const y = [3, 2.5, 3.5, 2, 4, 1.5, 4.5, 1, 5, 5.5, 6].find(q => !problema(nueva(q))) ?? 3; // el primer sitio libre en la sala
    sel = id;
    if (!ponerParedes(nueva(y), 'Pared nueva de 2.00 m en la sala. Arrástrala a su sitio y estírala por los puntos.')) sel = antes;
  });
  $('pl-deshacer').addEventListener('click', () => {
    if (!historia.length) return;
    gesto = borrador = null;
    datos = JSON.parse(historia.pop());
    const bien = guardar(); aplicarTodo(); dibujar();
    avisar('Último cambio deshecho.' + (bien ? '' : FALLO));
  });

  // ---- Materiales ----
  let tablaDe = null, filas = new Map();
  function filaDe(q) {
    const f = { precio: elem('input', { id: 'pr-' + q.id, type: 'text', inputMode: 'decimal', placeholder: 'Precio', autocomplete: 'off' }), cantidad: elem('small'), subtotal: elem('td', { className: 'pl-num' }) }, i = f.precio;
    i.setAttribute('aria-label', `Precio de ${q.nombre}, en balboas por ${q.unidad}`);
    i.addEventListener('change', () => {
      const n = i.value.trim() === '' ? undefined : numero(i.value);
      if (n === null || n > 1e6) { malo(i, 'Escribe el precio solo con números, por ejemplo 0.85.'); return; }
      cambiar(() => { if (n === undefined) delete datos.precios[q.id]; else datos.precios[q.id] = n; }, n === undefined ? 'Precio borrado.' : 'Precio guardado para todas las propuestas.', false);
    });
    filas.set(q.id, f);
    return elem('tr', {}, elem('th', { scope: 'row' }, q.nombre, f.cantidad), elem('td', {}, i), f.subtotal);
  }
  const camposRend = Object.entries(RENDIMIENTOS).map(([k, [t]]) => {
    const i = elem('input', { id: 'rd-' + k, type: 'text', inputMode: 'decimal', autocomplete: 'off' });
    i.addEventListener('change', () => {
      const n = i.value.trim() === '' ? undefined : numero(i.value);
      if (n === null || n < RENDIMIENTO_MIN(k) || n > 10000) { malo(i, 'Ese valor no sirve para calcular.'); return; }
      cambiar(() => { if (n === undefined) delete datos.rendimientos[k]; else datos.rendimientos[k] = n; }, n === undefined ? 'Volvió al valor de partida.' : 'Valor guardado.', false);
    });
    $('pl-rend').append(elem('label', {}, t, i));
    return [k, i];
  });
  function dibujarMateriales() {
    const p = actual();
    const clave = p.renglones.map(q => q.id).join() + rend().saco, tabla = $('pl-renglones');
    if (clave !== tablaDe) {
      tablaDe = clave; filas = new Map();
      for (const b of [...tabla.tBodies]) b.remove();
      for (const grupo of new Set(p.renglones.map(q => q.grupo))) {
        tabla.append(elem('tbody', {}, elem('tr', {}, elem('th', { colSpan: 3, scope: 'rowgroup', className: 'pl-grupo', textContent: grupo })), ...p.renglones.filter(q => q.grupo === grupo).map(filaDe)));
      }
      if (!p.renglones.length) tabla.append(elem('tbody', {}, elem('tr', {}, elem('td', { colSpan: 3, textContent: 'Todavía no hay cambios en las paredes. Haz uno en el plano y aquí sale la lista.' }))));
    }
    for (const q of p.renglones) {
      const f = filas.get(q.id);
      f.cantidad.textContent = `${q.cantidad} ${q.unidad}`;
      f.subtotal.textContent = q.precio === null ? '–' : (q.cantidad * q.precio).toFixed(2);
      poner(f.precio, q.precio ?? '');
    }
    const notas = [AVISO_INGENIERO];
    if (p.d.tumbada) notas.unshift('Se tumba pared: antes de la obra, que un ingeniero revise si sostiene el techo.');
    if (p.d.puertas && p.d.puertasQuitadas) notas.push(`De las de hoy quedan libres ${cuantas(p.d.puertasQuitadas, 'puerta')}: si sirven, compra menos.`);
    if (activa()?.ventanas.length) notas.push('Los cambios de ventanas no están en esta lista.');
    notas.push('Tampoco incluye electricidad, plomería ni ITBMS. Pide las cantidades finales a tu albañil.');
    $('pl-notas').replaceChildren(...notas.map(t => elem('li', { textContent: t })));
    $('pl-compartir').disabled = $('pl-csv').disabled = !p.renglones.length;
    for (const [k, i] of camposRend) poner(i, rend()[k]);
  }
  function bajar(nombre, contenido, tipo) {
    const url = URL.createObjectURL(new Blob([contenido], { type: tipo })), a = elem('a', { href: url, download: nombre });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  const archivo = t => t.normalize('NFD').replace(/[^\w ]/g, '').trim().replace(/\s+/g, '-').toLowerCase() || 'propuesta';
  const actual = () => presupuesto(paredes(), datos.precios, rend());
  $('pl-compartir').addEventListener('click', async () => {
    const text = comoTexto(nombreActivo(), actual());
    try {
      if (navigator.share) { await navigator.share({ text }); return; }
      await navigator.clipboard.writeText(text); avisar('Lista copiada. Pégala en WhatsApp.');
    } catch (e) { if (e.name !== 'AbortError') avisar('No se pudo compartir. Baja el archivo para Excel.'); }
  });
  $('pl-csv').addEventListener('click', () => { bajar(`materiales-${archivo(nombreActivo())}.csv`, comoCSV(nombreActivo(), actual()), 'text/csv;charset=utf-8'); avisar('Archivo listo para abrir en Excel.'); });

  // ---- Propuestas ----
  function dibujarPropuestas() {
    const fila = (nombre, id, lista) => {
      const p = presupuesto(lista, datos.precios, rend()), nueva = Object.values(p.d.nueva).reduce((a, b) => a + b, 0);
      const b = boton('ir-' + (id || 'hoy'), nombre, () => elegir(id)); b.setAttribute('aria-pressed', String((datos.activa ?? '') === id));
      return elem('tr', {}, elem('th', { scope: 'row' }, b), elem('td', {}, id ? `${nueva.toFixed(1)} m² nuevos` : '–', ...(id ? [elem('br'), `${p.d.tumbada.toFixed(1)} m² tumbados`] : [])), elem('td', { textContent: id ? textoTotal(p) : '–' }));
    };
    $('pl-lista').replaceChildren(fila('Casa de hoy', '', HOY), ...datos.propuestas.map(p => fila(p.nombre, p.id, p.paredes)));
    const a = activa();
    $('pl-nombre').value = a?.nombre ?? ''; $('pl-nombre').disabled = $('pl-borrar').disabled = !a;
  }
  function elegir(id) {
    datos.activa = id || null; sel = null;
    const bien = guardar(); aplicarTodo(); dibujar();
    avisar(`Estás viendo: ${nombreActivo()}.` + (bien ? '' : FALLO));
  }
  $('pl-propuesta').addEventListener('change', e => elegir(e.target.value));
  $('pl-nueva').addEventListener('click', () => { if (sinCupo()) return; sel = null; cambiar(() => { agregarPropuesta(); }, 'Propuesta nueva, igual a la casa de hoy.'); });
  $('pl-duplicar').addEventListener('click', () => { if (sinCupo()) return; cambiar(() => { agregarPropuesta(activa()); }, 'Copia creada.'); });
  $('pl-nombre').addEventListener('change', e => {
    const n = e.target.value.trim().slice(0, 40), a = activa();
    // Después de que el foco pase al siguiente control, porque la lista de propuestas se arma de nuevo
    setTimeout(() => { if (!n) { dibujar(); avisar('El nombre no puede quedar vacío; sigue el de antes.'); } else if (a && a === activa()) cambiar(() => { a.nombre = n; }, 'Nombre cambiado.', false); });
  });
  $('pl-borrar').addEventListener('click', () => {
    const a = activa(); if (!a) return;
    sel = null;
    cambiar(() => { datos.propuestas = datos.propuestas.filter(p => p !== a); datos.activa = null; }, `"${a.nombre}" borrada. Con Deshacer la recuperas.`);
  });
  $('pl-exportar').addEventListener('click', async () => {
    const contenido = JSON.stringify(datos), nombre = 'propuestas-casa.json';
    try {
      const f = new File([contenido], nombre, { type: 'application/json' });
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }); return; }
    } catch (e) { if (e.name === 'AbortError') return; }
    bajar(nombre, contenido, 'application/json'); avisar('Archivo bajado. Ábrelo en el otro equipo con "Traer propuestas".');
  });
  $('pl-importar').addEventListener('click', () => $('pl-archivo').click());
  $('pl-archivo').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = '';
    if (!f) return;
    try {
      if (f.size > 2e6) throw new Error('El archivo es demasiado grande.');
      let crudo; try { crudo = JSON.parse(await f.text()); } catch { throw new Error('El archivo no se puede leer.'); }
      const r = leer(crudo), caben = r.propuestas.slice(0, 50 - datos.propuestas.length), sobran = r.descartadas + r.propuestas.length - caben.length;
      cambiar(() => {
        for (const p of caben) datos.propuestas.push({ ...p, id: nuevoId(), nombre: nombreLibre(p.nombre.slice(0, 36)) }); // nunca reemplaza una de aquí
        datos.precios = { ...r.precios, ...datos.precios }; datos.rendimientos = { ...r.rendimientos, ...datos.rendimientos };
      }, `Se trajeron ${cuantas(caben.length, 'propuesta')}${sobran ? ` y ${sobran} no se pudieron traer` : ''}. Tus precios se mantienen.`);
    } catch (err) { avisar(err.message); }
  });

  // ---- Pestañas, abrir y cerrar ----
  function irAPestana(p) {
    pestana = p;
    for (const b of dialogo.querySelectorAll('[data-pestana]')) b.setAttribute('aria-pressed', String(b.dataset.pestana === p));
    for (const s of dialogo.querySelectorAll('[data-hoja]')) s.hidden = s.dataset.hoja !== p;
  }
  for (const b of dialogo.querySelectorAll('[data-pestana]')) b.addEventListener('click', () => { irAPestana(b.dataset.pestana); avisar(''); });
  $('b-planificar').addEventListener('click', () => { irAPestana(pestana); dibujar(); dialogo.showModal(); });
  $('pl-ver').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('close', () => { gesto = borrador = null; ver(nombreActivo()); });
  // Otra pestaña del navegador guardó cambios: se toman esos, para no pisarlos
  addEventListener('storage', e => { if (e.key !== CLAVE && e.key !== null) return; gesto = borrador = null; historia.length = 0; cargar(); aplicarTodo(); dibujar(); });

  cargar(); aplicarTodo(); dibujar();
  return {
    abierto: () => dialogo.open,
    nombre: nombreActivo,
    // El panel Ventanas cambió algo: se guarda en la propuesta activa, o en una nueva
    guardarVentanas() {
      const cambios = ventanas.leer(), nueva = !activa() && cambios.length > 0;
      if (!activa() && !nueva) return '';
      if (nueva && datos.propuestas.length >= 50) { ventanas.poner([]); return ' No se cambió: ya hay 50 propuestas. Borra una en Planificar.'; }
      recordar();
      editable().ventanas = cambios;
      const bien = guardar(); dibujar();
      return (nueva ? ` Guardado en "${nombreActivo()}".` : '') + (bien ? '' : ' Ojo: no se pudo guardar en este equipo.');
    },
  };
}
