// Pantalla para planificar: plano que se edita con el dedo, propuestas guardadas en este equipo y lista de materiales
import { HOY, LARGO, FONDO_CASA, ATRAS_RECTO, METIDO, GRUESO, TIPOS, MAX, RENDIMIENTOS, RENDIMIENTO_MIN, r2, usarTecho, conTecho, copiar, enX, eje, conEje, grueso, pedazosFuera, correr, arrastrar, problema,
  presupuesto, rendimientosBase, textoTotal, comoTexto, comoCSV, leer, AVISO_INGENIERO } from './plan.js';
import { LADOS, PORTAL, TERRAZA, acomodar, aLoAncho, fijo, rango, enLado, pisoDe, altoMayor, tramos, huecosDe, pasos, problemaAnexos, avisosAnexo, arrastrarAnexo } from './ampliar.js';
import { LAMINAS, TECHO_HOY, problemaTecho, normalTecho, pendienteAtras, avisosTecho } from './techo.js';
import { ESPACIOS, ANEXOS, PISOS, PINTURAS, MESETAS, AZULEJO_MAX, MUEBLES, MUEBLES_HOY, ESPALDA, huella, nombreMueble, repartir, espacioEn, pedazos, medirEspacio, avisosMueble, problemaMuebles, arrastrarMueble, cambiosMuebles, normalMuebles, normalAcabados } from './interior.js';
import { LINDERO } from './terreno-datos.js';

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

// ventanas: { leer(): cambios de hoy, poner(cambios) }; aberturas(): puertas y ventanas de afuera en la planta; aplicar(paredes, ampliaciones, techo, muebles, acabados): los levanta en 3D; ver(nombre, con techo): muestra el 3D
export function crearPlanificador({ ventanas, aberturas, aplicar, ver }) {
  const dialogo = $('planificador'), plano = $('pl-plano');
  const vacio = () => ({ formato: 'casa-padres-plan', activa: null, propuestas: [], precios: {}, rendimientos: {} });
  let datos = vacio(), sel = null, pestana = 'plano', borrador = null, borradorA = null; // sel: id de pared, 'fuera:' + id de una tumbada, 'anexo:' + id de una ampliación, 'techo', 'muebles' o 'acabados'
  let mueble = null, espacio = 'sala', borradorM = null; // lo elegido en Muebles y en Acabados
  const historia = [];
  const activa = () => datos.propuestas.find(p => p.id === datos.activa) ?? null;
  const paredes = () => borrador ?? activa()?.paredes ?? HOY;
  const anexos = () => borradorA ?? activa()?.anexos ?? [];
  const techo = () => activa()?.techo ?? TECHO_HOY;
  const muebles = () => borradorM ?? activa()?.muebles ?? MUEBLES_HOY;
  const acabados = () => activa()?.acabados ?? {};
  const muebleSel = () => sel === 'muebles' ? muebles().find(m => m.id === mueble) : undefined;
  const arrastrando = () => borrador || borradorA || borradorM;
  const soltarTodo = () => { gesto = borrador = borradorA = borradorM = null; };
  const anexoSel = () => sel?.startsWith('anexo:') ? anexos().find(z => z.id === sel.slice(6)) : undefined;
  const deAfuera = () => aberturas().filter(a => !a[5]); // sin las puertas que abre una ampliación
  const rend = () => ({ ...rendimientosBase(), ...datos.rendimientos });
  const nombreActivo = () => activa()?.nombre ?? 'Casa de hoy';
  // Un aviso largo encoge el panel, y los avisos de adentro empujan los campos: el que tiene el foco vuelve a la vista
  const avisar = t => { $('pl-aviso').textContent = t; if (dialogo.open && document.activeElement?.closest('.pl-panel')) document.activeElement.scrollIntoView({ block: 'nearest' }); };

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
  function aplicarTodo() { usarTecho(activa()?.techo); aplicar(paredes(), anexos(), activa()?.techo, activa()?.muebles, activa()?.acabados); ventanas.poner(activa()?.ventanas ?? []); }
  const nombreLibre = base => { let n = base, i = 2; while (datos.propuestas.some(p => p.nombre === n)) n = `${base} (${i++})`; return n; };
  const numerada = () => { let i = 1; while (datos.propuestas.some(p => p.nombre === `Propuesta ${i}`)) i++; return `Propuesta ${i}`; };
  function agregarPropuesta(p) {
    const nueva = { id: nuevoId(), nombre: p ? nombreLibre(`Copia de ${p.nombre}`.slice(0, 36)) : numerada(), paredes: copiar(p?.paredes ?? HOY), ventanas: copiar(p?.ventanas ?? []), anexos: copiar(p?.anexos ?? []), techo: copiar(p?.techo ?? null), muebles: copiar(p?.muebles ?? null), acabados: copiar(p?.acabados ?? null) };
    datos.propuestas.push(nueva); datos.activa = nueva.id;
    return nueva;
  }
  // La casa de hoy no se toca: el primer cambio abre una propuesta
  const editable = () => activa() ?? agregarPropuesta();
  const sinCupo = () => { if (datos.propuestas.length < MAX.propuestas) return false; avisar('Ya hay 50 propuestas. Borra una para seguir.'); return true; };
  const creada = nueva => nueva ? `Se creó "${numerada()}"; la casa de hoy queda igual. ` : '';
  function ponerParedes(lista, mensaje) {
    const mal = problema(lista) ?? problemaAnexos(anexos(), lista);
    if (mal) { avisar(mal + ' No se cambió nada.'); dibujar(); return false; }
    if (!activa() && sinCupo()) { dibujar(); return false; }
    const nota = avisoVentana(lista);
    const nueva = !activa();
    cambiar(() => { editable().paredes = copiar(lista); }, creada(nueva) + mensaje + nota);
    return true;
  }
  function ponerAnexos(lista, mensaje) {
    const mal = problemaAnexos(lista, paredes(), deAfuera());
    if (mal) { avisar(mal + ' No se cambió nada.'); dibujar(); return false; }
    if (!activa() && sinCupo()) { dibujar(); return false; }
    const nueva = !activa(), avisosDe = l => { const i = l.findIndex(z => 'anexo:' + z.id === sel); return i < 0 ? [] : avisosAnexo(l, i, deAfuera()); };
    const antes = avisosDe(anexos()), nuevos = avisosDe(lista).filter(t => !antes.includes(t)).map(t => ' ' + t).join('');
    cambiar(() => { editable().anexos = copiar(lista); }, creada(nueva) + mensaje + nuevos);
    return true;
  }
  function ponerTecho(t, mensaje) {
    if (JSON.stringify(normalTecho(t)) === JSON.stringify(activa()?.techo ?? null)) { dibujar(); avisar('El techo ya está así.'); return true; }
    const mal = problemaTecho(t) ?? conTecho(t, () => problema(paredes()) ?? problemaAnexos(anexos(), paredes(), deAfuera()));
    if (mal) { avisar(mal + ' No se cambió nada.'); dibujar(); return false; }
    if (!activa() && sinCupo()) { dibujar(); return false; }
    const nueva = !activa(), antes = avisosTecho(techo()), nuevos = avisosTecho(t).filter(a => !antes.includes(a)).map(a => ' ' + a).join('');
    cambiar(() => { editable().techo = normalTecho(t); }, creada(nueva) + mensaje + nuevos);
    // Al bajar el techo, las ventanas que se habían subido pueden no caber: el 3D ya las devolvió a su sitio
    const puestas = ventanas.leer(), vuelven = activa().ventanas.length - puestas.length;
    if (vuelven > 0) { activa().ventanas = puestas; guardar(); avisar(`${$('pl-aviso').textContent} ${vuelven === 1 ? 'Una ventana que habías movido ya no cabe y volvió' : `${vuelven} ventanas que habías movido ya no caben y volvieron`} a su sitio de hoy.`); }
    return true;
  }
  function ponerMuebles(lista, mensaje) {
    const mal = problemaMuebles(lista);
    if (mal) { avisar(mal + ' No se cambió nada.'); dibujar(); return false; }
    if (JSON.stringify(lista) === JSON.stringify(muebles())) { dibujar(); avisar('Los muebles ya están así.'); return true; }
    if (!activa() && sinCupo()) { dibujar(); return false; }
    const nueva = !activa(), avisosDe = l => { const m = l.find(o => o.id === mueble); return m ? avisosMueble(m, l, paredes(), anexos(), deAfuera()) : []; };
    const antes = avisosDe(muebles()), nuevos = avisosDe(lista).filter(t => !antes.includes(t)).map(t => ' ' + t).join('');
    cambiar(() => { editable().muebles = normalMuebles(copiar(lista)); }, creada(nueva) + mensaje + nuevos);
    return true;
  }
  function ponerAcabados(a, mensaje) {
    const nuevo = normalAcabados(a);
    if (JSON.stringify(nuevo) === JSON.stringify(normalAcabados(acabados()))) { dibujar(); avisar('Ya está así.'); return true; }
    if (!activa() && sinCupo()) { dibujar(); return false; }
    const nueva = !activa();
    cambiar(() => { editable().acabados = nuevo; }, creada(nueva) + mensaje);
    return true;
  }
  const pisoEnTodo = piso => Object.fromEntries([...ESPACIOS.map(e => e.id), ANEXOS].map(id => [id, { ...acabados()[id], piso }]));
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
    if (arrastrando()) return;
    const foco = document.activeElement?.id;
    dibujarPanel();
    dibujarMateriales();
    if (pestana === 'propuestas') dibujarPropuestas();
    $('pl-propuesta').replaceChildren(new Option('Casa de hoy', ''), ...datos.propuestas.map(p => new Option(p.nombre, p.id)));
    $('pl-propuesta').value = datos.activa ?? '';
    $('pl-total').textContent = textoTotal(actual());
    $('pl-deshacer').disabled = !historia.length;
    if (foco && dialogo.open && (document.activeElement?.id !== foco || document.activeElement.disabled)) {
      const mismo = $(foco);
      (mismo && !mismo.disabled && mismo.offsetParent ? mismo : $({ plano: 'pl-pared', materiales: 'pl-csv', propuestas: 'pl-nueva' }[pestana])).focus({ preventScroll: true });
    }
  }
  function dibujarPlano() {
    if (!gesto) encuadrar();
    const g = [], ws = paredes(), xa = LARGO - ATRAS_RECTO, ya = FONDO_CASA - METIDO, e = GRUESO;
    g.push(elemSVG('path', { class: 'afuera', 'fill-rule': 'evenodd',
      d: `M0 0H${LARGO}V${FONDO_CASA}H${xa}V${ya}H0ZM${e} ${e}V${ya - e}H${xa - e}V${FONDO_CASA - e}H${LARGO - e}V${e}Z` }));
    g.unshift(elemSVG('polygon', { class: 'lindero', points: LINDERO.map(([x, z]) => `${x},${-z}`).join(' ') }),
      ...[PORTAL, TERRAZA].map(q => elemSVG('rect', { class: 'techado', x: q.xa, y: q.ya, width: q.xb - q.xa, height: q.yb - q.ya })));
    if (sel === 'acabados') g.push(...pedazos(repartir(ws), ESPACIOS.findIndex(q => q.id === espacio)).map(([a, b, c, d]) => elemSVG('rect', { class: 'espacio', x: a, y: b, width: c - a, height: d - b })));
    const encima = [];
    dibujarAnexos(g, encima);
    g.push(...encima);
    for (const [a, b, c, d, puerta] of deAfuera()) g.push(...(puerta ? ['contorno', 'hueco'] : ['contorno', 'vidrio', 'raya']).map(k => elemSVG('line', { class: k, x1: a, y1: b, x2: c, y2: d })));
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
    const interior = sel === 'muebles' || sel === 'acabados';
    if (!interior) for (const o of ws) {
      const { c, l0, l1 } = eje(o), m = (l0 + l1) / 2, x = enX(o);
      const t = elemSVG('text', { class: o === w ? 'medida elegida' : 'medida', ...(x ? { x: m, y: c - 0.14 } : { x: c - 0.14, y: m, transform: `rotate(-90 ${c - 0.14} ${m})` }) }, (o.estimada ? '≈' : '') + textoMedida(l1 - l0));
      g.push(t);
    }
    if (w) { const { c, l0, l1 } = eje(w); for (const l of [l0, l1]) g.push(elemSVG('circle', { class: 'punta', r: 0.17, ...(enX(w) ? { cx: l, cy: c } : { cx: c, cy: l }) })); }
    dibujarMuebles(g);
    g.push(elemSVG('text', { class: 'lado', x: LARGO / 2, y: -0.2 }, 'Frente (calle)'), elemSVG('text', { class: 'lado', x: TERRAZA.xa + 4, y: ya + 0.5 }, 'Atrás (terraza)'));
    plano.replaceChildren(...g);
  }

  // Los muebles se ven siempre; en Muebles se marcan para poder moverlos. La raya gruesa es la espalda
  function dibujarMuebles(g) {
    const modo = sel === 'muebles', elegido = muebleSel(), l = muebles();
    for (const m of elegido ? [...l.filter(o => o !== elegido), elegido] : l) {
      const [a, b, c, d] = huella(m), clase = `mueble${modo ? ' vivo' : ''}${m === elegido ? ' escogido' : ''}`;
      const [x1, y1, x2, y2] = [[a, d, c, d], [c, b, c, d], [a, b, c, b], [a, b, a, d]][m.giro];
      g.push(elemSVG('rect', { class: clase, x: a, y: b, width: c - a, height: d - b }), elemSVG('line', { class: clase + ' espalda', x1, y1, x2, y2 }));
    }
    if (elegido) g.push(elemSVG('text', { class: 'medida elegida', x: elegido.x, y: huella(elegido)[1] - 0.12 }, nombreMueble(elegido, l)));
    if (sel === 'acabados') {
      const rep = repartir(paredes());
      ESPACIOS.forEach((q, e) => {
        const r = pedazos(rep, e).toSorted((p, o) => (o[2] - o[0]) * (o[3] - o[1]) - (p[2] - p[0]) * (p[3] - p[1]))[0]; if (!r) return;
        const palabras = q.nombre.split(' '), k = Math.ceil(palabras.length / 2);
        [palabras.slice(0, k), palabras.slice(k)].filter(p => p.length).forEach((p, i, todas) => g.push(elemSVG('text', { class: q.id === espacio ? 'medida elegida' : 'medida', x: (r[0] + r[2]) / 2, y: (r[1] + r[3]) / 2, dy: `${i * 1.05 + (todas.length > 1 ? -0.15 : 0.35)}em` }, p.join(' '))));
      });
    }
  }
  // El plano muestra la casa; con ampliaciones se aleja para que quepan, con espacio para moverlas
  function encuadrar() {
    const m = 1.6, rs = [...anexos().map(z => [z.xa - m, z.ya - m, z.xb + m, z.yb + m]), ...muebles().map(q => { const [a, b, c, d] = huella(q); return [a - 0.3, b - 0.3, c + 0.3, d + 0.3]; })];
    const xa = Math.min(-0.35, ...rs.map(r => r[0])), ya = Math.min(-0.6, ...rs.map(r => r[1])), xb = Math.max(9.91, ...rs.map(r => r[2])), yb = Math.max(13.65, ...rs.map(r => r[3]));
    plano.setAttribute('viewBox', `${xa} ${ya} ${xb - xa} ${yb - ya}`);
    const escala = plano.getScreenCTM()?.a; // pixeles por metro
    plano.setAttribute('font-size', escala ? Math.min(0.7, Math.max(0.34, 11 / escala)) : 0.4);
  }
  function dibujarAnexos(g, encima) {
    const zs = anexos(), elegido = anexoSel();
    zs.forEach((z, i) => {
      const caja = (clase, lado, a, b, s0, s1) => { // tira a lo largo de un lado, de s0 a s1 metros hacia adentro
        const c = fijo(z, lado), s = lado === 'atras' || lado === 'der' ? -1 : 1, d = Math.min(c + s * s0, c + s * s1);
        return elemSVG('rect', { class: clase, ...(aLoAncho(lado) ? { x: a, y: d, width: b - a, height: Math.abs(s1 - s0) } : { x: d, y: a, width: Math.abs(s1 - s0), height: b - a }) });
      };
      g.push(elemSVG('rect', { class: z.cerrada ? 'anexo' : 'anexo abierto', x: z.xa, y: z.ya, width: z.xb - z.xa, height: z.yb - z.ya }));
      if (z.cerrada) {
        const gr = TIPOS[z.tipo][1];
        for (const t of tramos(zs, i)) if (!t.contra) g.push(caja('nueva', t.lado, t.a, t.b, 0, gr));
        for (const lado of Object.keys(LADOS)) for (const h of huecosDe(zs, i, lado)) g.push(caja('contorno-lleno', lado, h.a, h.b, -0.03, gr + 0.03), caja(h.puerta ? 'puerta-nueva' : 'vidrio-lleno', lado, h.a, h.b, 0, gr), ...(h.puerta ? [] : [caja('contorno-lleno', lado, h.a, h.b, gr / 2 - 0.02, gr / 2 + 0.02)]));
      }
      const cx = (z.xa + z.xb) / 2, cy = (z.ya + z.yb) / 2, clase = z === elegido ? 'medida elegida' : 'medida';
      const caben = Math.max(4, Math.floor((z.xb - z.xa) / (0.58 * plano.getAttribute('font-size'))));
      encima.push(elemSVG('text', { class: clase, x: cx, y: cy - 0.1 }, z.nombre.length > caben ? z.nombre.slice(0, caben - 1) + '…' : z.nombre), elemSVG('text', { class: clase, x: cx, y: cy, dy: '1em' }, `${textoMedida(z.xb - z.xa)} x ${textoMedida(z.yb - z.ya)}`));
      if (z === elegido) {
        g.push(elemSVG('rect', { class: 'elegida', x: z.xa, y: z.ya, width: z.xb - z.xa, height: z.yb - z.ya }));
        for (const lado of Object.keys(LADOS)) { const [a, b] = rango(z, lado), [x, y] = enLado(z, lado, (a + b) / 2); g.push(elemSVG('circle', { class: 'punta', r: 0.2, cx: x, cy: y })); }
      }
    });
    for (const h of pasos(zs)) { // puertas hacia la casa, sobre la pared de hoy
      const m = h.lado === 'atras' ? { x: h.a, y: FONDO_CASA - GRUESO, width: h.b - h.a, height: GRUESO } : { x: h.lado === 'der' ? LARGO - GRUESO : 0, y: h.a, width: GRUESO, height: h.b - h.a };
      encima.push(elemSVG('rect', { class: 'puerta-nueva', ...m }));
    }
  }

  // Arrastrar en el plano: la pared se corre, las puntas la alargan y las puertas se deslizan
  const punto = e => { const m = plano.getScreenCTM(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse()); return { x: p.x, y: p.y, px: 1 / m.a }; };
  const distancia = (w, p) => { const { c, l0, l1 } = eje(w), [l, t] = enX(w) ? [p.x, p.y] : [p.y, p.x]; return Math.hypot(t - c, Math.max(l0 - l, 0, l - l1)); };
  let gesto = null;
  // Ampliación: los puntos estiran un borde, las puertas y ventanas se deslizan y el centro la mueve entera
  function tocarAnexo(e, p) {
    const z = anexoSel(), BORDE = { frente: 'ya', atras: 'yb', izq: 'xa', der: 'xb' };
    let que = null;
    if (z) {
      const d = Object.keys(LADOS).map(lado => { const [a, b] = rango(z, lado), [x, y] = enLado(z, lado, (a + b) / 2); return [Math.hypot(p.x - x, p.y - y), BORDE[lado]]; }).sort((a, b) => a[0] - b[0])[0];
      const h = z.huecos.findIndex(o => { const [l0] = rango(z, o.lado), [l, t] = aLoAncho(o.lado) ? [p.x, p.y] : [p.y, p.x]; return l > l0 + o.a && l < l0 + o.b && Math.abs(t - fijo(z, o.lado)) < 16 * p.px; });
      if (d[0] < 14 * p.px) que = d[1]; else if (h >= 0) que = h; else if (d[0] < 24 * p.px) que = d[1];
    }
    if (que === null) {
      const tocada = anexos().find(o => p.x > o.xa && p.x < o.xb && p.y > o.ya && p.y < o.yb);
      if (!tocada) return false;
      que = 'todo';
      if (tocada !== z) { sel = 'anexo:' + tocada.id; dibujar(); decir(); }
    }
    gesto = { id: e.pointerId, que, anexo: true, desde: [e.clientX, e.clientY], base: copiar(anexos()), movio: false };
    plano.setPointerCapture(e.pointerId);
    return true;
  }
  function tocarMueble(e, p) {
    // El que se toca; si hay varios encima, el más pequeño. El elegido tiene un margen para agarrarlo mejor
    const toca = (m, r) => { const [a, b, c, d] = huella(m); return p.x > a - r && p.x < c + r && p.y > b - r && p.y < d + r; }, elegido = muebleSel();
    const m = elegido && toca(elegido, 8 * p.px) ? elegido : [0, 14 * p.px].map(r => muebles().filter(o => toca(o, r)).sort((q, o) => q.w * q.d - o.w * o.d)[0]).find(Boolean);
    if ((m?.id ?? null) !== mueble) { mueble = m?.id ?? null; dibujar(); decir(); }
    if (!m) return;
    gesto = { id: e.pointerId, mueble: true, desde: [e.clientX, e.clientY], base: copiar(muebles()), movio: false };
    plano.setPointerCapture(e.pointerId);
  }
  plano.addEventListener('pointerdown', e => {
    if (gesto || e.button) return;
    const p = punto(e);
    if (sel === 'muebles') { tocarMueble(e, p); return; }
    if (sel === 'acabados') {
      const k = espacioEn(repartir(paredes()), p.x, p.y), id = k >= 0 ? ESPACIOS[k].id : anexos().some(z => z.cerrada && p.x > z.xa && p.x < z.xb && p.y > z.ya && p.y < z.yb) ? ANEXOS : null;
      if (id) { espacio = id; dibujar(); decir(); }
      return;
    }
    if (tocarAnexo(e, p)) return;
    const ws = paredes(), actual = ws.find(w => w.id === sel);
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
    if (!gesto.movio && Math.hypot(dx, dy) < 7 * px) return;
    gesto.movio = true;
    if (gesto.mueble) { borradorM = arrastrarMueble(gesto.base, mueble, dx, dy, paredes()); avisar(''); dibujar(); return; }
    if (gesto.anexo) {
      const lista = arrastrarAnexo(gesto.base, sel.slice(6), gesto.que, dx, dy), mal = problemaAnexos(lista, paredes(), deAfuera());
      if (mal) { avisar(mal); return; }
      borradorA = lista; avisar(''); dibujar();
      return;
    }
    const [dl, dt] = enX(gesto.base.find(o => o.id === sel)) ? [dx, dy] : [dy, dx];
    const lista = arrastrar(gesto.base, sel, gesto.que, dl, dt);
    const mal = problema(lista);
    if (mal) { avisar(mal); return; }
    borrador = lista; avisar(''); dibujar();
  });
  const soltar = e => {
    if (e.pointerId !== gesto?.id) return;
    const lista = borrador ?? borradorA ?? borradorM, { anexo: deAnexo, mueble: deMueble } = gesto, seguir = e.type === 'pointerup' && lista && JSON.stringify(lista) !== JSON.stringify(gesto.base);
    soltarTodo();
    if (seguir && (deMueble ? ponerMuebles(lista, `${nombreMueble(lista.find(m => m.id === mueble), lista)}: cambió de sitio.`) : deAnexo ? ponerAnexos(lista, 'Ampliación cambiada.') : ponerParedes(lista, 'Pared cambiada.'))) return;
    dibujar();
  };
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) plano.addEventListener(ev, soltar);

  // ---- Panel de la pared elegida ----
  function decir() {
    if (sel === 'muebles') { const m = muebleSel(); avisar(m ? `${nombreMueble(m, muebles())}: ${textoMedida(m.w)} por ${textoMedida(m.d)} m. Arrastra en el plano para mover.` : AYUDA_MUEBLES); return; }
    if (sel === 'acabados') { avisar(`${nombreEspacio(espacio)}. Elige el piso${espacio === ANEXOS ? '' : ', la pintura o el azulejo'}.`); return; }
    const z = anexoSel();
    if (z) { avisar(`${z.nombre}: ${textoMedida(z.xb - z.xa)} por ${textoMedida(z.yb - z.ya)} m. Arrástrala para moverla, o usa los puntos para estirarla.`); return; }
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
    if (sel && (fuera ? ws.some(w => w.id === fuera.id) : !['techo', 'muebles', 'acabados'].includes(sel) && !elegida() && !anexoSel())) sel = null;
    lista.replaceChildren(new Option('Toca una pared o elígela aquí', ''), new Option(`Techo de la casa${activa()?.techo ? ' (cambiado)' : ''}`, 'techo'), new Option(`Muebles${activa()?.muebles ? ' (cambiados)' : ''}`, 'muebles'), new Option(`Acabados${activa()?.acabados ? ' (cambiados)' : ''}`, 'acabados'), ...ws.map(w => new Option(w.nombre + estadoDe(w), w.id)),
      ...HOY.filter(h => !ws.some(w => w.id === h.id)).map(h => new Option(`${h.nombre} (tumbada)`, 'fuera:' + h.id)), ...anexos().map(z => new Option(`${z.nombre} (ampliación)`, 'anexo:' + z.id)));
    lista.value = sel ?? '';
    const w = elegida(), z = anexoSel(), clave = z ? `${sel} ${z.cerrada} ${z.huecos.map(h => h.puerta ? 'p' : 'v').join('')}` : w ? `${sel} ${enX(w)} ${w.huecos.map(h => h.puerta ? 'p' : h.abajo > 0 ? 'a' : 'o').join('')}` : sel === 'muebles' ? `muebles ${muebleSel()?.id ?? ''} ${muebles().map(m => m.id + m.tipo).join()}` : sel === 'acabados' ? `acabados ${espacio} ${!!acabados()[espacio]?.piso} ${anexos().some(q => q.cerrada)}` : String(sel);
    if (clave !== armado) { armado = clave; if (z) armarAnexo(z); else if (sel === 'techo') armarTecho(); else if (sel === 'muebles') armarMuebles(); else if (sel === 'acabados') armarAcabados(); else armarPanel(w, sel && fuera); }
    for (const f of campos) f();
  }
  const campoMedida = (id, texto, valor, alCambiar, conSigno) => {
    const i = elem('input', { id, type: 'text', inputMode: conSigno ? 'text' : 'decimal', autocomplete: 'off' }); // el teclado de números del iPhone no trae el signo menos
    campos.push(() => poner(i, textoMedida(valor())));
    i.addEventListener('change', () => { const t = i.value.trim(), menos = conSigno && /^[-−]/.test(t), n = numero(menos ? t.slice(1) : t); if (n === null) malo(i, 'Escribe la medida en metros, por ejemplo 2.45.'); else alCambiar(r2(menos ? -n : n)); });
    return elem('label', {}, texto, i);
  };
  const eleccion = (id, texto, opciones, valor, alCambiar) => {
    const s = elem('select', { id }, ...opciones.map(([v, t]) => new Option(t, v)));
    campos.push(() => { s.value = valor(); });
    s.addEventListener('change', () => { if (!alCambiar(s.value)) s.value = valor(); });
    return elem('label', {}, texto, s);
  };
  const AYUDA_MUEBLES = 'Toca un mueble en el plano o elígelo en la lista para moverlo, cambiarlo o quitarlo.';
  const nombreEspacio = id => id === ANEXOS ? 'Ampliaciones cerradas' : ESPACIOS.find(e => e.id === id).nombre;
  function armarMuebles() {
    campos = [];
    if (!muebleSel()) mueble = null;
    const m = muebleSel, con = (f, mensaje) => { const nombre = nombreMueble(m(), muebles()); return ponerMuebles(muebles().map(o => { if (o !== m()) return o; const c = copiar(o); f(c); return c; }), `${nombre}: ${mensaje}`); };
    const lista = eleccion('pl-mu', 'Mueble', [['', 'Toca un mueble o elígelo aquí'], ...muebles().map(o => [o.id, nombreMueble(o, muebles())])], () => mueble ?? '', v => { mueble = v || null; dibujar(); decir(); return true; });
    const piezas = [lista];
    if (m()) {
      const avisos = elem('ul', { className: 'pl-avisos' });
      campos.push(() => { avisos.replaceChildren(...avisosMueble(m(), muebles(), paredes(), anexos(), deAfuera()).map(t => elem('li', { textContent: t }))); });
      // El sitio se escribe por la esquina; al cambiar una medida, la espalda no se mueve
      const lado = (k, o) => huella(o)[k], mil = n => Math.round(n * 1000) / 1000;
      const medir = (k, n) => con(o => { const d = n - o[k]; o[k] = n; if (k === 'd') { const [x, y] = [[0, -1], [-1, 0], [0, 1], [1, 0]][o.giro]; o.x = mil(o.x + x * d / 2); o.y = mil(o.y + y * d / 2); } }, 'medida cambiada.');
      piezas.push(avisos,
        elem('div', { className: 'pl-campos dos-campos' },
          campoMedida('pl-mx', 'Desde la izquierda de la casa', () => lado(0, m()), n => con(o => { o.x = mil(o.x + n - lado(0, o)); }, 'cambió de sitio.'), true), campoMedida('pl-my', 'Desde el frente de la casa', () => lado(1, m()), n => con(o => { o.y = mil(o.y + n - lado(1, o)); }, 'cambió de sitio.'), true),
          campoMedida('pl-mw', 'Ancho', () => m().w, n => medir('w', n)), campoMedida('pl-md', 'Fondo', () => m().d, n => medir('d', n))),
        eleccion('pl-mg', 'La espalda va hacia', ESPALDA.map((t, i) => [i, t]), () => m().giro, v => con(o => { o.giro = Number(v); }, 'se giró.')),
        elem('div', { className: 'pl-fila' }, boton('pl-mgirar', 'Girar', () => con(o => { o.giro = (o.giro + 1) % 4; }, 'se giró.')),
          boton('pl-mq', 'Quitar mueble', () => { const n = nombreMueble(m(), muebles()); ponerMuebles(muebles().filter(o => o !== m()), `${n}: se quitó. Con Deshacer lo recuperas.`); })));
    }
    const tipo = elem('select', { id: 'pl-mt' }, ...Object.entries(MUEBLES).map(([k, { n }]) => new Option(n, k)));
    piezas.push(elem('fieldset', {}, elem('legend', { textContent: 'Agregar' }), elem('div', { className: 'pl-campos dos-campos' }, elem('label', {}, 'Qué mueble', tipo),
      boton('pl-ma', 'Agregar mueble', () => {
        const k = tipo.value, { w, d } = MUEBLES[k], id = [...Array(MAX.muebles + 1).keys()].map(i => 'm' + (MUEBLES_HOY.length + 1 + i)).find(i => !muebles().some(o => o.id === i)), antes = mueble;
        const libre = [3, 2.5, 3.5, 4, 2, 1.5, 4.5].flatMap(y => [4.6, 5, 4.3].map(x => ({ id, tipo: k, x, y, w, d, giro: 2 }))), l = o => [...muebles(), o];
        const q = libre.find(o => !avisosMueble(o, l(o), paredes(), anexos(), deAfuera()).some(t => !t.startsWith('El fregadero'))) ?? libre[0];
        mueble = id;
        if (!ponerMuebles(l(q), `${MUEBLES[k].n}: en la sala. Arrastra en el plano hasta su sitio.`)) { mueble = antes; dibujar(); }
      }))), elem('div', { className: 'pl-fila' }, boton('pl-mh', 'Dejar los muebles como hoy', () => { mueble = null; ponerMuebles(MUEBLES_HOY, 'Los muebles quedaron como hoy.'); })));
    $('pl-detalle').replaceChildren(...piezas);
  }
  function armarAcabados() {
    campos = [];
    if (espacio === ANEXOS && !anexos().some(z => z.cerrada)) espacio = 'sala';
    const a = () => acabados()[espacio] ?? {}, con = (o, mensaje) => ponerAcabados({ ...acabados(), [espacio]: { ...a(), ...o } }, `${nombreEspacio(espacio)}: ${mensaje}`), nombres = o => Object.entries(o).map(([k, [n]]) => [k, n]);
    const resumen = elem('p'), deAnexos = espacio === ANEXOS;
    campos.push(() => {
      const m = deAnexos ? null : medirEspacio(repartir(paredes()), paredes(), ESPACIOS.findIndex(e => e.id === espacio), a().azulejo);
      resumen.textContent = m ? `${textoMedida(m.piso)} m² de piso y ${textoMedida(m.pintar)} m² de pared de hoy para pintar${m.azulejo ? `, más ${textoMedida(m.azulejo)} m² de azulejo` : ''}.` : 'El piso es el mismo en todas las ampliaciones con paredes.';
    });
    const piso = eleccion('pl-ep', 'Piso', nombres(PISOS), () => a().piso ?? 'hoy', v => con({ piso: v }, `piso ${PISOS[v][0].toLowerCase()}.`));
    if (deAnexos) piso.querySelector('option').textContent = 'Baldosa clara';
    $('pl-detalle').replaceChildren(
      eleccion('pl-es', 'Cuarto', [...ESPACIOS.map(e => [e.id, e.nombre]), ...(anexos().some(z => z.cerrada) ? [[ANEXOS, nombreEspacio(ANEXOS)]] : [])], () => espacio, v => { espacio = v; dibujar(); decir(); return true; }),
      resumen, piso,
      ...(deAnexos ? [] : [
        ...(a().piso ? [eleccion('pl-eq', 'El piso de hoy', [['no', 'Se queda debajo'], ['si', 'Se quita antes']], () => a().quitar ? 'si' : 'no', v => con({ quitar: v === 'si' }, v === 'si' ? 'el piso de hoy se quita.' : 'el piso de hoy se queda debajo.'))] : []),
        eleccion('pl-ec', 'Pintura de las paredes', nombres(PINTURAS), () => a().pared ?? 'hoy', v => con({ pared: v }, `pintura ${PINTURAS[v][0].toLowerCase()}.`)),
        campoMedida('pl-ez', 'Azulejo en las paredes hasta (0 es sin azulejo)', () => a().azulejo ?? 0, n => { if (n > AZULEJO_MAX) { malo($('pl-ez'), `El azulejo llega como mucho a ${textoMedida(AZULEJO_MAX)} m.`); return; } con({ azulejo: n }, n ? `azulejo hasta ${textoMedida(n)} m.` : 'sin azulejo.'); })]),
      elem('div', { className: 'pl-fila' }, boton('pl-et', 'Este piso en toda la casa', () => ponerAcabados({ ...acabados(), ...pisoEnTodo(a().piso) }, `Toda la casa: piso ${PISOS[a().piso ?? 'hoy'][0].toLowerCase()}.`))),
      eleccion('pl-em', 'Meseta de la cocina', nombres(MESETAS), () => acabados().meseta ?? 'hoy', v => ponerAcabados({ ...acabados(), meseta: v }, `Meseta: ${MESETAS[v][0].toLowerCase()}.`)),
      elem('div', { className: 'pl-fila' }, boton('pl-eh', 'Dejar los acabados como hoy', () => ponerAcabados({}, 'Los acabados quedaron como hoy.'))));
  }
  const AYUDA_TECHO = 'Elige la lámina, las carriolas o el alto de atrás.';
  function armarTecho() {
    campos = [];
    const con = (o, mensaje) => ponerTecho({ ...techo(), ...o }, mensaje), resumen = elem('p'), avisos = elem('ul', { className: 'pl-avisos' });
    campos.push(() => {
      const t = techo();
      resumen.textContent = `La lámina y las carriolas se cambian en la casa, el portal y la terraza. Atrás la pared llega a ${textoMedida(t.atras)} m y el techo queda con ${(pendienteAtras(t) * 100).toFixed(1)} % de caída.`;
      avisos.replaceChildren(...avisosTecho(t).map(a => elem('li', { textContent: a })));
    });
    $('pl-detalle').replaceChildren(resumen, avisos,
      eleccion('pl-tl', 'Lámina', Object.entries(LAMINAS).map(([k, [n]]) => [k, n]), () => techo().lamina, v => con({ lamina: v }, `Techo: ${LAMINAS[v][0]}.`)),
      eleccion('pl-tc', 'Carriolas', [['no', 'Las de hoy'], ['si', 'Nuevas']], () => techo().carriolas ? 'si' : 'no', v => con({ carriolas: v === 'si' }, 'Carriolas cambiadas.')),
      campoMedida('pl-ta', `Alto de la pared de atrás (hoy ${textoMedida(TECHO_HOY.atras)})`, () => techo().atras, n => con({ atras: n }, 'Alto de atrás cambiado.')),
      elem('div', { className: 'pl-fila' }, boton('pl-tq', 'Dejar el techo como hoy', () => ponerTecho(TECHO_HOY, 'El techo quedó como hoy.'))));
  }
  function armarAnexo(z0) {
    campos = [];
    const z = anexoSel, con = (f, mensaje) => ponerAnexos(anexos().map(o => { if (o !== z()) return o; const c = copiar(o); return f(c) ?? c; }), mensaje);
    const toca = lado => tramos(anexos(), anexos().indexOf(z())).some(t => t.lado === lado && t.contra);
    const lados = Object.entries(LADOS);
    // Al cambiar una medida se queda fijo el lado que topa con la casa
    const largo = (a, b, lado) => n => con(o => { if (toca(lado)) o[a] = r2(o[b] - n); else o[b] = r2(o[a] + n); return acomodar(o); }, 'Medida cambiada.');
    const mover = (a, b) => n => con(o => { o[b] = r2(n + o[b] - o[a]); o[a] = n; }, 'Ampliación movida.');
    const nombre = elem('input', { id: 'pl-an', type: 'text', maxLength: 30, autocomplete: 'off' });
    campos.push(() => { nombre.value = z().nombre; });
    nombre.addEventListener('change', () => { const n = nombre.value.trim(); if (n) con(o => { o.nombre = n; }, 'Nombre cambiado.'); else { nombre.value = z().nombre; avisar('El nombre no puede quedar vacío; sigue el de antes.'); } });
    const resumen = elem('p'), avisos = elem('ul', { className: 'pl-avisos' });
    campos.push(() => {
      const o = z(), i = anexos().indexOf(o);
      resumen.textContent = `${textoMedida((o.xb - o.xa) * (o.yb - o.ya))} m² por fuera. El techo va de ${textoMedida(o.alto)} m en el lado bajo a ${textoMedida(altoMayor(o))} m en el lado alto.${pisoDe(o) < 0 ? ` Piso ${textoMedida(-pisoDe(o))} m más bajo que la casa.` : ''}`;
      avisos.replaceChildren(...avisosAnexo(anexos(), i, deAfuera()).map(t => elem('li', { textContent: t })));
    });
    const piezas = [resumen, avisos, elem('label', {}, 'Nombre', nombre),
      eleccion('pl-ac', 'Tipo', [['si', 'Cerrada (cuarto, baño)'], ['no', 'Abierta (terraza, garaje)']], () => z().cerrada ? 'si' : 'no', v => con(o => {
        o.cerrada = v === 'si';
        if (!o.cerrada) o.huecos = o.huecos.filter(h => pasos([{ ...o, huecos: [h] }]).length); // solo quedan las puertas hacia la casa
      }, v === 'si' ? 'Ahora lleva paredes.' : 'Ahora es abierta: se quitaron sus paredes y ventanas.')),
      elem('div', { className: 'pl-campos' },
        campoMedida('pl-aw', 'Ancho', () => z().xb - z().xa, largo('xa', 'xb', 'der')), campoMedida('pl-af', 'Fondo', () => z().yb - z().ya, largo('ya', 'yb', 'atras')),
        campoMedida('pl-ah', 'Alto en lo bajo', () => z().alto, n => con(o => { o.alto = n; }, 'Alto cambiado.'))),
      elem('div', { className: 'pl-campos dos-campos' },
        campoMedida('pl-ax', 'Desde la esquina izquierda (con signo menos, más a la izquierda)', () => z().xa, mover('xa', 'xb'), true), campoMedida('pl-ay', 'Desde el frente (con signo menos, hacia la calle)', () => z().ya, mover('ya', 'yb'), true)),
      eleccion('pl-ad', 'El techo bota el agua hacia', lados, () => z().cae, v => con(o => { o.cae = v; }, 'Caída del techo cambiada.')),
      ...(z0.cerrada ? [eleccion('pl-at', 'Paredes', [['bloque6', TIPOS.bloque6[0]], ['bloque4', TIPOS.bloque4[0]]], () => z().tipo, v => con(o => { o.tipo = v; }, 'Material cambiado.'))] : [])];
    let np = 0, nv = 0;
    z0.huecos.forEach((h, i) => {
      const que = h.puerta ? `Puerta ${++np}` : `Ventana ${++nv}`, hueco = () => z().huecos[i], cambiarHueco = (f, m) => con(o => { f(o.huecos[i]); }, `${que}: ${m}`);
      piezas.push(elem('fieldset', {}, elem('legend', { textContent: que }), eleccion(`pl-a${i}l`, 'Lado', lados, () => hueco().lado, v => cambiarHueco(o => { o.lado = v; }, 'cambió de lado.')),
        elem('div', { className: 'pl-campos' },
          campoMedida(`pl-a${i}a`, 'Empieza en', () => hueco().a, v => cambiarHueco(o => { o.b = r2(v + o.b - o.a); o.a = v; }, 'cambió de sitio.')),
          campoMedida(`pl-a${i}w`, 'Ancho', () => hueco().b - hueco().a, v => cambiarHueco(o => { o.b = r2(o.a + v); }, 'ancho cambiado.')),
          ...(h.puerta ? [] : [campoMedida(`pl-a${i}h`, 'Alto', () => hueco().arriba - hueco().abajo, v => cambiarHueco(o => { o.arriba = r2(o.abajo + v); }, 'alto cambiado.')),
            campoMedida(`pl-a${i}y`, 'Desde el piso', () => hueco().abajo, v => cambiarHueco(o => { o.arriba = r2(v + o.arriba - o.abajo); o.abajo = v; }, 'altura cambiada.'))]),
          boton(`pl-a${i}q`, 'Quitar', () => con(o => { o.huecos.splice(i, 1); }, `${que}: quitada.`), `Quitar ${que}`))));
    });
    // Busca el primer sitio donde cabe, empezando por el lado que más sirve
    const agregarHueco = (puerta, orden) => {
      if (z().huecos.length >= MAX.huecos) { avisar('Ya hay 20 puertas y ventanas en esta ampliación.'); return; }
      const w = puerta ? 0.9 : 1;
      for (const lado of orden) { const [l0, l1] = rango(z(), lado);
        for (let a = 0.3; a + w <= l1 - l0 - 0.1; a = r2(a + 0.1)) {
          const h = { lado, a, b: r2(a + w), abajo: puerta ? 0 : 1, arriba: puerta ? 2.10 : 2, puerta }, nueva = anexos().map(o => o === z() ? { ...o, huecos: [...o.huecos, h] } : o);
          if (!problemaAnexos(nueva, paredes(), deAfuera())) { const n = z().huecos.length; ponerAnexos(nueva, `${puerta ? 'Puerta' : 'Ventana'} agregada. Lado: ${LADOS[lado]}.`); $(`pl-a${n}l`)?.focus(); return; }
        } }
      avisar(`No hay espacio para otra ${puerta ? 'puerta' : 'ventana'}.`);
    };
    const orden = casa => Object.keys(LADOS).sort((p, q) => casa * (toca(q) - toca(p)));
    piezas.push(elem('div', { className: 'pl-fila' }, boton('pl-ap', 'Agregar puerta', () => agregarHueco(true, orden(1))),
      ...(z0.cerrada ? [boton('pl-av', 'Agregar ventana', () => agregarHueco(false, orden(-1)))] : []),
      boton('pl-aq', 'Quitar ampliación', () => ponerAnexos(anexos().filter(o => o !== z()), `${z().nombre}: quitada. Con Deshacer la recuperas.`))));
    $('pl-detalle').replaceChildren(...piezas);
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
    if (!w) { panel.replaceChildren(elem('p', { textContent: 'Gris: pared de hoy. Verde con borde: lo que se construye. Rojo a rayas: lo que se tumba. Celeste con raya: ventana. Café claro: puerta. Raya café: límite del terreno. El signo ≈ marca una medida estimada: confírmala con cinta antes de comprar.' })); return; }
    const x = enX(w), piezas = [];
    const campo = (id, texto, valor, alCambiar) => campoMedida(id, texto, () => valor(elegida()), alCambiar);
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
  $('pl-pared').addEventListener('change', e => { sel = e.target.value || null; dibujar(); if (elegida() || anexoSel() || sel === 'muebles' || sel === 'acabados') decir(); else avisar(sel === 'techo' ? AYUDA_TECHO : ''); });
  $('pl-agregar').addEventListener('click', () => {
    const usados = paredes().map(w => Number(/^n(\d+)$/.exec(w.id)?.[1] ?? 0)), n = Math.max(0, ...usados) + 1;
    if (paredes().length >= MAX.paredes) { avisar('Ya hay 100 paredes.'); return; }
    const antes = sel, id = 'n' + n, nueva = y => [...paredes(), { id, nombre: `Pared nueva ${n}`, xa: 4.00, ya: y, xb: 6.00, yb: y, huecos: [], estimada: false }];
    const y = [3, 2.5, 3.5, 2, 4, 1.5, 4.5, 1, 5, 5.5, 6].find(q => !problema(nueva(q))) ?? 3; // el primer sitio libre en la sala
    sel = id;
    if (!ponerParedes(nueva(y), 'Pared nueva de 2.00 m en la sala. Arrástrala a su sitio y estírala por los puntos.')) sel = antes;
  });
  $('pl-techo').addEventListener('click', () => { sel = 'techo'; dibujar(); $('pl-tl').focus(); avisar(AYUDA_TECHO); });
  $('pl-muebles').addEventListener('click', () => { sel = 'muebles'; dibujar(); $('pl-mu').focus(); decir(); });
  $('pl-acabados').addEventListener('click', () => { sel = 'acabados'; dibujar(); $('pl-es').focus(); decir(); });
  // Cuarto de partida: pegado atrás a la derecha de la terraza; si no cabe, otros sitios libres
  $('pl-ampliar').addEventListener('click', () => {
    let n = 1; while (anexos().some(z => z.id === 'a' + n)) n++;
    const antes = sel, id = 'a' + n;
    if (anexos().length >= MAX.anexos) { avisar('Ya hay 20 ampliaciones.'); return; }
    const nueva = (xa, ya, xb, yb, cae, huecos) => [...anexos(), { id, nombre: `Anexo ${n}`, cerrada: true, tipo: 'bloque6', xa, ya, xb, yb, alto: 2.5, cae, huecos }];
    const p = (lado, a) => ({ lado, a, b: r2(a + 0.9), abajo: 0, arriba: 2.10, puerta: true }), v = (lado, a) => ({ lado, a, b: r2(a + 1), abajo: 1, arriba: 2, puerta: false });
    const atras = r2(FONDO_CASA), pegado = Array.from({ length: 28 }, (_, k) => p('frente', r2(0.3 + k * 0.1)));
    const pegados = [...pegado.map(h => nueva(5.56, atras, 9.56, 16.4, 'atras', [h, v('atras', 0.5)])), nueva(5.56, atras, 9.56, 16.4, 'atras', [p('der', 1), v('atras', 0.5)])];
    const sueltos = [5, 9, 13, 17, 21].flatMap(d => [[5.56, 12.9 + d], [0, 12.9 + d]].map(([x, y]) => nueva(x, r2(y), r2(x + 4), r2(y + 3.5), 'atras', [p('frente', 0.5), v('atras', 0.5)])));
    const libre = [...pegados, ...sueltos].find(l => !problemaAnexos(l, paredes(), deAfuera()));
    if (!libre) { avisar('No encontré un sitio libre. Mueve o quita otra ampliación primero.'); return; }
    sel = 'anexo:' + id;
    if (!ponerAnexos(libre, 'Cuarto de 4.00 por 3.50 m: arrástralo, o estíralo por los puntos.')) sel = antes;
  });
  $('pl-deshacer').addEventListener('click', () => {
    if (!historia.length) return;
    soltarTodo();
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
      if (!p.renglones.length) tabla.append(elem('tbody', {}, elem('tr', {}, elem('td', { colSpan: 3, textContent: 'Todavía no hay cambios. Haz uno en el plano y aquí sale la lista.' }))));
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
    if (p.d.ampliado) notas.push('Revisa con el ingeniero el precio de las bases, columnas y vigas: suele ser una parte grande del costo.', 'No incluye relleno ni nivelar el terreno.');
    if (p.d.destechar) notas.push('Si cambias la lámina o las carriolas, se cuenta todo el techo: casa, portal y terraza. Si solo levantas atrás, se cuenta solo esa parte.');
    if (p.renglones.some(q => q.id.startsWith('mu-'))) notas.push('Si un mueble o aparato ya lo tienes, ponle precio 0. Cambiarle el tamaño a uno de hoy cuenta como comprar otro.');
    if (p.d.repintar || p.d.azulejo) notas.push('La pintura y el azulejo no descuentan las puertas y ventanas de afuera: sobra un poco.');
    if (activa()?.ventanas.length) notas.push('Los cambios de las ventanas de hoy no están en esta lista.');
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
  const actual = () => presupuesto(paredes(), datos.precios, rend(), anexos(), activa()?.techo, activa()?.muebles, activa()?.acabados);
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
    const fila = (nombre, id, lista, zs = [], t = null, mu = null, ac = null) => {
      const p = presupuesto(lista, datos.precios, rend(), zs, t, mu, ac), cm = cambiosMuebles(mu), cuartos = ESPACIOS.filter(e => ac?.[e.id]).length, nueva = Object.values(p.d.nueva).reduce((a, b) => a + b, 0);
      const b = boton('ir-' + (id || 'hoy'), nombre, () => elegir(id)); b.setAttribute('aria-pressed', String((datos.activa ?? '') === id));
      return elem('tr', {}, elem('th', { scope: 'row' }, b), elem('td', {}, id ? `Pared nueva: ${nueva.toFixed(1)} m²` : '–', ...(id ? [elem('br'), `Tumbada: ${p.d.tumbada.toFixed(1)} m²`] : []), ...(zs.length ? [elem('br'), `Ampliación: ${p.d.ampliado.toFixed(1)} m²`] : []), ...(t ? [elem('br'), `Techo: ${LAMINAS[t.lamina][0].toLowerCase()}${t.carriolas ? ', carriolas nuevas' : ''}${t.atras > TECHO_HOY.atras ? `, atrás a ${textoMedida(t.atras)} m` : ''}`] : []), ...(mu ? [elem('br'), `Muebles: ${[[cm.nuevos, 'nuevo'], [cm.quitados, 'quitado'], [cm.mudados, 'movido']].filter(q => q[0].length).map(([l, q]) => cuantas(l.length, q)).join(', ')}`] : []), ...(cuartos ? [elem('br'), `Acabados: ${cuantas(cuartos, 'cuarto')}`] : []), ...(ac?.meseta ? [elem('br'), `Meseta: ${MESETAS[ac.meseta][0].toLowerCase()}`] : [])), elem('td', { textContent: id ? textoTotal(p) : '–' }));
    };
    $('pl-lista').replaceChildren(fila('Casa de hoy', '', HOY), ...datos.propuestas.map(p => fila(p.nombre, p.id, p.paredes, p.anexos, p.techo, p.muebles, p.acabados)));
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
      const r = leer(crudo), caben = r.propuestas.slice(0, MAX.propuestas - datos.propuestas.length), sobran = r.descartadas + r.propuestas.length - caben.length;
      cambiar(() => {
        for (const p of caben) datos.propuestas.push({ ...p, id: nuevoId(), nombre: nombreLibre(p.nombre.slice(0, 36)) }); // nunca reemplaza una de aquí
        datos.precios = { ...r.precios, ...datos.precios }; datos.rendimientos = { ...r.rendimientos, ...datos.rendimientos };
      }, `${caben.length === 1 ? 'Se trajo' : 'Se trajeron'} ${cuantas(caben.length, 'propuesta')}${sobran ? ` y ${sobran === 1 ? 'una no se pudo' : `${sobran} no se pudieron`} traer` : ''}. Tus precios se mantienen.`);
    } catch (err) { avisar(err.message); }
  });

  // ---- Pestañas, abrir y cerrar ----
  function irAPestana(p) {
    pestana = p;
    for (const b of dialogo.querySelectorAll('[data-pestana]')) b.setAttribute('aria-pressed', String(b.dataset.pestana === p));
    for (const s of dialogo.querySelectorAll('[data-hoja]')) s.hidden = s.dataset.hoja !== p;
  }
  for (const b of dialogo.querySelectorAll('[data-pestana]')) b.addEventListener('click', () => { irAPestana(b.dataset.pestana); dibujar(); avisar(''); });
  addEventListener('resize', () => { if (dialogo.open && !gesto) dibujarPlano(); });
  $('b-planificar').addEventListener('click', () => { irAPestana(pestana); dialogo.showModal(); dibujar(); });
  $('pl-ver').addEventListener('click', () => dialogo.close());
  dialogo.addEventListener('close', () => { soltarTodo(); ver(nombreActivo(), sel === 'techo'); });
  // Otra pestaña del navegador guardó cambios: se toman esos, para no pisarlos
  addEventListener('storage', e => { if (e.key !== CLAVE && e.key !== null) return; soltarTodo(); historia.length = 0; cargar(); aplicarTodo(); dibujar(); });

  cargar(); aplicarTodo(); dibujar();
  return {
    abierto: () => dialogo.open,
    // Los dos acabados rápidos del visor. Devuelven el mensaje
    ponerPiso: k => { if (!ponerAcabados({ ...acabados(), ...pisoEnTodo(k) }, `Piso de toda la casa: ${PISOS[k][0].toLowerCase()}. Guardado en Planificar.`)) aplicarTodo(); return $('pl-aviso').textContent; },
    ponerMeseta: k => { if (!ponerAcabados({ ...acabados(), meseta: k }, `Meseta: ${MESETAS[k][0].toLowerCase()}. Guardada en Planificar.`)) aplicarTodo(); return $('pl-aviso').textContent; },
    nombre: nombreActivo,
    // El panel Ventanas cambió algo: se guarda en la propuesta activa, o en una nueva
    guardarVentanas() {
      const cambios = ventanas.leer(), nueva = !activa() && cambios.length > 0;
      if (!activa() && !nueva) return '';
      if (nueva && datos.propuestas.length >= MAX.propuestas) { ventanas.poner([]); return ' No se cambió: ya hay 50 propuestas. Borra una en Planificar.'; }
      recordar();
      editable().ventanas = cambios;
      const bien = guardar(); dibujar();
      return (nueva ? ` Guardado en "${nombreActivo()}".` : '') + (bien ? '' : ' Ojo: no se pudo guardar en este equipo.');
    },
  };
}
