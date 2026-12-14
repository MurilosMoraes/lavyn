import * as THREE from 'three';

export type Mode = 'sketch' | 'wire' | 'clay' | 'final';

type Part = { mesh: THREE.Object3D; solid?: THREE.Mesh; final?: THREE.Material; ink: THREE.Object3D[] };

const INK = new THREE.Color('#161310');

/**
 * Cel shading em três faixas chapadas, como em jogos com contorno (sem hachura de tela,
 * que "escorre" quando o modelo gira). A sombra fica presa ao modelo e à luz.
 */
function hatchMaterial(base: string, _dpr: number, side: THREE.Side = THREE.FrontSide) {
  return new THREE.ShaderMaterial({
    side,
    uniforms: {
      base: { value: new THREE.Color(base) },
      ink: { value: INK },
      L: { value: new THREE.Vector3(0.8, 0.45, 0.4).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec3 vN;
      void main() {
        vN = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 base; uniform vec3 ink; uniform vec3 L;
      varying vec3 vN;
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        float lit = dot(n, L) * 0.5 + 0.5;
        // três faixas com borda levemente suave, para não serrilhar
        float band = 0.8 + 0.2 * smoothstep(0.4, 0.44, lit);
        vec3 col = mix(ink, base, band);
        gl_FragColor = vec4(col, 1.0);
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
  const thick = outlineMaterial(0.04);
  const thin = outlineMaterial(0.02);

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

  // Preto e branco, como o nanquim dela no papel
  const wood = hatchMaterial('#efe9dc', dpr);
  const cord = hatchMaterial('#f6f1e6', dpr);
  const steel = hatchMaterial('#f8f5ef', dpr, THREE.DoubleSide);
  const cloth = hatchMaterial('#f2ede2', dpr, THREE.DoubleSide);
  const inkTube = (pts: THREE.Vector3[], r: number, seg = 24) =>
    new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 3, false), inkFill);

  // Cabo grosso e levemente torto, com rachaduras e veios de madeira em nanquim
  const SR = 0.088;
  const shaftCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.2, 0), new THREE.Vector3(0.012, 1.3, 0.004), new THREE.Vector3(-0.01, 2.6, -0.006),
    new THREE.Vector3(0.008, 3.8, 0.004), new THREE.Vector3(0, 4.98, 0),
  ]);
  const grain: THREE.Object3D[] = [];
  const rand = (n: number) => Math.sin(n * 12.9898) * 0.5 + 0.5;
  for (let k = 0; k < 22; k++) {
    const a0 = rand(k + 1) * Math.PI * 2;
    const y0 = 0.35 + rand(k + 7) * 3.0;
    const len = 0.25 + rand(k + 3) * 0.6;
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = a0 + Math.sin(k + i * 2.3) * 0.12;
      const c = shaftCurve.getPoint(Math.min(1, (y0 + (len * i) / 5 - 0.2) / 4.78));
      return new THREE.Vector3(c.x + Math.cos(a) * (SR + 0.002), y0 + (len * i) / 5, c.z + Math.sin(a) * (SR + 0.002));
    });
    grain.push(inkTube(pts, 0.008, 10));
  }
  solid(new THREE.TubeGeometry(shaftCurve, 60, SR, 8, false), wood, thick, undefined, grain);
  solid(new THREE.ConeGeometry(SR, 0.36, 8), wood, thick, (m) => { m.position.y = 0.03; m.rotation.x = Math.PI; });
  // Cabeças entalhadas onde as lâminas encaixam
  solid(new THREE.DodecahedronGeometry(0.14, 0), wood, thick, (m) => { m.position.y = 5.0; m.scale.set(1, 1.5, 0.9); });
  solid(new THREE.DodecahedronGeometry(0.13, 0), wood, thick, (m) => { m.position.y = 4.26; m.scale.set(1, 1.4, 0.9); });

  // Amarração densa em X: do topo até abaixo da segunda lâmina, e outra perto do pé
  const helix = (y0: number, h: number, dir: number, phase: number) => {
    const turns = h / 0.17;
    const pts = Array.from({ length: 140 }, (_, i) => {
      const t = i / 139;
      const a = phase + dir * t * turns * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * (SR + 0.012), y0 + t * h, Math.sin(a) * (SR + 0.012));
    });
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 220, 0.014, 4, false);
  };
  const ring = new THREE.TorusGeometry(SR + 0.012, 0.016, 5, 16);
  for (const [y0, h] of [[3.49, 1.42], [1.42, 0.43], [0.78, 0.27]] as [number, number][]) {
    solid(helix(y0, h, 1, 0), cord, thin);
    solid(helix(y0, h, -1, Math.PI / 3), cord, thin);
    for (const y of [y0, y0 + h]) solid(ring, cord, thin, (m) => { m.position.y = y; m.rotation.x = Math.PI / 2; });
  }

  // Cordão solto descendo em espiral entre as amarrações, como no desenho
  {
    const pts = Array.from({ length: 80 }, (_, i) => {
      const t = i / 79;
      const a = 0.6 + t * Math.PI * 2 * 2.2;
      return new THREE.Vector3(Math.cos(a) * (SR + 0.01), 3.49 - t * 1.64, Math.sin(a) * (SR + 0.01));
    });
    solid(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 160, 0.011, 4, false), cord, thin);
  }

  // Lâminas: crescente fino com gancho na raiz, lascas no fio, friso central e rachaduras
  const q = (a: THREE.Vector2, c: THREE.Vector2, b: THREE.Vector2, t: number) =>
    new THREE.Vector2((1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x, (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y);
  const cub = (a: THREE.Vector2, b: THREE.Vector2, c: THREE.Vector2, d: THREE.Vector2, t: number) => {
    const u = 1 - t;
    return new THREE.Vector2(u ** 3 * a.x + 3 * u * u * t * b.x + 3 * u * t * t * c.x + t ** 3 * d.x, u ** 3 * a.y + 3 * u * u * t * b.y + 3 * u * t * t * c.y + t ** 3 * d.y);
  };
  // H: bico da raiz, à direita do cabo, apontando para baixo como no desenho
  const H = new THREE.Vector2(0.6, 0.1), B1 = new THREE.Vector2(0.24, 0.26), B2 = new THREE.Vector2(-0.62, 0.66), T = new THREE.Vector2(-1.78, -1.32);
  const CE = new THREE.Vector2(-1.0, -0.36), E = new THREE.Vector2(-0.04, -0.15);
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
    const s = new THREE.Shape([...back, ...edge, new THREE.Vector2(0.1, 0.0), new THREE.Vector2(0.3, 0.04), new THREE.Vector2(0.48, 0.07)]);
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
      inkStroke(outline, z, 0.055), // contorno grosso, como o traço dela
      inkStroke(line(0.42, 0.08, 0.93), z, 0.018), // friso central
      inkStroke(line(0.8, 0.12, 0.9), z, 0.012), // linha dupla do fio
      inkStroke(crack(0.16, 0.3, 1), z, 0.016),
      inkStroke(crack(0.3, 0.45, 2), z, 0.014),
      inkStroke(crack(0.46, 0.33, 3), z, 0.016),
      inkStroke(crack(0.6, 0.5, 5), z, 0.014),
      inkStroke(crack(0.76, 0.3, 4), z, 0.012),
      // sombra em traços curtos ao longo do dorso, como ela hachura no papel
      ...Array.from({ length: 11 }, (_, i) => {
        const t = 0.1 + i * 0.045;
        return inkStroke([across(t, 0.02), across(t + 0.012, 0.16 - (i % 3) * 0.03)], z, 0.007);
      }),
    ];
  };
  solid(bladeGeo(), steel, thick, (m) => (m.position.y = 4.92), [...bladeInk(0.024), ...bladeInk(-0.024)]);
  solid(bladeGeo(), steel, thick, (m) => { m.position.y = 4.2; m.scale.setScalar(1.07); }, [...bladeInk(0.024), ...bladeInk(-0.024)]);

  // Fitas rasgadas: tiras finas e duras, com farpas de tecido arrebentado apontando para cima
  const tatter = (pts: THREE.Vector3[], w0: number, seed: number, barbs: [number, number, number][]) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const M = 40;
    const L: THREE.Vector3[] = [], R: THREE.Vector3[] = [];
    const frame = (t: number) => {
      const tan = curve.getTangent(t);
      return new THREE.Vector3(-tan.y, tan.x, 0).normalize();
    };
    for (let i = 0; i <= M; i++) {
      const t = i / M;
      const p = curve.getPoint(t);
      const side = frame(t);
      // largura irregular, como pano rasgado, afinando até a ponta
      let w = w0 * (0.75 + 0.25 * Math.sin(seed * 3 + i * 1.9)) * (1 - t * 0.5);
      if (t > 0.8) w *= Math.max(0.03, (1 - t) / 0.2);
      L.push(p.clone().addScaledVector(side, w / 2));
      R.push(p.clone().addScaledVector(side, -w / 2));
    }
    const pos: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= M; i++) pos.push(L[i].x, L[i].y, L[i].z, R[i].x, R[i].y, R[i].z);
    for (let i = 0; i < M; i++) { const k = i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    // farpas: triângulos finos saindo da borda e subindo, cada um com contorno de nanquim
    const ink: THREE.Object3D[] = [inkTube(L, 0.011, 60), inkTube(R, 0.011, 60)];
    for (const [t, dir, len] of barbs) {
      const p = curve.getPoint(t);
      const side = frame(t).multiplyScalar(dir);
      const base1 = p.clone().addScaledVector(side, w0 * 0.35).add(new THREE.Vector3(0, 0.035, 0));
      const base2 = p.clone().addScaledVector(side, w0 * 0.35).add(new THREE.Vector3(0, -0.035, 0));
      const tip = p.clone().addScaledVector(side, w0 * 0.35 + len * 0.75).add(new THREE.Vector3(0, len * 0.65, 0));
      const k = pos.length / 3;
      pos.push(base1.x, base1.y, base1.z, base2.x, base2.y, base2.z, tip.x, tip.y, tip.z);
      idx.push(k, k + 1, k + 2);
      ink.push(inkTube([base2, tip.clone().lerp(base2, 0.5).add(new THREE.Vector3(0.01 * dir, 0, 0)), tip], 0.009, 6));
      ink.push(inkTube([base1, tip], 0.008, 4));
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    solid(g, cloth, null, undefined, ink);
  };
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  // Esquerda: sai sob a segunda lâmina, abre para fora e termina em ponta
  tatter([V(-0.09, 3.5, 0.04), V(-0.17, 3.2, 0.05), V(-0.27, 2.96, 0.06), V(-0.21, 2.48, 0.04), V(-0.24, 2.0, 0.05)], 0.08, 1,
    [[0.3, 1, 0.12], [0.55, 1, 0.09], [0.78, -1, 0.1]]);
  // Direita: mais longa, vai se afastando do cabo até a amarração de baixo
  tatter([V(0.09, 3.5, -0.03), V(0.16, 3.0, -0.04), V(0.22, 2.55, -0.03), V(0.32, 2.05, -0.05), V(0.4, 1.7, -0.04), V(0.42, 1.48, -0.03)], 0.085, 2,
    [[0.22, -1, 0.1], [0.45, -1, 0.13], [0.7, -1, 0.1], [0.62, 1, 0.08]]);
  // Fio mais fino junto do cabo, à esquerda
  tatter([V(-0.08, 3.46, -0.05), V(-0.1, 3.15, -0.06), V(-0.12, 2.85, -0.05)], 0.04, 3, [[0.6, 1, 0.07]]);
  // Fita curta pendurada na amarração de baixo
  tatter([V(0.09, 0.8, 0.04), V(0.15, 0.55, 0.05), V(0.12, 0.3, 0.04), V(0.17, 0.12, 0.03)], 0.05, 5, [[0.5, -1, 0.07]]);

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
    const dist = 11 / Math.min(1, camera.aspect * 1.25);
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
