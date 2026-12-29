// Steep Overhead Broadcast 3D WebGL Curling Renderer (Three.js r158).
// Renders pebbled ice shader, 3D Scottish granite stones, animated 3D sweepers with brooms,
// luminous brush trails, impact shockwaves/chips, live Pebble Memory aim curve,
// 3D brass measuring caliper, and 4 characterful curling rinks.

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_MAX_Z, SHEET_LEN } from './iceField.js';
import { STONE_R, TEE_Z, BACK_LINE_Z } from './physics.js';
import {
  createSheetTexture,
  createGraniteTexture,
  createWoodTexture,
  createTartanTexture,
  createGlowTexture,
} from './textures.js';
import { createIceMaterial } from './shaders.js';
import { getVenue } from './venues.js';

const THREE = window.THREE;

function mk(parent, geo, mat, pos = null, rot = null, cast = false) {
  const m = new THREE.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (cast) m.castShadow = true;
  if (parent) parent.add(m);
  return m;
}

export class Rink3D {
  constructor(canvas, iceField) {
    this.canvas = canvas;
    this.iceField = iceField;
    this.venue = getVenue('highland');
    this.clockTime = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
    this.camPos = new THREE.Vector3(0, 9.6, 4.35);
    this.camLook = new THREE.Vector3(0, 0, 1.35);
    this.camTargetPos = this.camPos.clone();
    this.camTargetLook = this.camLook.clone();

    this.graniteTex = createGraniteTexture();
    this.glowTex = createGlowTexture();
    this.warmGlowTex = createGlowTexture('rgba(255,220,130,1)', 'rgba(255,150,40,0)');

    this.fieldTex = new THREE.DataTexture(
      this.iceField.texData,
      this.iceField.width,
      this.iceField.height,
      THREE.RGBAFormat
    );
    this.fieldTex.minFilter = THREE.LinearFilter;
    this.fieldTex.magFilter = THREE.LinearFilter;
    this.fieldTex.needsUpdate = true;

    this.venueGroup = new THREE.Group();
    this.stonesGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this.scene.add(this.venueGroup, this.stonesGroup, this.fxGroup);
    this.stoneMeshes = new Map();

    this.initLights();
    this.initIceSheet();
    this.initSweepers();
    this.initAimVisuals();
    this.initCaliper();
    this.initParticles();

    this.shockwaves = [];
    this.motionArcs = [];
    this.brushRibbons = [];

    this.setVenue('highland');
    this.resize();
  }

  initLights() {
    this.ambientLight = new THREE.AmbientLight(0xffe6cc, 0.8);
    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 1.05);
    this.keyLight.position.set(5.5, 16, 6.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 10;
    Object.assign(this.keyLight.shadow.camera, { near: 2, far: 36, left: -d, right: d, top: d, bottom: -d });
    this.keyLight.shadow.bias = -0.0005;
    this.fillLight = new THREE.DirectionalLight(0xa3c9ee, 0.45);
    this.fillLight.position.set(-6, 10, -4);
    this.scene.add(this.ambientLight, this.keyLight, this.fillLight);
  }

  initIceSheet() {
    const geom = new THREE.PlaneGeometry(SHEET_HALF_W * 2, SHEET_LEN, 1, 1);
    const cz = (SHEET_MIN_Z + SHEET_MAX_Z) * 0.5;
    this.sheetTex = createSheetTexture(this.venue);
    this.iceMat = createIceMaterial(this.sheetTex, this.fieldTex, this.venue);
    this.iceMesh = mk(this.scene, geom, this.iceMat, [0, 0, cz], [-Math.PI / 2, 0, 0]);
    const sh = mk(this.scene, geom, new THREE.ShadowMaterial({ opacity: 0.24 }), [0, 0.001, cz], [-Math.PI / 2, 0, 0]);
    sh.receiveShadow = true;
  }

  /** Build two articulated 3D curling sweepers with connected broom shafts & pads flush on ice. */
  initSweepers() {
    this.sweepersGroup = new THREE.Group();
    this.sweepers = [];

    const makeSweeper = (side) => {
      const root = new THREE.Group();
      mk(root, new THREE.CircleGeometry(0.28, 20), new THREE.MeshBasicMaterial({ color: 0x091624, transparent: true, opacity: 0.26 }), [0, 0.005, 0], [-Math.PI / 2, 0, 0]);

      const legMat = new THREE.MeshStandardMaterial({ color: 0x1e2530, roughness: 0.78 });
      const legGeo = new THREE.CylinderGeometry(0.052, 0.046, 0.54, 10);
      const legL = mk(root, legGeo, legMat, [-0.08, 0.27, 0.06], [-0.22, 0, 0]);
      const legR = mk(root, legGeo, legMat, [0.08, 0.27, -0.06], [0.22, 0, 0]);

      const torsoGroup = new THREE.Group();
      torsoGroup.position.set(0, 0.5, 0);
      torsoGroup.rotation.x = -0.32;

      const jerseyMat = new THREE.MeshStandardMaterial({ color: 0xc92a2a, roughness: 0.55 });
      mk(torsoGroup, new THREE.CylinderGeometry(0.14, 0.12, 0.42, 12), jerseyMat, [0, 0.21, 0], null, true);
      mk(torsoGroup, new THREE.CylinderGeometry(0.144, 0.138, 0.095, 12), new THREE.MeshStandardMaterial({ color: 0xf7f9fc, roughness: 0.5 }), [0, 0.27, 0]);
      mk(torsoGroup, new THREE.SphereGeometry(0.105, 12, 10), new THREE.MeshStandardMaterial({ color: 0xf0c7a4, roughness: 0.6 }), [0, 0.5, -0.03]);

      const capMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.8 });
      mk(torsoGroup, new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), capMat, [0, 0.52, -0.03]);

      // Connected broom rig anchored at hands -> angled INWARD straight down to pad on ice!
      const broomRig = new THREE.Group();
      broomRig.position.set(-side * 0.12, 0.30, -0.10);

      const broomStick = new THREE.Group();
      broomStick.rotation.z = -side * 0.56;
      broomStick.rotation.x = 0.24;
      const shaftMat = new THREE.MeshStandardMaterial({ color: 0x151a22, roughness: 0.3, metalness: 0.45 });
      mk(broomStick, new THREE.CylinderGeometry(0.016, 0.016, 1.08, 8), shaftMat, [0, -0.36, 0]);
      mk(broomStick, new THREE.BoxGeometry(0.26, 0.048, 0.10), new THREE.MeshStandardMaterial({ color: 0xf8c630, roughness: 0.4 }), [0, -0.90, 0], [0, -side * 0.18, side * 0.54]);
      mk(broomStick, new THREE.BoxGeometry(0.24, 0.024, 0.085), new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.7 }), [0, -0.925, 0], [0, -side * 0.18, side * 0.54]);
      broomRig.add(broomStick);

      const armGeo = new THREE.CylinderGeometry(0.034, 0.03, 0.38, 8);
      mk(broomRig, armGeo, jerseyMat, [side * 0.04, -0.04, 0.02], [0.2, 0, -side * 0.65]);
      mk(broomRig, armGeo, jerseyMat, [-side * 0.08, -0.14, -0.04], [0.2, 0, -side * 0.45]);

      torsoGroup.add(broomRig);
      root.add(torsoGroup);
      this.sweepersGroup.add(root);
      return { root, side, torsoGroup, broomRig, jerseyMat, capMat, legL, legR };
    };

    this.sweepers.push(makeSweeper(-1), makeSweeper(1));
    this.sweepersGroup.visible = false;
    this.scene.add(this.sweepersGroup);
  }

  /** Skip's broom target, live curved Pebble Memory aim ribbon, and rest-point ring. */
  initAimVisuals() {
    this.aimGroup = new THREE.Group();
    this.skipBroom = new THREE.Group();
    mk(this.skipBroom, new THREE.BoxGeometry(0.26, 0.045, 0.10), new THREE.MeshStandardMaterial({ color: 0xf4be2a, roughness: 0.4 }), [0, 0.025, 0]);
    mk(this.skipBroom, new THREE.CylinderGeometry(0.015, 0.015, 1.32, 8), new THREE.MeshStandardMaterial({ color: 0x1e2630, metalness: 0.4, roughness: 0.3 }), [0.05, 0.66, -0.07], [-0.1, 0, -0.11]);
    mk(this.skipBroom, new THREE.RingGeometry(0.15, 0.22, 28), new THREE.MeshBasicMaterial({ color: 0xffd659, side: THREE.DoubleSide, transparent: true, opacity: 0.9 }), [0, 0.012, 0], [-Math.PI / 2, 0, 0]);
    this.aimGroup.add(this.skipBroom);

    this.aimLineMesh = null;
    this.ghostRing = mk(
      this.aimGroup,
      new THREE.RingGeometry(STONE_R * 0.78, STONE_R * 1.18, 32),
      new THREE.MeshBasicMaterial({ color: 0x5ef2ff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
      [0, 0.018, 0],
      [-Math.PI / 2, 0, 0]
    );
    this.aimGroup.visible = false; // Hidden unless AIM phase!
    this.scene.add(this.aimGroup);
  }

  /** Authentic 3D Brass Measuring Caliper pivoting from the button pin (0, 0). */
  initCaliper() {
    this.caliperGroup = new THREE.Group();
    this.caliperGroup.position.set(0, 0.025, TEE_Z);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.8, roughness: 0.2 });
    const darkBrass = new THREE.MeshStandardMaterial({ color: 0x805a1b, metalness: 0.7, roughness: 0.32 });

    mk(this.caliperGroup, new THREE.CylinderGeometry(0.075, 0.095, 0.14, 18), brassMat, [0, 0.06, 0]);
    mk(this.caliperGroup, new THREE.SphereGeometry(0.055, 14, 10), brassMat, [0, 0.14, 0]);

    this.caliperArmGroup = new THREE.Group();
    this.caliperBar = mk(this.caliperArmGroup, new THREE.BoxGeometry(1.0, 0.032, 0.064), brassMat, [0.5, 0.095, 0]);
    this.caliperPointer = mk(this.caliperArmGroup, new THREE.ConeGeometry(0.038, 0.12, 10), darkBrass, [0.95, 0.055, 0], [Math.PI, 0, 0]);
    this.caliperDial = mk(this.caliperArmGroup, new THREE.CylinderGeometry(0.07, 0.07, 0.03, 18), brassMat, [0.82, 0.12, 0]);
    mk(this.caliperArmGroup, new THREE.CylinderGeometry(0.05, 0.05, 0.034, 16), new THREE.MeshBasicMaterial({ color: 0xfff7dc }), [0.82, 0.122, 0]);
    this.caliperGroup.add(this.caliperArmGroup);

    this.caliperRingA = mk(
      this.caliperGroup,
      new THREE.RingGeometry(0.47, 0.52, 64),
      new THREE.MeshBasicMaterial({ color: 0xff4040, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
      [0, 0.01, 0],
      [-Math.PI / 2, 0, 0]
    );
    this.caliperRingB = mk(
      this.caliperGroup,
      new THREE.RingGeometry(0.67, 0.72, 64),
      new THREE.MeshBasicMaterial({ color: 0xffcc29, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }),
      [0, 0.008, 0],
      [-Math.PI / 2, 0, 0]
    );
    this.caliperGroup.visible = false;
    this.scene.add(this.caliperGroup);
  }

  initParticles() {
    const maxP = 260;
    this.particles = [];
    this.pPositions = new Float32Array(maxP * 3);
    this.pColors = new Float32Array(maxP * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pColors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.17,
      map: this.glowTex,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.particlePoints = new THREE.Points(geo, mat);
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
    this.maxParticles = maxP;
  }

  spawnParticle(x, y, z, vx, vy, vz, life, r = 0.82, g = 0.97, b = 1.0) {
    if (this.particles.length >= this.maxParticles) this.particles.shift();
    this.particles.push({ x, y, z, vx, vy, vz, life, maxLife: life, r, g, b });
  }

  /** Burst frost chips & expanding 3D shockwave on granite collision. */
  spawnImpactFX(x, z, speed = 2.0, preAdvance = 0) {
    const count = Math.min(56, Math.floor(20 + speed * 12));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.21;
      const spd = (0.9 + ((i * 37) % 19) * 0.11) * Math.min(1.6, speed * 0.62);
      const warm = i % 4 === 0;
      const px = x + Math.cos(ang) * (0.08 + spd * preAdvance);
      const pz = z + Math.sin(ang) * (0.08 + spd * preAdvance);
      this.spawnParticle(
        px,
        0.10 + Math.max(0, preAdvance * 0.6),
        pz,
        Math.cos(ang) * spd,
        0.8 + (i % 5) * 0.25,
        Math.sin(ang) * spd,
        0.48 + (i % 4) * 0.12,
        warm ? 1.0 : 0.72,
        warm ? 0.86 : 0.96,
        warm ? 0.45 : 1.0
      );
    }

    const mesh = mk(
      this.fxGroup,
      new THREE.RingGeometry(0.14, 0.24, 40),
      new THREE.MeshBasicMaterial({
        color: 0x9cf0ff,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
      [x, 0.028, z],
      [-Math.PI / 2, 0, 0]
    );
    const sw = { mesh, age: preAdvance, maxAge: 0.58, maxScale: 3.6 + speed * 0.7 };
    if (preAdvance > 0) {
      const t = Math.min(0.95, preAdvance / sw.maxAge);
      mesh.scale.setScalar(1 + t * sw.maxScale);
      mesh.material.opacity = (1 - t) * 0.92;
    }
    this.shockwaves.push(sw);
  }

  addMotionArc(points, colorHex = 0xffe066, width = 0.08, opacity = 0.85) {
    if (!points || points.length < 2) return null;
    const mesh = this.buildRibbonMesh(points, width, colorHex, opacity, 0.018);
    this.fxGroup.add(mesh);
    this.motionArcs.push({ mesh, age: 0, maxAge: 1.4 });
    return mesh;
  }

  /** Vivid luminous Brush Trail ribbon for crisp overhead readability during active sweeping. */
  setActiveBrushTrail(points, intensity = 1) {
    for (const r of this.brushRibbons) {
      this.fxGroup.remove(r);
      r.geometry.dispose();
      r.material.dispose();
    }
    this.brushRibbons.length = 0;
    if (!points || points.length < 2 || intensity <= 0.05) return;

    const outer = this.buildRibbonMesh(points, 0.44, 0x35d6ff, 0.42 * intensity, 0.008);
    const core = this.buildRibbonMesh(points, 0.19, 0xe8fcff, 0.68 * intensity, 0.012);
    this.fxGroup.add(outer, core);
    this.brushRibbons.push(outer, core);
  }

  buildRibbonMesh(points, width, colorHex, opacity = 0.85, yHeight = 0.015, usePolishColor = false) {
    const n = points.length;
    const positions = new Float32Array(n * 6);
    const colors = new Float32Array(n * 6);
    const indices = [];
    const baseCol = new THREE.Color(colorHex);
    const boostCol = new THREE.Color(0x28e8ff);

    for (let i = 0; i < n; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(n - 1, i + 1)];
      let dx = next.x - prev.x;
      let dz = next.z - prev.z;
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;
      const prog = i / Math.max(1, n - 1);
      const halfW = width * 0.5 * (0.48 + 0.52 * Math.sin(Math.min(1, prog * 1.15) * 2.2 + 0.25));

      const v0 = i * 6;
      positions[v0] = p.x - nx * halfW; positions[v0 + 1] = yHeight; positions[v0 + 2] = p.z - nz * halfW;
      positions[v0 + 3] = p.x + nx * halfW; positions[v0 + 4] = yHeight; positions[v0 + 5] = p.z + nz * halfW;

      const c = baseCol.clone();
      if (usePolishColor && p.polish > 0.06) c.lerp(boostCol, Math.min(1, p.polish * 1.5));
      colors[v0] = c.r; colors[v0 + 1] = c.g; colors[v0 + 2] = c.b;
      colors[v0 + 3] = c.r; colors[v0 + 4] = c.g; colors[v0 + 5] = c.b;

      if (i < n - 1) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    geo.setIndex(indices);
    return new THREE.Mesh(
      geo,
      new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false })
    );
  }

  setVenue(venueId) {
    this.venue = getVenue(venueId);
    const v = this.venue;
    this.scene.background = new THREE.Color(v.bgHex);
    this.scene.fog = new THREE.FogExp2(v.fogHex, 0.018);

    this.ambientLight.color.setHex(v.ambientColor);
    this.ambientLight.intensity = v.ambientInt;
    this.keyLight.color.setHex(v.keyColor);
    this.keyLight.intensity = v.keyInt;
    this.fillLight.color.setHex(v.fillColor);
    this.fillLight.intensity = v.fillInt;

    if (this.sheetTex) this.sheetTex.dispose();
    this.sheetTex = createSheetTexture(v);
    this.iceMat.uniforms.uSheetTex.value = this.sheetTex;
    this.iceMat.uniforms.uIceTint.value.set(...v.iceTint);
    this.iceMat.uniforms.uLampColor.value.set(v.lampColor);

    while (this.venueGroup.children.length > 0) this.venueGroup.remove(this.venueGroup.children[0]);
    this.buildVenueProps(v);
  }

  buildVenueProps(v) {
    const cz = (SHEET_MIN_Z + SHEET_MAX_Z) * 0.5;
    const woodTex = createWoodTexture(v.boardHex, '#2c180b');
    woodTex.repeat.set(8, 1);
    const floorTex = createWoodTexture(v.floorHex, '#18100a');
    floorTex.repeat.set(6, 12);

    const deckMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8 });
    const deckGeo = new THREE.BoxGeometry(11.5, 0.2, SHEET_LEN + 6);
    mk(this.venueGroup, deckGeo, deckMat, [-SHEET_HALF_W - 5.85, -0.06, cz]);
    mk(this.venueGroup, deckGeo, deckMat, [SHEET_HALF_W + 5.85, -0.06, cz]);
    mk(this.venueGroup, new THREE.BoxGeometry(28, 0.2, 5.5), deckMat, [0, -0.06, SHEET_MIN_Z - 2.8]);

    const boardMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.56 });
    const trimMat = new THREE.MeshStandardMaterial({ color: v.boardTrimHex, roughness: 0.34, metalness: 0.45 });
    const sideGeo = new THREE.BoxGeometry(0.18, 0.34, SHEET_LEN + 0.4);
    const railGeo = new THREE.BoxGeometry(0.22, 0.05, SHEET_LEN + 0.44);
    for (const s of [-1, 1]) {
      mk(this.venueGroup, sideGeo, boardMat, [s * (SHEET_HALF_W + 0.09), 0.14, cz], null, true);
      mk(this.venueGroup, railGeo, trimMat, [s * (SHEET_HALF_W + 0.09), 0.33, cz]);
    }
    mk(this.venueGroup, new THREE.BoxGeometry(SHEET_HALF_W * 2 + 0.36, 0.38, 0.24), boardMat, [0, 0.16, SHEET_MIN_Z - 0.12]);
    mk(this.venueGroup, new THREE.BoxGeometry(SHEET_HALF_W * 2 + 0.4, 0.06, 0.28), trimMat, [0, 0.36, SHEET_MIN_Z - 0.12]);

    const addHalo = (x, y, z, col, scale = 1.4, op = 0.78) => {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: this.warmGlowTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })
      );
      sp.position.set(x, y, z);
      sp.scale.set(scale, scale, 1);
      this.venueGroup.add(sp);
    };

    if (v.props === 'barn') {
      const postMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.72 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.78, roughness: 0.26 });
      const bannerMat = new THREE.MeshStandardMaterial({ map: createTartanTexture(v.tartanPrimary, v.tartanAccent), roughness: 0.85 });

      for (const s of [-1, 1]) {
        for (const bz of [-0.6, 2.8, 6.2]) {
          mk(this.venueGroup, new THREE.BoxGeometry(0.68, 0.08, 2.2), boardMat, [s * 3.55, 0.44, bz], null, true);
          mk(this.venueGroup, new THREE.BoxGeometry(0.55, 0.42, 0.12), postMat, [s * 3.55, 0.21, bz - 0.85]);
          mk(this.venueGroup, new THREE.BoxGeometry(0.55, 0.42, 0.12), postMat, [s * 3.55, 0.21, bz + 0.85]);
        }
        for (const tz of [-1.4, 1.4, 4.4]) {
          mk(this.venueGroup, new THREE.BoxGeometry(0.06, 0.85, 1.45), bannerMat, [s * 4.55, 0.95, tz]);
          mk(this.venueGroup, new THREE.CylinderGeometry(0.025, 0.025, 1.65, 8), brassMat, [s * 4.52, 1.42, tz], [Math.PI / 2, 0, 0]);
        }
        for (const lz of [-2.2, 0.4, 3.2, 6.2]) {
          mk(this.venueGroup, new THREE.CylinderGeometry(0.055, 0.07, 2.4, 8), postMat, [s * 2.95, 1.2, lz]);
          mk(this.venueGroup, new THREE.BoxGeometry(0.55, 0.05, 0.05), brassMat, [s * 2.72, 2.32, lz]);
          mk(this.venueGroup, new THREE.ConeGeometry(0.24, 0.18, 12, 1, true), brassMat, [s * 2.52, 2.2, lz]);
          mk(this.venueGroup, new THREE.SphereGeometry(0.09, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffdf99 }), [s * 2.52, 2.1, lz]);
          addHalo(s * 2.52, 2.08, lz, 0xffb957, 1.38, 0.74);
        }
        const pt = new THREE.PointLight(0xffb554, 1.25, 14);
        pt.position.set(s * 3.2, 2.4, 1.6);
        this.venueGroup.add(pt);
      }
    } else if (v.props === 'fjord') {
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xdcebf7, roughness: 0.85 });
      const pineMat = new THREE.MeshStandardMaterial({ color: 0x1b4232, roughness: 0.8 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 });
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e252e, metalness: 0.65, roughness: 0.4 });

      for (const s of [-1, 1]) {
        for (const sz of [-2.4, 0.2, 2.9, 5.6, 8.4]) {
          const m = mk(this.venueGroup, new THREE.SphereGeometry(1.15, 12, 10), snowMat, [s * 3.85, 0.05, sz]);
          m.scale.set(1.45, 0.32, 1.7);
        }
        for (const pz of [-2.0, 0.8, 3.6, 6.4]) {
          const tree = new THREE.Group();
          tree.position.set(s * (4.15 + (Math.abs(pz) % 0.7) * 0.4), 0.1, pz);
          mk(tree, new THREE.CylinderGeometry(0.11, 0.14, 0.6, 7), trunkMat, [0, 0.3, 0]);
          mk(tree, new THREE.ConeGeometry(0.95, 1.35, 8), pineMat, [0, 1.05, 0]);
          mk(tree, new THREE.ConeGeometry(0.84, 0.45, 8), snowMat, [0, 1.52, 0]);
          mk(tree, new THREE.ConeGeometry(0.68, 1.05, 8), pineMat, [0, 1.85, 0]);
          mk(tree, new THREE.ConeGeometry(0.55, 0.42, 8), snowMat, [0, 2.22, 0]);
          this.venueGroup.add(tree);
        }
        for (const lz of [-2.0, 0.0, 2.0, 4.2, 6.4]) {
          mk(this.venueGroup, new THREE.BoxGeometry(0.11, 0.95, 0.11), trunkMat, [s * 2.66, 0.48, lz]);
          mk(this.venueGroup, new THREE.ConeGeometry(0.17, 0.14, 6), ironMat, [s * 2.66, 1.18, lz]);
          mk(this.venueGroup, new THREE.CylinderGeometry(0.085, 0.085, 0.2, 8), new THREE.MeshBasicMaterial({ color: 0xffc766 }), [s * 2.66, 1.02, lz]);
          addHalo(s * 2.66, 1.02, lz, 0xff9b36, 1.5, 0.85);
        }
        const pt = new THREE.PointLight(0xff9b36, 1.55, 13);
        pt.position.set(s * 2.9, 1.6, 0.6);
        this.venueGroup.add(pt);
      }
    } else if (v.props === 'arena') {
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.45, metalness: 0.4 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad4e, metalness: 0.8, roughness: 0.25 });
      const seatMat = new THREE.MeshStandardMaterial({ color: 0x1e3554, roughness: 0.65 });
      for (const s of [-1, 1]) {
        mk(this.venueGroup, new THREE.PlaneGeometry(0.14, SHEET_LEN), new THREE.MeshBasicMaterial({ color: 0xd4a64a }), [s * 3.15, 0.05, cz], [-Math.PI / 2, 0, 0]);
        for (let t = 0; t < 2; t++) {
          mk(this.venueGroup, new THREE.BoxGeometry(0.95, 0.35 + t * 0.35, 14), seatMat, [s * (4.15 + t * 0.95), 0.18 + t * 0.18, 2.0]);
        }
        for (const mz of [-1.8, 1.4, 4.6]) {
          mk(this.venueGroup, new THREE.CylinderGeometry(0.05, 0.07, 1.15, 10), brassMat, [s * 2.85, 0.58, mz]);
          mk(this.venueGroup, new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff0c2 }), [s * 2.85, 1.2, mz]);
        }
      }
      mk(this.venueGroup, new THREE.BoxGeometry(2.6, 0.14, 0.42), rackMat, [0, 0.12, SHEET_MIN_Z - 0.62]);
      for (let i = -3; i <= 3; i++) {
        const sp = this.createStoneMesh(i < 0 ? 'red' : 'gold', false);
        sp.position.set(i * 0.34, 0.19, SHEET_MIN_Z - 0.62);
        sp.scale.setScalar(0.88);
        this.venueGroup.add(sp);
      }
    } else {
      // Alpine Glass Pavilion: sunlit warm cedar terrace, glass skylight beams & potted evergreens (no dark edges!)
      const cedarMat = new THREE.MeshStandardMaterial({ color: 0xb68a5c, roughness: 0.55 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xdcb464, metalness: 0.65, roughness: 0.28 });
      const foliageMat = new THREE.MeshStandardMaterial({ color: 0x2d664c, roughness: 0.75 });
      const snowTerraceMat = new THREE.MeshStandardMaterial({ color: 0xe2eef7, roughness: 0.75 });

      for (const s of [-1, 1]) {
        // Sunlit alpine snow terrace visible outside the glass pavilion border
        mk(this.venueGroup, new THREE.BoxGeometry(4.2, 0.16, 18), snowTerraceMat, [s * 6.4, 0.02, 1.5]);
        mk(this.venueGroup, new THREE.BoxGeometry(0.12, 0.22, 18), brassMat, [s * 4.35, 0.12, 1.5]);

        for (const pz of [-2.2, 0.6, 3.4, 6.2]) {
          mk(this.venueGroup, new THREE.BoxGeometry(0.24, 1.65, 0.24), cedarMat, [s * 3.75, 0.82, pz], null, true);
          mk(this.venueGroup, new THREE.CylinderGeometry(0.24, 0.18, 0.34, 10), cedarMat, [s * 2.98, 0.2, pz + 1.1]);
          mk(this.venueGroup, new THREE.ConeGeometry(0.32, 0.88, 9), foliageMat, [s * 2.98, 0.74, pz + 1.1], null, true);
        }
      }
      // Warm diagonal morning sunbeams streaming across the sunlit cedar pavilion
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe9b8, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false });
      for (const bz of [-1.4, 1.4, 4.2]) {
        mk(this.venueGroup, new THREE.PlaneGeometry(11.5, 1.35), beamMat, [0.2, 0.014, bz], [-Math.PI / 2, 0, -0.32]);
      }
    }
  }

  /** Turned Scottish granite stone with brushed chrome striking band & rotating gooseneck handle. */
  createStoneMesh(team, withShadowDisc = true) {
    const group = new THREE.Group();
    const isRed = team === 'red';
    const teamColor = isRed ? 0xd92626 : 0xeab020;
    const collarColor = isRed ? 0x991616 : 0xb37f0c;

    const profile = [
      [0, 0.005], [0.075, 0.005], [0.118, 0.022], [0.142, 0.052],
      [0.145, 0.072], [0.136, 0.098], [0.098, 0.118], [0, 0.122],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    mk(group, new THREE.LatheGeometry(profile, 28), new THREE.MeshStandardMaterial({ map: this.graniteTex, roughness: 0.34, metalness: 0.16 }), null, null, true);
    mk(group, new THREE.CylinderGeometry(0.1465, 0.1465, 0.022, 28, 1, true), new THREE.MeshStandardMaterial({ color: 0xd9e2ec, metalness: 0.85, roughness: 0.2 }), [0, 0.062, 0]);
    mk(group, new THREE.CylinderGeometry(0.088, 0.104, 0.022, 24), new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.26, metalness: 0.12 }), [0, 0.122, 0]);
    mk(group, new THREE.TorusGeometry(0.088, 0.014, 10, 24), new THREE.MeshStandardMaterial({ color: collarColor, roughness: 0.35 }), [0, 0.126, 0], [Math.PI / 2, 0, 0]);

    const hMat = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.22, metalness: 0.1 });
    mk(group, new THREE.CylinderGeometry(0.016, 0.022, 0.045, 10), hMat, [0, 0.145, 0.042]);
    mk(group, new THREE.BoxGeometry(0.032, 0.024, 0.115), hMat, [0, 0.168, -0.008]);
    mk(group, new THREE.CylinderGeometry(0.016, 0.016, 0.028, 10), new THREE.MeshStandardMaterial({ color: 0xf4f7fa, metalness: 0.7, roughness: 0.25 }), [0, 0.168, 0.042]);

    if (withShadowDisc) {
      mk(group, new THREE.CircleGeometry(STONE_R * 1.18, 22), new THREE.MeshBasicMaterial({ color: 0x071524, transparent: true, opacity: 0.32 }), [0, 0.004, 0], [-Math.PI / 2, 0, 0]);
    }
    return group;
  }

  syncStones(stones) {
    const alive = new Set();
    for (const s of stones) {
      if (!s.inPlay) continue;
      alive.add(s.id);
      let mesh = this.stoneMeshes.get(s.id);
      if (!mesh) {
        mesh = this.createStoneMesh(s.team, true);
        this.stonesGroup.add(mesh);
        this.stoneMeshes.set(s.id, mesh);
      }
      mesh.position.set(s.x, 0, s.z);
      mesh.rotation.y = s.angle;
    }
    for (const [id, mesh] of this.stoneMeshes.entries()) {
      if (!alive.has(id)) {
        this.stonesGroup.remove(mesh);
        this.stoneMeshes.delete(id);
      }
    }
  }

  updateSweepers(activeStone, sweepIntensity, dt, forceVisible = false) {
    const show =
      activeStone && activeStone.inPlay &&
      (forceVisible || (Math.hypot(activeStone.vx, activeStone.vz) > 0.12 && activeStone.z > BACK_LINE_Z + 0.1));
    this.sweepersGroup.visible = !!show;
    if (!show) return;

    const spd = Math.hypot(activeStone.vx, activeStone.vz);
    const dirX = spd > 0.01 ? activeStone.vx / spd : 0;
    const dirZ = spd > 0.01 ? activeStone.vz / spd : -1;
    const heading = Math.atan2(-dirX, -dirZ);
    const isRed = activeStone.team === 'red';
    const rightX = -dirZ;
    const rightZ = dirX;

    this.sweepers.forEach((sw, idx) => {
      sw.jerseyMat.color.setHex(isRed ? 0xc62828 : 0xd4961a);
      sw.capMat.color.setHex(isRed ? 0x1d1418 : 0x162436);

      const stagger = idx === 0 ? 0.18 : -0.10;
      const sx = activeStone.x + dirX * (0.58 + stagger) + rightX * (sw.side * 0.62);
      const sz = activeStone.z + dirZ * (0.58 + stagger) + rightZ * (sw.side * 0.62);
      sw.root.position.set(sx, 0, sz);
      sw.root.rotation.y = heading;

      const phase = this.clockTime * 18 + idx * 1.4;
      sw.broomRig.rotation.y = Math.sin(phase) * (0.14 + sweepIntensity * 0.36);
      sw.broomRig.position.x = -sw.side * (0.14 - sweepIntensity * 0.05 + Math.sin(phase) * 0.08 * sweepIntensity);
      sw.torsoGroup.rotation.x = -0.26 - sweepIntensity * 0.22;

      const stride = Math.sin(this.clockTime * 7 + idx * Math.PI) * 0.22;
      sw.legL.rotation.x = -0.2 + stride;
      sw.legR.rotation.x = 0.2 - stride;

      if (sweepIntensity > 0.15 && Math.random() < 0.78 * sweepIntensity) {
        const px = activeStone.x + dirX * (0.45 + stagger) + (Math.random() - 0.5) * 0.28;
        const pz = activeStone.z + dirZ * (0.45 + stagger) + (Math.random() - 0.5) * 0.22;
        this.spawnParticle(px, 0.05 + Math.random() * 0.08, pz, (Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5, 0.34, 0.72, 0.96, 1.0);
      }
    });
  }

  updateAimPreview(visible, aimX, simResult, team = 'red') {
    this.aimGroup.visible = visible;
    if (!visible || !simResult) return;

    this.skipBroom.position.set(aimX, 0, TEE_Z);
    if (this.aimLineMesh) {
      this.aimGroup.remove(this.aimLineMesh);
      this.aimLineMesh.geometry.dispose();
      this.aimLineMesh.material.dispose();
      this.aimLineMesh = null;
    }
    if (simResult.points && simResult.points.length >= 2) {
      const col = team === 'red' ? 0xffd56b : 0xffe484;
      this.aimLineMesh = this.buildRibbonMesh(simResult.points, 0.105, col, 0.9, 0.016, true);
      this.aimGroup.add(this.aimLineMesh);
    }
    this.ghostRing.position.set(simResult.endX, 0.019, simResult.endZ);
    this.ghostRing.material.color.setHex(simResult.hitStone ? 0xff5a52 : 0x3ef0ff);
  }

  updateCaliper(visible, measurePair) {
    this.caliperGroup.visible = visible && !!measurePair;
    if (!visible || !measurePair) return;

    const a = measurePair.a;
    const b = measurePair.b;
    const armLen = Math.max(0.26, a.dist + 0.06);
    const angle = Math.atan2(-(a.stone.z - TEE_Z), a.stone.x);

    this.caliperArmGroup.rotation.y = angle;
    this.caliperBar.scale.x = armLen;
    this.caliperBar.position.x = armLen * 0.5;
    this.caliperPointer.position.x = Math.max(0.14, a.dist - STONE_R * 0.55);
    this.caliperDial.position.x = Math.max(0.14, a.dist * 0.55);

    this.caliperRingA.scale.setScalar(Math.max(0.18, a.dist) / 0.495);
    this.caliperRingA.material.color.setHex(a.team === 'red' ? 0xff4242 : 0xffcc33);
    if (b) {
      this.caliperRingB.visible = true;
      this.caliperRingB.scale.setScalar(Math.max(0.24, b.dist) / 0.695);
      this.caliperRingB.material.color.setHex(b.team === 'red' ? 0xff4242 : 0xffcc33);
    } else {
      this.caliperRingB.visible = false;
    }
  }

  setCameraTarget(pos, look, snap = false) {
    this.camTargetPos.set(pos[0], pos[1], pos[2]);
    this.camTargetLook.set(look[0], look[1], look[2]);
    if (snap) {
      this.camPos.copy(this.camTargetPos);
      this.camLook.copy(this.camTargetLook);
      this.camera.position.copy(this.camPos);
      this.camera.lookAt(this.camLook);
    }
  }

  screenToIce(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? hit : null;
  }

  render(dt) {
    this.clockTime += dt;
    this.fieldTex.needsUpdate = true;

    const alpha = 1 - Math.exp(-dt * 4.5);
    this.camPos.lerp(this.camTargetPos, alpha);
    this.camLook.lerp(this.camTargetLook, alpha);
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
    this.iceMat.uniforms.uCamPos.value.copy(this.camPos);
    this.iceMat.uniforms.uTime.value = this.clockTime;

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.age += dt;
      const t = sw.age / sw.maxAge;
      if (t >= 1) {
        this.fxGroup.remove(sw.mesh);
        sw.mesh.geometry.dispose();
        sw.mesh.material.dispose();
        this.shockwaves.splice(i, 1);
      } else {
        sw.mesh.scale.setScalar(1 + t * sw.maxScale);
        sw.mesh.material.opacity = (1 - t) * 0.92;
      }
    }

    for (let i = this.motionArcs.length - 1; i >= 0; i--) {
      const arc = this.motionArcs[i];
      arc.age += dt;
      const t = arc.age / arc.maxAge;
      if (t >= 1) {
        this.fxGroup.remove(arc.mesh);
        arc.mesh.geometry.dispose();
        arc.mesh.material.dispose();
        this.motionArcs.splice(i, 1);
      } else {
        arc.mesh.material.opacity = (1 - t) * 0.85;
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy -= 3.2 * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.02, p.y + p.vy * dt);
      p.z += p.vz * dt;
    }

    const posAttr = this.particlePoints.geometry.attributes.position;
    const colAttr = this.particlePoints.geometry.attributes.color;
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i];
        const fade = Math.max(0, p.life / p.maxLife);
        this.pPositions[i * 3] = p.x; this.pPositions[i * 3 + 1] = p.y; this.pPositions[i * 3 + 2] = p.z;
        this.pColors[i * 3] = p.r * fade; this.pColors[i * 3 + 1] = p.g * fade; this.pColors[i * 3 + 2] = p.b * fade;
      } else {
        this.pPositions[i * 3 + 1] = -99;
      }
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
}
