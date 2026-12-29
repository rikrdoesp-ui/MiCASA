// Foto con la cámara quieta: suma muchas tomas con la luz y la cámara apenas corridas. De ahí salen, sin trucos aparte,
// las sombras suaves y de contacto, la oclusión en rincones, el suavizado de bordes y el desenfoque del fondo
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

export const TOMAS = 64;
const VERTICE = 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export function crearFoto(r, escena, { sol, boveda, ambiente, lampara }) {
  const opciones = { type: THREE.HalfFloatType };
  const toma = new THREE.WebGLRenderTarget(1, 1, opciones);
  const suma = new THREE.WebGLRenderTarget(1, 1, { ...opciones, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const mezclar = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { t: { value: toma.texture }, a: { value: 1 } }, vertexShader: VERTICE, transparent: true, depthTest: false, depthWrite: false, toneMapped: false,
    fragmentShader: 'varying vec2 v; uniform sampler2D t; uniform float a; void main() { gl_FragColor = vec4(min(texture2D(t, v).rgb, 20.0), a); }',
  }));
  // Resplandor leve: lo muy brillante, sacado de los niveles borrosos de la misma imagen
  const revelar = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { t: { value: suma.texture } }, vertexShader: VERTICE, depthTest: false, depthWrite: false,
    fragmentShader: `varying vec2 v; uniform sampler2D t;
      void main() {
        vec3 brillo = vec3(0.0);
        for (float n = 3.0; n < 6.0; n++) brillo += max(textureLod(t, v, n).rgb - 1.1, 0.0);
        gl_FragColor = vec4(texture2D(t, v).rgb + brillo * 0.05, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  const apto = r.extensions.has('EXT_color_buffer_float') || r.extensions.has('EXT_color_buffer_half_float');
  const solFijo = sol.position.clone(), luzAmbiente = ambiente.intensity, luzBoveda = boveda.intensity;
  const tam = new THREE.Vector2(), pos = new THREE.Vector3(), giro = new THREE.Quaternion(), ejeX = new THREE.Vector3(), ejeY = new THREE.Vector3();
  const sueloAfuera = ambiente.groundColor.clone(), rebote = new THREE.Color(0xf3e6d0); // adentro la luz rebota del piso claro hacia el cielo raso
  let n = 0, cuarto = null;
  const pareja = () => { ambiente.intensity = luzAmbiente * (cuarto ? 1.25 : 1); escena.environmentIntensity = cuarto ? 0.25 : 0.55; ambiente.groundColor.copy(cuarto ? rebote : sueloAfuera); };
  const colgar = (dx, dy) => { // cuelga la lámpara del centro del cuarto, corrida hasta dx, dy (de -1 a 1) para que alumbre como una superficie
    const [xa, ya, xb, yb] = cuarto, x = (xa + xb) / 2 + dx * (xb - xa) * 0.3, z = -(ya + yb) / 2 - dy * (yb - ya) * 0.3;
    lampara.position.set(x, 2.30, z); lampara.target.position.set(x, 0, z);
    lampara.shadow.needsUpdate = true;
  };
  pareja();
  boveda.intensity = 0; // solo alumbra en la foto; en movimiento la reemplaza la luz ambiente pareja
  sol.shadow.autoUpdate = boveda.shadow.autoUpdate = lampara.shadow.autoUpdate = false; // el mapa de sombras solo se rehace cuando hace falta
  sol.shadow.needsUpdate = boveda.shadow.needsUpdate = true;

  // Reparto parejo de puntos en 6 dimensiones (secuencia R de Roberts)
  const phi = 1.1127756842787055, punto = (i, k) => (0.5 + i * phi ** -(k + 1)) % 1;
  const disco = (i, k) => { const d = Math.sqrt(punto(i, k)), g = punto(i, k + 1) * 2 * Math.PI; return [d * Math.cos(g), d * Math.sin(g)]; };

  return {
    // Vuelve al dibujo rápido; sombras: true cuando cambió la escena y no solo la cámara
    soltar(sombras) {
      if (n > 0 || sombras) { sol.shadow.needsUpdate = true; if (cuarto) colgar(0, 0); }
      n = 0;
    },
    // Enciende la lámpara del cuarto dado (de CUARTOS), o la apaga con null
    alumbrar(nuevo) {
      if (nuevo === cuarto) return;
      cuarto = nuevo; lampara.intensity = cuarto ? 7 : 0;
      if (cuarto) colgar(0, 0);
      pareja();
    },
    // Suma una toma enfocada en el punto foco. Devuelve true cuando la foto está lista
    paso(camara, foco) {
      if (!apto || n >= TOMAS) return true;
      r.getDrawingBufferSize(tam);
      if (suma.width !== tam.x || suma.height !== tam.y) { toma.setSize(tam.x, tam.y); suma.setSize(tam.x, tam.y); n = 0; }
      pos.copy(camara.position); giro.copy(camara.quaternion);
      const lente = 0.0022 * pos.distanceTo(foco), [lx, ly] = disco(n, 0), [sx, sy] = disco(n, 2);
      ejeX.set(1, 0, 0).applyQuaternion(giro); ejeY.set(0, 1, 0).applyQuaternion(giro);
      camara.position.addScaledVector(ejeX, lx * lente).addScaledVector(ejeY, ly * lente);
      camara.lookAt(foco);
      camara.setViewOffset(tam.x, tam.y, punto(n, 4) - 0.5, punto(n, 5) - 0.5, tam.x, tam.y);
      const lado = solFijo.length() * 0.022; // el sol se agranda un poco para que la sombra se difumine
      sol.position.copy(solFijo).add(ejeX.set(sx * lado, sy * lado, -sx * lado));
      // Bóveda del cielo: cada toma alumbra desde otra dirección, y lo que tapa la casa queda más oscuro
      const alto = 0.04 + 0.96 * punto(n, 1), g = (n * 0.6180339887 % 1) * 2 * Math.PI, plano = Math.sqrt(1 - alto * alto);
      boveda.position.set(plano * Math.cos(g), alto, plano * Math.sin(g)).multiplyScalar(30).add(boveda.target.position);
      boveda.intensity = luzBoveda; ambiente.intensity *= cuarto ? 0.85 : 0.42;
      sol.shadow.needsUpdate = boveda.shadow.needsUpdate = true;
      if (cuarto) colgar(sx, sy);

      r.setRenderTarget(toma); r.render(escena, camara);
      const limpiar = r.autoClear; r.autoClear = false;
      mezclar.material.uniforms.a.value = 1 / (n + 1);
      r.setRenderTarget(suma); mezclar.render(r);
      r.setRenderTarget(null); r.autoClear = limpiar;
      n++;
      // Se deja en pantalla la imagen rápida hasta tener tomas suficientes, para que no parpadee
      if (n === 16 || n === 32 || n === TOMAS) revelar.render(r);

      camara.clearViewOffset(); camara.position.copy(pos); camara.quaternion.copy(giro);
      sol.position.copy(solFijo); boveda.intensity = 0; pareja();
      return n >= TOMAS;
    },
  };
}
