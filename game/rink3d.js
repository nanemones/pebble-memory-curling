// Steep Overhead Broadcast 3D WebGL Curling Renderer (Three.js r158).
// Sculpted knit-toque curling sweepers, numbered Ailsa Craig granite stones, feathered glossy
// brush trails, engraved 3D brass measuring caliper, and 4 story-rich character venues.

import { SHEET_HALF_W, SHEET_MIN_Z, SHEET_MAX_Z, SHEET_LEN } from './iceField.js';
import { STONE_R, TEE_Z, BACK_LINE_Z } from './physics.js';
import {
  createSheetTexture, createGraniteTexture, createStoneCapTexture, createOakFloorTexture,
  createArenaMatTexture, createWoodTexture, createFlagstoneTexture, createFjordWaterTexture,
  createTartanTexture, createGlowTexture, createLabelTexture,
} from './textures.js';
import { createIceMaterial } from './shaders.js';
import { getVenue } from './venues.js';

const T = window.THREE;
const std = (o) => new T.MeshStandardMaterial(o);
const bas = (o) => new T.MeshBasicMaterial(o);

function mk(p, geo, mat, pos = null, rot = null, cast = false) {
  const m = new T.Mesh(geo, mat);
  if (pos) m.position.set(pos[0], pos[1], pos[2]);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  if (cast) m.castShadow = true;
  if (p) p.add(m);
  return m;
}

export class Rink3D {
  constructor(canvas, iceField) {
    this.canvas = canvas; this.iceField = iceField; this.venue = getVenue('highland'); this.clockTime = 0;
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = T.PCFSoftShadowMap;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.ACESFilmicToneMapping; this.renderer.toneMappingExposure = 1.05;

    this.scene = new T.Scene();
    this.camera = new T.PerspectiveCamera(40, 16 / 9, 0.1, 120);
    this.camPos = new T.Vector3(0, 10.35, 4.45); this.camLook = new T.Vector3(0, 0, 0.72);
    this.camTargetPos = this.camPos.clone(); this.camTargetLook = this.camLook.clone();

    this.graniteTex = createGraniteTexture();
    this.glowTex = createGlowTexture();
    this.warmGlowTex = createGlowTexture('rgba(255,222,135,1)', 'rgba(255,148,38,0)');
    this.stoneCapCache = new Map();

    this.fieldTex = new T.DataTexture(this.iceField.texData, this.iceField.width, this.iceField.height, T.RGBAFormat);
    this.fieldTex.minFilter = this.fieldTex.magFilter = T.LinearFilter; this.fieldTex.needsUpdate = true;

    this.venueGroup = new T.Group(); this.stonesGroup = new T.Group(); this.fxGroup = new T.Group();
    this.scene.add(this.venueGroup, this.stonesGroup, this.fxGroup);
    this.stoneMeshes = new Map();

    this.initLights(); this.initIceSheet(); this.initSweepers(); this.initAimVisuals(); this.initCaliper(); this.initParticles();
    this.shockwaves = []; this.motionArcs = []; this.brushRibbons = []; this.chalkText = '';
    this.setVenue('highland'); this.resize();
  }

  initLights() {
    this.ambientLight = new T.AmbientLight(0xffe6cc, 0.8);
    this.keyLight = new T.DirectionalLight(0xfff4e0, 1.08);
    this.keyLight.position.set(5.5, 16, 6.5); this.keyLight.castShadow = true;
    this.keyLight.shadow.mapSize.set(1024, 1024);
    Object.assign(this.keyLight.shadow.camera, { near: 2, far: 36, left: -11, right: 11, top: 11, bottom: -11 });
    this.keyLight.shadow.bias = -0.0005;
    this.fillLight = new T.DirectionalLight(0xa3c9ee, 0.45); this.fillLight.position.set(-6, 10, -4);
    this.scene.add(this.ambientLight, this.keyLight, this.fillLight);
  }

  initIceSheet() {
    const geom = new T.PlaneGeometry(SHEET_HALF_W * 2, SHEET_LEN, 1, 1), cz = (SHEET_MIN_Z + SHEET_MAX_Z) * 0.5;
    this.sheetTex = createSheetTexture(this.venue);
    this.iceMat = createIceMaterial(this.sheetTex, this.fieldTex, this.venue);
    this.iceMesh = mk(this.scene, geom, this.iceMat, [0, 0, cz], [-Math.PI / 2, 0, 0]);
    const sh = mk(this.scene, geom, new T.ShadowMaterial({ opacity: 0.25 }), [0, 0.001, cz], [-Math.PI / 2, 0, 0]);
    sh.receiveShadow = true;
  }

  setIceLens(on) { this.iceMat.uniforms.uIceLens.value = on ? 1.0 : 0.0; }

  initSweepers() {
    this.sweepersGroup = new T.Group(); this.sweepers = [];
    const hickoryMat = std({ color: 0x9b6432, roughness: 0.44, metalness: 0.08 });
    const brassMat = std({ color: 0xe0b24c, metalness: 0.82, roughness: 0.24 });
    const gloveMat = std({ color: 0x1b2028, roughness: 0.65 });
    const padMat = std({ color: 0xf4be2a, roughness: 0.46 });
    const bristleMat = std({ color: 0x202630, roughness: 0.85 });
    const bootMat = std({ color: 0x171b22, roughness: 0.55 });
    const pantMat = std({ color: 0x222a36, roughness: 0.78 });
    const creamMat = std({ color: 0xf6eedc, roughness: 0.62 });

    const makeSweeper = (side) => {
      const root = new T.Group();
      mk(root, new T.CircleGeometry(0.34, 24), bas({ color: 0x081523, transparent: true, opacity: 0.30 }), [0, 0.005, 0], [-Math.PI / 2, 0, 0]);
      mk(root, new T.PlaneGeometry(0.08, 0.52), bas({ color: 0xffffff, transparent: true, opacity: 0.28 }), [-0.09, 0.006, 0.28], [-Math.PI / 2, 0, 0]);
      mk(root, new T.PlaneGeometry(0.08, 0.46), bas({ color: 0xffffff, transparent: true, opacity: 0.22 }), [0.09, 0.006, 0.22], [-Math.PI / 2, 0, 0]);

      const legGeo = new T.CylinderGeometry(0.062, 0.050, 0.54, 12);
      const legL = mk(root, legGeo, pantMat, [-0.10, 0.28, 0.12], [-0.42, 0, 0], true);
      const legR = mk(root, legGeo, pantMat, [0.10, 0.28, -0.08], [0.28, 0, 0], true);
      mk(root, new T.BoxGeometry(0.09, 0.06, 0.19), bootMat, [-0.10, 0.035, 0.24]);
      mk(root, new T.BoxGeometry(0.09, 0.06, 0.19), bootMat, [0.10, 0.035, -0.15]);

      const torsoGroup = new T.Group(); torsoGroup.position.set(0, 0.48, 0); torsoGroup.rotation.x = -0.38;
      const jerseyMat = std({ color: 0xc22727, roughness: 0.62 }), toqueMat = std({ color: 0x8f1a1a, roughness: 0.78 });
      mk(torsoGroup, new T.CylinderGeometry(0.165, 0.13, 0.44, 16), jerseyMat, [0, 0.22, 0], null, true);
      mk(torsoGroup, new T.CylinderGeometry(0.168, 0.158, 0.095, 16), creamMat, [0, 0.27, 0]);
      mk(torsoGroup, new T.SphereGeometry(0.094, 12, 10), jerseyMat, [-0.16, 0.37, 0], null, true);
      mk(torsoGroup, new T.SphereGeometry(0.094, 12, 10), jerseyMat, [0.16, 0.37, 0], null, true);
      mk(torsoGroup, new T.TorusGeometry(0.082, 0.026, 8, 16), creamMat, [0, 0.43, -0.01], [Math.PI / 2, 0, 0]);

      mk(torsoGroup, new T.SphereGeometry(0.108, 14, 12), std({ color: 0xefc39e, roughness: 0.62 }), [0, 0.53, -0.04]);
      mk(torsoGroup, new T.SphereGeometry(0.118, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.60), toqueMat, [0, 0.555, -0.04], [-0.16, 0, 0], true);
      mk(torsoGroup, new T.TorusGeometry(0.113, 0.024, 10, 20), creamMat, [0, 0.555, -0.04], [Math.PI / 2 - 0.16, 0, 0]);
      mk(torsoGroup, new T.SphereGeometry(0.042, 12, 10), creamMat, [0, 0.685, 0.01]);

      const broomRig = new T.Group(); broomRig.position.set(-side * 0.13, 0.33, -0.10);
      const broomStick = new T.Group(); broomStick.rotation.set(0.25, 0, -side * 0.55);
      mk(broomStick, new T.CylinderGeometry(0.015, 0.021, 1.08, 10), hickoryMat, [0, -0.34, 0], null, true);
      mk(broomStick, new T.CylinderGeometry(0.026, 0.022, 0.075, 12), brassMat, [0, -0.84, 0]);
      const head = new T.Group(); head.position.set(0, -0.895, 0); head.rotation.set(0, -side * 0.18, side * 0.53);
      mk(head, new T.CylinderGeometry(0.12, 0.13, 0.042, 18), padMat, [0, 0, 0], null, true).scale.set(1.25, 1, 0.52);
      mk(head, new T.CylinderGeometry(0.126, 0.132, 0.026, 18), bristleMat, [0, -0.024, 0]).scale.set(1.26, 1, 0.54);
      mk(head, new T.BoxGeometry(0.08, 0.032, 0.042), brassMat, [0, 0.025, 0]);
      broomStick.add(head); broomRig.add(broomStick);

      const armGeo = new T.CylinderGeometry(0.042, 0.034, 0.36, 10);
      mk(broomRig, armGeo, jerseyMat, [side * 0.06, -0.02, 0.02], [0.22, 0, -side * 0.72], true);
      mk(broomRig, armGeo, jerseyMat, [-side * 0.06, -0.14, -0.05], [0.24, 0, -side * 0.46], true);
      mk(broomRig, new T.SphereGeometry(0.044, 10, 8), gloveMat, [-side * 0.02, -0.10, -0.03]);
      mk(broomRig, new T.SphereGeometry(0.044, 10, 8), gloveMat, [-side * 0.15, -0.25, -0.09]);

      torsoGroup.add(broomRig); root.add(torsoGroup); this.sweepersGroup.add(root);
      return { root, side, torsoGroup, broomRig, jerseyMat, toqueMat, legL, legR };
    };
    this.sweepers.push(makeSweeper(-1), makeSweeper(1));
    this.sweepersGroup.visible = false; this.scene.add(this.sweepersGroup);
  }

  initAimVisuals() {
    this.aimGroup = new T.Group(); this.skipBroom = new T.Group();
    mk(this.skipBroom, new T.CylinderGeometry(0.12, 0.13, 0.042, 18), std({ color: 0xf4be2a, roughness: 0.4 }), [0, 0.022, 0]).scale.set(1.25, 1, 0.52);
    mk(this.skipBroom, new T.CylinderGeometry(0.016, 0.021, 1.32, 10), std({ color: 0x9b6432, roughness: 0.45 }), [0.05, 0.66, -0.07], [-0.1, 0, -0.11]);
    mk(this.skipBroom, new T.RingGeometry(0.16, 0.23, 30), bas({ color: 0xffd659, side: T.DoubleSide, transparent: true, opacity: 0.92 }), [0, 0.012, 0], [-Math.PI / 2, 0, 0]);
    this.chalkPlane = mk(this.skipBroom, new T.PlaneGeometry(1.62, 0.31), bas({ transparent: true, opacity: 0.96, depthWrite: false }), [0, 0.24, 0.56], [-Math.PI / 2, 0, 0]);
    this.chalkPlane.visible = false; this.aimGroup.add(this.skipBroom);
    this.aimLineMesh = null;
    this.ghostRing = mk(this.aimGroup, new T.RingGeometry(STONE_R * 0.78, STONE_R * 1.18, 32), bas({ color: 0x5ef2ff, side: T.DoubleSide, transparent: true, opacity: 0.92 }), [0, 0.018, 0], [-Math.PI / 2, 0, 0]);
    this.aimGroup.visible = false; this.scene.add(this.aimGroup);
  }

  initCaliper() {
    this.caliperGroup = new T.Group(); this.caliperGroup.position.set(0, 0.025, TEE_Z);
    const brassMat = std({ color: 0xe6b84c, metalness: 0.84, roughness: 0.18 }), darkBrass = std({ color: 0x7c571a, metalness: 0.74, roughness: 0.28 });
    mk(this.caliperGroup, new T.CylinderGeometry(0.078, 0.098, 0.14, 18), brassMat, [0, 0.06, 0]);
    mk(this.caliperGroup, new T.SphereGeometry(0.056, 14, 10), brassMat, [0, 0.14, 0]);
    this.caliperArmGroup = new T.Group();
    this.caliperBar = mk(this.caliperArmGroup, new T.BoxGeometry(1.0, 0.032, 0.068), brassMat, [0.5, 0.095, 0]);
    this.caliperPointer = mk(this.caliperArmGroup, new T.ConeGeometry(0.038, 0.12, 10), darkBrass, [0.95, 0.055, 0], [Math.PI, 0, 0]);
    this.caliperDial = mk(this.caliperArmGroup, new T.CylinderGeometry(0.076, 0.076, 0.03, 18), brassMat, [0.82, 0.12, 0]);
    mk(this.caliperArmGroup, new T.CylinderGeometry(0.056, 0.056, 0.034, 16), bas({ color: 0xfff8e2 }), [0.82, 0.122, 0]);
    mk(this.caliperArmGroup, new T.RingGeometry(0.36, 0.40, 28, 1, -0.55, 1.1), bas({ color: 0xf4cf70, side: T.DoubleSide, transparent: true, opacity: 0.78 }), [0, 0.015, 0], [-Math.PI / 2, 0, 0]);
    this.caliperGroup.add(this.caliperArmGroup);
    this.caliperRingA = mk(this.caliperGroup, new T.RingGeometry(0.47, 0.52, 64), bas({ color: 0xff4040, side: T.DoubleSide, transparent: true, opacity: 0.92 }), [0, 0.01, 0], [-Math.PI / 2, 0, 0]);
    this.caliperRingB = mk(this.caliperGroup, new T.RingGeometry(0.67, 0.72, 64), bas({ color: 0xffcc29, side: T.DoubleSide, transparent: true, opacity: 0.85 }), [0, 0.008, 0], [-Math.PI / 2, 0, 0]);
    this.caliperGroup.visible = false; this.scene.add(this.caliperGroup);
  }

  initParticles() {
    const maxP = 280; this.particles = []; this.maxParticles = maxP;
    this.pPositions = new Float32Array(maxP * 3); this.pColors = new Float32Array(maxP * 3);
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(this.pPositions, 3));
    geo.setAttribute('color', new T.BufferAttribute(this.pColors, 3));
    this.particlePoints = new T.Points(geo, new T.PointsMaterial({ size: 0.16, map: this.glowTex, vertexColors: true, transparent: true, opacity: 0.94, depthWrite: false, blending: T.AdditiveBlending }));
    this.particlePoints.frustumCulled = false; this.scene.add(this.particlePoints);
  }

  spawnParticle(x, y, z, vx, vy, vz, life, r = 0.88, g = 0.97, b = 1.0) {
    if (this.particles.length >= this.maxParticles) this.particles.shift();
    this.particles.push({ x, y, z, vx, vy, vz, life, maxLife: life, r, g, b });
  }

  spawnImpactFX(x, z, speed = 2.0, preAdvance = 0) {
    const count = Math.min(58, Math.floor(22 + speed * 12));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (i % 3) * 0.21, spd = (0.9 + ((i * 37) % 19) * 0.11) * Math.min(1.6, speed * 0.62), w = i % 4 === 0;
      this.spawnParticle(x + Math.cos(ang) * (0.08 + spd * preAdvance), 0.10 + Math.max(0, preAdvance * 0.6), z + Math.sin(ang) * (0.08 + spd * preAdvance),
        Math.cos(ang) * spd, 0.8 + (i % 5) * 0.25, Math.sin(ang) * spd, 0.48 + (i % 4) * 0.12, w ? 1.0 : 0.78, w ? 0.88 : 0.96, w ? 0.50 : 1.0);
    }
    const mesh = mk(this.fxGroup, new T.RingGeometry(0.14, 0.24, 40), bas({ color: 0xc2f4ff, side: T.DoubleSide, transparent: true, opacity: 0.92, blending: T.AdditiveBlending, depthWrite: false }), [x, 0.028, z], [-Math.PI / 2, 0, 0]);
    const sw = { mesh, age: preAdvance, maxAge: 0.58, maxScale: 3.6 + speed * 0.7 };
    if (preAdvance > 0) { const t = Math.min(0.95, preAdvance / sw.maxAge); mesh.scale.setScalar(1 + t * sw.maxScale); mesh.material.opacity = (1 - t) * 0.92; }
    this.shockwaves.push(sw);
  }

  addMotionArc(pts, col = 0xffe066, w = 0.08, op = 0.85) {
    if (!pts || pts.length < 2) return null;
    const mesh = this.buildRibbonMesh(pts, w, col, op, 0.018);
    this.fxGroup.add(mesh); this.motionArcs.push({ mesh, age: 0, maxAge: 1.4 });
    return mesh;
  }

  setActiveBrushTrail(pts, intensity = 1) {
    for (const r of this.brushRibbons) { this.fxGroup.remove(r); r.geometry.dispose(); r.material.dispose(); }
    this.brushRibbons.length = 0;
    if (!pts || pts.length < 2 || intensity <= 0.05) return;
    const outer = this.buildRibbonMesh(pts, 0.42, 0xcce8f5, 0.26 * intensity, 0.008);
    const core = this.buildRibbonMesh(pts, 0.18, 0xf6fcff, 0.50 * intensity, 0.012);
    this.fxGroup.add(outer, core); this.brushRibbons.push(outer, core);
  }

  buildRibbonMesh(points, width, colorHex, opacity = 0.85, yHeight = 0.015, usePolish = false) {
    const n = points.length, pos = new Float32Array(n * 6), cols = new Float32Array(n * 6), idx = [];
    const baseCol = new T.Color(colorHex), boostCol = new T.Color(0x52dce8), seamCol = new T.Color(0xffd24d);
    for (let i = 0; i < n; i++) {
      const p = points[i], prev = points[Math.max(0, i - 1)], next = points[Math.min(n - 1, i + 1)];
      const dx = next.x - prev.x, dz = next.z - prev.z, len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len, nz = dx / len, prog = i / Math.max(1, n - 1);
      const hw = width * 0.5 * (0.45 + 0.55 * Math.sin(Math.min(1, prog * 1.15) * 2.2 + 0.25)), v0 = i * 6;
      pos[v0] = p.x - nx * hw; pos[v0 + 1] = yHeight; pos[v0 + 2] = p.z - nz * hw;
      pos[v0 + 3] = p.x + nx * hw; pos[v0 + 4] = yHeight; pos[v0 + 5] = p.z + nz * hw;
      const c = baseCol.clone();
      if (usePolish) {
        if (p.polish > 0.06) c.lerp(boostCol, Math.min(1, p.polish * 1.4));
        if (p.seam > 0.14) c.lerp(seamCol, Math.min(0.65, p.seam * 1.8));
      }
      cols[v0] = cols[v0 + 3] = c.r; cols[v0 + 1] = cols[v0 + 4] = c.g; cols[v0 + 2] = cols[v0 + 5] = c.b;
      if (i < n - 1) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.BufferAttribute(cols, 3)); geo.setIndex(idx);
    return new T.Mesh(geo, bas({ vertexColors: true, transparent: true, opacity, side: T.DoubleSide, depthWrite: false }));
  }

  setVenue(venueId) {
    this.venue = getVenue(venueId); const v = this.venue;
    this.iceField.setVenueProfile(v);
    this.scene.background = new T.Color(v.bgHex); this.scene.fog = new T.FogExp2(v.fogHex, 0.015);
    this.ambientLight.color.setHex(v.ambientColor); this.ambientLight.intensity = v.ambientInt;
    this.keyLight.color.setHex(v.keyColor); this.keyLight.intensity = v.keyInt;
    this.fillLight.color.setHex(v.fillColor); this.fillLight.intensity = v.fillInt;
    if (this.sheetTex) this.sheetTex.dispose();
    this.sheetTex = createSheetTexture(v);
    this.iceMat.uniforms.uSheetTex.value = this.sheetTex;
    this.iceMat.uniforms.uIceTint.value.set(...v.iceTint);
    this.iceMat.uniforms.uLampColor.value.set(v.lampColor);
    this.iceMat.uniforms.uSunSide.value = v.sunSide ?? 0;
    while (this.venueGroup.children.length > 0) this.venueGroup.remove(this.venueGroup.children[0]);
    this.buildVenueProps(v);
  }

  addSideStoneRack(parent, x, z, team, count, trayMat, trimMat) {
    const g = new T.Group(), len = count * 0.34 + 0.24; g.position.set(x, 0.04, z);
    mk(g, new T.BoxGeometry(0.42, 0.08, len), trayMat, [0, 0.04, 0], null, true);
    mk(g, new T.BoxGeometry(0.46, 0.03, len + 0.04), trimMat, [0, 0.09, 0]);
    for (let i = 0; i < count; i++) {
      const sp = this.createStoneMesh(team, 8 - i, false);
      sp.position.set(0, 0.09, -len * 0.5 + 0.28 + i * 0.34); sp.scale.setScalar(0.86); g.add(sp);
    }
    parent.add(g);
  }

  addLeaningBroom(parent, x, z, side) {
    const g = new T.Group(); g.position.set(x, 0.05, z); g.rotation.set(0.18, side * 0.35, -side * 0.28);
    mk(g, new T.CylinderGeometry(0.015, 0.02, 1.35, 8), std({ color: 0x9b6432, roughness: 0.45 }), [0, 0.68, 0]);
    mk(g, new T.CylinderGeometry(0.11, 0.12, 0.04, 14), std({ color: 0xeeb92a, roughness: 0.45 }), [0, 0.02, 0]).scale.set(1.25, 1, 0.5);
    parent.add(g);
  }

  addNordicSpruce(parent, x, z, scale = 1) {
    const g = new T.Group(); g.position.set(x, 0.08, z); g.scale.setScalar(scale);
    const pD = std({ color: 0x153728, roughness: 0.86 }), pM = std({ color: 0x22523d, roughness: 0.82 }), pT = std({ color: 0x2e684e, roughness: 0.8 }), snow = std({ color: 0xe6f2fa, roughness: 0.78 });
    mk(g, new T.CylinderGeometry(0.11, 0.15, 0.7, 7), std({ color: 0x3b2618, roughness: 0.9 }), [0, 0.35, 0]);
    [{ y: 0.68, r: 0.90, n: 9 }, { y: 1.24, r: 0.66, n: 8 }, { y: 1.72, r: 0.42, n: 6 }].forEach((t, ti) => {
      for (let i = 0; i < t.n; i++) {
        const a = (i / t.n) * Math.PI * 2 + ti * 0.42, b = new T.Group();
        b.position.set(Math.cos(a) * t.r * 0.42, t.y, Math.sin(a) * t.r * 0.42); b.rotation.set(0.28, -a + Math.PI * 0.5, 0);
        mk(b, new T.ConeGeometry(0.23 - ti * 0.03, t.r * 1.04, 5), i % 3 === 0 ? pT : i % 2 ? pM : pD, [0, 0, 0], [Math.PI * 0.5, 0, 0], true).scale.set(1, 1, 0.42);
        if (i % 2 === 0) mk(b, new T.ConeGeometry(0.16 - ti * 0.025, t.r * 0.68, 5), snow, [0, 0.075, 0.06], [Math.PI * 0.5, 0, 0]).scale.set(0.95, 1, 0.25);
        g.add(b);
      }
    });
    mk(g, new T.ConeGeometry(0.14, 0.22, 5), snow, [0, 2.02, 0]).scale.set(1, 0.72, 1);
    parent.add(g);
  }

  addAlpinePlanter(parent, x, z, cedarMat, brassMat) {
    const g = new T.Group(); g.position.set(x, 0, z);
    mk(g, new T.BoxGeometry(0.62, 0.34, 0.62), cedarMat, [0, 0.17, 0], null, true);
    mk(g, new T.BoxGeometry(0.66, 0.05, 0.66), brassMat, [0, 0.35, 0]);
    const leafA = std({ color: 0x26593f, roughness: 0.8 }), leafB = std({ color: 0x357352, roughness: 0.78 });
    [[0, 0.64, 0, 0.28], [-0.15, 0.52, 0.12, 0.20], [0.16, 0.54, -0.10, 0.21], [0.10, 0.56, 0.15, 0.18], [-0.12, 0.58, -0.14, 0.19], [0, 0.84, 0.02, 0.18]]
      .forEach(([bx, by, bz, br], i) => mk(g, new T.DodecahedronGeometry(br, 1), i % 2 ? leafB : leafA, [bx, by, bz], [i, i * 0.7, 0], true));
    parent.add(g);
  }

  buildVenueProps(v) {
    const cz = (SHEET_MIN_Z + SHEET_MAX_Z) * 0.5;
    const woodTex = createWoodTexture(v.boardHex, '#2c180b'); woodTex.repeat.set(8, 1);
    const boardMat = std({ map: woodTex, roughness: 0.54 }), trimMat = std({ color: v.boardTrimHex, roughness: 0.32, metalness: 0.48 });

    const sideGeo = new T.BoxGeometry(0.18, 0.34, SHEET_LEN + 0.4), railGeo = new T.BoxGeometry(0.22, 0.05, SHEET_LEN + 0.44);
    for (const s of [-1, 1]) {
      mk(this.venueGroup, sideGeo, boardMat, [s * (SHEET_HALF_W + 0.09), 0.14, cz], null, true);
      mk(this.venueGroup, railGeo, trimMat, [s * (SHEET_HALF_W + 0.09), 0.33, cz]);
    }
    mk(this.venueGroup, new T.BoxGeometry(SHEET_HALF_W * 2 + 0.36, 0.38, 0.24), boardMat, [0, 0.16, SHEET_MIN_Z - 0.12]);
    mk(this.venueGroup, new T.BoxGeometry(SHEET_HALF_W * 2 + 0.4, 0.06, 0.28), trimMat, [0, 0.36, SHEET_MIN_Z - 0.12]);

    const addHalo = (x, y, z, col, sc = 1.45, op = 0.78) => {
      const sp = new T.Sprite(new T.SpriteMaterial({ map: this.warmGlowTex, color: col, transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false }));
      sp.position.set(x, y, z); sp.scale.set(sc, sc, 1); this.venueGroup.add(sp);
    };

    if (v.props === 'barn') {
      const oakTex = createOakFloorTexture(); oakTex.repeat.set(3, 8);
      const oakMat = std({ map: oakTex, roughness: 0.72 }), deckGeo = new T.BoxGeometry(11.5, 0.2, SHEET_LEN + 6);
      mk(this.venueGroup, deckGeo, oakMat, [-SHEET_HALF_W - 5.85, -0.06, cz]);
      mk(this.venueGroup, deckGeo, oakMat, [SHEET_HALF_W + 5.85, -0.06, cz]);
      mk(this.venueGroup, new T.BoxGeometry(28, 0.2, 5.5), oakMat, [0, -0.06, SHEET_MIN_Z - 2.8]);

      const postMat = std({ color: 0x563218, roughness: 0.72 }), brassMat = std({ color: 0xd9a441, metalness: 0.78, roughness: 0.26 });
      const bannerMat = std({ map: createTartanTexture(v.tartanPrimary, v.tartanAccent), roughness: 0.85 });
      const poolMat = bas({ map: this.warmGlowTex, color: 0xffc66e, transparent: true, opacity: 0.30, blending: T.AdditiveBlending, depthWrite: false });

      this.addSideStoneRack(this.venueGroup, -2.86, 1.85, 'red', 4, postMat, brassMat);
      this.addSideStoneRack(this.venueGroup, 2.86, 1.85, 'gold', 4, postMat, brassMat);
      this.addLeaningBroom(this.venueGroup, -2.75, -0.75, -1); this.addLeaningBroom(this.venueGroup, 2.75, -0.75, 1);

      for (const s of [-1, 1]) {
        for (const bz of [-1.2, 3.6]) {
          mk(this.venueGroup, new T.BoxGeometry(0.68, 0.08, 2.1), boardMat, [s * 3.85, 0.44, bz], null, true);
          mk(this.venueGroup, new T.BoxGeometry(0.55, 0.42, 0.12), postMat, [s * 3.85, 0.21, bz - 0.8]);
          mk(this.venueGroup, new T.BoxGeometry(0.55, 0.42, 0.12), postMat, [s * 3.85, 0.21, bz + 0.8]);
        }
        for (const tz of [-1.6, 1.4, 4.4]) {
          mk(this.venueGroup, new T.BoxGeometry(0.06, 0.85, 1.45), bannerMat, [s * 4.85, 0.95, tz]);
          mk(this.venueGroup, new T.CylinderGeometry(0.025, 0.025, 1.65, 8), brassMat, [s * 4.82, 1.42, tz], [Math.PI / 2, 0, 0]);
        }
        for (const lz of [-2.2, 0.3, 3.0, 5.8]) {
          mk(this.venueGroup, new T.CylinderGeometry(0.055, 0.07, 2.4, 8), postMat, [s * 3.15, 1.2, lz]);
          mk(this.venueGroup, new T.BoxGeometry(0.68, 0.05, 0.05), brassMat, [s * 2.86, 2.32, lz]);
          mk(this.venueGroup, new T.ConeGeometry(0.24, 0.18, 12, 1, true), brassMat, [s * 2.58, 2.2, lz]);
          mk(this.venueGroup, new T.SphereGeometry(0.09, 10, 8), bas({ color: 0xffdf99 }), [s * 2.58, 2.1, lz]);
          addHalo(s * 2.58, 2.08, lz, 0xffb957, 1.48, 0.78);
          mk(this.venueGroup, new T.PlaneGeometry(2.5, 2.5), poolMat, [s * 3.1, 0.055, lz], [-Math.PI / 2, 0, 0]);
        }
        const pt = new T.PointLight(0xffb554, 1.35, 14); pt.position.set(s * 3.2, 2.4, 1.6); this.venueGroup.add(pt);
      }
    } else if (v.props === 'fjord') {
      const dockTex = createOakFloorTexture(['#473527', '#3c2c20', '#523e2e', '#35271c']); dockTex.repeat.set(1.5, 10);
      const pierMat = std({ map: dockTex, roughness: 0.84 }), waterTex = createFjordWaterTexture(); waterTex.repeat.set(4, 10);
      const waterMat = std({ map: waterTex, roughness: 0.22, metalness: 0.35 }), snowMat = std({ color: 0xe2eff9, roughness: 0.82 });
      const ironMat = std({ color: 0x1e252e, metalness: 0.7, roughness: 0.35 }), trunkMat = std({ color: 0x3b2618, roughness: 0.9 });

      mk(this.venueGroup, new T.BoxGeometry(30, 0.16, SHEET_LEN + 8), waterMat, [0, -0.18, cz]);
      for (const s of [-1, 1]) {
        mk(this.venueGroup, new T.BoxGeometry(1.75, 0.22, SHEET_LEN + 4), pierMat, [s * (SHEET_HALF_W + 0.98), -0.05, cz]);
        for (let i = 0; i < 14; i++) {
          const sz = -3.4 + i * 0.95, sway = Math.sin(i * 1.15) * 0.28;
          mk(this.venueGroup, new T.SphereGeometry(0.95, 24, 18), snowMat, [s * (4.35 + sway), -0.06, sz]).scale.set(1.18 + (i % 3) * 0.14, 0.28, 1.35);
        }
        for (const pz of [-2.1, 0.8, 3.8]) this.addNordicSpruce(this.venueGroup, s * 4.55, pz, 1.0);
        for (const lz of [-2.0, 0.2, 2.4, 4.8]) {
          mk(this.venueGroup, new T.BoxGeometry(0.12, 0.98, 0.12), trunkMat, [s * 2.74, 0.48, lz]);
          mk(this.venueGroup, new T.BoxGeometry(0.24, 0.04, 0.24), ironMat, [s * 2.74, 0.94, lz]);
          mk(this.venueGroup, new T.CylinderGeometry(0.09, 0.09, 0.22, 8), bas({ color: 0xffcf70 }), [s * 2.74, 1.07, lz]);
          mk(this.venueGroup, new T.ConeGeometry(0.19, 0.14, 6), ironMat, [s * 2.74, 1.24, lz]);
          addHalo(s * 2.74, 1.08, lz, 0xff9b36, 1.65, 0.88);
        }
        const pt = new T.PointLight(0xff9b36, 1.65, 13); pt.position.set(s * 2.9, 1.6, 0.8); this.venueGroup.add(pt);
      }
    } else if (v.props === 'arena') {
      const matTex = createArenaMatTexture(); matTex.repeat.set(4, 12);
      const walkwayMat = std({ map: matTex, roughness: 0.78 }), deckGeo = new T.BoxGeometry(11.5, 0.2, SHEET_LEN + 6);
      mk(this.venueGroup, deckGeo, walkwayMat, [-SHEET_HALF_W - 5.85, -0.06, cz]);
      mk(this.venueGroup, deckGeo, walkwayMat, [SHEET_HALF_W + 5.85, -0.06, cz]);
      mk(this.venueGroup, new T.BoxGeometry(28, 0.2, 5.5), walkwayMat, [0, -0.06, SHEET_MIN_Z - 2.8]);

      const rackMat = std({ color: 0x3b4859, roughness: 0.45, metalness: 0.42 }), brassMat = std({ color: 0xd9ad4e, metalness: 0.82, roughness: 0.24 });
      const glassMat = std({ color: 0xaad8f5, transparent: true, opacity: 0.24, roughness: 0.12, metalness: 0.3 }), seatMat = std({ color: 0x1a2d48, roughness: 0.65 });
      const sheetTag = bas({ map: createLabelTexture('SHEET B', 'rgba(20,30,46,0.9)', '#d9ad4e'), transparent: true });

      this.addSideStoneRack(this.venueGroup, -2.92, 1.75, 'red', 3, rackMat, brassMat);
      this.addSideStoneRack(this.venueGroup, 2.92, 1.75, 'gold', 3, rackMat, brassMat);

      for (const s of [-1, 1]) {
        mk(this.venueGroup, new T.PlaneGeometry(0.14, SHEET_LEN), bas({ color: 0xd9ad4e }), [s * 3.42, 0.05, cz], [-Math.PI / 2, 0, 0]);
        mk(this.venueGroup, new T.BoxGeometry(0.06, 0.88, 14), glassMat, [s * 3.68, 0.48, 2.0]);
        mk(this.venueGroup, new T.BoxGeometry(0.10, 0.06, 14), brassMat, [s * 3.68, 0.94, 2.0]);
        mk(this.venueGroup, new T.PlaneGeometry(1.05, 0.22), sheetTag, [s * 3.05, 0.055, -0.55], [-Math.PI / 2, 0, s * -Math.PI * 0.5]);
        for (let t = 0; t < 2; t++) mk(this.venueGroup, new T.BoxGeometry(0.95, 0.35 + t * 0.35, 14), seatMat, [s * (4.35 + t * 0.95), 0.18 + t * 0.18, 2.0]);
        for (const mz of [-2.0, 1.0, 4.2]) {
          mk(this.venueGroup, new T.CylinderGeometry(0.05, 0.07, 1.15, 10), brassMat, [s * 3.68, 0.58, mz]);
          mk(this.venueGroup, new T.SphereGeometry(0.10, 12, 10), bas({ color: 0xfff2c8 }), [s * 3.68, 1.2, mz]);
        }
      }
      mk(this.venueGroup, new T.BoxGeometry(2.6, 0.14, 0.42), rackMat, [0, 0.12, SHEET_MIN_Z - 0.62]);
      for (let i = -3; i <= 3; i++) {
        const sp = this.createStoneMesh(i < 0 ? 'red' : 'gold', Math.abs(i) + 1, false);
        sp.position.set(i * 0.34, 0.19, SHEET_MIN_Z - 0.62); sp.scale.setScalar(0.88); this.venueGroup.add(sp);
      }
    } else {
      const cedarTex = createOakFloorTexture(['#966b43', '#875f3a', '#a3774d', '#7d5634']); cedarTex.repeat.set(1.5, 10);
      const cedarWalkMat = std({ map: cedarTex, roughness: 0.62 }), stoneTex = createFlagstoneTexture(); stoneTex.repeat.set(6, 12);
      const stoneMat = std({ map: stoneTex, roughness: 0.72 }), cedarBeamMat = std({ color: 0x9e6f40, roughness: 0.56 }), brassMat = std({ color: 0xe0b65c, metalness: 0.78, roughness: 0.24 });
      mk(this.venueGroup, new T.BoxGeometry(30, 0.16, SHEET_LEN + 8), stoneMat, [0, -0.10, cz]);
      for (const s of [-1, 1]) {
        mk(this.venueGroup, new T.BoxGeometry(2.15, 0.20, SHEET_LEN + 4), cedarWalkMat, [s * (SHEET_HALF_W + 1.15), -0.05, cz]);
        mk(this.venueGroup, new T.BoxGeometry(0.10, 0.08, 18), brassMat, [s * 4.45, 0.85, 1.5]);
        mk(this.venueGroup, new T.BoxGeometry(0.12, 0.16, 18), cedarBeamMat, [s * 4.45, 0.12, 1.5]);
        for (const pz of [-2.2, 0.6, 3.4, 6.2]) {
          mk(this.venueGroup, new T.BoxGeometry(0.24, 1.8, 0.24), cedarBeamMat, [s * 4.45, 0.9, pz], null, true);
          this.addAlpinePlanter(this.venueGroup, s * 3.25, pz + 1.1, cedarBeamMat, brassMat);
        }
      }
      const beamMat = bas({ color: 0xffe8ad, transparent: true, opacity: 0.15, side: T.DoubleSide, depthWrite: false });
      const trussSh = bas({ color: 0x261d14, transparent: true, opacity: 0.09, side: T.DoubleSide, depthWrite: false });
      for (const bz of [-1.4, 1.3, 4.0]) {
        mk(this.venueGroup, new T.PlaneGeometry(14.5, 1.45), beamMat, [0.4, 0.014, bz], [-Math.PI / 2, 0, -0.34]);
        mk(this.venueGroup, new T.PlaneGeometry(14.5, 0.24), trussSh, [0.4, 0.013, bz + 0.88], [-Math.PI / 2, 0, -0.34]);
      }
    }
  }

  createStoneMesh(team, stoneNum = 1, withShadowDisc = true) {
    const g = new T.Group(), isRed = team === 'red', tc = isRed ? 0xd92626 : 0xeab020, cc = isRed ? 0x8f1414 : 0xa8760b;
    const prof = [[0, 0.005], [0.075, 0.005], [0.118, 0.022], [0.142, 0.052], [0.145, 0.074], [0.136, 0.100], [0.102, 0.120], [0, 0.124]].map(([r, y]) => new T.Vector2(r, y));
    mk(g, new T.LatheGeometry(prof, 30), std({ map: this.graniteTex, roughness: 0.28, metalness: 0.18 }), null, null, true);
    mk(g, new T.CylinderGeometry(0.1465, 0.1465, 0.024, 30, 1, true), std({ color: 0xdfe7f0, metalness: 0.88, roughness: 0.18 }), [0, 0.064, 0]);
    const key = `${team}_${stoneNum}`;
    if (!this.stoneCapCache.has(key)) this.stoneCapCache.set(key, createStoneCapTexture(team, stoneNum));
    mk(g, new T.CylinderGeometry(0.092, 0.106, 0.020, 26), std({ map: this.stoneCapCache.get(key), roughness: 0.24, metalness: 0.12 }), [0, 0.124, 0]);
    mk(g, new T.TorusGeometry(0.093, 0.013, 10, 26), std({ color: cc, roughness: 0.3 }), [0, 0.128, 0], [Math.PI / 2, 0, 0]);
    const hMat = std({ color: tc, roughness: 0.20, metalness: 0.12 });
    mk(g, new T.CylinderGeometry(0.016, 0.022, 0.044, 10), hMat, [0, 0.146, 0.044]);
    mk(g, new T.BoxGeometry(0.032, 0.022, 0.118), hMat, [0, 0.168, -0.008], null, true);
    mk(g, new T.CylinderGeometry(0.016, 0.016, 0.026, 10), std({ color: 0xf4f7fa, metalness: 0.78, roughness: 0.2 }), [0, 0.168, 0.044]);
    if (withShadowDisc) mk(g, new T.CircleGeometry(STONE_R * 1.22, 24), bas({ color: 0x071524, transparent: true, opacity: 0.35 }), [0, 0.004, 0], [-Math.PI / 2, 0, 0]);
    return g;
  }

  syncStones(stones) {
    const alive = new Set();
    for (const s of stones) {
      if (!s.inPlay) continue;
      alive.add(s.id);
      let m = this.stoneMeshes.get(s.id);
      if (!m) { m = this.createStoneMesh(s.team, s.stoneNum || 1, true); this.stonesGroup.add(m); this.stoneMeshes.set(s.id, m); }
      m.position.set(s.x, 0, s.z); m.rotation.y = s.angle;
    }
    for (const [id, m] of this.stoneMeshes.entries()) if (!alive.has(id)) { this.stonesGroup.remove(m); this.stoneMeshes.delete(id); }
  }

  updateSweepers(activeStone, sweepIntensity, dt, forceVisible = false) {
    const show = activeStone && activeStone.inPlay && (forceVisible || (Math.hypot(activeStone.vx, activeStone.vz) > 0.12 && activeStone.z > BACK_LINE_Z + 0.1));
    this.sweepersGroup.visible = !!show;
    if (!show) return;
    const spd = Math.hypot(activeStone.vx, activeStone.vz), dirX = spd > 0.01 ? activeStone.vx / spd : 0, dirZ = spd > 0.01 ? activeStone.vz / spd : -1;
    const heading = Math.atan2(-dirX, -dirZ), isRed = activeStone.team === 'red', rightX = -dirZ, rightZ = dirX;
    this.sweepers.forEach((sw, idx) => {
      sw.jerseyMat.color.setHex(isRed ? 0xc22727 : 0xd4961a); sw.toqueMat.color.setHex(isRed ? 0x8a1818 : 0x1b3a5c);
      const stg = idx === 0 ? 0.18 : 0.04;
      sw.root.position.set(activeStone.x + dirX * (0.58 + stg) + rightX * (sw.side * 0.64), 0, activeStone.z + dirZ * (0.58 + stg) + rightZ * (sw.side * 0.64));
      sw.root.rotation.y = heading;
      const ph = this.clockTime * 18 + idx * 0.65;
      sw.broomRig.rotation.y = Math.sin(ph) * (0.10 + sweepIntensity * 0.24);
      sw.broomRig.position.x = -sw.side * (0.13 - sweepIntensity * 0.04 + Math.sin(ph) * 0.05 * sweepIntensity);
      sw.torsoGroup.rotation.x = -0.32 - sweepIntensity * 0.20;
      const str = Math.sin(this.clockTime * 7 + idx * Math.PI) * 0.22;
      sw.legL.rotation.x = -0.40 + str; sw.legR.rotation.x = 0.26 - str;
      if (sweepIntensity > 0.15 && Math.random() < 0.78 * sweepIntensity) {
        this.spawnParticle(activeStone.x + dirX * (0.45 + stg) + (Math.random() - 0.5) * 0.28, 0.05 + Math.random() * 0.08, activeStone.z + dirZ * (0.45 + stg) + (Math.random() - 0.5) * 0.22,
          (Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.5, (Math.random() - 0.5) * 0.5, 0.34, 0.88, 0.97, 1.0);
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
        this.chalkPlane.material.map = createLabelTexture(chalkCall); this.chalkPlane.material.needsUpdate = true;
      }
      this.chalkPlane.position.x = aimX > 0.7 ? -0.42 : aimX < -0.7 ? 0.42 : 0; this.chalkPlane.visible = true;
    } else this.chalkPlane.visible = false;
    if (this.aimLineMesh) { this.aimGroup.remove(this.aimLineMesh); this.aimLineMesh.geometry.dispose(); this.aimLineMesh.material.dispose(); this.aimLineMesh = null; }
    if (simResult.points && simResult.points.length >= 2) {
      this.aimLineMesh = this.buildRibbonMesh(simResult.points, 0.105, team === 'red' ? 0xffd56b : 0xffe484, 0.92, 0.016, true);
      this.aimGroup.add(this.aimLineMesh);
    }
    this.ghostRing.position.set(simResult.endX, 0.019, simResult.endZ);
    this.ghostRing.material.color.setHex(simResult.hitStone ? 0xff5a52 : 0x3ef0ff);
  }

  updateCaliper(visible, pair) {
    this.caliperGroup.visible = visible && !!pair;
    if (!visible || !pair) return;
    const { a, b } = pair, armLen = Math.max(0.26, a.dist + 0.06);
    this.caliperArmGroup.rotation.y = Math.atan2(-(a.stone.z - TEE_Z), a.stone.x);
    this.caliperBar.scale.x = armLen; this.caliperBar.position.x = armLen * 0.5;
    this.caliperPointer.position.x = Math.max(0.14, a.dist - STONE_R * 0.55);
    this.caliperDial.position.x = Math.max(0.14, a.dist * 0.55);
    this.caliperRingA.scale.setScalar(Math.max(0.18, a.dist) / 0.495);
    this.caliperRingA.material.color.setHex(a.team === 'red' ? 0xff4242 : 0xffcc33);
    this.caliperRingB.visible = !!b;
    if (b) { this.caliperRingB.scale.setScalar(Math.max(0.24, b.dist) / 0.695); this.caliperRingB.material.color.setHex(b.team === 'red' ? 0xff4242 : 0xffcc33); }
  }

  setCameraTarget(pos, look, snap = false) {
    this.camTargetPos.set(pos[0], pos[1], pos[2]); this.camTargetLook.set(look[0], look[1], look[2]);
    if (snap) { this.camPos.copy(this.camTargetPos); this.camLook.copy(this.camTargetLook); this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook); }
  }

  screenToIce(cx, cy) {
    const r = this.canvas.getBoundingClientRect(), ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1), this.camera);
    const hit = new T.Vector3();
    return ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), hit) ? hit : null;
  }

  render(dt) {
    this.clockTime += dt; this.fieldTex.needsUpdate = true;
    const al = 1 - Math.exp(-dt * 4.5);
    this.camPos.lerp(this.camTargetPos, al); this.camLook.lerp(this.camTargetLook, al);
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camLook);
    this.iceMat.uniforms.uCamPos.value.copy(this.camPos); this.iceMat.uniforms.uTime.value = this.clockTime;

    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i]; sw.age += dt; const t = sw.age / sw.maxAge;
      if (t >= 1) { this.fxGroup.remove(sw.mesh); sw.mesh.geometry.dispose(); sw.mesh.material.dispose(); this.shockwaves.splice(i, 1); }
      else { sw.mesh.scale.setScalar(1 + t * sw.maxScale); sw.mesh.material.opacity = (1 - t) * 0.92; }
    }
    for (let i = this.motionArcs.length - 1; i >= 0; i--) {
      const arc = this.motionArcs[i]; arc.age += dt; const t = arc.age / arc.maxAge;
      if (t >= 1) { this.fxGroup.remove(arc.mesh); arc.mesh.geometry.dispose(); arc.mesh.material.dispose(); this.motionArcs.splice(i, 1); }
      else arc.mesh.material.opacity = (1 - t) * 0.85;
    }
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i]; p.life -= dt;
      if (p.life <= 0) { this.particles.splice(i, 1); continue; }
      p.vy -= 3.2 * dt; p.x += p.vx * dt; p.y = Math.max(0.02, p.y + p.vy * dt); p.z += p.vz * dt;
    }
    const pa = this.particlePoints.geometry.attributes.position, ca = this.particlePoints.geometry.attributes.color;
    for (let i = 0; i < this.maxParticles; i++) {
      if (i < this.particles.length) {
        const p = this.particles[i], f = Math.max(0, p.life / p.maxLife);
        this.pPositions[i * 3] = p.x; this.pPositions[i * 3 + 1] = p.y; this.pPositions[i * 3 + 2] = p.z;
        this.pColors[i * 3] = p.r * f; this.pColors[i * 3 + 1] = p.g * f; this.pColors[i * 3 + 2] = p.b * f;
      } else this.pPositions[i * 3 + 1] = -99;
    }
    pa.needsUpdate = true; ca.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
  }

  resize() { this.camera.aspect = window.innerWidth / window.innerHeight; this.camera.updateProjectionMatrix(); this.renderer.setSize(window.innerWidth, window.innerHeight, false); }
}
