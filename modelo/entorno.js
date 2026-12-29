// Lo que rodea la casa, según las fotos 01 a 06: muro de bloque, malla, árboles, matas, calle y vecinos.
// shortcut: posiciones y tamaños estimados por las fotos; solo el lindero sale de medidas
import * as THREE from 'three';
import { LINDERO } from './terreno-datos.js';

const LADO_DERECHO = 9.56, CERCA_X = -2.60, FIN_MURO = -13.1, FIN_MALLA = -29.4; // cerca izquierda: x medida; dónde acaba el muro, por las fotos 02 y 05
const suelo = (x, z) => z < -12.9 ? -0.20 : x < 3.5 ? -0.10 : -0.05; // igual que las losas de césped de frente.js

let semilla = 7; // azar fijo: el entorno sale igual en cada carga
const azar = (a, b) => { semilla = (semilla * 16807) % 2147483647; return a + (b - a) * semilla / 2147483647; };

function textura(ancho, alto, metros, dibujar) {
  const lienzo = document.createElement('canvas'); lienzo.width = ancho; lienzo.height = alto;
  dibujar(lienzo.getContext('2d'));
  const t = new THREE.CanvasTexture(lienzo);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  t.repeat.set(1 / metros, 1 / metros); // las paredes extruidas traen sus UV en metros
  return t;
}
// Bloque de 0.40 x 0.20 sin repellar, trabado
export const bloqueVisto = new THREE.MeshStandardMaterial({ roughness: 0.95, map: textura(512, 512, 0.8, c => {
  c.fillStyle = '#8b8a84'; c.fillRect(0, 0, 512, 512);
  for (let f = 0; f < 4; f++) for (let i = -1; i < 2; i++) {
    const g = Math.round(azar(150, 172));
    c.fillStyle = `rgb(${g},${g - 2},${g - 9})`;
    c.fillRect(i * 256 + (f % 2) * 128 + 4, f * 128 + 4, 248, 120);
  }
}) });

export function ponerEntorno({ escena, mat, caja, malla, M }) {
  const hoja = [0x4f7a35, 0x5f8c3c, 0x3f652e].map(c => mat(c, { flatShading: true }));
  const tronco = mat(0x7d6a55), claro = mat(0xa8977c), poste = mat(0xb9b9b4), tierra = mat(0xa98f70), flor = mat(0xc22f3a), morada = mat(0x8a6fc0);
  const bola = new THREE.IcosahedronGeometry(1, 1);
  const copa = (m, x, y, z, rx, ry = rx) => {
    const o = malla(bola, m, x, y, z);
    o.scale.set(rx, ry, rx); o.rotation.y = azar(0, 6);
    return o;
  };
  const palo = (m, x, z, alto, r, y0 = suelo(x, z)) => malla(new THREE.CylinderGeometry(r * 0.7, r, alto, 8), m, x, y0 + alto / 2, z);

  // Muro de bloque a la izquierda, con columnas
  const cara = new THREE.Shape([[0, -0.2], [5.1 - FIN_MURO, -0.2], [5.1 - FIN_MURO, 1.7], [0, 1.7]].map(q => new THREE.Vector2(...q)));
  malla(new THREE.ExtrudeGeometry(cara, { depth: 0.12, bevelEnabled: false }), bloqueVisto, CERCA_X, 0, 5.1).rotation.y = Math.PI / 2;
  for (let z = 5.1; z > FIN_MURO; z -= 3.03) caja(M.bloque, CERCA_X - 0.04, -0.2, z - 0.1, CERCA_X + 0.16, 1.78, z + 0.1);

  // Malla ciclón sobre una base de concreto, desde donde acaba el muro hacia atrás
  const largo = FIN_MURO - FIN_MALLA;
  const tejido = textura(64, 64, 1, c => {
    c.strokeStyle = '#8d9291'; c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 64); c.moveTo(64, 0); c.lineTo(0, 64); c.stroke();
  });
  tejido.repeat.set(largo / 0.12, 2.0 / 0.12);
  const red = new THREE.Mesh(new THREE.PlaneGeometry(largo, 2.0), new THREE.MeshStandardMaterial({ map: tejido, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  red.position.set(CERCA_X, 1.0, (FIN_MURO + FIN_MALLA) / 2); red.rotation.y = Math.PI / 2;
  escena.add(red);
  caja(M.bloque, CERCA_X - 0.1, -0.3, FIN_MALLA, CERCA_X + 0.1, 0, FIN_MURO);
  for (let i = 0; i <= 6; i++) palo(poste, CERCA_X, FIN_MURO - 0.1 - i * (largo - 0.2) / 6, 2.3, 0.04);

  // El resto del lindero no lleva cerca: solo una raya en el suelo para saber hasta dónde llega el terreno
  const raya = mat(0xe8dfc4);
  LINDERO.forEach((a, i) => {
    const b = LINDERO[(i + 1) % LINDERO.length];
    if (a[0] === CERCA_X && b[0] === CERCA_X) return; // ese lado ya tiene muro y malla
    const corte = (-12.9 - a[1]) / (b[1] - a[1]); // el suelo cambia de nivel detrás de la casa
    const puntos = corte > 0 && corte < 1 ? [a, [a[0] + (b[0] - a[0]) * corte, -12.9], b] : [a, b];
    for (let k = 1; k < puntos.length; k++) {
      const [[xa, za], [xb, zb]] = [puntos[k - 1], puntos[k]], x = (xa + xb) / 2, z = (za + zb) / 2;
      const o = malla(new THREE.BoxGeometry(Math.hypot(xb - xa, zb - za), 0.06, 0.30), raya, x, z < -12.9 ? -0.20 : -0.05, z);
      o.rotation.y = -Math.atan2(zb - za, xb - xa);
    }
  });

  // Árbol de copa ancha: varias bolas de hojas alrededor de la punta del tronco
  const arbol = (x, z, alto, radio, bolas = 7) => {
    palo(tronco, x, z, alto * 0.7, radio * 0.09);
    const y = suelo(x, z) + alto - radio * 0.55;
    copa(hoja[2], x, y, z, radio * 0.75, radio * 0.6);
    for (let i = 0; i < bolas; i++) {
      const g = i * 2 * Math.PI / bolas, d = radio * azar(0.45, 0.6);
      copa(hoja[i % 3], x + Math.cos(g) * d, y + azar(-0.2, 0.25) * radio, z + Math.sin(g) * d, radio * azar(0.4, 0.52), radio * azar(0.32, 0.42));
    }
  };
  arbol(1.6, 9.0, 5.6, 2.5); // almendro del frente
  // Arboleda de atrás y del lado izquierdo
  for (const [x, z, alto, radio] of [[-1, -27, 9, 4], [5, -34, 10, 4.6], [-8, -25, 9, 4.2], [-9.5, -34, 11, 5], [-3, -40, 10, 4.5],
    [-9, 1, 6.5, 2.8], [13, -44, 9, 4], [28, -48, 9, 4.2], [-9, -56, 10, 4.6], [6, -58, 9, 4], [30, -75, 9, 4.2], [-8, -84, 10, 4.5], [31, -105, 9, 4]]) arbol(x, z, alto, radio);
  // Árbol seco que asoma detrás de la terraza
  palo(claro, -6.5, -20, 5, 0.16);
  for (let i = 0; i < 9; i++) {
    const r = palo(claro, -6.5, -20, 3.2, 0.05, 3.6), g = i * 0.7;
    r.rotation.set(Math.cos(g) * 0.6, 0, Math.sin(g) * 0.6);
    r.position.x -= Math.sin(g) * 0.9; r.position.z += Math.cos(g) * 0.9;
  }

  // Palmera y papayos: tronco fino y hojas que salen de la punta
  const penacho = (x, z, alto, r, hojas, largoHoja, ancho, m) => {
    palo(claro, x, z, alto, r);
    const y = suelo(x, z) + alto;
    for (let i = 0; i < hojas; i++) {
      const h = new THREE.Group();
      h.position.set(x, y, z); h.rotation.set(0, i * 2.4, 0);
      for (const [d, caida] of [[0.27, 0.12], [0.72, -0.10]]) {
        const p = new THREE.Mesh(bola, m); p.castShadow = true;
        p.scale.set(largoHoja * 0.3, 0.04, ancho); p.position.set(largoHoja * d, caida * largoHoja, 0); p.rotation.z = d < 0.5 ? 0.25 : -0.75;
        h.add(p);
      }
      escena.add(h);
    }
  };
  penacho(-10, 12, 8.5, 0.16, 11, 3.0, 0.28, hoja[1]);      // palmera del otro lado del muro
  penacho(2.3, -18.7, 2.3, 0.09, 9, 1.2, 0.32, hoja[1]);    // papayo pegado a la terraza
  penacho(-0.4, -20.6, 4.4, 0.13, 10, 1.4, 0.36, hoja[1]);  // papayo alto
  for (let i = 0; i < 5; i++) copa(hoja[2], 2.3 + Math.cos(i * 1.3) * 0.16, 1.75 - i * 0.05, -18.7 + Math.sin(i * 1.3) * 0.16, 0.10, 0.15);

  // Matas: seto entre la casa y el muro, y las del frente
  const mata = (x, z, r, alto, m = hoja[1]) => { for (let i = 0; i < 4; i++) copa(m, x + azar(-0.4, 0.4) * r, suelo(x, z) + alto * azar(0.35, 0.7), z + azar(-0.4, 0.4) * r, r * 0.65, alto * 0.4); };
  const flores = (m, x, z, r, alto, n) => { for (let i = 0; i < n; i++) copa(m, x + azar(-r, r), suelo(x, z) + alto * azar(0.55, 1.1), z + azar(-r, r), 0.045); };
  for (const z of [-0.8, -2.2, -3.6, -5.0]) mata(-1.6, z, 0.6, 2.3);
  mata(-1.8, -9.6, 0.4, 1.3); flores(flor, -1.8, -9.6, 0.4, 1.4, 12);
  mata(2.9, 2.85, 0.45, 0.6, hoja[2]); flores(morada, 2.9, 2.95, 0.45, 0.6, 14);
  mata(4.75, 2.9, 0.45, 0.95); flores(flor, 4.75, 3.0, 0.5, 1.0, 14);
  mata(8.75, 2.9, 0.3, 0.6, hoja[2]);
  mata(1.6, -18.2, 0.5, 0.6); mata(3.4, -18.4, 0.5, 0.6);

  // Hierba alta al lado derecho y detrás; se dibuja de una sola vez
  const hojas = []; // un mechón: seis hojas finas abiertas hacia afuera
  for (let i = 0; i < 6; i++) {
    const g = i * 1.05, cx = Math.cos(g), cz = Math.sin(g);
    hojas.push(cx * 0.03 - cz * 0.012, 0, cz * 0.03 + cx * 0.012, cx * 0.03 + cz * 0.012, 0, cz * 0.03 - cx * 0.012, cx * 0.13, 0.22 + 0.05 * (i % 3), cz * 0.13);
  }
  const mechon = new THREE.BufferGeometry();
  mechon.setAttribute('position', new THREE.Float32BufferAttribute(hojas, 3));
  mechon.setAttribute('normal', new THREE.Float32BufferAttribute(hojas.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); // hacia arriba: la luz pareja del suelo
  const N = 5000, hierba = new THREE.InstancedMesh(mechon, mat(0xffffff, { side: THREE.DoubleSide }), N);
  const pieza = new THREE.Object3D(), tono = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const atras = i % 2, x = atras ? azar(-2.2, 14) : azar(10.1, 14), z = atras ? azar(-29, -19) : azar(-19, 1.5);
    const e = azar(0.5, 1.3);
    pieza.position.set(x, suelo(x, z), z); pieza.rotation.y = azar(0, 6); pieza.scale.setScalar(e); pieza.updateMatrix();
    hierba.setMatrixAt(i, pieza.matrix);
    hierba.setColorAt(i, tono.set([0x7f9a55, 0x93a45e, 0xb3a86a, 0x6d8f48][i % 4]));
  }
  hierba.receiveShadow = true;
  escena.add(hierba);

  // Camino de tierra al lado derecho y calle al frente
  caja(tierra, 16.2, -0.12, -30, 19.0, -0.03, 12.2);
  caja(mat(0x77736c), -60, -0.12, 12.2, 80, -0.02, 17.5);

  // Poste de luz con sus cables hacia la casa
  palo(poste, 7.5, 12.0, 8, 0.13);
  caja(M.viga, 6.7, 7.4, 11.95, 8.3, 7.5, 12.05);
  const cable = (a, b, caida) => {
    const medio = new THREE.Vector3(...a).lerp(new THREE.Vector3(...b), 0.5); medio.y -= caida;
    escena.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(...a), medio, new THREE.Vector3(...b)), 16, 0.012, 4), M.oscuro));
  };
  palo(poste, 9.75, -0.45, 1.4, 0.03, 2.6); // bajante del medidor
  cable([7.5, 7.4, 12], [9.75, 3.95, -0.45], 1.2);
  cable([-60, 7.6, 12], [7.5, 7.5, 12], 1.5); cable([7.5, 7.5, 12], [80, 7.6, 12], 1.5);
  caja(M.oscuro, LADO_DERECHO, 1.55, -0.62, LADO_DERECHO + 0.12, 2.0, -0.35); // medidor
  caja(M.blanco, -0.32, 1.75, -3.1, 0, 2.30, -2.3); // aire acondicionado

  // Casas vecinas: rosada a la derecha y crema de tejas detrás de la malla. Solo volumen
  const vecina = (x0, z0, x1, z1, pared, tejado) => {
    caja(mat(pared), x0, -0.2, z0, x1, 2.7, z1);
    const t = malla(new THREE.ConeGeometry(Math.SQRT1_2, 1.3, 4, 1).rotateY(Math.PI / 4), mat(tejado), (x0 + x1) / 2, 3.35, (z0 + z1) / 2);
    t.scale.set(x1 - x0 + 1, 1, z1 - z0 + 1);
  };
  vecina(27, -14, 36, -5, 0xd9a3a0, 0x6d6a66);
  vecina(-22, -24, -13, -14, 0xe0cfa0, 0xa5483c);
}

