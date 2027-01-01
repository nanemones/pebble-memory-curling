// Custom GLSL Translucent Glacial Pebbled Ice & Organic Feathered Brush Trail Shader.
// Replaces flat neon stripes with authentic mirror-polished glass ice deepening under-ice tone,
// reflecting warm overhead brass lamps, cross-hatched broom-stroke chevrons,
// Frosted Seam edges, Alpine sun-side melt glow, and [I] Ice-Reader telestrator lens.

const THREE = window.THREE;

const ICE_VERT = `
varying vec2 vUv;
varying vec3 vWorldPos;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldPos = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

const ICE_FRAG = `
precision highp float;
uniform sampler2D uSheetTex;
uniform sampler2D uIceField;
uniform vec3 uIceTint;
uniform vec3 uLampColor;
uniform vec3 uCamPos;
uniform float uTime;
uniform float uIceLens;
uniform float uSunSide;
varying vec2 vUv;
varying vec3 vWorldPos;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float pNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
    mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

void main() {
  vec3 V = normalize(uCamPos - vWorldPos);
  // Subtle 2-inch sub-surface ice depth parallax on house rings & lines
  vec2 iceDepth = vec2(-V.x / 4.75, V.z / 25.0) * 0.022;
  vec3 baseCol = texture2D(uSheetTex, clamp(vUv + iceDepth, 0.001, 0.999)).rgb * uIceTint;

  vec2 fUv = vec2(vUv.x, 1.0 - vUv.y);
  vec4 field = texture2D(uIceField, fUv);
  float polish = field.r; // Persistent Mirror Fast Lane
  float wet = field.g;    // Active feathered broom melt-water trail

  // Frosted Seam Edge Ridge gradient
  float pL = texture2D(uIceField, fUv + vec2(-0.018, 0.0)).r;
  float pR = texture2D(uIceField, fUv + vec2(0.018, 0.0)).r;
  float seamGrad = clamp(abs(pL - pR) * 2.6, 0.0, 1.0);

  // Fine crystalline pebble frost micro-relief (melts mirror-smooth inside swept lanes!)
  vec2 pCoord = vWorldPos.xz * 30.0;
  float grain = pNoise(pCoord) * 0.62 + pNoise(pCoord * 2.7 + 11.7) * 0.38;
  float smoothAmt = clamp(polish * 0.90 + wet * 0.72, 0.0, 0.96);
  float relief = (grain - 0.5) * (1.0 - smoothAmt);

  vec3 N = normalize(vec3(relief * 0.16, 1.0, (pNoise(pCoord + 3.1) - 0.5) * 0.16 * (1.0 - smoothAmt)));
  vec3 L1 = normalize(vec3(2.7, 8.6, 3.6) - vWorldPos);
  vec3 L2 = normalize(vec3(-2.7, 8.4, -1.8) - vWorldPos);
  float shininess = mix(20.0, 110.0, clamp(polish + wet * 0.6, 0.0, 1.0));
  float spec = pow(max(dot(N, normalize(L1 + V)), 0.0), shininess) * 0.55
             + pow(max(dot(N, normalize(L2 + V)), 0.0), shininess) * 0.44;

  // Warm rinkside pendant/lantern lamp bounce
  float lampWave = 0.68 + 0.32 * sin(vWorldPos.z * 1.6);
  float edgeGlow = smoothstep(1.20, 2.38, abs(vWorldPos.x));
  vec3 col = baseCol + vec3(relief * 0.052) + uLampColor * edgeGlow * lampWave * 0.14;

  // Organic Feathered Persistent Pebble Memory Lane:
  // Realistic translucent glass-ice deepens under-ice color slightly & reflects warm lamp highlights!
  float feather = pNoise(vWorldPos.xz * 9.5) * 0.16;
  float pMask = smoothstep(0.10, 0.86, polish + feather * smoothstep(0.05, 0.35, polish));
  vec3 glassIce = baseCol * vec3(0.89, 0.955, 1.01) + vec3(0.02, 0.05, 0.07);
  col = mix(col, glassIce, pMask * 0.72);
  // Warm amber & crisp icy mirror glint reflecting overhead brass lamps along polished track!
  col += mix(vec3(0.88, 0.95, 1.0), uLampColor, 0.62) * pMask * lampWave * (0.07 + spec * 0.48);

  // Subtle crystalline Frosted Seam Ridge along polished lane boundaries
  vec3 seamCol = mix(vec3(0.74, 0.89, 0.98), vec3(0.98, 0.82, 0.38), uIceLens * 0.85);
  col += seamCol * seamGrad * (0.16 + uIceLens * 0.34);

  // [I] Ice-Reader Telestrator Lens: crisp glacier-teal glide chevrons & sun-side melt tint!
  if (uIceLens > 0.05) {
    if (pMask > 0.14) {
      float chev = smoothstep(0.78, 0.96, sin((vWorldPos.z * 5.2 + abs(fract(vWorldPos.x * 1.5) - 0.5) * 3.0) + uTime * 2.4));
      col = mix(col, mix(col, vec3(0.32, 0.78, 0.92), 0.24), pMask * uIceLens);
      col += vec3(0.55, 0.94, 1.0) * chev * pMask * uIceLens * 0.24;
    }
    if (uSunSide > 0.5) {
      float sunZone = smoothstep(0.25, 2.2, vWorldPos.x);
      col += vec3(1.0, 0.78, 0.35) * sunZone * uIceLens * 0.14;
    }
  }

  // Organic Active Brush Trail (right behind sweeping broom heads):
  // Fine cross-hatched broom-stroke chevrons + glossy wet sheen + frost mist sparkle!
  float wMask = smoothstep(0.06, 0.84, wet + feather * 0.45 * smoothstep(0.04, 0.3, wet));
  float crossA = 0.5 + 0.5 * sin(vWorldPos.z * 48.0 + vWorldPos.x * 26.0 - uTime * 7.0);
  float crossB = 0.5 + 0.5 * sin(vWorldPos.z * 48.0 - vWorldPos.x * 26.0 - uTime * 7.0);
  float brushMark = max(crossA, crossB);
  float frostSparkle = pow(hash21(floor(vWorldPos.xz * 40.0) + floor(uTime * 5.0)), 11.0);
  vec3 wetSheen = mix(baseCol * vec3(0.92, 0.98, 1.03), vec3(0.94, 0.98, 1.0), 0.38 + brushMark * 0.26);
  col = mix(col, wetSheen, wMask * 0.62);
  col += mix(vec3(0.86, 0.96, 1.0), uLampColor, 0.35) * wMask * (0.12 + brushMark * 0.12 + spec * 0.38);
  col += vec3(0.95, 0.99, 1.0) * wMask * frostSparkle * 0.72;

  float endShade = smoothstep(21.5, 19.2, vWorldPos.z) * smoothstep(-3.7, -2.5, vWorldPos.z);
  gl_FragColor = vec4(col * (0.89 + 0.11 * endShade), 1.0);
}
`;

export function createIceMaterial(sheetTex, fieldTex, venue) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uSheetTex: { value: sheetTex },
      uIceField: { value: fieldTex },
      uIceTint: { value: new THREE.Vector3(...venue.iceTint) },
      uLampColor: { value: new THREE.Color(venue.lampColor) },
      uCamPos: { value: new THREE.Vector3(0, 10, 4) },
      uTime: { value: 0 },
      uIceLens: { value: 0 },
      uSunSide: { value: venue.sunSide ?? 0 },
    },
    vertexShader: ICE_VERT,
    fragmentShader: ICE_FRAG,
  });
}
