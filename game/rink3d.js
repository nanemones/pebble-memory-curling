// Steep Overhead Broadcast 3D WebGL Curling Renderer (Three.js r158).
// Sculpted knit-toque curling sweepers with hickory brooms, numbered Ailsa Craig granite stones,
// translucent sub-surface pebbled ice, diegetic Skip's Chalk Call, 3D brass measuring caliper,
// and 4 hand-crafted characterful curling venues.

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_MAX_Z, SHEET_LEN } from './iceField.js';
import { STONE_R, TEE_Z, BACK_LINE_Z } from './physics.js';
import {
  createSheetTexture,
  createGraniteTexture,
  createStoneCapTexture,
  createWoodTexture,
  createFlagstoneTexture,
  createFjordWaterTexture,
  createTartanTexture,
  createGlowTexture,
  createChalkCallTexture,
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

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 16 / 9, 0.1, 120);
    this.camPos = new THREE.Vector3(0, 9.6, 4.35);
    this.camLook = new THREE.Vector3(0, 0, 1.35);
    this.camTargetPos = this.camPos.clone();
    this.camTargetLook = this.camLook.clone();

    this.graniteTex = createGraniteTexture();
    this.glowTex = createGlowTexture();
    this.warmGlowTex = createGlowTexture('rgba(255,222,135,1)', 'rgba(255,148,38,0)');
    this.stoneCapCache = new Map();

    this.fieldTex = new THREE.DataTexture(this.iceField.texData, this.iceField.width, this.iceField.height, THREE.RGBAFormat);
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
    this.chalkText = '';

    this.setVenue('highland');
    this.resize();
  }

  initLights() {
    this.ambientLight = new THREE.AmbientLight(0xffe6cc, 0.8);
    this.keyLight = new THREE.DirectionalLight(0xfff4e0, 1.08);
    this.keyLight.position.set(5.5, 16, 6.5);
    this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    Object.assign(this.keyLight.shadow.camera, { near: 2, far: 36, left: -10, right: 10, top: 10, bottom: -10 });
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
    const sh = mk(this.scene, geom, new THREE.ShadowMaterial({ opacity: 0.25 }), [0, 0.001, cz], [-Math.PI / 2, 0, 0]);
    sh.receiveShadow = true;
  }

  setIceLens(enabled) {
    this.iceMat.uniforms.uIceLens.value = enabled ? 1.0 : 0.0;
  }

  /** Sculpted overhead curling athletes: Highland wool knit toques with pom-poms,
   *  tailored sweaters with broad shoulders, articulated arms, hickory brooms & brass ferrules! */
  initSweepers() {
    this.sweepersGroup = new THREE.Group();
    this.sweepers = [];

    const hickoryMat = new THREE.MeshStandardMaterial({ color: 0x9b6432, roughness: 0.46, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe0b24c, metalness: 0.82, roughness: 0.24 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x1b2028, roughness: 0.65 });
    const padQuiltMat = new THREE.MeshStandardMaterial({ color: 0xf4be2a, roughness: 0.48 });
    const bristleMat = new THREE.MeshStandardMaterial({ color: 0x202630, roughness: 0.85 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x171b22, roughness: 0.55 });
    const pantMat = new THREE.MeshStandardMaterial({ color: 0x222a36, roughness: 0.78 });
    const creamMat = new THREE.MeshStandardMaterial({ color: 0xf6eedc, roughness: 0.62 });

    const makeSweeper = (side) => {
      const root = new THREE.Group();
      // Soft grounded contact shadow + subtle slider boot scuff marks on ice
      mk(root, new THREE.CircleGeometry(0.32, 22), new THREE.MeshBasicMaterial({ color: 0x081523, transparent: true, opacity: 0.28 }), [0, 0.005, 0], [-Math.PI / 2, 0, 0]);
      mk(root, new THREE.PlaneGeometry(0.08, 0.52), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.30 }), [-0.09, 0.006, 0.28], [-Math.PI / 2, 0, 0]);
      mk(root, new THREE.PlaneGeometry(0.08, 0.46), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.24 }), [0.09, 0.006, 0.22], [-Math.PI / 2, 0, 0]);

      // Dynamic skating lunge legs + curling slider boots
      const legGeo = new THREE.CylinderGeometry(0.062, 0.050, 0.54, 12);
      const legL = mk(root, legGeo, pantMat, [-0.10, 0.28, 0.12], [-0.42, 0, 0], true);
      const legR = mk(root, legGeo, pantMat, [0.10, 0.28, -0.08], [0.28, 0, 0], true);
      mk(root, new THREE.BoxGeometry(0.09, 0.06, 0.19), bootMat, [-0.10, 0.035, 0.24]);
      mk(root, new THREE.BoxGeometry(0.09, 0.06, 0.19), bootMat, [0.10, 0.035, -0.15]);

      const torsoGroup = new THREE.Group();
      torsoGroup.position.set(0, 0.48, 0);
      torsoGroup.rotation.x = -0.38;

      const jerseyMat = new THREE.MeshStandardMaterial({ color: 0xc22727, roughness: 0.64 });
      const toqueMat = new THREE.MeshStandardMaterial({ color: 0x8f1a1a, roughness: 0.78 });

      // Tailored wool sweater torso + sculpted shoulders & Highland cream chest stripe
      mk(torsoGroup, new THREE.CylinderGeometry(0.165, 0.13, 0.44, 16), jerseyMat, [0, 0.22, 0], null, true);
      mk(torsoGroup, new THREE.CylinderGeometry(0.168, 0.158, 0.095, 16), creamMat, [0, 0.27, 0]);
      mk(torsoGroup, new THREE.SphereGeometry(0.092, 12, 10), jerseyMat, [-0.16, 0.37, 0], null, true);
      mk(torsoGroup, new THREE.SphereGeometry(0.092, 12, 10), jerseyMat, [0.16, 0.37, 0], null, true);
      mk(torsoGroup, new THREE.TorusGeometry(0.082, 0.026, 8, 16), creamMat, [0, 0.43, -0.01], [Math.PI / 2, 0, 0]);

      // Head + sculpted Highland knit wool toque (ribbed folded cuff brim + knit dome + cream pom-pom!)
      mk(torsoGroup, new THREE.SphereGeometry(0.108, 14, 12), new THREE.MeshStandardMaterial({ color: 0xefc39e, roughness: 0.62 }), [0, 0.53, -0.04]);
      mk(torsoGroup, new THREE.SphereGeometry(0.118, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.60), toqueMat, [0, 0.555, -0.04], [-0.16, 0, 0], true);
      mk(torsoGroup, new THREE.TorusGeometry(0.113, 0.024, 10, 20), creamMat, [0, 0.555, -0.04], [Math.PI / 2 - 0.16, 0, 0]);
      mk(torsoGroup, new THREE.SphereGeometry(0.042, 12, 10), creamMat, [0, 0.685, 0.01]);

      // Articulated broom rig anchored at hands -> angled INWARD straight down to oval brush head on ice!
      const broomRig = new THREE.Group();
      broomRig.position.set(-side * 0.13, 0.33, -0.10);

      const broomStick = new THREE.Group();
      broomStick.rotation.z = -side * 0.55;
      broomStick.rotation.x = 0.25;
      // Tapered hickory-wood shaft + flared brass ferrule + sculpted oval curling brush head
      mk(broomStick, new THREE.CylinderGeometry(0.015, 0.021, 1.08, 10), hickoryMat, [0, -0.34, 0], null, true);
      mk(broomStick, new THREE.CylinderGeometry(0.026, 0.022, 0.075, 12), brassMat, [0, -0.84, 0]);
      const head = new THREE.Group();
      head.position.set(0, -0.895, 0);
      head.rotation.set(0, -side * 0.18, side * 0.53);
      const padCap = mk(head, new THREE.CylinderGeometry(0.12, 0.13, 0.042, 18), padQuiltMat, [0, 0, 0], null, true);
      padCap.scale.set(1.25, 1, 0.52);
      const padRim = mk(head, new THREE.CylinderGeometry(0.126, 0.132, 0.026, 18), bristleMat, [0, -0.024, 0]);
      padRim.scale.set(1.26, 1, 0.54);
      mk(head, new THREE.BoxGeometry(0.08, 0.032, 0.042), brassMat, [0, 0.025, 0]);
      broomStick.add(head);
      broomRig.add(broomStick);

      // Articulated upper/lower arms + dark curling gloves gripping the hickory shaft
      const armGeo = new THREE.CylinderGeometry(0.042, 0.034, 0.36, 10);
      mk(broomRig, armGeo, jerseyMat, [side * 0.06, -0.02, 0.02], [0.22, 0, -side * 0.72], true);
      mk(broomRig, armGeo, jerseyMat, [-side * 0.06, -0.14, -0.05], [0.24, 0, -side * 0.46], true);
      mk(broomRig, new THREE.SphereGeometry(0.044, 10, 8), gloveMat, [-side * 0.02, -0.10, -0.03]);
      mk(broomRig, new THREE.SphereGeometry(0.044, 10, 8), gloveMat, [-side * 0.15, -0.25, -0.09]);

      torsoGroup.add(broomRig);
      root.add(torsoGroup);
      this.sweepersGroup.add(root);
      return { root, side, torsoGroup, broomRig, jerseyMat, toqueMat, legL, legR };
    };

    this.sweepers.push(makeSweeper(-1), makeSweeper(1));
    this.sweepersGroup.visible = false;
    this.scene.add(this.sweepersGroup);
  }

  /** Skip's hickory broom target, diegetic Chalk Call on ice, curved Pebble Memory aim ribbon. */
  initAimVisuals() {
    this.aimGroup = new THREE.Group();
    this.skipBroom = new THREE.Group();
    const pad = mk(this.skipBroom, new THREE.CylinderGeometry(0.12, 0.13, 0.042, 18), new THREE.MeshStandardMaterial({ color: 0xf4be2a, roughness: 0.4 }), [0, 0.022, 0]);
    pad.scale.set(1.25, 1, 0.52);
    mk(this.skipBroom, new THREE.CylinderGeometry(0.016, 0.021, 1.32, 10), new THREE.MeshStandardMaterial({ color: 0x9b6432, roughness: 0.45 }), [0.05, 0.66, -0.07], [-0.1, 0, -0.11]);
    mk(this.skipBroom, new THREE.RingGeometry(0.16, 0.23, 30), new THREE.MeshBasicMaterial({ color: 0xffd659, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }), [0, 0.012, 0], [-Math.PI / 2, 0, 0]);

    // Diegetic Skip's Chalk Call plaque hovering cleanly in front of Skip's broom (never clipped by stones!)
    this.chalkPlane = mk(
      this.skipBroom,
      new THREE.PlaneGeometry(1.56, 0.30),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.96, depthWrite: false }),
      [0.0, 0.24, 0.56],
      [-Math.PI / 2, 0, 0]
    );
    this.chalkPlane.visible = false;
    this.aimGroup.add(this.skipBroom);

    this.aimLineMesh = null;
    this.ghostRing = mk(
      this.aimGroup,
      new THREE.RingGeometry(STONE_R * 0.78, STONE_R * 1.18, 32),
      new THREE.MeshBasicMaterial({ color: 0x5ef2ff, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
      [0, 0.018, 0],
      [-Math.PI / 2, 0, 0]
    );
    this.aimGroup.visible = false;
    this.scene.add(this.aimGroup);
  }

  /** Authentic 3D Brass Measuring Caliper pivoting from button pin (0, 0). */
  initCaliper() {
    this.caliperGroup = new THREE.Group();
    this.caliperGroup.position.set(0, 0.025, TEE_Z);
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xe6b84c, metalness: 0.82, roughness: 0.2 });
    const darkBrass = new THREE.MeshStandardMaterial({ color: 0x805a1b, metalness: 0.72, roughness: 0.3 });

    mk(this.caliperGroup, new THREE.CylinderGeometry(0.075, 0.095, 0.14, 18), brassMat, [0, 0.06, 0]);
    mk(this.caliperGroup, new THREE.SphereGeometry(0.055, 14, 10), brassMat, [0, 0.14, 0]);

    this.caliperArmGroup = new THREE.Group();
    this.caliperBar = mk(this.caliperArmGroup, new THREE.BoxGeometry(1.0, 0.032, 0.066), brassMat, [0.5, 0.095, 0]);
    this.caliperPointer = mk(this.caliperArmGroup, new THREE.ConeGeometry(0.038, 0.12, 10), darkBrass, [0.95, 0.055, 0], [Math.PI, 0, 0]);
    this.caliperDial = mk(this.caliperArmGroup, new THREE.CylinderGeometry(0.072, 0.072, 0.03, 18), brassMat, [0.82, 0.12, 0]);
    mk(this.caliperArmGroup, new THREE.CylinderGeometry(0.052, 0.052, 0.034, 16), new THREE.MeshBasicMaterial({ color: 0xfff7dc }), [0.82, 0.122, 0]);
    this.caliperGroup.add(this.caliperArmGroup);

    this.caliperRingA = mk(this.caliperGroup, new THREE.RingGeometry(0.47, 0.52, 64), new THREE.MeshBasicMaterial({ color: 0xff4040, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }), [0, 0.01, 0], [-Math.PI / 2, 0, 0]);
    this.caliperRingB = mk(this.caliperGroup, new THREE.RingGeometry(0.67, 0.72, 64), new THREE.MeshBasicMaterial({ color: 0xffcc29, side: THREE.DoubleSide, transparent: true, opacity: 0.85 }), [0, 0.008, 0], [-Math.PI / 2, 0, 0]);
    this.caliperGroup.visible = false;
    this.scene.add(this.caliperGroup);
  }

  initParticles() {
    const maxP = 280;
    this.particles = [];
    this.pPositions = new Float32Array(maxP * 3);
    this.pColors = new Float32Array(maxP * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.pPositions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.pColors, 3));
    this.particlePoints = new THREE.Points(geo, new THREE.PointsMaterial({
      size: 0.17, map: this.glowTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    this.particlePoints.frustumCulled = false;
    this.scene.add(this.particlePoints);
    this.maxParticles = maxP;
  }

  spawnParticle(x, y, z, vx, vy, vz, life, r = 0.82, g = 0.97, b = 1.0) {
    if (this.particles.length >= this.maxParticles) this.particles.shift();
    this.particles.push({ x, y, z, vx, vy, vz, life, maxLife: life, r, g, b });
  }

  spawnImpactFX(x, z, speed = 2.0, preAdvance = 0) {
    const count = Math.min(58, Math.floor(22 + speed * 12));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.21;
      const spd = (0.9 + ((i * 37) % 19) * 0.11) * Math.min(1.6, speed * 0.62);
      const warm = i % 4 === 0;
      this.spawnParticle(
        x + Math.cos(ang) * (0.08 + spd * preAdvance),
        0.10 + Math.max(0, preAdvance * 0.6),
        z + Math.sin(ang) * (0.08 + spd * preAdvance),
        Math.cos(ang) * spd, 0.8 + (i % 5) * 0.25, Math.sin(ang) * spd,
        0.48 + (i % 4) * 0.12, warm ? 1.0 : 0.72, warm ? 0.86 : 0.96, warm ? 0.45 : 1.0
      );
    }
    const mesh = mk(this.fxGroup, new THREE.RingGeometry(0.14, 0.24, 40), new THREE.MeshBasicMaterial({
      color: 0x9cf0ff, side: THREE.DoubleSide, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending, depthWrite: false,
    }), [x, 0.028, z], [-Math.PI / 2, 0, 0]);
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

  setActiveBrushTrail(points, intensity = 1) {
    for (const r of this.brushRibbons) { this.fxGroup.remove(r); r.geometry.dispose(); r.material.dispose(); }
    this.brushRibbons.length = 0;
    if (!points || points.length < 2 || intensity <= 0.05) return;
    const outer = this.buildRibbonMesh(points, 0.44, 0x35d6ff, 0.40 * intensity, 0.008);
    const core = this.buildRibbonMesh(points, 0.19, 0xecfdff, 0.68 * intensity, 0.012);
    this.fxGroup.add(outer, core);
    this.brushRibbons.push(outer, core);
  }

  buildRibbonMesh(points, width, colorHex, opacity = 0.85, yHeight = 0.015, usePolishColor = false) {
    const n = points.length;
    const pos = new Float32Array(n * 6), cols = new Float32Array(n * 6), idx = [];
    const baseCol = new THREE.Color(colorHex), boostCol = new THREE.Color(0x28e8ff), seamCol = new THREE.Color(0xffd24d);
    for (let i = 0; i < n; i++) {
      const p = points[i], prev = points[Math.max(0, i - 1)], next = points[Math.min(n - 1, i + 1)];
      const dx = next.x - prev.x, dz = next.z - prev.z, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len, prog = i / Math.max(1, n - 1);
      const hw = width * 0.5 * (0.48 + 0.52 * Math.sin(Math.min(1, prog * 1.15) * 2.2 + 0.25));
      const v0 = i * 6;
      pos[v0] = p.x - nx * hw; pos[v0 + 1] = yHeight; pos[v0 + 2] = p.z - nz * hw;
      pos[v0 + 3] = p.x + nx * hw; pos[v0 + 4] = yHeight; pos[v0 + 5] = p.z + nz * hw;
      const c = baseCol.clone();
      if (usePolishColor) {
        if (p.polish > 0.06) c.lerp(boostCol, Math.min(1, p.polish * 1.5));
        if (p.seam > 0.14) c.lerp(seamCol, Math.min(0.65, p.seam * 1.8));
      }
      cols[v0] = cols[v0 + 3] = c.r; cols[v0 + 1] = cols[v0 + 4] = c.g; cols[v0 + 2] = cols[v0 + 5] = c.b;
      if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    geo.setIndex(idx);
    return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }));
  }

  setVenue(venueId) {
    this.venue = getVenue(venueId);
    const v = this.venue;
    this.scene.background = new THREE.Color(v.bgHex);
    this.scene.fog = new THREE.FogExp2(v.fogHex, 0.016);
    this.ambientLight.color.setHex(v.ambientColor); this.ambientLight.intensity = v.ambientInt;
    this.keyLight.color.setHex(v.keyColor); this.keyLight.intensity = v.keyInt;
    this.fillLight.color.setHex(v.fillColor); this.fillLight.intensity = v.fillInt;

    if (this.sheetTex) this.sheetTex.dispose();
    this.sheetTex = createSheetTexture(v);
    this.iceMat.uniforms.uSheetTex.value = this.sheetTex;
    this.iceMat.uniforms.uIceTint.value.set(...v.iceTint);
    this.iceMat.uniforms.uLampColor.value.set(v.lampColor);

    while (this.venueGroup.children.length > 0) this.venueGroup.remove(this.venueGroup.children[0]);
    this.buildVenueProps(v);
  }

  /** Build organic multi-layered feathered Nordic spruce boughs (zero geometric cones or boxes!). */
  addNordicSpruce(parent, x, z, scale = 1) {
    const g = new THREE.Group();
    g.position.set(x, 0.08, z); g.scale.setScalar(scale);
    const pDark = new THREE.MeshStandardMaterial({ color: 0x153728, roughness: 0.86 });
    const pMid = new THREE.MeshStandardMaterial({ color: 0x22523d, roughness: 0.82 });
    const pTip = new THREE.MeshStandardMaterial({ color: 0x2e684e, roughness: 0.8 });
    const snow = new THREE.MeshStandardMaterial({ color: 0xe6f2fa, roughness: 0.78 });
    mk(g, new THREE.CylinderGeometry(0.11, 0.15, 0.7, 7), new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 }), [0, 0.35, 0]);

    const tiers = [{ y: 0.68, r: 0.92, n: 9 }, { y: 1.24, r: 0.68, n: 8 }, { y: 1.72, r: 0.44, n: 6 }];
    tiers.forEach((t, ti) => {
      for (let i = 0; i < t.n; i++) {
        const a = (i / t.n) * Math.PI * 2 + ti * 0.42;
        const b = new THREE.Group();
        b.position.set(Math.cos(a) * t.r * 0.42, t.y, Math.sin(a) * t.r * 0.42);
        b.rotation.set(0.28, -a + Math.PI * 0.5, 0);
        // Tapered pointed pine branch frond
        const frond = mk(b, new THREE.ConeGeometry(0.24 - ti * 0.03, t.r * 1.05, 5), i % 3 === 0 ? pTip : i % 2 ? pMid : pDark, [0, 0, 0], [Math.PI * 0.5, 0, 0], true);
        frond.scale.set(1.0, 1.0, 0.42);
        if (i % 2 === 0) {
          const dust = mk(b, new THREE.ConeGeometry(0.17 - ti * 0.025, t.r * 0.68, 5), snow, [0, 0.075, 0.06], [Math.PI * 0.5, 0, 0]);
          dust.scale.set(0.95, 1.0, 0.25);
        }
        g.add(b);
      }
    });
    const topSnow = mk(g, new THREE.ConeGeometry(0.14, 0.22, 5), snow, [0, 2.02, 0]);
    topSnow.scale.set(1.0, 0.72, 1.0);
    parent.add(g);
  }

  /** Organic multi-clustered alpine stone-pine planter shrub (replaces smooth cones!). */
  addAlpinePlanter(parent, x, z, cedarMat, brassMat) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    mk(g, new THREE.BoxGeometry(0.62, 0.34, 0.62), cedarMat, [0, 0.17, 0], null, true);
    mk(g, new THREE.BoxGeometry(0.66, 0.05, 0.66), brassMat, [0, 0.35, 0]);
    const leafA = new THREE.MeshStandardMaterial({ color: 0x26593f, roughness: 0.8 });
    const leafB = new THREE.MeshStandardMaterial({ color: 0x357352, roughness: 0.78 });
    const blobs = [[0, 0.64, 0, 0.28], [-0.15, 0.52, 0.12, 0.20], [0.16, 0.54, -0.10, 0.21], [0.10, 0.56, 0.15, 0.18], [-0.12, 0.58, -0.14, 0.19], [0, 0.84, 0.02, 0.18]];
    blobs.forEach(([bx, by, bz, br], i) => mk(g, new THREE.DodecahedronGeometry(br, 1), i % 2 ? leafB : leafA, [bx, by, bz], [i, i * 0.7, 0], true));
    parent.add(g);
  }

  buildVenueProps(v) {
    const cz = (SHEET_MIN_Z + SHEET_MAX_Z) * 0.5;
    const woodTex = createWoodTexture(v.boardHex, '#2c180b'); woodTex.repeat.set(8, 1);
    const floorTex = createWoodTexture(v.floorHex, '#18100a'); floorTex.repeat.set(6, 12);
    const deckMat = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.78 });
    const boardMat = new THREE.MeshStandardMaterial({ map: woodTex, roughness: 0.54 });
    const trimMat = new THREE.MeshStandardMaterial({ color: v.boardTrimHex, roughness: 0.32, metalness: 0.48 });

    // Sideboards & brass cap rails
    const sideGeo = new THREE.BoxGeometry(0.18, 0.34, SHEET_LEN + 0.4);
    const railGeo = new THREE.BoxGeometry(0.22, 0.05, SHEET_LEN + 0.44);
    for (const s of [-1, 1]) {
      mk(this.venueGroup, sideGeo, boardMat, [s * (SHEET_HALF_W + 0.09), 0.14, cz], null, true);
      mk(this.venueGroup, railGeo, trimMat, [s * (SHEET_HALF_W + 0.09), 0.33, cz]);
    }
    mk(this.venueGroup, new THREE.BoxGeometry(SHEET_HALF_W * 2 + 0.36, 0.38, 0.24), boardMat, [0, 0.16, SHEET_MIN_Z - 0.12]);
    mk(this.venueGroup, new THREE.BoxGeometry(SHEET_HALF_W * 2 + 0.4, 0.06, 0.28), trimMat, [0, 0.36, SHEET_MIN_Z - 0.12]);

    const addHalo = (x, y, z, col, scale = 1.4, op = 0.78) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.warmGlowTex, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
      sp.position.set(x, y, z); sp.scale.set(scale, scale, 1); this.venueGroup.add(sp);
    };

    if (v.props === 'barn') {
      const deckGeo = new THREE.BoxGeometry(11.5, 0.2, SHEET_LEN + 6);
      mk(this.venueGroup, deckGeo, deckMat, [-SHEET_HALF_W - 5.85, -0.06, cz]);
      mk(this.venueGroup, deckGeo, deckMat, [SHEET_HALF_W + 5.85, -0.06, cz]);
      mk(this.venueGroup, new THREE.BoxGeometry(28, 0.2, 5.5), deckMat, [0, -0.06, SHEET_MIN_Z - 2.8]);

      const postMat = new THREE.MeshStandardMaterial({ color: 0x5c361a, roughness: 0.72 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a441, metalness: 0.78, roughness: 0.26 });
      const bannerMat = new THREE.MeshStandardMaterial({ map: createTartanTexture(v.tartanPrimary, v.tartanAccent), roughness: 0.85 });
      const poolMat = new THREE.MeshBasicMaterial({ map: this.warmGlowTex, color: 0xffc66e, transparent: true, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false });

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
          addHalo(s * 2.52, 2.08, lz, 0xffb957, 1.45, 0.78);
          mk(this.venueGroup, new THREE.PlaneGeometry(2.4, 2.4), poolMat, [s * 2.95, 0.055, lz], [-Math.PI / 2, 0, 0]);
        }
        const pt = new THREE.PointLight(0xffb554, 1.35, 14);
        pt.position.set(s * 3.2, 2.4, 1.6); this.venueGroup.add(pt);
      }
    } else if (v.props === 'fjord') {
      // Weathered Nordic pier planking + snow-lined bank + midnight-blue rippled fjord water!
      const pierTex = createWoodTexture('#4c3929', '#241910'); pierTex.repeat.set(3, 14);
      const pierMat = new THREE.MeshStandardMaterial({ map: pierTex, roughness: 0.85 });
      const waterTex = createFjordWaterTexture(); waterTex.repeat.set(4, 10);
      const waterMat = new THREE.MeshStandardMaterial({ map: waterTex, roughness: 0.22, metalness: 0.35 });
      const snowMat = new THREE.MeshStandardMaterial({ color: 0xdcebf7, roughness: 0.82 });
      const ironMat = new THREE.MeshStandardMaterial({ color: 0x1e252e, metalness: 0.7, roughness: 0.35 });
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.9 });

      mk(this.venueGroup, new THREE.BoxGeometry(28, 0.16, SHEET_LEN + 8), waterMat, [0, -0.18, cz]);
      for (const s of [-1, 1]) {
        // Wooden fjord pier framing the ice sheet
        mk(this.venueGroup, new THREE.BoxGeometry(1.75, 0.22, SHEET_LEN + 4), pierMat, [s * (SHEET_HALF_W + 0.98), -0.05, cz]);
        // Sculpted rocky snowbank shoreline between pier and deep fjord water
        for (const sz of [-2.4, 0.3, 3.0, 5.8]) {
          const m = mk(this.venueGroup, new THREE.SphereGeometry(1.05, 12, 10), snowMat, [s * 4.45, -0.04, sz]);
          m.scale.set(1.15, 0.34, 1.55);
        }
        // Layered jagged Nordic spruce trees (zero smooth octagonal cones!)
        for (const pz of [-1.9, 1.1, 4.1]) this.addNordicSpruce(this.venueGroup, s * 4.35, pz, 1.02);

        // Wrought-iron Nordic oil lanterns on timber pier posts with warm pools
        for (const lz of [-2.0, 0.2, 2.4, 4.8]) {
          mk(this.venueGroup, new THREE.BoxGeometry(0.12, 0.98, 0.12), trunkMat, [s * 2.74, 0.48, lz]);
          mk(this.venueGroup, new THREE.BoxGeometry(0.24, 0.04, 0.24), ironMat, [s * 2.74, 0.94, lz]);
          mk(this.venueGroup, new THREE.CylinderGeometry(0.09, 0.09, 0.22, 8), new THREE.MeshBasicMaterial({ color: 0xffcf70 }), [s * 2.74, 1.07, lz]);
          mk(this.venueGroup, new THREE.ConeGeometry(0.19, 0.14, 6), ironMat, [s * 2.74, 1.24, lz]);
          addHalo(s * 2.74, 1.08, lz, 0xff9b36, 1.65, 0.88);
        }
        const pt = new THREE.PointLight(0xff9b36, 1.65, 13);
        pt.position.set(s * 2.9, 1.6, 0.8); this.venueGroup.add(pt);
      }
    } else if (v.props === 'arena') {
      const deckGeo = new THREE.BoxGeometry(11.5, 0.2, SHEET_LEN + 6);
      mk(this.venueGroup, deckGeo, deckMat, [-SHEET_HALF_W - 5.85, -0.06, cz]);
      mk(this.venueGroup, deckGeo, deckMat, [SHEET_HALF_W + 5.85, -0.06, cz]);
      mk(this.venueGroup, new THREE.BoxGeometry(28, 0.2, 5.5), deckMat, [0, -0.06, SHEET_MIN_Z - 2.8]);

      const rackMat = new THREE.MeshStandardMaterial({ color: 0x3b4859, roughness: 0.45, metalness: 0.4 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9ad4e, metalness: 0.8, roughness: 0.25 });
      const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d3352, roughness: 0.65 });
      for (const s of [-1, 1]) {
        mk(this.venueGroup, new THREE.PlaneGeometry(0.14, SHEET_LEN), new THREE.MeshBasicMaterial({ color: 0xd4a64a }), [s * 3.15, 0.05, cz], [-Math.PI / 2, 0, 0]);
        for (let t = 0; t < 2; t++) mk(this.venueGroup, new THREE.BoxGeometry(0.95, 0.35 + t * 0.35, 14), seatMat, [s * (4.15 + t * 0.95), 0.18 + t * 0.18, 2.0]);
        for (const mz of [-1.8, 1.4, 4.6]) {
          mk(this.venueGroup, new THREE.CylinderGeometry(0.05, 0.07, 1.15, 10), brassMat, [s * 2.85, 0.58, mz]);
          mk(this.venueGroup, new THREE.SphereGeometry(0.11, 12, 10), new THREE.MeshBasicMaterial({ color: 0xfff0c2 }), [s * 2.85, 1.2, mz]);
        }
      }
      mk(this.venueGroup, new THREE.BoxGeometry(2.6, 0.14, 0.42), rackMat, [0, 0.12, SHEET_MIN_Z - 0.62]);
      for (let i = -3; i <= 3; i++) {
        const sp = this.createStoneMesh(i < 0 ? 'red' : 'gold', Math.abs(i) + 1, false);
        sp.position.set(i * 0.34, 0.19, SHEET_MIN_Z - 0.62); sp.scale.setScalar(0.88);
        this.venueGroup.add(sp);
      }
    } else {
      // Alpine Glass Pavilion: warm cedar walkways, sunlit alpine flagstone promenade, brass rails,
      // organic stone-pine planters & golden morning skylight sunbeams (ZERO plain gray void!).
      const cedarTex = createWoodTexture('#8a623c', '#54381e'); cedarTex.repeat.set(3, 14);
      const cedarWalkMat = new THREE.MeshStandardMaterial({ map: cedarTex, roughness: 0.62 });
      const stoneTex = createFlagstoneTexture(); stoneTex.repeat.set(6, 12);
      const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.72 });
      const cedarBeamMat = new THREE.MeshStandardMaterial({ color: 0x9e6f40, roughness: 0.56 });
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xe0b65c, metalness: 0.75, roughness: 0.24 });

      mk(this.venueGroup, new THREE.BoxGeometry(30, 0.16, SHEET_LEN + 8), stoneMat, [0, -0.10, cz]);
      for (const s of [-1, 1]) {
        // Warm honey-cedar indoor walkway alongside the sheet
        mk(this.venueGroup, new THREE.BoxGeometry(2.15, 0.20, SHEET_LEN + 4), cedarWalkMat, [s * (SHEET_HALF_W + 1.15), -0.05, cz]);
        // Gleaming brass glass-pavilion handrail dividing walkway & alpine stone promenade
        mk(this.venueGroup, new THREE.BoxGeometry(0.10, 0.08, 18), brassMat, [s * 4.45, 0.85, 1.5]);
        mk(this.venueGroup, new THREE.BoxGeometry(0.12, 0.16, 18), cedarBeamMat, [s * 4.45, 0.12, 1.5]);

        for (const pz of [-2.2, 0.6, 3.4, 6.2]) {
          mk(this.venueGroup, new THREE.BoxGeometry(0.24, 1.8, 0.24), cedarBeamMat, [s * 4.45, 0.9, pz], null, true);
          this.addAlpinePlanter(this.venueGroup, s * 3.25, pz + 1.1, cedarBeamMat, brassMat);
        }
      }
      // Golden morning sunlight window shafts streaming diagonally across the cedar & ice!
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xffe8ad, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false });
      for (const bz of [-1.4, 1.3, 4.0]) {
        mk(this.venueGroup, new THREE.PlaneGeometry(14.5, 1.45), beamMat, [0.4, 0.014, bz], [-Math.PI / 2, 0, -0.34]);
      }
    }
  }

  /** Ailsa Craig Scottish granite stone with numbered team bezel ('1'..'8') & gooseneck handle. */
  createStoneMesh(team, stoneNum = 1, withShadowDisc = true) {
    const group = new THREE.Group();
    const isRed = team === 'red';
    const teamColor = isRed ? 0xd92626 : 0xeab020;
    const collarColor = isRed ? 0x8f1414 : 0xa8760b;

    const profile = [
      [0, 0.005], [0.075, 0.005], [0.118, 0.022], [0.142, 0.052],
      [0.145, 0.074], [0.136, 0.100], [0.102, 0.120], [0, 0.124],
    ].map(([r, y]) => new THREE.Vector2(r, y));
    mk(group, new THREE.LatheGeometry(profile, 30), new THREE.MeshStandardMaterial({ map: this.graniteTex, roughness: 0.28, metalness: 0.18 }), null, null, true);
    // Gleaming brushed-steel striking band
    mk(group, new THREE.CylinderGeometry(0.1465, 0.1465, 0.024, 30, 1, true), new THREE.MeshStandardMaterial({ color: 0xdfe7f0, metalness: 0.88, roughness: 0.18 }), [0, 0.064, 0]);

    // Numbered team collar bezel ('1'..'8')
    const key = `${team}_${stoneNum}`;
    if (!this.stoneCapCache.has(key)) this.stoneCapCache.set(key, createStoneCapTexture(team, stoneNum));
    const capMat = new THREE.MeshStandardMaterial({ map: this.stoneCapCache.get(key), roughness: 0.24, metalness: 0.12 });
    mk(group, new THREE.CylinderGeometry(0.092, 0.106, 0.020, 26), capMat, [0, 0.124, 0]);
    mk(group, new THREE.TorusGeometry(0.093, 0.013, 10, 26), new THREE.MeshStandardMaterial({ color: collarColor, roughness: 0.3 }), [0, 0.128, 0], [Math.PI / 2, 0, 0]);

    // Sculpted curved gooseneck handle + miniature handle shadow on crown
    const hMat = new THREE.MeshStandardMaterial({ color: teamColor, roughness: 0.20, metalness: 0.12 });
    mk(group, new THREE.CylinderGeometry(0.016, 0.022, 0.044, 10), hMat, [0, 0.146, 0.044]);
    mk(group, new THREE.BoxGeometry(0.032, 0.022, 0.118), hMat, [0, 0.168, -0.008], null, true);
    mk(group, new THREE.CylinderGeometry(0.016, 0.016, 0.026, 10), new THREE.MeshStandardMaterial({ color: 0xf4f7fa, metalness: 0.78, roughness: 0.2 }), [0, 0.168, 0.044]);

    if (withShadowDisc) {
      mk(group, new THREE.CircleGeometry(STONE_R * 1.20, 24), new THREE.MeshBasicMaterial({ color: 0x071524, transparent: true, opacity: 0.34 }), [0, 0.004, 0], [-Math.PI / 2, 0, 0]);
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
        mesh = this.createStoneMesh(s.team, s.stoneNum || 1, true);
        this.stonesGroup.add(mesh);
        this.stoneMeshes.set(s.id, mesh);
      }
      mesh.position.set(s.x, 0, s.z);
      mesh.rotation.y = s.angle;
    }
    for (const [id, mesh] of this.stoneMeshes.entries()) {
      if (!alive.has(id)) { this.stonesGroup.remove(mesh); this.stoneMeshes.delete(id); }
    }
  }

  updateSweepers(activeStone, sweepIntensity, dt, forceVisible = false) {
    const show = activeStone && activeStone.inPlay &&
      (forceVisible || (Math.hypot(activeStone.vx, activeStone.vz) > 0.12 && activeStone.z > BACK_LINE_Z + 0.1));
    this.sweepersGroup.visible = !!show;
    if (!show) return;

    const spd = Math.hypot(activeStone.vx, activeStone.vz);
    const dirX = spd > 0.01 ? activeStone.vx / spd : 0, dirZ = spd > 0.01 ? activeStone.vz / spd : -1;
    const heading = Math.atan2(-dirX, -dirZ), isRed = activeStone.team === 'red';
    const rightX = -dirZ, rightZ = dirX;

    this.sweepers.forEach((sw, idx) => {
      sw.jerseyMat.color.setHex(isRed ? 0xc22727 : 0xd4961a);
      sw.toqueMat.color.setHex(isRed ? 0x8a1818 : 0x1b3a5c);

      const stagger = idx === 0 ? 0.18 : 0.04;
      sw.root.position.set(activeStone.x + dirX * (0.58 + stagger) + rightX * (sw.side * 0.64), 0, activeStone.z + dirZ * (0.58 + stagger) + rightZ * (sw.side * 0.64));
      sw.root.rotation.y = heading;

      const phase = this.clockTime * 18 + idx * 0.65;
      sw.broomRig.rotation.y = Math.sin(phase) * (0.10 + sweepIntensity * 0.24);
      sw.broomRig.position.x = -sw.side * (0.13 - sweepIntensity * 0.04 + Math.sin(phase) * 0.05 * sweepIntensity);
      sw.torsoGroup.rotation.x = -0.32 - sweepIntensity * 0.20;

      const stride = Math.sin(this.clockTime * 7 + idx * Math.PI) * 0.22;
      sw.legL.rotation.x = -0.40 + stride;
      sw.legR.rotation.x = 0.26 - stride;

      if (sweepIntensity > 0.15 && Math.random() < 0.78 * sweepIntensity) {
        const px = activeStone.x + dirX * (0.45 + stagger) + (Math.random() - 0.5) * 0.28;
        const pz = activeStone.z + dirZ * (0.45 + stagger) + (Math.random() - 0.5) * 0.22;
        this.spawnParticle(px, 0.05 + Math.random() * 0.08, pz, (Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5, 0.34, 0.72, 0.96, 1.0);
      }
    });
  }

  updateAimPreview(visible, aimX, simResult, team = 'red', chalkCall = '') {
    this.aimGroup.visible = visible;
    if (!visible || !simResult) return;

    this.skipBroom.position.set(aimX, 0, TEE_Z);
    if (chalkCall) {
      if (chalkCall !== this.chalkText) {
        this.chalkText = chalkCall;
        if (this.chalkPlane.material.map) this.chalkPlane.material.map.dispose();
        this.chalkPlane.material.map = createChalkCallTexture(chalkCall);
        this.chalkPlane.material.needsUpdate = true;
      }
      this.chalkPlane.position.x = aimX > 0.7 ? -0.42 : aimX < -0.7 ? 0.42 : 0;
      this.chalkPlane.visible = true;
    } else {
      this.chalkPlane.visible = false;
    }

    if (this.aimLineMesh) {
      this.aimGroup.remove(this.aimLineMesh);
      this.aimLineMesh.geometry.dispose(); this.aimLineMesh.material.dispose();
      this.aimLineMesh = null;
    }
    if (simResult.points && simResult.points.length >= 2) {
      this.aimLineMesh = this.buildRibbonMesh(simResult.points, 0.105, team === 'red' ? 0xffd56b : 0xffe484, 0.92, 0.016, true);
      this.aimGroup.add(this.aimLineMesh);
    }
    this.ghostRing.position.set(simResult.endX, 0.019, simResult.endZ);
    this.ghostRing.material.color.setHex(simResult.hitStone ? 0xff5a52 : 0x3ef0ff);
  }

  updateCaliper(visible, measurePair) {
    this.caliperGroup.visible = visible && !!measurePair;
    if (!visible || !measurePair) return;
    const { a, b } = measurePair;
    const armLen = Math.max(0.26, a.dist + 0.06);
    this.caliperArmGroup.rotation.y = Math.atan2(-(a.stone.z - TEE_Z), a.stone.x);
    this.caliperBar.scale.x = armLen; this.caliperBar.position.x = armLen * 0.5;
    this.caliperPointer.position.x = Math.max(0.14, a.dist - STONE_R * 0.55);
    this.caliperDial.position.x = Math.max(0.14, a.dist * 0.55);
    this.caliperRingA.scale.setScalar(Math.max(0.18, a.dist) / 0.495);
    this.caliperRingA.material.color.setHex(a.team === 'red' ? 0xff4242 : 0xffcc33);
    if (b) {
      this.caliperRingB.visible = true;
      this.caliperRingB.scale.setScalar(Math.max(0.24, b.dist) / 0.695);
      this.caliperRingB.material.color.setHex(b.team === 'red' ? 0xff4242 : 0xffcc33);
    } else this.caliperRingB.visible = false;
  }

  setCameraTarget(pos, look, snap = false) {
    this.camTargetPos.set(pos[0], pos[1], pos[2]);
    this.camTargetLook.set(look[0], look[1], look[2]);
    if (snap) {
      this.camPos.copy(this.camTargetPos); this.camLook.copy(this.camTargetLook);
      this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    }
  }

  screenToIce(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ray = new THREE.Raycaster();
    ray.setFromCamera(new THREE.Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1), this.camera);
    const hit = new THREE.Vector3();
    return ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit) ? hit : null;
  }

  render(dt) {
    this.clockTime += dt;
    this.fieldTex.needsUpdate = true;
    const alpha = 1 - Math.exp(-dt * 4.5);
    this.camPos.lerp(this.camTargetPos, alpha);
    this.camLook.lerp(this.camTargetLook, alpha);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    this.iceMat.uniforms.uCamPos.value.copy(this.camPos);
    this.iceMat.uniforms.uTime.value = this.clockTime;

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i]; sw.age += dt;
      const t = sw.age / sw.maxAge;
      if (t >= 1) { this.fxGroup.remove(sw.mesh); sw.mesh.geometry.dispose(); sw.mesh.material.dispose(); this.shockwaves.splice(i, 1); }
      else { sw.mesh.scale.setScalar(1 + t * sw.maxScale); sw.mesh.material.opacity = (1 - t) * 0.92; }
    }
    for (let i = this.motionArcs.length - 1; i >= 0; i--) {
      const arc = this.motionArcs[i]; arc.age += dt;
      const t = arc.age / arc.maxAge;
      if (t >= 1) { this.fxGroup.remove(arc.mesh); arc.mesh.geometry.dispose(); arc.mesh.material.dispose(); this.motionArcs.splice(i, 1); }
      else arc.mesh.material.opacity = (1 - t) * 0.85;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy -= 3.2 * dt; p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt;
    }

    const posAttr = this.particlePoints.geometry.attributes.position;
    const colAttr = this.particlePoints.geometry.attributes.color;
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i], fade = Math.max(0, p.life / p.maxLife);
        this.pPositions[i * 3] = p.x; this.pPositions[i * 3 + 1] = p.y; this.pPositions[i * 3 + 2] = p.z;
        this.pColors[i * 3] = p.r * fade; this.pColors[i * 3 + 1] = p.g * fade; this.pColors[i * 3 + 2] = p.b * fade;
      } else this.pPositions[i * 3 + 1] = -99;
    }
    posAttr.needsUpdate = true; colAttr.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
}
