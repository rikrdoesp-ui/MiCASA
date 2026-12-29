// Texturas y cielo dibujados por código: la página no carga nada de afuera (la CSP lo impide)
import * as THREE from 'three';

let semilla = 11; // azar fijo: igual en cada carga
export const azar = (a = 0, b = 1) => { semilla = (semilla * 16807) % 2147483647; return a + (b - a) * semilla / 2147483647; };

const N = 512;
// Ruido suave que empata en los bordes, de 0 a 1; celdas: cuántas manchas caben a lo ancho
function ruido(celdasX, celdasY = celdasX, octavas = 4) {
  const s = new Float32Array(N * N);
  let peso = 0.5, total = 0;
  for (let o = 0; o < octavas; o++, celdasX *= 2, celdasY *= 2, peso /= 2) {
    const red = Float32Array.from({ length: celdasX * celdasY }, () => azar());
    for (let y = 0; y < N; y++) {
      const v = y * celdasY / N, j = Math.floor(v), fy = (v - j) ** 2 * (3 - 2 * (v - j)), a = j * celdasX, b = ((j + 1) % celdasY) * celdasX;
      for (let x = 0; x < N; x++) {
        const u = x * celdasX / N, i = Math.floor(u), fx = (u - i) ** 2 * (3 - 2 * (u - i)), i2 = (i + 1) % celdasX;
        s[y * N + x] += peso * ((red[a + i] * (1 - fx) + red[a + i2] * fx) * (1 - fy) + (red[b + i] * (1 - fx) + red[b + i2] * fx) * fy);
      }
    }
    total += peso;
  }
  return s.map(q => q / total);
}
const manchas = ruido(4), grano = ruido(64, 64, 3), fino = ruido(128, 128, 2), veta = ruido(4, 64, 3);

function lienzo(ancho, alto, pintar) {
  const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
  const g = c.getContext('2d'), d = g.createImageData(ancho, alto);
  for (let i = 0; i < ancho * alto; i++) {
    const q = pintar(i, i % ancho, Math.floor(i / ancho));
    for (let k = 0; k < 3; k++) d.data[i * 4 + k] = 255 * (q[k] ?? q[0]);
    d.data[i * 4 + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return c;
}
function textura(c, metros, color) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
  t.repeat.set(1 / metros, 1 / metros); // las UV vienen en metros
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// Material PBR: tono (multiplica al color) y alto (relieve y a la vez aspereza), los dos de 0 a 1 por punto
function superficie(color, metros, relieve, tono, alto, extra) {
  const h = textura(lienzo(N, N, (i, x, y) => [alto(i, x, y)]), metros);
  return new THREE.MeshStandardMaterial({ color, map: textura(lienzo(N, N, tono), metros, true), bumpMap: h, bumpScale: relieve, roughnessMap: h, roughness: 1, ...extra });
}
const gris = (base, m, g) => i => [base + m * (manchas[i] - 0.5) + g * (grano[i] - 0.5)];

const junta = (i, x, y) => { // bloque de 0.40 x 0.20 trabado, en 0.80 m
  const f = Math.floor(y / 128), u = (x + (f % 2) * 128) % 256, v = y % 128;
  return { dentro: Math.min(u, 256 - u, v, 128 - v) > 4, tono: ((Math.floor(((x + (f % 2) * 128) % N) / 256) * 7 + f * 5) % 6) / 6 };
};
export const bloqueVisto = superficie(0xb9b6ad, 0.8, 5,
  (i, x, y) => { const b = junta(i, x, y); return [(b.dentro ? 0.80 + 0.1 * b.tono : 0.68) + 0.28 * (grano[i] - 0.5) + 0.35 * (manchas[i] - 0.5)]; },
  (i, x, y) => (junta(i, x, y).dentro ? 0.86 : 0.62) + 0.25 * (grano[i] - 0.5));

export const pintura = superficie(0xd8bf95, 2.5, 1.2, gris(0.95, 0.10, 0.04), i => 0.88 + 0.18 * (grano[i] - 0.5) + 0.06 * (manchas[i] - 0.5));
export const paredInterior = pintura.clone(); paredInterior.color.set(0xece5d6);
export const laminas = superficie(0xf2f0ea, 0.61, 2, // cielo raso de láminas con perfiles
  (i, x, y) => [Math.min(x, y, N - x, N - y) < 10 ? 0.86 : 0.95 + 0.08 * (fino[i] - 0.5)], (i, x, y) => Math.min(x, y, N - x, N - y) < 10 ? 0.95 : 0.85 + 0.12 * (fino[i] - 0.5), { side: THREE.DoubleSide });
export const repello = superficie(0xc6c1b6, 3.2, 2.5, // sin pintar, con manchas de humedad
  i => { const m = Math.min(1, Math.max(0, (manchas[i] - 0.36) * 4)); return [0.84 + 0.14 * m + 0.10 * (grano[i] - 0.5), 0.84 + 0.135 * m + 0.10 * (grano[i] - 0.5), 0.82 + 0.13 * m + 0.10 * (grano[i] - 0.5)]; },
  i => 0.86 + 0.3 * (grano[i] - 0.5));
export const cemento = superficie(0xa9a59c, 3, 1.5, gris(0.88, 0.35, 0.15), i => 0.82 + 0.25 * (grano[i] - 0.5) + 0.2 * (manchas[i] - 0.5));
export const cesped = superficie(0x7d9450, 5, 6,
  i => { const s = manchas[i], g = fino[i] - 0.5; return [0.78 + 0.18 * s + 0.34 * g, 0.82 + 0.08 * s + 0.34 * g, 0.73 + 0.10 * s + 0.25 * g]; }, i => 0.8 + 0.4 * (fino[i] - 0.5));
export const grava = superficie(0xa89d8f, 1.5, 8, i => { const g = fino[i] - 0.5; return [0.86 + 0.6 * g + 0.12 * (manchas[i] - 0.5)]; }, i => 0.78 + 0.4 * (fino[i] - 0.5));
export const tierra = superficie(0xb09170, 4, 5, gris(0.88, 0.22, 0.2), i => 0.8 + 0.4 * (grano[i] - 0.5));
export const madera = superficie(0xa0603a, 1.2, 1.5, (i, x, y) => [0.84 + 0.36 * (veta[x * N + y] - 0.5)], (i, x, y) => 0.62 + 0.3 * (veta[x * N + y] - 0.5)); // veta a lo alto
export const corteza = superficie(0x8a7864, 0.7, 10, i => [0.8 + 0.7 * (veta[i] - 0.5)], i => 0.8 + 0.4 * (veta[i] - 0.5));
export const zinc = superficie(0xb4b8ba, 3, 0.6, // chorreado a lo largo de la caída del agua
  (i, x, y) => { const s = 0.25 * (veta[x * N + y] - 0.5) + 0.3 * (manchas[i] - 0.5); return [0.88 + s, 0.87 + s * 1.1, 0.86 + s * 1.2]; },
  i => 0.55 + 0.35 * (manchas[i] - 0.5), { metalness: 0.65, side: THREE.DoubleSide });

// Racimo de hojas con transparencia, para las copas; y una hoja larga de palmera
function hojas(ancho, alto, dibujar) {
  const c = document.createElement('canvas'); c.width = ancho; c.height = alto;
  dibujar(c.getContext('2d'));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  // emissive leve: imita la luz que atraviesa la hoja
  return new THREE.MeshStandardMaterial({ map: t, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.75, emissive: 0x2c4a10, emissiveIntensity: 0.22 });
}
export const follaje = hojas(256, 256, g => {
  for (let i = 0; i < 110; i++) {
    const a = azar(0, 7), d = 96 * Math.sqrt(azar()), t = azar(0.6, 1);
    g.save(); g.translate(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.rotate(azar(0, 7));
    g.fillStyle = `rgb(${190 * t},${225 * t},${150 * t})`;
    g.beginPath(); g.moveTo(-20, 0); g.quadraticCurveTo(0, -11, 20, 0); g.quadraticCurveTo(0, 11, -20, 0); g.fill();
    g.strokeStyle = 'rgba(60,80,30,0.5)'; g.beginPath(); g.moveTo(-18, 0); g.lineTo(18, 0); g.stroke();
    g.restore();
  }
});
export const fronda = hojas(512, 128, g => {
  g.lineCap = 'round';
  for (let x = 20; x < 500; x += 9) for (const s of [-1, 1]) {
    const l = 58 * Math.sin(Math.PI * Math.min(1, x / 560 + 0.12)), t = azar(0.65, 1);
    g.strokeStyle = `rgb(${120 * t},${155 * t},${75 * t})`; g.lineWidth = 6;
    g.beginPath(); g.moveTo(x, 64); g.lineTo(Math.min(508, x + 26), 64 + s * l); g.stroke();
  }
  g.strokeStyle = '#a5a468'; g.lineWidth = 6; g.beginPath(); g.moveTo(0, 64); g.lineTo(505, 64); g.stroke();
});

// Cielo con nubes: sirve de fondo y de luz ambiental con reflejos (lo que haría un HDRI)
const horizonte = [0.80, 0.88, 0.95], cenit = [0.22, 0.45, 0.80], piso = [0.56, 0.54, 0.48];
export const cielo = new THREE.CanvasTexture(lienzo(1024, 512, (i, x, y) => {
  const alto = 1 - y / 256; // 1 arriba, 0 en el horizonte, -1 abajo
  if (alto < 0) return piso.map((q, k) => q + (horizonte[k] - q) * Math.max(0, 1 + alto * 12));
  const v = Math.floor(Math.min(511, 60 / (alto + 0.14))) % N; // las nubes se aprietan hacia el horizonte
  const nube = Math.min(1, Math.max(0, (manchas[v * N + (x % N)] - 0.52) * 5)) * Math.min(1, alto * 6) * 0.85;
  return horizonte.map((h, k) => { const azul = h + (cenit[k] - h) * alto ** 0.55; return azul + (0.98 - azul) * nube; });
}));
cielo.mapping = THREE.EquirectangularReflectionMapping; cielo.colorSpace = THREE.SRGBColorSpace;
