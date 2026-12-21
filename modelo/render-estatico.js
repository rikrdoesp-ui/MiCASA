// Imágenes fijas para el chat: la vista sale del hash (#frontal, #interior, #terreno...). Se genera con Chrome sin ventana
import * as THREE from 'three';
import { escena, techo, VISTAS } from './frente.js';

const clave = location.hash;
techo.visible = clave !== '#interior';
const [fov, desde, hacia] = VISTAS[clave] ?? VISTAS[''];
const camara = new THREE.PerspectiveCamera(fov, 16 / 9, 0.1, 600);
camara.position.set(...desde);
camara.lookAt(...hacia);
const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
r.setSize(1920, 1080);
r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
r.toneMapping = THREE.ACESFilmicToneMapping;
document.body.append(r.domElement);
r.render(escena, camara);
