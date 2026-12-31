// Visor interactivo de la casa: girar con el dedo o el mouse, quitar el techo y caminar por dentro. Pensado primero para iPhone
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { escena, techo, VISTAS, ACABADOS, pisoReal, paredes, levantar, levantarTabiques, levantarAnexos, ponerLamina, cuartosNuevos, cabe, luces, CUARTOS } from './frente.js';
import { crearPlanificador } from './planificador.js';
import { crearFoto } from './foto.js';
import { cielo } from './materiales.js';

const lienzo = document.getElementById('lienzo');
const r = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true });
r.setPixelRatio(Math.min(devicePixelRatio, 2));
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping;
// El cielo alumbra y se refleja en vidrios, zinc y losa
function ponerCielo() {
  const horno = new THREE.PMREMGenerator(r);
  escena.environment = horno.fromEquirectangular(cielo).texture;
  horno.dispose();
}
ponerCielo();
const foto = crearFoto(r, escena, luces);

const camara = new THREE.PerspectiveCamera(50, 1, 0.05, 800);
const orbita = new OrbitControls(camara, lienzo);
orbita.enableDamping = true;
orbita.maxPolarAngle = Math.PI / 2 - 0.02; // no bajar del suelo
orbita.minDistance = 2; orbita.maxDistance = 400;
orbita.enablePan = false; // con dos dedos el iPhone corría el centro y se perdía la casa

let sucio = true, lentos = 0, quieta = 0; // quieta: segundos sin moverse
const pintar = sombras => { sucio = true; foto.soltar(sombras !== false); };
const pintarCamara = () => pintar(false); // la casa no cambió: las sombras sirven
orbita.addEventListener('change', pintarCamara);

function tamaño() {
  const w = innerWidth, h = innerHeight;
  r.setSize(w, h, false);
  camara.aspect = w / h;
  camara.updateProjectionMatrix();
  pintar();
}
addEventListener('resize', tamaño);
document.addEventListener('visibilitychange', pintar); // al volver de otra app
lienzo.addEventListener('webglcontextrestored', () => { ponerCielo(); pintar(); });
tamaño();

const estado = document.getElementById('estado');
const avisar = texto => { estado.textContent = texto; };

const NOMBRES = { '': 'Afuera', '#interior': 'Desde arriba, sin techo', '#terreno': 'Terreno' };
const bVistas = document.querySelectorAll('button[data-vista]');
function irA(clave) {
  salirDeCaminar();
  for (const b of bVistas) b.setAttribute('aria-pressed', String(b.dataset.vista === clave));
  const [fov, desde, hacia] = VISTAS[clave];
  camara.fov = Math.max(fov, 40); camara.updateProjectionMatrix(); // en el celular vertical hace falta más campo
  camara.position.set(...desde);
  orbita.target.set(...hacia);
  // Las vistas se encuadraron en 16:9; en una pantalla más angosta la cámara se aleja para que la casa quepa entera
  const tan = g => Math.tan(THREE.MathUtils.degToRad(g / 2));
  const alejar = Math.max(1, tan(fov) * (16 / 9) / (tan(camara.fov) * camara.aspect));
  camara.position.sub(orbita.target).multiplyScalar(alejar).add(orbita.target);
  orbita.update();
  pintar();
}

// Techo
const bTecho = document.getElementById('b-techo');
function ponerTecho(visible) {
  techo.visible = visible;
  bTecho.setAttribute('aria-pressed', String(!visible));
  pintar();
}
bTecho.addEventListener('click', () => { ponerTecho(!techo.visible); avisar(`${techo.visible ? 'Con techo' : 'Sin techo'}. ${caminando ? AYUDA_CAMINAR : AYUDA_LIBRE}`); });

// Caminar: altura de los ojos 1.60; mirar arrastrando; moverse con los botones o con las flechas / WASD
// shortcut: sin choques con las paredes; se puede atravesarlas
const OJOS = 1.6, PASO = 1.4, GIRO = 1.6; // m/s y rad/s
const AYUDA_LIBRE = 'Arrastra o usa las flechas para girar y acercar.';
const AYUDA_CAMINAR = 'Caminando: muévete con las flechas y arrastra para mirar. Toca Caminar para salir.';
let caminando = false, rumbo = 0, cabeceo = 0;
const mando = { adelante: 0, atras: 0, izq: 0, der: 0 };
const pad = document.getElementById('pad');
const bCaminar = document.getElementById('b-caminar');

function entrarACaminar() {
  caminando = true;
  orbita.enabled = false;
  camara.position.set(5.0, OJOS, -0.5); // recién entrando a la sala, mirando hacia el arco
  rumbo = 0; cabeceo = 0;
  camara.fov = 60; camara.updateProjectionMatrix();
  ponerTecho(true);
  bCaminar.setAttribute('aria-pressed', 'true');
  for (const b of bVistas) b.setAttribute('aria-pressed', 'false');
  avisar(AYUDA_CAMINAR);
  pintar();
}
function salirDeCaminar() {
  if (!caminando) return;
  caminando = false;
  orbita.enabled = true;
  for (const k in mando) mando[k] = 0;
  bCaminar.setAttribute('aria-pressed', 'false');
}
bCaminar.addEventListener('click', () => (caminando ? irA('') : entrarACaminar()));

// Mirar arrastrando (dedo o mouse) mientras se camina
let arrastre = null;
lienzo.addEventListener('pointerdown', e => { if (caminando && !arrastre) { arrastre = [e.clientX, e.clientY, e.pointerId]; lienzo.setPointerCapture(e.pointerId); } });
lienzo.addEventListener('pointermove', e => {
  if (!caminando || !arrastre || e.pointerId !== arrastre[2]) return;
  rumbo += (e.clientX - arrastre[0]) * 0.005;
  cabeceo = Math.max(-1.2, Math.min(1.2, cabeceo - (e.clientY - arrastre[1]) * 0.005));
  arrastre = [e.clientX, e.clientY, e.pointerId];
  pintarCamara();
});
for (const ev of ['pointerup', 'pointercancel']) lienzo.addEventListener(ev, e => { if (arrastre?.[2] === e.pointerId) arrastre = null; });

// Botones del pad: se mantienen apretados
for (const b of pad.querySelectorAll('button[data-mando]')) {
  const k = b.dataset.mando;
  const soltar = () => { mando[k] = 0; };
  b.addEventListener('pointerdown', e => { e.preventDefault(); mando[k] = 1; b.setPointerCapture(e.pointerId); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, soltar);
  b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); mando[k] = 1; } });
  b.addEventListener('keyup', soltar);
  b.addEventListener('blur', soltar);
  b.addEventListener('click', e => { if (e.detail === 0) mover(k, 0.35); }); // VoiceOver y teclado mandan click sin presión: un paso fijo
}
// Mueve según el botón k durante t segundos: caminando avanza o gira; en la vista libre gira alrededor o acerca
function mover(k, t) {
  const signo = k === 'adelante' || k === 'der' ? 1 : -1;
  if (caminando) {
    if (k === 'izq' || k === 'der') rumbo += signo * GIRO * t;
    else { camara.position.x += Math.sin(rumbo) * signo * PASO * t; camara.position.z -= Math.cos(rumbo) * signo * PASO * t; }
  } else {
    const d = camara.position.clone().sub(orbita.target);
    if (k === 'izq' || k === 'der') d.applyAxisAngle(new THREE.Vector3(0, 1, 0), signo * GIRO * t);
    else d.setLength(THREE.MathUtils.clamp(d.length() * (1 - signo * 0.9 * t), orbita.minDistance, orbita.maxDistance));
    camara.position.copy(orbita.target).add(d);
    orbita.update();
  }
  pintarCamara();
}
const TECLAS = { ArrowUp: 'adelante', KeyW: 'adelante', ArrowDown: 'atras', KeyS: 'atras', ArrowLeft: 'izq', KeyA: 'izq', ArrowRight: 'der', KeyD: 'der' };
addEventListener('keydown', e => {
  if (planificador.abierto()) return;
  if (e.key === 'Escape' && caminando) { if (pad.contains(document.activeElement)) bCaminar.focus(); irA(''); return; }
  if (!TECLAS[e.code] || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('#pad button, select, summary')) return;
  e.preventDefault(); mando[TECLAS[e.code]] = 1;
});
addEventListener('keyup', e => { if (TECLAS[e.code]) mando[TECLAS[e.code]] = 0; });
addEventListener('blur', () => { for (const k in mando) mando[k] = 0; }); // tecla soltada en otra ventana

// Vistas fijas
for (const b of document.querySelectorAll('button[data-vista]')) b.addEventListener('click', () => {
  irA(b.dataset.vista);
  ponerTecho(b.dataset.vista !== '#interior');
  avisar(`${NOMBRES[b.dataset.vista]}. ${AYUDA_LIBRE}`);
});

// Acabados para probar: color, aspereza (0 brillante, 1 mate) y brillo metálico
const OPCIONES = {
  piso: {
    'Como está hoy': null, 'Porcelanato claro': [0xeeebe4, 0.2, 0], 'Porcelanato gris': [0x9a9893, 0.25, 0],
    'Madera (vinil o laminado)': [0x9b6b43, 0.6, 0], 'Microcemento': [0xb7b2a8, 0.85, 0], 'Resina epóxica gris': [0x8d9296, 0.08, 0.1],
  },
  meseta: {
    'Losa gris actual': [0xa7adb3, 0.5, 0], 'Granito negro': [0x2b2b2d, 0.15, 0], 'Cuarzo blanco': [0xf2f0ea, 0.15, 0],
    'Madera': [0x8a5a35, 0.55, 0], 'Acero inoxidable': [0xc4c8cc, 0.3, 0.3],
  },
};
for (const [parte, lista] of Object.entries(OPCIONES)) {
  const sel = document.getElementById('s-' + parte);
  for (const nombre of Object.keys(lista)) sel.add(new Option(nombre, nombre));
  sel.addEventListener('change', () => {
    if (parte === 'piso') pisoReal.visible = lista[sel.value] === null;
    const [color, aspereza, metal] = lista[sel.value] ?? [0xd9d2c4, 0.45, 0];
    Object.assign(ACABADOS[parte], { roughness: aspereza, metalness: metal });
    ACABADOS[parte].color.setHex(color);
    avisar(`${parte === 'piso' ? 'Piso' : 'Meseta de la cocina'}: ${sel.value}.`);
    pintar();
  });
}

// Ventanas: mover de a 10 cm, quitar y devolver. Izquierda y derecha son vistas desde afuera
// shortcut: no se revisa si la ventana cae sobre una pared de adentro
const lista = paredes.flatMap(p => p.ventanas.map(v => ({ p, v, hoy: { ...v } })));
const sVentana = document.getElementById('s-ventana'), bQuitar = document.getElementById('b-quitar'), hVentanas = document.getElementById('h-ventanas');
lista.forEach(({ v }, i) => sVentana.add(new Option(v.nombre, i)));
const marca = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 0.12)), new THREE.LineBasicMaterial({ color: 0xff7a00, depthTest: false }));
marca.renderOrder = 1; marca.visible = false;
const elegida = () => lista[sVentana.value];
const metros = n => n.toFixed(2) + ' m';
function marcar() {
  const { p, v } = elegida();
  p.nodo.add(marca);
  marca.position.set(v.x + v.w / 2, v.y + v.h / 2, 0); marca.scale.set(v.w + 0.08, v.h + 0.08, 1);
  marca.visible = hVentanas.open;
  bQuitar.textContent = v.quitada ? 'Volver a ponerla' : 'Quitar';
  pintar();
}
// Cámara afuera, frente a la ventana elegida; del lado izquierdo mira por encima del muro y del seto
let xVista = 0; // dónde estaba la ventana al encuadrarla
function mirarVentana() {
  if (caminando) return; // que abrir el panel no lo saque de adentro
  const { p, v } = elegida();
  irA(''); ponerTecho(true);
  for (const b of bVistas) b.setAttribute('aria-pressed', 'false');
  const [lejos, alto] = v.nombre.startsWith('Izquierda') ? [5, 3.6] : v.nombre.startsWith('Atrás') ? [4, 0.3] : [5.5, 0.5];
  p.nodo.updateWorldMatrix(true, false);
  orbita.target.copy(p.nodo.localToWorld(new THREE.Vector3(v.x + v.w / 2, v.y + v.h / 2, 0)));
  camara.position.copy(p.nodo.localToWorld(new THREE.Vector3(v.x + v.w / 2, v.y + v.h / 2 + alto, lejos)));
  camara.fov = 60; camara.updateProjectionMatrix();
  // El panel tapa la mitad de abajo en el celular: se mira un poco más abajo para que la ventana quede arriba
  if (camara.aspect < 1) orbita.target.y -= 0.27 * lejos;
  xVista = v.x;
  orbita.update();
}
const decir = ({ v }, extra = '', guardado = '') => avisar(`${v.nombre}${extra}. A ${metros(v.x)} de la esquina izquierda y ${metros(v.y - (v.piso ?? 0))} del piso.${guardado}`);
hVentanas.addEventListener('toggle', () => { if (hVentanas.open) { mirarVentana(); decir(elegida()); } marcar(); });
sVentana.addEventListener('change', () => { mirarVentana(); marcar(); decir(elegida(), elegida().v.quitada ? ', quitada' : ''); });
for (const b of document.querySelectorAll('button[data-paso]')) b.addEventListener('click', () => {
  const e = elegida(), [dx, dy] = b.dataset.paso.split(',').map(Number);
  if (e.v.quitada) { avisar('Esa ventana está quitada. Vuelve a ponerla para moverla.'); return; }
  const nueva = { ...e.v, x: e.v.x + dx * 0.1, y: e.v.y + dy * 0.1 };
  if (!cabe(e.p, nueva)) { avisar('No cabe más hacia ese lado: topa con otra abertura, el techo o el borde de la pared.'); return; }
  Object.assign(e.v, nueva); levantar(e.p);
  if (Math.abs(nueva.x - xVista) > 0.8) mirarVentana(); // que no se salga de la pantalla
  marcar(); // levantar vacía la pared, también la marca
  decir(e, '', planificador.guardarVentanas());
});
bQuitar.addEventListener('click', () => {
  const e = elegida();
  if (e.v.quitada && !cabe(e.p, e.v)) { avisar('No se puede volver a poner: otra ventana ocupa ese sitio. Mueve esa primero.'); return; }
  e.v.quitada = !e.v.quitada;
  levantar(e.p); marcar();
  avisar(`${e.v.nombre}: ${e.v.quitada ? 'quitada' : 'puesta otra vez'}.${planificador.guardarVentanas()}`);
});
document.getElementById('b-restaurar').addEventListener('click', () => {
  const tapadas = ponerVentanas([]);
  avisar((tapadas ? `Las ventanas están como hoy, menos ${tapadas === 1 ? 'una: ahí hay' : tapadas + ': ahí hay'} una puerta nueva.` : 'Todas las ventanas están como hoy.') + planificador.guardarVentanas());
});
// Deja las ventanas como hoy más los cambios dados; el que ya no quepa se descarta
function ponerVentanas(cambios) {
  for (const { v, hoy } of lista) Object.assign(v, { quitada: false }, hoy);
  const tocadas = cambios.flatMap(c => lista.filter(e => e.v.nombre === c.nombre).map(e => { Object.assign(e.v, { x: c.x, y: c.y, quitada: c.quitada }); return e; }));
  for (const e of tocadas) if (!e.v.quitada && !cabe(e.p, e.v)) Object.assign(e.v, { quitada: false }, e.hoy);
  // Donde una ampliación abrió una puerta, la ventana queda quitada
  const chocan = lista.filter(({ p, v }) => !v.quitada && p.puertas.some(q => q.paso && v.x < q.x + q.w + 0.05 && v.x + v.w > q.x - 0.05));
  for (const { v } of chocan) v.quitada = true;
  paredes.forEach(levantar); marcar();
  return chocan.length;
}
const leerVentanas = () => lista.filter(({ v, hoy }) => v.quitada || Math.abs(v.x - hoy.x) > 0.001 || Math.abs(v.y - hoy.y) > 0.001).map(({ v }) => ({ nombre: v.nombre, x: v.x, y: v.y, quitada: !!v.quitada }));
// Puertas y ventanas de afuera en la planta: [x, y, x, y, es puerta, la abre una ampliación]
const esquina = new THREE.Vector3();
const enPlanta = (p, x) => { p.nodo.updateWorldMatrix(true, false); p.nodo.localToWorld(esquina.set(x, 0, -0.075)); return [esquina.x, -esquina.z]; };
const aberturas = () => paredes.flatMap(p => [...p.ventanas.filter(v => !v.quitada).map(v => [...enPlanta(p, v.x), ...enPlanta(p, v.x + v.w), false]), ...p.puertas.map(v => [...enPlanta(p, v.x), ...enPlanta(p, v.x + v.w), true, !!v.paso])]);
const planificador = crearPlanificador({
  ventanas: { leer: leerVentanas, poner: ponerVentanas }, aberturas,
  aplicar: (ws, anexos, techoNuevo) => { ponerLamina(techoNuevo?.lamina); levantarTabiques(ws); levantarAnexos(anexos); pintar(); },
  ver: (nombre, conTecho) => { irA('#interior'); ponerTecho(conTecho); avisar(`${nombre}, desde arriba y ${conTecho ? 'con' : 'sin'} techo. ${AYUDA_LIBRE}`); },
});

const reloj = new THREE.Clock(), foco = new THREE.Vector3();
r.setAnimationLoop(() => {
  const dt = Math.min(reloj.getDelta(), 0.1);
  for (const k in mando) if (mando[k]) mover(k, dt);
  if (caminando) {
    camara.position.y = OJOS;
    camara.rotation.set(cabeceo, -rumbo, 0, 'YXZ');
  } else if (orbita.update()) sucio = true;
  const [px, py] = [camara.position.x, -camara.position.z];
  foto.alumbrar(caminando && [...CUARTOS, ...cuartosNuevos].find(([xa, ya, xb, yb]) => px >= xa && px < xb && py >= ya && py < yb) || null);
  escena.fog.near = 110 + 1.5 * camara.position.length(); escena.fog.far = escena.fog.near + 500; // la bruma queda siempre más allá de la casa
  if (sucio) {
    sucio = false;
    // Celular lento: si al moverse va a menos de 28 cuadros por segundo un rato, baja la resolución una sola vez
    lentos = quieta === 0 && dt > 0.036 ? lentos + 1 : 0;
    if (lentos > 20 && r.getPixelRatio() > 1.25) { r.setPixelRatio(1.25); tamaño(); sucio = false; }
    quieta = 0;
    r.render(escena, camara);
    return;
  }
  // Al quedarse quieta, la foto con sombras suaves; cuando está lista no se dibuja más, para no gastar batería
  quieta += dt;
  if (quieta < 0.2) return;
  if (caminando) foco.set(0, 0, -3.5).applyQuaternion(camara.quaternion).add(camara.position);
  else foco.copy(orbita.target);
  foto.paso(camara, foco);
});

irA('');
avisar(planificador.nombre() === 'Casa de hoy' ? AYUDA_LIBRE : `Estás viendo: ${planificador.nombre()}. ${AYUDA_LIBRE}`);
