import * as THREE from "three";
import { buildCottage, buildHome, buildVillage, buildWorkshop, P, type Glow, type Island } from "./build";
import { Volume, rng } from "./volume";

/** One camera framing: a subject, where the camera sits relative to it, and how far to slide it sideways. */
type Shot = { subject: THREE.Vector3; offset: THREE.Vector3; shift: number; lift?: number; mood: Mood };

/** Light and air per section: sky colours, how far you can see, how strong the sun is, how much the lamps glow. */
type Mood = { top: number; horizon: number; warm: number; sun: number; reach: number; glow: number };

const DAY: Mood = { top: 0xb7cee4, horizon: 0xe8eff5, warm: 0.6, sun: 2.7, reach: 1.6, glow: 1 };
const OPEN: Mood = { top: 0xb0c8e0, horizon: 0xe4ecf3, warm: 0.5, sun: 2.6, reach: 1.7, glow: 1 };
const DUSK: Mood = { top: 0xa6bbd4, horizon: 0xdfe4ec, warm: 0.9, sun: 1.9, reach: 1.8, glow: 1.6 };
const STILL: Mood = { top: 0xb3cae1, horizon: 0xe6edf4, warm: 0.45, sun: 2.5, reach: 1.8, glow: 1.1 };
const HOME: Mood = { top: 0xbfd1e3, horizon: 0xf0ede9, warm: 1, sun: 2.5, reach: 1.6, glow: 1.3 };

type Placed = Island & { name: string; group: THREE.Group; origin: THREE.Vector3; phase: number };

const HAZE = new THREE.Color(0xebf0f3);
const EMBER = new THREE.Color(0xfe711d);
const EMBER_LIGHT = new THREE.Color(0xffb27a);

const ease = (t: number) => t * t * (3 - 2 * t);
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

export type WorldOptions = { reducedMotion: boolean; mobile: boolean };

export class World {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(28, 1, 1, 900);
  private sun: THREE.DirectionalLight;
  private hemi: THREE.HemisphereLight;
  private sky: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;
  private halos!: THREE.Group;
  private haloList: { sprite: THREE.Sprite; island: Placed; key: string; base: THREE.Vector3; size: number }[] = [];
  private glowLevel = 1;
  private underColor = { value: new THREE.Color(0xe6edf4) };
  private islands: Placed[] = [];
  private glowMesh!: THREE.InstancedMesh;
  private glowList: (Glow & { island: Placed })[] = [];
  private groupPulse = new Map<string, number>();
  private packets!: THREE.InstancedMesh;
  private routes: { from: Placed; to: Placed; period: number; offset: number; fired: number }[] = [];
  private clouds: { mesh: THREE.Object3D; speed: number; span: number; base: THREE.Vector3 }[] = [];
  private build!: { mesh: THREE.InstancedMesh; ghost: THREE.InstancedMesh; targets: THREE.Vector3[]; island: Placed };
  private shots: Shot[] = [];
  private progress = 0;
  private shown = 0;
  private pointer = new THREE.Vector2();
  private pointerSmooth = new THREE.Vector2();
  private start = performance.now();
  private last = performance.now();
  private raf = 0;
  private running = false;
  private dirty = true;
  private opts: WorldOptions;
  private tmp = new THREE.Object3D();
  private tmpColor = new THREE.Color();
  private lanternLight: THREE.PointLight;
  private squareLight: THREE.PointLight;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: WorldOptions,
  ) {
    this.opts = opts;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.mobile ? 1.5 : 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.toneMappingExposure = 1;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.scene.fog = new THREE.Fog(HAZE, 120, 420);
    this.sky = skyDome();
    this.scene.add(this.sky);

    this.hemi = new THREE.HemisphereLight(0xdde8f3, 0xdcd8cf, 1.15);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
    this.sun.castShadow = true;
    const sm = opts.mobile ? 1024 : 2048;
    this.sun.shadow.mapSize.set(sm, sm);
    const sc = this.sun.shadow.camera;
    sc.left = -46;
    sc.right = 46;
    sc.top = 46;
    sc.bottom = -46;
    sc.near = 1;
    sc.far = 260;
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.04;
    this.sun.shadow.radius = 5;
    this.scene.add(this.sun, this.sun.target);

    this.lanternLight = new THREE.PointLight(EMBER_LIGHT, 0, 26, 1.6);
    this.squareLight = new THREE.PointLight(EMBER_LIGHT, 0, 30, 1.6);
    this.scene.add(this.lanternLight, this.squareLight);

    this.compose();
    this.resize();
  }

  /** Place every island, the routes between them, the clouds and the camera shots. */
  private compose() {
    const home = this.place("home", buildHome(), new THREE.Vector3(0, 0, 0));
    const ana = this.place("ana", buildCottage(3), new THREE.Vector3(-104, 6, -112));
    const leo = this.place("leo", buildCottage(4), new THREE.Vector3(56, -3, -62));
    const village = this.place("village", buildVillage(), new THREE.Vector3(-20, -18, -190));
    const shopIsland = buildWorkshop();
    const workshop = this.place("workshop", shopIsland, new THREE.Vector3(92, -12, -168));

    this.lanternLight.position.copy(home.origin).add(new THREE.Vector3(...home.dock));
    this.squareLight.position.copy(village.origin).add(new THREE.Vector3(0, 4, 0));

    this.routes = [
      { from: ana, to: home, period: 6.5, offset: 0.4, fired: -1 },
      { from: home, to: leo, period: 7.5, offset: 3.1, fired: -1 },
      { from: home, to: village, period: 8, offset: 1.6, fired: -1 },
      { from: village, to: workshop, period: 10, offset: 6.4, fired: -1 },
      { from: workshop, to: home, period: 11, offset: 2.4, fired: -1 },
    ];

    this.makeGlow();
    this.makePackets();
    this.makeBuild(workshop, shopIsland.yard);
    this.makeClouds();
    this.makeFogBanks();

    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    // Desktop framings. Text sits left on most shots, so subjects sit right.
    this.shots = [
      { subject: v(0, 5, 0), offset: v(70, 38, 92), shift: -20, mood: DAY },
      { subject: v(-6, 2, -48), offset: v(80, 92, 190), shift: -50, lift: 0.16, mood: OPEN },
      { subject: v(-20, -14, -190), offset: v(74, 48, 98), shift: -19, lift: 0.15, mood: DUSK },
      { subject: v(92, -8, -168), offset: v(60, 40, 84), shift: 15, mood: STILL },
      { subject: v(6, -4, -100), offset: v(150, 120, 250), shift: -66, mood: OPEN },
      { subject: v(0, 6, 0), offset: v(-70, 22, 84), shift: -20, mood: HOME },
    ];
  }

  private place(name: string, island: Island, origin: THREE.Vector3): Placed {
    const group = new THREE.Group();
    group.position.copy(origin);
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 });
    // Rock dissolves into the haze toward the tip, so islands float instead of hanging.
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.under = this.underColor;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nvarying float vLocalY;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvLocalY = position.y;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying float vLocalY;\nuniform vec3 under;")
        .replace("#include <fog_fragment>", "gl_FragColor.rgb = mix(gl_FragColor.rgb, under, smoothstep(-1.0, -13.0, vLocalY) * 0.72);\n#include <fog_fragment>");
    };
    const solid = new THREE.Mesh(island.solid.mesh(), mat);
    solid.castShadow = true;
    solid.receiveShadow = true;
    group.add(solid);
    if (island.water.size) {
      const wg = island.water.mesh({ solid: (x, y, z) => island.water.has(x, y, z) || island.solid.has(x, y, z), jitter: 0.01 });
      wg.translate(0, -0.18, 0);
      const water = new THREE.Mesh(
        wg,
        new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.05, transparent: true, opacity: 0.86 }),
      );
      water.receiveShadow = true;
      group.add(water);
    }
    this.scene.add(group);
    const p: Placed = { ...island, name, group, origin: origin.clone(), phase: rng(name.length * 31)() * Math.PI * 2 };
    this.islands.push(p);
    return p;
  }

  private makeGlow() {
    for (const isl of this.islands) for (const g of isl.glow) this.glowList.push({ ...g, island: isl });
    const geo = new THREE.BoxGeometry(0.92, 0.92, 0.92);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    this.glowMesh = new THREE.InstancedMesh(geo, mat, this.glowList.length);
    this.glowMesh.frustumCulled = false;
    this.glowList.forEach((_g, i) => this.glowMesh.setColorAt(i, EMBER_LIGHT));
    this.scene.add(this.glowMesh);

    // One halo per light group, at the group's centre.
    const tex = haloTexture();
    this.halos = new THREE.Group();
    const groups = new Map<string, { island: Placed; sum: THREE.Vector3; n: number; strength: number }>();
    for (const g of this.glowList) {
      const key = `${g.island.name}:${g.group}`;
      const e = groups.get(key) ?? { island: g.island, sum: new THREE.Vector3(), n: 0, strength: g.strength };
      e.sum.add(new THREE.Vector3(g.x + 0.5, g.y + 0.5, g.z + 0.5));
      e.n++;
      groups.set(key, e);
    }
    for (const [key, e] of groups) {
      const mat = new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: true });
      const sprite = new THREE.Sprite(mat);
      const size = key.endsWith(":lantern") ? 14 : key.endsWith(":square") ? 9 : 5 + e.n * 0.6;
      this.halos.add(sprite);
      this.haloList.push({ sprite, island: e.island, key, base: e.sum.divideScalar(e.n), size });
    }
    this.scene.add(this.halos);
  }

  private makePackets() {
    const per = 16;
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: true });
    this.packets = new THREE.InstancedMesh(geo, mat, this.routes.length * per);
    this.packets.frustumCulled = false;
    for (let i = 0; i < this.routes.length * per; i++) this.packets.setColorAt(i, EMBER);
    this.scene.add(this.packets);
  }

  /**
   * The agent workshop: a small house is first shown as a pale proposal,
   * holds for a moment (the agent asking), then is built block by block.
   */
  private makeBuild(island: Placed, yard: [number, number, number]) {
    const plan = new Volume();
    const [yx, yy, yz] = yard;
    const W = 2;
    for (let y = 0; y < 4; y++)
      for (let x = -W; x <= W; x++)
        for (let z = -W; z <= W; z++) {
          const edge = Math.abs(x) === W || Math.abs(z) === W;
          if (!edge) continue;
          if (z === W && x === 0 && y < 2) continue; // door
          if (y === 2 && z === W && Math.abs(x) === 2) continue;
          if (y === 2 && x === W && z === 0) continue; // window
          plan.set(yx + x, yy + y, yz + z, y === 0 ? P.stone[(x + z) & 3] : P.wall[(((x * 3 + y + z) % 3) + 3) % 3]);
        }
    for (let k = 0; k <= W + 1; k++)
      for (let x = -W - 1 + k; x <= W + 1 - k; x++)
        for (let z = -W - 1 + k; z <= W + 1 - k; z++) {
          plan.set(yx + x, yy + 4 + k, yz + z, k === W + 1 ? 0xfe711d : P.roofEmber[(x + z + k) & 1]);
        }
    const list = [...plan.entries()].sort((a, b) => a[1] - b[1] || Math.atan2(a[2] - yz, a[0] - yx) - Math.atan2(b[2] - yz, b[0] - yx));
    const targets = list.map(([x, y, z]) => new THREE.Vector3(x + 0.5, y + 0.5, z + 0.5));
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.9 }), targets.length);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    list.forEach((e, i) => mesh.setColorAt(i, this.tmpColor.setHex(e[3])));
    const ghost = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.96, 0.96, 0.96),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false }),
      targets.length,
    );
    targets.forEach((p, i) => {
      this.tmp.position.copy(p);
      this.tmp.scale.setScalar(1);
      this.tmp.updateMatrix();
      ghost.setMatrixAt(i, this.tmp.matrix);
    });
    island.group.add(mesh, ghost);
    this.build = { mesh, ghost, targets, island };
  }

  /** Clouds: loose clusters of soft puffs drifting below and between islands. */
  private makeClouds() {
    const tex = puffTexture();
    const r = rng(77);
    const anchors: [number, number, number][] = [
      [14, -26, -34],
      [-80, -6, -56],
      [36, -24, -100],
      [-40, -36, -205],
      [140, -40, -150],
      [-120, 4, -130],
    ];
    anchors.forEach(([x, y, z]) => {
      const group = new THREE.Group();
      const n = 5 + Math.floor(r() * 4);
      for (let i = 0; i < n; i++) {
        const mat = new THREE.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, opacity: 0.5 + r() * 0.3, depthWrite: false, fog: true });
        const sp = new THREE.Sprite(mat);
        const w = 12 + r() * 16;
        sp.scale.set(w, w * 0.55, 1);
        sp.position.set((r() - 0.5) * 34, (r() - 0.5) * 4, (r() - 0.5) * 14);
        group.add(sp);
      }
      group.position.set(x, y, z);
      this.scene.add(group);
      this.clouds.push({ mesh: group, speed: 0.35 + r() * 0.45, span: 60, base: group.position.clone() });
    });
  }

  /** Soft haze pooled under each island so the rock fades into air, as in the references. */
  private makeFogBanks() {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(255,255,255,0.95)");
    grad.addColorStop(0.5, "rgba(255,255,255,0.5)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    for (const isl of this.islands) {
      const r = isl.radius;
      for (const [dx, dy, dz, k] of [
        [0, -r * 1.05, r * 0.4, 3.4],
        [r * 0.7, -r * 1.2, r * 0.6, 2.4],
        [-r * 0.6, -r * 1.1, r * 0.2, 2.6],
      ]) {
        const mat = new THREE.SpriteMaterial({ map: tex, color: 0xf3f7fb, transparent: true, opacity: 0.55, depthWrite: false, fog: true });
        const sp = new THREE.Sprite(mat);
        sp.position.set(dx, dy, dz);
        sp.scale.set(r * k, r * k * 0.42, 1);
        isl.group.add(sp);
      }
    }
  }

  resize() {
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h, false);
    const pr = this.renderer.getPixelRatio();
    this.sky.material.uniforms.res.value.set(w * pr, h * pr);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.dirty = true;
  }

  setProgress(p: number) {
    if (Math.abs(p - this.progress) > 1e-4) this.dirty = true;
    this.progress = p;
  }

  setPointer(x: number, y: number) {
    this.pointer.set(x, y);
  }

  play() {
    if (this.running) return;
    this.running = true;
    const loop = () => {
      if (!this.running) return;
      this.raf = requestAnimationFrame(loop);
      this.frame();
    };
    loop();
  }

  pause() {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  /** Render a single frame (used for reduced motion). */
  renderOnce() {
    this.frame(true);
  }

  dispose() {
    this.pause();
    this.renderer.dispose();
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
    });
  }

  private frameShot(p: number) {
    const portrait = this.camera.aspect < 0.9;
    const i = Math.max(0, Math.min(this.shots.length - 1, Math.floor(p)));
    const j = Math.min(this.shots.length - 1, i + 1);
    const t = ease(Math.max(0, Math.min(1, p - i)));
    const a = this.shots[i];
    const b = this.shots[j];
    const subject = a.subject.clone().lerp(b.subject, t);
    const offset = a.offset.clone().lerp(b.offset, t);
    let shift = a.shift + (b.shift - a.shift) * t;
    let lift = 0;
    if (portrait) {
      // Narrow screens: centre the subject sideways, push it into the upper half, and back off.
      offset.multiplyScalar(1.75);
      shift = 0;
      lift = offset.length() * ((a.lift ?? 0.085) + ((b.lift ?? 0.085) - (a.lift ?? 0.085)) * t);
    }
    const forward = offset.clone().multiplyScalar(-1).normalize();
    const right = new THREE.Vector3().crossVectors(forward, new THREE.Vector3(0, 1, 0)).normalize();
    const up = new THREE.Vector3().crossVectors(right, forward).normalize();
    const pan = right.multiplyScalar(shift).add(up.multiplyScalar(-lift));
    const look = subject.clone().add(pan);
    const pos = subject.clone().add(offset).add(pan);
    const mix = (k: keyof Mood) => a.mood[k] + (b.mood[k] - a.mood[k]) * t;
    const top = new THREE.Color(a.mood.top).lerp(new THREE.Color(b.mood.top), t);
    const horizon = new THREE.Color(a.mood.horizon).lerp(new THREE.Color(b.mood.horizon), t);
    return { pos, look, top, horizon, warm: mix("warm"), sun: mix("sun"), reach: mix("reach"), glow: mix("glow") };
  }

  private frame(force = false) {
    const now = performance.now();
    const time = (now - this.start) / 1000;
    const still = this.opts.reducedMotion;
    // Scroll is smoothed here so the camera glides even with a stepped wheel.
    const dt = Math.min(0.1, (now - this.last) / 1000);
    this.last = now;
    const k = still ? 1 : 1 - Math.exp(-dt * 3.2);
    this.shown += (this.progress - this.shown) * k;
    if (!still) this.pointerSmooth.lerp(this.pointer, 1 - Math.exp(-dt * 2));
    if (!force && still && !this.dirty) return;
    this.dirty = false;

    const { pos, look, top, horizon, warm, sun, reach, glow } = this.frameShot(this.shown);
    // Arrival: the camera settles in from a little further out while the haze clears.
    const intro = still ? 1 : easeOut(Math.min(1, time / 3.2));
    const fromFar = pos.clone().sub(look).multiplyScalar(0.22 * (1 - intro));
    pos.add(fromFar);
    pos.y += (1 - intro) * 10;
    if (!still) {
      pos.x += this.pointerSmooth.x * 2.2 + Math.sin(time * 0.11) * 1.2;
      pos.y += -this.pointerSmooth.y * 1.4 + Math.sin(time * 0.17) * 0.6;
    }
    this.camera.position.copy(pos);
    this.camera.lookAt(look);
    const fog = this.scene.fog as THREE.Fog;
    const dist = pos.distanceTo(look);
    fog.color.copy(horizon).lerp(top, 0.45);
    fog.near = dist * (0.5 + 0.42 * intro);
    fog.far = dist * reach + 40;
    const u = this.sky.material.uniforms;
    u.top.value.copy(top);
    u.horizon.value.copy(horizon);
    u.warm.value = warm;
    this.sky.position.copy(pos);
    this.sun.intensity = sun * 0.78;
    this.hemi.intensity = 0.95 + sun * 0.1;
    this.glowLevel = glow;
    this.underColor.value.copy(horizon).lerp(top, 0.3);

    // Sun follows the subject so shadows stay crisp where the camera looks.
    // Key light from the upper left of the frame, so every island has a lit face and a shadow side.
    {
      const fwd = look.clone().sub(pos).setY(0).normalize();
      const left = new THREE.Vector3(fwd.z, 0, -fwd.x);
      this.sun.position.copy(look).addScaledVector(left, 70).addScaledVector(fwd, -30).add(new THREE.Vector3(0, 110, 0));
    }
    this.sun.target.position.copy(look);

    // Islands breathe up and down very slowly.
    for (const isl of this.islands) {
      isl.group.position.y = isl.origin.y + (still ? 0 : Math.sin(time * 0.35 + isl.phase) * 0.45);
    }

    this.updateClouds(time, still);
    this.updatePackets(time, still);
    this.updateGlow(time, still);
    this.updateBuild(time, still);

    this.renderer.render(this.scene, this.camera);
  }

  private updateClouds(time: number, still: boolean) {
    for (const c of this.clouds) {
      const dx = still ? 0 : ((time * c.speed) % c.span) - c.span / 2;
      c.mesh.position.x = c.base.x + dx;
    }
  }

  private dockWorld(isl: Placed) {
    return new THREE.Vector3(...isl.dock).add(isl.group.position).add(new THREE.Vector3(0.5, 0.5, 0.5));
  }

  private updatePackets(time: number, still: boolean) {
    const per = 16;
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const pt = new THREE.Vector3();
    this.routes.forEach((r, ri) => {
      a.copy(this.dockWorld(r.from));
      b.copy(this.dockWorld(r.to));
      mid.copy(a).lerp(b, 0.5);
      mid.y += a.distanceTo(b) * 0.28 + 6;
      // Each route sends one message per period; the flight takes 45% of it.
      const cycle = (time + r.offset) / r.period;
      const n = Math.floor(cycle);
      const phase = still ? 0.55 : (cycle - n) / 0.45;
      if (!still && phase >= 1 && r.fired !== n) {
        r.fired = n;
        this.pulse(r.to);
      }
      for (let k = 0; k < per; k++) {
        const idx = ri * per + k;
        const t = phase - k * 0.011;
        if (t < 0 || t > 1) {
          this.tmp.scale.setScalar(0);
        } else {
          bezier(a, mid, b, easeInOut(t), pt);
          this.tmp.position.copy(pt);
          const s = k === 0 ? 1 : 0.55 * Math.pow(1 - k / per, 1.3) + 0.08;
          this.tmp.scale.setScalar(s);
        }
        this.tmp.rotation.set(0, 0, 0);
        this.tmp.updateMatrix();
        this.packets.setMatrixAt(idx, this.tmp.matrix);
        this.packets.setColorAt(idx, k === 0 ? EMBER : this.tmpColor.copy(EMBER).lerp(EMBER_LIGHT, k / per));
      }
    });
    this.packets.instanceMatrix.needsUpdate = true;
    if (this.packets.instanceColor) this.packets.instanceColor.needsUpdate = true;
  }

  private pulse(isl: Placed) {
    const groups = new Set(isl.glow.map((g) => g.group));
    for (const g of groups) this.groupPulse.set(`${isl.name}:${g}`, performance.now());
  }

  private updateGlow(time: number, still: boolean) {
    const now = performance.now();
    let lantern = 0;
    this.glowList.forEach((g, i) => {
      const key = `${g.island.name}:${g.group}`;
      const since = (now - (this.groupPulse.get(key) ?? -1e9)) / 1000;
      const flash = still ? 0 : Math.max(0, 1 - since / 1.6);
      const flicker = still ? 0 : Math.sin(time * 2.1 + i) * 0.04;
      const level = (0.7 + flicker) * Math.min(1.3, this.glowLevel) + flash * 0.6 * g.strength;
      if (g.group === "lantern") lantern = Math.max(lantern, level);
      this.tmp.position.set(g.x + 0.5, g.y + 0.5, g.z + 0.5).add(g.island.group.position);
      this.tmp.scale.setScalar(1);
      this.tmp.updateMatrix();
      this.glowMesh.setMatrixAt(i, this.tmp.matrix);
      this.glowMesh.setColorAt(i, this.tmpColor.copy(EMBER_LIGHT).multiplyScalar(Math.min(1.25, level)));
    });
    this.glowMesh.instanceMatrix.needsUpdate = true;
    if (this.glowMesh.instanceColor) this.glowMesh.instanceColor.needsUpdate = true;
    for (const h of this.haloList) {
      const since = (now - (this.groupPulse.get(h.key) ?? -1e9)) / 1000;
      const flash = still ? 0 : Math.max(0, 1 - since / 1.8);
      const breathe = still ? 0 : Math.sin(time * 0.9 + h.size) * 0.05;
      h.sprite.position.copy(h.base).add(h.island.group.position);
      h.sprite.scale.setScalar(h.size * (1 + flash * 0.5));
      h.sprite.material.opacity = Math.min(1, (0.32 + breathe) * this.glowLevel + flash * 0.55);
    }
    this.lanternLight.intensity = 26 * lantern * this.glowLevel;
    const home = this.islands[0];
    this.lanternLight.position.set(home.dock[0] + 0.5, home.dock[1] + 0.5, home.dock[2] + 0.5).add(home.group.position);
    this.squareLight.intensity = 7 * this.glowLevel;
  }

  private updateBuild(time: number, still: boolean) {
    const { mesh, ghost, targets } = this.build;
    const ask = 2.4; // proposal on show, waiting for a yes
    const step = 0.07;
    const hold = 4;
    const build = targets.length * step + 0.8;
    const total = ask + build + hold + 1;
    const t = still ? ask + build + 0.5 : time % total;
    const gm = ghost.material as THREE.MeshBasicMaterial;
    gm.opacity = t < ask ? 0.3 * Math.min(1, t / 0.6) : Math.max(0, 0.3 * (1 - (t - ask) / build));
    ghost.visible = gm.opacity > 0.01;
    targets.forEach((p, i) => {
      const local = (t - ask - i * step) / 0.6;
      let s = 1;
      let y = p.y;
      if (t > total - 1) {
        s = 1 - easeOut(Math.min(1, t - (total - 1)));
      } else if (local < 0) {
        s = 0;
      } else if (local < 1) {
        y = p.y + (1 - easeOut(local)) * 7;
      }
      this.tmp.position.set(p.x, y, p.z);
      this.tmp.scale.setScalar(Math.max(0.0001, s));
      this.tmp.updateMatrix();
      mesh.setMatrixAt(i, this.tmp.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
}

function easeInOut(t: number) {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function bezier(a: THREE.Vector3, m: THREE.Vector3, b: THREE.Vector3, t: number, out: THREE.Vector3) {
  const u = 1 - t;
  return out.set(u * u * a.x + 2 * u * t * m.x + t * t * b.x, u * u * a.y + 2 * u * t * m.y + t * t * b.y, u * u * a.z + 2 * u * t * m.z + t * t * b.z);
}

/**
 * Sky dome: a cool gradient from a pale horizon to a soft blue top, with a
 * warm bloom on the upper left where the light comes from.
 */
function skyDome() {
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      top: { value: new THREE.Color(0xdfe9f2) },
      horizon: { value: new THREE.Color(0xeef2f4) },
      warm: { value: 0.5 },
      res: { value: new THREE.Vector2(1, 1) },
    },
    vertexShader: /* glsl */ `
      void main() {
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    // The sky is painted in screen space: bright haze in the upper left where
    // the light comes from, settling into cool blue toward the lower right.
    fragmentShader: /* glsl */ `
      uniform vec3 top;
      uniform vec3 horizon;
      uniform float warm;
      uniform vec2 res;
      void main() {
        vec2 uv = gl_FragCoord.xy / res;
        float d = clamp(distance(uv, vec2(-0.05, 1.08)) / 1.45, 0.0, 1.0);
        vec3 c = mix(horizon, top, smoothstep(0.08, 0.95, d));
        float bloom = 1.0 - smoothstep(0.0, 0.55, d);
        c = mix(c, vec3(1.0, 0.985, 0.96), bloom * (0.35 + 0.35 * warm));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(600, 32, 16), mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}

function puffTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 70, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.45, "rgba(255,255,255,0.7)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft round light used for halos around windows and lanterns. */
function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,190,130,0.9)");
  grad.addColorStop(0.25, "rgba(255,160,90,0.45)");
  grad.addColorStop(0.6, "rgba(255,140,70,0.12)");
  grad.addColorStop(1, "rgba(255,140,70,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
