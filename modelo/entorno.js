// Lo que rodea la casa, según las fotos 01 a 06: muro de bloque, malla, árboles, matas, calle y vecinos.
// shortcut: posiciones y tamaños estimados por las fotos; solo el lindero sale de medidas
import * as THREE from 'three';
import { LINDERO } from './terreno-datos.js';
import { sueloEn } from './ampliar.js';
import { azar, bloqueVisto, corteza, tierra, follaje, fronda } from './materiales.js';

const LADO_DERECHO = 9.56, CERCA_X = -2.60, FIN_MURO = -13.1, FIN_MALLA = -29.4; // cerca izquierda: x medida; dónde acaba el muro, por las fotos 02 y 05
const suelo = (x, z) => sueloEn(x, -z);

// Devuelve despejar(zonas): esconde lo sembrado donde va una ampliación, y lo devuelve si se quita
export function ponerEntorno({ escena, mat, caja, malla: poner, M }) {
  const plantas = []; let planta = null; // cada pieza y racimo queda anotado en su planta
  const sembrar = (x, z) => plantas.push(planta = { x, z, piezas: [], racimos: [] });
  const malla = (...a) => { const o = poner(...a); planta?.piezas.push(o); return o; };
  const hoja = [0x6f9a48, 0x86ad55, 0x56803a];
  const sombraHoja = mat(0x2c4520), poste = mat(0xb9b9b4, { roughness: 0.6, metalness: 0.4 });
  const tronco = corteza, claro = corteza.clone(); claro.color.set(0xb5a68c);
  tierra.userData.liso = true;
  const flor = mat(0xc22f3a), morada = mat(0x8a6fc0);
  const esfera = new THREE.SphereGeometry(1, 14, 10), racimos = [], O = new THREE.Object3D();
  const bolita = (m, x, y, z, r, ry = r) => malla(esfera, m, x, y, z).scale.set(r, ry, r);
  // Copa: un núcleo oscuro y racimos de hojas mirando hacia afuera, repartidos en espiral. Todos se dibujan juntos al final
  const copa = (tono, x, y, z, rx, ry = rx) => {
    bolita(sombraHoja, x, y, z, rx * 0.72, ry * 0.72);
    const n = rx > 1 ? 46 : 24;
    for (let i = 0; i < n; i++) {
      const v = 1 - 2 * (i + 0.5) / n, g = i * 2.39996, w = Math.sqrt(1 - v * v), d = azar(0.8, 1.02);
      O.position.set(x + Math.cos(g) * w * rx * d, y + v * ry * d, z + Math.sin(g) * w * rx * d);
      O.lookAt(O.position.x * 2 - x + azar(-0.6, 0.6) * rx, O.position.y * 2 - y + azar(0, 0.8) * ry, O.position.z * 2 - z + azar(-0.6, 0.6) * rx);
      O.rotateZ(azar(0, 6)); O.scale.setScalar(rx * azar(0.75, 1.05)); O.updateMatrix();
      planta?.racimos.push(racimos.length);
      racimos.push([O.matrix.clone(), new THREE.Color(tono).multiplyScalar(azar(0.8, 1.15))]);
    }
  };
  const palo = (m, x, z, alto, r, y0 = suelo(x, z)) => {
    const geo = new THREE.CylinderGeometry(r * 0.7, r, alto, 14), uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 0.7 * Math.max(1, Math.round(r * 9)), uv.getY(i) * alto); // vueltas enteras: sin costura
    return malla(geo, m, x, y0 + alto / 2, z);
  };

  // Muro de bloque a la izquierda, con columnas
  const cara = new THREE.Shape([[0, -0.2], [5.1 - FIN_MURO, -0.2], [5.1 - FIN_MURO, 1.7], [0, 1.7]].map(q => new THREE.Vector2(...q)));
  malla(new THREE.ExtrudeGeometry(cara, { depth: 0.12, bevelEnabled: false }), bloqueVisto, CERCA_X, 0, 5.1).rotation.y = Math.PI / 2;
  for (let z = 5.1; z > FIN_MURO; z -= 3.03) caja(M.bloque, CERCA_X - 0.04, -0.2, z - 0.1, CERCA_X + 0.16, 1.78, z + 0.1);

  // Malla ciclón sobre una base de concreto, desde donde acaba el muro hacia atrás
  const largo = FIN_MURO - FIN_MALLA;
  const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 64;
  const c = lienzo.getContext('2d');
  c.strokeStyle = '#a4a9a8'; c.lineWidth = 5;
  c.beginPath(); c.moveTo(0, 0); c.lineTo(64, 64); c.moveTo(64, 0); c.lineTo(0, 64); c.stroke();
  const tejido = new THREE.CanvasTexture(lienzo);
  tejido.wrapS = tejido.wrapT = THREE.RepeatWrapping; tejido.colorSpace = THREE.SRGBColorSpace; tejido.anisotropy = 8;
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
    sembrar(x, z);
    palo(tronco, x, z, alto * 0.7, radio * 0.065);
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
  sembrar(-6.5, -20);
  palo(claro, -6.5, -20, 5, 0.16);
  for (let i = 0; i < 9; i++) {
    const r = palo(claro, -6.5, -20, 3.2, 0.05, 3.6), g = i * 0.7;
    r.rotation.set(Math.cos(g) * 0.6, 0, Math.sin(g) * 0.6);
    r.position.x -= Math.sin(g) * 0.9; r.position.z += Math.cos(g) * 0.9;
  }

  // Palmera y papayos: tronco fino y hojas que salen de la punta
  const penacho = (x, z, alto, r, cuantas, largoHoja, ancho, m, tono) => {
    sembrar(x, z);
    palo(claro, x, z, alto, r);
    const geo = new THREE.PlaneGeometry(largoHoja, ancho, 8, 1).rotateX(-Math.PI / 2).translate(largoHoja / 2, 0, 0), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = p.getX(i) / largoHoja; p.setXYZ(i, p.getX(i) * (1 - 0.18 * t * t), largoHoja * (0.38 * t - 0.75 * t * t), p.getZ(i)); } // sube y cae
    geo.computeVertexNormals();
    const penca = new THREE.InstancedMesh(geo, m, cuantas);
    O.scale.setScalar(1);
    for (let i = 0; i < cuantas; i++) {
      O.position.set(x, suelo(x, z) + alto - 0.03, z); O.rotation.set(0, i * 2.39996, azar(-0.25, 0.35), 'YXZ'); O.updateMatrix();
      penca.setMatrixAt(i, O.matrix); penca.setColorAt(i, new THREE.Color(tono).multiplyScalar(azar(0.8, 1.1)));
    }
    penca.castShadow = penca.receiveShadow = true;
    escena.add(penca); planta.piezas.push(penca);
  };
  penacho(-10, 12, 8.5, 0.16, 18, 3.4, 1.0, fronda, 0xffffff);  // palmera del otro lado del muro
  // Papayos: tallos finos con la hoja abierta en la punta
  for (const [x, z, alto, r, n, largoHoja] of [[2.3, -18.7, 2.3, 0.09, 11, 0.9], [-0.4, -20.6, 4.4, 0.13, 13, 1.05]]) { // pegado a la terraza, y el alto
    sembrar(x, z);
    palo(claro, x, z, alto, r);
    for (let i = 0; i < n; i++) {
      const g = i * 2.39996, l = largoHoja * azar(0.6, 1.1), y = suelo(x, z) + alto + azar(-0.1, 0.35);
      for (let k = 0; k < 2; k++) {
        O.position.set(x + Math.cos(g) * l, y - k * 0.05, z + Math.sin(g) * l);
        O.rotation.set(-Math.PI / 2 + Math.sin(g) * 0.5 + azar(-0.2, 0.2), Math.cos(g) * 0.5, azar(0, 6)); O.scale.setScalar(largoHoja * 0.95); O.updateMatrix();
        planta.racimos.push(racimos.length);
        racimos.push([O.matrix.clone(), new THREE.Color(0x86b04e).multiplyScalar(azar(0.85, 1.15))]);
      }
    }
  }
  planta = plantas.at(-2); // las papayas son del papayo de la terraza
  const papaya = mat(0x3f6b2c, { roughness: 0.5 });
  for (let i = 0; i < 5; i++) bolita(papaya, 2.3 + Math.cos(i * 1.3) * 0.16, 1.75 - i * 0.05, -18.7 + Math.sin(i * 1.3) * 0.16, 0.10, 0.15);

  // Matas: seto entre la casa y el muro, y las del frente
  const mata = (x, z, r, alto, m = hoja[1]) => { sembrar(x, z); for (let i = 0; i < 4; i++) copa(m, x + azar(-0.4, 0.4) * r, suelo(x, z) + alto * azar(0.35, 0.7), z + azar(-0.4, 0.4) * r, r * 0.65, alto * 0.4); };
  const flores = (m, x, z, r, alto, n) => { for (let i = 0; i < n * 2; i++) { // sobre la mata: más bajas hacia el borde
    const g = azar(0, 7), d = Math.sqrt(azar()) * 0.95;
    bolita(m, x + Math.cos(g) * d * r, suelo(x, z) + alto * (0.98 - 0.45 * d * d), z + Math.sin(g) * d * r, 0.032, 0.022);
  } };
  for (const z of [-0.8, -2.2, -3.6, -5.0]) mata(-1.6, z, 0.6, 2.3);
  mata(-1.8, -9.6, 0.4, 1.3); flores(flor, -1.8, -9.6, 0.4, 1.4, 12);
  mata(2.9, 2.85, 0.45, 0.6, hoja[2]); flores(morada, 2.9, 2.95, 0.45, 0.6, 14);
  mata(4.75, 2.9, 0.45, 0.95); flores(flor, 4.75, 3.0, 0.5, 1.0, 14);
  mata(8.75, 2.9, 0.3, 0.6, hoja[2]);
  mata(1.6, -18.2, 0.5, 0.6); mata(3.4, -18.4, 0.5, 0.6);

  planta = null;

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
  const mechones = [], pieza = new THREE.Object3D(), tono = new THREE.Color();
  for (let i = 0; i < N; i++) {
    const atras = i % 2, x = atras ? azar(-2.2, 14) : azar(10.1, 14), z = atras ? azar(-29, -19) : azar(-19, 1.5);
    const e = azar(0.5, 1.3);
    pieza.position.set(x, suelo(x, z), z); pieza.rotation.y = azar(0, 6); pieza.scale.setScalar(e); pieza.updateMatrix();
    hierba.setMatrixAt(i, pieza.matrix); mechones.push(pieza.matrix.clone());
    hierba.setColorAt(i, tono.set([0x7f9a55, 0x93a45e, 0xb3a86a, 0x6d8f48][i % 4]));
  }
  hierba.receiveShadow = true;
  escena.add(hierba);

  // Camino de tierra al lado derecho y calle al frente
  caja(tierra, 16.2, -0.12, -30, 19.0, -0.03, 12.2);
  const calle = mat(0x77736c, { userData: { liso: true } });
  caja(calle, -60, -0.12, 12.2, 80, -0.02, 17.5);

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

  // Todas las hojas de árboles y matas, de una sola vez
  const hojarasca = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), follaje, racimos.length);
  racimos.forEach(([m, c], i) => { hojarasca.setMatrixAt(i, m); hojarasca.setColorAt(i, c); });
  hojarasca.castShadow = hojarasca.receiveShadow = true;
  escena.add(hojarasca);

  // El resto del suelo, hasta donde alcanza la vista
  const llano = malla(new THREE.PlaneGeometry(1200, 1200).rotateX(-Math.PI / 2), M.cesped, 0, -0.3, 0);
  llano.castShadow = false;
  const uv = llano.geometry.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * 1200, uv.getY(i) * 1200);

  // Casas vecinas: rosada a la derecha y crema de tejas detrás de la malla. Solo volumen
  const vecina = (x0, z0, x1, z1, pared, tejado) => {
    caja(mat(pared), x0, -0.2, z0, x1, 2.7, z1);
    const t = malla(new THREE.ConeGeometry(Math.SQRT1_2, 1.3, 4, 1).rotateY(Math.PI / 4), mat(tejado), (x0 + x1) / 2, 3.35, (z0 + z1) / 2);
    t.scale.set(x1 - x0 + 1, 1, z1 - z0 + 1);
  };
  vecina(27, -14, 36, -5, 0xd9a3a0, 0x6d6a66);
  vecina(-22, -24, -13, -14, 0xe0cfa0, 0xa5483c);

  const nada = new THREE.Matrix4().makeScale(0, 0, 0);
  return zonas => { // zonas en metros de la planta: y hacia atrás
    const tapa = (x, z, margen) => zonas.some(q => x > q.xa - margen && x < q.xb + margen && -z > q.ya - margen && -z < q.yb + margen);
    for (const p of plantas) {
      const fuera = tapa(p.x, p.z, 0.4);
      for (const o of p.piezas) o.visible = !fuera;
      for (const i of p.racimos) hojarasca.setMatrixAt(i, fuera ? nada : racimos[i][0]);
    }
    mechones.forEach((m, i) => hierba.setMatrixAt(i, tapa(m.elements[12], m.elements[14], 0.15) ? nada : m));
    hojarasca.instanceMatrix.needsUpdate = hierba.instanceMatrix.needsUpdate = true;
  };
}

