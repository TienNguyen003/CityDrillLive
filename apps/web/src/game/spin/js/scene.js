/* Three.js renderer, camera rig, lights and starfield. */
import * as THREE from 'three';

export function createScene(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: true, alpha: true, powerPreference: 'high-performance',
  });
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.28;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 240);

  const hemi = new THREE.HemisphereLight(0x9fd8ff, 0x120a20, 0.85);
  scene.add(hemi);

  const key = new THREE.DirectionalLight(0xffffff, 2.1);
  key.position.set(9, 18, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -14;
  key.shadow.camera.right = 14;
  key.shadow.camera.top = 14;
  key.shadow.camera.bottom = -14;
  key.shadow.camera.far = 60;
  key.shadow.bias = -0.0004;
  scene.add(key);

  const rimCyan = new THREE.PointLight('#2de2ff', 190, 70, 2);
  rimCyan.position.set(-11, 9, -9);
  scene.add(rimCyan);

  const rimMagenta = new THREE.PointLight('#ff2e88', 160, 70, 2);
  rimMagenta.position.set(11, 7, 11);
  scene.add(rimMagenta);

  const topLight = new THREE.PointLight('#ffd166', 130, 36, 2);
  topLight.position.set(0, 10, 0);
  scene.add(topLight);

  const fill = new THREE.PointLight('#7dd3fc', 90, 50, 2);
  fill.position.set(0, 12, 0);
  scene.add(fill);

  // Starfield
  const starCount = 900;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i += 1) {
    const radius = 45 + Math.random() * 75;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    starPositions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = Math.abs(radius * Math.cos(phi)) * 0.7 + 4;
    starPositions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta);
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xbfe9ff, size: 0.4, transparent: true, opacity: 0.75, depthWrite: false,
  }));
  scene.add(stars);

  const cameraRig = {
    angle: 0.0,
    distance: 16.5,
    pitchDeg: 78,
    target: new THREE.Vector3(0, 0.2, 0),
    shake: 0,
    zoom: 1,
    zoomTarget: 1,
    autoRotate: false,
  };

  function applyArenaCamera(cfg = {}) {
    const cam = cfg.camera || cfg;
    if (typeof cam.distance === 'number') cameraRig.distance = cam.distance;
    if (typeof cam.pitch_deg === 'number') cameraRig.pitchDeg = cam.pitch_deg;
    if (typeof cam.fov === 'number') { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    if (typeof cam.shake === 'number') cameraRig.shakeScale = cam.shake;
  }

  function addShake(amount) {
    const scale = cameraRig.shakeScale ?? 0.35;
    cameraRig.shake = Math.min(1.4, cameraRig.shake + amount * scale);
  }

  function updateCamera(dt, elapsed) {
    if (cameraRig.autoRotate) cameraRig.angle += dt * 0.045;
    cameraRig.zoom += (cameraRig.zoomTarget - cameraRig.zoom) * Math.min(1, dt * 2.2);
    const pitch = THREE.MathUtils.degToRad(cameraRig.pitchDeg);
    const dist = (cameraRig.distance / cameraRig.zoom);
    const horizontal = Math.cos(pitch) * dist;
    const height = Math.sin(pitch) * dist;
    camera.position.set(
      cameraRig.target.x + Math.cos(cameraRig.angle) * horizontal,
      cameraRig.target.y + height,
      cameraRig.target.z + Math.sin(cameraRig.angle) * horizontal,
    );
    if (cameraRig.shake > 0.002) {
      camera.position.x += (Math.random() - 0.5) * cameraRig.shake;
      camera.position.y += (Math.random() - 0.5) * cameraRig.shake;
      camera.position.z += (Math.random() - 0.5) * cameraRig.shake;
      cameraRig.shake *= Math.pow(0.015, dt);
    }
    camera.lookAt(cameraRig.target);
    stars.rotation.y += dt * 0.004;
  }

  function resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', resize);

  function render() {
    renderer.render(scene, camera);
  }

  function dispose() {
    window.removeEventListener('resize', resize);
    renderer.dispose();
  }

  return {
    renderer, scene, camera, cameraRig, stars,
    applyArenaCamera, addShake, updateCamera, resize, render, dispose,
  };
}
