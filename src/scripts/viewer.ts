import * as THREE from 'three';

export type Mode = 'sketch' | 'wire' | 'clay' | 'final';

type Part = { mesh: THREE.Mesh; final: THREE.Material };

function toonRamp() {
  const data = new Uint8Array([70, 70, 70, 255, 160, 160, 160, 255, 255, 255, 255, 255]);
  const tex = new THREE.DataTexture(data, 3, 1, THREE.RGBAFormat);
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Modelo de demonstração montado a partir do concept da foice dupla.
 * Para mostrar um modelo real da Lavyn, troque isto por um GLTFLoader apontando para /models/*.glb.
 */
function buildScythe(group: THREE.Group) {
  const ramp = toonRamp();
  const toon = (color: string, emissive = '#000000', ei = 0, side: THREE.Side = THREE.FrontSide) =>
    new THREE.MeshToonMaterial({ color, gradientMap: ramp, emissive, emissiveIntensity: ei, side });
  const parts: Part[] = [];
  const add = (geo: THREE.BufferGeometry, final: THREE.Material, setup?: (m: THREE.Mesh) => void) => {
    const mesh = new THREE.Mesh(geo, final);
    setup?.(mesh);
    group.add(mesh);
    parts.push({ mesh, final });
  };

  const wood = toon('#3d2a20');
  const cord = toon('#a07d52');
  const steel = toon('#d4d8e2', '#5ce1ff', 0.12, THREE.DoubleSide);
  const cloth = toon('#6b1d28', '#000000', 0, THREE.DoubleSide);

  // Cabo
  add(new THREE.CylinderGeometry(0.06, 0.055, 4.6, 7), wood, (m) => (m.position.y = 2.55));
  add(new THREE.ConeGeometry(0.06, 0.3, 7), wood, (m) => { m.position.y = 0.1; m.rotation.x = Math.PI; });
  add(new THREE.ConeGeometry(0.085, 0.22, 7), wood, (m) => (m.position.y = 4.95));

  // Amarrações cruzadas
  const wrap = new THREE.TorusGeometry(0.072, 0.016, 4, 12);
  const bands: [number, number][] = [[4.45, 0.5], [3.75, 0.55], [2.4, 0.3], [0.75, 0.35]];
  for (const [y0, h] of bands) {
    const n = Math.round(h / 0.09);
    for (let i = 0; i < n; i++) {
      add(wrap, cord, (m) => {
        m.position.y = y0 + i * 0.09;
        m.rotation.x = Math.PI / 2 + (i % 2 ? 0.38 : -0.38);
      });
    }
  }

  // Lâminas: crescente extrudado
  const blade = () => {
    const s = new THREE.Shape();
    s.moveTo(0.38, 0.04);
    s.quadraticCurveTo(-0.55, 0.62, -1.7, -1.12);
    s.quadraticCurveTo(-0.72, -0.08, 0.02, -0.2);
    s.quadraticCurveTo(0.26, -0.14, 0.38, 0.04);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.018, bevelSegments: 1, curveSegments: 12 });
    g.translate(0, 0, -0.015);
    return g;
  };
  add(blade(), steel, (m) => (m.position.y = 4.82));
  add(blade(), steel, (m) => { m.position.y = 4.12; m.scale.setScalar(1.08); });

  // Fitas rasgadas penduradas
  const ribbon = (len: number, phase: number) => {
    const g = new THREE.PlaneGeometry(0.07, len, 1, 8);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = (len / 2 - y) / len;
      p.setX(i, p.getX(i) * (1 - t * 0.6) + Math.sin(t * 5 + phase) * 0.06 * t);
      p.setZ(i, Math.cos(t * 4 + phase) * 0.05 * t);
    }
    g.translate(0, -len / 2, 0);
    g.computeVertexNormals();
    return g;
  };
  add(ribbon(1.5, 0), cloth, (m) => m.position.set(-0.08, 3.85, 0.04));
  add(ribbon(1.9, 2), cloth, (m) => m.position.set(0.08, 3.8, -0.03));

  let tris = 0;
  for (const { mesh } of parts) {
    const g = mesh.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  return { parts, tris: Math.round(tris) };
}

export function mountViewer(root: HTMLElement, onMode: (m: Mode, tris: number) => void) {
  const canvas = root.querySelector('canvas')!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const target = new THREE.Vector3(0, 2.55, 0);

  scene.add(new THREE.HemisphereLight('#e9e0ff', '#2a1d5c', 1.4));
  const sun = new THREE.DirectionalLight('#fff4dc', 2.6);
  sun.position.set(3, 6, 5);
  scene.add(sun);
  const rim = new THREE.DirectionalLight('#8a5cff', 2.2);
  rim.position.set(-4, 3, -4);
  scene.add(rim);

  const pivot = new THREE.Group();
  scene.add(pivot);
  const group = new THREE.Group();
  group.position.x = 0.6;
  pivot.add(group);
  const { parts, tris } = buildScythe(group);

  // Círculo rúnico no chão e brasas: cenário, fora da contagem de triângulos
  const rune = new THREE.Mesh(
    new THREE.RingGeometry(0.9, 1.0, 48),
    new THREE.MeshBasicMaterial({ color: '#8a5cff', transparent: true, opacity: 0.55, side: THREE.DoubleSide }),
  );
  rune.rotation.x = -Math.PI / 2;
  rune.position.y = -0.05;
  scene.add(rune);

  const N = 80;
  const pos = new Float32Array(N * 3);
  const seed = Array.from({ length: N }, () => [Math.random() * Math.PI * 2, 0.3 + Math.random() * 1.6, Math.random() * 5.2, 0.2 + Math.random() * 0.45]);
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparks = new THREE.Points(
    sparkGeo,
    new THREE.PointsMaterial({ color: '#ffd27a', size: 0.06, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  scene.add(sparks);
  const moveSparks = (t: number) => {
    seed.forEach(([a, r, y0, sp], i) => {
      pos[i * 3] = Math.cos(a + t * 0.25) * r;
      pos[i * 3 + 1] = (y0 + t * sp) % 5.4;
      pos[i * 3 + 2] = Math.sin(a + t * 0.25) * r;
    });
    sparkGeo.attributes.position.needsUpdate = true;
  };
  moveSparks(0);

  const wire = new THREE.MeshBasicMaterial({ color: '#5ce1ff', wireframe: true, transparent: true, opacity: 0.85, side: THREE.DoubleSide });
  const clay = new THREE.MeshStandardMaterial({ color: '#cfc8e6', roughness: 0.95, flatShading: true, side: THREE.DoubleSide });

  let mode: Mode = 'sketch';
  let pop = 0;
  const setMode = (m: Mode) => {
    mode = m;
    pop = 1;
    root.dataset.mode = m;
    group.visible = m !== 'sketch';
    for (const p of parts) p.mesh.material = m === 'wire' ? wire : m === 'clay' ? clay : p.final;
    rune.visible = sparks.visible = m === 'final';
    onMode(m, tris);
  };
  setMode('sketch');

  // Arrastar para girar
  let vel = 0;
  let drag: number | null = null;
  canvas.addEventListener('pointerdown', (e) => { drag = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', (e) => {
    if (drag === null) return;
    const dx = e.clientX - drag;
    drag = e.clientX;
    pivot.rotation.y += dx * 0.01;
    vel = dx * 0.01;
  });
  const end = () => (drag = null);
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);

  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let running = false;
  const ro = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = root;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Afasta a câmera em telas estreitas para a foice caber inteira
    const dist = 12.5 / Math.min(1, camera.aspect * 1.25);
    camera.position.set(0, 3.4, dist);
    camera.lookAt(target);
    camera.updateProjectionMatrix();
    if (!running) renderer.render(scene, camera);
  });
  ro.observe(root);

  let last = 0;
  const clock = new THREE.Clock();
  const tick = (now: number) => {
    if (!running) return;
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    const t = clock.getElapsedTime();
    if (drag === null) {
      vel *= 0.94;
      pivot.rotation.y += vel + (reduce ? 0 : dt * 0.5);
    }
    pivot.position.y = reduce ? 0 : Math.sin(t * 1.3) * 0.07;
    pop = Math.max(0, pop - dt * 3);
    pivot.scale.setScalar(1 + Math.sin(pop * Math.PI) * 0.035);
    if (!reduce) moveSparks(t);
    rune.rotation.z = t * 0.2;
    renderer.render(scene, camera);
    requestAnimationFrame(tick);
  };
  const start = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(tick);
  };
  const stop = () => (running = false);

  new IntersectionObserver(([e]) => (e.isIntersecting && !document.hidden ? start() : stop())).observe(root);
  document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));

  return { setMode, get mode() { return mode; } };
}
