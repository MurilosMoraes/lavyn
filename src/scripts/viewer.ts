import * as THREE from 'three';

export type Mode = 'sketch' | 'wire' | 'clay' | 'final';

type Part = { mesh: THREE.Object3D; solid?: THREE.Mesh; final?: THREE.Material; ink: THREE.Object3D[] };

const INK = new THREE.Color('#161310');

/**
 * Material de nanquim: papel nas áreas iluminadas, hachura diagonal nos meios-tons
 * e hachura cruzada nas sombras, com traço de espessura constante na tela.
 */
function hatchMaterial(base: string, dpr: number, side: THREE.Side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: {
      base: { value: new THREE.Color(base) },
      ink: { value: INK },
      L: { value: new THREE.Vector3(0.8, 0.45, 0.4).normalize() },
      dpr: { value: dpr },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 base; uniform vec3 ink; uniform vec3 L; uniform float dpr;
      varying vec3 vN;
      float hatch(vec2 p, float dir, float period, float w) {
        float u = (p.x + dir * p.y) / period;
        float d = abs(fract(u) - 0.5) * period;
        return 1.0 - smoothstep(w - 0.6, w + 0.6, d);
      }
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        float lit = dot(n, L) * 0.5 + 0.5;
        vec2 p = gl_FragCoord.xy / dpr;
        float a = hatch(p, 1.0, 5.0, 0.55) * smoothstep(0.62, 0.5, lit);
        float b = hatch(p, -1.0, 5.0, 0.55) * smoothstep(0.42, 0.3, lit);
        float c = hatch(p, 1.0, 2.5, 0.5) * smoothstep(0.22, 0.12, lit);
        float k = max(max(a, b), c);
        vec3 col = base * mix(0.9, 1.04, smoothstep(0.3, 0.9, lit));
        gl_FragColor = vec4(mix(col, ink, k * 0.92), 1.0);
      }`,
  });
}

/** Contorno de nanquim: casco invertido empurrado pela normal. */
function outlineMaterial(width: number) {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { w: { value: width } },
    vertexShader: 'uniform float w; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normal * w, 1.0); }',
    fragmentShader: 'void main(){ gl_FragColor = vec4(0.086, 0.075, 0.063, 1.0); }',
  });
}

const inkLine = new THREE.LineBasicMaterial({ color: INK });

/** Linha irregular, como uma rachadura feita à mão. */
function crackLine(pts: [number, number][], z: number) {
  const g = new THREE.BufferGeometry().setFromPoints(pts.map(([x, y]) => new THREE.Vector3(x, y, z)));
  return new THREE.Line(g, inkLine);
}

const inkFill = new THREE.MeshBasicMaterial({ color: INK, side: THREE.DoubleSide });

/** Traço de pena com espessura real (linhas WebGL têm sempre 1px). Afina nas pontas. */
function inkStroke(pts: THREE.Vector2[], z: number, width: number) {
  const pos: number[] = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const d = new THREE.Vector2(b.x - a.x, b.y - a.y).normalize();
    const t = i / (pts.length - 1);
    const w = (width / 2) * Math.sin(Math.PI * Math.min(1, 0.15 + t * 0.85)) ** 0.5;
    pos.push(pts[i].x - d.y * w, pts[i].y + d.x * w, z, pts[i].x + d.y * w, pts[i].y - d.x * w, z);
  }
  const idx: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return new THREE.Mesh(g, inkFill);
}

/** Modelo de demonstração construído a partir do concept da foice dupla. */
function buildScythe(group: THREE.Group, dpr: number) {
  const parts: Part[] = [];
  const thick = outlineMaterial(0.026);
  const thin = outlineMaterial(0.012);

  const solid = (geo: THREE.BufferGeometry, final: THREE.Material, line: THREE.Material | null, setup?: (m: THREE.Mesh) => void, extraInk: THREE.Object3D[] = []) => {
    const mesh = new THREE.Mesh(geo, final);
    const ink: THREE.Object3D[] = [...extraInk];
    if (line) ink.push(new THREE.Mesh(geo, line));
    ink.forEach((o) => mesh.add(o));
    setup?.(mesh);
    group.add(mesh);
    parts.push({ mesh, solid: mesh, final, ink });
    return mesh;
  };

  const wood = hatchMaterial('#d9cbb0', dpr);
  const cord = hatchMaterial('#eadfc6', dpr);
  const steel = hatchMaterial('#ece5d6', dpr, THREE.DoubleSide);
  const cloth = hatchMaterial('#a3262b', dpr, THREE.DoubleSide);

  // Cabo levemente torto, facetado como madeira entalhada
  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0.012, 1.3, 0.004), new THREE.Vector3(-0.01, 2.6, -0.006),
    new THREE.Vector3(0.008, 3.8, 0.004), new THREE.Vector3(0, 4.98, 0),
  ]);
  solid(new THREE.TubeGeometry(shaftCurve, 60, 0.056, 7, false), wood, thick, undefined, [
    crackLine([[0.057, 1.6], [0.05, 1.75], [0.058, 1.9], [0.052, 2.05]], 0.012),
    crackLine([[-0.056, 2.7], [-0.05, 2.85], [-0.057, 3.0]], 0.015),
    crackLine([[0.055, 0.5], [0.05, 0.62], [0.056, 0.75]], -0.01),
  ]);
  solid(new THREE.ConeGeometry(0.056, 0.34, 7), wood, thick, (m) => { m.position.y = 0.04; m.rotation.x = Math.PI; });
  // Cabeças de encaixe das lâminas
  solid(new THREE.DodecahedronGeometry(0.1, 0), wood, thick, (m) => { m.position.y = 4.98; m.scale.set(1, 1.5, 0.9); });
  solid(new THREE.DodecahedronGeometry(0.09, 0), wood, thick, (m) => { m.position.y = 4.24; m.scale.set(1, 1.4, 0.9); });

  // Amarrações: duas espirais cruzadas formando o X do desenho, com aros nas pontas
  const helix = (y0: number, h: number, dir: number) => {
    const turns = h / 0.14;
    const pts = Array.from({ length: 90 }, (_, i) => {
      const t = i / 89;
      const a = dir * t * turns * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 0.066, y0 + t * h, Math.sin(a) * 0.066);
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 120, 0.012, 4, false);
  };
  const ring = new THREE.TorusGeometry(0.066, 0.014, 5, 14);
  for (const [y0, h] of [[4.38, 0.5], [3.62, 0.5], [2.3, 0.28], [0.62, 0.42]] as [number, number][]) {
    solid(helix(y0, h, 1), cord, thin);
    solid(helix(y0, h, -1), cord, thin);
    for (const y of [y0, y0 + h]) solid(ring, cord, thin, (m) => { m.position.y = y; m.rotation.x = Math.PI / 2; });
  }

  // Lâminas: crescente fino com gancho na raiz, lascas no fio, friso central e rachaduras
  const q = (a: THREE.Vector2, c: THREE.Vector2, b: THREE.Vector2, t: number) =>
    new THREE.Vector2((1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y);
  const cub = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, d: THREE.Vector2, t: number) => {
    const u = 1 - t;
    return new THREE.Vector2(u ** 3 * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t ** 3 * d.x, u ** 3 * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t ** 3 * d.y);
  };
  // H: bico da raiz, à direita do cabo, apontando para baixo como no desenho
  const H = new THREE.Vector2(0.4, -0.1), B1 = new THREE.Vector2(0.32, 0.2), B2 = new THREE.Vector2(-0.62, 0.66), T = new THREE.Vector2(-1.74, -1.22);
  const CE = new THREE.Vector2(-0.78, -0.08), E = new THREE.Vector2(-0.02, -0.12);
  const backAt = (t: number) => cub(H, B1, B2, T, t);
  const edgeAt = (t: number) => q(T, CE, E, 1 - t); // mesmo t = mesmo ponto ao longo da lâmina
  const across = (t: number, k: number) => backAt(t).lerp(edgeAt(t), k);
  const N = 36;
  const bladeGeo = () => {
    const back = Array.from({ length: N + 1 }, (_, i) => backAt(i / N));
    const edge: THREE.Vector2[] = [];
    for (let i = N; i >= 0; i--) {
      const t = i / N;
      const p = edgeAt(t);
      // lascas: pequenos dentes para dentro do fio
      if ([9, 17, 26].includes(i)) p.lerp(backAt(t), 0.28);
      edge.push(p);
    }
    const s = new THREE.Shape([...back, ...edge, new THREE.Vector2(0.14, -0.06), new THREE.Vector2(0.3, -0.04)]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.01, bevelSegments: 1, curveSegments: 4 });
    g.translate(0, 0, -0.011);
    return g;
  };
  const bladeInk = (z: number) => {
    const line = (k: number, t0: number, t1: number) => Array.from({ length: 24 }, (_, i) => across(t0 + ((t1 - t0) * i) / 23, k));
    const crack = (t: number, len: number, seed: number) =>
      Array.from({ length: 5 }, (_, i) => {
        const p = across(t + Math.sin(seed + i * 2.1) * 0.012, (i / 4) * len);
        return p;
      });
    const outline = [...Array.from({ length: N + 1 }, (_, i) => backAt(i / N)), ...Array.from({ length: N + 1 }, (_, i) => edgeAt(1 - i / N))];
    return [
      inkStroke(outline, z, 0.032), // contorno grosso, como o traço dela
      inkStroke(line(0.42, 0.08, 0.93), z, 0.018), // friso central
      inkStroke(line(0.8, 0.12, 0.9), z, 0.012), // linha dupla do fio
      inkStroke(crack(0.22, 0.35, 1), z, 0.012),
      inkStroke(crack(0.38, 0.28, 2), z, 0.01),
      inkStroke(crack(0.57, 0.4, 3), z, 0.012),
      inkStroke(crack(0.74, 0.25, 4), z, 0.01),
      // sombra em traços curtos ao longo do dorso, como ela hachura no papel
      ...Array.from({ length: 11 }, (_, i) => {
        const t = 0.1 + i * 0.045;
        return inkStroke([across(t, 0.02), across(t + 0.012, 0.16 - (i % 3) * 0.03)], z, 0.007);
      }),
    ];
  };
  solid(bladeGeo(), steel, thick, (m) => (m.position.y = 4.92), [...bladeInk(0.024), ...bladeInk(-0.024)]);
  solid(bladeGeo(), steel, thick, (m) => { m.position.y = 4.2; m.scale.setScalar(1.07); }, [...bladeInk(0.024), ...bladeInk(-0.024)]);

  // Fitas rasgadas: tiras finas que afinam até virar farrapo
  const strip = (len: number, w: number, phase: number) => {
    const seg = 18;
    const g = new THREE.PlaneGeometry(w, len, 1, seg);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const y = p.getY(i);
      const t = (len / 2 - y) / len;
      const side = Math.sign(p.getX(i));
      const torn = t > 0.82 ? (Math.sin(i * 7.3) * 0.5 + 0.5) * (t - 0.82) * 3 : 0;
      p.setX(i, side * (w / 2) * (1 - t * 0.55 - torn) + Math.sin(t * 6 + phase) * 0.12 * t);
      p.setZ(i, Math.cos(t * 5 + phase) * 0.06 * t + Math.sin(phase) * 0.02);
    }
    g.translate(0, -len / 2, 0);
    g.computeVertexNormals();
    return g;
  };
  const ribbons: [number, number, number, number, number][] = [
    [1.55, 0.07, 0, -0.06, 0.05], [1.95, 0.05, 2.1, 0.07, -0.03], [1.2, 0.045, 4.2, 0.02, 0.07], [0.7, 0.05, 1.3, 0.05, -0.06],
  ];
  for (const [len, w, ph, x, z] of ribbons) {
    const g = strip(len, w, ph);
    solid(g, cloth, null, (m) => m.position.set(x, 3.68, z), [new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), inkLine)]);
  }
  // Fita curta perto do pé, como no desenho
  const short = strip(0.5, 0.04, 3);
  solid(short, cloth, null, (m) => m.position.set(0.05, 0.68, 0.05), [new THREE.LineSegments(new THREE.EdgesGeometry(short, 1), inkLine)]);

  let tris = 0;
  for (const p of parts) {
    const g = p.solid!.geometry;
    tris += (g.index ? g.index.count : g.attributes.position.count) / 3;
  }
  return { parts, tris: Math.round(tris) };
}

export function mountViewer(root: HTMLElement, onMode: (m: Mode, tris: number) => void) {
  const canvas = root.querySelector('canvas')!;
  const dpr = Math.min(window.devicePixelRatio, 2);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' });
  renderer.setPixelRatio(dpr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const target = new THREE.Vector3(0, 2.55, 0);

  scene.add(new THREE.AmbientLight('#ffffff', 0.9));
  const sun = new THREE.DirectionalLight('#ffffff', 2.2);
  sun.position.set(4, 6, 5);
  scene.add(sun);

  const pivot = new THREE.Group();
  scene.add(pivot);
  const group = new THREE.Group();
  group.position.x = 0.6;
  pivot.add(group);
  const { parts, tris } = buildScythe(group, dpr);

  // Mancha de nanquim aguado no chão
  const wash = document.createElement('canvas');
  wash.width = wash.height = 128;
  const wg = wash.getContext('2d')!;
  const grd = wg.createRadialGradient(64, 64, 4, 64, 64, 64);
  grd.addColorStop(0, 'rgba(22,19,16,.32)');
  grd.addColorStop(1, 'rgba(22,19,16,0)');
  wg.fillStyle = grd;
  wg.fillRect(0, 0, 128, 128);
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 1.1),
    new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(wash), transparent: true, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = -0.02;
  scene.add(shadow);

  const wire = new THREE.MeshBasicMaterial({ color: '#161310', wireframe: true, transparent: true, opacity: 0.7, side: THREE.DoubleSide });
  const clay = new THREE.MeshStandardMaterial({ color: '#bdb3a2', roughness: 1, flatShading: true, side: THREE.DoubleSide });

  let mode: Mode = 'sketch';
  let pop = 0;
  const setMode = (m: Mode) => {
    mode = m;
    pop = 1;
    root.dataset.mode = m;
    group.visible = m !== 'sketch';
    for (const p of parts) {
      p.solid!.material = m === 'wire' ? wire : m === 'clay' ? clay : p.final!;
      p.ink.forEach((o) => (o.visible = m === 'final'));
    }
    shadow.visible = m !== 'wire';
    onMode(m, tris);
  };
  setMode('sketch');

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
    const dist = 12 / Math.min(1, camera.aspect * 1.25);
    camera.position.set(0, 3.2, dist);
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
      // Gira mais devagar de frente, para o desenho ser lido como no concept
      const facing = Math.cos(pivot.rotation.y);
      pivot.rotation.y += vel + (reduce ? 0 : dt * (0.35 + 0.35 * (1 - Math.abs(facing))));
    }
    pivot.position.y = reduce ? 0 : Math.sin(t * 1.3) * 0.05;
    pop = Math.max(0, pop - dt * 3);
    pivot.scale.setScalar(1 + Math.sin(pop * Math.PI) * 0.03);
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
